import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDirectorInterventionUpdate,
  applyPartnerKybDecision,
  buildAutomatedJournalsFromOrders,
  buildEcosystemPulse,
  calculateRateCardPricing,
  clampEnterpriseMarginPct,
  clampStarterMarginPct,
  DEFAULT_ACCOUNTING_POLICY,
  evaluateCeilingApproval,
  exportPpmseLedgerCsv,
  filterInternalTickets,
  filterOrdersForDirector,
  filterPartnersForDirector,
  formatKybDataEntries,
  getPermissionsForInternalRole,
  getSlaStatusInfo,
  INITIAL_AGING_ALERTS,
  INITIAL_AUTOMATED_JOURNALS,
  INITIAL_CORPORATE_OPEX_LOGS,
  INITIAL_HRD_EMPLOYEES,
  INITIAL_INTERNAL_RATE_CARDS,
  INITIAL_INTERNAL_TICKETS,
  INITIAL_INVESTOR_COMMITMENTS,
  INITIAL_ORDER_INTERVENTIONS,
  INITIAL_PARTNER_QUEUE,
  INITIAL_PPMSE_LEDGER,
  INITIAL_SECURITY_FLAGS,
  mergeOrdersIntoPpmseLedger,
  recomputeJournalWithSettings,
  resolveCeoRouteAccess,
  summarizeCorporateOpex,
  summarizeHrdPayroll,
  summarizePpmseLedger,
  validateInternalStaffEmail,
} from './directorLogic';
import {
  isInternalStaffRole,
  isValidPartnerRole,
  resolvePostAuthRoute,
} from './profitSimulator';

test('resolveCeoRouteAccess allows all 6 internal corporate roles (including ops_hrd) and rejects partners', () => {
  for (const internalRole of [
    'super_admin',
    'ops_dispatch',
    'ops_kyb',
    'ops_finance',
    'ops_support',
    'ops_hrd',
  ] as const) {
    assert.deepEqual(resolveCeoRouteAccess('/ceo-command', internalRole), {
      allowDirectorCenter: true,
      shouldRedirectToRoot: false,
    });
  }
  assert.deepEqual(resolveCeoRouteAccess('/ceo-command', 'entrepreneur'), {
    allowDirectorCenter: false,
    shouldRedirectToRoot: true,
  });
  assert.deepEqual(resolveCeoRouteAccess('/ceo-command', null), {
    allowDirectorCenter: false,
    shouldRedirectToRoot: true,
  });
  assert.deepEqual(resolveCeoRouteAccess('/', 'entrepreneur'), {
    allowDirectorCenter: false,
    shouldRedirectToRoot: false,
  });
});

test('isValidPartnerRole rejects internal staff roles so localStorage pending role cannot escalate privileges', () => {
  for (const internalRole of [
    'super_admin',
    'ops_dispatch',
    'ops_kyb',
    'ops_finance',
    'ops_support',
    'ops_hrd',
  ] as const) {
    assert.equal(isValidPartnerRole(internalRole), false);
    assert.equal(isInternalStaffRole(internalRole), true);

    const decision = resolvePostAuthRoute(
      {
        id: `u-${internalRole}`,
        role: internalRole,
        full_name: 'Internal Staff',
        brand_name: 'PT Domestiq Hub Indonesia',
        whatsapp: '-',
        city_country: 'Jakarta, Indonesia',
        currency: 'IDR',
        kyb_status: 'verified',
      },
      'entrepreneur'
    );
    assert.equal(decision.destination, 'workspace');
    assert.equal(decision.roleToApply, internalRole);
    assert.equal(decision.shouldPersistRoleUpdate, false);
    assert.equal(decision.shouldClearPendingRole, true);
  }
});

