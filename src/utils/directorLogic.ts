import type {
  AccountingPolicySettings,
  AmlAntiPoachingFlag,
  ApprovalGuardStatus,
  AutomatedJournalEntry,
  CoOwnedToolingAsset,
  CorporateComplianceItem,
  CorporateOpexLog,
  CurrencyCode,
  DirectorOrderIntervention,
  ExecutiveModuleKey,
  FactoryKurScoreEntry,
  HrdEmployeeRecord,
  HrdLeaveRequest,
  HrdRecruitmentCandidate,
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
  UserRole,
} from '../types/dhid';
import { isInternalStaffRole } from './profitSimulator';

export interface StaffPermissions {
  role: InternalStaffRole | null;
  roleTitle: string;
  authoritySubtitle: string;
  allowedModules: ExecutiveModuleKey[];
  defaultModule: ExecutiveModuleKey;
  canEditRateCards: boolean;
  canEmergencyOverrideEscrow: boolean;
  canManageStaff: boolean;
  canViewClientFinancials: boolean;
  canViewOpex: boolean;
  canViewSupportTickets: boolean;
  canViewCompliance: boolean;
  canViewKurAndAml: boolean;
  canViewScfAndTooling: boolean;
  canManageStorageAging: boolean;
  canDeleteAdminRecords: boolean;
  canDeleteOperationalItems: boolean;
  canManageAccountingPolicy: boolean;
  canApproveNearCeiling: boolean;
  canManageHrd: boolean;
  maskFactoryIdentities: boolean;
}

export const INTERNAL_ROLE_LABELS: Record<InternalStaffRole, string> = {
  super_admin: 'Direktur Utama',
  ops_dispatch: 'Supply Chain & Logistics Ops',
  ops_kyb: 'Risk & Partner Curation',
  ops_finance: 'Finance & Tax Controller',
  ops_support: 'Brand Success & Helpdesk',
  ops_hrd: 'HRD & People Ops PT DHID',
};

export const DEPARTMENT_PRESETS: Record<
  Exclude<InternalStaffRole, 'super_admin'>,
  string
> = {
  ops_dispatch: 'Divisi Supply Chain & Orkestrasi Pabrik',
  ops_kyb: 'Divisi Manajemen Risiko, KUR & Kurasi KYB',
  ops_finance: 'Divisi Keuangan, Escrow PPMSE & Pajak',
  ops_support: 'Divisi Brand Success & Eskalasi SLA',
  ops_hrd: 'Divisi HRD & Sumber Daya Manusia Internal PT DHID',
};

export function getPermissionsForInternalRole(
  role: UserRole | null | undefined
): StaffPermissions {
  switch (role) {
    case 'super_admin':
      return {
        role: 'super_admin',
        roleTitle: 'President Director · Direktur Utama',
        authoritySubtitle: 'Otoritas Penuh Eksekutif · super_admin',
        allowedModules: [
          'overview',
          'ppmse_ledger',
          'rate_cards',
          'kyb_curation',
          'spk_intervention',
          'security_audit',
          'staff_access',
          'corporate_ops',
          'hrd_ops',
        ],
        defaultModule: 'overview',
        canEditRateCards: true,
        canEmergencyOverrideEscrow: true,
        canManageStaff: true,
        canViewClientFinancials: true,
        canViewOpex: true,
        canViewSupportTickets: true,
        canViewCompliance: true,
        canViewKurAndAml: true,
        canViewScfAndTooling: true,
        canManageStorageAging: true,
        canDeleteAdminRecords: true,
        canDeleteOperationalItems: true,
        canManageAccountingPolicy: true,
        canApproveNearCeiling: true,
        canManageHrd: true,
        maskFactoryIdentities: false,
      };
    case 'ops_dispatch':
      return {
        role: 'ops_dispatch',
        roleTitle: 'Supply Chain & Logistics Ops',
        authoritySubtitle: 'Akses Terbatas · ops_dispatch',
        allowedModules: ['spk_intervention'],
        defaultModule: 'spk_intervention',
        canEditRateCards: false,
        canEmergencyOverrideEscrow: false,
        canManageStaff: false,
        canViewClientFinancials: false,
        canViewOpex: false,
        canViewSupportTickets: false,
        canViewCompliance: false,
        canViewKurAndAml: false,
        canViewScfAndTooling: false,
        canManageStorageAging: true,
        canDeleteAdminRecords: false,
        canDeleteOperationalItems: true,
        canManageAccountingPolicy: false,
        canApproveNearCeiling: false,
        canManageHrd: false,
        maskFactoryIdentities: false,
      };
    case 'ops_kyb':
      return {
        role: 'ops_kyb',
        roleTitle: 'Risk & Partner Curation',
        authoritySubtitle: 'Akses Terbatas · ops_kyb',
        allowedModules: ['kyb_curation', 'security_audit'],
        defaultModule: 'kyb_curation',
        canEditRateCards: false,
        canEmergencyOverrideEscrow: false,
        canManageStaff: false,
        canViewClientFinancials: false,
        canViewOpex: false,
        canViewSupportTickets: false,
        canViewCompliance: false,
        canViewKurAndAml: true,
        canViewScfAndTooling: false,
        canManageStorageAging: false,
        canDeleteAdminRecords: false,
        canDeleteOperationalItems: false,
        canManageAccountingPolicy: false,
        canApproveNearCeiling: false,
        canManageHrd: false,
        maskFactoryIdentities: false,
      };
    case 'ops_finance':
      return {
        role: 'ops_finance',
        roleTitle: 'Finance & Tax Controller',
        authoritySubtitle: 'Akses Terbatas · ops_finance',
        allowedModules: ['ppmse_ledger', 'corporate_ops'],
        defaultModule: 'ppmse_ledger',
        canEditRateCards: false,
        canEmergencyOverrideEscrow: false,
        canManageStaff: false,
        canViewClientFinancials: true,
        canViewOpex: true,
        canViewSupportTickets: false,
        canViewCompliance: true,
        canViewKurAndAml: false,
        canViewScfAndTooling: false,
        canManageStorageAging: false,
        canDeleteAdminRecords: false,
        canDeleteOperationalItems: true,
        canManageAccountingPolicy: true,
        canApproveNearCeiling: true,
        canManageHrd: false,
        maskFactoryIdentities: true,
      };
    case 'ops_support':
      return {
        role: 'ops_support',
        roleTitle: 'Brand Success & Helpdesk',
        authoritySubtitle: 'Akses Terbatas · ops_support',
        allowedModules: ['corporate_ops'],
        defaultModule: 'corporate_ops',
        canEditRateCards: false,
        canEmergencyOverrideEscrow: false,
        canManageStaff: false,
        canViewClientFinancials: false,
        canViewOpex: false,
        canViewSupportTickets: true,
        canViewCompliance: false,
        canViewKurAndAml: false,
        canViewScfAndTooling: false,
        canManageStorageAging: false,
        canDeleteAdminRecords: false,
        canDeleteOperationalItems: true,
        canManageAccountingPolicy: false,
        canApproveNearCeiling: false,
        canManageHrd: false,
        maskFactoryIdentities: true,
      };
    case 'ops_hrd':
      return {
        role: 'ops_hrd',
        roleTitle: 'HRD & People Ops PT DHID',
        authoritySubtitle: 'Akses Terbatas · ops_hrd',
        allowedModules: ['hrd_ops'],
        defaultModule: 'hrd_ops',
        canEditRateCards: false,
        canEmergencyOverrideEscrow: false,
        canManageStaff: false,
        canViewClientFinancials: false,
        canViewOpex: false,
        canViewSupportTickets: false,
        canViewCompliance: false,
        canViewKurAndAml: false,
        canViewScfAndTooling: false,
        canManageStorageAging: false,
        canDeleteAdminRecords: false,
        canDeleteOperationalItems: true,
        canManageAccountingPolicy: false,
        canApproveNearCeiling: false,
        canManageHrd: true,
        maskFactoryIdentities: true,
      };
    default:
      return {
        role: null,
        roleTitle: 'Akses Ditolak',
        authoritySubtitle: 'Non-Internal',
        allowedModules: [],
        defaultModule: 'overview',
        canEditRateCards: false,
        canEmergencyOverrideEscrow: false,
        canManageStaff: false,
        canViewClientFinancials: false,
        canViewOpex: false,
        canViewSupportTickets: false,
        canViewCompliance: false,
        canViewKurAndAml: false,
        canViewScfAndTooling: false,
        canManageStorageAging: false,
        canDeleteAdminRecords: false,
        canDeleteOperationalItems: false,
        canManageAccountingPolicy: false,
        canApproveNearCeiling: false,
        canManageHrd: false,
        maskFactoryIdentities: true,
      };
  }
}

