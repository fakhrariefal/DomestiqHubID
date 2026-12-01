import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceFactorySpkStage,
  applyWarehouseQcDecision,
  calculateConfiguratorTotals,
  calculateFactoryGiroBalance,
  calculateInvestorNetYield,
  calculateLegalTicketTotals,
  canToggleDropship,
  completeFirstMilePickup,
  CONFIGURATOR_CATEGORIES,
  generateEscrowVaNumber,
  generateWhiteLabelAwbBatch,
  getAgingTierInfo,
  issueLegalCertificateForTicket,
  settleExportBookingWithDocument,
} from './workspaceLogic';
import type {
  DropshipWaybillBatchItem,
  ExportFreightBooking,
  FirstMilePickupOrder,
  LegalCaseTicket,
  OrderLineItem,
  SubSpk,
  WarehouseRackSlot,
} from '../types/dhid';

test('CONFIGURATOR_CATEGORIES exposes all 9 requested manufacturing categories', () => {
  assert.equal(CONFIGURATOR_CATEGORIES.length, 9);
});

test('calculateConfiguratorTotals computes domestic and CIF export totals with legal add-ons', () => {
  const items: OrderLineItem[] = [
    {
      id: 'item-1',
      category: 'kosmetik',
      categoryLabel: 'Kosmetik',
      productName: 'Serum Pagi',
      quantity: 100,
      unitPriceIdr: 42_000,
      subtotalIdr: 4_200_000,
    },
  ];
  const exportCif = calculateConfiguratorTotals({
    items,
    tradeMode: 'export',
    incoterm: 'CIF',
    selectedAddons: ['peb_coo'],
  });
  assert.equal(exportCif.incotermFreightIdr, 336_000);
  const va = generateEscrowVaNumber('DHID-ORD-2026-501');
  assert.ok(va.startsWith('880812'));
});

test('advanceFactorySpkStage enforces sequential 50% DP then 30% shipment payout', () => {
  const spk: SubSpk = {
    spk_code: 'DHID-SPK-882',
    master_order_code: 'DHID-ORD-2026-882',
    category: 'kosmetik',
    category_label: 'Kosmetik',
    masked_title: 'Formulasi Serum Kosmetik (Batch #882)',
    spec_summary: 'Botol kaca 20ml pump',
    quantity: 200,
    unit_price_idr: 42_000,
    total_spk_idr: 10_000_000,
    stage: 'pending_nda',
    created_at: '2026-12-01T00:00:00Z',
  };

  const step1 = advanceFactorySpkStage(spk, 'approve_nda_dp50');
  assert.equal(step1.stage, 'dp_50_drawn');
  const step2 = advanceFactorySpkStage(step1, 'upload_photo_ship_30');
  assert.equal(step2.stage, 'hub_shipped_30');
  assert.equal(calculateFactoryGiroBalance(5_000_000, [step2]), 13_000_000);
});

test('getAgingTierInfo and canToggleDropship enforce aging tiers and legal lock', () => {
  assert.equal(getAgingTierInfo(30).tier, 'free');
  assert.equal(getAgingTierInfo(31).tier, 'standard');
  assert.equal(getAgingTierInfo(61).rateMultiplier, 2);

  const slot: WarehouseRackSlot = {
    rack_code: 'R-A01',
    spk_code: 'DHID-SPK-882',
    batch_label: 'Serum',
    zone: 'Cold',
    pallets: 2,
    seal_code: 'SEAL-882-ID',
    seal_verified: true,
    qc_status: 'awaiting_qc',
    aging_days: 10,
    legal_permit_unlocked: true,
    dropship_enabled: false,
    occupied: true,
  };
  assert.equal(canToggleDropship(slot), false);
  const passed = applyWarehouseQcDecision(slot, 'pass');
  assert.equal(canToggleDropship(passed), true);
});

