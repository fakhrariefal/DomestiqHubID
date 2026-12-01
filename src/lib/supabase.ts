import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AccountingPolicySettings,
  ApprovalGuardStatus,
  AutomatedJournalEntry,
  CorporateOpexLog,
  DirectorOrderIntervention,
  FactorySpkStage,
  HrdEmployeeRecord,
  HrdLeaveRequest,
  HrdRecruitmentCandidate,
  InternalRateCard,
  InternalStaffMember,
  InternalStaffRole,
  InternalTicket,
  InvestorCommitmentEntry,
  KybStatus,
  MasterOrder,
  PartnerRole,
  SubSpk,
  UserProfile,
} from '../types/dhid';

export const PENDING_ROLE_STORAGE_KEY = 'dhid_pending_role';
export const LOCKED_SIMULATION_STORAGE_KEY = 'dhid_locked_simulation';

export const supabaseUrl: string = import.meta.env.VITE_SUPABASE_URL || '';

export const supabaseAnonKey: string =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  '';

export const isSupabaseConfigured: boolean = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export async function fetchUserProfile(userId: string): Promise<{
  data: UserProfile | null;
  error: string | null;
}> {
  if (!supabase) {
    return {
      data: null,
      error: 'Konfigurasi Supabase belum tersedia di lingkungan aplikasi.',
    };
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: (data as UserProfile | null) ?? null, error: null };
}