export interface CeoAccessDecision {
  allowDirectorCenter: boolean;
  shouldRedirectToRoot: boolean;
}

export function resolveCeoRouteAccess(
  pathname: string,
  role: UserRole | null | undefined
): CeoAccessDecision {
  const normalizedPath = pathname.trim().toLowerCase();
  const isCeoPath = normalizedPath.startsWith('/ceo-command');

  if (isInternalStaffRole(role)) {
    return {
      allowDirectorCenter: true,
      shouldRedirectToRoot: false,
    };
  }

  return {
    allowDirectorCenter: false,
    shouldRedirectToRoot: isCeoPath,
  };
}

export interface PpmseLedgerSummary {
  totalGmvIdr: number;
  totalEscrowPassThroughIdr: number;
  totalNetPlatformRevenueIdr: number;
  totalPpmseTaxEstimateIdr: number;
  netAfterTaxProfitIdr: number;
}

export function summarizePpmseLedger(
  entries: PpmseLedgerEntry[],
  period: PpmseLedgerPeriod = 'dec_2026'
): PpmseLedgerSummary {
  const multiplier = period === 'ytd_2026' ? 4.2 : period === 'q4_2026' ? 2.4 : 1;

  const base = entries.reduce(
    (acc, row) => {
      acc.totalGmvIdr += row.gmv_idr;
      acc.totalEscrowPassThroughIdr += row.escrow_pass_through_idr;
      acc.totalNetPlatformRevenueIdr += row.net_platform_revenue_idr;
      acc.totalPpmseTaxEstimateIdr += row.ppmse_tax_estimate_idr;
      return acc;
    },
    {
      totalGmvIdr: 0,
      totalEscrowPassThroughIdr: 0,
      totalNetPlatformRevenueIdr: 0,
      totalPpmseTaxEstimateIdr: 0,
    }
  );

  const totalGmvIdr = Math.round(base.totalGmvIdr * multiplier);
  const totalEscrowPassThroughIdr = Math.round(
    base.totalEscrowPassThroughIdr * multiplier
  );
  const totalNetPlatformRevenueIdr = Math.round(
    base.totalNetPlatformRevenueIdr * multiplier
  );
  const totalPpmseTaxEstimateIdr = Math.round(
    base.totalPpmseTaxEstimateIdr * multiplier
  );

  return {
    totalGmvIdr,
    totalEscrowPassThroughIdr,
    totalNetPlatformRevenueIdr,
    totalPpmseTaxEstimateIdr,
    netAfterTaxProfitIdr: Math.max(
      0,
      totalNetPlatformRevenueIdr - totalPpmseTaxEstimateIdr
    ),
  };
}

export function clampStarterMarginPct(value: number): number {
  if (!Number.isFinite(value)) return 25;
  return Math.min(35, Math.max(20, Number(value.toFixed(1))));
}

export function clampEnterpriseMarginPct(value: number): number {
  if (!Number.isFinite(value)) return 9;
  return Math.min(10, Math.max(8, Number(value.toFixed(1))));
}

export interface RateCardPricingResult {
  starterSellingPriceIdr: number;
  enterpriseSellingPriceIdr: number;
  starterUnitMarginIdr: number;
  enterpriseUnitMarginIdr: number;
}

export function calculateRateCardPricing(
  card: InternalRateCard
): RateCardPricingResult {
  const starterPct = clampStarterMarginPct(card.starter_margin_pct);
  const enterprisePct = clampEnterpriseMarginPct(card.enterprise_margin_pct);
  const starterUnitMarginIdr = Math.round(card.base_hpp_idr * (starterPct / 100));
  const enterpriseUnitMarginIdr = Math.round(
    card.base_hpp_idr * (enterprisePct / 100)
  );

  return {
    starterSellingPriceIdr: card.base_hpp_idr + starterUnitMarginIdr,
    enterpriseSellingPriceIdr: card.base_hpp_idr + enterpriseUnitMarginIdr,
    starterUnitMarginIdr,
    enterpriseUnitMarginIdr,
  };
}

export const INITIAL_PPMSE_LEDGER: PpmseLedgerEntry[] = [
  {
    ledger_code: 'LDG-2026-882',
    order_code: 'DHID-ORD-2026-882',
    brand_name: 'Lumina Botanika ID',
    category_label: 'Kosmetik · Serum 20ml',
    gmv_idr: 420_000_000,
    escrow_pass_through_idr: 306_600_000,
    net_platform_revenue_idr: 113_400_000,
    ppmse_tax_estimate_idr: 12_474_000,
    settlement_state: 'Sebagian Cair',
  },
  {
    ledger_code: 'LDG-2026-891',
    order_code: 'DHID-ORD-2026-891',
    brand_name: 'Sari Nutri Indonesia',
    category_label: 'F&B · Minuman Kolagen',
    gmv_idr: 315_000_000,
    escrow_pass_through_idr: 236_250_000,
    net_platform_revenue_idr: 78_750_000,
    ppmse_tax_estimate_idr: 8_662_500,
    settlement_state: 'Escrow Terkunci',
  },
  {
    ledger_code: 'LDG-2026-905',
    order_code: 'DHID-ORD-2026-905',
    brand_name: 'Nusa Smart Tech',
    category_label: 'Elektronik / IoT (CIF Ekspor)',
    gmv_idr: 685_000_000,
    escrow_pass_through_idr: 534_300_000,
    net_platform_revenue_idr: 150_700_000,
    ppmse_tax_estimate_idr: 16_577_000,
    settlement_state: 'Selesai',
  },
  {
    ledger_code: 'LDG-2026-912',
    order_code: 'DHID-ORD-2026-912',
    brand_name: 'Aura Botanica Studio',
    category_label: 'Apparel & Master Packaging',
    gmv_idr: 260_000_000,
    escrow_pass_through_idr: 192_400_000,
    net_platform_revenue_idr: 67_600_000,
    ppmse_tax_estimate_idr: 7_436_000,
    settlement_state: 'Selesai',
  },
];

export const INITIAL_INTERNAL_RATE_CARDS: InternalRateCard[] = [
  {
    category: 'kosmetik',
    category_label: 'Kosmetik',
    base_hpp_idr: 32_000,
    starter_margin_pct: 31,
    enterprise_margin_pct: 9,
    enterprise_moq_threshold: 5000,
  },
  {
    category: 'fmcg_pkrt',
    category_label: 'FMCG / PKRT',
    base_hpp_idr: 21_500,
    starter_margin_pct: 28,
    enterprise_margin_pct: 8.5,
    enterprise_moq_threshold: 5000,
  },
  {
    category: 'fnb',
    category_label: 'F&B',
    base_hpp_idr: 26_500,
    starter_margin_pct: 30,
    enterprise_margin_pct: 9,
    enterprise_moq_threshold: 5000,
  },
  {
    category: 'apparel',
    category_label: 'Apparel',
    base_hpp_idr: 52_000,
    starter_margin_pct: 29,
    enterprise_margin_pct: 8.5,
    enterprise_moq_threshold: 5000,
  },
  {
    category: 'cnc_3d',
    category_label: 'CNC / 3D',
    base_hpp_idr: 112_000,
    starter_margin_pct: 28,
    enterprise_margin_pct: 9.5,
    enterprise_moq_threshold: 5000,
  },
  {
    category: 'elektronik_iot',
    category_label: 'Elektronik / IoT',
    base_hpp_idr: 145_000,
    starter_margin_pct: 27,
    enterprise_margin_pct: 9,
    enterprise_moq_threshold: 5000,
  },
  {
    category: 'material_bangunan',
    category_label: 'Material Bangunan',
    base_hpp_idr: 76_000,
    starter_margin_pct: 24,
    enterprise_margin_pct: 8,
    enterprise_moq_threshold: 5000,
  },
  {
    category: 'software_app',
    category_label: 'Software / App',
    base_hpp_idr: 3_400_000,
    starter_margin_pct: 32,
    enterprise_margin_pct: 10,
    enterprise_moq_threshold: 5000,
  },
  {
    category: 'master_packaging',
    category_label: 'Master Packaging',
    base_hpp_idr: 9_800,
    starter_margin_pct: 26,
    enterprise_margin_pct: 8,
    enterprise_moq_threshold: 5000,
  },
];

