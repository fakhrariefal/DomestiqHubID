import type {
  ConfiguratorCategory,
  ConfiguratorCategorySpec,
  DropshipWaybillBatchItem,
  ExportFreightBooking,
  FactorySpkStage,
  FirstMilePickupOrder,
  IncotermType,
  LegalAddonKey,
  LegalAddonSpec,
  LegalCaseTicket,
  OrderLineItem,
  RackAgingTier,
  SubSpk,
  TaxResidencyMode,
  TradeMode,
  WarehouseRackSlot,
} from '../types/dhid';

export const CONFIGURATOR_CATEGORIES: ConfiguratorCategorySpec[] = [
  {
    id: 'kosmetik',
    label: 'Kosmetik',
    unitLabel: 'Botol / Tube',
    moqMin: 50,
    unitPriceIdr: 42_000,
    leadTimeDays: 21,
    highlight: 'Serum, cleanser, sunscreen CPKB',
  },
  {
    id: 'fmcg_pkrt',
    label: 'FMCG / PKRT',
    unitLabel: 'Kemasan Retail',
    moqMin: 50,
    unitPriceIdr: 28_000,
    leadTimeDays: 16,
    highlight: 'Home care, cairan pembersih, pewangi',
  },
  {
    id: 'fnb',
    label: 'F&B',
    unitLabel: 'Box / Pouch',
    moqMin: 50,
    unitPriceIdr: 35_000,
    leadTimeDays: 18,
    highlight: 'Minuman serbuk, kopi, snack fungsional',
  },
  {
    id: 'apparel',
    label: 'Apparel',
    unitLabel: 'Pcs',
    moqMin: 50,
    unitPriceIdr: 68_000,
    leadTimeDays: 14,
    highlight: 'Streetwear, activewear, seragam korporat',
  },
  {
    id: 'cnc_3d',
    label: 'CNC / 3D',
    unitLabel: 'Part Presisi',
    moqMin: 10,
    unitPriceIdr: 145_000,
    leadTimeDays: 12,
    highlight: 'Prototipe aluminium, enclosure resin/ABS',
  },
  {
    id: 'elektronik_iot',
    label: 'Elektronik / IoT',
    unitLabel: 'Unit Modul',
    moqMin: 10,
    unitPriceIdr: 185_000,
    leadTimeDays: 28,
    highlight: 'Smart sensor, PCB assembly, perangkat telemetri',
  },
  {
    id: 'material_bangunan',
    label: 'Material Bangunan',
    unitLabel: 'Unit / Sak',
    moqMin: 25,
    unitPriceIdr: 95_000,
    leadTimeDays: 20,
    highlight: 'Panel komposit, pelapis tahan air, hardware',
  },
  {
    id: 'software_app',
    label: 'Software / App',
    unitLabel: 'Modul Rilis',
    moqMin: 1,
    unitPriceIdr: 4_500_000,
    leadTimeDays: 30,
    highlight: 'Aplikasi pendamping IoT, SaaS B2B, firmware',
  },
  {
    id: 'master_packaging',
    label: 'Master Packaging',
    unitLabel: 'Set Kemasan',
    moqMin: 100,
    unitPriceIdr: 12_500,
    leadTimeDays: 10,
    highlight: 'Hardbox magnet, karton cetak offset, label',
  },
];

export const CONFIGURATOR_CATEGORY_MAP: Record<
  ConfiguratorCategory,
  ConfiguratorCategorySpec
> = CONFIGURATOR_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ConfiguratorCategory, ConfiguratorCategorySpec>
);

export const LEGAL_ADDONS: LegalAddonSpec[] = [
  {
    id: 'haki_djki',
    label: 'HAKI DJKI',
    description: 'Pendaftaran merek dagang resmi kelas barang/jasa',
    feeIdr: 1_850_000,
  },
  {
    id: 'bpom',
    label: 'BPOM',
    description: 'Notifikasi izin edar kosmetik / registrasi pangan olahan',
    feeIdr: 2_400_000,
  },
  {
    id: 'halal',
    label: 'Halal',
    description: 'Sertifikasi Halal BPJPH & pendampingan audit bahan',
    feeIdr: 1_600_000,
  },
  {
    id: 'peb_coo',
    label: 'PEB / COO',
    description: 'Pemberitahuan Ekspor Barang & Certificate of Origin',
    feeIdr: 1_250_000,
    exportOnly: false,
  },
];

