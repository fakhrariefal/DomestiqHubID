-- DomestiqHubID (PT Domestiq Hub Indonesia) Internal Corporate Staff RBAC & Operations Schema
-- Adds 4 internal corporate staff roles, department access controls, corporate OpEx logs,
-- and internal SLA escalation tickets with strict Row Level Security (RLS).

-- 1. EXTEND public.profiles FOR INTERNAL CORPORATE STAFF & RBAC
do $$
declare
  constraint_name text;
begin
  select c.conname
  into constraint_name
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'public'
    and t.relname = 'profiles'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) ilike '%role%';

  if constraint_name is not null then
    execute format('alter table public.profiles drop constraint %I', constraint_name);
  end if;
end $$;

alter table public.profiles
  add constraint profiles_role_check check (
    role in (
      'entrepreneur',
      'factory',
      'warehouse',
      'logistics',
      'legal',
      'investor',
      'super_admin',
      'ops_dispatch',
      'ops_kyb',
      'ops_finance',
      'ops_support'
    )
  );

alter table public.profiles
  add column if not exists department_title text,
  add column if not exists is_staff_active boolean not null default true;

-- 2. NON-RECURSIVE RBAC SECURITY DEFINER HELPERS
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = auth.uid();
$$;

create or replace function public.current_user_staff_active()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(is_staff_active, true)
  from public.profiles
  where id = auth.uid();
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'super_admin'
      and coalesce(is_staff_active, true) = true
  );
$$;

create or replace function public.has_internal_role(allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = any(allowed_roles)
      and coalesce(is_staff_active, true) = true
  );
$$;

create or replace function public.is_internal_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_internal_role(
    array['super_admin', 'ops_dispatch', 'ops_kyb', 'ops_finance', 'ops_support']
  );
$$;

