export type PartnerRole =
  | 'entrepreneur'
  | 'factory'
  | 'warehouse'
  | 'logistics'
  | 'legal'
  | 'investor';

export type InternalStaffRole =
  | 'super_admin'
  | 'ops_dispatch'
  | 'ops_kyb'
  | 'ops_finance'
  | 'ops_support'
  | 'ops_hrd';

export type UserRole = PartnerRole | InternalStaffRole;

export type CurrencyCode = 'IDR' | 'USD' | 'SGD';

export type ProductCategory =
  | 'skincare_serum'
  | 'collagen_drink'
  | 'smart_iot'
  | 'apparel';

export type KybStatus = 'pending' | 'submitted' | 'verified' | 'rejected';

export interface UserProfile {
  id: string;
  email?: string;
  role: UserRole;
  full_name: string;
  brand_name: string;
  has_no_brand?: boolean;
  whatsapp: string;
  city_country: string;
  currency: CurrencyCode;
  kyb_status?: KybStatus;
  kyb_data?: Record<string, string | boolean | number>;
  stage2_completed?: boolean;
  onboarding_code?: string;
  department_title?: string;
  is_staff_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface LockedSimulation {
  code: string;
  category: ProductCategory;
  categoryLabel: string;
  quantity: number;
  initialCapitalIdr: number;
  estimatedNetProfitIdr: number;
  recommendedRetailIdr: number;
  lockedAtIso: string;
}

export interface ProfitSimulationResult {
  category: ProductCategory;
  categoryLabel: string;
  unitLabel: string;
  moqMin: number;
  quantity: number;
  unitCostIdr: number;
  legalAndSetupIdr: number;
  initialCapitalIdr: number;
  recommendedRetailIdr: number;
  projectedRevenueIdr: number;
  estimatedNetProfitIdr: number;
  netMarginPercent: number;
  capexSavingsIdr: number;
  leadTimeDays: number;
  estimateCode: string;
}

export interface EcosystemPartnerInfo {
  role: PartnerRole;
  title: string;
  shortTitle: string;
  codePrefix: string;
  summary: string;
  keyBenefit: string;
  verificationFocus: string;
  ctaLabel: string;
}

export type AuthMode = 'login' | 'signup' | 'complete_profile';

export type AppRoute = 'landing' | 'auth' | 'workspace';

export type ConfiguratorCategory =
  | 'kosmetik'
  | 'fmcg_pkrt'
  | 'fnb'
  | 'apparel'
  | 'cnc_3d'
  | 'elektronik_iot'
  | 'material_bangunan'
  | 'software_app'
  | 'master_packaging';

export type TradeMode = 'domestic' | 'export';

export type IncotermType = 'FOB' | 'CIF';

export type LegalAddonKey = 'haki_djki' | 'bpom' | 'halal' | 'peb_coo';

export interface ConfiguratorCategorySpec {
  id: ConfiguratorCategory;
  label: string;
  unitLabel: string;
  moqMin: number;
  unitPriceIdr: number;
  leadTimeDays: number;
  highlight: string;
}

export interface LegalAddonSpec {
  id: LegalAddonKey;
  label: string;
  description: string;
  feeIdr: number;
  exportOnly?: boolean;
}

export interface OrderLineItem {
  id: string;
  category: ConfiguratorCategory;
  categoryLabel: string;
  productName: string;
  quantity: number;
  unitPriceIdr: number;
  subtotalIdr: number;
}

export type FactorySpkStage =
  | 'pending_nda'
  | 'dp_50_drawn'
  | 'hub_shipped_30'
  | 'qc_passed_20'
  | 'qc_failed';

export interface SubSpk {
  spk_code: string;
  master_order_code: string;
  category: ConfiguratorCategory;
  category_label: string;
  masked_title: string;
  spec_summary: string;
  quantity: number;
  unit_price_idr: number;
  total_spk_idr: number;
  stage: FactorySpkStage;
  production_photo_ref?: string;
  seal_code?: string;
  qc_notes?: string;
  created_at: string;
}

export interface MasterOrder {
  order_code: string;
  user_id: string;
  brand_name: string;
  trade_mode: TradeMode;
  currency: CurrencyCode;
  incoterm: IncotermType | null;
  legal_addons: LegalAddonKey[];
  legal_permit_unlocked: boolean;
  items_subtotal_idr: number;
  legal_fee_idr: number;
  incoterm_freight_idr: number;
  total_amount_idr: number;
  escrow_va_number: string;
  escrow_bank_name: string;
  status: string;
  items: OrderLineItem[];
  created_at: string;
}

export type RackAgingTier = 'free' | 'standard' | 'surcharge_2x';

export interface WarehouseRackSlot {
  rack_code: string;
  spk_code: string;
  batch_label: string;
  zone: 'Ambient' | 'Cold' | 'Secure';
  pallets: number;
  seal_code: string;
  seal_verified: boolean;
  qc_status: 'awaiting_qc' | 'passed' | 'rejected';
  qc_rejection_reason?: string;
  aging_days: number;
  legal_permit_unlocked: boolean;
  dropship_enabled: boolean;
  occupied: boolean;
}

// Step 3: Logistics, Legal & Investor Types
export interface FirstMilePickupOrder {
  log_code: string;
  spk_code: string;
  corridor: string;
  destination_hub: string;
  volume_cbm: number;
  weight_kg: number;
  dangerous_goods_flag: string | null;
  expected_seal: string;
  status: 'Menunggu Pickup' | 'e-POD Terverifikasi di Hub';
  epod_ref?: string;
}

export interface DropshipWaybillBatchItem {
  id: string;
  order_code: string;
  brand_sender: string;
  origin_hub: string;
  recipient_city: string;
  courier: string;
  awb_number: string | null;
  selected: boolean;
}

export interface ExportFreightBooking {
  booking_code: string;
  order_code: string;
  corridor: string;
  mode: 'Sea FCL 20ft' | 'Sea LCL' | 'Air Cargo';
  incoterm: IncotermType;
  peb_ready: boolean;
  coo_ready: boolean;
  packing_list_ready: boolean;
  transport_doc_ref: string | null;
  escrow_settled: boolean;
}

export type LegalTicketCategory =
  | 'HAKI DJKI'
  | 'BPOM'
  | 'Halal BPJPH'
  | 'PT / PT PMA'
  | 'Ekspor (PEB/COO/FDA/CE)';

export interface LegalChecklistItem {
  id: string;
  label: string;
  verified: boolean;
}

export interface LegalCaseTicket {
  ticket_code: string;
  master_order_code: string;
  brand_name: string;
  category: LegalTicketCategory;
  filing_title: string;
  pnbp_state_fee_idr: number;
  professional_fee_idr: number;
  checklist: LegalChecklistItem[];
  status: 'Verifikasi Berkas' | 'Pengajuan Regulator' | 'Sertifikat Terbit';
  certificate_number: string | null;
  legal_permit_unlocked: boolean;
}

export type TaxResidencyMode = 'domestic_npwp' | 'foreign_non_resident';

export interface InvestorDeal {
  deal_code: string;
  title: string;
  deal_type: 'Escrow-Backed PO Batch' | 'UMKM Machine CapEx';
  corridor_or_sector: string;
  target_amount_idr: number;
  funded_amount_idr: number;
  gross_annual_yield_pct: number;
  tenor_days: number;
  escrow_bank: string;
  collateral_summary: string;
}

// Executive Command Center (Super Admin) Types
export type PpmseLedgerPeriod = 'dec_2026' | 'q4_2026' | 'ytd_2026';

export interface PpmseLedgerEntry {
  ledger_code: string;
  order_code: string;
  brand_name: string;
  category_label: string;
  gmv_idr: number;
  escrow_pass_through_idr: number;
  net_platform_revenue_idr: number;
  ppmse_tax_estimate_idr: number;
  settlement_state: 'Escrow Terkunci' | 'Sebagian Cair' | 'Selesai';
}

export interface InternalRateCard {
  id?: string;
  category: ConfiguratorCategory;
  category_label: string;
  base_hpp_idr: number;
  starter_margin_pct: number;
  enterprise_margin_pct: number;
  enterprise_moq_threshold: number;
  updated_at?: string;
}

export interface DirectorOrderIntervention {
  order_code: string;
  brand_name: string;
  trade_mode: TradeMode;
  total_amount_idr: number;
  legal_permit_unlocked: boolean;
  escrow_frozen: boolean;
  dispute_note: string | null;
  spk_code: string;
  masked_title: string;
  assigned_factory: string;
  assigned_hub?: string;
  assigned_logistics: string;
  assigned_legal?: string;
  bl_awb_uploaded?: boolean;
  stage: FactorySpkStage;
}

export interface InvestorCommitmentEntry {
  id: string;
  deal_code: string;
  deal_title: string;
  investor_name: string;
  amount_idr: number;
  tax_mode: string;
  created_at: string;
}

export interface CoOwnedToolingAsset {
  asset_code: string;
  mold_name: string;
  brand_owner: string;
  factory_custodian: string;
  ownership_split: string;
  status: 'Aktif Produksi' | 'Tersimpan di Vault Hub' | 'Audit Fisik';
}

export interface FactoryKurScoreEntry {
  factory_code: string;
  factory_name: string;
  city: string;
  kur_score: number;
  credit_limit_idr: number;
  on_time_rate_pct: number;
  risk_tier: 'Prime (A)' | 'Standard (B)' | 'Pantauan Khusus (C)';
}

export interface StorageAgingAlert {
  rack_code: string;
  spk_code: string;
  brand_name: string;
  aging_days: number;
  pallets: number;
  daily_surcharge_idr: number;
  action_taken?: 'Menunggu Tindakan' | 'Tagihan 2x Diterbitkan' | 'Dijadwalkan Retur';
}

export interface AmlAntiPoachingFlag {
  flag_code: string;
  category: 'Anti-Poaching NDA' | 'AML / OFAC Screening' | 'Anomali Segel 3PL';
  subject_name: string;
  detail: string;
  severity: 'Tinggi' | 'Sedang';
  resolved: boolean;
}

export type ExecutiveModuleKey =
  | 'overview'
  | 'ppmse_ledger'
  | 'rate_cards'
  | 'kyb_curation'
  | 'spk_intervention'
  | 'security_audit'
  | 'staff_access'
  | 'corporate_ops'
  | 'hrd_ops';

export interface InternalStaffMember {
  id: string;
  email: string;
  full_name: string;
  role: InternalStaffRole;
  department_title: string;
  is_staff_active: boolean;
  invite_status?: 'Aktif' | 'Menunggu Login Pertama';
  created_at?: string;
}

export type CorporateOpexCategory =
  | 'Gaji Staf'
  | 'Server & Cloud'
  | 'Legalitas Internal'
  | 'Operasional Survei Pabrik'
  | 'Kepatuhan & Pajak';

export type ApprovalGuardStatus =
  | 'Otomatis Disetujui'
  | 'Perlu Approval'
  | 'Disetujui Manual'
  | 'Ditolak';

export interface CorporateOpexLog {
  id: string;
  opex_code: string;
  category: CorporateOpexCategory;
  description: string;
  amount_idr: number;
  incurred_date: string;
  approved_by: string;
  status: 'Diajukan' | 'Disetujui' | 'Dibayar Petty Cash';
  approval_status?: ApprovalGuardStatus;
}

export interface InternalTicket {
  id: string;
  ticket_code: string;
  requester_brand: string;
  masked_spk_ref: string;
  masked_factory_code: string;
  subject: string;
  priority: 'Tinggi' | 'Sedang' | 'Rendah';
  sla_deadline_hours: number;
  elapsed_hours: number;
  assigned_dept: Exclude<InternalStaffRole, 'super_admin'>;
  status: 'Terbuka' | 'Dieskalasi' | 'Selesai';
  resolution_note?: string;
  created_at: string;
}

export interface CorporateComplianceItem {
  code: string;
  title: string;
  regulator: string;
  cadence: string;
  due_date: string;
  status: 'Patuh / Selesai' | 'Mendekati Jatuh Tempo' | 'Perlu Tindakan';
}

export interface AccountingPolicySettings {
  default_platform_take_rate_pct: number;
  export_handling_fee_pct: number;
  ppn_rate_pct: number;
  pph_service_rate_pct: number;
  escrow_admin_fee_idr: number;
  auto_approve_ceiling_idr: number;
  near_ceiling_warning_pct: number;
  allowed_corporate_domains: string[];
}

export type AutomatedJournalSourceEvent =
  | 'Order Escrow Masuk'
  | 'Termin 50% DP Pabrik'
  | 'Termin 30% Inbound Hub'
  | 'Termin 20% QC Final / B/L'
  | 'OpEx Korporat'
  | 'Payroll HRD Internal'
  | 'Penyesuaian Manual Akunting';

export interface AutomatedJournalEntry {
  id: string;
  journal_code: string;
  source_event: AutomatedJournalSourceEvent;
  reference_code: string;
  brand_or_subject: string;
  debit_account: string;
  credit_account: string;
  gross_amount_idr: number;
  recognized_revenue_idr: number;
  escrow_liability_idr: number;
  tax_payable_idr: number;
  approval_status: ApprovalGuardStatus;
  approved_by?: string;
  note?: string;
  created_at: string;
}

export interface HrdEmployeeRecord {
  id: string;
  employee_code: string;
  full_name: string;
  email: string;
  department: string;
  position_title: string;
  employment_type: 'PKWTT (Tetap)' | 'PKWT (Kontrak)' | 'Probation';
  base_salary_idr: number;
  allowance_idr: number;
  npwp_nik: string;
  status: 'Aktif' | 'Cuti' | 'Nonaktif';
}

export interface HrdLeaveRequest {
  id: string;
  leave_code: string;
  employee_name: string;
  department: string;
  leave_type:
    | 'Cuti Tahunan'
    | 'Izin Sakit'
    | 'Perjalanan Dinas Survei'
    | 'Lembur Operasional';
  date_range: string;
  days: number;
  reason: string;
  status: 'Menunggu HRD' | 'Disetujui' | 'Ditolak';
}

export interface HrdRecruitmentCandidate {
  id: string;
  candidate_code: string;
  full_name: string;
  target_role: string;
  target_department: string;
  stage: 'Screening CV' | 'Wawancara User' | 'Offering' | 'Diterima';
}


