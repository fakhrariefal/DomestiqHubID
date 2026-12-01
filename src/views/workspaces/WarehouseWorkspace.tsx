import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  CalendarPlus,
  CheckCircle2,
  Lock,
  LogOut,
  ShieldCheck,
  Unlock,
  XCircle,
} from 'lucide-react';
import { KybVerificationDrawer } from '../../components/KybVerificationDrawer';
import { updateSubSpkStageInDb } from '../../lib/supabase';
import type { UserProfile, WarehouseRackSlot } from '../../types/dhid';
import { formatIdr } from '../../utils/profitSimulator';
import {
  applyWarehouseQcDecision,
  canToggleDropship,
  getAgingTierInfo,
} from '../../utils/workspaceLogic';

interface WarehouseWorkspaceProps {
  profile: UserProfile;
  onProfileUpdated: (updated: UserProfile) => void;
  onSignOut: () => void;
}

export function WarehouseWorkspace({
  profile,
  onProfileUpdated,
  onSignOut,
}: WarehouseWorkspaceProps) {
  const [kybDrawerOpen, setKybDrawerOpen] = useState(false);
  const [barcodeQuery, setBarcodeQuery] = useState('');
  const [rejectionNote, setRejectionNote] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const [racks, setRacks] = useState<WarehouseRackSlot[]>([
    {
      rack_code: 'R-A01',
      spk_code: 'DHID-SPK-882',
      batch_label: 'Serum Kosmetik 250 pcs',
      zone: 'Cold',
      pallets: 2,
      seal_code: 'SEAL-882-ID',
      seal_verified: false,
      qc_status: 'awaiting_qc',
      aging_days: 12,
      legal_permit_unlocked: true,
      dropship_enabled: false,
      occupied: true,
    },
    {
      rack_code: 'R-A02',
      spk_code: 'DHID-SPK-889',
      batch_label: 'Minuman Collagen 400 Box',
      zone: 'Ambient',
      pallets: 4,
      seal_code: 'SEAL-889-ID',
      seal_verified: true,
      qc_status: 'passed',
      aging_days: 38,
      legal_permit_unlocked: false,
      dropship_enabled: false,
      occupied: true,
    },
    {
      rack_code: 'R-B01',
      spk_code: 'DHID-SPK-841',
      batch_label: 'Smart IoT Sensor 150 Unit',
      zone: 'Secure',
      pallets: 3,
      seal_code: 'SEAL-841-ID',
      seal_verified: true,
      qc_status: 'passed',
      aging_days: 64,
      legal_permit_unlocked: true,
      dropship_enabled: true,
      occupied: true,
    },
    {
      rack_code: 'R-B02',
      spk_code: '-',
      batch_label: 'Slot Kosong Siap Pakai',
      zone: 'Ambient',
      pallets: 0,
      seal_code: '-',
      seal_verified: false,
      qc_status: 'awaiting_qc',
      aging_days: 0,
      legal_permit_unlocked: false,
      dropship_enabled: false,
      occupied: false,
    },
    {
      rack_code: 'R-C01',
      spk_code: '-',
      batch_label: 'Slot Cold Storage Kosong',
      zone: 'Cold',
      pallets: 0,
      seal_code: '-',
      seal_verified: false,
      qc_status: 'awaiting_qc',
      aging_days: 0,
      legal_permit_unlocked: false,
      dropship_enabled: false,
      occupied: false,
    },
    {
      rack_code: 'R-C02',
      spk_code: '-',
      batch_label: 'Slot Zona Aman Kosong',
      zone: 'Secure',
      pallets: 0,
      seal_code: '-',
      seal_verified: false,
      qc_status: 'awaiting_qc',
      aging_days: 0,
      legal_permit_unlocked: false,
      dropship_enabled: false,
      occupied: false,
    },
  ]);

  const [selectedRackCode, setSelectedRackCode] = useState<string>('R-A01');

  const filteredRacks = useMemo(() => {
    const q = barcodeQuery.trim().toLowerCase();
    if (!q) return racks;
    return racks.filter(
      (r) =>
        r.rack_code.toLowerCase().includes(q) ||
        r.spk_code.toLowerCase().includes(q) ||
        r.seal_code.toLowerCase().includes(q) ||
        r.batch_label.toLowerCase().includes(q)
    );
  }, [racks, barcodeQuery]);

  const selectedRack =
    racks.find((r) => r.rack_code === selectedRackCode) ?? racks[0];

  const kybVerified = profile.kyb_status === 'verified';

  const isPreview = profile.id.startsWith('preview-');

  const handleVerifySeal = (rackCode: string) => {
    setFeedback(null);
    setRacks((prev) =>
      prev.map((r) =>
        r.rack_code === rackCode ? { ...r, seal_verified: true } : r
      )
    );
    setFeedback(
      `Handshake Digital selesai: segel 3PL pada rak ${rackCode} terverifikasi utuh.`
    );
  };

  const handleQcPass = async (rack: WarehouseRackSlot) => {
    setFeedback(null);
    const updated = applyWarehouseQcDecision(rack, 'pass');
    setRacks((prev) =>
      prev.map((r) => (r.rack_code === rack.rack_code ? updated : r))
    );
    await updateSubSpkStageInDb(
      rack.spk_code,
      'qc_passed_20',
      { qc_notes: 'Lulus QC Fisik Gudang Hub' },
      isPreview
    );
    setFeedback(
      `QC Fisik ${rack.spk_code} LULUS. Holdback 20% dicairkan ke Micro-Factory UMKM.`
    );
  };

  const handleQcReject = async (rack: WarehouseRackSlot) => {
    setFeedback(null);
    const updated = applyWarehouseQcDecision(rack, 'fail', rejectionNote);
    setRacks((prev) =>
      prev.map((r) => (r.rack_code === rack.rack_code ? updated : r))
    );
    await updateSubSpkStageInDb(
      rack.spk_code,
      'qc_failed',
      { qc_notes: updated.qc_rejection_reason },
      isPreview
    );
    setRejectionNote('');
    setFeedback(
      `Batch ${rack.spk_code} DITOLAK pada inspeksi QC. Holdback 20% ditahan untuk eskalasi retur.`
    );
  };

  const handleSimulatePlus30Days = () => {
    setFeedback(null);
    setRacks((prev) =>
      prev.map((r) =>
        r.occupied ? { ...r, aging_days: r.aging_days + 30 } : r
      )
    );
    setFeedback(
      'Simulasi +30 hari diterapkan pada seluruh rak terisi untuk menghitung progresi tarif aging.'
    );
  };

  const handleToggleDropship = (rack: WarehouseRackSlot) => {
    if (!canToggleDropship(rack)) return;
    setRacks((prev) =>
      prev.map((r) =>
        r.rack_code === rack.rack_code
          ? { ...r, dropship_enabled: !r.dropship_enabled }
          : r
      )
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Dark Slate Industrial WMS Header */}
      <header className="bg-[#0F172A] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <span className="text-lg font-bold tracking-tight whitespace-nowrap">
                DomestiqHub<span className="text-[#10B981]">ID</span>
              </span>
              <span className="text-xs font-mono-tabular text-slate-400">
                WMS &amp; QC Gatekeeper Console ·{' '}
                {profile.brand_name === 'Belum Ada Brand'
                  ? profile.full_name
                  : profile.brand_name}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setKybDrawerOpen(true)}
                data-testid="warehouse-kyb-trigger"
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                  kybVerified
                    ? 'bg-[#059669] text-white'
                    : 'bg-amber-400 text-[#0F172A]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>{kybVerified ? 'KYB Gudang Aktif' : 'Verifikasi KYB Gudang'}</span>
              </button>

              <button
                type="button"
                onClick={onSignOut}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          </div>

          {/* Barcode Scan Input Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Barcode
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Scan barcode SPK, segel 3PL, atau kode rak"
                value={barcodeQuery}
                onChange={(e) => setBarcodeQuery(e.target.value)}
                placeholder="Scan atau ketik Barcode SPK / Segel 3PL / Kode Rak (mis. DHID-SPK-882 atau SEAL-882-ID)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-sm font-mono-tabular text-white placeholder:text-slate-400 focus:outline-none focus:border-[#10B981]"
              />
            </div>

            <button
              type="button"
              onClick={handleSimulatePlus30Days}
              className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <CalendarPlus className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
              <span>+30 Hari Simulasi</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {feedback && (
          <div
            role="status"
            className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs sm:text-sm text-emerald-950 font-medium"
          >
            <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Visual Warehouse Rack Occupancy Grid */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1 className="text-base font-bold text-[#0F172A]">
                  Peta Okupansi Rak &amp; Aging Storage
                </h1>
                <p className="text-xs text-slate-500">
                  Hari 1–30: Gratis · Hari 31–60: Standar · &gt;60 Hari: 2x
                </p>
              </div>
              <span className="text-xs font-mono-tabular text-slate-600">
                {racks.filter((r) => r.occupied).length} / {racks.length} Terisi
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredRacks.map((rack) => {
                const aging = getAgingTierInfo(rack.aging_days);
                const isSelected = selectedRack.rack_code === rack.rack_code;
                const dropshipAllowed = canToggleDropship(rack);

                return (
                  <div
                    key={rack.rack_code}
                    className={`rounded-xl border p-4 transition-colors ${
                      isSelected
                        ? 'border-[#0F172A] bg-slate-50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedRackCode(rack.rack_code)}
                      className="w-full text-left"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <span className="text-xs font-mono-tabular font-bold text-[#0F172A] whitespace-nowrap">
                          {rack.rack_code} · {rack.zone}
                        </span>
                        {rack.occupied ? (
                          <span
                            className={`text-[11px] font-mono-tabular font-semibold whitespace-nowrap ${
                              aging.tier === 'surcharge_2x'
                                ? 'text-red-700'
                                : aging.tier === 'standard'
                                ? 'text-amber-700'
                                : 'text-[#059669]'
                            }`}
                          >
                            {rack.aging_days} Hari · {aging.label}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Kosong</span>
                        )}
                      </div>

                      <p className="mt-1.5 text-sm font-semibold text-[#0F172A] truncate">
                        {rack.occupied ? rack.spk_code : rack.batch_label}
                      </p>
                      {rack.occupied && (
                        <p className="text-xs text-slate-500 truncate">
                          {rack.batch_label} ({rack.pallets} palet)
                        </p>
                      )}
                    </button>

                    {/* Compliance-Locked Dropship Toggle on occupied racks */}
                    {rack.occupied && (
                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="text-[11px]">
                          <span className="font-semibold text-slate-700 block">
                            Dropship Otomatis
                          </span>
                          <span className="text-slate-500">
                            {dropshipAllowed
                              ? 'Izin Edar & QC Terbuka'
                              : rack.legal_permit_unlocked
                              ? 'Terkunci: Menunggu QC Lulus'
                              : 'Terkunci: Izin Legalitas Belum Aktif'}
                          </span>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={rack.dropship_enabled}
                          aria-label={`Toggle dropship untuk ${rack.rack_code}`}
                          disabled={!dropshipAllowed}
                          onClick={() => handleToggleDropship(rack)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            !dropshipAllowed
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              : rack.dropship_enabled
                              ? 'bg-[#059669] text-white'
                              : 'bg-slate-200 text-[#0F172A] hover:bg-slate-300'
                          }`}
                        >
                          {dropshipAllowed ? (
                            <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{rack.dropship_enabled ? 'Aktif' : 'Nonaktif'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right 5 Cols: Inbound 3PL Seal Verification & QC Gatekeeper Panel */}
          <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
            <div className="border-b border-slate-200 pb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono-tabular text-slate-500">
                  Inspeksi Rak Terpilih
                </p>
                <h2 className="text-base font-bold text-[#0F172A]">
                  {selectedRack.rack_code} —{' '}
                  {selectedRack.occupied ? selectedRack.spk_code : 'Slot Kosong'}
                </h2>
              </div>
              <span className="text-xs font-mono-tabular text-slate-600">
                {selectedRack.zone}
              </span>
            </div>

            {!selectedRack.occupied ? (
              <p className="py-8 text-xs text-slate-500 text-center">
                Rak {selectedRack.rack_code} saat ini kosong. Pilih rak terisi untuk verifikasi
                segel 3PL dan QC Gatekeeper.
              </p>
            ) : (
              <>
              <div className="divide-y divide-slate-200">
                {/* 1. Inbound 3PL Seal Verification */}
                <div className="pb-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F172A]">
                      1. Verifikasi Segel 3PL (Handshake Digital)
                    </span>
                    <span className="text-xs font-mono-tabular text-slate-600">
                      {selectedRack.seal_code}
                    </span>
                  </div>
                  {selectedRack.seal_verified ? (
                    <p className="text-xs font-semibold text-[#059669] inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      Segel 3PL Terverifikasi Utuh
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleVerifySeal(selectedRack.rack_code)}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                    >
                      Konfirmasi Segel 3PL &amp; Handshake Digital
                    </button>
                  )}
                </div>

                {/* 2. QC Gatekeeper Panel */}
                <div className="py-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F172A]">
                      2. Panel QC Gatekeeper Fisik
                    </span>
                    <span
                      data-testid="selected-rack-qc-status"
                      className={`text-xs font-semibold ${
                        selectedRack.qc_status === 'passed'
                          ? 'text-[#059669]'
                          : selectedRack.qc_status === 'rejected'
                          ? 'text-red-600'
                          : 'text-amber-700'
                      }`}
                    >
                      {selectedRack.qc_status === 'passed'
                        ? 'Lulus QC'
                        : selectedRack.qc_status === 'rejected'
                        ? 'Ditolak'
                        : 'Menunggu QC'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleQcPass(selectedRack)}
                    disabled={selectedRack.qc_status === 'passed'}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Lulus QC Fisik &amp; Cairkan Holdback 20% UMKM</span>
                  </button>

                  <div className="pt-2 space-y-2">
                    <label
                      htmlFor="qc-reject-note"
                      className="block text-[11px] font-semibold text-slate-600"
                    >
                      Catatan Penolakan (Jika Gagal QC)
                    </label>
                    <input
                      id="qc-reject-note"
                      type="text"
                      value={rejectionNote}
                      onChange={(e) => setRejectionNote(e.target.value)}
                      placeholder="Contoh: Kemasan penyok / volume tidak sesuai"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-red-600"
                    />
                    <button
                      type="button"
                      onClick={() => handleQcReject(selectedRack)}
                      className="w-full py-2 px-4 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-800 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Gagal QC / Tolak Batch</span>
                    </button>
                  </div>
                </div>

                {/* 3. Progressive Aging Fee Summary */}
                <div className="pt-5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0F172A]">
                      Tarif Penyimpanan Aging
                    </span>
                    <span className="font-mono-tabular font-bold text-[#0F172A]">
                      {getAgingTierInfo(selectedRack.aging_days).label}
                    </span>
                  </div>
                  <p className="text-slate-500">
                    Biaya harian saat ini:{' '}
                    <span className="font-mono-tabular font-semibold text-[#0F172A]">
                      {formatIdr(
                        getAgingTierInfo(selectedRack.aging_days)
                          .dailyFeePerPalletIdr * selectedRack.pallets
                      )}
                      /hari
                    </span>
                  </p>
                  {selectedRack.aging_days > 60 && (
                    <p className="text-red-700 inline-flex items-center gap-1 pt-1 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Penalti aging &gt;60 hari (2x) aktif.</span>
                    </p>
                  )}
                </div>
              </div>
              </>
            )}
          </aside>
        </div>
      </main>

      <KybVerificationDrawer
        open={kybDrawerOpen}
        onClose={() => setKybDrawerOpen(false)}
        profile={profile}
        onProfileUpdated={onProfileUpdated}
      />
    </div>
  );
}
