import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDirectorInterventionUpdate,
  applyPartnerKybDecision,
  calculateRateCardPricing,
  clampEnterpriseMarginPct,
  clampStarterMarginPct,
  INITIAL_INTERNAL_RATE_CARDS,
  INITIAL_ORDER_INTERVENTIONS,
  INITIAL_PARTNER_QUEUE,
  INITIAL_PPMSE_LEDGER,
  resolveCeoRouteAccess,
  summarizePpmseLedger,
} from './directorLogic';
import { isValidPartnerRole, resolvePostAuthRoute } from './profitSimulator';

test('resolveCeoRouteAccess strictly gates /ceo-command to super_admin only', () => {
  assert.deepEqual(resolveCeoRouteAccess('/ceo-command', 'super_admin'), {
    allowDirectorCenter: true,
    shouldRedirectToRoot: false,
  });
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

test('isValidPartnerRole rejects super_admin so localStorage pending role cannot escalate privileges', () => {
  assert.equal(isValidPartnerRole('super_admin'), false);
  const decision = resolvePostAuthRoute(
    {
      id: 'u-ceo',
      role: 'super_admin',
      full_name: 'Fakhri Arief',
      brand_name: 'PT Domestiq Hub Indonesia',
      whatsapp: '+62811100001',
      city_country: 'Jakarta, Indonesia',
      currency: 'IDR',
      kyb_status: 'verified',
    },
    'entrepreneur'
  );
  assert.equal(decision.destination, 'workspace');
  assert.equal(decision.roleToApply, 'super_admin');
  assert.equal(decision.shouldPersistRoleUpdate, false);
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
    'verified'
  );
  assert.equal(
    updatedPartners.find((p) => p.id === 'kyb-cand-01')?.kyb_status,
    'verified'
  );

  const updatedOrders = applyDirectorInterventionUpdate(
    INITIAL_ORDER_INTERVENTIONS,
    'DHID-ORD-2026-882',
    {
      escrow_frozen: true,
      legal_permit_unlocked: true,
      assigned_factory: 'PT Bio Kosmetika Nusantara',
    }
  );
  const target = updatedOrders.find((o) => o.order_code === 'DHID-ORD-2026-882');
  assert.equal(target?.escrow_frozen, true);
  assert.equal(target?.legal_permit_unlocked, true);
  assert.equal(target?.assigned_factory, 'PT Bio Kosmetika Nusantara');
});
