-- DomestiqHubID (PT Domestiq Hub Indonesia) Upgrade Migration:
-- 1. Adds Internal HRD Role ('ops_hrd') & removes restrictive @domestiqhub.id email lock on internal_staff_invites
-- 2. Adds corporate_accounting_settings (editable revenue rules, corporate email domains, manual ceiling guard)
-- 3. Adds automated_ledger_entries with PostgreSQL triggers on master_orders, sub_spks & corporate_opex_logs
-- 4. Adds internal HRD tables (hrd_employees, hrd_leave_requests, hrd_recruitment_candidates)
-- 5. Enforces strict Granular Delete RLS (Admin-Only vs Staff+Admin operational deletes)

-- ============================================================================
-- 1. EXTEND ROLES FOR 'ops_hrd' & REMOVE @domestiqhub.id HARDCODED CONSTRAINT
-- ============================================================================
do $$
declare
  rec record;
begin
  -- Drop check constraints on public.profiles referencing role
  for rec in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'profiles'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%role%'
  loop
    execute format('alter table public.profiles drop constraint %I', rec.conname);
  end loop;

  -- Drop check constraints on public.internal_staff_invites (email domain & role)
  for rec in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'internal_staff_invites'
      and c.contype = 'c'
  loop
    execute format('alter table public.internal_staff_invites drop constraint %I', rec.conname);
  end loop;

  -- Drop check constraints on public.internal_tickets referencing assigned_dept
  for rec in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'internal_tickets'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%assigned_dept%'
  loop
    execute format('alter table public.internal_tickets drop constraint %I', rec.conname);
  end loop;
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
      'ops_support',
      'ops_hrd'
    )
  );

alter table public.internal_staff_invites
  add constraint internal_staff_invites_email_valid_check check (
    position('@' in email) > 1
  ),
  add constraint internal_staff_invites_role_check check (
    role in ('ops_dispatch', 'ops_kyb', 'ops_finance', 'ops_support', 'ops_hrd')
  );

alter table public.internal_tickets
  add constraint internal_tickets_assigned_dept_check check (
    assigned_dept in ('ops_dispatch', 'ops_kyb', 'ops_finance', 'ops_support', 'ops_hrd')
  );

create or replace function public.is_internal_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_internal_role(
    array['super_admin', 'ops_dispatch', 'ops_kyb', 'ops_finance', 'ops_support', 'ops_hrd']
  );
$$;

-- ============================================================================
-- 2. CORPORATE ACCOUNTING SETTINGS & EDITABLE EMAIL DOMAINS
-- ============================================================================
create table if not exists public.corporate_accounting_settings (
  settings_key text primary key default 'default',
  default_platform_take_rate_pct numeric(5, 2) not null default 24.00,
  export_handling_fee_pct numeric(5, 2) not null default 3.50,
  ppn_rate_pct numeric(5, 2) not null default 11.00,
  pph_service_rate_pct numeric(5, 2) not null default 2.00,
  escrow_admin_fee_idr numeric(14, 2) not null default 500000,
  auto_approve_ceiling_idr numeric(18, 2) not null default 250000000,
  near_ceiling_warning_pct numeric(5, 2) not null default 80.00,
  allowed_corporate_domains text[] not null default array['domestiqhub.com', 'domestiqhub.id'],
  updated_at timestamptz not null default now()
);

insert into public.corporate_accounting_settings (settings_key)
values ('default')
on conflict (settings_key) do nothing;

alter table public.corporate_accounting_settings enable row level security;

drop policy if exists corporate_accounting_settings_read on public.corporate_accounting_settings;
create policy corporate_accounting_settings_read
  on public.corporate_accounting_settings
  for select
  using (public.has_internal_role(array['super_admin', 'ops_finance']));

drop policy if exists corporate_accounting_settings_write on public.corporate_accounting_settings;
create policy corporate_accounting_settings_write
  on public.corporate_accounting_settings
  for all
  using (public.has_internal_role(array['super_admin', 'ops_finance']))
  with check (public.has_internal_role(array['super_admin', 'ops_finance']));

-- ============================================================================
-- 3. AUTOMATED GENERAL LEDGER (PEMBUKUAN BESAR OTOMATIS) + CEILING APPROVAL GUARD
-- ============================================================================
alter table public.corporate_opex_logs
  add column if not exists approval_status text not null default 'Otomatis Disetujui'
  check (approval_status in ('Otomatis Disetujui', 'Perlu Approval', 'Disetujui Manual', 'Ditolak'));

