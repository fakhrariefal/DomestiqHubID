import type {
  AmlAntiPoachingFlag,
  CoOwnedToolingAsset,
  CorporateComplianceItem,
  CorporateOpexLog,
  CurrencyCode,
  DirectorOrderIntervention,
  ExecutiveModuleKey,
  FactoryKurScoreEntry,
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
  maskFactoryIdentities: boolean;
}

export const INTERNAL_ROLE_LABELS: Record<InternalStaffRole, string> = {
  super_admin: 'Direktur Utama',
  ops_dispatch: 'Supply Chain & Logistics Ops',
  ops_kyb: 'Risk & Partner Curation',
  ops_finance: 'Finance & Tax Controller',
  ops_support: 'Brand Success & Helpdesk',
};

export const DEPARTMENT_PRESETS: Record<
  Exclude<InternalStaffRole, 'super_admin'>,
  string
> = {
  ops_dispatch: 'Divisi Supply Chain & Orkestrasi Pabrik',
  ops_kyb: 'Divisi Manajemen Risiko, KUR & Kurasi KYB',
  ops_finance: 'Divisi Keuangan, Escrow PPMSE & Pajak',
  ops_support: 'Divisi Brand Success & Eskalasi SLA',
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

export function mergeOrdersIntoPpmseLedger(
  baseLedger: PpmseLedgerEntry[],
  orders: DirectorOrderIntervention[]
): PpmseLedgerEntry[] {
  const existingCodes = new Set(baseLedger.map((row) => row.order_code));
  const extraRows: PpmseLedgerEntry[] = orders
    .filter((ord) => !existingCodes.has(ord.order_code))
    .map((ord) => {
      const gmv = Math.max(0, Math.round(ord.total_amount_idr));
      const netRevenue = Math.round(gmv * 0.24);
      const escrowPassThrough = Math.max(0, gmv - netRevenue);
      const taxEstimate = Math.round(netRevenue * 0.11);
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

export function validateInternalStaffEmail(email: string): {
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
  if (!normalized.endsWith('@domestiqhub.id')) {
    return {
      valid: false,
      normalizedEmail: normalized,
      error: 'Staf internal wajib menggunakan email korporat resmi @domestiqhub.id.',
    };
  }
  return { valid: true, normalizedEmail: normalized };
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


