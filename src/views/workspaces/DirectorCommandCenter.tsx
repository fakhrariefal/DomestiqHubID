import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Coins,
  FileCheck2,
  GitBranch,
  Landmark,
  Lock,
  LogOut,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Unlock,
  Users,
  XCircle,
} from 'lucide-react';
import {
  fetchAllPartnerProfilesForDirector,
  fetchInternalRateCards,
  fetchMasterOrdersAndSpksForDirector,
  applyDirectorOrderInterventionInDb,
  updateUserKybStatus,
  upsertInternalRateCardInDb,
} from '../../lib/supabase';
import type {
  AmlAntiPoachingFlag,
  CurrencyCode,
  DirectorOrderIntervention,
  InternalRateCard,
  KybStatus,
  PartnerRole,
  PpmseLedgerPeriod,
  UserProfile,
} from '../../types/dhid';
import {
  applyDirectorInterventionUpdate,
  applyPartnerKybDecision,
  calculateRateCardPricing,
  clampEnterpriseMarginPct,
  clampStarterMarginPct,
  INITIAL_AGING_ALERTS,
  INITIAL_INTERNAL_RATE_CARDS,
  INITIAL_KUR_SCORES,
  INITIAL_ORDER_INTERVENTIONS,
  INITIAL_PARTNER_QUEUE,
  INITIAL_PPMSE_LEDGER,
  INITIAL_SECURITY_FLAGS,
  INITIAL_TOOLING_ASSETS,
  summarizePpmseLedger,
} from '../../utils/directorLogic';
import { formatCurrencyAmount, formatIdr } from '../../utils/profitSimulator';

interface DirectorCommandCenterProps {
  profile: UserProfile;
  onSignOut: () => void;
}

type ExecutiveModuleKey =
  | 'ppmse_ledger'
  | 'rate_cards'
  | 'kyb_curation'
  | 'spk_intervention'
  | 'security_audit';

const ROLE_LABELS: Record<PartnerRole, string> = {
  entrepreneur: 'Brand Owner',
  factory: 'Micro-Factory UMKM',
  warehouse: 'Gudang Hub',
  logistics: 'Mitra Logistik',
  legal: 'Legal & Notaris',
  investor: 'Investor & Bank',
};

const FACTORY_OPTIONS = [
  'CV Karya Sentosa Lab',
  'PT Bio Kosmetika Nusantara',
  'PT Presisi Mekatronik ID',
];

const LOGISTICS_OPTIONS = [
  'PT Lintas Nusantara Kargo',
  'PT Samudera Express Cargo',
  'PT Garuda Logistik Ekspor',
];