test('getPermissionsForInternalRole enforces strict zero-leakage RBAC and Admin vs Staff delete rights across all 6 roles', () => {
  const ceo = getPermissionsForInternalRole('super_admin');
  assert.equal(ceo.defaultModule, 'overview');
  assert.equal(ceo.allowedModules.length, 9);
  assert.equal(ceo.canEditRateCards, true);
  assert.equal(ceo.canEmergencyOverrideEscrow, true);
  assert.equal(ceo.canManageStaff, true);
  assert.equal(ceo.canDeleteAdminRecords, true);
  assert.equal(ceo.canDeleteOperationalItems, true);
  assert.equal(ceo.canManageHrd, true);

  const dispatch = getPermissionsForInternalRole('ops_dispatch');
  assert.deepEqual(dispatch.allowedModules, ['spk_intervention']);
  assert.equal(dispatch.canEditRateCards, false);
  assert.equal(dispatch.canViewClientFinancials, false);
  assert.equal(dispatch.canEmergencyOverrideEscrow, false);
  assert.equal(dispatch.canManageStorageAging, true);
  assert.equal(dispatch.canDeleteAdminRecords, false);
  assert.equal(dispatch.canDeleteOperationalItems, true);

  const kyb = getPermissionsForInternalRole('ops_kyb');
  assert.deepEqual(kyb.allowedModules, ['kyb_curation', 'security_audit']);
  assert.equal(kyb.canViewKurAndAml, true);
  assert.equal(kyb.canViewScfAndTooling, false);
  assert.equal(kyb.canEditRateCards, false);
  assert.equal(kyb.canDeleteAdminRecords, false);
  assert.equal(kyb.canDeleteOperationalItems, false);

  const finance = getPermissionsForInternalRole('ops_finance');
  assert.deepEqual(finance.allowedModules, ['ppmse_ledger', 'corporate_ops']);
  assert.equal(finance.canViewOpex, true);
  assert.equal(finance.canViewCompliance, true);
  assert.equal(finance.canViewSupportTickets, false);
  assert.equal(finance.canEditRateCards, false);
  assert.equal(finance.canManageAccountingPolicy, true);
  assert.equal(finance.canApproveNearCeiling, true);
  assert.equal(finance.canDeleteAdminRecords, false);
  assert.equal(finance.canDeleteOperationalItems, true);

  const support = getPermissionsForInternalRole('ops_support');
  assert.deepEqual(support.allowedModules, ['corporate_ops']);
  assert.equal(support.canViewSupportTickets, true);
  assert.equal(support.maskFactoryIdentities, true);
  assert.equal(support.canViewOpex, false);
  assert.equal(support.canViewClientFinancials, false);
  assert.equal(support.canDeleteAdminRecords, false);
  assert.equal(support.canDeleteOperationalItems, true);

  const hrd = getPermissionsForInternalRole('ops_hrd');
  assert.deepEqual(hrd.allowedModules, ['hrd_ops']);
  assert.equal(hrd.canManageHrd, true);
  assert.equal(hrd.canDeleteAdminRecords, false);
  assert.equal(hrd.canDeleteOperationalItems, true);
  assert.equal(hrd.canViewClientFinancials, false);
});

test('Module 6 & 7 helpers validate @domestiqhub.com/.id + custom domains, summarize OpEx, and compute SLA alerts', () => {
  // Default domains allow both @domestiqhub.com and @domestiqhub.id, reject gmail
  assert.equal(validateInternalStaffEmail('staff@gmail.com').valid, false);
  assert.equal(validateInternalStaffEmail('finance@domestiqhub.com').valid, true);
  assert.equal(
    validateInternalStaffEmail('  Reno.Ops@DomestiqHub.id ').normalizedEmail,
    'reno.ops@domestiqhub.id'
  );
  assert.equal(validateInternalStaffEmail('reno.ops@domestiqhub.id').valid, true);

  // Editable custom domains & wildcard '*'
  assert.equal(
    validateInternalStaffEmail('hr@mitrakorporat.co.id', ['mitrakorporat.co.id']).valid,
    true
  );
  assert.equal(validateInternalStaffEmail('anyone@custom.org', ['*']).valid, true);

  const opex = summarizeCorporateOpex(INITIAL_CORPORATE_OPEX_LOGS);
  assert.equal(opex.itemCount, INITIAL_CORPORATE_OPEX_LOGS.length);
  assert.ok(opex.totalOpexIdr > opex.paidPettyCashIdr);

  const warningSla = getSlaStatusInfo(INITIAL_INTERNAL_TICKETS[0]);
  assert.equal(warningSla.remainingHours, 3);
  assert.equal(warningSla.isWarning, true);
  assert.equal(warningSla.isBreached, false);

  const resolvedSla = getSlaStatusInfo(INITIAL_INTERNAL_TICKETS[2]);
  assert.equal(resolvedSla.label, 'SLA Terpenuhi');

  const maskedFacMatches = filterInternalTickets(
    INITIAL_INTERNAL_TICKETS,
    'all',
    'DHID-FAC-882'
  );
  assert.equal(maskedFacMatches.length, 1);
});