export async function updateProfileRole(
  userId: string,
  role: PartnerRole
): Promise<{ data: UserProfile | null; error: string | null }> {
  if (!supabase) {
    return {
      data: null,
      error: 'Konfigurasi Supabase belum tersedia di lingkungan aplikasi.',
    };
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({ role, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as UserProfile, error: null };
}

export async function upsertUserProfile(
  profile: Omit<UserProfile, 'created_at' | 'updated_at'>
): Promise<{ data: UserProfile | null; error: string | null }> {
  if (!supabase) {
    return {
      data: null,
      error: 'Konfigurasi Supabase belum tersedia di lingkungan aplikasi.',
    };
  }

  const payload = {
    id: profile.id,
    email: profile.email ?? null,
    role: profile.role,
    full_name: profile.full_name,
    brand_name: profile.brand_name,
    whatsapp: profile.whatsapp,
    city_country: profile.city_country,
    currency: profile.currency,
    kyb_status: profile.kyb_status ?? 'pending',
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    return { data: null, error: error.message };
  }

  return { data: data as UserProfile, error: null };
}

export async function updateUserKybStatus(
  userId: string,
  kybStatus: KybStatus,
  kybData?: Record<string, string | boolean | number>
): Promise<{ data: UserProfile | null; error: string | null; syncedToDb: boolean }> {
  if (userId.startsWith('preview-')) {
    return { data: null, error: null, syncedToDb: false };
  }
  if (!supabase) {
    return {
      data: null,
      error: 'Konfigurasi Supabase belum tersedia.',
      syncedToDb: false,
    };
  }

  const updatePayload: Record<string, unknown> = {
    kyb_status: kybStatus,
    updated_at: new Date().toISOString(),
  };
  if (kybData) {
    updatePayload.kyb_data = kybData;
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(updatePayload)
    .eq('id', userId)
    .select('*')
    .maybeSingle();

  if (error) {
    // Fallback attempt if kyb_data column is not present yet
    const fallback = await supabase
      .from('profiles')
      .update({ kyb_status: kybStatus, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select('*')
      .maybeSingle();

    if (fallback.error) {
      return {
        data: null,
        error: fallback.error.message,
        syncedToDb: false,
      };
    }

    return {
      data: (fallback.data as UserProfile | null) ?? null,
      error: null,
      syncedToDb: true,
    };
  }

  return {
    data: (data as UserProfile | null) ?? null,
    error: null,
    syncedToDb: true,
  };
}

export async function createMasterOrderWithSpks(
  order: MasterOrder,
  spks: SubSpk[]
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (order.user_id.startsWith('preview-')) {
    return { syncedToDb: false, error: null };
  }
  if (!supabase) {
    return { syncedToDb: false, error: 'Klien Supabase tidak terkonfigurasi.' };
  }

  const { error: orderError } = await supabase.from('master_orders').insert({
    order_code: order.order_code,
    user_id: order.user_id,
    brand_name: order.brand_name,
    trade_mode: order.trade_mode,
    currency: order.currency,
    incoterm: order.incoterm,
    legal_addons: order.legal_addons,
    legal_permit_unlocked: order.legal_permit_unlocked,
    total_amount_idr: order.total_amount_idr,
    escrow_va_number: order.escrow_va_number,
    status: order.status,
    items: order.items,
  });

  if (orderError) {
    return { syncedToDb: false, error: orderError.message };
  }

  if (spks.length > 0) {
    const { error: spkError } = await supabase.from('sub_spks').insert(
      spks.map((spk) => ({
        spk_code: spk.spk_code,
        master_order_code: spk.master_order_code,
        category: spk.category,
        category_label: spk.category_label,
        masked_title: spk.masked_title,
        spec_summary: spk.spec_summary,
        quantity: spk.quantity,
        unit_price_idr: spk.unit_price_idr,
        total_spk_idr: spk.total_spk_idr,
        stage: spk.stage,
      }))
    );

    if (spkError) {
      return { syncedToDb: false, error: spkError.message };
    }
  }

  return { syncedToDb: true, error: null };
}

export async function updateSubSpkStageInDb(
  spkCode: string,
  stage: FactorySpkStage,
  extra?: { production_photo_ref?: string; seal_code?: string; qc_notes?: string },
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview) {
    return { syncedToDb: false, error: null };
  }
  if (!supabase) {
    return { syncedToDb: false, error: 'Klien Supabase tidak terkonfigurasi.' };
  }

  const { error } = await supabase
    .from('sub_spks')
    .update({
      stage,
      ...(extra?.production_photo_ref
        ? { production_photo_ref: extra.production_photo_ref }
        : {}),
      ...(extra?.seal_code ? { seal_code: extra.seal_code } : {}),
      ...(extra?.qc_notes ? { qc_notes: extra.qc_notes } : {}),
    })
    .eq('spk_code', spkCode);

  if (error) {
    return { syncedToDb: false, error: error.message };
  }
  return { syncedToDb: true, error: null };
}

export async function unlockOrderLegalPermitInDb(
  orderCode: string,
  certificateNumber: string,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview) {
    return { syncedToDb: false, error: null };
  }
  if (!supabase) {
    return { syncedToDb: false, error: 'Klien Supabase tidak terkonfigurasi.' };
  }

  const { error } = await supabase
    .from('master_orders')
    .update({
      legal_permit_unlocked: true,
      status: `Izin Terbit (${certificateNumber})`,
    })
    .eq('order_code', orderCode);

  if (error) {
    return { syncedToDb: false, error: error.message };
  }
  return { syncedToDb: true, error: null };
}

export async function settleExportEscrowInDb(
  orderCode: string,
  transportDocRef: string,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview) {
    return { syncedToDb: false, error: null };
  }
  if (!supabase) {
    return { syncedToDb: false, error: 'Klien Supabase tidak terkonfigurasi.' };
  }

  const { error } = await supabase
    .from('master_orders')
    .update({
      status: `Escrow Ekspor Cair (${transportDocRef})`,
    })
    .eq('order_code', orderCode);

  if (error) {
    return { syncedToDb: false, error: error.message };
  }
  return { syncedToDb: true, error: null };
}

export async function recordDealFundingInDb(
  dealCode: string,
  investorId: string,
  amountIdr: number,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || investorId.startsWith('preview-')) {
    return { syncedToDb: false, error: null };
  }
  if (!supabase) {
    return { syncedToDb: false, error: 'Klien Supabase tidak terkonfigurasi.' };
  }

  const { error } = await supabase.from('investor_commitments').insert({
    deal_code: dealCode,
    investor_id: investorId,
    amount_idr: amountIdr,
    created_at: new Date().toISOString(),
  });

  if (error) {
    return { syncedToDb: false, error: error.message };
  }
  return { syncedToDb: true, error: null };
}

export async function fetchAllPartnerProfilesForDirector(
  isPreview?: boolean
): Promise<{ data: UserProfile[]; error: string | null }> {
  if (isPreview || !supabase) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .not(
      'role',
      'in',
      '(super_admin,ops_dispatch,ops_kyb,ops_finance,ops_support,ops_hrd)'
    )
    .order('created_at', { ascending: false });

  if (error) {
    return { data: [], error: error.message };
  }

  return { data: (data as UserProfile[]) ?? [], error: null };
}

export async function fetchInternalRateCards(
  isPreview?: boolean
): Promise<{ data: InternalRateCard[]; error: string | null }> {
  if (isPreview || !supabase) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('internal_rate_cards')
    .select('*')
    .order('category', { ascending: true });

  if (error) {
    return { data: [], error: error.message };
  }

  return { data: (data as InternalRateCard[]) ?? [], error: null };
}

export async function upsertInternalRateCardInDb(
  card: InternalRateCard,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }

  const { error } = await supabase.from('internal_rate_cards').upsert(
    {
      category: card.category,
      category_label: card.category_label,
      base_hpp_idr: card.base_hpp_idr,
      starter_margin_pct: card.starter_margin_pct,
      enterprise_margin_pct: card.enterprise_margin_pct,
      enterprise_moq_threshold: card.enterprise_moq_threshold,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'category' }
  );

  if (error) {
    return { syncedToDb: false, error: error.message };
  }

  return { syncedToDb: true, error: null };
}