export const INITIAL_PARTNER_QUEUE: UserProfile[] = [
  {
    id: 'kyb-cand-01',
    email: 'ops@biokosmetika.id',
    role: 'factory',
    full_name: 'Surya Dharmawan',
    brand_name: 'PT Bio Kosmetika Nusantara',
    whatsapp: '+628119201442',
    city_country: 'Kab. Bekasi, Indonesia',
    currency: 'IDR',
    kyb_status: 'submitted',
    onboarding_code: 'DHID-2026-FAC314',
    kyb_data: {
      factoryNib: '8120004192831',
      capacitySpec: 'Serum & Cream CPKB · 12.000 pcs/minggu',
      ndaAgreed: true,
    },
  },
  {
    id: 'kyb-cand-02',
    email: 'founder@velvetglow.sg',
    role: 'entrepreneur',
    full_name: 'Clarissa Tan',
    brand_name: 'Velvet Glow Pte Ltd',
    whatsapp: '+6591284410',
    city_country: 'Singapore',
    currency: 'SGD',
    kyb_status: 'submitted',
    onboarding_code: 'DHID-2026-ENT508',
    kyb_data: {
      entityType: 'Foreign',
      nikOrNib: 'UEN-202504119K',
      hakiStatus: 'Dalam Proses DJKI',
    },
  },
  {
    id: 'kyb-cand-03',
    email: 'dispatch@samuderaexpress.co.id',
    role: 'logistics',
    full_name: 'Bambang Prakoso',
    brand_name: 'PT Samudera Express Cargo',
    whatsapp: '+628138820119',
    city_country: 'Surabaya, Indonesia',
    currency: 'IDR',
    kyb_status: 'pending',
    onboarding_code: 'DHID-2026-LOG209',
    kyb_data: {
      siujptPpjkNumber: 'SIUJPT-2026-7712',
      hasDgCert: true,
    },
  },
  {
    id: 'kyb-cand-04',
    email: 'gudang@cikarangcoldhub.id',
    role: 'warehouse',
    full_name: 'Arman Mahendra',
    brand_name: 'Cikarang Cold & Secure Hub 03',
    whatsapp: '+628127739104',
    city_country: 'Cikarang, Indonesia',
    currency: 'IDR',
    kyb_status: 'submitted',
    onboarding_code: 'DHID-2026-WHS619',
    kyb_data: {
      areaSqm: '2400',
      hasDgZone: true,
    },
  },
  {
    id: 'kyb-cand-05',
    email: 'notaris@kusumapartners.id',
    role: 'legal',
    full_name: 'Rahmawati Putri, S.H., M.Kn.',
    brand_name: 'Kusuma Legal & IP Advisory',
    whatsapp: '+628159012881',
    city_country: 'Jakarta Selatan, Indonesia',
    currency: 'IDR',
    kyb_status: 'verified',
    onboarding_code: 'DHID-2026-LGL112',
    kyb_data: {
      legalLicenseNumber: 'AHU-00819.AH.02.01',
    },
  },
  {
    id: 'kyb-cand-06',
    email: 'credit@mandalacapital.co.id',
    role: 'investor',
    full_name: 'Andi Gunawan',
    brand_name: 'Mandala Supply Chain Fund',
    whatsapp: '+628111094482',
    city_country: 'Jakarta Pusat, Indonesia',
    currency: 'IDR',
    kyb_status: 'submitted',
    onboarding_code: 'DHID-2026-INV704',
    kyb_data: {
      taxResidencyStatus: 'Domestik NPWP',
      uboOfacCleared: true,
    },
  },
];

export const INITIAL_ORDER_INTERVENTIONS: DirectorOrderIntervention[] = [
  {
    order_code: 'DHID-ORD-2026-882',
    brand_name: 'Lumina Botanika ID',
    trade_mode: 'export',
    total_amount_idr: 420_000_000,
    legal_permit_unlocked: false,
    escrow_frozen: false,
    dispute_note: 'Menunggu penyelesaian verifikasi etiket BPOM sebelum rilis pengiriman.',
    spk_code: 'DHID-SPK-882',
    masked_title: 'Batch Formulasi Serum Botol 20ml (250 pcs)',
    assigned_factory: 'CV Karya Sentosa Lab',
    assigned_hub: 'Hub Logistik Jababeka 01',
    assigned_logistics: 'PT Lintas Nusantara Kargo',
    assigned_legal: 'Kusuma Legal & IP Advisory',
    bl_awb_uploaded: false,
    stage: 'hub_shipped_30',
  },
  {
    order_code: 'DHID-ORD-2026-891',
    brand_name: 'Sari Nutri Indonesia',
    trade_mode: 'domestic',
    total_amount_idr: 315_000_000,
    legal_permit_unlocked: true,
    escrow_frozen: false,
    dispute_note: null,
    spk_code: 'DHID-SPK-891',
    masked_title: 'Minuman Serbuk Kolagen Sachet (400 Box)',
    assigned_factory: 'PT Bio Kosmetika Nusantara',
    assigned_hub: 'Cikarang Cold & Secure Hub 03',
    assigned_logistics: 'PT Samudera Express Cargo',
    assigned_legal: 'Kantor Notaris & Konsultan HAKI Ratnasari',
    bl_awb_uploaded: false,
    stage: 'dp_50_drawn',
  },
  {
    order_code: 'DHID-ORD-2026-905',
    brand_name: 'Nusa Smart Tech',
    trade_mode: 'export',
    total_amount_idr: 685_000_000,
    legal_permit_unlocked: true,
    escrow_frozen: true,
    dispute_note: 'Audit segel 3PL ulang pada batch sensor IoT sebelum pencairan 20% akhir.',
    spk_code: 'DHID-SPK-905',
    masked_title: 'Smart Telemetry Sensor Enclosure (150 Unit)',
    assigned_factory: 'PT Presisi Mekatronik ID',
    assigned_hub: 'Hub Maritim Tanjung Perak',
    assigned_logistics: 'PT Lintas Nusantara Kargo',
    assigned_legal: 'Kusuma Legal & IP Advisory',
    bl_awb_uploaded: true,
    stage: 'qc_passed_20',
  },
];

export const INITIAL_INVESTOR_COMMITMENTS: InvestorCommitmentEntry[] = [
  {
    id: 'inv-cmt-01',
    deal_code: 'DHID-FIN-882',
    deal_title: 'Batch Ekspor Serum Kosmetik SG (Escrow-Backed PO)',
    investor_name: 'Nusantara Growth Capital',
    amount_idr: 250_000_000,
    tax_mode: 'PPh 23 · 15% Domestik',
    created_at: '2026-11-28T09:15:00Z',
  },
  {
    id: 'inv-cmt-02',
    deal_code: 'DHID-FIN-905',
    deal_title: 'Modal Kerja Mesin CNC & IoT Assembly Line 02',
    investor_name: 'Mandala Supply Chain Fund',
    amount_idr: 420_000_000,
    tax_mode: 'PPh 23 · 15% Domestik',
    created_at: '2026-11-29T14:20:00Z',
  },
  {
    id: 'inv-cmt-03',
    deal_code: 'DHID-FIN-912',
    deal_title: 'Pre-Shipment Export Financing Apparel EU',
    investor_name: 'Merlion Trade Partners Pte Ltd',
    amount_idr: 300_000_000,
    tax_mode: 'PPh 26 · 10% DGT Treaty SG',
    created_at: '2026-11-30T11:05:00Z',
  },
];

