import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateProfitSimulation,
  clampQuantity,
  detectCurrencyFromLocation,
  resolvePostAuthRoute,
  TRADITIONAL_FACTORY_CAPEX_IDR,
  validateAuthCredentials,
  validateStage1Input,
} from './profitSimulator';
import type { UserProfile } from '../types/dhid';

test('clampQuantity enforces 50 to 1000 bounds', () => {
  assert.equal(clampQuantity(10), 50);
  assert.equal(clampQuantity(2500), 1000);
  assert.equal(clampQuantity(250), 250);
  assert.equal(clampQuantity(Number.NaN), 50);
});

test('calculateProfitSimulation computes consistent unit economics for all 4 categories', () => {
  const skincare50 = calculateProfitSimulation('skincare_serum', 50);
  assert.equal(skincare50.quantity, 50);
  assert.equal(skincare50.initialCapitalIdr, 3_500_000);
  assert.ok(skincare50.estimatedNetProfitIdr > 0);
  assert.ok(skincare50.estimateCode.startsWith('DHID-2026-SKN'));
  assert.equal(
    skincare50.capexSavingsIdr,
    TRADITIONAL_FACTORY_CAPEX_IDR - skincare50.initialCapitalIdr
  );

  const skincare1000 = calculateProfitSimulation('skincare_serum', 1000);
  assert.ok(skincare1000.unitCostIdr < skincare50.unitCostIdr);
  assert.ok(skincare1000.netMarginPercent > skincare50.netMarginPercent);

  const collagen = calculateProfitSimulation('collagen_drink', 200);
  assert.equal(collagen.categoryLabel, 'Minuman Collagen');

  const iot = calculateProfitSimulation('smart_iot', 100);
  assert.equal(iot.categoryLabel, 'Smart IoT Device');

  const apparel = calculateProfitSimulation('apparel', 300);
  assert.equal(apparel.categoryLabel, 'Apparel');
});

test('detectCurrencyFromLocation maps Indonesia to IDR, Singapore to SGD, and global hubs to USD', () => {
  assert.equal(detectCurrencyFromLocation('Jakarta Selatan, Indonesia'), 'IDR');
  assert.equal(detectCurrencyFromLocation('Bandung'), 'IDR');
  assert.equal(detectCurrencyFromLocation('Singapore'), 'SGD');
  assert.equal(detectCurrencyFromLocation('Singapura'), 'SGD');
  assert.equal(detectCurrencyFromLocation('Tokyo, Japan'), 'USD');
  assert.equal(detectCurrencyFromLocation('London, UK'), 'USD');
});

test('resolvePostAuthRoute handles anti-bounce OAuth pending role and completed profiles', () => {
  const incompleteGoogleProfile: UserProfile = {
    id: 'usr-1',
    role: 'entrepreneur',
    full_name: 'Sari Dewi',
    brand_name: '-',
    whatsapp: '-',
    city_country: 'Jakarta',
    currency: 'IDR',
  };

  // Pending role from localStorage + whatsapp === '-' must update role and route to complete profile
  const oauthDecision = resolvePostAuthRoute(incompleteGoogleProfile, 'factory');
  assert.equal(oauthDecision.destination, 'auth_complete_profile');
  assert.equal(oauthDecision.roleToApply, 'factory');
  assert.equal(oauthDecision.shouldPersistRoleUpdate, true);
  assert.equal(oauthDecision.shouldClearPendingRole, true);

  // Completed profile routes directly to workspace (never bounces to landing)
  const completedProfile: UserProfile = {
    ...incompleteGoogleProfile,
    role: 'logistics',
    brand_name: 'Nusantara Freight',
    whatsapp: '081234567890',
  };
  const workspaceDecision = resolvePostAuthRoute(completedProfile, null);
  assert.equal(workspaceDecision.destination, 'workspace');
  assert.equal(workspaceDecision.roleToApply, 'logistics');
  assert.equal(workspaceDecision.shouldPersistRoleUpdate, false);
});

test('validateStage1Input validates 5 universal onboarding fields properly', () => {
  const invalid = validateStage1Input({
    role: 'entrepreneur',
    fullName: '',
    brandName: '',
    hasNoBrand: false,
    whatsapp: '-',
    cityCountry: '',
  });
  assert.ok(invalid.fullName);
  assert.ok(invalid.brandName);
  assert.ok(invalid.whatsapp);
  assert.ok(invalid.cityCountry);

  const validNoBrand = validateStage1Input({
    role: 'entrepreneur',
    fullName: 'Budi Santoso',
    brandName: '',
    hasNoBrand: true,
    whatsapp: '+6281299887766',
    cityCountry: 'Surabaya, Indonesia',
  });
  assert.deepEqual(validNoBrand, {});
});

test('validateAuthCredentials checks email format and password length', () => {
  const bad = validateAuthCredentials('bukan-email', '123');
  assert.ok(bad.email);
  assert.ok(bad.password);

  const ok = validateAuthCredentials('founder@brand.id', 'rahasia123');
  assert.deepEqual(ok, {});
});