export async function fetchMasterOrdersAndSpksForDirector(
  isPreview?: boolean
): Promise<{ data: DirectorOrderIntervention[]; error: string | null }> {
  if (isPreview || !supabase) {
    return { data: [], error: null };
  }

  const [ordersRes, spksRes] = await Promise.all([
    supabase
      .from('master_orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('sub_spks')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(40),
  ]);

  if (ordersRes.error) {
    return { data: [], error: ordersRes.error.message };
  }
  if (spksRes.error) {
    return { data: [], error: spksRes.error.message };
  }

  const orders = (ordersRes.data ?? []) as Array<{
    order_code: string;
    brand_name: string;
    trade_mode: 'domestic' | 'export';
    total_amount_idr: number;
    legal_permit_unlocked: boolean;
    status: string;
  }>;
  const spks = (spksRes.data ?? []) as Array<{
    spk_code: string;
    master_order_code: string;
    masked_title: string;
    stage: FactorySpkStage;
    bl_awb_uploaded?: boolean;
    qc_notes?: string;
  }>;

  const merged: DirectorOrderIntervention[] = orders.map((order) => {
    const matchedSpk = spks.find((s) => s.master_order_code === order.order_code);
    const notes = matchedSpk?.qc_notes ?? '';
    const factoryMatch = notes.match(/Factory:\s*([^|]+)/);
    const hubMatch = notes.match(/Hub:\s*([^|]+)/);
    const logisticsMatch = notes.match(/Logistik:\s*([^|]+)/);
    const legalMatch = notes.match(/Legal:\s*([^|]+)/);
    const noteMatch = notes.match(/Catatan:\s*(.+)$/);

    return {
      order_code: order.order_code,
      brand_name: order.brand_name,
      trade_mode: order.trade_mode,
      total_amount_idr: Number(order.total_amount_idr) || 0,
      legal_permit_unlocked: Boolean(order.legal_permit_unlocked),
      escrow_frozen: order.status?.toLowerCase().includes('beku') ?? false,
      dispute_note: noteMatch ? noteMatch[1].trim() : matchedSpk?.qc_notes ?? null,
      spk_code: matchedSpk?.spk_code ?? `SPK-${order.order_code.slice(-3)}`,
      masked_title: matchedSpk?.masked_title ?? 'Batch Produksi Terenkripsi',
      assigned_factory: factoryMatch?.[1]?.trim() || 'CV Karya Sentosa Lab',
      assigned_hub: hubMatch?.[1]?.trim() || 'Hub Logistik Jababeka 01',
      assigned_logistics: logisticsMatch?.[1]?.trim() || 'PT Lintas Nusantara Kargo',
      assigned_legal: legalMatch?.[1]?.trim() || 'Kusuma Legal & IP Advisory',
      bl_awb_uploaded: Boolean(matchedSpk?.bl_awb_uploaded),
      stage: matchedSpk?.stage ?? 'pending_nda',
    };
  });

  return { data: merged, error: null };
}

export async function applyDirectorOrderInterventionInDb(
  orderCode: string,
  spkCode: string,
  patch: {
    legal_permit_unlocked: boolean;
    escrow_frozen: boolean;
    assigned_factory: string;
    assigned_hub?: string;
    assigned_logistics: string;
    assigned_legal?: string;
    bl_awb_uploaded?: boolean;
    stage?: FactorySpkStage;
    dispute_note?: string | null;
  },
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }

  const nextStatus = patch.escrow_frozen
    ? 'Escrow Dibekukan CEO'
    : patch.legal_permit_unlocked
    ? 'Izin Legal Terbuka (Intervensi CEO)'
    : 'Aktif Dalam Orkestrasi';

  const { error: orderError } = await supabase
    .from('master_orders')
    .update({
      legal_permit_unlocked: patch.legal_permit_unlocked,
      status: nextStatus,
    })
    .eq('order_code', orderCode);

  if (orderError) {
    return { syncedToDb: false, error: orderError.message };
  }

  const qcSegments = [
    `Factory: ${patch.assigned_factory}`,
    `Hub: ${patch.assigned_hub ?? 'Hub Logistik Jababeka 01'}`,
    `Logistik: ${patch.assigned_logistics}`,
    `Legal: ${patch.assigned_legal ?? 'Kusuma Legal & IP Advisory'}`,
  ];
  if (patch.dispute_note?.trim()) {
    qcSegments.push(`Catatan: ${patch.dispute_note.trim()}`);
  }

  const spkUpdate: Record<string, unknown> = {
    qc_notes: qcSegments.join(' | '),
  };
  if (patch.stage) spkUpdate.stage = patch.stage;
  if (typeof patch.bl_awb_uploaded === 'boolean') {
    spkUpdate.bl_awb_uploaded = patch.bl_awb_uploaded;
  }

  await supabase.from('sub_spks').update(spkUpdate).eq('spk_code', spkCode);

  return { syncedToDb: true, error: null };
}