export const INITIAL_TOOLING_ASSETS: CoOwnedToolingAsset[] = [
  {
    asset_code: 'MOLD-DHID-041',
    mold_name: 'Injection Mold Botol Airless 20ml Custom',
    brand_owner: 'Lumina Botanika ID',
    factory_custodian: 'CV Karya Sentosa Lab',
    ownership_split: '50% Brand / 50% PT Domestiq Hub Indonesia',
    status: 'Aktif Produksi',
  },
  {
    asset_code: 'MOLD-DHID-058',
    mold_name: 'CNC Die Casting Housing Sensor IoT IP67',
    brand_owner: 'Nusa Smart Tech',
    factory_custodian: 'PT Presisi Mekatronik ID',
    ownership_split: 'Hak Tahan Eksklusif PT Domestiq Hub Indonesia',
    status: 'Tersimpan di Vault Hub',
  },
];

export const INITIAL_KUR_SCORES: FactoryKurScoreEntry[] = [
  {
    factory_code: 'DHID-FAC-882',
    factory_name: 'CV Karya Sentosa Lab',
    city: 'Bekasi',
    kur_score: 865,
    credit_limit_idr: 750_000_000,
    on_time_rate_pct: 97.4,
    risk_tier: 'Prime (A)',
  },
  {
    factory_code: 'DHID-FAC-314',
    factory_name: 'PT Bio Kosmetika Nusantara',
    city: 'Kab. Bekasi',
    kur_score: 790,
    credit_limit_idr: 500_000_000,
    on_time_rate_pct: 93.8,
    risk_tier: 'Standard (B)',
  },
  {
    factory_code: 'DHID-FAC-509',
    factory_name: 'PT Presisi Mekatronik ID',
    city: 'Surabaya',
    kur_score: 640,
    credit_limit_idr: 200_000_000,
    on_time_rate_pct: 84.5,
    risk_tier: 'Pantauan Khusus (C)',
  },
];

export const INITIAL_AGING_ALERTS: StorageAgingAlert[] = [
  {
    rack_code: 'R-B01',
    spk_code: 'DHID-SPK-841',
    brand_name: 'Nusa Smart Tech',
    aging_days: 64,
    pallets: 3,
    daily_surcharge_idr: 90_000,
    action_taken: 'Menunggu Tindakan',
  },
  {
    rack_code: 'R-D04',
    spk_code: 'DHID-SPK-819',
    brand_name: 'Aura Botanica Studio',
    aging_days: 71,
    pallets: 2,
    daily_surcharge_idr: 60_000,
    action_taken: 'Menunggu Tindakan',
  },
];

export const INITIAL_SECURITY_FLAGS: AmlAntiPoachingFlag[] = [
  {
    flag_code: 'SEC-AML-019',
    category: 'Anti-Poaching NDA',
    subject_name: 'CV Karya Sentosa Lab',
    detail: 'Upaya akses direktori alamat pengirim pada manifest e-POD terblokir sistem.',
    severity: 'Tinggi',
    resolved: false,
  },
  {
    flag_code: 'SEC-OFAC-024',
    category: 'AML / OFAC Screening',
    subject_name: 'Velvet Glow Pte Ltd',
    detail: 'Verifikasi UBO lintas negara Singapura selesai; menunggu persetujuan final CEO.',
    severity: 'Sedang',
    resolved: false,
  },
];

export function applyPartnerKybDecision(
  partners: UserProfile[],
  partnerId: string,
  decision: Extract<KybStatus, 'verified' | 'rejected'>,
  curationNote?: string
): UserProfile[] {
  return partners.map((p) => {
    if (p.id !== partnerId) return p;
    const nextKybData = curationNote?.trim()
      ? { ...(p.kyb_data ?? {}), directorNote: curationNote.trim() }
      : p.kyb_data;
    return {
      ...p,
      kyb_status: decision,
      ...(nextKybData ? { kyb_data: nextKybData } : {}),
    };
  });
}

export function applyDirectorInterventionUpdate(
  orders: DirectorOrderIntervention[],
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
  >
): DirectorOrderIntervention[] {
  return orders.map((item) =>
    item.order_code === orderCode ? { ...item, ...patch } : item
  );
}

export const DEFAULT_ACCOUNTING_POLICY: AccountingPolicySettings = {
  default_platform_take_rate_pct: 24,
  export_handling_fee_pct: 3.5,
  ppn_rate_pct: 11,
  pph_service_rate_pct: 2,
  escrow_admin_fee_idr: 500_000,
  auto_approve_ceiling_idr: 250_000_000,
  near_ceiling_warning_pct: 80,
  allowed_corporate_domains: ['domestiqhub.com', 'domestiqhub.id'],
};

export function mergeOrdersIntoPpmseLedger(
  baseLedger: PpmseLedgerEntry[],
  orders: DirectorOrderIntervention[],
  settings: AccountingPolicySettings = DEFAULT_ACCOUNTING_POLICY
): PpmseLedgerEntry[] {
  const baseTakeRate = Math.max(0, Math.min(90, settings.default_platform_take_rate_pct)) / 100;
  const exportFeeRate = Math.max(0, Math.min(30, settings.export_handling_fee_pct)) / 100;
  const taxRate =
    (Math.max(0, settings.ppn_rate_pct) + Math.max(0, settings.pph_service_rate_pct)) / 100;

  const existingCodes = new Set(baseLedger.map((row) => row.order_code));
  const extraRows: PpmseLedgerEntry[] = orders
    .filter((ord) => !existingCodes.has(ord.order_code))
    .map((ord) => {
      const gmv = Math.max(0, Math.round(ord.total_amount_idr));
      const effectiveRate =
        ord.trade_mode === 'export' ? baseTakeRate + exportFeeRate : baseTakeRate;
      const netRevenue = Math.min(
        gmv,
        Math.round(gmv * effectiveRate + Math.max(0, settings.escrow_admin_fee_idr))
      );
      const escrowPassThrough = Math.max(0, gmv - netRevenue);
      const taxEstimate = Math.round(netRevenue * taxRate);
      const settlementState: PpmseLedgerEntry['settlement_state'] = ord.escrow_frozen
        ? 'Escrow Terkunci'
        : ord.stage === 'qc_passed_20'
        ? 'Selesai'
        : 'Sebagian Cair';

      return {
        ledger_code: `LDG-${ord.order_code.slice(-6)}`,
        order_code: ord.order_code,
        brand_name: ord.brand_name,
        category_label: `${ord.masked_title} (${ord.trade_mode === 'export' ? 'Ekspor' : 'Domestik'})`,
        gmv_idr: gmv,
        escrow_pass_through_idr: escrowPassThrough,
        net_platform_revenue_idr: netRevenue,
        ppmse_tax_estimate_idr: taxEstimate,
        settlement_state: settlementState,
      };
    });

  return [...extraRows, ...baseLedger];
}

export interface EcosystemPulseMetrics {
  roleCounts: Record<PartnerRole, { total: number; verified: number; pending: number }>;
  totalPartners: number;
  verifiedPartners: number;
  pendingKybCount: number;
  frozenEscrowCount: number;
  lockedLegalCount: number;
  overdueAgingCount: number;
  activeSecurityFlagsCount: number;
  totalEscrowPipelineIdr: number;
  totalInvestorCommitmentsIdr: number;
}

