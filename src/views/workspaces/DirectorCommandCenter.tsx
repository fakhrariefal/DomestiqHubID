import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Download,
  FileCheck2,
  GitBranch,
  Headphones,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  Plus,
  Receipt,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  applyDirectorOrderInterventionInDb,
  createCorporateOpexLogInDb,
  createInternalTicketInDb,
  fetchAllPartnerProfilesForDirector,
  fetchCorporateOpexLogs,
  fetchInternalRateCards,
  fetchInternalStaffForDirector,
  fetchInternalTickets,
  fetchInvestorCommitmentsForDirector,
  fetchMasterOrdersAndSpksForDirector,
  inviteOrAssignInternalStaffInDb,
  toggleInternalStaffActiveInDb,
  updateCorporateOpexStatusInDb,
  updateInternalTicketStatusInDb,
  updateUserKybStatus,
  upsertInternalRateCardInDb,
} from '../../lib/supabase';
import type {
  AmlAntiPoachingFlag,
  CoOwnedToolingAsset,
  CorporateComplianceItem,
  CorporateOpexCategory,
  CorporateOpexLog,
  CurrencyCode,
  DirectorOrderIntervention,
  ExecutiveModuleKey,
  FactoryKurScoreEntry,
  FactorySpkStage,
  InternalRateCard,
  InternalStaffMember,
  InternalStaffRole,
  InternalTicket,
  InvestorCommitmentEntry,
  KybStatus,
  PartnerRole,
  PpmseLedgerEntry,
  PpmseLedgerPeriod,
  StorageAgingAlert,
  UserProfile,
} from '../../types/dhid';
import {
  applyDirectorInterventionUpdate,
  applyPartnerKybDecision,
  buildEcosystemPulse,
  calculateRateCardPricing,
  clampEnterpriseMarginPct,
  clampStarterMarginPct,
  DEPARTMENT_PRESETS,
  exportPpmseLedgerCsv,
  filterInternalTickets,
  filterOrdersForDirector,
  filterPartnersForDirector,
  formatKybDataEntries,
  getPermissionsForInternalRole,
  getSlaStatusInfo,
  INITIAL_AGING_ALERTS,
  INITIAL_CORPORATE_COMPLIANCE,
  INITIAL_CORPORATE_OPEX_LOGS,
  INITIAL_INTERNAL_RATE_CARDS,
  INITIAL_INTERNAL_STAFF,
  INITIAL_INTERNAL_TICKETS,
  INITIAL_INVESTOR_COMMITMENTS,
  INITIAL_KUR_SCORES,
  INITIAL_ORDER_INTERVENTIONS,
  INITIAL_PARTNER_QUEUE,
  INITIAL_PPMSE_LEDGER,
  INITIAL_SECURITY_FLAGS,
  INITIAL_TOOLING_ASSETS,
  INTERNAL_ROLE_LABELS,
  mergeOrdersIntoPpmseLedger,
  summarizeCorporateOpex,
  summarizePpmseLedger,
  validateInternalStaffEmail,
  type OrderInterventionFilter,
} from '../../utils/directorLogic';
import { formatCurrencyAmount, formatIdr } from '../../utils/profitSimulator';

interface DirectorCommandCenterProps {
  profile: UserProfile;
  onSignOut: () => void;
}

const ROLE_LABELS: Record<PartnerRole, string> = {
  entrepreneur: 'Brand Owner',
  factory: 'Micro-Factory UMKM',
  warehouse: 'Gudang Hub',
  logistics: 'Mitra Logistik',
  legal: 'Legal & Notaris',
  investor: 'Investor & Bank',
};

const OPEX_CATEGORIES: CorporateOpexCategory[] = [
  'Gaji Staf',
  'Server & Cloud',
  'Legalitas Internal',
  'Operasional Survei Pabrik',
  'Kepatuhan & Pajak',
];

const STAFF_INVITE_ROLES: Array<Exclude<InternalStaffRole, 'super_admin'>> = [
  'ops_dispatch',
  'ops_kyb',
  'ops_finance',
  'ops_support',
];

const FACTORY_OPTIONS = [
  'CV Karya Sentosa Lab',
  'PT Bio Kosmetika Nusantara',
  'PT Presisi Mekatronik ID',
];

const HUB_OPTIONS = [
  'Hub Logistik Jababeka 01',
  'Cikarang Cold & Secure Hub 03',
  'Hub Maritim Tanjung Perak',
];

const LOGISTICS_OPTIONS = [
  'PT Lintas Nusantara Kargo',
  'PT Samudera Express Cargo',
  'PT Garuda Logistik Ekspor',
];

const LEGAL_OPTIONS = [
  'Kusuma Legal & IP Advisory',
  'Kantor Notaris & Konsultan HAKI Ratnasari',
  'Divisi Kepatuhan Ekspor DHID',
];

const STAGE_OPTIONS: Array<{ id: FactorySpkStage; label: string }> = [
  { id: 'pending_nda', label: '01. Menunggu NDA' },
  { id: 'dp_50_drawn', label: '02. Produksi (50% DP Cair)' },
  { id: 'hub_shipped_30', label: '03. Inbound Hub (30% Cair)' },
  { id: 'qc_passed_20', label: '04. QC Lulus (20% Final Cair)' },
  { id: 'qc_failed', label: 'Tertahan · Audit QC / Sengketa' },
];