export async function fetchInvestorCommitmentsForDirector(
  isPreview?: boolean
): Promise<{ data: InvestorCommitmentEntry[]; error: string | null }> {
  if (isPreview || !supabase) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('investor_commitments')
    .select('id, deal_code, investor_id, amount_idr, created_at')
    .order('created_at', { ascending: false })
    .limit(25);

  if (error) {
    return { data: [], error: error.message };
  }

  const rows = ((data ?? []) as Array<{
    id: string;
    deal_code: string;
    investor_id: string;
    amount_idr: number;
    created_at: string;
  }>).map((row) => ({
    id: row.id,
    deal_code: row.deal_code,
    deal_title: `Komitmen Pendanaan ${row.deal_code}`,
    investor_name: `Investor ${row.investor_id.slice(0, 8)}`,
    amount_idr: Number(row.amount_idr) || 0,
    tax_mode: 'Sesuai Status UBO/DGT',
    created_at: row.created_at,
  }));

  return { data: rows, error: null };
}

// ============================================================================
// INTERNAL STAFF MANAGEMENT, CORPORATE OPEX & SLA TICKET HELPERS
// ============================================================================

export async function fetchInternalStaffForDirector(
  isPreview?: boolean
): Promise<{ data: InternalStaffMember[]; error: string | null }> {
  if (isPreview || !supabase) {
    return { data: [], error: null };
  }

  const [profilesRes, invitesRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, full_name, role, department_title, is_staff_active, created_at')
      .in('role', [
        'super_admin',
        'ops_dispatch',
        'ops_kyb',
        'ops_finance',
        'ops_support',
        'ops_hrd',
      ])
      .order('created_at', { ascending: true }),
    supabase
      .from('internal_staff_invites')
      .select('id, email, full_name, role, department_title, is_active, created_at')
      .order('created_at', { ascending: false }),
  ]);

  if (profilesRes.error) {
    return { data: [], error: profilesRes.error.message };
  }

  const activeMembers: InternalStaffMember[] = ((profilesRes.data ?? []) as Array<{
    id: string;
    email?: string | null;
    full_name: string;
    role: InternalStaffRole;
    department_title?: string | null;
    is_staff_active?: boolean | null;
    created_at?: string;
  }>).map((row) => ({
    id: row.id,
    email: row.email ?? '-',
    full_name: row.full_name,
    role: row.role,
    department_title: row.department_title ?? 'Staf Operasional Internal',
    is_staff_active: row.is_staff_active ?? true,
    invite_status: 'Aktif',
    created_at: row.created_at,
  }));

  const activeEmails = new Set(
    activeMembers.map((m) => m.email.trim().toLowerCase())
  );

  const pendingInvites: InternalStaffMember[] = ((invitesRes.data ?? []) as Array<{
    id: string;
    email: string;
    full_name: string;
    role: Exclude<InternalStaffRole, 'super_admin'>;
    department_title: string;
    is_active: boolean;
    created_at?: string;
  }>)
    .filter((inv) => !activeEmails.has(inv.email.trim().toLowerCase()))
    .map((inv) => ({
      id: `invite-${inv.id}`,
      email: inv.email,
      full_name: inv.full_name,
      role: inv.role,
      department_title: inv.department_title,
      is_staff_active: inv.is_active,
      invite_status: 'Menunggu Login Pertama',
      created_at: inv.created_at,
    }));

  return { data: [...activeMembers, ...pendingInvites], error: null };
}

