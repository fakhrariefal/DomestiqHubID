import { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  LogOut,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { KybVerificationDrawer } from '../../components/KybVerificationDrawer';
import { updateSubSpkStageInDb } from '../../lib/supabase';
import type { SubSpk, UserProfile } from '../../types/dhid';
import { formatIdr } from '../../utils/profitSimulator';
import {
  advanceFactorySpkStage,
  calculateFactoryGiroBalance,
} from '../../utils/workspaceLogic';

interface FactoryWorkspaceProps {
  profile: UserProfile;
  onProfileUpdated: (updated: UserProfile) => void;
  onSignOut: () => void;
}

export function FactoryWorkspace({
  profile,
  onProfileUpdated,
  onSignOut,
}: FactoryWorkspaceProps) {
  const [kybDrawerOpen, setKybDrawerOpen] = useState(false);
  const [photoNames, setPhotoNames] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const [spks, setSpks] = useState<SubSpk[]>([
    {
      spk_code: 'DHID-SPK-882',
      master_order_code: 'DHID-ORD-2026-882',
      category: 'kosmetik',
      category_label: 'Kosmetik',
      masked_title: 'Formulasi Serum Wajah 20ml (Batch #882)',
      spec_summary:
        'Botol kaca pipet frosted · 250 pcs · Standar CPKB · Kemasan karton siap tempel label hub',
      quantity: 250,
      unit_price_idr: 42_000,
      total_spk_idr: 10_500_000,
      stage: 'pending_nda',
      created_at: '2026-11-30T08:00:00Z',
    },
    {
      spk_code: 'DHID-SPK-889',
      master_order_code: 'DHID-ORD-2026-889',
      category: 'fnb',
      category_label: 'F&B',
      masked_title: 'Minuman Serbuk Collagen Sachet (Batch #889)',
      spec_summary:
        'Box isi 15 sachet @15gr · 400 box · Aluminium foil seal · Halal BPJPH',
      quantity: 400,
      unit_price_idr: 35_000,
      total_spk_idr: 14_000_000,
      stage: 'dp_50_drawn',
      created_at: '2026-11-29T10:00:00Z',
    },
  ]);

  const kurScore = 865;
  const baseGiroBalance = 12_500_000;
  const giroBalance = useMemo(
    () => calculateFactoryGiroBalance(baseGiroBalance, spks),
    [spks]
  );

  const kybVerified = profile.kyb_status === 'verified';

  const isPreview = profile.id.startsWith('preview-');

  const handleTapNdaDp50 = async (spkCode: string) => {
    setFeedback(null);
    const target = spks.find((s) => s.spk_code === spkCode);
    if (!target) return;

    const updated = advanceFactorySpkStage(target, 'approve_nda_dp50');
    setSpks((prev) => prev.map((s) => (s.spk_code === spkCode ? updated : s)));
    await updateSubSpkStageInDb(spkCode, updated.stage, undefined, isPreview);
    setFeedback(
      `${spkCode}: NDA disetujui. Dana DP Bahan Baku 50% (${formatIdr(
        Math.round(target.total_spk_idr * 0.5)
      )}) dicairkan ke Giro Bisnis.`
    );
  };

  const handleTapPhotoShip30 = async (spkCode: string) => {
    setFeedback(null);
    const target = spks.find((s) => s.spk_code === spkCode);
    if (!target) return;

    const photoRef = photoNames[spkCode] || `qc-workshop-${spkCode}.jpg`;
    const updated = advanceFactorySpkStage(target, 'upload_photo_ship_30', photoRef);
    setSpks((prev) => prev.map((s) => (s.spk_code === spkCode ? updated : s)));
    await updateSubSpkStageInDb(
      spkCode,
      updated.stage,
      {
        production_photo_ref: updated.production_photo_ref,
        seal_code: updated.seal_code,
      },
      isPreview
    );
    setFeedback(
      `${spkCode}: Foto produksi terunggah & dikirim ke Gudang Hub (${updated.seal_code}). Pencairan 30% (${formatIdr(
        Math.round(target.total_spk_idr * 0.3)
      )}) masuk ke Giro Bisnis.`
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* High-Contrast Mobile-First Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0F172A] text-white border-b border-slate-800">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-base font-bold tracking-tight whitespace-nowrap">
              DomestiqHub<span className="text-[#10B981]">ID</span>
            </span>
            <span className="hidden sm:inline text-xs text-slate-400 truncate">
              · Terminal Operator Micro-Factory
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setKybDrawerOpen(true)}
              data-testid="factory-kyb-trigger"
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                kybVerified
                  ? 'bg-[#059669] text-white'
                  : 'bg-amber-500 text-[#0F172A]'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{kybVerified ? 'KYB Aktif' : 'Lengkapi KYB'}</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Keluar"
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Centered Mobile-First Operator Terminal */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-6 space-y-5">
        {/* Operator Identity Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#059669]">
              Terminal Produksi UMKM
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
              {profile.brand_name === 'Belum Ada Brand'
                ? profile.full_name
                : profile.brand_name}
            </h1>
          </div>
          <span className="text-xs font-mono-tabular text-slate-500">
            {profile.city_country}
          </span>
        </div>

        {/* KUR Credit Score & Business Giro Balance */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-[#0F172A] text-white rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-300">
                Skor Kredit KUR Bank
              </p>
              <span className="text-xs font-semibold text-[#10B981]">
                Grade A · Layak Ekspansi
              </span>
            </div>
            <p
              data-testid="kur-credit-score"
              className="mt-2 text-3xl font-bold font-mono-tabular"
            >
              {kurScore} <span className="text-base font-normal text-slate-400">/ 900</span>
            </p>
            <div className="mt-3 h-2 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#059669] rounded-full"
                style={{ width: `${Math.round((kurScore / 900) * 100)}%` }}
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <p className="text-xs font-medium text-slate-500">
              Saldo Giro Bisnis (Escrow Cair)
            </p>
            <p
              data-testid="factory-giro-balance"
              className="mt-2 text-2xl sm:text-3xl font-bold font-mono-tabular text-[#059669]"
            >
              {formatIdr(giroBalance)}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Pencairan otomatis bertahap 50% DP · 30% Kirim · 20% Lulus QC
            </p>
          </div>
        </section>

        {feedback && (
          <div
            role="status"
            className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs sm:text-sm text-emerald-950 font-medium"
          >
            <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Masked SPK Cards with Oversized One-Tap Sequential Buttons */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0F172A]">
              Daftar SPK Produksi (Identitas Klien Terproteksi)
            </h2>
            <span className="text-xs font-mono-tabular text-slate-500">
              {spks.length} SPK
            </span>
          </div>

          {spks.map((spk) => (
            <article
              key={spk.spk_code}
              data-testid={`spk-card-${spk.spk_code}`}
              className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
            >
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono-tabular text-slate-500">
                    <span className="font-bold text-[#0F172A] whitespace-nowrap">
                      {spk.spk_code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                      Identitas Klien Disamarkan (NDA)
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-lg font-bold text-[#0F172A]">
                    {spk.masked_title}
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">
                    {spk.spec_summary}
                  </p>
                </div>

                <div className="sm:text-right shrink-0 flex sm:block items-baseline justify-between gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                  <p className="text-xs text-slate-500">Nilai Kontrak</p>
                  <div className="sm:mt-0.5 text-right">
                    <p className="text-base sm:text-lg font-bold font-mono-tabular text-[#0F172A] whitespace-nowrap">
                      {formatIdr(spk.total_spk_idr)}
                    </p>
                    <p className="text-xs font-mono-tabular text-slate-500">
                      {spk.quantity} unit
                    </p>
                  </div>
                </div>
              </div>

              {/* 3-Step Sequential One-Tap Terminal Controls */}
              <div className="space-y-3">
                {/* Step 1: Setujui NDA & Tarik DP 50% */}
                <button
                  type="button"
                  disabled={spk.stage !== 'pending_nda'}
                  onClick={() => handleTapNdaDp50(spk.spk_code)}
                  className={`w-full min-h-[54px] px-5 py-3.5 rounded-xl text-sm font-bold flex items-center justify-between gap-3 transition-colors ${
                    spk.stage === 'pending_nda'
                      ? 'bg-[#059669] hover:bg-[#047857] text-white'
                      : 'bg-emerald-50 text-[#059669] border border-emerald-200 cursor-default'
                  }`}
                >
                  <span className="text-left">
                    1. Setujui NDA &amp; Tarik DP Bahan Baku 50%
                  </span>
                  <span className="font-mono-tabular text-xs shrink-0">
                    {spk.stage === 'pending_nda'
                      ? formatIdr(Math.round(spk.total_spk_idr * 0.5))
                      : 'Sudah Cair'}
                  </span>
                </button>

                {/* Step 2: Upload Foto Produksi & Kirim ke Gudang Hub (Cairkan 30%) */}
                <div className="space-y-2">
                  {spk.stage === 'dp_50_drawn' && (
                    <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-700 cursor-pointer hover:bg-slate-100">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <Camera className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                        <span>
                          {photoNames[spk.spk_code]
                            ? `Foto Siap: ${photoNames[spk.spk_code]}`
                            : 'Pilih Foto Hasil Produksi (Opsional untuk Uji Cepat)'}
                        </span>
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const name = e.target.files?.[0]?.name;
                          if (name) {
                            setPhotoNames((prev) => ({
                              ...prev,
                              [spk.spk_code]: name,
                            }));
                          }
                        }}
                      />
                    </label>
                  )}

                  <button
                    type="button"
                    disabled={spk.stage !== 'dp_50_drawn'}
                    onClick={() => handleTapPhotoShip30(spk.spk_code)}
                    className={`w-full min-h-[54px] px-5 py-3.5 rounded-xl text-sm font-bold flex items-center justify-between gap-3 transition-colors ${
                      spk.stage === 'dp_50_drawn'
                        ? 'bg-[#0F172A] hover:bg-slate-800 text-white'
                        : spk.stage === 'pending_nda'
                        ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                        : 'bg-emerald-50 text-[#059669] border border-emerald-200 cursor-default'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 text-left">
                      <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        2. Upload Foto Produksi &amp; Kirim ke Gudang Hub (Cairkan 30%)
                      </span>
                    </span>
                    <span className="font-mono-tabular text-xs shrink-0">
                      {spk.stage === 'hub_shipped_30' || spk.stage === 'qc_passed_20'
                        ? 'Sudah Cair'
                        : formatIdr(Math.round(spk.total_spk_idr * 0.3))}
                    </span>
                  </button>
                </div>

                {/* Step 3: Status Holdback 20% */}
                <div
                  className={`w-full min-h-[54px] px-5 py-3.5 rounded-xl text-sm font-semibold flex items-center justify-between gap-3 border ${
                    spk.stage === 'qc_passed_20'
                      ? 'bg-emerald-50 border-emerald-200 text-[#059669]'
                      : spk.stage === 'hub_shipped_30'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      3. Status Holdback 20% (Menunggu Lulus QC Hub)
                    </span>
                  </span>
                  <span className="font-mono-tabular text-xs shrink-0">
                    {spk.stage === 'qc_passed_20'
                      ? 'Lunas 20%'
                      : formatIdr(Math.round(spk.total_spk_idr * 0.2))}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </section>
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