export function DirectorCommandCenter({
  profile,
  onSignOut,
}: DirectorCommandCenterProps) {
  const permissions = useMemo(
    () => getPermissionsForInternalRole(profile.role),
    [profile.role]
  );

  const [activeModule, setActiveModule] = useState<ExecutiveModuleKey>(
    permissions.defaultModule
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    profile.currency || 'IDR'
  );
  const [ledgerPeriod, setLedgerPeriod] =
    useState<PpmseLedgerPeriod>('dec_2026');

  const [rateCards, setRateCards] = useState<InternalRateCard[]>(
    INITIAL_INTERNAL_RATE_CARDS
  );
  const [partners, setPartners] = useState<UserProfile[]>(INITIAL_PARTNER_QUEUE);
  const [orders, setOrders] = useState<DirectorOrderIntervention[]>(
    INITIAL_ORDER_INTERVENTIONS
  );
  const [commitments, setCommitments] = useState<InvestorCommitmentEntry[]>(
    INITIAL_INVESTOR_COMMITMENTS
  );
  const [kurScores, setKurScores] =
    useState<FactoryKurScoreEntry[]>(INITIAL_KUR_SCORES);
  const [toolingAssets, setToolingAssets] =
    useState<CoOwnedToolingAsset[]>(INITIAL_TOOLING_ASSETS);
  const [agingAlerts, setAgingAlerts] =
    useState<StorageAgingAlert[]>(INITIAL_AGING_ALERTS);
  const [securityFlags, setSecurityFlags] = useState<AmlAntiPoachingFlag[]>(
    INITIAL_SECURITY_FLAGS
  );

  // Module 6 (Staff) & Module 7 (Corporate OpEx, Tickets, Compliance) States
  const [internalStaff, setInternalStaff] = useState<InternalStaffMember[]>(
    INITIAL_INTERNAL_STAFF
  );
  const [staffEmailInput, setStaffEmailInput] = useState('');
  const [staffNameInput, setStaffNameInput] = useState('');
  const [staffRoleInput, setStaffRoleInput] =
    useState<Exclude<InternalStaffRole, 'super_admin'>>('ops_dispatch');
  const [staffDeptInput, setStaffDeptInput] = useState(
    DEPARTMENT_PRESETS.ops_dispatch
  );

  const [opexLogs, setOpexLogs] = useState<CorporateOpexLog[]>(
    INITIAL_CORPORATE_OPEX_LOGS
  );
  const [opexCategoryInput, setOpexCategoryInput] =
    useState<CorporateOpexCategory>('Operasional Survei Pabrik');
  const [opexDescInput, setOpexDescInput] = useState('');
  const [opexAmountInput, setOpexAmountInput] = useState('4500000');

  const [tickets, setTickets] = useState<InternalTicket[]>(
    INITIAL_INTERNAL_TICKETS
  );
  const [ticketStatusFilter, setTicketStatusFilter] = useState<
    'all' | InternalTicket['status']
  >('all');
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketBrandInput, setTicketBrandInput] = useState('');
  const [ticketSpkInput, setTicketSpkInput] = useState('DHID-SPK-882');
  const [ticketSubjectInput, setTicketSubjectInput] = useState('');
  const [ticketPriorityInput, setTicketPriorityInput] =
    useState<InternalTicket['priority']>('Sedang');
  const [ticketDeptInput, setTicketDeptInput] =
    useState<Exclude<InternalStaffRole, 'super_admin'>>('ops_dispatch');

  const [complianceItems, setComplianceItems] = useState<
    CorporateComplianceItem[]
  >(INITIAL_CORPORATE_COMPLIANCE);

  // Filters & Search States
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState<
    'all' | PpmseLedgerEntry['settlement_state']
  >('all');
  const [ledgerSearch, setLedgerSearch] = useState('');

  const [roleFilter, setRoleFilter] = useState<'all' | PartnerRole>('all');
  const [kybStatusFilter, setKybStatusFilter] = useState<'all' | KybStatus>('all');
  const [partnerSearch, setPartnerSearch] = useState('');
  const [expandedPartnerId, setExpandedPartnerId] = useState<string | null>(
    INITIAL_PARTNER_QUEUE[0]?.id ?? null
  );
  const [kybNoteDrafts, setKybNoteDrafts] = useState<Record<string, string>>({});

  const [orderFilter, setOrderFilter] = useState<OrderInterventionFilter>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [disputeNoteDrafts, setDisputeNoteDrafts] = useState<
    Record<string, string>
  >({});

  // Rate Card Simulator State
  const [simCategory, setSimCategory] =
    useState<InternalRateCard['category']>('kosmetik');
  const [simMoq, setSimMoq] = useState<number>(500);

  // Sync & Feedback States
  const [syncingDb, setSyncingDb] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('Belum disinkronkan');
  const [savingRateCategory, setSavingRateCategory] = useState<string | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const isPreview = profile.id.startsWith('preview-');

  // Ensure activeModule strictly respects role permissions when profile switches
  const resolvedModule: ExecutiveModuleKey = permissions.allowedModules.includes(
    activeModule
  )
    ? activeModule
    : permissions.defaultModule;

  useEffect(() => {
    if (!permissions.allowedModules.includes(activeModule)) {
      setActiveModule(permissions.defaultModule);
    }
  }, [activeModule, permissions.allowedModules, permissions.defaultModule]);

  const loadLiveDirectorData = useCallback(
    async (manualTrigger = false) => {
      if (isPreview) {
        if (manualTrigger) {
          setLastSyncedAt(
            new Date().toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            })
          );
          setFeedback({
            type: 'success',
            text: 'Data konsol operasional terverifikasi sinkron (mode isolasi localhost).',
          });
        }
        return;
      }

      setSyncingDb(true);
      const [
        profilesRes,
        rateCardsRes,
        ordersRes,
        commitmentsRes,
        staffRes,
        opexRes,
        ticketsRes,
      ] = await Promise.all([
        permissions.allowedModules.includes('kyb_curation')
          ? fetchAllPartnerProfilesForDirector(false)
          : Promise.resolve({ data: [], error: null }),
        permissions.canEditRateCards
          ? fetchInternalRateCards(false)
          : Promise.resolve({ data: [], error: null }),
        permissions.allowedModules.includes('spk_intervention') ||
        permissions.canViewClientFinancials
          ? fetchMasterOrdersAndSpksForDirector(false)
          : Promise.resolve({ data: [], error: null }),
        permissions.canViewScfAndTooling
          ? fetchInvestorCommitmentsForDirector(false)
          : Promise.resolve({ data: [], error: null }),
        permissions.canManageStaff
          ? fetchInternalStaffForDirector(false)
          : Promise.resolve({ data: [], error: null }),
        permissions.canViewOpex
          ? fetchCorporateOpexLogs(false)
          : Promise.resolve({ data: [], error: null }),
        permissions.canViewSupportTickets
          ? fetchInternalTickets(false)
          : Promise.resolve({ data: [], error: null }),
      ]);
      setSyncingDb(false);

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
      if (commitmentsRes.data.length > 0) {
        setCommitments(commitmentsRes.data);
      }
      if (staffRes.data.length > 0) {
        setInternalStaff(staffRes.data);
      }
      if (opexRes.data.length > 0) {
        setOpexLogs(opexRes.data);
      }
      if (ticketsRes.data.length > 0) {
        setTickets(ticketsRes.data);
      }

      setLastSyncedAt(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        })
      );

      if (manualTrigger) {
        const errors = [
          profilesRes.error,
          rateCardsRes.error,
          ordersRes.error,
          commitmentsRes.error,
          staffRes.error,
          opexRes.error,
          ticketsRes.error,
        ].filter(Boolean);
        setFeedback(
          errors.length > 0
            ? {
                type: 'error',
                text: `Sinkronisasi parsial selesai dengan catatan: ${errors[0]}`,
              }
            : {
                type: 'success',
                text: 'Seluruh modul operasional sesuai otoritas peran berhasil disinkronkan dari Supabase.',
              }
        );
      }
    },
    [
      isPreview,
      permissions.allowedModules,
      permissions.canEditRateCards,
      permissions.canManageStaff,
      permissions.canViewClientFinancials,
      permissions.canViewOpex,
      permissions.canViewScfAndTooling,
      permissions.canViewSupportTickets,
    ]
  );

  useEffect(() => {
    void loadLiveDirectorData(false);
  }, [loadLiveDirectorData]);

  // Derived Executive Data
  const mergedLedger = useMemo(
    () => mergeOrdersIntoPpmseLedger(INITIAL_PPMSE_LEDGER, orders),
    [orders]
  );

  const ledgerSummary = useMemo(
    () => summarizePpmseLedger(mergedLedger, ledgerPeriod),
    [mergedLedger, ledgerPeriod]
  );

  const filteredLedgerRows = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return mergedLedger.filter((row) => {
      if (
        ledgerStatusFilter !== 'all' &&
        row.settlement_state !== ledgerStatusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        row.order_code.toLowerCase().includes(q) ||
        row.brand_name.toLowerCase().includes(q) ||
        row.category_label.toLowerCase().includes(q)
      );
    });
  }, [mergedLedger, ledgerStatusFilter, ledgerSearch]);

  const pulse = useMemo(
    () =>
      buildEcosystemPulse(
        partners,
        orders,
        securityFlags,
        agingAlerts,
        commitments
      ),
    [partners, orders, securityFlags, agingAlerts, commitments]
  );

  const filteredPartners = useMemo(
    () =>
      filterPartnersForDirector(
        partners,
        roleFilter,
        kybStatusFilter,
        partnerSearch
      ),
    [partners, roleFilter, kybStatusFilter, partnerSearch]
  );

  const filteredOrders = useMemo(
    () => filterOrdersForDirector(orders, orderFilter, orderSearch),
    [orders, orderFilter, orderSearch]
  );

  const simCard = useMemo(
    () => rateCards.find((c) => c.category === simCategory) ?? rateCards[0],
    [rateCards, simCategory]
  );

  const simPricing = useMemo(() => {
    const calc = calculateRateCardPricing(simCard);
    const isEnterprise = simMoq >= simCard.enterprise_moq_threshold;
    const unitPrice = isEnterprise
      ? calc.enterpriseSellingPriceIdr
      : calc.starterSellingPriceIdr;
    const unitMargin = isEnterprise
      ? calc.enterpriseUnitMarginIdr
      : calc.starterUnitMarginIdr;
    const marginPct = isEnterprise
      ? clampEnterpriseMarginPct(simCard.enterprise_margin_pct)
      : clampStarterMarginPct(simCard.starter_margin_pct);
    return {
      isEnterprise,
      unitPrice,
      unitMargin,
      marginPct,
      totalContractIdr: unitPrice * simMoq,
      totalRevenueIdr: unitMargin * simMoq,
    };
  }, [simCard, simMoq]);

  // Action Handlers
  const handleExportCsv = () => {
    const csv = exportPpmseLedgerCsv(filteredLedgerRows, currency);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `DHID-PPMSE-Ledger-${ledgerPeriod}-${currency}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    setFeedback({
      type: 'success',
      text: `Laporan Buku Besar PPMSE (${filteredLedgerRows.length} baris · ${currency}) berhasil diunduh.`,
    });
  };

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

  const handleSaveAllRateCards = async () => {
    setFeedback(null);
    setSavingRateCategory('__all__');
    const normalizedAll = rateCards.map((card) => ({
      ...card,
      starter_margin_pct: clampStarterMarginPct(card.starter_margin_pct),
      enterprise_margin_pct: clampEnterpriseMarginPct(card.enterprise_margin_pct),
    }));
    setRateCards(normalizedAll);

    if (!isPreview) {
      for (const card of normalizedAll) {
        await upsertInternalRateCardInDb(card, false);
      }
    }
    setSavingRateCategory(null);
    setFeedback({
      type: 'success',
      text: `Seluruh ${normalizedAll.length} kategori Rate Card berhasil dinormalisasi dan disimpan.`,
    });
  };

  const handlePartnerKybAction = async (
    partnerId: string,
    decision: Extract<KybStatus, 'verified' | 'rejected'>
  ) => {
    setFeedback(null);
    const target = partners.find((p) => p.id === partnerId);
    if (!target) return;

    const note = kybNoteDrafts[partnerId]?.trim();
    setPartners((prev) =>
      applyPartnerKybDecision(prev, partnerId, decision, note)
    );

    if (!isPreview && !partnerId.startsWith('kyb-cand-')) {
      const nextKybData = note
        ? { ...(target.kyb_data ?? {}), directorNote: note }
        : target.kyb_data;
      const res = await updateUserKybStatus(partnerId, decision, nextKybData);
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
          ? `Mitra ${target.brand_name} (${
              ROLE_LABELS[target.role as PartnerRole] ?? target.role
            }) disetujui & diaktifkan (kyb_status = verified).`
          : `Pengajuan KYB ${target.brand_name} ditandai ditolak (kyb_status = rejected).`,
    });
  };

  const handleOrderIntervention = async (
    orderCode: string,
    patch: Partial<
      Pick<
        DirectorOrderIntervention,
        | 'assigned_factory'
        | 'assigned_hub'
        | 'assigned_logistics'
        | 'assigned_legal'
        | 'bl_awb_uploaded'
        | 'escrow_frozen'
        | 'legal_permit_unlocked'
        | 'dispute_note'
        | 'stage'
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
        assigned_hub: updatedOrder.assigned_hub,
        assigned_logistics: updatedOrder.assigned_logistics,
        assigned_legal: updatedOrder.assigned_legal,
        bl_awb_uploaded: updatedOrder.bl_awb_uploaded,
        stage: updatedOrder.stage,
        dispute_note: updatedOrder.dispute_note,
      },
      isPreview
    );

    setFeedback({ type: 'success', text: message });
  };

  const handleKurDecision = (
    factoryCode: string,
    action: 'upgrade' | 'review'
  ) => {
    setKurScores((prev) =>
      prev.map((fac) => {
        if (fac.factory_code !== factoryCode) return fac;
        if (action === 'upgrade') {
          return {
            ...fac,
            kur_score: Math.min(900, fac.kur_score + 25),
            credit_limit_idr: fac.credit_limit_idr + 150_000_000,
            risk_tier: fac.kur_score + 25 >= 820 ? 'Prime (A)' : 'Standard (B)',
          };
        }
        return {
          ...fac,
          risk_tier: 'Pantauan Khusus (C)',
        };
      })
    );
    setFeedback({
      type: 'success',
      text:
        action === 'upgrade'
          ? `Rekomendasi kenaikan limit KUR untuk pabrik ${factoryCode} diteruskan ke konsorsium perbankan.`
          : `Pabrik ${factoryCode} ditempatkan pada status Pantauan Khusus (C) untuk audit kapasitas.`,
    });
  };

  const handleToolingStatusChange = (
    assetCode: string,
    status: CoOwnedToolingAsset['status']
  ) => {
    setToolingAssets((prev) =>
      prev.map((a) => (a.asset_code === assetCode ? { ...a, status } : a))
    );
    setFeedback({
      type: 'success',
      text: `Status kustodian aset mold ${assetCode} diperbarui menjadi "${status}".`,
    });
  };

  const handleAgingAction = (
    rackCode: string,
    actionTaken: NonNullable<StorageAgingAlert['action_taken']>
  ) => {
    setAgingAlerts((prev) =>
      prev.map((a) =>
        a.rack_code === rackCode ? { ...a, action_taken: actionTaken } : a
      )
    );
    setFeedback({
      type: 'success',
      text: `Tindakan "${actionTaken}" diterapkan untuk Rak ${rackCode}.`,
    });
  };

  const handleToggleSecurityFlag = (flagCode: string) => {
    let resolvedNext = true;
    setSecurityFlags((prev) =>
      prev.map((flag) => {
        if (flag.flag_code !== flagCode) return flag;
        resolvedNext = !flag.resolved;
        return { ...flag, resolved: resolvedNext };
      })
    );
    setFeedback({
      type: 'success',
      text: resolvedNext
        ? `Temuan audit ${flagCode} telah ditandai selesai dan dicatat dalam log tata kelola direksi.`
        : `Temuan audit ${flagCode} dibuka kembali untuk investigasi lanjutan.`,
    });
  };

  const opexSummary = useMemo(
    () => summarizeCorporateOpex(opexLogs),
    [opexLogs]
  );

  const filteredTickets = useMemo(
    () => filterInternalTickets(tickets, ticketStatusFilter, ticketSearch),
    [tickets, ticketStatusFilter, ticketSearch]
  );

  const openTicketCount = useMemo(
    () => tickets.filter((t) => t.status !== 'Selesai').length,
    [tickets]
  );

  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!permissions.canManageStaff) return;

    const emailCheck = validateInternalStaffEmail(staffEmailInput);
    if (!emailCheck.valid) {
      setFeedback({
        type: 'error',
        text: emailCheck.error ?? 'Email korporat tidak valid.',
      });
      return;
    }

    const cleanName = staffNameInput.trim();
    if (cleanName.length < 2) {
      setFeedback({
        type: 'error',
        text: 'Masukkan nama lengkap staf minimal 2 karakter.',
      });
      return;
    }

    const cleanDept =
      staffDeptInput.trim() || DEPARTMENT_PRESETS[staffRoleInput];

    const newMember: InternalStaffMember = {
      id: `invite-${Date.now()}`,
      email: emailCheck.normalizedEmail,
      full_name: cleanName,
      role: staffRoleInput,
      department_title: cleanDept,
      is_staff_active: true,
      invite_status: 'Menunggu Login Pertama',
      created_at: new Date().toISOString(),
    };

    setInternalStaff((prev) => {
      const exists = prev.some(
        (m) => m.email.toLowerCase() === emailCheck.normalizedEmail
      );
      if (exists) {
        return prev.map((m) =>
          m.email.toLowerCase() === emailCheck.normalizedEmail
            ? {
                ...m,
                full_name: cleanName,
                role: staffRoleInput,
                department_title: cleanDept,
                is_staff_active: true,
              }
            : m
        );
      }
      return [newMember, ...prev];
    });

    const dbRes = await inviteOrAssignInternalStaffInDb(
      {
        email: emailCheck.normalizedEmail,
        full_name: cleanName,
        role: staffRoleInput,
        department_title: cleanDept,
      },
      isPreview
    );

    setStaffEmailInput('');
    setStaffNameInput('');
    setFeedback(
      dbRes.error
        ? {
            type: 'error',
            text: `Undangan staf tersimpan di konsol. Catatan Supabase: ${dbRes.error}`,
          }
        : {
            type: 'success',
            text: `Akses divisi ${INTERNAL_ROLE_LABELS[staffRoleInput]} diberikan untuk ${emailCheck.normalizedEmail}. Akun aktif otomatis saat staf login dengan email tersebut.`,
          }
    );
  };

  const handleToggleStaffActive = async (member: InternalStaffMember) => {
    setFeedback(null);
    if (!permissions.canManageStaff) return;
    if (member.role === 'super_admin' && member.email === profile.email) {
      setFeedback({
        type: 'error',
        text: 'Demi keamanan korporasi, Direktur Utama tidak dapat menangguhkan akunnya sendiri.',
      });
      return;
    }

    const nextActive = !member.is_staff_active;
    setInternalStaff((prev) =>
      prev.map((m) =>
        m.id === member.id ? { ...m, is_staff_active: nextActive } : m
      )
    );

    await toggleInternalStaffActiveInDb(member, nextActive, isPreview);
    setFeedback({
      type: 'success',
      text: nextActive
        ? `Akses internal ${member.full_name} (${INTERNAL_ROLE_LABELS[member.role]}) diaktifkan kembali.`
        : `Akses internal ${member.full_name} (${INTERNAL_ROLE_LABELS[member.role]}) ditangguhkan (Suspended).`,
    });
  };

  const handleCreateOpex = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!permissions.canViewOpex) return;

    const amount = Math.round(Number(opexAmountInput));
    if (!opexDescInput.trim() || !Number.isFinite(amount) || amount <= 0) {
      setFeedback({
        type: 'error',
        text: 'Isi deskripsi dan nominal pengeluaran korporasi yang valid.',
      });
      return;
    }

    const opexCode = `OPX-2026-${String(Math.floor(1210 + Math.random() * 880))}`;
    const newLog: CorporateOpexLog = {
      id: `opx-${Date.now()}`,
      opex_code: opexCode,
      category: opexCategoryInput,
      description: opexDescInput.trim(),
      amount_idr: amount,
      incurred_date: new Date().toISOString().slice(0, 10),
      approved_by: profile.full_name,
      status: 'Diajukan',
    };

    setOpexLogs((prev) => [newLog, ...prev]);
    await createCorporateOpexLogInDb(
      {
        opex_code: newLog.opex_code,
        category: newLog.category,
        description: newLog.description,
        amount_idr: newLog.amount_idr,
        incurred_date: newLog.incurred_date,
        approved_by: newLog.approved_by,
        status: newLog.status,
      },
      isPreview
    );

    setOpexDescInput('');
    setFeedback({
      type: 'success',
      text: `Catatan OpEx internal ${opexCode} dicatat terpisah dari Rekening Escrow Klien.`,
    });
  };

  const handleUpdateOpexStatus = async (
    opexCode: string,
    nextStatus: CorporateOpexLog['status']
  ) => {
    setFeedback(null);
    if (!permissions.canViewOpex) return;

    setOpexLogs((prev) =>
      prev.map((row) =>
        row.opex_code === opexCode
          ? { ...row, status: nextStatus, approved_by: profile.full_name }
          : row
      )
    );
    await updateCorporateOpexStatusInDb(
      opexCode,
      nextStatus,
      profile.full_name,
      isPreview
    );
    setFeedback({
      type: 'success',
      text: `Status biaya operasional ${opexCode} diperbarui menjadi "${nextStatus}".`,
    });
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!permissions.canViewSupportTickets) return;

    if (!ticketBrandInput.trim() || !ticketSubjectInput.trim()) {
      setFeedback({
        type: 'error',
        text: 'Masukkan nama Brand Pelapor dan ringkasan kendala tiket.',
      });
      return;
    }

    const ticketCode = `TKT-2026-${String(Math.floor(420 + Math.random() * 550))}`;
    const slaTarget =
      ticketPriorityInput === 'Tinggi'
        ? 12
        : ticketPriorityInput === 'Sedang'
        ? 24
        : 48;

    const newTicket: InternalTicket = {
      id: `tkt-${Date.now()}`,
      ticket_code: ticketCode,
      requester_brand: ticketBrandInput.trim(),
      masked_spk_ref: ticketSpkInput.trim() || 'DHID-SPK-882',
      masked_factory_code: 'DHID-FAC-882',
      subject: ticketSubjectInput.trim(),
      priority: ticketPriorityInput,
      sla_deadline_hours: slaTarget,
      elapsed_hours: 0,
      assigned_dept: ticketDeptInput,
      status: 'Terbuka',
      created_at: new Date().toISOString(),
    };

    setTickets((prev) => [newTicket, ...prev]);
    await createInternalTicketInDb(
      {
        ticket_code: newTicket.ticket_code,
        requester_brand: newTicket.requester_brand,
        masked_spk_ref: newTicket.masked_spk_ref,
        masked_factory_code: newTicket.masked_factory_code,
        subject: newTicket.subject,
        priority: newTicket.priority,
        sla_deadline_hours: newTicket.sla_deadline_hours,
        elapsed_hours: newTicket.elapsed_hours,
        assigned_dept: newTicket.assigned_dept,
        status: newTicket.status,
      },
      isPreview
    );

    setTicketBrandInput('');
    setTicketSubjectInput('');
    setFeedback({
      type: 'success',
      text: `Tiket eskalasi ${ticketCode} dibuat (identitas pabrik tetap terenkripsi ${newTicket.masked_factory_code}).`,
    });
  };

  const handleUpdateTicketStatus = async (
    ticketCode: string,
    status: InternalTicket['status']
  ) => {
    setFeedback(null);
    if (!permissions.canViewSupportTickets) return;

    const note =
      status === 'Dieskalasi'
        ? `Dieskalasi oleh ${profile.full_name} untuk penanganan SLA prioritas.`
        : status === 'Selesai'
        ? `Diselesaikan oleh ${profile.full_name} tanpa membuka data pabrik.`
        : undefined;

    setTickets((prev) =>
      prev.map((t) =>
        t.ticket_code === ticketCode
          ? { ...t, status, ...(note ? { resolution_note: note } : {}) }
          : t
      )
    );
    await updateInternalTicketStatusInDb(
      ticketCode,
      { status, ...(note ? { resolution_note: note } : {}) },
      isPreview
    );
    setFeedback({
      type: 'success',
      text: `Tiket ${ticketCode} diperbarui ke status "${status}".`,
    });
  };

  const handleToggleComplianceStatus = (code: string) => {
    if (!permissions.canViewCompliance) return;
    setComplianceItems((prev) =>
      prev.map((item) => {
        if (item.code !== code) return item;
        const nextStatus: CorporateComplianceItem['status'] =
          item.status === 'Patuh / Selesai'
            ? 'Mendekati Jatuh Tempo'
            : 'Patuh / Selesai';
        return { ...item, status: nextStatus };
      })
    );
    setFeedback({
      type: 'success',
      text: `Status kepatuhan ${code} diperbarui dalam daftar audit PT Domestiq Hub Indonesia.`,
    });
  };

  const allNavItems: Array<{
    key: ExecutiveModuleKey;
    label: string;
    badge?: string;
    icon: typeof Coins;
  }> = [
    {
      key: 'overview',
      label: 'Ringkasan Eksekutif',
      icon: LayoutDashboard,
    },
    {
      key: 'ppmse_ledger',
      label: 'PPMSE Ledger & Escrow',
      icon: Landmark,
    },
    {
      key: 'rate_cards',
      label: 'Rate Card & Margin',
      icon: Sliders,
    },
    {
      key: 'kyb_curation',
      label: 'Persetujuan KYB Mitra',
      badge:
        pulse.pendingKybCount > 0 ? String(pulse.pendingKybCount) : undefined,
      icon: Users,
    },
    {
      key: 'spk_intervention',
      label: 'Orkestrasi SPK & Sengketa',
      badge:
        permissions.canEmergencyOverrideEscrow && pulse.frozenEscrowCount > 0
          ? String(pulse.frozenEscrowCount)
          : pulse.overdueAgingCount > 0
          ? String(pulse.overdueAgingCount)
          : undefined,
      icon: GitBranch,
    },
    {
      key: 'security_audit',
      label: permissions.canViewScfAndTooling
        ? 'SCF, KUR & Audit Keamanan'
        : 'Skor KUR & Audit AML/NDA',
      badge:
        pulse.activeSecurityFlagsCount > 0
          ? String(pulse.activeSecurityFlagsCount)
          : undefined,
      icon: ShieldAlert,
    },
    {
      key: 'staff_access',
      label: 'Tim & Divisi Internal',
      badge: String(internalStaff.filter((s) => s.is_staff_active).length),
      icon: UserCheck,
    },
    {
      key: 'corporate_ops',
      label:
        permissions.role === 'ops_support'
          ? 'Tiket Eskalasi & SLA'
          : permissions.role === 'ops_finance'
          ? 'OpEx PT & Kepatuhan'
          : 'OpEx, Tiket SLA & PT',
      badge: openTicketCount > 0 && permissions.canViewSupportTickets
        ? String(openTicketCount)
        : undefined,
      icon: permissions.role === 'ops_support' ? Headphones : Receipt,
    },
  ];

  const navItems = allNavItems.filter((item) =>
    permissions.allowedModules.includes(item.key)
  );

  // Visual proportions for Overview & Ledger bar breakdown
  const gmvTotal = Math.max(1, ledgerSummary.totalGmvIdr);
  const escrowSharePct = Math.round(
    (ledgerSummary.totalEscrowPassThroughIdr / gmvTotal) * 100
  );
  const revenueSharePct = Math.max(0, 100 - escrowSharePct);

  // Suspended / Inactive Internal Staff Security Gate
  if (profile.is_staff_active === false || permissions.allowedModules.length === 0) {
    return (
      <div className="min-h-screen bg-[#09090B] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-amber-400">
            <Lock className="w-5 h-5" aria-hidden="true" />
            <h1 className="text-base font-bold">
              Akses Konsol Internal Ditangguhkan
            </h1>
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed">
            Akun staf internal <span className="font-semibold text-white">{profile.email}</span>{' '}
            saat ini berstatus non-aktif (Suspended) atau tidak memiliki otoritas
            divisi aktif di PT Domestiq Hub Indonesia. Hubungi Direktur Utama untuk
            mengaktifkan kembali akses RBAC Anda.
          </p>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-2.5 px-4 rounded-lg bg-white text-[#09090B] text-xs font-bold hover:bg-zinc-200 transition-colors inline-flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Keluar Sesi</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col lg:flex-row">
      {/* Deep Obsidian #09090B Sidebar */}
      <aside className="w-full lg:w-72 bg-[#09090B] text-white shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-800 flex flex-col justify-between">
        <div className="p-5 sm:p-6 space-y-6">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold tracking-wider text-amber-400">
              {permissions.roleTitle}
            </p>
            <div className="flex items-center gap-1.5 text-lg font-bold tracking-tight">
              <span className="text-white">DomestiqHub</span>
              <span className="text-[#10B981]">ID</span>
            </div>
            <p className="text-xs text-zinc-400">
              {profile.department_title || 'PT Domestiq Hub Indonesia'}
            </p>
          </div>

          <nav
            aria-label="Navigasi Executive Command Center"
            className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = resolvedModule === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveModule(item.key);
                    setFeedback(null);
                  }}
                  className={`px-3 py-2.5 rounded-lg text-xs font-semibold flex items-center justify-between gap-2.5 transition-colors whitespace-nowrap shrink-0 lg:w-full text-left ${
                    isActive
                      ? 'bg-zinc-900 text-amber-300 border border-amber-500/30'
                      : 'text-zinc-300 hover:bg-zinc-900/70 hover:text-white border border-transparent'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-amber-400' : 'text-zinc-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-[#10B981] font-mono-tabular text-[11px] shrink-0">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact Role-Scoped Health Summary in Sidebar */}
          <div className="hidden lg:block pt-4 border-t border-zinc-800/80 space-y-2 text-xs">
            <p className="text-[11px] font-medium text-zinc-400">
              Ringkasan Operasi Aktif
            </p>
            {permissions.allowedModules.includes('kyb_curation') && (
              <div className="flex items-center justify-between text-zinc-300">
                <span>Mitra Terverifikasi</span>
                <span className="font-mono-tabular font-semibold text-white">
                  {pulse.verifiedPartners} / {pulse.totalPartners}
                </span>
              </div>
            )}
            {permissions.allowedModules.includes('spk_intervention') && (
              <div className="flex items-center justify-between text-zinc-300">
                <span>SPK Produksi Aktif</span>
                <span className="font-mono-tabular font-semibold text-[#10B981]">
                  {orders.length} Order
                </span>
              </div>
            )}
            {permissions.canManageStorageAging && (
              <div className="flex items-center justify-between text-zinc-300">
                <span>Aging Gudang &gt;60h</span>
                <span className="font-mono-tabular font-semibold text-amber-400">
                  {pulse.overdueAgingCount} Rak
                </span>
              </div>
            )}
            {permissions.canViewSupportTickets && (
              <div className="flex items-center justify-between text-zinc-300">
                <span>Tiket SLA Aktif</span>
                <span className="font-mono-tabular font-semibold text-amber-400">
                  {openTicketCount} Tiket
                </span>
              </div>
            )}
            {permissions.canViewClientFinancials && (
              <div className="flex items-center justify-between text-zinc-300">
                <span>Transaksi Ledger</span>
                <span className="font-mono-tabular font-semibold text-[#10B981]">
                  {mergedLedger.length} Batch
                </span>
              </div>
            )}
            {permissions.canViewOpex && (
              <div className="flex items-center justify-between text-zinc-300">
                <span>Catatan OpEx PT</span>
                <span className="font-mono-tabular font-semibold text-white">
                  {opexLogs.length} Pos
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="hidden lg:block p-5 border-t border-zinc-800 space-y-3">
          <div>
            <p className="text-xs font-semibold text-white">{profile.full_name}</p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              {permissions.authoritySubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-2 px-3 rounded-lg border border-zinc-700 text-xs font-semibold text-zinc-300 hover:text-white hover:bg-zinc-900 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Keluar Sesi Internal</span>
          </button>
        </div>
      </aside>

      {/* Main Content Canvas */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-amber-700">
              {permissions.role === 'super_admin'
                ? 'Executive Command Center'
                : `Portal Internal · ${permissions.roleTitle}`}{' '}
              · {isPreview ? 'Mode Pratinjau Terisolasi' : 'Koneksi Live Supabase'} ·{' '}
              <span className="font-mono-tabular text-slate-500">
                Sinkron: {lastSyncedAt}
              </span>
            </p>
            <h1 className="text-lg font-bold text-[#0F172A] truncate">
              {navItems.find((n) => n.key === resolvedModule)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              disabled={syncingDb}
              onClick={() => void loadLiveDirectorData(true)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncingDb ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{syncingDb ? 'Menyinkronkan...' : 'Sinkronkan DB'}</span>
            </button>

            {/* Currency Switcher only rendered for financial roles */}
            {(permissions.canViewClientFinancials || permissions.canViewOpex) && (
              <div
                role="group"
                aria-label="Pemilih Mata Uang"
                className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200 shrink-0"
              >
                {(['IDR', 'USD', 'SGD'] as CurrencyCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrency(code)}
                    className={`px-2.5 py-1 rounded text-xs font-mono-tabular font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      currency === code
                        ? 'bg-[#09090B] text-amber-300'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="lg:hidden px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
                <AlertTriangle
                  className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="w-4 h-4 text-[#059669] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* MODULE 0: RINGKASAN EKSEKUTIF & PULSE EKOSISTEM (super_admin ONLY) */}
          {resolvedModule === 'overview' &&
            permissions.allowedModules.includes('overview') && (
            <div className="space-y-6">
              {/* Actionable Triage Strip */}
              <section
                aria-label="Antrean Keputusan Direksi"
                className="bg-white border border-slate-200 rounded-xl p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Tindakan Prioritas Direksi Hari Ini
                    </h2>
                    <p className="text-xs text-slate-500">
                      Klik item di bawah untuk langsung menuju modul keputusan.
                    </p>
                  </div>
                  <span className="text-xs font-mono-tabular text-slate-500">
                    6 Portal Terintegrasi
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setKybStatusFilter('submitted');
                      setActiveModule('kyb_curation');
                    }}
                    className="p-3.5 rounded-lg border border-slate-200 hover:border-amber-400 hover:bg-amber-50/40 text-left transition-colors"
                  >
                    <p className="text-xs text-slate-500">Review KYB Mitra</p>
                    <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F172A]">
                      {pulse.pendingKybCount}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-amber-700 inline-flex items-center gap-1">
                      <span>Buka Kurasi</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOrderFilter('frozen');
                      setActiveModule('spk_intervention');
                    }}
                    className="p-3.5 rounded-lg border border-slate-200 hover:border-red-300 hover:bg-red-50/30 text-left transition-colors"
                  >
                    <p className="text-xs text-slate-500">Escrow Dibekukan</p>
                    <p className="mt-1 text-xl font-bold font-mono-tabular text-red-700">
                      {pulse.frozenEscrowCount}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-red-700 inline-flex items-center gap-1">
                      <span>Tinjau Sengketa</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOrderFilter('legal_locked');
                      setActiveModule('spk_intervention');
                    }}
                    className="p-3.5 rounded-lg border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/30 text-left transition-colors"
                  >
                    <p className="text-xs text-slate-500">Legal Gate Terkunci</p>
                    <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F172A]">
                      {pulse.lockedLegalCount}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-[#059669] inline-flex items-center gap-1">
                      <span>Periksa Izin</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveModule('security_audit')}
                    className="p-3.5 rounded-lg border border-slate-200 hover:border-amber-400 hover:bg-amber-50/40 text-left transition-colors"
                  >
                    <p className="text-xs text-slate-500">Aging Gudang &gt;60h</p>
                    <p className="mt-1 text-xl font-bold font-mono-tabular text-amber-700">
                      {pulse.overdueAgingCount}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-amber-700 inline-flex items-center gap-1">
                      <span>Kelola Surcharge</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveModule('security_audit')}
                    className="p-3.5 rounded-lg border border-slate-200 hover:border-slate-400 hover:bg-slate-50 text-left transition-colors"
                  >
                    <p className="text-xs text-slate-500">Flag AML &amp; NDA</p>
                    <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F172A]">
                      {pulse.activeSecurityFlagsCount}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1">
                      <span>Audit Keamanan</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </p>
                  </button>
                </div>
              </section>

              {/* 4 KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">
                    Total GMV Terkelola (Des 2026)
                  </p>
                  <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-[#0F172A]">
                    {formatCurrencyAmount(ledgerSummary.totalGmvIdr, currency)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {mergedLedger.length} batch manufaktur &amp; ekspor
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">
                    Dana Titipan Bank Escrow
                  </p>
                  <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-amber-700">
                    {formatCurrencyAmount(
                      ledgerSummary.totalEscrowPassThroughIdr,
                      currency
                    )}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Pass-through liability ({escrowSharePct}% dari GMV)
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
                    Take-rate bersih {revenueSharePct}% · Pasca-pajak{' '}
                    {formatCurrencyAmount(
                      ledgerSummary.netAfterTaxProfitIdr,
                      currency
                    )}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">
                    Likuiditas Supply Chain Finance
                  </p>
                  <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-[#0F172A]">
                    {formatCurrencyAmount(
                      pulse.totalInvestorCommitmentsIdr,
                      currency
                    )}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {commitments.length} komitmen aktif investor institusi
                  </p>
                </div>
              </div>

              {/* Split Visual: Cashflow Proportion Bar & 6 Partner Portals Matrix */}
              <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
                {/* Visual GMV Split & Category Margins (2 cols) */}
                <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      Komposisi Pemisahan Dana PPMSE
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Rasio hak mitra (Escrow) vs margin korporat PT Domestiq Hub
                      Indonesia.
                    </p>
                  </div>

                  {/* Proportional Stacked Bar */}
                  <div className="space-y-2">
                    <div className="h-4 w-full rounded-lg overflow-hidden bg-slate-100 flex">
                      <div
                        style={{ width: `${escrowSharePct}%` }}
                        className="bg-amber-500 h-full"
                        title={`Dana Titipan Escrow (${escrowSharePct}%)`}
                      />
                      <div
                        style={{ width: `${revenueSharePct}%` }}
                        className="bg-[#059669] h-full"
                        title={`Net Platform Revenue (${revenueSharePct}%)`}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600 font-mono-tabular">
                      <span>Escrow Mitra: {escrowSharePct}%</span>
                      <span className="font-semibold text-[#059669]">
                        Net Revenue DHID: {revenueSharePct}%
                      </span>
                    </div>
                  </div>

                  {/* Top Category Rate Card Margin Bars */}
                  <div className="pt-3 border-t border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[#0F172A]">
                        Margin Starter Tertinggi per Kategori
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveModule('rate_cards')}
                        className="text-xs font-semibold text-[#059669] hover:underline whitespace-nowrap"
                      >
                        Ubah Rate Card
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {[...rateCards]
                        .sort((a, b) => b.starter_margin_pct - a.starter_margin_pct)
                        .slice(0, 5)
                        .map((card) => (
                          <div key={card.category} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-700 font-medium">
                                {card.category_label}
                              </span>
                              <span className="font-mono-tabular font-semibold text-[#0F172A]">
                                {card.starter_margin_pct}% Starter ·{' '}
                                {card.enterprise_margin_pct}% Ent
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                              <div
                                style={{
                                  width: `${Math.min(
                                    100,
                                    (card.starter_margin_pct / 35) * 100
                                  )}%`,
                                }}
                                className="h-full bg-[#09090B]"
                              />
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </section>

                {/* 6 Partner Ecosystems Matrix (3 cols) */}
                <section className="xl:col-span-3 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#0F172A]">
                        Jaringan 6 Portal Ekosistem DomestiqHubID
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Status kapasitas mitra terkurasi di seluruh lini rantai
                        pasok.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setRoleFilter('all');
                        setKybStatusFilter('all');
                        setActiveModule('kyb_curation');
                      }}
                      className="text-xs font-semibold text-[#059669] hover:underline whitespace-nowrap"
                    >
                      Lihat Semua Mitra
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {(Object.keys(ROLE_LABELS) as PartnerRole[]).map((roleKey) => {
                      const stats = pulse.roleCounts[roleKey];
                      return (
                        <div
                          key={roleKey}
                          className="p-4 rounded-lg border border-slate-200 bg-[#F8FAFC] flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-bold text-[#0F172A]">
                                {ROLE_LABELS[roleKey]}
                              </p>
                              <Building2
                                className="w-3.5 h-3.5 text-slate-400 shrink-0"
                                aria-hidden="true"
                              />
                            </div>
                            <p className="mt-2 text-base font-bold font-mono-tabular text-[#0F172A] whitespace-nowrap">
                              {stats.verified} Aktif{' '}
                              <span className="text-xs font-normal text-slate-500">
                                / {stats.total} terdaftar
                              </span>
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 text-xs">
                            <span className="text-slate-500 font-mono-tabular">
                              {stats.pending} menunggu
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setRoleFilter(roleKey);
                                setKybStatusFilter('all');
                                setActiveModule('kyb_curation');
                              }}
                              className="font-semibold text-[#059669] hover:underline whitespace-nowrap"
                            >
                              Kelola
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Latest Active Orchestrated Orders Preview */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Monitor Orkestrasi SPK &amp; Escrow Terbaru
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveModule('spk_intervention')}
                    className="text-xs font-semibold text-[#059669] hover:underline whitespace-nowrap"
                  >
                    Buka Konsol Intervensi Penuh
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4 whitespace-nowrap">Order / SPK</th>
                        <th className="py-3 px-4 whitespace-nowrap">Brand Owner</th>
                        <th className="py-3 px-4 whitespace-nowrap">Pabrik &amp; Logistik</th>
                        <th className="py-3 px-4 whitespace-nowrap">Tahap</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Nilai Escrow</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {orders.slice(0, 5).map((ord) => (
                        <tr key={ord.order_code} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="font-mono-tabular font-bold text-[#0F172A]">
                              {ord.order_code}
                            </span>
                            <span className="mx-1.5 text-slate-400">·</span>
                            <span className="font-mono-tabular text-[#059669] font-semibold">
                              {ord.spk_code}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                            {ord.brand_name}
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {ord.assigned_factory} · {ord.assigned_logistics}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                ord.escrow_frozen
                                  ? 'text-red-700'
                                  : ord.stage === 'qc_passed_20'
                                  ? 'text-[#059669]'
                                  : 'text-amber-700'
                              }`}
                            >
                              {ord.escrow_frozen
                                ? 'Escrow Beku'
                                : STAGE_OPTIONS.find((s) => s.id === ord.stage)
                                    ?.label ?? ord.stage}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular font-bold text-[#0F172A] whitespace-nowrap">
                            {formatCurrencyAmount(ord.total_amount_idr, currency)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setOrderSearch(ord.order_code);
                                setOrderFilter('all');
                                setActiveModule('spk_intervention');
                              }}
                              className="font-semibold text-[#059669] hover:underline"
                            >
                              Intervensi
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* MODULE 1: RINGKASAN EKSEKUTIF & KEUANGAN (PPMSE LEDGER) */}
          {resolvedModule === 'ppmse_ledger' &&
            permissions.allowedModules.includes('ppmse_ledger') && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Pemisahan Arus Kas PPMSE &amp; Dana Titipan Bank Escrow
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Memisahkan total GMV dari dana titipan mitra (Pass-Through
                    Liability) serta pendapatan bersih dan estimasi pajak
                    korporasi PT Domestiq Hub Indonesia.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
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
                        className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                          ledgerPeriod === opt.id
                            ? 'bg-[#09090B] text-white'
                            : 'text-slate-600 hover:text-[#0F172A]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-3.5 py-2 rounded-lg bg-[#09090B] hover:bg-zinc-800 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Unduh Laporan CSV</span>
                  </button>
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

              {/* Escrow Waterfall 50 / 30 / 20 Breakdown */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs text-slate-500">
                    Alokasi Termin 1 · 50% DP Produksi
                  </p>
                  <p className="mt-1 text-lg font-bold font-mono-tabular text-[#0F172A]">
                    {formatCurrencyAmount(
                      Math.round(ledgerSummary.totalEscrowPassThroughIdr * 0.5),
                      currency
                    )}
                  </p>
                </div>
                <div className="md:border-l md:border-slate-200 md:pl-4">
                  <p className="text-xs text-slate-500">
                    Alokasi Termin 2 · 30% Inbound Hub 3PL
                  </p>
                  <p className="mt-1 text-lg font-bold font-mono-tabular text-[#0F172A]">
                    {formatCurrencyAmount(
                      Math.round(ledgerSummary.totalEscrowPassThroughIdr * 0.3),
                      currency
                    )}
                  </p>
                </div>
                <div className="md:border-l md:border-slate-200 md:pl-4">
                  <p className="text-xs text-slate-500">
                    Alokasi Termin 3 · 20% QC Final / B/L Ekspor
                  </p>
                  <p className="mt-1 text-lg font-bold font-mono-tabular text-[#059669]">
                    {formatCurrencyAmount(
                      Math.round(ledgerSummary.totalEscrowPassThroughIdr * 0.2),
                      currency
                    )}
                  </p>
                </div>
              </div>

              {/* Ledger Table with Search & Filter */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      Buku Besar Pemisahan Escrow &amp; Pendapatan Korporat
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Menampilkan {filteredLedgerRows.length} transaksi · Mata uang{' '}
                      {currency}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search
                        className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={ledgerSearch}
                        onChange={(e) => setLedgerSearch(e.target.value)}
                        placeholder="Cari order / brand..."
                        aria-label="Cari buku besar PPMSE"
                        className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs w-48 focus:outline-none focus:border-[#059669]"
                      />
                    </div>

                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                      {(
                        [
                          'all',
                          'Sebagian Cair',
                          'Escrow Terkunci',
                          'Selesai',
                        ] as const
                      ).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setLedgerStatusFilter(st)}
                          className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap transition-colors ${
                            ledgerStatusFilter === st
                              ? 'bg-white text-[#0F172A] shadow-sm'
                              : 'text-slate-600 hover:text-[#0F172A]'
                          }`}
                        >
                          {st === 'all' ? 'Semua' : st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4 whitespace-nowrap">Order / Brand</th>
                        <th className="py-3 px-4 whitespace-nowrap">Kategori</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">GMV</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">
                          Escrow Pass-Through
                        </th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">
                          Net Revenue PT DHID
                        </th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">
                          Estimasi Pajak
                        </th>
                        <th className="py-3 px-4 whitespace-nowrap">
                          Status Settlement
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {filteredLedgerRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-8 px-4 text-center text-slate-500"
                          >
                            Tidak ada entri buku besar yang cocok dengan filter
                            saat ini.
                          </td>
                        </tr>
                      ) : (
                        filteredLedgerRows.map((row) => (
                          <tr key={row.ledger_code} className="hover:bg-slate-50/70">
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="font-mono-tabular font-bold text-[#0F172A]">
                                {row.order_code}
                              </p>
                              <p className="text-slate-500">{row.brand_name}</p>
                            </td>
                            <td className="py-3.5 px-4 text-slate-700">
                              {row.category_label}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-[#0F172A] whitespace-nowrap">
                              {formatCurrencyAmount(row.gmv_idr, currency)}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-tabular text-amber-700 whitespace-nowrap">
                              {formatCurrencyAmount(
                                row.escrow_pass_through_idr,
                                currency
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-tabular font-bold text-[#059669] whitespace-nowrap">
                              {formatCurrencyAmount(
                                row.net_platform_revenue_idr,
                                currency
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-600 whitespace-nowrap">
                              {formatCurrencyAmount(
                                row.ppmse_tax_estimate_idr,
                                currency
                              )}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  row.settlement_state === 'Selesai'
                                    ? 'text-[#059669]'
                                    : row.settlement_state === 'Escrow Terkunci'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {row.settlement_state}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* MODULE 2: KENDALI MARGIN & RATE CARD DINAMIS (super_admin ONLY) */}
          {resolvedModule === 'rate_cards' &&
            permissions.canEditRateCards && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Kendali Margin &amp; Rate Card Dinamis (public.internal_rate_cards)
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Atur Base HPP pabrik, Starter Margin (20%–35%), dan Enterprise
                    Tier Margin (8%–10% untuk MOQ ≥ 5.000 pcs) di seluruh 9
                    kategori produk.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={savingRateCategory === '__all__'}
                  onClick={() => void handleSaveAllRateCards()}
                  className="px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Simpan Semua 9 Kategori</span>
                </button>
              </div>

              {/* Interactive Tier Pricing Simulator */}
              <section className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 lg:grid-cols-4 gap-4 items-center">
                <div>
                  <label
                    htmlFor="sim-cat"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Simulasi Harga Kategori
                  </label>
                  <select
                    id="sim-cat"
                    value={simCategory}
                    onChange={(e) =>
                      setSimCategory(
                        e.target.value as InternalRateCard['category']
                      )
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                  >
                    {rateCards.map((c) => (
                      <option key={c.category} value={c.category}>
                        {c.category_label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="sim-moq"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Uji Kuantitas Order (MOQ pcs)
                  </label>
                  <input
                    id="sim-moq"
                    type="number"
                    min={50}
                    step={100}
                    value={simMoq}
                    onChange={(e) =>
                      setSimMoq(Math.max(10, Number(e.target.value) || 50))
                    }
                    className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Tier Aktif ({simPricing.isEnterprise ? 'Enterprise ≥5k' : 'Starter'})
                  </p>
                  <p className="mt-1 text-base font-bold font-mono-tabular text-[#0F172A]">
                    {formatCurrencyAmount(simPricing.unitPrice, currency)} / unit
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono-tabular">
                    Margin {simPricing.marginPct}% ({formatCurrencyAmount(simPricing.unitMargin, currency)}/unit)
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Proyeksi Net Revenue PT DHID
                  </p>
                  <p className="mt-1 text-base font-bold font-mono-tabular text-[#059669]">
                    {formatCurrencyAmount(simPricing.totalRevenueIdr, currency)}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono-tabular">
                    Dari nilai kontrak {formatCurrencyAmount(simPricing.totalContractIdr, currency)}
                  </p>
                </div>
              </section>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-3 whitespace-nowrap">Kategori</th>
                        <th className="py-3 px-3 whitespace-nowrap">Base HPP (IDR)</th>
                        <th className="py-3 px-3 whitespace-nowrap">
                          Starter (20–35%)
                        </th>
                        <th className="py-3 px-3 whitespace-nowrap">
                          Enterprise (8–10%)
                        </th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">
                          Harga Starter
                        </th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">
                          Harga Enterprise
                        </th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {rateCards.map((card) => {
                        const pricing = calculateRateCardPricing(card);
                        return (
                          <tr key={card.category} className="hover:bg-slate-50/60">
                            <td className="py-3 px-3 font-bold text-[#0F172A] whitespace-nowrap">
                              {card.category_label}
                            </td>
                            <td className="py-3 px-3">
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
                                className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 font-mono-tabular text-xs focus:outline-none focus:border-[#059669]"
                              />
                            </td>
                            <td className="py-3 px-3">
                              <div className="inline-flex items-center gap-1">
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
                                  className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 font-mono-tabular text-xs focus:outline-none focus:border-[#059669]"
                                />
                                <span className="text-slate-500 font-mono-tabular">
                                  %
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="inline-flex items-center gap-1">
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
                                  className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 font-mono-tabular text-xs focus:outline-none focus:border-[#059669]"
                                />
                                <span className="text-slate-500 font-mono-tabular">
                                  %
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono-tabular font-semibold text-[#0F172A] whitespace-nowrap">
                              {formatCurrencyAmount(
                                pricing.starterSellingPriceIdr,
                                currency
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-mono-tabular font-semibold text-[#059669] whitespace-nowrap">
                              {formatCurrencyAmount(
                                pricing.enterpriseSellingPriceIdr,
                                currency
                              )}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={savingRateCategory === card.category}
                                onClick={() => void handleSaveRateCard(card)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#09090B] hover:bg-zinc-800 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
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
          {resolvedModule === 'kyb_curation' &&
            permissions.allowedModules.includes('kyb_curation') && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Persetujuan KYB/KYC &amp; Kurasi Mitra (public.profiles)
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Periksa dokumen legalitas NIB, NPWP/UBO, SIUJPT, dan kapasitas
                    mitra sebelum mengaktifkan akses penuh ekosistem.
                  </p>
                </div>

                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={partnerSearch}
                    onChange={(e) => setPartnerSearch(e.target.value)}
                    placeholder="Cari nama, brand, atau kode DHID..."
                    aria-label="Cari mitra KYB"
                    className="pl-8 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-xs w-64 focus:outline-none focus:border-[#059669]"
                  />
                </div>
              </div>

              {/* Dual Filter Bars: Role + KYB Status */}
              <div className="flex flex-wrap items-center justify-between gap-3">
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
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        roleFilter === r
                          ? 'bg-[#09090B] text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {r === 'all' ? 'Semua Peran' : ROLE_LABELS[r]}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                  {(
                    [
                      { id: 'all', label: 'Semua Status' },
                      { id: 'submitted', label: 'Submitted' },
                      { id: 'pending', label: 'Pending' },
                      { id: 'verified', label: 'Verified' },
                      { id: 'rejected', label: 'Rejected' },
                    ] as Array<{ id: 'all' | KybStatus; label: string }>
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setKybStatusFilter(st.id)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap transition-colors ${
                        kybStatusFilter === st.id
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-[#0F172A]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                {filteredPartners.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Tidak ada profil mitra yang sesuai dengan filter pencarian.
                  </div>
                ) : (
                  filteredPartners.map((partner) => {
                    const status = partner.kyb_status ?? 'pending';
                    const roleLabel =
                      ROLE_LABELS[partner.role as PartnerRole] ?? partner.role;
                    const isExpanded = expandedPartnerId === partner.id;
                    const kybEntries = formatKybDataEntries(partner.kyb_data);

                    return (
                      <div key={partner.id} className="p-5 space-y-4">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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
                              <span>·</span>
                              <span
                                className={`font-mono-tabular font-semibold ${
                                  status === 'verified'
                                    ? 'text-[#059669]'
                                    : status === 'rejected'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                Status: {status.toUpperCase()}
                              </span>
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

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedPartnerId(
                                  isExpanded ? null : partner.id
                                )
                              }
                              className="px-3 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <span>
                                {isExpanded
                                  ? 'Tutup Berkas KYB'
                                  : `Berkas KYB (${kybEntries.length})`}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={status === 'verified'}
                              onClick={() =>
                                void handlePartnerKybAction(
                                  partner.id,
                                  'verified'
                                )
                              }
                              className="px-3.5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap"
                            >
                              <ShieldCheck
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              <span>Setujui &amp; Aktifkan (verified)</span>
                            </button>

                            <button
                              type="button"
                              disabled={status === 'rejected'}
                              onClick={() =>
                                void handlePartnerKybAction(
                                  partner.id,
                                  'rejected'
                                )
                              }
                              className="px-3 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Tolak</span>
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                            <p className="text-xs font-bold text-[#0F172A]">
                              Dossier Verifikasi Legalitas &amp; Kapasitas Mitra
                            </p>
                            {kybEntries.length === 0 ? (
                              <p className="text-xs text-slate-500">
                                Mitra belum mengisi formulir KYB Tahap 2 secara
                                lengkap.
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                                {kybEntries.map((entry) => (
                                  <div key={entry.key}>
                                    <p className="text-[11px] text-slate-500">
                                      {entry.label}
                                    </p>
                                    <p className="font-mono-tabular font-semibold text-[#0F172A] mt-0.5">
                                      {entry.value}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row gap-2 sm:items-center">
                              <input
                                type="text"
                                value={kybNoteDrafts[partner.id] ?? ''}
                                onChange={(e) =>
                                  setKybNoteDrafts((prev) => ({
                                    ...prev,
                                    [partner.id]: e.target.value,
                                  }))
                                }
                                placeholder="Tambahkan catatan audit direksi / alasan penolakan (opsional)..."
                                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#059669]"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* MODULE 4: ORKESTRASI SPK & INTERVENSI SENGKETA */}
          {resolvedModule === 'spk_intervention' &&
            permissions.allowedModules.includes('spk_intervention') && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Orkestrasi Master Order → Sub-SPK &amp; Intervensi Sengketa
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {permissions.canEmergencyOverrideEscrow
                      ? 'Pemetaan penuh antara brand pemilik pesanan (khusus CEO) dengan SPK terenkripsi, pengalihan 4 mitra pelaksana, kontrol tahap produksi, dan pembekuan Escrow.'
                      : 'Orkestrasi Sub-SPK lintas pabrik, gudang hub, dan mitra logistik serta pengendalian aging penyimpanan (>60 hari).'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Cari order, SPK, atau brand..."
                      aria-label="Cari SPK dan order"
                      className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs w-56 focus:outline-none focus:border-[#059669]"
                    />
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                    {(
                      [
                        { id: 'all', label: 'Semua' },
                        { id: 'frozen', label: 'Escrow Beku' },
                        { id: 'legal_locked', label: 'Legal Terkunci' },
                        { id: 'export', label: 'Ekspor' },
                        { id: 'domestic', label: 'Domestik' },
                      ] as Array<{ id: OrderInterventionFilter; label: string }>
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setOrderFilter(f.id)}
                        className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap transition-colors ${
                          orderFilter === f.id
                            ? 'bg-[#09090B] text-white'
                            : 'text-slate-600 hover:text-[#0F172A]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {filteredOrders.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                    Tidak ada order atau Sub-SPK yang cocok dengan filter aktif.
                  </div>
                ) : (
                  filteredOrders.map((ord) => {
                    const noteDraft =
                      disputeNoteDrafts[ord.order_code] ??
                      ord.dispute_note ??
                      '';
                    const stageStepIndex =
                      ord.stage === 'pending_nda'
                        ? 1
                        : ord.stage === 'dp_50_drawn'
                        ? 2
                        : ord.stage === 'hub_shipped_30'
                        ? 3
                        : 4;

                    return (
                      <article
                        key={ord.order_code}
                        className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
                      >
                        <div className="p-5 flex flex-wrap items-start justify-between gap-4">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-slate-500">
                              <span className="font-bold text-[#0F172A]">
                                {ord.order_code}
                              </span>
                              <span>→</span>
                              <span className="font-bold text-[#059669]">
                                {ord.spk_code}
                              </span>
                              <span>·</span>
                              <span className="font-semibold text-slate-700">
                                {ord.trade_mode === 'export'
                                  ? 'EKSPOR (FOB/CIF)'
                                  : 'DOMESTIK'}
                              </span>
                              {ord.trade_mode === 'export' && (
                                <>
                                  <span>·</span>
                                  <span
                                    className={
                                      ord.bl_awb_uploaded
                                        ? 'text-[#059669] font-semibold'
                                        : 'text-amber-700 font-semibold'
                                    }
                                  >
                                    {ord.bl_awb_uploaded
                                      ? 'B/L & AWB Terverifikasi'
                                      : 'Menunggu B/L Ekspor'}
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="text-sm font-bold text-[#0F172A]">
                              Brand: {ord.brand_name} — {ord.masked_title}
                            </h3>
                            <p className="text-xs text-slate-500">
                              Tahap Saat Ini:{' '}
                              <span className="font-semibold text-[#0F172A]">
                                {STAGE_OPTIONS.find((s) => s.id === ord.stage)
                                  ?.label ?? ord.stage}
                              </span>
                            </p>
                          </div>

                          <div className="text-right">
                            {permissions.canEmergencyOverrideEscrow && (
                              <>
                                <p className="text-xs text-slate-500">
                                  Nilai Order Escrow
                                </p>
                                <p className="text-base font-bold font-mono-tabular text-[#0F172A]">
                                  {formatCurrencyAmount(
                                    ord.total_amount_idr,
                                    currency
                                  )}
                                </p>
                              </>
                            )}
                            {/* 4-step pipeline progress */}
                            <div className="mt-2 flex items-center justify-end gap-1">
                              {[1, 2, 3, 4].map((step) => (
                                <span
                                  key={step}
                                  className={`h-1.5 w-6 rounded-full ${
                                    ord.stage === 'qc_failed'
                                      ? 'bg-red-500'
                                      : step <= stageStepIndex
                                      ? 'bg-[#059669]'
                                      : 'bg-slate-200'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* 4-Partner Allocation Controls */}
                        <div className="p-5 bg-slate-50/70 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 items-end">
                          <div>
                            <label
                              htmlFor={`fac-${ord.order_code}`}
                              className="block text-xs font-semibold text-slate-700 mb-1"
                            >
                              Pabrik (Micro-Factory)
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
                              htmlFor={`hub-${ord.order_code}`}
                              className="block text-xs font-semibold text-slate-700 mb-1"
                            >
                              Gudang Hub Regional
                            </label>
                            <select
                              id={`hub-${ord.order_code}`}
                              value={ord.assigned_hub ?? HUB_OPTIONS[0]}
                              onChange={(e) =>
                                void handleOrderIntervention(
                                  ord.order_code,
                                  { assigned_hub: e.target.value },
                                  `Gudang Hub untuk ${ord.spk_code} dialihkan ke ${e.target.value}.`
                                )
                              }
                              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                            >
                              {HUB_OPTIONS.map((opt) => (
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
                              Mitra Logistik / PPJK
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

                          <div>
                            <label
                              htmlFor={`leg-${ord.order_code}`}
                              className="block text-xs font-semibold text-slate-700 mb-1"
                            >
                              Legal / Notaris Kepatuhan
                            </label>
                            <select
                              id={`leg-${ord.order_code}`}
                              value={ord.assigned_legal ?? LEGAL_OPTIONS[0]}
                              onChange={(e) =>
                                void handleOrderIntervention(
                                  ord.order_code,
                                  { assigned_legal: e.target.value },
                                  `Mitra legal untuk ${ord.order_code} dialihkan ke ${e.target.value}.`
                                )
                              }
                              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                            >
                              {LEGAL_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor={`stg-${ord.order_code}`}
                              className="block text-xs font-semibold text-slate-700 mb-1"
                            >
                              Override Tahap SPK
                            </label>
                            <select
                              id={`stg-${ord.order_code}`}
                              value={ord.stage}
                              onChange={(e) =>
                                void handleOrderIntervention(
                                  ord.order_code,
                                  { stage: e.target.value as FactorySpkStage },
                                  `Tahap ${ord.spk_code} diperbarui oleh CEO menjadi ${
                                    STAGE_OPTIONS.find(
                                      (s) => s.id === e.target.value
                                    )?.label ?? e.target.value
                                  }.`
                                )
                              }
                              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                            >
                              {STAGE_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Dispute Note + Escrow / Legal / Export Actions */}
                        <div className="p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                          <div className="flex-1 flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={noteDraft}
                              onChange={(e) =>
                                setDisputeNoteDrafts((prev) => ({
                                  ...prev,
                                  [ord.order_code]: e.target.value,
                                }))
                              }
                              placeholder="Tulis catatan resolusi sengketa atau instruksi QC..."
                              aria-label={`Catatan intervensi ${ord.order_code}`}
                              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                void handleOrderIntervention(
                                  ord.order_code,
                                  { dispute_note: noteDraft },
                                  `Catatan intervensi untuk ${ord.order_code} disimpan.`
                                )
                              }
                              className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#0F172A] whitespace-nowrap"
                            >
                              Simpan Catatan
                            </button>
                          </div>

                          {permissions.canEmergencyOverrideEscrow ? (
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                                className={`py-2 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap ${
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
                                className="py-2 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 bg-[#059669] hover:bg-[#047857] text-white transition-colors disabled:opacity-50 whitespace-nowrap"
                              >
                                {ord.legal_permit_unlocked ? (
                                  <>
                                    <FileCheck2
                                      className="w-3.5 h-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Legal Gate Terbuka</span>
                                  </>
                                ) : (
                                  <>
                                    <Unlock
                                      className="w-3.5 h-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Buka Kunci Legal Gate</span>
                                  </>
                                )}
                              </button>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-500">
                              Kontrol pembekuan Escrow &amp; Legal Gate dikunci khusus Direktur Utama.
                            </p>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>

              {/* Storage Aging Alerts (>60 Days) accessible to ops_dispatch & super_admin */}
              {permissions.canManageStorageAging && (
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#0F172A]">
                        Peringatan Aging Penyimpanan Gudang (&gt;60 Hari)
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Kendali penarikan stok lambat dan penjadwalan retur di Regional Hub.
                      </p>
                    </div>
                    <span className="text-xs font-mono-tabular font-semibold text-red-700">
                      {pulse.overdueAgingCount} Batch Overdue
                    </span>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {agingAlerts.map((alert) => (
                      <div
                        key={alert.rack_code}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-mono-tabular font-bold text-[#0F172A]">
                            Rak {alert.rack_code} · {alert.spk_code}
                          </p>
                          <p className="text-slate-600 mt-0.5">
                            {alert.brand_name} · {alert.pallets} Palet ·{' '}
                            <span className="font-mono-tabular text-red-700 font-semibold">
                              {alert.aging_days} Hari
                            </span>
                          </p>
                          <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                            Status: {alert.action_taken ?? 'Menunggu Tindakan'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleAgingAction(
                                alert.rack_code,
                                'Tagihan 2x Diterbitkan'
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold whitespace-nowrap"
                          >
                            Terbitkan Surcharge 2x
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleAgingAction(
                                alert.rack_code,
                                'Dijadwalkan Retur'
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold whitespace-nowrap"
                          >
                            Jadwalkan Retur
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* MODULE 5: INVESTASI SCF, KUR BANK, TOOLING & AUDIT KEAMANAN */}
          {resolvedModule === 'security_audit' &&
            permissions.allowedModules.includes('security_audit') && (
            <div className="space-y-6">
              {/* Investor Commitments Oversight (super_admin only) */}
              {permissions.canViewScfAndTooling && (
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Monitor Komitmen Supply Chain Finance (public.investor_commitments)
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Alokasi pendanaan PO berbasis Bank Escrow dan kepatuhan
                      pemotongan pajak PPh 23 / PPh 26 (DGT Treaty).
                    </p>
                  </div>
                  <span className="text-xs font-mono-tabular font-bold text-[#059669]">
                    Total Terkomitmen:{' '}
                    {formatCurrencyAmount(
                      pulse.totalInvestorCommitmentsIdr,
                      currency
                    )}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4 whitespace-nowrap">Kode Deal</th>
                        <th className="py-3 px-4 whitespace-nowrap">Fasilitas Pendanaan</th>
                        <th className="py-3 px-4 whitespace-nowrap">Investor / Dana</th>
                        <th className="py-3 px-4 whitespace-nowrap">Rezim Pajak</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">
                          Nominal Komitmen
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {commitments.map((cmt) => (
                        <tr key={cmt.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono-tabular font-bold text-[#0F172A] whitespace-nowrap">
                            {cmt.deal_code}
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {cmt.deal_title}
                          </td>
                          <td className="py-3 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                            {cmt.investor_name}
                          </td>
                          <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                            {cmt.tax_mode}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular font-bold text-[#059669] whitespace-nowrap">
                            {formatCurrencyAmount(cmt.amount_idr, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              )}

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Co-Owned Tooling / Molds (super_admin only) */}
                {permissions.canViewScfAndTooling && (
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Registri Co-Owned Tooling &amp; Molds
                    </h2>
                    <Coins className="w-4 h-4 text-amber-600" aria-hidden="true" />
                  </div>
                  <div className="divide-y divide-slate-200">
                    {toolingAssets.map((mold) => (
                      <div key={mold.asset_code} className="p-4 text-xs space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-tabular font-bold text-[#0F172A]">
                            {mold.asset_code}
                          </span>
                          <select
                            aria-label={`Status mold ${mold.asset_code}`}
                            value={mold.status}
                            onChange={(e) =>
                              handleToolingStatusChange(
                                mold.asset_code,
                                e.target.value as CoOwnedToolingAsset['status']
                              )
                            }
                            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#059669] focus:outline-none focus:border-[#059669]"
                          >
                            <option value="Aktif Produksi">Aktif Produksi</option>
                            <option value="Tersimpan di Vault Hub">
                              Tersimpan di Vault Hub
                            </option>
                            <option value="Audit Fisik">Audit Fisik</option>
                          </select>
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
                )}

                {/* Factory KUR Credit Scores (super_admin + ops_kyb) */}
                {permissions.canViewKurAndAml && (
                <section
                  className={`bg-white border border-slate-200 rounded-xl overflow-hidden ${
                    permissions.canViewScfAndTooling ? '' : 'xl:col-span-1'
                  }`}
                >
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Monitor Skor Kredit KUR Pabrik UMKM
                    </h2>
                    <Award className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                  </div>
                  <div className="divide-y divide-slate-200">
                    {kurScores.map((fac) => (
                      <div
                        key={fac.factory_code}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#0F172A]">
                            {fac.factory_name}
                          </p>
                          <p className="text-slate-500 mt-0.5 font-mono-tabular">
                            {fac.factory_code} · {fac.city} · Limit:{' '}
                            {formatIdr(fac.credit_limit_idr)}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                            {fac.risk_tier} · On-Time {fac.on_time_rate_pct}%
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <p className="font-mono-tabular text-base font-bold text-[#0F172A]">
                            {fac.kur_score} / 900
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              handleKurDecision(fac.factory_code, 'upgrade')
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Sparkles className="w-3 h-3" aria-hidden="true" />
                            <span>Naik Limit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleKurDecision(fac.factory_code, 'review')
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold whitespace-nowrap"
                          >
                            Audit
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
                )}

                {/* AML / OFAC & Anti-Poaching Flags (super_admin + ops_kyb) */}
                {permissions.canViewKurAndAml && !permissions.canViewScfAndTooling && (
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Flag AML / OFAC &amp; Anti-Poaching NDA
                    </h2>
                    <span className="text-xs font-mono-tabular font-semibold text-amber-700">
                      {pulse.activeSecurityFlagsCount} Aktif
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
                            <span>·</span>
                            <span
                              className={
                                flag.severity === 'Tinggi'
                                  ? 'font-semibold text-red-700'
                                  : 'font-semibold text-slate-600'
                              }
                            >
                              Prioritas {flag.severity}
                            </span>
                          </div>
                          <p className="font-semibold text-[#0F172A]">
                            {flag.subject_name}
                          </p>
                          <p className="text-slate-600">{flag.detail}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleSecurityFlag(flag.flag_code)}
                          className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            flag.resolved
                              ? 'bg-emerald-50 text-[#059669] border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-[#09090B] hover:bg-zinc-800 text-white'
                          }`}
                        >
                          {flag.resolved ? 'Audit Selesai' : 'Tandai Selesai'}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
                )}
              </div>

              {permissions.canViewScfAndTooling && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Storage Aging Alerts > 60 Days */}
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Peringatan Aging Penyimpanan Gudang (&gt;60 Hari)
                    </h2>
                    <span className="text-xs font-mono-tabular font-semibold text-red-700">
                      {pulse.overdueAgingCount} Batch Overdue
                    </span>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {agingAlerts.map((alert) => (
                      <div
                        key={alert.rack_code}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-mono-tabular font-bold text-[#0F172A]">
                            Rak {alert.rack_code} · {alert.spk_code}
                          </p>
                          <p className="text-slate-600 mt-0.5">
                            {alert.brand_name} · {alert.pallets} Palet ·{' '}
                            <span className="font-mono-tabular text-red-700 font-semibold">
                              {alert.aging_days} Hari (
                              {formatCurrencyAmount(
                                alert.daily_surcharge_idr,
                                currency
                              )}
                              /hr)
                            </span>
                          </p>
                          <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                            Status: {alert.action_taken ?? 'Menunggu Tindakan'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleAgingAction(
                                alert.rack_code,
                                'Tagihan 2x Diterbitkan'
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold whitespace-nowrap"
                          >
                            Tagih 2x
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleAgingAction(
                                alert.rack_code,
                                'Dijadwalkan Retur'
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold whitespace-nowrap"
                          >
                            Jadwalkan Retur
                          </button>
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
                      {pulse.activeSecurityFlagsCount} Aktif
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
                            <span>·</span>
                            <span
                              className={
                                flag.severity === 'Tinggi'
                                  ? 'font-semibold text-red-700'
                                  : 'font-semibold text-slate-600'
                              }
                            >
                              Prioritas {flag.severity}
                            </span>
                          </div>
                          <p className="font-semibold text-[#0F172A]">
                            {flag.subject_name}
                          </p>
                          <p className="text-slate-600">{flag.detail}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleSecurityFlag(flag.flag_code)}
                          className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            flag.resolved
                              ? 'bg-emerald-50 text-[#059669] border border-emerald-200 hover:bg-emerald-100'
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
              )}
            </div>
          )}

          {/* MODULE 6: MANAJEMEN TIM & DIVISI INTERNAL (super_admin ONLY) */}
          {resolvedModule === 'staff_access' &&
            permissions.canManageStaff && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Manajemen Tim &amp; Divisi Internal (Staff &amp; Department Access)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Undang dan atur hak akses staf korporat PT Domestiq Hub Indonesia
                  dengan pemisahan otoritas ketat (RBAC) agar rahasia Rate Card &amp;
                  dana Escrow tetap terlindungi.
                </p>
              </div>

              {/* Invite / Assign Staff Form */}
              <form
                onSubmit={(e) => void handleInviteStaff(e)}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Undang atau Tetapkan Peran Staf (@domestiqhub.id)
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end">
                  <div>
                    <label
                      htmlFor="staff-email"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Email Korporat Resmi
                    </label>
                    <input
                      id="staff-email"
                      type="email"
                      value={staffEmailInput}
                      onChange={(e) => setStaffEmailInput(e.target.value)}
                      placeholder="nama@domestiqhub.id"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="staff-name"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Nama Lengkap Staf
                    </label>
                    <input
                      id="staff-name"
                      type="text"
                      value={staffNameInput}
                      onChange={(e) => setStaffNameInput(e.target.value)}
                      placeholder="Contoh: Reza Mahendra"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="staff-role"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Peran RBAC Divisi
                    </label>
                    <select
                      id="staff-role"
                      value={staffRoleInput}
                      onChange={(e) => {
                        const nextRole = e.target.value as Exclude<
                          InternalStaffRole,
                          'super_admin'
                        >;
                        setStaffRoleInput(nextRole);
                        setStaffDeptInput(DEPARTMENT_PRESETS[nextRole]);
                      }}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                    >
                      {STAFF_INVITE_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {INTERNAL_ROLE_LABELS[r]} ({r})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="staff-dept"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Jabatan / Divisi
                    </label>
                    <input
                      id="staff-dept"
                      type="text"
                      value={staffDeptInput}
                      onChange={(e) => setStaffDeptInput(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-slate-500">
                    Saat staf mendaftar/login pertama kali dengan email @domestiqhub.id
                    terdaftar, trigger Supabase otomatis menetapkan peran divisi ini.
                  </p>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Simpan &amp; Beri Akses Divisi</span>
                  </button>
                </div>
              </form>

              {/* Staff Directory Table */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Daftar Staf Internal Aktif &amp; Undangan Menunggu ({internalStaff.length})
                  </h3>
                  <span className="text-xs font-mono-tabular text-slate-500">
                    Aktif: {internalStaff.filter((s) => s.is_staff_active).length} ·
                    Nonaktif: {internalStaff.filter((s) => !s.is_staff_active).length}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4 whitespace-nowrap">Nama &amp; Email</th>
                        <th className="py-3 px-4 whitespace-nowrap">Peran RBAC</th>
                        <th className="py-3 px-4 whitespace-nowrap">Divisi / Jabatan</th>
                        <th className="py-3 px-4 whitespace-nowrap">Status Akses</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Kontrol</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {internalStaff.map((member) => (
                        <tr key={member.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-bold text-[#0F172A]">
                              {member.full_name}
                            </p>
                            <p className="text-slate-500 font-mono-tabular">
                              {member.email}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="font-semibold text-[#0F172A]">
                              {INTERNAL_ROLE_LABELS[member.role]}
                            </p>
                            <p className="text-[11px] font-mono-tabular text-slate-500">
                              {member.role}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-slate-700">
                            {member.department_title}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                !member.is_staff_active
                                  ? 'text-red-700'
                                  : member.invite_status === 'Menunggu Login Pertama'
                                  ? 'text-amber-700'
                                  : 'text-[#059669]'
                              }`}
                            >
                              {!member.is_staff_active
                                ? 'Suspended'
                                : member.invite_status ?? 'Aktif'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {member.role === 'super_admin' ? (
                              <span className="text-[11px] font-semibold text-amber-700">
                                Otoritas Direktur Utama
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleToggleStaffActive(member)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                                  member.is_staff_active
                                    ? 'border-red-200 text-red-700 hover:bg-red-50'
                                    : 'border-emerald-200 bg-emerald-50 text-[#059669] hover:bg-emerald-100'
                                }`}
                              >
                                {member.is_staff_active
                                  ? 'Tangguhkan (Suspend)'
                                  : 'Aktifkan Kembali'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* RBAC Governance Reference Matrix */}
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Matriks Pemisahan Kewenangan RBAC Internal
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1">
                    <p className="font-bold text-[#0F172A]">ops_dispatch</p>
                    <p className="text-slate-600">
                      Hanya Orkestrasi SPK, Re-routing Pabrik/Hub/Logistik, dan Aging
                      Gudang. Rate Card &amp; Ledger disembunyikan.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1">
                    <p className="font-bold text-[#0F172A]">ops_kyb</p>
                    <p className="text-slate-600">
                      Hanya Kurasi KYB/KYC Mitra, Skor Kredit KUR Pabrik, dan Audit
                      AML / Anti-Poaching.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1">
                    <p className="font-bold text-[#0F172A]">ops_finance</p>
                    <p className="text-slate-600">
                      Hanya PPMSE Escrow Ledger, Laporan PPh/PPN, dan OpEx Korporat.
                      Tidak dapat ubah Rate Card atau alihkan pabrik.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1">
                    <p className="font-bold text-[#0F172A]">ops_support</p>
                    <p className="text-slate-600">
                      Hanya Tiket Eskalasi &amp; Monitor SLA. Identitas pabrik selalu
                      tersamar (kode DHID-FAC) &amp; data keuangan disembunyikan.
                    </p>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* MODULE 7: OPERASIONAL KANTOR, TIKET SLA & KEPATUHAN PT */}
          {resolvedModule === 'corporate_ops' &&
            permissions.allowedModules.includes('corporate_ops') && (
            <div className="space-y-6">
              {/* SECTION A: Corporate OpEx & Petty Cash (super_admin + ops_finance ONLY) */}
              {permissions.canViewOpex && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A]">
                        Corporate OpEx &amp; Petty Cash PT Domestiq Hub Indonesia
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Terisolasi 100% dari Rekening Escrow Klien · Khusus beban
                        operasional kantor, server, survei pabrik, dan legalitas PT.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <p className="text-xs text-slate-500">
                        Total Beban OpEx Tercatat
                      </p>
                      <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F172A]">
                        {formatCurrencyAmount(opexSummary.totalOpexIdr, currency)}
                      </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <p className="text-xs text-slate-500">
                        Sudah Dibayar Petty Cash
                      </p>
                      <p className="mt-1 text-xl font-bold font-mono-tabular text-[#059669]">
                        {formatCurrencyAmount(
                          opexSummary.paidPettyCashIdr,
                          currency
                        )}
                      </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <p className="text-xs text-slate-500">
                        Menunggu Persetujuan / Cair
                      </p>
                      <p className="mt-1 text-xl font-bold font-mono-tabular text-amber-700">
                        {formatCurrencyAmount(
                          opexSummary.pendingApprovalIdr,
                          currency
                        )}
                      </p>
                    </div>
                  </div>

                  {/* New OpEx Form */}
                  <form
                    onSubmit={(e) => void handleCreateOpex(e)}
                    className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
                  >
                    <div>
                      <label
                        htmlFor="opex-cat"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Pos Beban Operasional
                      </label>
                      <select
                        id="opex-cat"
                        value={opexCategoryInput}
                        onChange={(e) =>
                          setOpexCategoryInput(
                            e.target.value as CorporateOpexCategory
                          )
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                      >
                        {OPEX_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-2">
                      <label
                        htmlFor="opex-desc"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Keterangan Pengeluaran PT DHID
                      </label>
                      <input
                        id="opex-desc"
                        type="text"
                        value={opexDescInput}
                        onChange={(e) => setOpexDescInput(e.target.value)}
                        placeholder="Contoh: Biaya survei fasilitas maklon Surabaya..."
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                      />
                    </div>

                    <div className="flex gap-2 items-end">
                      <div className="flex-1">
                        <label
                          htmlFor="opex-amt"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Nominal (IDR)
                        </label>
                        <input
                          id="opex-amt"
                          type="number"
                          min={10000}
                          step={50000}
                          value={opexAmountInput}
                          onChange={(e) => setOpexAmountInput(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                        />
                      </div>
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-lg bg-[#09090B] hover:bg-zinc-800 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Catat OpEx</span>
                      </button>
                    </div>
                  </form>

                  {/* OpEx Table */}
                  <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            <th className="py-3 px-4 whitespace-nowrap">Kode / Tanggal</th>
                            <th className="py-3 px-4 whitespace-nowrap">Pos Biaya</th>
                            <th className="py-3 px-4">Keterangan</th>
                            <th className="py-3 px-4 text-right whitespace-nowrap">
                              Nominal
                            </th>
                            <th className="py-3 px-4 whitespace-nowrap">Status</th>
                            <th className="py-3 px-4 text-right whitespace-nowrap">
                              Aksi
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-xs">
                          {opexLogs.map((log) => (
                            <tr key={log.opex_code} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4 whitespace-nowrap">
                                <p className="font-mono-tabular font-bold text-[#0F172A]">
                                  {log.opex_code}
                                </p>
                                <p className="text-[11px] text-slate-500 font-mono-tabular">
                                  {log.incurred_date}
                                </p>
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">
                                {log.category}
                              </td>
                              <td className="py-3 px-4 text-slate-600">
                                {log.description}
                              </td>
                              <td className="py-3 px-4 text-right font-mono-tabular font-bold text-[#0F172A] whitespace-nowrap">
                                {formatCurrencyAmount(log.amount_idr, currency)}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span
                                  className={`font-semibold ${
                                    log.status === 'Dibayar Petty Cash'
                                      ? 'text-[#059669]'
                                      : log.status === 'Disetujui'
                                      ? 'text-sky-700'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {log.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                {log.status === 'Diajukan' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleUpdateOpexStatus(
                                        log.opex_code,
                                        'Disetujui'
                                      )
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold"
                                  >
                                    Setujui
                                  </button>
                                )}
                                {log.status === 'Disetujui' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleUpdateOpexStatus(
                                        log.opex_code,
                                        'Dibayar Petty Cash'
                                      )
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-[#09090B] hover:bg-zinc-800 text-amber-300 font-semibold"
                                  >
                                    Bayar Petty Cash
                                  </button>
                                )}
                                {log.status === 'Dibayar Petty Cash' && (
                                  <span className="text-[11px] text-slate-500">
                                    Oleh {log.approved_by}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              )}

              {/* SECTION B: Internal Escalation Tickets & SLA Monitor (super_admin + ops_support) */}
              {permissions.canViewSupportTickets && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A]">
                        Tiket Eskalasi Internal &amp; Monitor SLA Helpdesk
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Tangani keluhan Brand Owner tepat waktu sesuai target SLA.
                        Identitas asli pabrik manufaktur selalu tersamar (kode
                        DHID-FAC).
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search
                          className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={ticketSearch}
                          onChange={(e) => setTicketSearch(e.target.value)}
                          placeholder="Cari tiket, SPK, atau brand..."
                          aria-label="Cari tiket SLA"
                          className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs w-52 focus:outline-none focus:border-[#059669]"
                        />
                      </div>

                      <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                        {(
                          ['all', 'Terbuka', 'Dieskalasi', 'Selesai'] as const
                        ).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setTicketStatusFilter(st)}
                            className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap transition-colors ${
                              ticketStatusFilter === st
                                ? 'bg-[#09090B] text-white'
                                : 'text-slate-600 hover:text-[#0F172A]'
                            }`}
                          >
                            {st === 'all' ? 'Semua' : st}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Create Escalation Ticket Form */}
                  <form
                    onSubmit={(e) => void handleCreateTicket(e)}
                    className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
                  >
                    <div>
                      <label
                        htmlFor="tkt-brand"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Brand Pelapor
                      </label>
                      <input
                        id="tkt-brand"
                        type="text"
                        value={ticketBrandInput}
                        onChange={(e) => setTicketBrandInput(e.target.value)}
                        placeholder="Nama Brand..."
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="tkt-spk"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Ref SPK / Order
                      </label>
                      <input
                        id="tkt-spk"
                        type="text"
                        value={ticketSpkInput}
                        onChange={(e) => setTicketSpkInput(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                      />
                    </div>

                    <div className="lg:col-span-2">
                      <label
                        htmlFor="tkt-subj"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Ringkasan Kendala &amp; Tujuan Divisi
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="tkt-subj"
                          type="text"
                          value={ticketSubjectInput}
                          onChange={(e) => setTicketSubjectInput(e.target.value)}
                          placeholder="Deskripsi kendala brand..."
                          className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                        />
                        <select
                          aria-label="Divisi tujuan tiket"
                          value={ticketDeptInput}
                          onChange={(e) =>
                            setTicketDeptInput(
                              e.target.value as Exclude<
                                InternalStaffRole,
                                'super_admin'
                              >
                            )
                          }
                          className="px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                        >
                          {STAFF_INVITE_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {INTERNAL_ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex gap-2 items-end">
                      <select
                        aria-label="Prioritas tiket"
                        value={ticketPriorityInput}
                        onChange={(e) =>
                          setTicketPriorityInput(
                            e.target.value as InternalTicket['priority']
                          )
                        }
                        className="px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                      >
                        <option value="Tinggi">Tinggi (12j)</option>
                        <option value="Sedang">Sedang (24j)</option>
                        <option value="Rendah">Rendah (48j)</option>
                      </select>
                      <button
                        type="submit"
                        className="flex-1 px-3 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold whitespace-nowrap"
                      >
                        Buat Tiket
                      </button>
                    </div>
                  </form>

                  {/* Ticket List */}
                  <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                    {filteredTickets.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        Tidak ada tiket eskalasi sesuai filter aktif.
                      </div>
                    ) : (
                      filteredTickets.map((tkt) => {
                        const sla = getSlaStatusInfo(tkt);
                        return (
                          <div
                            key={tkt.ticket_code}
                            className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                          >
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2 font-mono-tabular">
                                <span className="font-bold text-[#0F172A]">
                                  {tkt.ticket_code}
                                </span>
                                <span>·</span>
                                <span className="text-[#059669] font-semibold">
                                  {tkt.masked_spk_ref}
                                </span>
                                <span>·</span>
                                <span className="text-slate-600 font-semibold">
                                  Pabrik Tersamar: {tkt.masked_factory_code}
                                </span>
                                <span>·</span>
                                <span
                                  className={`font-semibold ${
                                    tkt.priority === 'Tinggi'
                                      ? 'text-red-700'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  Prioritas {tkt.priority}
                                </span>
                              </div>

                              <p className="text-sm font-bold text-[#0F172A]">
                                {tkt.requester_brand} — {tkt.subject}
                              </p>

                              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                                <span>
                                  Divisi Tujuan:{' '}
                                  <strong className="text-[#0F172A]">
                                    {INTERNAL_ROLE_LABELS[tkt.assigned_dept]}
                                  </strong>
                                </span>
                                <span>·</span>
                                <span
                                  className={`font-mono-tabular font-semibold ${
                                    sla.isBreached || sla.isWarning
                                      ? 'text-red-700'
                                      : 'text-[#059669]'
                                  }`}
                                >
                                  {sla.label}
                                </span>
                                <span>·</span>
                                <span className="font-semibold text-slate-700">
                                  Status: {tkt.status}
                                </span>
                              </div>

                              {tkt.resolution_note && (
                                <p className="text-[11px] text-slate-500 italic">
                                  Catatan: {tkt.resolution_note}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {tkt.status !== 'Dieskalasi' &&
                                tkt.status !== 'Selesai' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleUpdateTicketStatus(
                                        tkt.ticket_code,
                                        'Dieskalasi'
                                      )
                                    }
                                    className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 font-semibold whitespace-nowrap"
                                  >
                                    Eskalasi Divisi
                                  </button>
                                )}
                              {tkt.status !== 'Selesai' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleUpdateTicketStatus(
                                      tkt.ticket_code,
                                      'Selesai'
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold whitespace-nowrap"
                                >
                                  Selesaikan Tiket
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* SECTION C: Corporate Compliance Calendar (super_admin + ops_finance) */}
              {permissions.canViewCompliance && (
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-[#0F172A]">
                        Kalender Kepatuhan Korporat PT Domestiq Hub Indonesia
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Kewajiban LKPM OSS-RBA, SPT Masa PPN/PPh, PSE Komdigi, dan
                        Audit UU PDP.
                      </p>
                    </div>
                    <CalendarClock
                      className="w-4 h-4 text-[#059669]"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="divide-y divide-slate-200">
                    {complianceItems.map((cmp) => (
                      <div
                        key={cmp.code}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#0F172A]">
                            {cmp.title}
                          </p>
                          <p className="text-slate-500 mt-0.5 font-mono-tabular">
                            {cmp.code} · {cmp.regulator} · {cmp.cadence} · Jatuh
                            Tempo {cmp.due_date}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span
                            className={`font-semibold ${
                              cmp.status === 'Patuh / Selesai'
                                ? 'text-[#059669]'
                                : cmp.status === 'Perlu Tindakan'
                                ? 'text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {cmp.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleComplianceStatus(cmp.code)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold whitespace-nowrap"
                          >
                            {cmp.status === 'Patuh / Selesai'
                              ? 'Buka Ulang'
                              : 'Tandai Patuh'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

