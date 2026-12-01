import type {
  AmlAntiPoachingFlag,
  CoOwnedToolingAsset,
  DirectorOrderIntervention,
  FactoryKurScoreEntry,
  InternalRateCard,
  KybStatus,
  PpmseLedgerEntry,
  PpmseLedgerPeriod,
  StorageAgingAlert,
  UserProfile,
  UserRole,
} from '../types/dhid';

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

  if (role === 'super_admin') {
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
    assigned_logistics: 'PT Lintas Nusantara Kargo',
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
    assigned_logistics: 'PT Samudera Express Cargo',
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
    assigned_logistics: 'PT Lintas Nusantara Kargo',
    stage: 'qc_passed_20',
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
  },
  {
    rack_code: 'R-D04',
    spk_code: 'DHID-SPK-819',
    brand_name: 'Aura Botanica Studio',
    aging_days: 71,
    pallets: 2,
    daily_surcharge_idr: 60_000,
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
  decision: Extract<KybStatus, 'verified' | 'rejected'>
): UserProfile[] {
  return partners.map((p) =>
    p.id === partnerId ? { ...p, kyb_status: decision } : p
  );
}

export function applyDirectorInterventionUpdate(
  orders: DirectorOrderIntervention[],
  orderCode: string,
  patch: Partial<
    Pick<
      DirectorOrderIntervention,
      | 'assigned_factory'
      | 'assigned_logistics'
      | 'escrow_frozen'
      | 'legal_permit_unlocked'
      | 'dispute_note'
    >
  >
): DirectorOrderIntervention[] {
  return orders.map((item) =>
    item.order_code === orderCode ? { ...item, ...patch } : item
  );
}