create table if not exists public.automated_ledger_entries (
  id uuid primary key default gen_random_uuid(),
  journal_code text unique not null,
  source_event text not null,
  reference_code text not null,
  brand_or_subject text not null,
  debit_account text not null,
  credit_account text not null,
  gross_amount_idr numeric(18, 2) not null default 0,
  recognized_revenue_idr numeric(18, 2) not null default 0,
  escrow_liability_idr numeric(18, 2) not null default 0,
  tax_payable_idr numeric(18, 2) not null default 0,
  approval_status text not null default 'Otomatis Disetujui'
    check (approval_status in ('Otomatis Disetujui', 'Perlu Approval', 'Disetujui Manual', 'Ditolak')),
  approved_by text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_automated_ledger_created
  on public.automated_ledger_entries(created_at desc);

alter table public.automated_ledger_entries enable row level security;

drop policy if exists automated_ledger_select_finance_admin on public.automated_ledger_entries;
create policy automated_ledger_select_finance_admin
  on public.automated_ledger_entries
  for select
  using (public.has_internal_role(array['super_admin', 'ops_finance']));

drop policy if exists automated_ledger_insert_finance_admin on public.automated_ledger_entries;
create policy automated_ledger_insert_finance_admin
  on public.automated_ledger_entries
  for insert
  with check (public.has_internal_role(array['super_admin', 'ops_finance']));

drop policy if exists automated_ledger_update_finance_admin on public.automated_ledger_entries;
create policy automated_ledger_update_finance_admin
  on public.automated_ledger_entries
  for update
  using (public.has_internal_role(array['super_admin', 'ops_finance']))
  with check (public.has_internal_role(array['super_admin', 'ops_finance']));

-- ADMIN-ONLY DELETE for General Ledger Journals
drop policy if exists automated_ledger_delete_admin_only on public.automated_ledger_entries;
create policy automated_ledger_delete_admin_only
  on public.automated_ledger_entries
  for delete
  using (public.is_super_admin());

-- PostgreSQL trigger: automatically post General Ledger journal whenever client order is created or SPK milestone advances
create or replace function public.auto_post_order_ledger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cfg record;
  gross numeric(18, 2);
  take_rate numeric(8, 4);
  tax_rate numeric(8, 4);
  rev numeric(18, 2);
  escrow_liab numeric(18, 2);
  tax_amt numeric(18, 2);
  threshold numeric(18, 2);
  next_approval text;
  jcode text;
begin
  select * into cfg
  from public.corporate_accounting_settings
  where settings_key = 'default'
  limit 1;

  gross := greatest(0, coalesce(new.total_amount_idr, 0));
  take_rate := (coalesce(cfg.default_platform_take_rate_pct, 24) + case when new.trade_mode = 'export' then coalesce(cfg.export_handling_fee_pct, 3.5) else 0 end) / 100.0;
  tax_rate := (coalesce(cfg.ppn_rate_pct, 11) + coalesce(cfg.pph_service_rate_pct, 2)) / 100.0;

  rev := least(gross, round(gross * take_rate + coalesce(cfg.escrow_admin_fee_idr, 500000), 2));
  escrow_liab := greatest(0, gross - rev);
  tax_amt := round(rev * tax_rate, 2);

  threshold := round(coalesce(cfg.auto_approve_ceiling_idr, 250000000) * (coalesce(cfg.near_ceiling_warning_pct, 80) / 100.0), 2);
  next_approval := case when gross >= threshold then 'Perlu Approval' else 'Otomatis Disetujui' end;
  jcode := 'JRN-' || upper(substr(replace(new.order_code, 'DHID-ORD-', ''), 1, 12));

  insert into public.automated_ledger_entries (
    journal_code,
    source_event,
    reference_code,
    brand_or_subject,
    debit_account,
    credit_account,
    gross_amount_idr,
    recognized_revenue_idr,
    escrow_liability_idr,
    tax_payable_idr,
    approval_status,
    note
  )
  values (
    jcode,
    'Order Escrow Masuk',
    new.order_code,
    new.brand_name,
    '1102 · Rekening Bank Escrow PPMSE',
    '2101 · Titipan Dana Mitra & 4101 · Pendapatan Jasa PPMSE',
    gross,
    rev,
    escrow_liab,
    tax_amt,
    next_approval,
    'Auto-posted saat klien menerbitkan order ' || new.trade_mode
  )
  on conflict (journal_code) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_auto_post_order_ledger on public.master_orders;
create trigger trg_auto_post_order_ledger
  after insert on public.master_orders
  for each row execute procedure public.auto_post_order_ledger();

create or replace function public.auto_post_spk_milestone_ledger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cfg record;
  parent_ord record;
  pct numeric(6, 4);
  evt_label text;
  amt numeric(18, 2);
  threshold numeric(18, 2);
  next_approval text;
  jcode text;
begin
  if old.stage = new.stage then
    return new;
  end if;
  if new.stage not in ('dp_50_drawn', 'hub_shipped_30', 'qc_passed_20') then
    return new;
  end if;

  select * into cfg
  from public.corporate_accounting_settings
  where settings_key = 'default'
  limit 1;

  select brand_name into parent_ord
  from public.master_orders
  where order_code = new.master_order_code
  limit 1;

  if new.stage = 'dp_50_drawn' then
    pct := 0.50;
    evt_label := 'Termin 50% DP Pabrik';
  elsif new.stage = 'hub_shipped_30' then
    pct := 0.30;
    evt_label := 'Termin 30% Inbound Hub';
  else
    pct := 0.20;
    evt_label := 'Termin 20% QC Final / B/L';
  end if;

  amt := round(greatest(0, coalesce(new.total_spk_idr, 0)) * pct, 2);
  threshold := round(coalesce(cfg.auto_approve_ceiling_idr, 250000000) * (coalesce(cfg.near_ceiling_warning_pct, 80) / 100.0), 2);
  next_approval := case when amt >= threshold then 'Perlu Approval' else 'Otomatis Disetujui' end;
  jcode := 'JRN-' || new.spk_code || '-' || upper(substr(new.stage, 1, 5));

  insert into public.automated_ledger_entries (
    journal_code,
    source_event,
    reference_code,
    brand_or_subject,
    debit_account,
    credit_account,
    gross_amount_idr,
    recognized_revenue_idr,
    escrow_liability_idr,
    tax_payable_idr,
    approval_status,
    note
  )
  values (
    jcode,
    evt_label,
    new.spk_code,
    coalesce(parent_ord.brand_name, new.master_order_code),
    '2101 · Titipan Dana Mitra Escrow',
    '1103 · Pencairan Mitra Pelaksana & Kliring Bank',
    amt,
    0,
    amt,
    0,
    next_approval,
    'Auto-posted transisi tahap SPK -> ' || new.stage
  )
  on conflict (journal_code) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_auto_post_spk_milestone_ledger on public.sub_spks;
create trigger trg_auto_post_spk_milestone_ledger
  after update of stage on public.sub_spks
  for each row execute procedure public.auto_post_spk_milestone_ledger();

create or replace function public.auto_post_opex_ledger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cfg record;
  threshold numeric(18, 2);
  next_approval text;
begin
  select * into cfg
  from public.corporate_accounting_settings
  where settings_key = 'default'
  limit 1;

  threshold := round(coalesce(cfg.auto_approve_ceiling_idr, 250000000) * (coalesce(cfg.near_ceiling_warning_pct, 80) / 100.0), 2);
  next_approval := case when new.amount_idr >= threshold then 'Perlu Approval' else 'Otomatis Disetujui' end;

  insert into public.automated_ledger_entries (
    journal_code,
    source_event,
    reference_code,
    brand_or_subject,
    debit_account,
    credit_account,
    gross_amount_idr,
    recognized_revenue_idr,
    escrow_liability_idr,
    tax_payable_idr,
    approval_status,
    approved_by,
    note
  )
  values (
    'JRN-' || new.opex_code,
    case when new.category = 'Gaji Staf' then 'Payroll HRD Internal' else 'OpEx Korporat' end,
    new.opex_code,
    new.category,
    '5101 · Beban Operasional Internal PT DHID',
    '1101 · Kas Operasional Korporat (Non-Escrow)',
    new.amount_idr,
    0,
    0,
    0,
    next_approval,
    new.approved_by,
    new.description
  )
  on conflict (journal_code) do nothing;

  return new;
end;
$$;

drop trigger if exists trg_auto_post_opex_ledger on public.corporate_opex_logs;
create trigger trg_auto_post_opex_ledger
  after insert on public.corporate_opex_logs
  for each row execute procedure public.auto_post_opex_ledger();

-- ============================================================================
-- 4. INTERNAL HRD PT DOMESTIQ HUB INDONESIA TABLES
-- ============================================================================
create table if not exists public.hrd_employees (
  id uuid primary key default gen_random_uuid(),
  employee_code text unique not null,
  full_name text not null,
  email text not null,
  department text not null,
  position_title text not null,
  employment_type text not null default 'PKWTT (Tetap)'
    check (employment_type in ('PKWTT (Tetap)', 'PKWT (Kontrak)', 'Probation')),
  base_salary_idr numeric(18, 2) not null check (base_salary_idr >= 0),
  allowance_idr numeric(18, 2) not null default 0 check (allowance_idr >= 0),
  npwp_nik text not null default '-',
  status text not null default 'Aktif' check (status in ('Aktif', 'Cuti', 'Nonaktif')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hrd_leave_requests (
  id uuid primary key default gen_random_uuid(),
  leave_code text unique not null,
  employee_name text not null,
  department text not null,
  leave_type text not null check (
    leave_type in ('Cuti Tahunan', 'Izin Sakit', 'Perjalanan Dinas Survei', 'Lembur Operasional')
  ),
  date_range text not null,
  days integer not null default 1 check (days > 0),
  reason text not null,
  status text not null default 'Menunggu HRD' check (status in ('Menunggu HRD', 'Disetujui', 'Ditolak')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hrd_recruitment_candidates (
  id uuid primary key default gen_random_uuid(),
  candidate_code text unique not null,
  full_name text not null,
  target_role text not null,
  target_department text not null,
  stage text not null default 'Screening CV'
    check (stage in ('Screening CV', 'Wawancara User', 'Offering', 'Diterima')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.hrd_employees enable row level security;
alter table public.hrd_leave_requests enable row level security;
alter table public.hrd_recruitment_candidates enable row level security;

-- HRD Employees: super_admin & ops_hrd can read/insert/update, ONLY super_admin can DELETE master employee contracts
drop policy if exists hrd_employees_read_write on public.hrd_employees;
create policy hrd_employees_read_write
  on public.hrd_employees
  for select
  using (public.has_internal_role(array['super_admin', 'ops_hrd']));

drop policy if exists hrd_employees_insert on public.hrd_employees;
create policy hrd_employees_insert
  on public.hrd_employees
  for insert
  with check (public.has_internal_role(array['super_admin', 'ops_hrd']));

drop policy if exists hrd_employees_update on public.hrd_employees;
create policy hrd_employees_update
  on public.hrd_employees
  for update
  using (public.has_internal_role(array['super_admin', 'ops_hrd']))
  with check (public.has_internal_role(array['super_admin', 'ops_hrd']));

drop policy if exists hrd_employees_delete_admin_only on public.hrd_employees;
create policy hrd_employees_delete_admin_only
  on public.hrd_employees
  for delete
  using (public.is_super_admin());

-- HRD Leaves & Recruitment: both super_admin and ops_hrd can manage and delete
drop policy if exists hrd_leave_requests_all on public.hrd_leave_requests;
create policy hrd_leave_requests_all
  on public.hrd_leave_requests
  for all
  using (public.has_internal_role(array['super_admin', 'ops_hrd']))
  with check (public.has_internal_role(array['super_admin', 'ops_hrd']));

drop policy if exists hrd_recruitment_all on public.hrd_recruitment_candidates;
create policy hrd_recruitment_all
  on public.hrd_recruitment_candidates
  for all
  using (public.has_internal_role(array['super_admin', 'ops_hrd']))
  with check (public.has_internal_role(array['super_admin', 'ops_hrd']));

-- ============================================================================
-- 5. STRICT GRANULAR DELETE POLICIES ACROSS CORE TABLES (ADMIN-ONLY vs STAFF+ADMIN)
-- ============================================================================

-- Admin-Only Deletes: profiles, master_orders, sub_spks, investor_commitments
drop policy if exists profiles_delete_admin_only on public.profiles;
create policy profiles_delete_admin_only
  on public.profiles
  for delete
  using (public.is_super_admin());

drop policy if exists master_orders_delete_admin_only on public.master_orders;
create policy master_orders_delete_admin_only
  on public.master_orders
  for delete
  using (public.is_super_admin());

drop policy if exists sub_spks_delete_admin_only on public.sub_spks;
create policy sub_spks_delete_admin_only
  on public.sub_spks
  for delete
  using (public.is_super_admin());

drop policy if exists investor_commitments_delete_admin_only on public.investor_commitments;
create policy investor_commitments_delete_admin_only
  on public.investor_commitments
  for delete
  using (public.is_super_admin());

-- Granular Corporate OpEx Delete: super_admin can delete any OpEx; ops_finance can ONLY delete unapproved drafts ('Diajukan')
drop policy if exists corporate_opex_logs_finance_admin on public.corporate_opex_logs;
create policy corporate_opex_logs_select_insert_update
  on public.corporate_opex_logs
  for select
  using (public.has_internal_role(array['super_admin', 'ops_finance']));

drop policy if exists corporate_opex_logs_insert on public.corporate_opex_logs;
create policy corporate_opex_logs_insert
  on public.corporate_opex_logs
  for insert
  with check (public.has_internal_role(array['super_admin', 'ops_finance']));

drop policy if exists corporate_opex_logs_update on public.corporate_opex_logs;
create policy corporate_opex_logs_update
  on public.corporate_opex_logs
  for update
  using (public.has_internal_role(array['super_admin', 'ops_finance']))
  with check (public.has_internal_role(array['super_admin', 'ops_finance']));

drop policy if exists corporate_opex_logs_delete_granular on public.corporate_opex_logs;
create policy corporate_opex_logs_delete_granular
  on public.corporate_opex_logs
  for delete
  using (
    public.is_super_admin()
    or (
      public.has_internal_role(array['ops_finance'])
      and status = 'Diajukan'
    )
  );