test('Logistics helpers verify seal e-POD, generate white-label AWB, and settle export B/L', () => {
  const pickup: FirstMilePickupOrder = {
    log_code: 'DHID-LOG-882',
    spk_code: 'DHID-SPK-882',
    corridor: 'Bandung → Hub Jakarta Selatan',
    destination_hub: 'Hub Jakarta Selatan',
    volume_cbm: 1.8,
    weight_kg: 320,
    dangerous_goods_flag: 'Li-Ion / Flammable',
    expected_seal: 'SEAL-882-ID',
    status: 'Menunggu Pickup',
  };

  const badSeal = completeFirstMilePickup(pickup, 'WRONG');
  assert.ok(badSeal.error);

  const okSeal = completeFirstMilePickup(pickup, 'SEAL-882-ID', 'epod-882.jpg');
  assert.equal(okSeal.error, null);
  assert.equal(okSeal.updated.status, 'e-POD Terverifikasi di Hub');

  const waybills: DropshipWaybillBatchItem[] = [
    {
      id: 'w1',
      order_code: 'DHID-ORD-2026-882',
      brand_sender: 'Lumina Botanika ID',
      origin_hub: 'Hub Jakarta Selatan',
      recipient_city: 'Surabaya',
      courier: 'JNE Cargo',
      awb_number: null,
      selected: true,
    },
  ];
  const generated = generateWhiteLabelAwbBatch(waybills);
  assert.ok(generated[0].awb_number?.startsWith('JNE-WL-'));

  const exportBooking: ExportFreightBooking = {
    booking_code: 'EXP-901',
    order_code: 'DHID-ORD-2026-415',
    corridor: 'Tanjung Priok (IDJKT) → Singapore (SGSIN)',
    mode: 'Sea FCL 20ft',
    incoterm: 'CIF',
    peb_ready: true,
    coo_ready: true,
    packing_list_ready: false,
    transport_doc_ref: null,
    escrow_settled: false,
  };
  const blocked = settleExportBookingWithDocument(exportBooking, 'BL-9910');
  assert.ok(blocked.error);

  const settled = settleExportBookingWithDocument(
    { ...exportBooking, packing_list_ready: true },
    'BL-9910'
  );
  assert.equal(settled.error, null);
  assert.equal(settled.updated.escrow_settled, true);
});

test('Legal ticket separates PNBP vs professional fee and unlocks distribution permit on issue', () => {
  const totals = calculateLegalTicketTotals(1_800_000, 1_500_000);
  assert.equal(totals.grandTotalIdr, 3_300_000);

  const ticket: LegalCaseTicket = {
    ticket_code: 'DHID-LEG-301',
    master_order_code: 'DHID-ORD-2026-882',
    brand_name: 'Lumina Botanika ID',
    category: 'BPOM',
    filing_title: 'Notifikasi Izin Edar Kosmetik',
    pnbp_state_fee_idr: 500_000,
    professional_fee_idr: 1_900_000,
    checklist: [
      { id: 'c1', label: 'Hasil Uji Lab', verified: false },
      { id: 'c2', label: 'Dokumen CPKB', verified: true },
    ],
    status: 'Pengajuan Regulator',
    certificate_number: null,
    legal_permit_unlocked: false,
  };

  const failIssue = issueLegalCertificateForTicket(ticket);
  assert.ok(failIssue.error);

  const okIssue = issueLegalCertificateForTicket({
    ...ticket,
    checklist: ticket.checklist.map((c) => ({ ...c, verified: true })),
  });
  assert.equal(okIssue.error, null);
  assert.equal(okIssue.updated.legal_permit_unlocked, true);
});

test('calculateInvestorNetYield applies 15% domestic, 20% foreign PPh 26, and 10% DGT treaty', () => {
  const domestic = calculateInvestorNetYield({
    principalIdr: 100_000_000,
    grossAnnualRatePct: 14,
    tenorDays: 365,
    residency: 'domestic_npwp',
    hasDgtForm: false,
  });
  assert.equal(domestic.taxRatePercent, 15);
  assert.equal(domestic.grossReturnIdr, 14_000_000);
  assert.equal(domestic.taxAmountIdr, 2_100_000);
  assert.equal(domestic.netReturnIdr, 11_900_000);

  const foreignNoDgt = calculateInvestorNetYield({
    principalIdr: 100_000_000,
    grossAnnualRatePct: 14,
    tenorDays: 365,
    residency: 'foreign_non_resident',
    hasDgtForm: false,
  });
  assert.equal(foreignNoDgt.taxRatePercent, 20);
  assert.equal(foreignNoDgt.netReturnIdr, 11_200_000);

  const foreignWithDgt = calculateInvestorNetYield({
    principalIdr: 100_000_000,
    grossAnnualRatePct: 14,
    tenorDays: 365,
    residency: 'foreign_non_resident',
    hasDgtForm: true,
  });
  assert.equal(foreignWithDgt.taxRatePercent, 10);
  assert.equal(foreignWithDgt.netReturnIdr, 12_600_000);
});