export async function inviteOrAssignInternalStaffInDb(
  input: {
    email: string;
    full_name: string;
    role: Exclude<InternalStaffRole, 'super_admin'>;
    department_title: string;
  },
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }

  const normalizedEmail = input.email.trim().toLowerCase();

  // If the user already registered in profiles, promote/update immediately
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', normalizedEmail)
    .maybeSingle();

  if (existingProfile?.id) {
    const { error: updErr } = await supabase
      .from('profiles')
      .update({
        role: input.role,
        full_name: input.full_name.trim(),
        brand_name: 'PT Domestiq Hub Indonesia',
        department_title: input.department_title.trim(),
        is_staff_active: true,
        kyb_status: 'verified',
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingProfile.id);

    if (updErr) {
      return { syncedToDb: false, error: updErr.message };
    }
    return { syncedToDb: true, error: null };
  }

  const { error: invErr } = await supabase
    .from('internal_staff_invites')
    .upsert(
      {
        email: normalizedEmail,
        full_name: input.full_name.trim(),
        role: input.role,
        department_title: input.department_title.trim(),
        is_active: true,
      },
      { onConflict: 'email' }
    );

  if (invErr) {
    return { syncedToDb: false, error: invErr.message };
  }
  return { syncedToDb: true, error: null };
}

export async function toggleInternalStaffActiveInDb(
  staff: Pick<InternalStaffMember, 'id' | 'email'>,
  nextActive: boolean,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (
    isPreview ||
    !supabase ||
    staff.id.startsWith('staff-')
  ) {
    return { syncedToDb: false, error: null };
  }

  if (staff.id.startsWith('invite-')) {
    const inviteUuid = staff.id.replace('invite-', '');
    const { error } = await supabase
      .from('internal_staff_invites')
      .update({ is_active: nextActive })
      .eq('id', inviteUuid);
    return error
      ? { syncedToDb: false, error: error.message }
      : { syncedToDb: true, error: null };
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      is_staff_active: nextActive,
      updated_at: new Date().toISOString(),
    })
    .eq('id', staff.id);

  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function fetchCorporateOpexLogs(
  isPreview?: boolean
): Promise<{ data: CorporateOpexLog[]; error: string | null }> {
  if (isPreview || !supabase) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('corporate_opex_logs')
    .select('*')
    .order('incurred_date', { ascending: false })
    .limit(50);

  if (error) {
    return { data: [], error: error.message };
  }
  return { data: (data as CorporateOpexLog[]) ?? [], error: null };
}

export async function createCorporateOpexLogInDb(
  log: Omit<CorporateOpexLog, 'id'>,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }

  const { error } = await supabase.from('corporate_opex_logs').insert(log);
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function updateCorporateOpexStatusInDb(
  opexCode: string,
  status: CorporateOpexLog['status'],
  approvedBy: string,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }

  const { error } = await supabase
    .from('corporate_opex_logs')
    .update({ status, approved_by: approvedBy })
    .eq('opex_code', opexCode);

  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function fetchInternalTickets(
  isPreview?: boolean
): Promise<{ data: InternalTicket[]; error: string | null }> {
  if (isPreview || !supabase) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('internal_tickets')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    return { data: [], error: error.message };
  }
  return { data: (data as InternalTicket[]) ?? [], error: null };
}

