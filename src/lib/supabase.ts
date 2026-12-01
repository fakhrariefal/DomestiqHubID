import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  DirectorOrderIntervention,
  FactorySpkStage,
  InternalRateCard,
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
    .neq('role', 'super_admin')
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
    qc_notes?: string;
  }>;

  const merged: DirectorOrderIntervention[] = orders.map((order) => {
    const matchedSpk = spks.find((s) => s.master_order_code === order.order_code);
    return {
      order_code: order.order_code,
      brand_name: order.brand_name,
      trade_mode: order.trade_mode,
      total_amount_idr: Number(order.total_amount_idr) || 0,
      legal_permit_unlocked: Boolean(order.legal_permit_unlocked),
      escrow_frozen: order.status?.toLowerCase().includes('beku') ?? false,
      dispute_note: matchedSpk?.qc_notes ?? null,
      spk_code: matchedSpk?.spk_code ?? `SPK-${order.order_code.slice(-3)}`,
      masked_title: matchedSpk?.masked_title ?? 'Batch Produksi Terenkripsi',
      assigned_factory: 'CV Karya Sentosa Lab',
      assigned_logistics: 'PT Lintas Nusantara Kargo',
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
    assigned_logistics: string;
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

  await supabase
    .from('sub_spks')
    .update({
      qc_notes: `Factory: ${patch.assigned_factory} | Logistik: ${patch.assigned_logistics}`,
    })
    .eq('spk_code', spkCode);

  return { syncedToDb: true, error: null };
}