export function buildEcosystemPulse(
  partners: UserProfile[],
  orders: DirectorOrderIntervention[],
  flags: AmlAntiPoachingFlag[],
  agingAlerts: StorageAgingAlert[],
  commitments: InvestorCommitmentEntry[]
): EcosystemPulseMetrics {
  const roleCounts: Record<PartnerRole, { total: number; verified: number; pending: number }> = {
    entrepreneur: { total: 0, verified: 0, pending: 0 },
    factory: { total: 0, verified: 0, pending: 0 },
    warehouse: { total: 0, verified: 0, pending: 0 },
    logistics: { total: 0, verified: 0, pending: 0 },
    legal: { total: 0, verified: 0, pending: 0 },
    investor: { total: 0, verified: 0, pending: 0 },
  };

  for (const partner of partners) {
    if (isInternalStaffRole(partner.role)) continue;
    const bucket = roleCounts[partner.role];
    if (!bucket) continue;
    bucket.total += 1;
    if (partner.kyb_status === 'verified') {
      bucket.verified += 1;
    } else if (partner.kyb_status === 'pending' || partner.kyb_status === 'submitted') {
      bucket.pending += 1;
    }
  }

  const externalPartners = partners.filter((p) => !isInternalStaffRole(p.role));

  return {
    roleCounts,
    totalPartners: externalPartners.length,
    verifiedPartners: externalPartners.filter((p) => p.kyb_status === 'verified').length,
    pendingKybCount: externalPartners.filter(
      (p) => p.kyb_status === 'pending' || p.kyb_status === 'submitted'
    ).length,
    frozenEscrowCount: orders.filter((o) => o.escrow_frozen).length,
    lockedLegalCount: orders.filter((o) => !o.legal_permit_unlocked).length,
    overdueAgingCount: agingAlerts.filter((a) => a.action_taken !== 'Dijadwalkan Retur').length,
    activeSecurityFlagsCount: flags.filter((f) => !f.resolved).length,
    totalEscrowPipelineIdr: orders.reduce((sum, o) => sum + (Number(o.total_amount_idr) || 0), 0),
    totalInvestorCommitmentsIdr: commitments.reduce((sum, c) => sum + (Number(c.amount_idr) || 0), 0),
  };
}

export function filterPartnersForDirector(
  partners: UserProfile[],
  roleFilter: 'all' | PartnerRole,
  kybFilter: 'all' | KybStatus,
  searchQuery: string
): UserProfile[] {
  const q = searchQuery.trim().toLowerCase();
  return partners.filter((p) => {
    if (isInternalStaffRole(p.role)) return false;
    if (roleFilter !== 'all' && p.role !== roleFilter) return false;
    const status = p.kyb_status ?? 'pending';
    if (kybFilter !== 'all' && status !== kybFilter) return false;
    if (!q) return true;
    return (
      p.full_name.toLowerCase().includes(q) ||
      p.brand_name.toLowerCase().includes(q) ||
      (p.email ?? '').toLowerCase().includes(q) ||
      (p.onboarding_code ?? p.id).toLowerCase().includes(q) ||
      p.city_country.toLowerCase().includes(q)
    );
  });
}

export type OrderInterventionFilter = 'all' | 'frozen' | 'legal_locked' | 'export' | 'domestic';

export function filterOrdersForDirector(
  orders: DirectorOrderIntervention[],
  filterMode: OrderInterventionFilter,
  searchQuery: string
): DirectorOrderIntervention[] {
  const q = searchQuery.trim().toLowerCase();
  return orders.filter((ord) => {
    if (filterMode === 'frozen' && !ord.escrow_frozen) return false;
    if (filterMode === 'legal_locked' && ord.legal_permit_unlocked) return false;
    if (filterMode === 'export' && ord.trade_mode !== 'export') return false;
    if (filterMode === 'domestic' && ord.trade_mode !== 'domestic') return false;
    if (!q) return true;
    return (
      ord.order_code.toLowerCase().includes(q) ||
      ord.spk_code.toLowerCase().includes(q) ||
      ord.brand_name.toLowerCase().includes(q) ||
      ord.masked_title.toLowerCase().includes(q) ||
      ord.assigned_factory.toLowerCase().includes(q) ||
      ord.assigned_logistics.toLowerCase().includes(q)
    );
  });
}

const KYB_FIELD_LABELS: Record<string, string> = {
  entityType: 'Tipe Entitas',
  nikOrNib: 'NIK / NIB',
  npwpOrPassport: 'NPWP / Passport UBO',
  returnAddress: 'Alamat Retur',
  hakiStatus: 'Status HAKI DJKI',
  factoryNib: 'NIB Pabrik',
  capacitySpec: 'Kapasitas & Sertifikasi',
  ndaAgreed: 'Persetujuan NDA Blind Shipping',
  siujptPpjkNumber: 'Izin SIUJPT / PPJK',
  hasDgCert: 'Sertifikasi Dangerous Goods',
  areaSqm: 'Luas Gudang (m²)',
  hasDgZone: 'Zona Dangerous Goods',
  legalLicenseNumber: 'Nomor Lisensi Notaris / AHU',
  taxResidencyStatus: 'Status Pajak Investor',
  uboOfacCleared: 'Verifikasi UBO / OFAC',
  directorNote: 'Catatan Direksi',
};

