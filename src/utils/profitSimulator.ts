import type {
  CurrencyCode,
  PartnerRole,
  ProductCategory,
  ProfitSimulationResult,
  UserProfile,
  UserRole,
} from '../types/dhid';

export const TRADITIONAL_FACTORY_CAPEX_IDR = 1_500_000_000;

interface CategorySpec {
  label: string;
  unitLabel: string;
  moqMin: number;
  baseUnitCostIdr: number;
  volumeDiscountStepIdr: number;
  legalAndSetupIdr: number;
  recommendedRetailIdr: number;
  leadTimeDays: number;
  codeSuffix: string;
}

export const PRODUCT_CATEGORY_SPECS: Record<ProductCategory, CategorySpec> = {
  skincare_serum: {
    label: 'Skincare Serum',
    unitLabel: 'Botol 20ml',
    moqMin: 50,
    baseUnitCostIdr: 44_000,
    volumeDiscountStepIdr: 8_500,
    legalAndSetupIdr: 1_300_000,
    recommendedRetailIdr: 139_000,
    leadTimeDays: 21,
    codeSuffix: 'SKN',
  },
  collagen_drink: {
    label: 'Minuman Collagen',
    unitLabel: 'Box 15 Sachet',
    moqMin: 50,
    baseUnitCostIdr: 52_000,
    volumeDiscountStepIdr: 10_000,
    legalAndSetupIdr: 1_450_000,
    recommendedRetailIdr: 165_000,
    leadTimeDays: 18,
    codeSuffix: 'CLG',
  },
  smart_iot: {
    label: 'Smart IoT Device',
    unitLabel: 'Unit Modul',
    moqMin: 10,
    baseUnitCostIdr: 185_000,
    volumeDiscountStepIdr: 32_000,
    legalAndSetupIdr: 2_200_000,
    recommendedRetailIdr: 449_000,
    leadTimeDays: 28,
    codeSuffix: 'IOT',
  },
  apparel: {
    label: 'Apparel',
    unitLabel: 'Pcs Premium',
    moqMin: 50,
    baseUnitCostIdr: 68_000,
    volumeDiscountStepIdr: 14_000,
    legalAndSetupIdr: 650_000,
    recommendedRetailIdr: 199_000,
    leadTimeDays: 14,
    codeSuffix: 'APL',
  },
};

export function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 50;
  return Math.min(1000, Math.max(50, Math.round(quantity)));
}

export function calculateProfitSimulation(
  category: ProductCategory,
  rawQuantity: number
): ProfitSimulationResult {
  const spec = PRODUCT_CATEGORY_SPECS[category];
  const quantity = clampQuantity(rawQuantity);

  // Smooth economies of scale from 50 pcs to 1,000 pcs
  const scaleFactor = (quantity - 50) / 950;
  const unitCostIdr = Math.round(
    spec.baseUnitCostIdr - spec.volumeDiscountStepIdr * scaleFactor
  );

  const productionSubtotal = unitCostIdr * quantity;
  const initialCapitalIdr = productionSubtotal + spec.legalAndSetupIdr;
  const projectedRevenueIdr = spec.recommendedRetailIdr * quantity;
  const estimatedNetProfitIdr = Math.max(0, projectedRevenueIdr - initialCapitalIdr);
  const netMarginPercent =
    projectedRevenueIdr > 0
      ? Number(((estimatedNetProfitIdr / projectedRevenueIdr) * 100).toFixed(1))
      : 0;
  const capexSavingsIdr = Math.max(
    0,
    TRADITIONAL_FACTORY_CAPEX_IDR - initialCapitalIdr
  );

  const codeNumber = String(((quantity * 7 + spec.leadTimeDays * 13) % 900) + 100);

  return {
    category,
    categoryLabel: spec.label,
    unitLabel: spec.unitLabel,
    moqMin: spec.moqMin,
    quantity,
    unitCostIdr,
    legalAndSetupIdr: spec.legalAndSetupIdr,
    initialCapitalIdr,
    recommendedRetailIdr: spec.recommendedRetailIdr,
    projectedRevenueIdr,
    estimatedNetProfitIdr,
    netMarginPercent,
    capexSavingsIdr,
    leadTimeDays: spec.leadTimeDays,
    estimateCode: `DHID-2026-${spec.codeSuffix}${codeNumber}`,
  };
}

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCurrencyAmount(amountIdr: number, currency: CurrencyCode): string {
  if (currency === 'USD') {
    const usd = amountIdr / 15_800;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(usd);
  }
  if (currency === 'SGD') {
    const sgd = amountIdr / 11_800;
    return new Intl.NumberFormat('en-SG', {
      style: 'currency',
      currency: 'SGD',
      maximumFractionDigits: 0,
    }).format(sgd);
  }
  return formatIdr(amountIdr);
}

const SINGAPORE_KEYWORDS = ['singapore', 'singapura', 'sg'];
const FOREIGN_COUNTRY_KEYWORDS = [
  'usa',
  'united states',
  'amerika',
  'uk',
  'london',
  'australia',
  'sydney',
  'melbourne',
  'japan',
  'tokyo',
  'jepang',
  'malaysia',
  'kuala lumpur',
  'korea',
  'seoul',
  'germany',
  'berlin',
  'dubai',
  'uae',
  'hong kong',
  'taiwan',
  'china',
  'thailand',
  'bangkok',
  'vietnam',
];

