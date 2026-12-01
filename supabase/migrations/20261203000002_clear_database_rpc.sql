-- Clear all application tables in Supabase for live operations
-- Executed when admin clicks "Bersihkan 100% Data Simulasi" or clears database

drop function if exists public.clear_all_app_data();

create or replace function public.clear_all_app_data()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Only allow super_admin
  if not public.is_super_admin() then
    raise exception 'Unauthorized: Only super_admin can clear database tables.';
  end if;

  delete from public.sub_spks;
  delete from public.master_orders;
  delete from public.automated_ledger_entries;
  delete from public.corporate_opex_logs;
  delete from public.internal_tickets;
  delete from public.investor_commitments;
  delete from public.hrd_employees;
  delete from public.hrd_leave_requests;
  delete from public.hrd_recruitment_candidates;
  delete from public.internal_staff_invites;
  -- Keep super_admin profile, delete partner/staff profiles if desired or keep active users
  delete from public.profiles where role <> 'super_admin';
end;
$$;