export function DirectorCommandCenter({
  profile,
  onSignOut,
}: DirectorCommandCenterProps) {
  const [activeModule, setActiveModule] =
    useState<ExecutiveModuleKey>('ppmse_ledger');
  const [currency, setCurrency] = useState<CurrencyCode>(
    profile.currency || 'IDR'
  );
  const [ledgerPeriod, setLedgerPeriod] =
    useState<PpmseLedgerPeriod>('dec_2026');

  const [rateCards, setRateCards] = useState<InternalRateCard[]>(
    INITIAL_INTERNAL_RATE_CARDS
  );
  const [partners, setPartners] = useState<UserProfile[]>(INITIAL_PARTNER_QUEUE);
  const [roleFilter, setRoleFilter] = useState<'all' | PartnerRole>('all');
  const [orders, setOrders] = useState<DirectorOrderIntervention[]>(
    INITIAL_ORDER_INTERVENTIONS
  );
  const [securityFlags, setSecurityFlags] = useState<AmlAntiPoachingFlag[]>(
    INITIAL_SECURITY_FLAGS
  );

  const [savingRateCategory, setSavingRateCategory] = useState<string | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const isPreview = profile.id.startsWith('preview-');

  useEffect(() => {
    if (isPreview) return;
    let active = true;

    async function loadLiveDirectorData() {
      const [profilesRes, rateCardsRes, ordersRes] = await Promise.all([
        fetchAllPartnerProfilesForDirector(false),
        fetchInternalRateCards(false),
        fetchMasterOrdersAndSpksForDirector(false),
      ]);

      if (!active) return;

      if (profilesRes.data.length > 0) {
        setPartners(profilesRes.data);
      }

      if (rateCardsRes.data.length > 0) {
        setRateCards((prev) =>
          prev.map((baseCard) => {
            const dbCard = rateCardsRes.data.find(
              (r) => r.category === baseCard.category
            );
            return dbCard ? { ...baseCard, ...dbCard } : baseCard;
          })
        );
      }

      if (ordersRes.data.length > 0) {
        setOrders(ordersRes.data);
      }
    }

    void loadLiveDirectorData();
    return () => {
      active = false;
    };
  }, [isPreview]);

  const ledgerSummary = useMemo(
    () => summarizePpmseLedger(INITIAL_PPMSE_LEDGER, ledgerPeriod),
    [ledgerPeriod]
  );

  const filteredPartners = useMemo(() => {
    if (roleFilter === 'all') return partners;
    return partners.filter((p) => p.role === roleFilter);
  }, [partners, roleFilter]);

  const pendingKybCount = useMemo(
    () =>
      partners.filter(
        (p) => p.kyb_status === 'submitted' || p.kyb_status === 'pending'
      ).length,
    [partners]
  );

  const activeFlagsCount = useMemo(
    () => securityFlags.filter((f) => !f.resolved).length,
    [securityFlags]
  );

  const handleRateCardFieldChange = (
    category: InternalRateCard['category'],
    field: 'base_hpp_idr' | 'starter_margin_pct' | 'enterprise_margin_pct',
    rawValue: string
  ) => {
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;

    setRateCards((prev) =>
      prev.map((card) => {
        if (card.category !== category) return card;
        if (field === 'base_hpp_idr') {
          return { ...card, base_hpp_idr: Math.max(1000, Math.round(parsed)) };
        }
        if (field === 'starter_margin_pct') {
          return { ...card, starter_margin_pct: parsed };
        }
        return { ...card, enterprise_margin_pct: parsed };
      })
    );
  };

  const handleSaveRateCard = async (card: InternalRateCard) => {
    setFeedback(null);
    const normalizedCard: InternalRateCard = {
      ...card,
      starter_margin_pct: clampStarterMarginPct(card.starter_margin_pct),
      enterprise_margin_pct: clampEnterpriseMarginPct(card.enterprise_margin_pct),
    };

    setRateCards((prev) =>
      prev.map((c) => (c.category === card.category ? normalizedCard : c))
    );

    setSavingRateCategory(card.category);
    const res = await upsertInternalRateCardInDb(normalizedCard, isPreview);
    setSavingRateCategory(null);

    if (res.error) {
      setFeedback({
        type: 'error',
        text: `Perubahan rate card ${card.category_label} tersimpan lokal. Catatan Supabase: ${res.error}`,
      });
      return;
    }

    setFeedback({
      type: 'success',
      text: `Rate card ${normalizedCard.category_label} diperbarui (Starter ${normalizedCard.starter_margin_pct}% · Enterprise ${normalizedCard.enterprise_margin_pct}%)${
        res.syncedToDb ? ' dan tersinkron ke internal_rate_cards.' : '.'
      }`,
    });
  };

  const handlePartnerKybAction = async (
    partnerId: string,
    decision: Extract<KybStatus, 'verified' | 'rejected'>
  ) => {
    setFeedback(null);
    const target = partners.find((p) => p.id === partnerId);
    if (!target) return;

    setPartners((prev) => applyPartnerKybDecision(prev, partnerId, decision));

    if (!isPreview && !partnerId.startsWith('kyb-cand-')) {
      const res = await updateUserKybStatus(partnerId, decision);
      if (res.error) {
        setFeedback({
          type: 'error',
          text: `Status KYB ${target.brand_name} diperbarui di layar. Catatan DB: ${res.error}`,
        });
        return;
      }
    }

    setFeedback({
      type: 'success',
      text:
        decision === 'verified'
          ? `Mitra ${target.brand_name} (${ROLE_LABELS[target.role as PartnerRole] ?? target.role}) disetujui & diaktifkan (kyb_status = verified).`
          : `Pengajuan KYB ${target.brand_name} ditandai ditolak (kyb_status = rejected).`,
    });
  };

  const handleOrderIntervention = async (
    orderCode: string,
    patch: Partial<
      Pick<
        DirectorOrderIntervention,
        | 'assigned_factory'
        | 'assigned_logistics'
        | 'escrow_frozen'
        | 'legal_permit_unlocked'
      >
    >,
    message: string
  ) => {
    setFeedback(null);
    const current = orders.find((o) => o.order_code === orderCode);
    if (!current) return;

    const updatedOrder: DirectorOrderIntervention = { ...current, ...patch };
    setOrders((prev) => applyDirectorInterventionUpdate(prev, orderCode, patch));

    await applyDirectorOrderInterventionInDb(
      updatedOrder.order_code,
      updatedOrder.spk_code,
      {
        legal_permit_unlocked: updatedOrder.legal_permit_unlocked,
        escrow_frozen: updatedOrder.escrow_frozen,
        assigned_factory: updatedOrder.assigned_factory,
        assigned_logistics: updatedOrder.assigned_logistics,
      },
      isPreview
    );

    setFeedback({ type: 'success', text: message });
  };

  const handleResolveSecurityFlag = (flagCode: string) => {
    setSecurityFlags((prev) =>
      prev.map((flag) =>
        flag.flag_code === flagCode ? { ...flag, resolved: true } : flag
      )
    );
    setFeedback({
      type: 'success',
      text: `Temuan audit ${flagCode} telah ditandai selesai dan dicatat dalam log tata kelola direksi.`,
    });
  };

  const navItems: Array<{
    key: ExecutiveModuleKey;
    label: string;
    badge?: string;
    icon: typeof Coins;
  }> = [
    {
      key: 'ppmse_ledger',
      label: 'PPMSE Ledger & Keuangan',
      icon: Landmark,
    },
    {
      key: 'rate_cards',
      label: 'Rate Card & Margin Dinamis',
      icon: Sliders,
    },
    {
      key: 'kyb_curation',
      label: 'Persetujuan KYB & Kurasi',
      badge: pendingKybCount > 0 ? String(pendingKybCount) : undefined,
      icon: Users,
    },
    {
      key: 'spk_intervention',
      label: 'Orkestrasi SPK & Sengketa',
      icon: GitBranch,
    },
    {
      key: 'security_audit',
      label: 'Audit Keamanan & Tooling',
      badge: activeFlagsCount > 0 ? String(activeFlagsCount) : undefined,
      icon: ShieldAlert,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col lg:flex-row">
      {/* Deep Obsidian #09090B Sidebar */}
      <aside className="w-full lg:w-72 bg-[#09090B] text-white shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-800 flex flex-col justify-between">
        <div className="p-5 sm:p-6 space-y-6">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
              President Director · Super Admin
            </p>
            <div className="flex items-center gap-1.5 text-lg font-bold tracking-tight">
              <span className="text-white">DomestiqHub</span>
              <span className="text-[#10B981]">ID</span>
            </div>
            <p className="text-xs text-zinc-400">PT Domestiq Hub Indonesia</p>
          </div>

          <nav
            aria-label="Navigasi Executive Command Center"
            className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveModule(item.key);
                    setFeedback(null);
                  }}
                  className={`px-3.5 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-between gap-3 transition-colors whitespace-nowrap shrink-0 text-left ${
                    isActive
                      ? 'bg-zinc-900 text-amber-300 border border-amber-500/30'
                      : 'text-zinc-300 hover:bg-zinc-900/70 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-amber-400' : 'text-zinc-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.badge && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[#10B981] font-mono-tabular text-[11px]">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-5 border-t border-zinc-800 space-y-3">
          <div>
            <p className="text-xs font-semibold text-white">{profile.full_name}</p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Otoritas Eksekutif · super_admin
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-2 px-3 rounded-lg border border-zinc-700 text-xs font-semibold text-zinc-300 hover:text-white hover:bg-zinc-900 inline-flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Keluar Sesi Direksi</span>
          </button>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-amber-700">
              Executive Command Center · Akses Terbatas Direksi
            </p>
            <h1 className="text-lg font-bold text-[#0F172A]">
              {navItems.find((n) => n.key === activeModule)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Currency Switcher */}
            <div
              role="group"
              aria-label="Pemilih Mata Uang"
              className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200"
            >
              {(['IDR', 'USD', 'SGD'] as CurrencyCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`px-2.5 py-1 rounded text-xs font-mono-tabular font-semibold transition-colors ${
                    currency === code
                      ? 'bg-[#09090B] text-amber-300'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="lg:hidden px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`p-4 rounded-xl border text-xs font-medium flex items-start gap-2.5 ${
                feedback.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-950'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* MODULE 1: RINGKASAN EKSEKUTIF & KEUANGAN (PPMSE LEDGER) */}
          {activeModule === 'ppmse_ledger' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Pemisahan Arus Kas PPMSE &amp; Dana Titipan Bank Escrow
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Memisahkan total GMV dari dana titipan mitra (Pass-Through Liability)
                    serta pendapatan bersih dan estimasi pajak korporasi PT Domestiq Hub
                    Indonesia.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 p-1 bg-white border border-slate-200 rounded-lg">
                  {(
                    [
                      { id: 'dec_2026', label: 'Des 2026' },
                      { id: 'q4_2026', label: 'Q4 2026' },
                      { id: 'ytd_2026', label: 'YTD 2026' },
                    ] as Array<{ id: PpmseLedgerPeriod; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLedgerPeriod(opt.id)}
                      className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                        ledgerPeriod === opt.id
                          ? 'bg-[#09090B] text-white'
                          : 'text-slate-600 hover:text-[#0F172A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">
                    Total GMV Ekosistem
                  </p>
                  <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-[#0F172A]">
                    {formatCurrencyAmount(ledgerSummary.totalGmvIdr, currency)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Nilai bruto transaksi manufaktur &amp; ekspor
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">
                    Dana Titipan Bank Escrow (Pass-Through)
                  </p>
                  <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-amber-700">
                    {formatCurrencyAmount(
                      ledgerSummary.totalEscrowPassThroughIdr,
                      currency
                    )}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Hak pabrik, gudang, logistik &amp; PNBP (non-revenue)
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">
                    Net Platform Revenue PT DHID
                  </p>
                  <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-[#059669]">
                    {formatCurrencyAmount(
                      ledgerSummary.totalNetPlatformRevenueIdr,
                      currency
                    )}
                  </p>
                  <p className="mt-1 text-xs text-[#059669] font-semibold">
                    Net Setelah Pajak:{' '}
                    {formatCurrencyAmount(
                      ledgerSummary.netAfterTaxProfitIdr,
                      currency
                    )}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">
                    Estimasi Pajak PPMSE (PPN / PPh)
                  </p>
                  <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-[#0F172A]">
                    {formatCurrencyAmount(
                      ledgerSummary.totalPpmseTaxEstimateIdr,
                      currency
                    )}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Cadangan kewajiban fiskal PPMSE terdaftar
                  </p>
                </div>
              </div>

              {/* Ledger Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Buku Besar Pemisahan Escrow &amp; Pendapatan Korporat
                  </h3>
                  <span className="text-xs font-mono-tabular text-slate-500">
                    Mata Uang Aktif: {currency}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Order / Brand</th>
                        <th className="py-3 px-4">Kategori</th>
                        <th className="py-3 px-4 text-right">GMV</th>
                        <th className="py-3 px-4 text-right">
                          Escrow Pass-Through
                        </th>
                        <th className="py-3 px-4 text-right">
                          Net Revenue PT DHID
                        </th>
                        <th className="py-3 px-4 text-right">Estimasi Pajak</th>
                        <th className="py-3 px-4">Status Settlement</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {INITIAL_PPMSE_LEDGER.map((row) => (
                        <tr key={row.ledger_code} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4">
                            <p className="font-mono-tabular font-bold text-[#0F172A]">
                              {row.order_code}
                            </p>
                            <p className="text-slate-500">{row.brand_name}</p>
                          </td>
                          <td className="py-3.5 px-4 text-slate-700">
                            {row.category_label}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-[#0F172A]">
                            {formatCurrencyAmount(row.gmv_idr, currency)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-tabular text-amber-700">
                            {formatCurrencyAmount(
                              row.escrow_pass_through_idr,
                              currency
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-tabular font-bold text-[#059669]">
                            {formatCurrencyAmount(
                              row.net_platform_revenue_idr,
                              currency
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-600">
                            {formatCurrencyAmount(
                              row.ppmse_tax_estimate_idr,
                              currency
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                              {row.settlement_state}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* MODULE 2: KENDALI MARGIN & RATE CARD DINAMIS */}
          {activeModule === 'rate_cards' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Kendali Margin &amp; Rate Card Dinamis (public.internal_rate_cards)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Atur Base HPP pabrik, Starter Margin (20%–35%), dan Enterprise Tier
                  Margin (8%–10% untuk MOQ ≥ 5.000 pcs) di seluruh 9 kategori produk.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Kategori Produk</th>
                        <th className="py-3 px-4">Base HPP (IDR)</th>
                        <th className="py-3 px-4">Starter Margin (20–35%)</th>
                        <th className="py-3 px-4">Enterprise (8–10% · ≥5k pcs)</th>
                        <th className="py-3 px-4 text-right">Harga Starter</th>
                        <th className="py-3 px-4 text-right">Harga Enterprise</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {rateCards.map((card) => {
                        const pricing = calculateRateCardPricing(card);
                        return (
                          <tr key={card.category} className="hover:bg-slate-50/60">
                            <td className="py-3.5 px-4 font-bold text-[#0F172A] whitespace-nowrap">
                              {card.category_label}
                            </td>
                            <td className="py-3.5 px-4">
                              <input
                                type="number"
                                min={1000}
                                step={500}
                                aria-label={`Base HPP ${card.category_label}`}
                                value={card.base_hpp_idr}
                                onChange={(e) =>
                                  handleRateCardFieldChange(
                                    card.category,
                                    'base_hpp_idr',
                                    e.target.value
                                  )
                                }
                                className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono-tabular text-xs focus:outline-none focus:border-[#059669]"
                              />
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="inline-flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={20}
                                  max={35}
                                  step={0.5}
                                  aria-label={`Starter Margin ${card.category_label}`}
                                  value={card.starter_margin_pct}
                                  onChange={(e) =>
                                    handleRateCardFieldChange(
                                      card.category,
                                      'starter_margin_pct',
                                      e.target.value
                                    )
                                  }
                                  className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono-tabular text-xs focus:outline-none focus:border-[#059669]"
                                />
                                <span className="text-slate-500 font-mono-tabular">%</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="inline-flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={8}
                                  max={10}
                                  step={0.5}
                                  aria-label={`Enterprise Margin ${card.category_label}`}
                                  value={card.enterprise_margin_pct}
                                  onChange={(e) =>
                                    handleRateCardFieldChange(
                                      card.category,
                                      'enterprise_margin_pct',
                                      e.target.value
                                    )
                                  }
                                  className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono-tabular text-xs focus:outline-none focus:border-[#059669]"
                                />
                                <span className="text-slate-500 font-mono-tabular">%</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-[#0F172A] whitespace-nowrap">
                              {formatCurrencyAmount(
                                pricing.starterSellingPriceIdr,
                                currency
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-[#059669] whitespace-nowrap">
                              {formatCurrencyAmount(
                                pricing.enterpriseSellingPriceIdr,
                                currency
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                disabled={savingRateCategory === card.category}
                                onClick={() => void handleSaveRateCard(card)}
                                className="px-3 py-1.5 rounded-lg bg-[#09090B] hover:bg-zinc-800 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                              >
                                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Simpan</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* MODULE 3: PERSETUJUAN KYB/KYC & KURASI MITRA */}
          {activeModule === 'kyb_curation' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Persetujuan KYB/KYC &amp; Kurasi Mitra (public.profiles)
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Tinjau pendaftar baru di seluruh 6 peran ekosistem dan aktifkan akun
                    mitra terverifikasi.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      'all',
                      'entrepreneur',
                      'factory',
                      'warehouse',
                      'logistics',
                      'legal',
                      'investor',
                    ] as Array<'all' | PartnerRole>
                  ).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRoleFilter(r)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        roleFilter === r
                          ? 'bg-[#09090B] text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {r === 'all' ? 'Semua Peran' : ROLE_LABELS[r]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                {filteredPartners.map((partner) => {
                  const status = partner.kyb_status ?? 'pending';
                  const roleLabel =
                    ROLE_LABELS[partner.role as PartnerRole] ?? partner.role;
                  return (
                    <div
                      key={partner.id}
                      className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono-tabular font-bold text-[#0F172A]">
                            {partner.onboarding_code || partner.id}
                          </span>
                          <span>·</span>
                          <span className="font-semibold text-slate-700">
                            {roleLabel}
                          </span>
                          <span>·</span>
                          <span>{partner.city_country}</span>
                        </div>
                        <p className="text-sm font-bold text-[#0F172A]">
                          {partner.brand_name}{' '}
                          <span className="font-normal text-slate-600">
                            ({partner.full_name})
                          </span>
                        </p>
                        <p className="text-xs font-mono-tabular text-slate-500">
                          {partner.email} · WA: {partner.whatsapp}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <span
                          className={`px-2.5 py-1 rounded text-[11px] font-mono-tabular font-semibold border ${
                            status === 'verified'
                              ? 'bg-emerald-50 text-[#059669] border-emerald-200'
                              : status === 'rejected'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {status.toUpperCase()}
                        </span>

                        <button
                          type="button"
                          disabled={status === 'verified'}
                          onClick={() =>
                            void handlePartnerKybAction(partner.id, 'verified')
                          }
                          className="px-3.5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-40"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Setujui &amp; Aktifkan (verified)</span>
                        </button>

                        <button
                          type="button"
                          disabled={status === 'rejected'}
                          onClick={() =>
                            void handlePartnerKybAction(partner.id, 'rejected')
                          }
                          className="px-3 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-40"
                        >
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Tolak</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* MODULE 4: ORKESTRASI SPK & INTERVENSI SENGKETA */}
          {activeModule === 'spk_intervention' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Orkestrasi Master Order → Sub-SPK &amp; Intervensi Sengketa
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Pemetaan penuh antara brand pemilik pesanan (khusus CEO) dengan SPK
                  pabrik terenkripsi, termasuk pengalihan mitra, pembekuan Escrow, dan
                  buka kunci izin legal.
                </p>
              </div>

              <div className="space-y-4">
                {orders.map((ord) => (
                  <article
                    key={ord.order_code}
                    className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
                  >
                    <div className="p-5 flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-slate-500">
                          <span className="font-bold text-[#0F172A]">
                            {ord.order_code}
                          </span>
                          <span>→</span>
                          <span className="font-bold text-[#059669]">
                            {ord.spk_code}
                          </span>
                          <span>·</span>
                          <span>
                            {ord.trade_mode === 'export' ? 'EKSPOR' : 'DOMESTIK'}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-[#0F172A]">
                          Brand: {ord.brand_name} — {ord.masked_title}
                        </h3>
                        {ord.dispute_note && (
                          <p className="text-xs text-amber-800 mt-1">
                            Catatan Intervensi: {ord.dispute_note}
                          </p>
                        )}
                      </div>

                      <div className="text-right">
                        <p className="text-xs text-slate-500">Nilai Order Escrow</p>
                        <p className="text-base font-bold font-mono-tabular text-[#0F172A]">
                          {formatCurrencyAmount(ord.total_amount_idr, currency)}
                        </p>
                      </div>
                    </div>

                    <div className="p-5 bg-slate-50/70 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-end">
                      <div>
                        <label
                          htmlFor={`fac-${ord.order_code}`}
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Alokasi Pabrik (Micro-Factory)
                        </label>
                        <select
                          id={`fac-${ord.order_code}`}
                          value={ord.assigned_factory}
                          onChange={(e) =>
                            void handleOrderIntervention(
                              ord.order_code,
                              { assigned_factory: e.target.value },
                              `Pabrik pelaksana untuk ${ord.spk_code} dialihkan ke ${e.target.value}.`
                            )
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                        >
                          {FACTORY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`log-${ord.order_code}`}
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Alokasi Mitra Logistik
                        </label>
                        <select
                          id={`log-${ord.order_code}`}
                          value={ord.assigned_logistics}
                          onChange={(e) =>
                            void handleOrderIntervention(
                              ord.order_code,
                              { assigned_logistics: e.target.value },
                              `Mitra logistik untuk ${ord.order_code} dialihkan ke ${e.target.value}.`
                            )
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                        >
                          {LOGISTICS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          void handleOrderIntervention(
                            ord.order_code,
                            { escrow_frozen: !ord.escrow_frozen },
                            ord.escrow_frozen
                              ? `Pembekuan Escrow untuk ${ord.order_code} dicabut.`
                              : `Payout Escrow untuk ${ord.order_code} dibekukan sementara oleh CEO.`
                          )
                        }
                        className={`w-full py-2.5 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors ${
                          ord.escrow_frozen
                            ? 'bg-red-600 border-red-600 text-white hover:bg-red-700'
                            : 'bg-white border-amber-300 text-amber-900 hover:bg-amber-50'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {ord.escrow_frozen
                            ? 'Escrow Dibekukan (Klik Cairkan)'
                            : 'Bekukan Payout Escrow'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={ord.legal_permit_unlocked}
                        onClick={() =>
                          void handleOrderIntervention(
                            ord.order_code,
                            { legal_permit_unlocked: true },
                            `Legal Gate untuk ${ord.order_code} dibuka secara manual oleh otoritas CEO.`
                          )
                        }
                        className="w-full py-2.5 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 bg-[#059669] hover:bg-[#047857] text-white transition-colors disabled:opacity-50"
                      >
                        {ord.legal_permit_unlocked ? (
                          <>
                            <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Legal Gate Terbuka</span>
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Buka Kunci Legal Gate</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* MODULE 5: AUDIT KEAMANAN & ANTI-POACHING MONITOR */}
          {activeModule === 'security_audit' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Co-Owned Tooling / Molds */}
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Registri Co-Owned Tooling &amp; Molds
                    </h2>
                    <Coins className="w-4 h-4 text-amber-600" aria-hidden="true" />
                  </div>
                  <div className="divide-y divide-slate-200">
                    {INITIAL_TOOLING_ASSETS.map((mold) => (
                      <div key={mold.asset_code} className="p-4 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tabular font-bold text-[#0F172A]">
                            {mold.asset_code}
                          </span>
                          <span className="font-semibold text-[#059669]">
                            {mold.status}
                          </span>
                        </div>
                        <p className="font-semibold text-[#0F172A]">
                          {mold.mold_name}
                        </p>
                        <p className="text-slate-600">
                          Pemilik: {mold.brand_owner} · Kustodian:{' '}
                          {mold.factory_custodian}
                        </p>
                        <p className="text-slate-500">{mold.ownership_split}</p>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Factory KUR Credit Scores */}
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Monitor Skor Kredit KUR Pabrik UMKM
                    </h2>
                    <Award className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                  </div>
                  <div className="divide-y divide-slate-200">
                    {INITIAL_KUR_SCORES.map((fac) => (
                      <div
                        key={fac.factory_code}
                        className="p-4 flex items-center justify-between gap-4 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#0F172A]">
                            {fac.factory_name}
                          </p>
                          <p className="text-slate-500 mt-0.5">
                            {fac.factory_code} · {fac.city} · Limit:{' '}
                            {formatIdr(fac.credit_limit_idr)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono-tabular text-base font-bold text-[#0F172A]">
                            {fac.kur_score} / 900
                          </p>
                          <p className="text-[11px] font-semibold text-slate-600">
                            {fac.risk_tier} · On-Time {fac.on_time_rate_pct}%
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Storage Aging Alerts > 60 Days */}
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Peringatan Aging Penyimpanan Gudang (&gt;60 Hari)
                    </h2>
                    <span className="text-xs font-mono-tabular font-semibold text-red-700">
                      {INITIAL_AGING_ALERTS.length} Batch Overdue
                    </span>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {INITIAL_AGING_ALERTS.map((alert) => (
                      <div
                        key={alert.rack_code}
                        className="p-4 flex items-center justify-between gap-4 text-xs"
                      >
                        <div>
                          <p className="font-mono-tabular font-bold text-[#0F172A]">
                            Rak {alert.rack_code} · {alert.spk_code}
                          </p>
                          <p className="text-slate-600 mt-0.5">
                            {alert.brand_name} · {alert.pallets} Palet
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono-tabular font-bold text-red-700">
                            {alert.aging_days} Hari (Tarif 2x)
                          </p>
                          <p className="font-mono-tabular text-slate-600 mt-0.5">
                            {formatCurrencyAmount(
                              alert.daily_surcharge_idr,
                              currency
                            )}{' '}
                            / hari
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* AML / OFAC & Anti-Poaching Flags */}
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Flag AML / OFAC &amp; Anti-Poaching NDA
                    </h2>
                    <span className="text-xs font-mono-tabular font-semibold text-amber-700">
                      {activeFlagsCount} Aktif
                    </span>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {securityFlags.map((flag) => (
                      <div
                        key={flag.flag_code}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tabular font-bold text-[#0F172A]">
                              {flag.flag_code}
                            </span>
                            <span>·</span>
                            <span className="font-semibold text-amber-800">
                              {flag.category}
                            </span>
                          </div>
                          <p className="font-semibold text-[#0F172A]">
                            {flag.subject_name}
                          </p>
                          <p className="text-slate-600">{flag.detail}</p>
                        </div>

                        <button
                          type="button"
                          disabled={flag.resolved}
                          onClick={() => handleResolveSecurityFlag(flag.flag_code)}
                          className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            flag.resolved
                              ? 'bg-emerald-50 text-[#059669] border border-emerald-200'
                              : 'bg-[#09090B] hover:bg-zinc-800 text-white'
                          }`}
                        >
                          {flag.resolved ? 'Audit Selesai' : 'Tandai Selesai'}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