-- 3. INTERNAL STAFF INVITES TABLE (Managed Exclusively by super_admin)
create table if not exists public.internal_staff_invites (
  id uuid primary key default gen_random_uuid(),
  email text unique not null check (lower(email) like '%@domestiqhub.id'),
  full_name text not null,
  role text not null check (
    role in ('ops_dispatch', 'ops_kyb', 'ops_finance', 'ops_support')
  ),
  department_title text not null,
  is_active boolean not null default true,
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. CORPORATE OPEX & PETTY CASH LOGS TABLE (100% Isolated from Client Escrow)
create table if not exists public.corporate_opex_logs (
  id uuid primary key default gen_random_uuid(),
  opex_code text unique not null,
  category text not null check (
    category in (
      'Gaji Staf',
      'Server & Cloud',
      'Legalitas Internal',
      'Operasional Survei Pabrik',
      'Kepatuhan & Pajak'
    )
  ),
  description text not null,
  amount_idr numeric(18, 2) not null check (amount_idr > 0),
  incurred_date date not null default current_date,
  approved_by text not null default '-',
  status text not null default 'Diajukan' check (
    status in ('Diajukan', 'Disetujui', 'Dibayar Petty Cash')
  ),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_corporate_opex_date
  on public.corporate_opex_logs(incurred_date desc);

-- 5. INTERNAL ESCALATION TICKETS & SLA MONITOR TABLE (Masked Factory Codes Only)
create table if not exists public.internal_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_code text unique not null,
  requester_brand text not null,
  masked_spk_ref text not null,
  masked_factory_code text not null default 'DHID-FAC-MASKED',
  subject text not null,
  priority text not null default 'Sedang' check (priority in ('Tinggi', 'Sedang', 'Rendah')),
  sla_deadline_hours integer not null default 24 check (sla_deadline_hours > 0),
  elapsed_hours integer not null default 0 check (elapsed_hours >= 0),
  assigned_dept text not null check (
    assigned_dept in ('ops_dispatch', 'ops_kyb', 'ops_finance', 'ops_support')
  ),
  status text not null default 'Terbuka' check (
    status in ('Terbuka', 'Dieskalasi', 'Selesai')
  ),
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_internal_tickets_status_dept
  on public.internal_tickets(status, assigned_dept);

-- 6. ENABLE STRICT ROW LEVEL SECURITY (RLS) ON NEW & EXISTING TABLES
alter table public.internal_staff_invites enable row level security;
alter table public.corporate_opex_logs enable row level security;
alter table public.internal_tickets enable row level security;

-- Tighten PROFILES policies so only super_admin/ops_kyb inspect partner profiles, and users cannot self-escalate roles
drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin
  on public.profiles
  for select
  using (
    auth.uid() = id
    or public.is_super_admin()
    or (
      public.has_internal_role(array['ops_kyb'])
      and role in ('entrepreneur', 'factory', 'warehouse', 'logistics', 'legal', 'investor')
    )
  );

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own
  on public.profiles
  for insert
  with check (
    auth.uid() = id
    and role in ('entrepreneur', 'factory', 'warehouse', 'logistics', 'legal', 'investor')
  );

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = public.current_user_role()
    and coalesce(is_staff_active, true) = public.current_user_staff_active()
  );

drop policy if exists profiles_ops_kyb_curate on public.profiles;
create policy profiles_ops_kyb_curate
  on public.profiles
  for update
  using (
    public.has_internal_role(array['ops_kyb'])
    and role in ('entrepreneur', 'factory', 'warehouse', 'logistics', 'legal', 'investor')
  )
  with check (
    public.has_internal_role(array['ops_kyb'])
    and role in ('entrepreneur', 'factory', 'warehouse', 'logistics', 'legal', 'investor')
  );

-- INTERNAL RATE CARDS: Strictly super_admin ONLY (never visible to ops_finance/ops_dispatch/ops_kyb/ops_support)
drop policy if exists internal_rate_cards_super_admin_only on public.internal_rate_cards;
create policy internal_rate_cards_super_admin_only
  on public.internal_rate_cards
  for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- MASTER ORDERS: Add scoped read access for ops_finance & ops_dispatch
drop policy if exists master_orders_select_policy on public.master_orders;
create policy master_orders_select_policy
  on public.master_orders
  for select
  using (
    auth.uid() = user_id
    or public.has_internal_role(array['super_admin', 'ops_finance', 'ops_dispatch'])
    or exists (
      select 1
      from public.sub_spks s
      where s.master_order_code = master_orders.order_code
        and auth.uid() in (s.assigned_legal_id, s.assigned_logistics_id)
    )
  );

-- SUB-SPKS: Allow ops_dispatch to inspect & update orchestration routing without touching rate cards
drop policy if exists sub_spks_select_assigned_or_owner on public.sub_spks;
create policy sub_spks_select_assigned_or_owner
  on public.sub_spks
  for select
  using (
    public.has_internal_role(array['super_admin', 'ops_dispatch'])
    or auth.uid() in (
      assigned_factory_id,
      assigned_hub_id,
      assigned_logistics_id,
      assigned_legal_id
    )
    or exists (
      select 1
      from public.master_orders o
      where o.order_code = sub_spks.master_order_code
        and o.user_id = auth.uid()
    )
  );

drop policy if exists sub_spks_update_assigned_or_admin on public.sub_spks;
create policy sub_spks_update_assigned_or_admin
  on public.sub_spks
  for update
  using (
    public.has_internal_role(array['super_admin', 'ops_dispatch'])
    or auth.uid() in (
      assigned_factory_id,
      assigned_hub_id,
      assigned_logistics_id,
      assigned_legal_id
    )
  )
  with check (
    public.has_internal_role(array['super_admin', 'ops_dispatch'])
    or auth.uid() in (
      assigned_factory_id,
      assigned_hub_id,
      assigned_logistics_id,
      assigned_legal_id
    )
  );

-- INTERNAL STAFF INVITES: Strictly super_admin ONLY
drop policy if exists internal_staff_invites_super_admin_only on public.internal_staff_invites;
create policy internal_staff_invites_super_admin_only
  on public.internal_staff_invites
  for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- CORPORATE OPEX LOGS: Strictly super_admin and ops_finance ONLY
drop policy if exists corporate_opex_logs_finance_admin on public.corporate_opex_logs;
create policy corporate_opex_logs_finance_admin
  on public.corporate_opex_logs
  for all
  using (public.has_internal_role(array['super_admin', 'ops_finance']))
  with check (public.has_internal_role(array['super_admin', 'ops_finance']));

-- INTERNAL TICKETS: Strictly super_admin & active internal support/ops staff (NEVER partners)
drop policy if exists internal_tickets_staff_select on public.internal_tickets;
create policy internal_tickets_staff_select
  on public.internal_tickets
  for select
  using (public.has_internal_role(array['super_admin', 'ops_support', 'ops_dispatch', 'ops_kyb']));

drop policy if exists internal_tickets_staff_write on public.internal_tickets;
create policy internal_tickets_staff_write
  on public.internal_tickets
  for all
  using (public.has_internal_role(array['super_admin', 'ops_support']))
  with check (public.has_internal_role(array['super_admin', 'ops_support']));

-- 7. UPDATE AUTH USER TRIGGER SO INVITED @domestiqhub.id STAFF AUTO-RECEIVE ASSIGNED ROLE
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  invited_staff record;
  requested_role text;
  safe_role text;
  safe_brand text;
  safe_kyb text;
  safe_dept text;
  safe_active boolean;
  generated_masked_code text;
begin
  select role, full_name, department_title, is_active
  into invited_staff
  from public.internal_staff_invites
  where lower(email) = lower(coalesce(new.email, ''))
  limit 1;

  if found then
    safe_role := invited_staff.role;
    safe_brand := 'PT Domestiq Hub Indonesia';
    safe_kyb := 'verified';
    safe_dept := invited_staff.department_title;
    safe_active := invited_staff.is_active;
  else
    requested_role := coalesce(new.raw_user_meta_data->>'role', 'entrepreneur');
    if requested_role in ('entrepreneur', 'factory', 'warehouse', 'logistics', 'legal', 'investor') then
      safe_role := requested_role;
    else
      safe_role := 'entrepreneur';
    end if;
    safe_brand := '-';
    safe_kyb := 'pending';
    safe_dept := null;
    safe_active := true;
  end if;

  generated_masked_code := 'DHID-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.profiles (
    id,
    email,
    role,
    full_name,
    brand_name,
    whatsapp,
    city_country,
    currency,
    kyb_status,
    masked_code,
    department_title,
    is_staff_active
  )
  values (
    new.id,
    new.email,
    safe_role,
    coalesce(
      nullif(invited_staff.full_name, ''),
      nullif(new.raw_user_meta_data->>'full_name', ''),
      nullif(new.raw_user_meta_data->>'name', ''),
      '-'
    ),
    safe_brand,
    case when found then '+628110000000' else '-' end,
    'Jakarta, Indonesia',
    'IDR',
    safe_kyb,
    generated_masked_code,
    safe_dept,
    safe_active
  )
  on conflict (id) do nothing;

  return new;
end;
$$;
