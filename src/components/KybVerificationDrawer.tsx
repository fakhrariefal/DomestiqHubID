import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { updateUserKybStatus } from '../lib/supabase';
import type { KybStatus, PartnerRole, UserProfile } from '../types/dhid';

interface KybVerificationDrawerProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  onProfileUpdated: (updated: UserProfile) => void;
}

const ROLE_TITLES: Record<PartnerRole, string> = {
  entrepreneur: 'Verifikasi KYB Brand Owner / Entitas',
  factory: 'Verifikasi KYB Micro-Factory UMKM',
  warehouse: 'Verifikasi KYB Gudang & Lahan Hub',
  logistics: 'Verifikasi KYB Mitra Logistik',
  legal: 'Verifikasi Lisensi Konsultan Legal',
  investor: 'Verifikasi KYB Mitra Pembiayaan',
};

export function KybVerificationDrawer({
  open,
  onClose,
  profile,
  onProfileUpdated,
}: KybVerificationDrawerProps) {
  const existing = (profile.kyb_data ?? {}) as Record<string, string | boolean>;

  // Entrepreneur fields
  const [entityType, setEntityType] = useState<string>(
    String(existing.entityType || 'PT')
  );
  const [nikOrNib, setNikOrNib] = useState<string>(
    String(existing.nikOrNib || '')
  );
  const [npwpOrPassport, setNpwpOrPassport] = useState<string>(
    String(existing.npwpOrPassport || '')
  );
  const [returnAddress, setReturnAddress] = useState<string>(
    String(existing.returnAddress || '')
  );
  const [hakiStatus, setHakiStatus] = useState<string>(
    String(existing.hakiStatus || 'Dalam Proses DJKI')
  );

  // Factory fields
  const [ownerKtp, setOwnerKtp] = useState<string>(
    String(existing.ownerKtp || '')
  );
  const [factoryNib, setFactoryNib] = useState<string>(
    String(existing.factoryNib || '')
  );
  const [capacitySpec, setCapacitySpec] = useState<string>(
    String(existing.capacitySpec || '')
  );
  const [workshopPhotoRef, setWorkshopPhotoRef] = useState<string>(
    String(existing.workshopPhotoRef || '')
  );
  const [factoryBankAccount, setFactoryBankAccount] = useState<string>(
    String(existing.factoryBankAccount || '')
  );
  const [ndaSignedName, setNdaSignedName] = useState<string>(
    String(existing.ndaSignedName || '')
  );
  const [ndaAgreed, setNdaAgreed] = useState<boolean>(
    Boolean(existing.ndaAgreed)
  );

  // Warehouse fields
  const [propertyDeedRef, setPropertyDeedRef] = useState<string>(
    String(existing.propertyDeedRef || '')
  );
  const [areaSqm, setAreaSqm] = useState<string>(
    String(existing.areaSqm || '')
  );
  const [hasCctv, setHasCctv] = useState<boolean>(
    existing.hasCctv !== undefined ? Boolean(existing.hasCctv) : true
  );
  const [hasApar, setHasApar] = useState<boolean>(
    existing.hasApar !== undefined ? Boolean(existing.hasApar) : true
  );
  const [hasDgZone, setHasDgZone] = useState<boolean>(
    Boolean(existing.hasDgZone)
  );
  const [warehouseBankAccount, setWarehouseBankAccount] = useState<string>(
    String(existing.warehouseBankAccount || '')
  );

  // Logistics fields
  const [siujptPpjkNumber, setSiujptPpjkNumber] = useState<string>(
    String(existing.siujptPpjkNumber || '')
  );
  const [serviceDomesticTrucking, setServiceDomesticTrucking] = useState<boolean>(
    existing.serviceDomesticTrucking !== undefined
      ? Boolean(existing.serviceDomesticTrucking)
      : true
  );
  const [serviceLastMile, setServiceLastMile] = useState<boolean>(
    Boolean(existing.serviceLastMile)
  );
  const [serviceExportFreight, setServiceExportFreight] = useState<boolean>(
    Boolean(existing.serviceExportFreight)
  );
  const [hasDgCert, setHasDgCert] = useState<boolean>(
    Boolean(existing.hasDgCert)
  );
  const [dgCertNumber, setDgCertNumber] = useState<string>(
    String(existing.dgCertNumber || '')
  );
  const [logisticsNpwp, setLogisticsNpwp] = useState<string>(
    String(existing.logisticsNpwp || '')
  );
  const [logisticsGiroAccount, setLogisticsGiroAccount] = useState<string>(
    String(existing.logisticsGiroAccount || '')
  );

  // Legal fields
  const [legalLicenseNumber, setLegalLicenseNumber] = useState<string>(
    String(existing.legalLicenseNumber || '')
  );
  const [legalNpwp, setLegalNpwp] = useState<string>(
    String(existing.legalNpwp || '')
  );
  const [legalBankAccount, setLegalBankAccount] = useState<string>(
    String(existing.legalBankAccount || '')
  );

  // Investor fields
  const [investorIdentityNo, setInvestorIdentityNo] = useState<string>(
    String(existing.investorIdentityNo || '')
  );
  const [taxResidencyStatus, setTaxResidencyStatus] = useState<string>(
    String(existing.taxResidencyStatus || 'Domestik NPWP')
  );
  const [uboOfacCleared, setUboOfacCleared] = useState<boolean>(
    existing.uboOfacCleared !== undefined ? Boolean(existing.uboOfacCleared) : true
  );
  const [sourceOfFundsAccount, setSourceOfFundsAccount] = useState<string>(
    String(existing.sourceOfFundsAccount || '')
  );

  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [verifyingDemo, setVerifyingDemo] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || profile.role === 'super_admin') return null;

  const kybStatus: KybStatus = profile.kyb_status ?? 'pending';

  const buildRolePayload = (): Record<string, string | boolean | number> => {
    if (profile.role === 'entrepreneur') {
      return {
        entityType,
        nikOrNib: nikOrNib.trim(),
        npwpOrPassport: npwpOrPassport.trim(),
        returnAddress: returnAddress.trim(),
        hakiStatus,
      };
    }
    if (profile.role === 'factory') {
      return {
        ownerKtp: ownerKtp.trim(),
        factoryNib: factoryNib.trim(),
        capacitySpec: capacitySpec.trim(),
        workshopPhotoRef: workshopPhotoRef.trim(),
        factoryBankAccount: factoryBankAccount.trim(),
        ndaSignedName: ndaSignedName.trim(),
        ndaAgreed,
      };
    }
    if (profile.role === 'warehouse') {
      return {
        propertyDeedRef: propertyDeedRef.trim(),
        areaSqm: areaSqm.trim(),
        hasCctv,
        hasApar,
        hasDgZone,
        warehouseBankAccount: warehouseBankAccount.trim(),
      };
    }
    if (profile.role === 'logistics') {
      return {
        siujptPpjkNumber: siujptPpjkNumber.trim(),
        serviceDomesticTrucking,
        serviceLastMile,
        serviceExportFreight,
        hasDgCert,
        dgCertNumber: dgCertNumber.trim(),
        logisticsNpwp: logisticsNpwp.trim(),
        logisticsGiroAccount: logisticsGiroAccount.trim(),
      };
    }
    if (profile.role === 'legal') {
      return {
        legalLicenseNumber: legalLicenseNumber.trim(),
        legalNpwp: legalNpwp.trim(),
        legalBankAccount: legalBankAccount.trim(),
      };
    }
    return {
      investorIdentityNo: investorIdentityNo.trim(),
      taxResidencyStatus,
      uboOfacCleared,
      sourceOfFundsAccount: sourceOfFundsAccount.trim(),
    };
  };

  const validateRoleFields = (): string | null => {
    if (profile.role === 'entrepreneur') {
      if (!nikOrNib.trim() || !npwpOrPassport.trim() || !returnAddress.trim()) {
        return 'Lengkapi NIK/NIB, NPWP/Passport UBO, dan alamat pengiriman/retur.';
      }
    } else if (profile.role === 'factory') {
      if (
        !ownerKtp.trim() ||
        !factoryNib.trim() ||
        !capacitySpec.trim() ||
        !factoryBankAccount.trim() ||
        !ndaAgreed ||
        !ndaSignedName.trim()
      ) {
        return 'Lengkapi KTP pemilik, NIB, kapasitas mingguan, rekening bisnis, serta tanda tangan NDA digital.';
      }
    } else if (profile.role === 'warehouse') {
      if (!propertyDeedRef.trim() || !areaSqm.trim() || !warehouseBankAccount.trim()) {
        return 'Lengkapi bukti hak milik/sewa, luas gudang (m²), dan rekening bisnis.';
      }
    } else if (profile.role === 'logistics') {
      if (
        !siujptPpjkNumber.trim() ||
        (!serviceDomesticTrucking && !serviceLastMile && !serviceExportFreight) ||
        !logisticsNpwp.trim() ||
        !logisticsGiroAccount.trim()
      ) {
        return 'Lengkapi NIB & izin SIUJPT/PPJK, minimal satu jenis layanan, NPWP Badan, dan Rekening Giro Bisnis.';
      }
    } else if (profile.role === 'legal') {
      if (!legalLicenseNumber.trim() || !legalNpwp.trim() || !legalBankAccount.trim()) {
        return 'Lengkapi Nomor SK Notaris / Lisensi HAKI DJKI, NPWP, dan Rekening Profesi.';
      }
    } else if (profile.role === 'investor') {
      if (!investorIdentityNo.trim() || !uboOfacCleared || !sourceOfFundsAccount.trim()) {
        return 'Lengkapi KTP/Paspor, konfirmasi UBO/OFAC Clearance, dan Rekening Sumber Dana Closed-Loop.';
      }
    }
    return null;
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setStatusFeedback(null);

    const validationMsg = validateRoleFields();
    if (validationMsg) {
      setFormError(validationMsg);
      return;
    }

    setSaving(true);
    const payload = buildRolePayload();
    const res = await updateUserKybStatus(profile.id, 'submitted', payload);

    setSaving(false);
    if (res.error && res.syncedToDb === false) {
      // Surface warning but update local session cleanly if DB schema lacks column
      const nextProfile: UserProfile = {
        ...profile,
        kyb_status: 'submitted',
        kyb_data: payload,
      };
      onProfileUpdated(nextProfile);
      setStatusFeedback(
        `Dokumen tersimpan pada sesi aktif. Catatan sinkronisasi database: ${res.error}`
      );
      return;
    }

    onProfileUpdated(
      res.data ?? { ...profile, kyb_status: 'submitted', kyb_data: payload }
    );
    setStatusFeedback('Dokumen KYB/KYC berhasil dikirim untuk peninjauan.');
  };

  const handleInstantDemoVerify = async () => {
    setFormError(null);
    setStatusFeedback(null);
    setVerifyingDemo(true);

    const payload = buildRolePayload();
    const res = await updateUserKybStatus(profile.id, 'verified', payload);
    setVerifyingDemo(false);

    const updatedProfile: UserProfile = res.data
      ? { ...res.data, kyb_status: 'verified', kyb_data: payload }
      : { ...profile, kyb_status: 'verified', kyb_data: payload };

    onProfileUpdated(updatedProfile);
    setStatusFeedback(
      res.syncedToDb
        ? 'Status KYB berhasil diverifikasi di Supabase (kyb_status = verified).'
        : 'Status KYB diaktifkan pada sesi ini (kyb_status = verified).'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kyb-drawer-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#059669]">
              Tahap 2 · Kepatuhan &amp; Bank Escrow
            </p>
            <h2
              id="kyb-drawer-title"
              className="text-base font-bold text-[#0F172A] mt-0.5"
            >
              {ROLE_TITLES[profile.role as PartnerRole] ?? 'Verifikasi KYB Ekosistem'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel verifikasi KYB"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0F172A]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Current Status Strip */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck
                className={`w-5 h-5 shrink-0 ${
                  kybStatus === 'verified' ? 'text-[#059669]' : 'text-amber-600'
                }`}
                aria-hidden="true"
              />
              <div>
                <p className="text-xs text-slate-500">Status Verifikasi KYB/KYC</p>
                <p className="text-sm font-bold text-[#0F172A]">
                  {kybStatus === 'verified'
                    ? 'Terverifikasi Penuh'
                    : kybStatus === 'submitted'
                    ? 'Menunggu Tinjauan Kepatuhan'
                    : 'Belum Diverifikasi'}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono-tabular font-semibold text-slate-600">
              {kybStatus.toUpperCase()}
            </span>
          </div>

          {/* 1-Click Demo Quick Verify Button */}
          {kybStatus !== 'verified' && (
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 space-y-2.5">
              <p className="text-xs font-semibold text-[#0F172A]">
                Aktivasi Cepat Lingkungan Uji
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Gunakan tombol berikut untuk menyimulasikan persetujuan KYB secara instan agar
                seluruh fitur Bank Escrow VA dan operasional langsung terbuka.
              </p>
              <button
                type="button"
                onClick={handleInstantDemoVerify}
                disabled={verifyingDemo}
                className="w-full py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {verifyingDemo ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                <span>Simulasi Verifikasi Cepat (Demo)</span>
              </button>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {statusFeedback && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-900"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#059669] mt-0.5" aria-hidden="true" />
              <span>{statusFeedback}</span>
            </div>
          )}

          {/* Role-Specific KYB Fields */}
          <form id="kyb-form" onSubmit={handleFormSubmit} className="space-y-4">
            {profile.role === 'entrepreneur' && (
              <>
                <div>
                  <label
                    htmlFor="kyb-entity-type"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Tipe Entitas Usaha
                  </label>
                  <select
                    id="kyb-entity-type"
                    value={entityType}
                    onChange={(e) => setEntityType(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                  >
                    <option value="Perorangan">Perorangan</option>
                    <option value="PT">PT / Badan Usaha Indonesia</option>
                    <option value="Foreign">Foreign Entity (PMA / Overseas)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="kyb-nik-nib"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    NIK / Nomor Induk Berusaha (NIB)
                  </label>
                  <input
                    id="kyb-nik-nib"
                    type="text"
                    value={nikOrNib}
                    onChange={(e) => setNikOrNib(e.target.value)}
                    placeholder="Contoh: 1204200018829"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="kyb-npwp-ubo"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    NPWP Badan / Passport UBO (Pemilik Manfaat)
                  </label>
                  <input
                    id="kyb-npwp-ubo"
                    type="text"
                    value={npwpOrPassport}
                    onChange={(e) => setNpwpOrPassport(e.target.value)}
                    placeholder="Contoh: 91.284.112.9-012.000"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="kyb-return-address"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Alamat Pengiriman &amp; Retur Resmi
                  </label>
                  <textarea
                    id="kyb-return-address"
                    rows={2}
                    value={returnAddress}
                    onChange={(e) => setReturnAddress(e.target.value)}
                    placeholder="Jl. Kemang Raya No. 18, Jakarta Selatan"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="kyb-haki-status"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Status Pendaftaran Merek (HAKI DJKI)
                  </label>
                  <select
                    id="kyb-haki-status"
                    value={hakiStatus}
                    onChange={(e) => setHakiStatus(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                  >
                    <option value="Belum Ada">Belum Ada (Ajukan via DomestiqHubID)</option>
                    <option value="Dalam Proses DJKI">Dalam Proses DJKI</option>
                    <option value="Terdaftar Resmi">Sertifikat Merek Terdaftar</option>
                  </select>
                </div>
              </>
            )}

            {profile.role === 'factory' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="kyb-factory-ktp"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      NIK KTP Pemilik
                    </label>
                    <input
                      id="kyb-factory-ktp"
                      type="text"
                      value={ownerKtp}
                      onChange={(e) => setOwnerKtp(e.target.value)}
                      placeholder="327301xxxxxxxxxx"
                      className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="kyb-factory-nib"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Nomor NIB Produksi
                    </label>
                    <input
                      id="kyb-factory-nib"
                      type="text"
                      value={factoryNib}
                      onChange={(e) => setFactoryNib(e.target.value)}
                      placeholder="8120001928371"
                      className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="kyb-factory-capacity"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Spesialisasi &amp; Kapasitas Produksi / Minggu
                  </label>
                  <input
                    id="kyb-factory-capacity"
                    type="text"
                    value={capacitySpec}
                    onChange={(e) => setCapacitySpec(e.target.value)}
                    placeholder="Contoh: Kosmetik Cair & Serum · 5.000 pcs/minggu"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="kyb-factory-photo"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Referensi Foto Workshop / Lini Mesin
                  </label>
                  <input
                    id="kyb-factory-photo"
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      setWorkshopPhotoRef(e.target.files?.[0]?.name || 'workshop-mesin.jpg')
                    }
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-slate-300 file:text-xs file:font-semibold file:bg-slate-50 file:text-[#0F172A] hover:file:bg-slate-100"
                  />
                  {workshopPhotoRef && (
                    <p className="mt-1 text-[11px] font-mono-tabular text-[#059669]">
                      Terlampir: {workshopPhotoRef}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="kyb-factory-bank"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Rekening Bisnis Terpisah (Bank &amp; No. Rekening)
                  </label>
                  <input
                    id="kyb-factory-bank"
                    type="text"
                    value={factoryBankAccount}
                    onChange={(e) => setFactoryBankAccount(e.target.value)}
                    placeholder="Bank Mandiri · 1310009988771"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5">
                  <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ndaAgreed}
                      onChange={(e) => setNdaAgreed(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-[#059669]"
                    />
                    <span>
                      Saya menyetujui perjanjian kerahasiaan formula &amp; larangan bypass klien
                      (Digital NDA PT Domestiq Hub Indonesia).
                    </span>
                  </label>
                  <div>
                    <label
                      htmlFor="kyb-factory-nda-sign"
                      className="block text-[11px] font-semibold text-slate-600 mb-1"
                    >
                      Tanda Tangan Digital NDA (Ketik Nama Lengkap Penanggung Jawab)
                    </label>
                    <input
                      id="kyb-factory-nda-sign"
                      type="text"
                      value={ndaSignedName}
                      onChange={(e) => setNdaSignedName(e.target.value)}
                      placeholder={profile.full_name}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>
              </>
            )}

            {profile.role === 'warehouse' && (
              <>
                <div>
                  <label
                    htmlFor="kyb-whs-deed"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Bukti Hak Milik / Kontrak Sewa Gudang
                  </label>
                  <input
                    id="kyb-whs-deed"
                    type="text"
                    value={propertyDeedRef}
                    onChange={(e) => setPropertyDeedRef(e.target.value)}
                    placeholder="SHM No. 04192 / Akta Sewa Gudang Jababeka"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="kyb-whs-area"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Luas Area Gudang Tersedia (m²)
                  </label>
                  <input
                    id="kyb-whs-area"
                    type="number"
                    min={50}
                    value={areaSqm}
                    onChange={(e) => setAreaSqm(e.target.value)}
                    placeholder="1200"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    Checklist Keamanan &amp; Keselamatan Gudang
                  </p>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasCctv}
                      onChange={(e) => setHasCctv(e.target.checked)}
                      className="rounded border-slate-300 text-[#059669]"
                    />
                    <span>CCTV 24 Jam &amp; Akses Pintu Terkendali</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasApar}
                      onChange={(e) => setHasApar(e.target.checked)}
                      className="rounded border-slate-300 text-[#059669]"
                    />
                    <span>APAR / Hydrant Terinspeksi Berkala</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasDgZone}
                      onChange={(e) => setHasDgZone(e.target.checked)}
                      className="rounded border-slate-300 text-[#059669]"
                    />
                    <span>Zona Khusus Dangerous Goods / Bahan Mudah Terbakar</span>
                  </label>
                </div>

                <div>
                  <label
                    htmlFor="kyb-whs-bank"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Rekening Bisnis Gudang (Bank &amp; No. Rekening)
                  </label>
                  <input
                    id="kyb-whs-bank"
                    type="text"
                    value={warehouseBankAccount}
                    onChange={(e) => setWarehouseBankAccount(e.target.value)}
                    placeholder="BCA · 5410882910"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>
              </>
            )}

            {profile.role === 'logistics' && (
              <>
                <div>
                  <label
                    htmlFor="kyb-log-siujpt"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    NIB &amp; Izin SIUJPT / PPJK Kepabeanan
                  </label>
                  <input
                    id="kyb-log-siujpt"
                    type="text"
                    value={siujptPpjkNumber}
                    onChange={(e) => setSiujptPpjkNumber(e.target.value)}
                    placeholder="SIUJPT-2026-0912 / PPJK-0441"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    Jenis Layanan Logistik Terdaftar
                  </p>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={serviceDomesticTrucking}
                      onChange={(e) => setServiceDomesticTrucking(e.target.checked)}
                      className="rounded border-slate-300 text-[#059669]"
                    />
                    <span>Domestik Trucking (First-Mile &amp; Antar Hub)</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={serviceLastMile}
                      onChange={(e) => setServiceLastMile(e.target.checked)}
                      className="rounded border-slate-300 text-[#059669]"
                    />
                    <span>Last-Mile White-Label Dropship</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={serviceExportFreight}
                      onChange={(e) => setServiceExportFreight(e.target.checked)}
                      className="rounded border-slate-300 text-[#059669]"
                    />
                    <span>Export Freight Forwarder (Sea FCL/LCL &amp; Air Cargo)</span>
                  </label>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasDgCert}
                      onChange={(e) => setHasDgCert(e.target.checked)}
                      className="rounded border-slate-300 text-[#059669]"
                    />
                    <span>Sertifikasi Dangerous Goods (IATA / IMDG)</span>
                  </label>
                  {hasDgCert && (
                    <input
                      type="text"
                      value={dgCertNumber}
                      onChange={(e) => setDgCertNumber(e.target.value)}
                      placeholder="No. Sertifikat IATA-DGR / IMDG"
                      className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="kyb-log-npwp"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      NPWP Badan Usaha
                    </label>
                    <input
                      id="kyb-log-npwp"
                      type="text"
                      value={logisticsNpwp}
                      onChange={(e) => setLogisticsNpwp(e.target.value)}
                      placeholder="02.411.992.1-011.000"
                      className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="kyb-log-giro"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Rekening Giro Bisnis
                    </label>
                    <input
                      id="kyb-log-giro"
                      type="text"
                      value={logisticsGiroAccount}
                      onChange={(e) => setLogisticsGiroAccount(e.target.value)}
                      placeholder="Mandiri · 122000441199"
                      className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>
              </>
            )}

            {profile.role === 'legal' && (
              <>
                <div>
                  <label
                    htmlFor="kyb-legal-license"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Nomor SK Notaris / Lisensi Konsultan HAKI DJKI
                  </label>
                  <input
                    id="kyb-legal-license"
                    type="text"
                    value={legalLicenseNumber}
                    onChange={(e) => setLegalLicenseNumber(e.target.value)}
                    placeholder="AHU-00412.AH.02.01 / HAKI-2026-081"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="kyb-legal-npwp"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    NPWP Profesi / Kantor Hukum
                  </label>
                  <input
                    id="kyb-legal-npwp"
                    type="text"
                    value={legalNpwp}
                    onChange={(e) => setLegalNpwp(e.target.value)}
                    placeholder="45.881.201.4-014.000"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="kyb-legal-bank"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Rekening Profesi Terdaftar (Bank &amp; No. Rekening)
                  </label>
                  <input
                    id="kyb-legal-bank"
                    type="text"
                    value={legalBankAccount}
                    onChange={(e) => setLegalBankAccount(e.target.value)}
                    placeholder="BNI · 0288119204"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>
              </>
            )}

            {profile.role === 'investor' && (
              <>
                <div>
                  <label
                    htmlFor="kyb-inv-id"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Nomor KTP / Paspor Pemodal &amp; UBO
                  </label>
                  <input
                    id="kyb-inv-id"
                    type="text"
                    value={investorIdentityNo}
                    onChange={(e) => setInvestorIdentityNo(e.target.value)}
                    placeholder="317401xxxxxxxxxx / Passport No."
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="kyb-inv-tax"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Status Domisili Pajak
                  </label>
                  <select
                    id="kyb-inv-tax"
                    value={taxResidencyStatus}
                    onChange={(e) => setTaxResidencyStatus(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                  >
                    <option value="Domestik NPWP">Domestik (NPWP Indonesia — PPh 15%)</option>
                    <option value="Asing Non-Resident">
                      Asing Non-Resident (PPh 26 20% / Treaty 10%)
                    </option>
                  </select>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0F172A]">
                      Pemeriksaan UBO / OFAC &amp; AML Clearance
                    </span>
                    <span className="text-[11px] font-mono-tabular font-semibold text-[#059669]">
                      {uboOfacCleared ? 'LOLOS SCREENING' : 'MENUNGGU'}
                    </span>
                  </div>
                  <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={uboOfacCleared}
                      onChange={(e) => setUboOfacCleared(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-[#059669]"
                    />
                    <span>
                      Saya menyatakan sumber dana bebas sanksi OFAC/PPATK serta menyetujui skema
                      rekening sumber dana Closed-Loop.
                    </span>
                  </label>
                </div>

                <div>
                  <label
                    htmlFor="kyb-inv-bank"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Rekening Sumber Dana (Closed-Loop Escrow)
                  </label>
                  <input
                    id="kyb-inv-bank"
                    type="text"
                    value={sourceOfFundsAccount}
                    onChange={(e) => setSourceOfFundsAccount(e.target.value)}
                    placeholder="BCA Prioritas · 0192884102"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                  />
                </div>
              </>
            )}
          </form>
        </div>

        {/* Sticky Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-white flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
          >
            Tutup
          </button>
          <button
            type="submit"
            form="kyb-form"
            disabled={saving}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-slate-800 rounded-lg inline-flex items-center gap-2 transition-colors disabled:opacity-60"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            <span>Simpan &amp; Ajukan KYB</span>
          </button>
        </div>
      </div>
    </div>
  );
}