export function formatKybDataEntries(
  kybData?: Record<string, string | boolean | number>
): Array<{ key: string; label: string; value: string }> {
  if (!kybData) return [];
  return Object.entries(kybData)
    .filter(([, value]) => value !== '' && value !== undefined && value !== null)
    .map(([key, value]) => ({
      key,
      label: KYB_FIELD_LABELS[key] ?? key,
      value:
        typeof value === 'boolean'
          ? value
            ? 'Ya / Terpenuhi'
            : 'Belum'
          : String(value),
    }));
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportPpmseLedgerCsv(
  entries: PpmseLedgerEntry[],
  currency: CurrencyCode
): string {
  const header = [
    'Kode Ledger',
    'Kode Order',
    'Brand Owner',
    'Kategori',
    `GMV (${currency})`,
    `Escrow Pass-Through (${currency})`,
    `Net Revenue PT DHID (${currency})`,
    `Estimasi Pajak PPMSE (${currency})`,
    'Status Settlement',
  ];

  const multiplier = currency === 'USD' ? 1 / 16000 : currency === 'SGD' ? 1 / 12000 : 1;
  const rows = entries.map((row) => [
    row.ledger_code,
    row.order_code,
    row.brand_name,
    row.category_label,
    (row.gmv_idr * multiplier).toFixed(currency === 'IDR' ? 0 : 2),
    (row.escrow_pass_through_idr * multiplier).toFixed(currency === 'IDR' ? 0 : 2),
    (row.net_platform_revenue_idr * multiplier).toFixed(currency === 'IDR' ? 0 : 2),
    (row.ppmse_tax_estimate_idr * multiplier).toFixed(currency === 'IDR' ? 0 : 2),
    row.settlement_state,
  ]);

  return [header, ...rows]
    .map((cols) => cols.map(escapeCsvCell).join(','))
    .join('\n');
}

// ============================================================================
// MODULE 6 & MODULE 7: INTERNAL STAFF GOVERNANCE, CORPORATE OPEX & SLA DESK
// ============================================================================

export const INITIAL_INTERNAL_STAFF: InternalStaffMember[] = [
  {
    id: 'staff-ceo-001',
    email: 'fakhri@domestiqhub.id',
    full_name: 'Fakhri Arief',
    role: 'super_admin',
    department_title: 'Direktur Utama · President Director',
    is_staff_active: true,
    invite_status: 'Aktif',
    created_at: '2026-01-10T08:00:00Z',
  },
  {
    id: 'staff-dsp-002',
    email: 'reno.supplychain@domestiqhub.id',
    full_name: 'Reno Adiputra',
    role: 'ops_dispatch',
    department_title: 'Lead Supply Chain & Logistics Ops',
    is_staff_active: true,
    invite_status: 'Aktif',
    created_at: '2026-03-14T09:00:00Z',
  },
  {
    id: 'staff-kyb-003',
    email: 'nabila.risk@domestiqhub.id',
    full_name: 'Nabila Kusumawardhani',
    role: 'ops_kyb',
    department_title: 'Risk & Partner Curation Analyst',
    is_staff_active: true,
    invite_status: 'Aktif',
    created_at: '2026-04-02T09:00:00Z',
  },
  {
    id: 'staff-fin-004',
    email: 'bima.finance@domestiqhub.id',
    full_name: 'Bima Pratama, CPA',
    role: 'ops_finance',
    department_title: 'Finance & Tax Controller (PPMSE)',
    is_staff_active: true,
    invite_status: 'Aktif',
    created_at: '2026-05-11T09:00:00Z',
  },
  {
    id: 'staff-sup-005',
    email: 'nadya.helpdesk@domestiqhub.id',
    full_name: 'Nadya Maharani',
    role: 'ops_support',
    department_title: 'Brand Success & SLA Helpdesk',
    is_staff_active: true,
    invite_status: 'Aktif',
    created_at: '2026-07-19T09:00:00Z',
  },
  {
    id: 'staff-hrd-006',
    email: 'hrd@domestiqhub.com',
    full_name: 'Sinta Larasati, S.Psi.',
    role: 'ops_hrd',
    department_title: 'HRD & People Ops PT DHID',
    is_staff_active: true,
    invite_status: 'Aktif',
    created_at: '2026-08-05T09:00:00Z',
  },
];

export const INITIAL_CORPORATE_OPEX_LOGS: CorporateOpexLog[] = [
  {
    id: 'opx-001',
    opex_code: 'OPX-2026-1201',
    category: 'Gaji Staf',
    description: 'Payroll Tim Operasional Internal & Compliance Officer (Desember 2026)',
    amount_idr: 94_500_000,
    incurred_date: '2026-12-01',
    approved_by: 'Fakhri Arief',
    status: 'Dibayar Petty Cash',
    approval_status: 'Otomatis Disetujui',
  },
  {
    id: 'opx-002',
    opex_code: 'OPX-2026-1202',
    category: 'Server & Cloud',
    description: 'Infrastruktur Cloud Supabase Pro, Firebase Hosting & WAF Audit Logs',
    amount_idr: 14_250_000,
    incurred_date: '2026-12-01',
    approved_by: 'Bima Pratama, CPA',
    status: 'Disetujui',
    approval_status: 'Otomatis Disetujui',
  },
  {
    id: 'opx-003',
    opex_code: 'OPX-2026-1203',
    category: 'Operasional Survei Pabrik',
    description: 'Audit Fisik CPKB & Mesin CNC Mitra Baru Wilayah Bekasi - Cikarang',
    amount_idr: 6_800_000,
    incurred_date: '2026-11-29',
    approved_by: 'Bima Pratama, CPA',
    status: 'Dibayar Petty Cash',
    approval_status: 'Otomatis Disetujui',
  },
  {
    id: 'opx-004',
    opex_code: 'OPX-2026-1204',
    category: 'Legalitas Internal',
    description: 'Pembaruan Jasa Konsultan PSE Komdigi & Audit Perlindungan Data (UU PDP)',
    amount_idr: 18_500_000,
    incurred_date: '2026-11-27',
    approved_by: 'Fakhri Arief',
    status: 'Diajukan',
    approval_status: 'Otomatis Disetujui',
  },
];

export const INITIAL_INTERNAL_TICKETS: InternalTicket[] = [
  {
    id: 'tkt-001',
    ticket_code: 'TKT-2026-411',
    requester_brand: 'Lumina Botanika ID',
    masked_spk_ref: 'DHID-SPK-882',
    masked_factory_code: 'DHID-FAC-882',
    subject: 'Permintaan percepatan jadwal QC sampul primer botol serum 20ml',
    priority: 'Tinggi',
    sla_deadline_hours: 12,
    elapsed_hours: 9,
    assigned_dept: 'ops_dispatch',
    status: 'Terbuka',
    created_at: '2026-12-01T00:30:00Z',
  },
  {
    id: 'tkt-002',
    ticket_code: 'TKT-2026-412',
    requester_brand: 'Velvet Glow Pte Ltd',
    masked_spk_ref: 'DHID-ORD-2026-901',
    masked_factory_code: 'DHID-FAC-314',
    subject: 'Klarifikasi dokumen UBO Singapura & kesesuaian NPWP penerima faktur',
    priority: 'Sedang',
    sla_deadline_hours: 24,
    elapsed_hours: 14,
    assigned_dept: 'ops_kyb',
    status: 'Dieskalasi',
    resolution_note: 'Diteruskan ke Divisi Risiko untuk verifikasi akta ACRA.',
    created_at: '2026-11-30T19:00:00Z',
  },
  {
    id: 'tkt-003',
    ticket_code: 'TKT-2026-413',
    requester_brand: 'Sari Nutri Indonesia',
    masked_spk_ref: 'DHID-SPK-891',
    masked_factory_code: 'DHID-FAC-314',
    subject: 'Konfirmasi nomor resi white-label batch dropship Hub Cikarang 03',
    priority: 'Rendah',
    sla_deadline_hours: 48,
    elapsed_hours: 11,
    assigned_dept: 'ops_support',
    status: 'Selesai',
    resolution_note: 'Manifest AWB dikirim tanpa membuka identitas pabrik.',
    created_at: '2026-11-30T10:15:00Z',
  },
];

export const INITIAL_CORPORATE_COMPLIANCE: CorporateComplianceItem[] = [
  {
    code: 'CMP-OSS-01',
    title: 'Pelaporan LKPM Triwulan IV (OSS-RBA BKPM)',
    regulator: 'Kementerian Investasi / BKPM',
    cadence: 'Triwulanan',
    due_date: '2027-01-10',
    status: 'Mendekati Jatuh Tempo',
  },
  {
    code: 'CMP-TAX-02',
    title: 'SPT Masa PPN PMSE & Bukti Potong PPh 23/26',
    regulator: 'Direktorat Jenderal Pajak (DJP)',
    cadence: 'Bulanan',
    due_date: '2026-12-20',
    status: 'Mendekati Jatuh Tempo',
  },
  {
    code: 'CMP-PSE-03',
    title: 'Pemutakhiran Sertifikat PSE Lingkup Privat',
    regulator: 'Komdigi RI',
    cadence: 'Tahunan',
    due_date: '2027-03-15',
    status: 'Patuh / Selesai',
  },
  {
    code: 'CMP-PDP-04',
    title: 'Audit Kepatuhan Enkripsi Data Mitra (UU No. 27/2022 PDP)',
    regulator: 'Internal Audit & Komdigi',
    cadence: 'Semesteran',
    due_date: '2026-12-28',
    status: 'Perlu Tindakan',
  },
];

export function normalizeAllowedDomains(domains: string[]): string[] {
  const cleaned = domains
    .map((d) => d.trim().toLowerCase().replace(/^@+/, ''))
    .filter(Boolean);
  return cleaned.length > 0
    ? Array.from(new Set(cleaned))
    : [...DEFAULT_ACCOUNTING_POLICY.allowed_corporate_domains];
}

export function validateInternalStaffEmail(
  email: string,
  allowedDomains: string[] = DEFAULT_ACCOUNTING_POLICY.allowed_corporate_domains
): {
  valid: boolean;
  normalizedEmail: string;
  error?: string;
} {
  const normalized = email.trim().toLowerCase();
  const basicFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!normalized || !basicFormat.test(normalized)) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'Masukkan alamat email yang valid.',
    };
  }
  const domains = normalizeAllowedDomains(allowedDomains);
  if (domains.includes('*')) {
    return { valid: true, normalizedEmail: normalized };
  }
  const emailDomain = normalized.split('@')[1] ?? '';
  if (!domains.includes(emailDomain)) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: `Email staf harus menggunakan domain korporat aktif (${domains
        .map((d) => `@${d}`)
        .join(', ')}). Admin dapat mengubah daftar domain di atas.`,
    };
  }
  return { valid: true, normalizedEmail: normalized };
}