export function detectCurrencyFromLocation(cityCountry: string): CurrencyCode {
  const normalized = cityCountry.trim().toLowerCase();
  if (!normalized) return 'IDR';

  if (SINGAPORE_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return 'SGD';
  }
  if (FOREIGN_COUNTRY_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return 'USD';
  }
  return 'IDR';
}

export interface AuthRoutingDecision {
  destination: 'auth_complete_profile' | 'workspace';
  roleToApply: UserRole;
  shouldPersistRoleUpdate: boolean;
  shouldClearPendingRole: boolean;
}

const VALID_ROLES: PartnerRole[] = [
  'entrepreneur',
  'factory',
  'warehouse',
  'logistics',
  'legal',
  'investor',
];

const INTERNAL_STAFF_ROLES: UserRole[] = [
  'super_admin',
  'ops_dispatch',
  'ops_kyb',
  'ops_finance',
  'ops_support',
  'ops_hrd',
];

export function isValidPartnerRole(value: string | null | undefined): value is PartnerRole {
  return Boolean(value && VALID_ROLES.includes(value as PartnerRole));
}

export function isInternalStaffRole(
  value: string | null | undefined
): value is Extract<
  UserRole,
  | 'super_admin'
  | 'ops_dispatch'
  | 'ops_kyb'
  | 'ops_finance'
  | 'ops_support'
  | 'ops_hrd'
> {
  return Boolean(value && INTERNAL_STAFF_ROLES.includes(value as UserRole));
}

export function resolvePostAuthRoute(
  profile: UserProfile | null,
  pendingRole: string | null
): AuthRoutingDecision {
  const safePendingRole = isValidPartnerRole(pendingRole) ? pendingRole : null;

  if (!profile) {
    return {
      destination: 'auth_complete_profile',
      roleToApply: safePendingRole ?? 'entrepreneur',
      shouldPersistRoleUpdate: false,
      shouldClearPendingRole: false,
    };
  }

  // Strictly route internal corporate staff directly to Executive Command Center; never override via pendingRole
  if (isInternalStaffRole(profile.role)) {
    return {
      destination: 'workspace',
      roleToApply: profile.role,
      shouldPersistRoleUpdate: false,
      shouldClearPendingRole: Boolean(safePendingRole),
    };
  }

  const isWhatsappMissing = !profile.whatsapp || profile.whatsapp.trim() === '-' || profile.whatsapp.trim() === '';
  const isNameMissing = !profile.full_name || profile.full_name.trim() === '';

  if (isWhatsappMissing) {
    if (safePendingRole) {
      return {
        destination: 'auth_complete_profile',
        roleToApply: safePendingRole,
        shouldPersistRoleUpdate: profile.whatsapp === '-',
        shouldClearPendingRole: true,
      };
    }
    return {
      destination: 'auth_complete_profile',
      roleToApply: profile.role,
      shouldPersistRoleUpdate: false,
      shouldClearPendingRole: false,
    };
  }

  if (isNameMissing) {
    return {
      destination: 'auth_complete_profile',
      roleToApply: profile.role,
      shouldPersistRoleUpdate: false,
      shouldClearPendingRole: Boolean(safePendingRole),
    };
  }

  return {
    destination: 'workspace',
    roleToApply: profile.role,
    shouldPersistRoleUpdate: false,
    shouldClearPendingRole: Boolean(safePendingRole),
  };
}

export interface Stage1FormInput {
  role: PartnerRole;
  fullName: string;
  brandName: string;
  hasNoBrand: boolean;
  whatsapp: string;
  cityCountry: string;
}

export interface ValidationErrors {
  fullName?: string;
  brandName?: string;
  whatsapp?: string;
  cityCountry?: string;
  email?: string;
  password?: string;
}

export function validateStage1Input(input: Stage1FormInput): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!input.fullName.trim() || input.fullName.trim().length < 2) {
    errors.fullName = 'Nama lengkap minimal 2 karakter.';
  }

  if (!input.hasNoBrand && (!input.brandName.trim() || input.brandName.trim().length < 2)) {
    errors.brandName = 'Masukkan nama brand/usaha atau centang opsi belum punya brand.';
  }

  const digits = input.whatsapp.replace(/[^\d+]/g, '');
  if (!digits || digits === '-' || digits.replace(/\+/g, '').length < 9) {
    errors.whatsapp = 'Masukkan nomor WhatsApp aktif yang valid (minimal 9 digit).';
  }

  if (!input.cityCountry.trim() || input.cityCountry.trim().length < 2) {
    errors.cityCountry = 'Masukkan kota atau negara domisili Anda.';
  }

  return errors;
}

export function validateAuthCredentials(email: string, password: string): ValidationErrors {
  const errors: ValidationErrors = {};
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!email.trim() || !emailPattern.test(email.trim())) {
    errors.email = 'Format email tidak valid.';
  }

  if (!password || password.length < 6) {
    errors.password = 'Kata sandi minimal 6 karakter.';
  }

  return errors;
}

export function generateDhidCode(userId: string, role: PartnerRole): string {
  const rolePrefixMap: Record<PartnerRole, string> = {
    entrepreneur: 'ENT',
    factory: 'FAC',
    warehouse: 'WHS',
    logistics: 'LOG',
    legal: 'LGL',
    investor: 'INV',
  };
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) % 1000;
  }
  const num = String((hash % 900) + 100);
  return `DHID-2026-${rolePrefixMap[role]}${num}`;
}
