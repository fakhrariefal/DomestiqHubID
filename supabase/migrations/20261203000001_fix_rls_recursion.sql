-- Fix infinite recursion in master_orders and automated_ledger_entries RLS policies
-- Avoid referencing sub_spks inside master_orders policies and vice-versa

-- 1. DROP RECURSIVE POLICIES ON master_orders
drop policy if exists master_orders_select_policy on public.master_orders;
drop policy if exists master_orders_update_authorized on public.master_orders;

create policy master_orders_select_policy
  on public.master_orders
  for select
  using (
    auth.uid() = user_id
    or public.is_super_admin()
  );

create policy master_orders_update_authorized
  on public.master_orders
  for update
  using (
    auth.uid() = user_id
    or public.is_super_admin()
  )
  with check (
    auth.uid() = user_id
    or public.is_super_admin()
  );

-- 2. SIMPLIFY sub_spks SELECT POLICY TO PREVENT JOIN RECURSION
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
  );

-- 3. AUTOMATED LEDGER POLICIES (Avoid referencing other tables)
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

drop policy if exists automated_ledger_delete_admin_only on public.automated_ledger_entries;
create policy automated_ledger_delete_admin_only
  on public.automated_ledger_entries
  for delete
  using (public.is_super_admin());