test('Automated accounting ledger, ceiling approval guard, and HRD payroll engine calculate deterministically', () => {
  // Default ceiling 250jt with 85% warning = 212.5jt threshold
  const lowCheck = evaluateCeilingApproval(100_000_000, DEFAULT_ACCOUNTING_POLICY);
  assert.equal(lowCheck.requiresApproval, false);
  assert.equal(lowCheck.status, 'Otomatis Disetujui');

  const nearCheck = evaluateCeilingApproval(220_000_000, DEFAULT_ACCOUNTING_POLICY);
  assert.equal(nearCheck.requiresApproval, true);
  assert.equal(nearCheck.status, 'Perlu Approval');

  const overCheck = evaluateCeilingApproval(310_000_000, DEFAULT_ACCOUNTING_POLICY);
  assert.equal(overCheck.requiresApproval, true);
  assert.equal(overCheck.status, 'Perlu Approval');

  // Recomputing revenue settings updates commission and approval status
  const customPolicy = {
    ...DEFAULT_ACCOUNTING_POLICY,
    default_platform_take_rate_pct: 15,
    auto_approve_ceiling_idr: 500_000_000,
  };
  const updatedJournal = recomputeJournalWithSettings(
    INITIAL_AUTOMATED_JOURNALS[0],
    customPolicy
  );
  assert.equal(updatedJournal.approval_status, 'Perlu Approval');
  assert.equal(updatedJournal.gross_amount_idr, INITIAL_AUTOMATED_JOURNALS[0].gross_amount_idr);

  // Syncing new operational client order auto-creates double-entry journal
  const synced = buildAutomatedJournalsFromOrders(
    [
      ...INITIAL_ORDER_INTERVENTIONS,
      {
        order_code: 'DHID-ORD-2026-995',
        brand_name: 'Nusa Botanica',
        trade_mode: 'export',
        total_amount_idr: 230_000_000,
        legal_permit_unlocked: true,
        escrow_frozen: false,
        dispute_note: null,
        spk_code: 'DHID-SPK-995',
        masked_title: 'Export Botanical Oil',
        assigned_factory: 'PT Bio Kosmetika Nusantara',
        assigned_logistics: 'PT Garuda Logistik Ekspor',
        stage: 'hub_shipped_30',
      },
    ],
    DEFAULT_ACCOUNTING_POLICY,
    INITIAL_AUTOMATED_JOURNALS
  );
  const autoOrderJournal = synced.find((j) => j.reference_code === 'DHID-ORD-2026-995');
  assert.ok(autoOrderJournal);
  assert.equal(autoOrderJournal?.approval_status, 'Perlu Approval');

  // HRD payroll counts active headcount correctly
  const payroll = summarizeHrdPayroll(INITIAL_HRD_EMPLOYEES);
  assert.equal(payroll.activeHeadcount, 5);
  assert.ok(payroll.totalMonthlyPayrollIdr > 0);
});

test('summarizePpmseLedger separates GMV, Escrow pass-through, Net Platform Revenue, and PPMSE tax', () => {
  const summary = summarizePpmseLedger(INITIAL_PPMSE_LEDGER, 'dec_2026');
  assert.equal(
    summary.totalGmvIdr,
    summary.totalEscrowPassThroughIdr + summary.totalNetPlatformRevenueIdr
  );
  assert.ok(summary.totalPpmseTaxEstimateIdr > 0);
  assert.equal(
    summary.netAfterTaxProfitIdr,
    summary.totalNetPlatformRevenueIdr - summary.totalPpmseTaxEstimateIdr
  );
});

test('Rate card engine clamps Starter (20%-35%) and Enterprise (8%-10%) margins accurately', () => {
  assert.equal(clampStarterMarginPct(12), 20);
  assert.equal(clampStarterMarginPct(45), 35);
  assert.equal(clampEnterpriseMarginPct(5), 8);
  assert.equal(clampEnterpriseMarginPct(14), 10);

  const kosmetik = INITIAL_INTERNAL_RATE_CARDS[0];
  const pricing = calculateRateCardPricing({
    ...kosmetik,
    base_hpp_idr: 100_000,
    starter_margin_pct: 30,
    enterprise_margin_pct: 9,
  });
  assert.equal(pricing.starterSellingPriceIdr, 130_000);
  assert.equal(pricing.enterpriseSellingPriceIdr, 109_000);
});