export function evaluateCeilingApproval(
  amountIdr: number,
  settings: AccountingPolicySettings = DEFAULT_ACCOUNTING_POLICY
): {
  status: ApprovalGuardStatus;
  thresholdIdr: number;
  ceilingIdr: number;
  ratioPct: number;
  requiresApproval: boolean;
} {
  const ceilingIdr = Math.max(1_000_000, Math.round(settings.auto_approve_ceiling_idr));
  const warningPct = Math.max(10, Math.min(100, settings.near_ceiling_warning_pct));
  const thresholdIdr = Math.round(ceilingIdr * (warningPct / 100));
  const safeAmount = Math.max(0, Math.round(amountIdr));
  const ratioPct = Number(((safeAmount / ceilingIdr) * 100).toFixed(1));
  const requiresApproval = safeAmount >= thresholdIdr;

  return {
    status: requiresApproval ? 'Perlu Approval' : 'Otomatis Disetujui',
    thresholdIdr,
    ceilingIdr,
    ratioPct,
    requiresApproval,
  };
}

export function recomputeJournalWithSettings(
  entry: AutomatedJournalEntry,
  settings: AccountingPolicySettings
): AutomatedJournalEntry {
  const isRevenueJournal =
    entry.source_event === 'Order Escrow Masuk' ||
    entry.source_event === 'Termin 50% DP Pabrik' ||
    entry.source_event === 'Termin 30% Inbound Hub' ||
    entry.source_event === 'Termin 20% QC Final / B/L';

  const guard = evaluateCeilingApproval(entry.gross_amount_idr, settings);
  const preserveManualDecision =
    entry.approval_status === 'Disetujui Manual' ||
    entry.approval_status === 'Ditolak';
  const nextApprovalStatus = preserveManualDecision
    ? entry.approval_status
    : guard.status;

  if (!isRevenueJournal) {
    return {
      ...entry,
      approval_status: nextApprovalStatus,
    };
  }

  const takeRate = Math.max(0, Math.min(90, settings.default_platform_take_rate_pct)) / 100;
  const taxRate =
    (Math.max(0, settings.ppn_rate_pct) + Math.max(0, settings.pph_service_rate_pct)) / 100;

  const isExport = entry.note?.toLowerCase().includes('ekspor') ?? false;
  const exportFee = isExport
    ? Math.max(0, Math.min(30, settings.export_handling_fee_pct)) / 100
    : 0;

  const gross = Math.max(0, Math.round(entry.gross_amount_idr));
  const recognizedRevenue = Math.min(
    gross,
    Math.round(gross * (takeRate + exportFee) + Math.max(0, settings.escrow_admin_fee_idr))
  );
  const escrowLiability = Math.max(0, gross - recognizedRevenue);
  const taxPayable = Math.round(recognizedRevenue * taxRate);

  return {
    ...entry,
    recognized_revenue_idr: recognizedRevenue,
    escrow_liability_idr: escrowLiability,
    tax_payable_idr: taxPayable,
    approval_status: nextApprovalStatus,
  };
}

export function buildAutomatedJournalsFromOrders(
  orders: DirectorOrderIntervention[],
  settings: AccountingPolicySettings,
  existingJournals: AutomatedJournalEntry[]
): AutomatedJournalEntry[] {
  const existingRefs = new Set(existingJournals.map((j) => j.reference_code));
  const generated: AutomatedJournalEntry[] = [];

  for (const ord of orders) {
    if (existingRefs.has(ord.order_code)) continue;
    const baseEntry: AutomatedJournalEntry = {
      id: `jrn-auto-${ord.order_code}`,
      journal_code: `JRN-${ord.order_code.slice(-6)}`,
      source_event:
        ord.stage === 'qc_passed_20'
          ? 'Termin 20% QC Final / B/L'
          : ord.stage === 'hub_shipped_30'
          ? 'Termin 30% Inbound Hub'
          : ord.stage === 'dp_50_drawn'
          ? 'Termin 50% DP Pabrik'
          : 'Order Escrow Masuk',
      reference_code: ord.order_code,
      brand_or_subject: ord.brand_name,
      debit_account: '1102 · Rekening Bank Escrow PPMSE',
      credit_account: '2101 · Titipan Dana Mitra & 4101 · Pendapatan Komisi DHID',
      gross_amount_idr: ord.total_amount_idr,
      recognized_revenue_idr: 0,
      escrow_liability_idr: 0,
      tax_payable_idr: 0,
      approval_status: 'Otomatis Disetujui',
      note: `Otomatis dari ${ord.spk_code} (${ord.trade_mode === 'export' ? 'Ekspor' : 'Domestik'})`,
      created_at: new Date().toISOString(),
    };
    generated.push(recomputeJournalWithSettings(baseEntry, settings));
  }

  return [...generated, ...existingJournals];
}

export interface AutomatedJournalSummary {
  totalGrossIdr: number;
  totalRecognizedRevenueIdr: number;
  totalEscrowLiabilityIdr: number;
  totalTaxPayableIdr: number;
  pendingCeilingApprovalCount: number;
  autoApprovedCount: number;
}

export function summarizeAutomatedJournals(
  entries: AutomatedJournalEntry[]
): AutomatedJournalSummary {
  return entries.reduce<AutomatedJournalSummary>(
    (acc, j) => {
      if (j.approval_status === 'Ditolak') return acc;
      acc.totalGrossIdr += j.gross_amount_idr;
      acc.totalRecognizedRevenueIdr += j.recognized_revenue_idr;
      acc.totalEscrowLiabilityIdr += j.escrow_liability_idr;
      acc.totalTaxPayableIdr += j.tax_payable_idr;
      if (j.approval_status === 'Perlu Approval') {
        acc.pendingCeilingApprovalCount += 1;
      } else if (j.approval_status === 'Otomatis Disetujui') {
        acc.autoApprovedCount += 1;
      }
      return acc;
    },
    {
      totalGrossIdr: 0,
      totalRecognizedRevenueIdr: 0,
      totalEscrowLiabilityIdr: 0,
      totalTaxPayableIdr: 0,
      pendingCeilingApprovalCount: 0,
      autoApprovedCount: 0,
    }
  );
}

export const INITIAL_AUTOMATED_JOURNALS: AutomatedJournalEntry[] = [
  {
    id: 'jrn-001',
    journal_code: 'JRN-2026-882',
    source_event: 'Termin 30% Inbound Hub',
    reference_code: 'DHID-ORD-2026-882',
    brand_or_subject: 'Lumina Botanika ID',
    debit_account: '1102 · Rekening Bank Escrow PPMSE',
    credit_account: '2101 · Titipan Dana Mitra & 4101 · Pendapatan Jasa PPMSE',
    gross_amount_idr: 420_000_000,
    recognized_revenue_idr: 116_000_000,
    escrow_liability_idr: 304_000_000,
    tax_payable_idr: 15_080_000,
    approval_status: 'Perlu Approval',
    note: 'Transaksi Ekspor Serum 20ml mendekati/melewati batas atas manual (Rp 250 Jt)',
    created_at: '2026-12-01T08:15:00Z',
  },
  {
    id: 'jrn-002',
    journal_code: 'JRN-2026-891',
    source_event: 'Termin 50% DP Pabrik',
    reference_code: 'DHID-ORD-2026-891',
    brand_or_subject: 'Sari Nutri Indonesia',
    debit_account: '1102 · Rekening Bank Escrow PPMSE',
    credit_account: '2101 · Titipan Dana Mitra & 4101 · Pendapatan Jasa PPMSE',
    gross_amount_idr: 145_000_000,
    recognized_revenue_idr: 35_300_000,
    escrow_liability_idr: 109_700_000,
    tax_payable_idr: 4_589_000,
    approval_status: 'Otomatis Disetujui',
    note: 'Di bawah ambang batas atas (auto-posted Domestik)',
    created_at: '2026-12-01T09:10:00Z',
  },
  {
    id: 'jrn-003',
    journal_code: 'JRN-2026-905',
    source_event: 'Termin 20% QC Final / B/L',
    reference_code: 'DHID-ORD-2026-905',
    brand_or_subject: 'Nusa Smart Tech',
    debit_account: '1102 · Rekening Bank Escrow PPMSE',
    credit_account: '2101 · Titipan Dana Mitra & 4101 · Pendapatan Jasa PPMSE',
    gross_amount_idr: 685_000_000,
    recognized_revenue_idr: 188_875_000,
    escrow_liability_idr: 496_125_000,
    tax_payable_idr: 24_553_750,
    approval_status: 'Disetujui Manual',
    approved_by: 'Fakhri Arief',
    note: 'Batch Ekspor IoT Enclosure (telah direview & disetujui Direktur)',
    created_at: '2026-11-30T17:40:00Z',
  },
];