export function calculateConfiguratorTotals(params: {
  items: OrderLineItem[];
  tradeMode: TradeMode;
  incoterm: IncotermType;
  selectedAddons: LegalAddonKey[];
}): {
  itemsSubtotalIdr: number;
  legalFeeIdr: number;
  incotermFreightIdr: number;
  totalAmountIdr: number;
} {
  const itemsSubtotalIdr = params.items.reduce(
    (sum, item) => sum + item.subtotalIdr,
    0
  );

  const legalFeeIdr = LEGAL_ADDONS.filter((addon) =>
    params.selectedAddons.includes(addon.id)
  ).reduce((sum, addon) => sum + addon.feeIdr, 0);

  const incotermFreightIdr =
    params.tradeMode === 'export' && params.incoterm === 'CIF'
      ? Math.round(itemsSubtotalIdr * 0.08)
      : params.tradeMode === 'export'
      ? Math.round(itemsSubtotalIdr * 0.03)
      : 0;

  return {
    itemsSubtotalIdr,
    legalFeeIdr,
    incotermFreightIdr,
    totalAmountIdr: itemsSubtotalIdr + legalFeeIdr + incotermFreightIdr,
  };
}

export function generateEscrowOrderCode(seedNumber?: number): string {
  const suffix =
    seedNumber !== undefined
      ? String((seedNumber % 900) + 100)
      : String(Math.floor(100 + Math.random() * 900));
  return `DHID-ORD-2026-${suffix}`;
}

export function generateEscrowVaNumber(orderCode: string): string {
  let digits = 0;
  for (let i = 0; i < orderCode.length; i += 1) {
    digits = (digits * 31 + orderCode.charCodeAt(i)) % 100_000_000;
  }
  const padded = String(digits).padStart(8, '4');
  return `880812${padded}`;
}

export type FactoryAction = 'approve_nda_dp50' | 'upload_photo_ship_30';

export function advanceFactorySpkStage(
  spk: SubSpk,
  action: FactoryAction,
  photoRef?: string
): SubSpk {
  if (action === 'approve_nda_dp50' && spk.stage === 'pending_nda') {
    return {
      ...spk,
      stage: 'dp_50_drawn',
    };
  }
  if (action === 'upload_photo_ship_30' && spk.stage === 'dp_50_drawn') {
    return {
      ...spk,
      stage: 'hub_shipped_30',
      production_photo_ref: photoRef || `foto-produksi-${spk.spk_code}.jpg`,
      seal_code: spk.seal_code || `SEAL-${spk.spk_code.slice(-3)}-ID`,
    };
  }
  return spk;
}

export function calculateFactoryReleasedAmount(spk: SubSpk): number {
  switch (spk.stage) {
    case 'pending_nda':
      return 0;
    case 'dp_50_drawn':
      return Math.round(spk.total_spk_idr * 0.5);
    case 'hub_shipped_30':
      return Math.round(spk.total_spk_idr * 0.8);
    case 'qc_passed_20':
      return spk.total_spk_idr;
    case 'qc_failed':
      return Math.round(spk.total_spk_idr * 0.5);
  }
}

export function calculateFactoryGiroBalance(
  baseBalanceIdr: number,
  spks: SubSpk[]
): number {
  return (
    baseBalanceIdr +
    spks.reduce((sum, spk) => sum + calculateFactoryReleasedAmount(spk), 0)
  );
}

export interface AgingTierResult {
  tier: RackAgingTier;
  label: string;
  rateMultiplier: 0 | 1 | 2;
  dailyFeePerPalletIdr: number;
}

export function getAgingTierInfo(agingDays: number): AgingTierResult {
  if (agingDays <= 30) {
    return {
      tier: 'free',
      label: 'Hari 1–30: Gratis',
      rateMultiplier: 0,
      dailyFeePerPalletIdr: 0,
    };
  }
  if (agingDays <= 60) {
    return {
      tier: 'standard',
      label: 'Hari 31–60: Standar',
      rateMultiplier: 1,
      dailyFeePerPalletIdr: 15_000,
    };
  }
  return {
    tier: 'surcharge_2x',
    label: '>60 Hari: 2x',
    rateMultiplier: 2,
    dailyFeePerPalletIdr: 30_000,
  };
}

export function canToggleDropship(slot: WarehouseRackSlot): boolean {
  return slot.legal_permit_unlocked === true && slot.qc_status === 'passed';
}

export function applyWarehouseQcDecision(
  slot: WarehouseRackSlot,
  decision: 'pass' | 'fail',
  reason?: string
): WarehouseRackSlot {
  if (decision === 'pass') {
    return {
      ...slot,
      qc_status: 'passed',
      qc_rejection_reason: undefined,
    };
  }
  return {
    ...slot,
    qc_status: 'rejected',
    dropship_enabled: false,
    qc_rejection_reason: reason?.trim() || 'Tidak memenuhi standar QC fisik hub.',
  };
}