export async function createInternalTicketInDb(
  ticket: Omit<InternalTicket, 'id' | 'created_at'>,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }

  const { error } = await supabase.from('internal_tickets').insert(ticket);
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function updateInternalTicketStatusInDb(
  ticketCode: string,
  patch: Partial<Pick<InternalTicket, 'status' | 'assigned_dept' | 'resolution_note'>>,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }

  const { error } = await supabase
    .from('internal_tickets')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('ticket_code', ticketCode);

  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function updateInternalStaffMemberInDb(
  memberId: string,
  patch: {
    email: string;
    full_name: string;
    role: InternalStaffRole;
    department_title: string;
  },
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase || memberId.startsWith('staff-')) {
    return { syncedToDb: false, error: null };
  }

  const normalizedEmail = patch.email.trim().toLowerCase();

  if (memberId.startsWith('invite-')) {
    const rawId = memberId.replace('invite-', '');
    const isUuid = /^[0-9a-f-]{36}$/i.test(rawId);
    if (!isUuid) {
      return { syncedToDb: false, error: null };
    }
    const { error } = await supabase
      .from('internal_staff_invites')
      .update({
        email: normalizedEmail,
        full_name: patch.full_name.trim(),
        role: patch.role,
        department_title: patch.department_title.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', rawId);
    return error
      ? { syncedToDb: false, error: error.message }
      : { syncedToDb: true, error: null };
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      email: normalizedEmail,
      full_name: patch.full_name.trim(),
      role: patch.role,
      department_title: patch.department_title.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', memberId);

  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function deleteInternalStaffInDb(
  member: Pick<InternalStaffMember, 'id' | 'email'>,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase || member.id.startsWith('staff-')) {
    return { syncedToDb: false, error: null };
  }

  if (member.id.startsWith('invite-')) {
    const rawId = member.id.replace('invite-', '');
    const isUuid = /^[0-9a-f-]{36}$/i.test(rawId);
    if (!isUuid) return { syncedToDb: false, error: null };
    const { error } = await supabase
      .from('internal_staff_invites')
      .delete()
      .eq('id', rawId);
    return error
      ? { syncedToDb: false, error: error.message }
      : { syncedToDb: true, error: null };
  }

  // Demote active staff profile back or delete profile record if admin removes staff
  const { error } = await supabase.from('profiles').delete().eq('id', member.id);
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function deletePartnerProfileInDb(
  partnerId: string,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase || partnerId.startsWith('kyb-cand-')) {
    return { syncedToDb: false, error: null };
  }
  const { error } = await supabase.from('profiles').delete().eq('id', partnerId);
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function deleteMasterOrderInDb(
  orderCode: string,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }
  await supabase.from('sub_spks').delete().eq('master_order_code', orderCode);
  const { error } = await supabase
    .from('master_orders')
    .delete()
    .eq('order_code', orderCode);
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function clearAllDatabaseTablesInDb(
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }
  const { error } = await supabase.rpc('clear_all_app_data');
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function deleteCorporateOpexLogInDb(
  opexCode: string,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }
  const { error } = await supabase
    .from('corporate_opex_logs')
    .delete()
    .eq('opex_code', opexCode);
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function deleteInternalTicketInDb(
  ticketCode: string,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }
  const { error } = await supabase
    .from('internal_tickets')
    .delete()
    .eq('ticket_code', ticketCode);
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

// ============================================================================
// AUTOMATED GENERAL LEDGER, ACCOUNTING SETTINGS & NEAR-CEILING APPROVAL HELPERS
// ============================================================================

export async function fetchAccountingSettingsInDb(
  isPreview?: boolean
): Promise<{ data: AccountingPolicySettings | null; error: string | null }> {
  if (isPreview || !supabase) {
    return { data: null, error: null };
  }

  const { data, error } = await supabase
    .from('corporate_accounting_settings')
    .select('*')
    .eq('settings_key', 'default')
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }
  if (!data) {
    return { data: null, error: null };
  }

  return {
    data: {
      default_platform_take_rate_pct: Number(data.default_platform_take_rate_pct) || 24,
      export_handling_fee_pct: Number(data.export_handling_fee_pct) || 3.5,
      ppn_rate_pct: Number(data.ppn_rate_pct) || 11,
      pph_service_rate_pct: Number(data.pph_service_rate_pct) || 2,
      escrow_admin_fee_idr: Number(data.escrow_admin_fee_idr) || 500_000,
      auto_approve_ceiling_idr: Number(data.auto_approve_ceiling_idr) || 250_000_000,
      near_ceiling_warning_pct: Number(data.near_ceiling_warning_pct) || 80,
      allowed_corporate_domains: Array.isArray(data.allowed_corporate_domains)
        ? (data.allowed_corporate_domains as string[])
        : ['domestiqhub.com', 'domestiqhub.id'],
    },
    error: null,
  };
}

export async function upsertAccountingSettingsInDb(
  settings: AccountingPolicySettings,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }

  const { error } = await supabase
    .from('corporate_accounting_settings')
    .upsert(
      {
        settings_key: 'default',
        ...settings,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'settings_key' }
    );

  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function fetchAutomatedJournalsInDb(
  isPreview?: boolean
): Promise<{ data: AutomatedJournalEntry[]; error: string | null }> {
  if (isPreview || !supabase) {
    return { data: [], error: null };
  }

  const { data, error } = await supabase
    .from('automated_ledger_entries')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(80);

  if (error) {
    return { data: [], error: error.message };
  }
  return { data: (data as AutomatedJournalEntry[]) ?? [], error: null };
}

export async function upsertAutomatedJournalInDb(
  entry: Omit<AutomatedJournalEntry, 'id' | 'created_at'>,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }

  const { error } = await supabase
    .from('automated_ledger_entries')
    .upsert(entry, { onConflict: 'journal_code' });

  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function updateJournalApprovalInDb(
  journalCode: string,
  approvalStatus: ApprovalGuardStatus,
  approvedBy: string,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }

  const { error } = await supabase
    .from('automated_ledger_entries')
    .update({
      approval_status: approvalStatus,
      approved_by: approvedBy,
      updated_at: new Date().toISOString(),
    })
    .eq('journal_code', journalCode);

  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function deleteAutomatedJournalInDb(
  journalCode: string,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) {
    return { syncedToDb: false, error: null };
  }

  const { error } = await supabase
    .from('automated_ledger_entries')
    .delete()
    .eq('journal_code', journalCode);

  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

// ============================================================================
// INTERNAL HRD PT DOMESTIQ HUB INDONESIA HELPERS
// ============================================================================

export async function fetchHrdDataInDb(isPreview?: boolean): Promise<{
  employees: HrdEmployeeRecord[];
  leaves: HrdLeaveRequest[];
  candidates: HrdRecruitmentCandidate[];
  error: string | null;
}> {
  if (isPreview || !supabase) {
    return { employees: [], leaves: [], candidates: [], error: null };
  }

  const [empRes, lveRes, candRes] = await Promise.all([
    supabase
      .from('hrd_employees')
      .select('*')
      .order('created_at', { ascending: false }),
    supabase
      .from('hrd_leave_requests')
      .select('*')
      .order('created_at', { ascending: false }),
    supabase
      .from('hrd_recruitment_candidates')
      .select('*')
      .order('created_at', { ascending: false }),
  ]);

  const err = empRes.error?.message || lveRes.error?.message || candRes.error?.message || null;
  return {
    employees: (empRes.data as HrdEmployeeRecord[]) ?? [],
    leaves: (lveRes.data as HrdLeaveRequest[]) ?? [],
    candidates: (candRes.data as HrdRecruitmentCandidate[]) ?? [],
    error: err,
  };
}

export async function upsertHrdEmployeeInDb(
  emp: Omit<HrdEmployeeRecord, 'id'>,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) return { syncedToDb: false, error: null };
  const { error } = await supabase
    .from('hrd_employees')
    .upsert(emp, { onConflict: 'employee_code' });
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function deleteHrdEmployeeInDb(
  employeeCode: string,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) return { syncedToDb: false, error: null };
  const { error } = await supabase
    .from('hrd_employees')
    .delete()
    .eq('employee_code', employeeCode);
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function upsertHrdLeaveInDb(
  leave: Omit<HrdLeaveRequest, 'id'>,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) return { syncedToDb: false, error: null };
  const { error } = await supabase
    .from('hrd_leave_requests')
    .upsert(leave, { onConflict: 'leave_code' });
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function deleteHrdLeaveInDb(
  leaveCode: string,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) return { syncedToDb: false, error: null };
  const { error } = await supabase
    .from('hrd_leave_requests')
    .delete()
    .eq('leave_code', leaveCode);
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function upsertHrdCandidateInDb(
  cand: Omit<HrdRecruitmentCandidate, 'id'>,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) return { syncedToDb: false, error: null };
  const { error } = await supabase
    .from('hrd_recruitment_candidates')
    .upsert(cand, { onConflict: 'candidate_code' });
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}

export async function deleteHrdCandidateInDb(
  candidateCode: string,
  isPreview?: boolean
): Promise<{ syncedToDb: boolean; error: string | null }> {
  if (isPreview || !supabase) return { syncedToDb: false, error: null };
  const { error } = await supabase
    .from('hrd_recruitment_candidates')
    .delete()
    .eq('candidate_code', candidateCode);
  return error
    ? { syncedToDb: false, error: error.message }
    : { syncedToDb: true, error: null };
}



