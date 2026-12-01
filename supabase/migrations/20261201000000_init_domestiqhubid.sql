-- DomestiqHubID (PT Domestiq Hub Indonesia) Initial Schema, RLS & Auth Trigger
-- Target Supabase Project: tudxpqvrhybejrginldw

create extension if not exists pgcrypto;

-- 1. PROFILES TABLE
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'entrepreneur' check (
    role in (
      'entrepreneur',
      'factory',
      'warehouse',
      'logistics',
      'legal',
      'investor',
      'super_admin'
    )
  ),
  full_name text not null default '-',
  brand_name text not null default '-',
  whatsapp text not null default '-',
  city_country text not null default 'Jakarta, Indonesia',
  currency text not null default 'IDR' check (currency in ('IDR', 'USD', 'SGD')),
  kyb_status text not null default 'pending' check (
    kyb_status in ('pending', 'submitted', 'verified', 'rejected')
  ),
  kyb_data jsonb not null default '{}'::jsonb,
  masked_code text unique,
  onboarding_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Security helper to avoid recursive RLS lookups on public.profiles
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
  );
$$;

-- 2. MASTER ORDERS TABLE
create table if not exists public.master_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  brand_name text not null,
  trade_mode text not null default 'domestic' check (trade_mode in ('domestic', 'export')),
  currency text not null default 'IDR' check (currency in ('IDR', 'USD', 'SGD')),
  incoterm text check (incoterm in ('FOB', 'CIF')),
  legal_addons jsonb not null default '[]'::jsonb,
  legal_permit_unlocked boolean not null default false,
  total_amount_idr numeric(18, 2) not null default 0,
  escrow_va_number text not null,
  status text not null default 'Menunggu Pembayaran Escrow',
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. SUB-SPKS TABLE (Blind Manufacturing & Multi-Partner Assignment)
create table if not exists public.sub_spks (
  id uuid primary key default gen_random_uuid(),
  spk_code text unique not null,
  master_order_code text not null references public.master_orders(order_code) on delete cascade,
  category text not null,
  category_label text not null,
  masked_title text not null,
  spec_summary text not null default '',
  quantity integer not null default 1 check (quantity > 0),
  unit_price_idr numeric(18, 2) not null default 0,
  total_spk_idr numeric(18, 2) not null default 0,
  stage text not null default 'pending_nda' check (
    stage in (
      'pending_nda',
      'dp_50_drawn',
      'hub_shipped_30',
      'qc_passed_20',
      'qc_failed'
    )
  ),
  production_photo_ref text,
  seal_code text,
  qc_notes text,
  assigned_factory_id uuid references public.profiles(id) on delete set null,
  assigned_hub_id uuid references public.profiles(id) on delete set null,
  assigned_logistics_id uuid references public.profiles(id) on delete set null,
  assigned_legal_id uuid references public.profiles(id) on delete set null,
  bl_awb_uploaded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_master_orders_user_id on public.master_orders(user_id);
create index if not exists idx_sub_spks_master_order_code on public.sub_spks(master_order_code);
create index if not exists idx_sub_spks_assigned_partners on public.sub_spks(
  assigned_factory_id,
  assigned_hub_id,
  assigned_logistics_id,
  assigned_legal_id
);

-- 4. INTERNAL RATE CARDS TABLE (Strictly CEO / super_admin Only)
create table if not exists public.internal_rate_cards (
  id uuid primary key default gen_random_uuid(),
  category text unique not null,
  category_label text not null,
  base_hpp_idr numeric(18, 2) not null check (base_hpp_idr > 0),
  starter_margin_pct numeric(5, 2) not null check (
    starter_margin_pct >= 20 and starter_margin_pct <= 35
  ),
  enterprise_margin_pct numeric(5, 2) not null check (
    enterprise_margin_pct >= 8 and enterprise_margin_pct <= 10
  ),
  enterprise_moq_threshold integer not null default 5000 check (enterprise_moq_threshold >= 1),
  updated_at timestamptz not null default now()
);

insert into public.internal_rate_cards (
  category,
  category_label,
  base_hpp_idr,
  starter_margin_pct,
  enterprise_margin_pct,
  enterprise_moq_threshold
)
values
  ('kosmetik', 'Kosmetik', 32000, 31.00, 9.00, 5000),
  ('fmcg_pkrt', 'FMCG / PKRT', 21500, 28.00, 8.50, 5000),
  ('fnb', 'F&B', 26500, 30.00, 9.00, 5000),
  ('apparel', 'Apparel', 52000, 29.00, 8.50, 5000),
  ('cnc_3d', 'CNC / 3D', 112000, 28.00, 9.50, 5000),
  ('elektronik_iot', 'Elektronik / IoT', 145000, 27.00, 9.00, 5000),
  ('material_bangunan', 'Material Bangunan', 76000, 24.00, 8.00, 5000),
  ('software_app', 'Software / App', 3400000, 32.00, 10.00, 5000),
  ('master_packaging', 'Master Packaging', 9800, 26.00, 8.00, 5000)
on conflict (category) do nothing;

-- 5. INVESTOR COMMITMENTS TABLE
create table if not exists public.investor_commitments (
  id uuid primary key default gen_random_uuid(),
  deal_code text not null,
  investor_id uuid not null references public.profiles(id) on delete cascade,
  amount_idr numeric(18, 2) not null check (amount_idr > 0),
  created_at timestamptz not null default now()
);

-- 6. ENABLE STRICT ROW LEVEL SECURITY (RLS)
alter table public.profiles enable row level security;
alter table public.master_orders enable row level security;
alter table public.sub_spks enable row level security;
alter table public.internal_rate_cards enable row level security;
alter table public.investor_commitments enable row level security;

-- PROFILES POLICIES
drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin
  on public.profiles
  for select
  using (auth.uid() = id or public.is_super_admin());

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own
  on public.profiles
  for insert
  with check (auth.uid() = id and role <> 'super_admin');

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role <> 'super_admin');

drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_all
  on public.profiles
  for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- MASTER ORDERS POLICIES
drop policy if exists master_orders_select_policy on public.master_orders;
create policy master_orders_select_policy
  on public.master_orders
  for select
  using (
    auth.uid() = user_id
    or public.is_super_admin()
    or exists (
      select 1
      from public.sub_spks s
      where s.master_order_code = master_orders.order_code
        and auth.uid() in (s.assigned_legal_id, s.assigned_logistics_id)
    )
  );

drop policy if exists master_orders_insert_owner on public.master_orders;
create policy master_orders_insert_owner
  on public.master_orders
  for insert
  with check (auth.uid() = user_id);

drop policy if exists master_orders_update_authorized on public.master_orders;
create policy master_orders_update_authorized
  on public.master_orders
  for update
  using (
    auth.uid() = user_id
    or public.is_super_admin()
    or exists (
      select 1
      from public.sub_spks s
      where s.master_order_code = master_orders.order_code
        and auth.uid() in (s.assigned_legal_id, s.assigned_logistics_id)
    )
  )
  with check (
    auth.uid() = user_id
    or public.is_super_admin()
    or exists (
      select 1
      from public.sub_spks s
      where s.master_order_code = master_orders.order_code
        and auth.uid() in (s.assigned_legal_id, s.assigned_logistics_id)
    )
  );

-- SUB-SPKS POLICIES (Blind shipping: partners only see assigned SPKs)
drop policy if exists sub_spks_select_assigned_or_owner on public.sub_spks;
create policy sub_spks_select_assigned_or_owner
  on public.sub_spks
  for select
  using (
    public.is_super_admin()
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

drop policy if exists sub_spks_insert_owner on public.sub_spks;
create policy sub_spks_insert_owner
  on public.sub_spks
  for insert
  with check (
    public.is_super_admin()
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
    public.is_super_admin()
    or auth.uid() in (
      assigned_factory_id,
      assigned_hub_id,
      assigned_logistics_id,
      assigned_legal_id
    )
  )
  with check (
    public.is_super_admin()
    or auth.uid() in (
      assigned_factory_id,
      assigned_hub_id,
      assigned_logistics_id,
      assigned_legal_id
    )
  );

-- INTERNAL RATE CARDS POLICY (Exclusively super_admin)
drop policy if exists internal_rate_cards_super_admin_only on public.internal_rate_cards;
create policy internal_rate_cards_super_admin_only
  on public.internal_rate_cards
  for all
  using (public.is_super_admin())
  with check (public.is_super_admin());

-- INVESTOR COMMITMENTS POLICIES
drop policy if exists investor_commitments_select_own_or_admin on public.investor_commitments;
create policy investor_commitments_select_own_or_admin
  on public.investor_commitments
  for select
  using (auth.uid() = investor_id or public.is_super_admin());

drop policy if exists investor_commitments_insert_own on public.investor_commitments;
create policy investor_commitments_insert_own
  on public.investor_commitments
  for insert
  with check (auth.uid() = investor_id);

-- 7. AUTH USER TRIGGER (Generates DHID- + 6 Uppercase Hex Characters for masked_code)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  safe_role text;
  generated_masked_code text;
begin
  requested_role := coalesce(new.raw_user_meta_data->>'role', 'entrepreneur');
  if requested_role in ('entrepreneur', 'factory', 'warehouse', 'logistics', 'legal', 'investor') then
    safe_role := requested_role;
  else
    safe_role := 'entrepreneur';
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
    masked_code
  )
  values (
    new.id,
    new.email,
    safe_role,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'name', ''), '-'),
    '-',
    '-',
    'Jakarta, Indonesia',
    'IDR',
    'pending',
    generated_masked_code
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