// Step 3: Logistics, Legal & Investor Pure Logic
export function completeFirstMilePickup(
  order: FirstMilePickupOrder,
  scannedSeal: string,
  epodRef?: string
): { updated: FirstMilePickupOrder; error: string | null } {
  const cleaned = scannedSeal.trim().toUpperCase();
  if (!cleaned) {
    return { updated: order, error: 'Masukkan atau scan kode segel 3PL terlebih dahulu.' };
  }
  if (cleaned !== order.expected_seal.toUpperCase()) {
    return {
      updated: order,
      error: `Kode segel tidak cocok (diharapkan ${order.expected_seal}).`,
    };
  }
  return {
    updated: {
      ...order,
      status: 'e-POD Terverifikasi di Hub',
      epod_ref: epodRef?.trim() || `epod-${order.log_code}.pdf`,
    },
    error: null,
  };
}

export function generateWhiteLabelAwbBatch(
  items: DropshipWaybillBatchItem[]
): DropshipWaybillBatchItem[] {
  let seq = 410;
  return items.map((item) => {
    if (!item.selected || item.awb_number) return item;
    seq += 7;
    const prefix = item.courier.slice(0, 3).toUpperCase();
    return {
      ...item,
      selected: false,
      awb_number: `${prefix}-WL-${seq}882`,
    };
  });
}

export function settleExportBookingWithDocument(
  booking: ExportFreightBooking,
  docRef: string
): { updated: ExportFreightBooking; error: string | null } {
  if (!booking.peb_ready || !booking.coo_ready || !booking.packing_list_ready) {
    return {
      updated: booking,
      error: 'Lengkapi seluruh checklist kepabeanan (PEB, COO, Packing List) sebelum mengunggah B/L atau AWB.',
    };
  }
  const cleanedDoc = docRef.trim();
  if (!cleanedDoc) {
    return {
      updated: booking,
      error: 'Masukkan nomor atau nama file Bill of Lading (B/L) / AWB.',
    };
  }
  return {
    updated: {
      ...booking,
      transport_doc_ref: cleanedDoc,
      escrow_settled: true,
    },
    error: null,
  };
}

export function calculateLegalTicketTotals(
  pnbpStateFeeIdr: number,
  professionalFeeIdr: number
): { pnbpIdr: number; serviceIdr: number; grandTotalIdr: number } {
  return {
    pnbpIdr: pnbpStateFeeIdr,
    serviceIdr: professionalFeeIdr,
    grandTotalIdr: pnbpStateFeeIdr + professionalFeeIdr,
  };
}

export function issueLegalCertificateForTicket(
  ticket: LegalCaseTicket
): { updated: LegalCaseTicket; error: string | null } {
  const allChecked = ticket.checklist.every((item) => item.verified);
  if (!allChecked) {
    return {
      updated: ticket,
      error: 'Verifikasi seluruh dokumen pada checklist kepatuhan sebelum menerbitkan sertifikat.',
    };
  }
  return {
    updated: {
      ...ticket,
      status: 'Sertifikat Terbit',
      certificate_number:
        ticket.certificate_number || `CERT-${ticket.ticket_code}-2026`,
      legal_permit_unlocked: true,
    },
    error: null,
  };
}

export interface InvestorYieldResult {
  grossReturnIdr: number;
  taxRatePercent: number;
  taxAmountIdr: number;
  netReturnIdr: number;
  effectiveNetAnnualYieldPct: number;
}

export function calculateInvestorNetYield(params: {
  principalIdr: number;
  grossAnnualRatePct: number;
  tenorDays: number;
  residency: TaxResidencyMode;
  hasDgtForm: boolean;
}): InvestorYieldResult {
  const grossReturnIdr = Math.round(
    params.principalIdr *
      (params.grossAnnualRatePct / 100) *
      (params.tenorDays / 365)
  );

  const taxRatePercent =
    params.residency === 'domestic_npwp'
      ? 15
      : params.hasDgtForm
      ? 10
      : 20;

  const taxAmountIdr = Math.round(grossReturnIdr * (taxRatePercent / 100));
  const netReturnIdr = Math.max(0, grossReturnIdr - taxAmountIdr);
  const effectiveNetAnnualYieldPct = Number(
    (params.grossAnnualRatePct * (1 - taxRatePercent / 100)).toFixed(2)
  );

  return {
    grossReturnIdr,
    taxRatePercent,
    taxAmountIdr,
    netReturnIdr,
    effectiveNetAnnualYieldPct,
  };
}