export const INITIAL_HRD_EMPLOYEES: HrdEmployeeRecord[] = [
  {
    id: 'hrd-emp-01',
    employee_code: 'EMP-DHID-001',
    full_name: 'Fakhri Arief',
    email: 'fakhrariefal@domestiqhub.com',
    department: 'Direksi Eksekutif',
    position_title: 'President Director / CEO',
    employment_type: 'PKWTT (Tetap)',
    base_salary_idr: 35_000_000,
    allowance_idr: 7_500_000,
    npwp_nik: '3174011908900001',
    status: 'Aktif',
  },
  {
    id: 'hrd-emp-02',
    employee_code: 'EMP-DHID-002',
    full_name: 'Bima Pratama, CPA',
    email: 'bima.finance@domestiqhub.id',
    department: 'Divisi Keuangan & Pajak PPMSE',
    position_title: 'Finance & Tax Controller',
    employment_type: 'PKWTT (Tetap)',
    base_salary_idr: 16_500_000,
    allowance_idr: 3_000_000,
    npwp_nik: '3173021405920004',
    status: 'Aktif',
  },
  {
    id: 'hrd-emp-03',
    employee_code: 'EMP-DHID-003',
    full_name: 'Reno Adiputra',
    email: 'reno.supplychain@domestiqhub.id',
    department: 'Divisi Supply Chain & Orkestrasi',
    position_title: 'Lead Supply Chain Ops',
    employment_type: 'PKWTT (Tetap)',
    base_salary_idr: 14_000_000,
    allowance_idr: 2_500_000,
    npwp_nik: '3275040811930002',
    status: 'Aktif',
  },
  {
    id: 'hrd-emp-04',
    employee_code: 'EMP-DHID-004',
    full_name: 'Nabila Kusumawardhani',
    email: 'nabila.risk@domestiqhub.id',
    department: 'Divisi Manajemen Risiko & KYB',
    position_title: 'Risk & Partner Curation Analyst',
    employment_type: 'PKWT (Kontrak)',
    base_salary_idr: 11_500_000,
    allowance_idr: 2_000_000,
    npwp_nik: '3175092203960007',
    status: 'Aktif',
  },
  {
    id: 'hrd-emp-05',
    employee_code: 'EMP-DHID-005',
    full_name: 'Sinta Larasati, S.Psi.',
    email: 'hrd@domestiqhub.com',
    department: 'Divisi HRD & Sumber Daya Manusia Internal PT DHID',
    position_title: 'HRD & People Ops Lead',
    employment_type: 'PKWTT (Tetap)',
    base_salary_idr: 13_500_000,
    allowance_idr: 2_500_000,
    npwp_nik: '3171031107940003',
    status: 'Aktif',
  },
];

export const INITIAL_HRD_LEAVES: HrdLeaveRequest[] = [
  {
    id: 'lve-01',
    leave_code: 'LVE-2026-104',
    employee_name: 'Reno Adiputra',
    department: 'Supply Chain Ops',
    leave_type: 'Perjalanan Dinas Survei',
    date_range: '2026-12-03 s/d 2026-12-04',
    days: 2,
    reason: 'Inspeksi mesin CNC dan CPKB calon pabrik mitra Cikarang & Karawang.',
    status: 'Menunggu HRD',
  },
  {
    id: 'lve-02',
    leave_code: 'LVE-2026-105',
    employee_name: 'Nadya Maharani',
    department: 'Brand Success & Helpdesk',
    leave_type: 'Cuti Tahunan',
    date_range: '2026-12-12 s/d 2026-12-13',
    days: 2,
    reason: 'Keperluan keluarga, sudah ada backup shift SLA.',
    status: 'Disetujui',
  },
];

export const INITIAL_HRD_CANDIDATES: HrdRecruitmentCandidate[] = [
  {
    id: 'rec-01',
    candidate_code: 'REC-2026-018',
    full_name: 'Dimas Prasetyo',
    target_role: 'QC Inspector Kosmetik & F&B',
    target_department: 'Divisi Supply Chain & Orkestrasi',
    stage: 'Wawancara User',
  },
  {
    id: 'rec-02',
    candidate_code: 'REC-2026-019',
    full_name: 'Ayu Lestari, S.E.',
    target_role: 'Junior Tax & Escrow Accountant',
    target_department: 'Divisi Keuangan & Pajak PPMSE',
    stage: 'Offering',
  },
];

export function summarizeHrdPayroll(employees: HrdEmployeeRecord[]): {
  activeHeadcount: number;
  totalHeadcount: number;
  totalMonthlyPayrollIdr: number;
} {
  const active = employees.filter((e) => e.status !== 'Nonaktif');
  const totalMonthlyPayrollIdr = active.reduce(
    (sum, emp) => sum + (Number(emp.base_salary_idr) || 0) + (Number(emp.allowance_idr) || 0),
    0
  );
  return {
    activeHeadcount: active.length,
    totalHeadcount: employees.length,
    totalMonthlyPayrollIdr,
  };
}

export const CLEARED_DUMMY_STORAGE_KEY = 'dhid_cleared_dummy_ids_v1';

export function readClearedDummyIds(): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(CLEARED_DUMMY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function writeClearedDummyIds(ids: string[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      CLEARED_DUMMY_STORAGE_KEY,
      JSON.stringify(Array.from(new Set(ids)))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export interface CorporateOpexSummary {
  totalOpexIdr: number;
  paidPettyCashIdr: number;
  pendingApprovalIdr: number;
  itemCount: number;
}

export function summarizeCorporateOpex(
  logs: CorporateOpexLog[]
): CorporateOpexSummary {
  return logs.reduce<CorporateOpexSummary>(
    (acc, item) => {
      if (item.approval_status === 'Ditolak') return acc;
      acc.totalOpexIdr += item.amount_idr;
      if (item.status === 'Dibayar Petty Cash') {
        acc.paidPettyCashIdr += item.amount_idr;
      } else if (item.status === 'Diajukan') {
        acc.pendingApprovalIdr += item.amount_idr;
      }
      acc.itemCount += 1;
      return acc;
    },
    {
      totalOpexIdr: 0,
      paidPettyCashIdr: 0,
      pendingApprovalIdr: 0,
      itemCount: 0,
    }
  );
}

export function getSlaStatusInfo(
  ticket: Pick<InternalTicket, 'sla_deadline_hours' | 'elapsed_hours' | 'status'>
): {
  remainingHours: number;
  isBreached: boolean;
  isWarning: boolean;
  label: string;
} {
  if (ticket.status === 'Selesai') {
    return {
      remainingHours: 0,
      isBreached: false,
      isWarning: false,
      label: 'SLA Terpenuhi',
    };
  }
  const remaining = ticket.sla_deadline_hours - ticket.elapsed_hours;
  if (remaining <= 0) {
    return {
      remainingHours: 0,
      isBreached: true,
      isWarning: true,
      label: `Melewati SLA (${Math.abs(remaining)}j)`,
    };
  }
  const isWarning = remaining <= 4;
  return {
    remainingHours: remaining,
    isBreached: false,
    isWarning,
    label: `Sisa ${remaining} jam (Target ${ticket.sla_deadline_hours}j)`,
  };
}

export function filterInternalTickets(
  tickets: InternalTicket[],
  statusFilter: 'all' | InternalTicket['status'],
  searchQuery: string
): InternalTicket[] {
  const q = searchQuery.trim().toLowerCase();
  return tickets.filter((t) => {
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (!q) return true;
    return (
      t.ticket_code.toLowerCase().includes(q) ||
      t.requester_brand.toLowerCase().includes(q) ||
      t.masked_spk_ref.toLowerCase().includes(q) ||
      t.masked_factory_code.toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q)
    );
  });
}