test('Director KYB curation and SPK intervention helpers update states deterministically', () => {
  const updatedPartners = applyPartnerKybDecision(
    INITIAL_PARTNER_QUEUE,
    'kyb-cand-01',
    'verified',
    'NIB & CPKB lolos audit fisik'
  );
  const verifiedPartner = updatedPartners.find((p) => p.id === 'kyb-cand-01');
  assert.equal(verifiedPartner?.kyb_status, 'verified');
  assert.equal(verifiedPartner?.kyb_data?.directorNote, 'NIB & CPKB lolos audit fisik');

  const updatedOrders = applyDirectorInterventionUpdate(
    INITIAL_ORDER_INTERVENTIONS,
    'DHID-ORD-2026-882',
    {
      escrow_frozen: true,
      legal_permit_unlocked: true,
      assigned_factory: 'PT Bio Kosmetika Nusantara',
      assigned_hub: 'Hub Maritim Tanjung Perak',
      stage: 'qc_failed',
    }
  );
  const target = updatedOrders.find((o) => o.order_code === 'DHID-ORD-2026-882');
  assert.equal(target?.escrow_frozen, true);
  assert.equal(target?.legal_permit_unlocked, true);
  assert.equal(target?.assigned_factory, 'PT Bio Kosmetika Nusantara');
  assert.equal(target?.assigned_hub, 'Hub Maritim Tanjung Perak');
  assert.equal(target?.stage, 'qc_failed');
});

test('Executive pulse, partner/order filtering, KYB dossier formatting, and CSV export work cleanly', () => {
  const pulse = buildEcosystemPulse(
    INITIAL_PARTNER_QUEUE,
    INITIAL_ORDER_INTERVENTIONS,
    INITIAL_SECURITY_FLAGS,
    INITIAL_AGING_ALERTS,
    INITIAL_INVESTOR_COMMITMENTS
  );
  assert.equal(pulse.totalPartners, 6);
  assert.equal(pulse.pendingKybCount, 5);
  assert.equal(pulse.frozenEscrowCount, 1);
  assert.equal(pulse.lockedLegalCount, 1);
  assert.equal(pulse.overdueAgingCount, 2);
  assert.equal(pulse.activeSecurityFlagsCount, 2);

  const merged = mergeOrdersIntoPpmseLedger(INITIAL_PPMSE_LEDGER, [
    ...INITIAL_ORDER_INTERVENTIONS,
    {
      order_code: 'DHID-ORD-2026-999',
      brand_name: 'Karya Mandiri Tech',
      trade_mode: 'domestic',
      total_amount_idr: 100_000_000,
      legal_permit_unlocked: true,
      escrow_frozen: false,
      dispute_note: null,
      spk_code: 'DHID-SPK-999',
      masked_title: 'PCB Controller Batch',
      assigned_factory: 'PT Presisi Mekatronik ID',
      assigned_logistics: 'PT Lintas Nusantara Kargo',
      stage: 'dp_50_drawn',
    },
  ]);
  assert.equal(merged.length, INITIAL_PPMSE_LEDGER.length + 1);
  assert.equal(merged[0].order_code, 'DHID-ORD-2026-999');

  const filteredPartners = filterPartnersForDirector(
    INITIAL_PARTNER_QUEUE,
    'factory',
    'submitted',
    'bio'
  );
  assert.equal(filteredPartners.length, 1);

  const filteredOrders = filterOrdersForDirector(
    INITIAL_ORDER_INTERVENTIONS,
    'frozen',
    'Nusa'
  );
  assert.equal(filteredOrders.length, 1);

  const dossier = formatKybDataEntries(INITIAL_PARTNER_QUEUE[0].kyb_data);
  assert.ok(dossier.some((d) => d.label === 'NIB Pabrik'));

  const csv = exportPpmseLedgerCsv(INITIAL_PPMSE_LEDGER, 'IDR');
  assert.ok(csv.includes('DHID-ORD-2026-882'));
  assert.ok(csv.includes('GMV (IDR)'));
});

