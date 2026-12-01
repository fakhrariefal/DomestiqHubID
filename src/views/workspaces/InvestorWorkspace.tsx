import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Building2,
  Calculator,
  CheckCircle2,
  Landmark,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { KybVerificationDrawer } from '../../components/KybVerificationDrawer';
import { recordDealFundingInDb } from '../../lib/supabase';
import type {
  InvestorDeal,
  TaxResidencyMode,
  UserProfile,
} from '../../types/dhid';
import { formatIdr } from '../../utils/profitSimulator';
import { calculateInvestorNetYield } from '../../utils/workspaceLogic';

interface InvestorWorkspaceProps {
  profile: UserProfile;
  onProfileUpdated: (updated: UserProfile) => void;
  onSignOut: () => void;
}

const INITIAL_DEALS: InvestorDeal[] = [
  {
    deal_code: 'DHID-DEAL-PO-901',
    title: 'Batch PO Ekspor Kosmetik Serum ke Singapura (CIF)',
    deal_type: 'Escrow-Backed PO Batch',
    corridor_or_sector: 'Escrow Bank Tier-1 · Ekspor SGSIN',
    target_amount_idr: 500_000_000,
    funded_amount_idr: 325_000_000,
    gross_annual_yield_pct: 14.5,
    tenor_days: 90,
    escrow_bank: 'Bank Mandiri Escrow',
    collateral_summary: 'Lock Escrow Pembeli + Stok Terinspeksi Hub Jababeka',
  },
  {
    deal_code: 'DHID-DEAL-CAPEX-402',
    title: 'Pembiayaan Mesin Filling & Emulsifier UMKM Bekasi',
    deal_type: 'UMKM Machine CapEx',
    corridor_or_sector: 'Skema KUR / Leasing Produktif · Skor Kredit 865/900',
    target_amount_idr: 750_000_000,
    funded_amount_idr: 450_000_000,
    gross_annual_yield_pct: 16.0,
    tenor_days: 180,
    escrow_bank: 'BCA Custody Escrow',
    collateral_summary: 'Fidusia Mesin Produksi + Pemotongan Otomatis Settlement SPK',
  },
  {
    deal_code: 'DHID-DEAL-PO-915',
    title: 'Batch PO Apparel & Smart IoT Retail Nasional',
    deal_type: 'Escrow-Backed PO Batch',
    corridor_or_sector: 'Distribusi Hub Jakarta & Surabaya',
    target_amount_idr: 400_000_000,
    funded_amount_idr: 180_000_000,
    gross_annual_yield_pct: 13.8,
    tenor_days: 60,
    escrow_bank: 'BNI Escrow Terpisah',
    collateral_summary: 'PO Terverifikasi + Sertifikat HAKI & Izin Edar Terbuka',
  },
];

export function InvestorWorkspace({
  profile,
  onProfileUpdated,
  onSignOut,
}: InvestorWorkspaceProps) {
  const [kybDrawerOpen, setKybDrawerOpen] = useState(false);
  const [taxResidency, setTaxResidency] =
    useState<TaxResidencyMode>('domestic_npwp');
  const [hasDgtForm, setHasDgtForm] = useState(false);
  const [dgtFileRef, setDgtFileRef] = useState<string>('');
  const [baseAumIdr, setBaseAumIdr] = useState<number>(1_250_000_000);
  const [deals, setDeals] = useState<InvestorDeal[]>(INITIAL_DEALS);
  const [trancheInputs, setTrancheInputs] = useState<Record<string, number>>({
    'DHID-DEAL-PO-901': 50_000_000,
    'DHID-DEAL-CAPEX-402': 100_000_000,
    'DHID-DEAL-PO-915': 50_000_000,
  });
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const isKybVerified = profile.kyb_status === 'verified';
  const isPreview = profile.id.startsWith('preview-');

  const portfolioProjection = useMemo(() => {
    return calculateInvestorNetYield({
      principalIdr: baseAumIdr,
      grossAnnualRatePct: 14.8,
      tenorDays: 365,
      residency: taxResidency,
      hasDgtForm,
    });
  }, [baseAumIdr, taxResidency, hasDgtForm]);

  const handleFundDeal = async (dealCode: string) => {
    setFeedback(null);
    if (!isKybVerified) {
      setFeedback({
        type: 'error',
        text: 'Selesaikan verifikasi KYC/UBO & Rekening Sumber Dana Closed-Loop terlebih dahulu sebelum komitmen pendanaan.',
      });
      return;
    }

    const deal = deals.find((d) => d.deal_code === dealCode);
    if (!deal) return;

    const remaining = Math.max(0, deal.target_amount_idr - deal.funded_amount_idr);
    const requested = trancheInputs[dealCode] ?? 50_000_000;
    const commitAmount = Math.min(remaining, Math.max(10_000_000, requested));

    if (remaining <= 0) {
      setFeedback({
        type: 'error',
        text: `Penawaran ${dealCode} telah terpenuhi 100%.`,
      });
      return;
    }

    await recordDealFundingInDb(dealCode, profile.id, commitAmount, isPreview);

    setDeals((prev) =>
      prev.map((d) =>
        d.deal_code === dealCode
          ? { ...d, funded_amount_idr: d.funded_amount_idr + commitAmount }
          : d
      )
    );
    setBaseAumIdr((prev) => prev + commitAmount);
    setFeedback({
      type: 'success',
      text: `Komitmen ${formatIdr(commitAmount)} pada ${dealCode} berhasil dikunci melalui ${deal.escrow_bank} (Closed-Loop Settlement).`,
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Private Banking Header */}
      <header className="bg-[#0F172A] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5 text-[#10B981]" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs font-mono-tabular text-slate-400">
                <span>DomestiqHubID</span>
                <span>·</span>
                <span>Private Banking &amp; Escrow Deal Room</span>
              </div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                {profile.brand_name}
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                Pemodal: {profile.full_name} · Closed-Loop Escrow · UBO/OFAC Monitored
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setKybDrawerOpen(true)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                isKybVerified
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-400/50 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
              }`}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>
                {isKybVerified
                  ? 'KYC & UBO/OFAC Terverifikasi'
                  : 'Lengkapi KYC & Rekening Closed-Loop'}
              </span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Executive KPI Cards */}
        <section
          aria-label="Ringkasan Portofolio Pemodal"
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              Total Dana Dikelola (Portfolio AUM)
            </p>
            <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-[#0F172A]">
              {formatIdr(baseAumIdr)}
            </p>
            <p className="mt-1.5 text-xs text-[#059669] font-semibold">
              100% Terlindung Rekening Escrow Bank Tier-1
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              Imbal Hasil Bersih (Net Yield p.a.)
            </p>
            <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-[#059669]">
              {portfolioProjection.effectiveNetAnnualYieldPct.toFixed(2)}%
            </p>
            <p className="mt-1.5 text-xs font-mono-tabular text-slate-600">
              Estimasi Net / Tahun: {formatIdr(portfolioProjection.netReturnIdr)}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              Tarif Pajak Pemotongan Berlaku
            </p>
            <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-[#0F172A]">
              {portfolioProjection.taxRatePercent}%
            </p>
            <p className="mt-1.5 text-xs text-slate-600">
              {taxResidency === 'domestic_npwp'
                ? 'Domestik NPWP · PPh Final'
                : hasDgtForm
                ? 'Asing Non-Resident · Tax Treaty (DGT Form)'
                : 'Asing Non-Resident · PPh Pasal 26 Standar'}
            </p>
          </div>
        </section>

        {/* Tax Residency Switcher & Calculator */}
        <section
          aria-label="Kalkulator Pajak & Domisili Pemodal"
          className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
        >
          <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Calculator className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Switcher Domisili Pajak &amp; DGT Tax Treaty
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Pilih status residensi pajak untuk menghitung pemotongan otomatis dan
                  imbal hasil bersih seluruh penawaran di Deal Room.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTaxResidency('domestic_npwp')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  taxResidency === 'domestic_npwp'
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Domestik NPWP (15%)
              </button>
              <button
                type="button"
                onClick={() => setTaxResidency('foreign_non_resident')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  taxResidency === 'foreign_non_resident'
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Asing Non-Resident: PPh 26 (20%)
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 bg-slate-50/70">
            {taxResidency === 'foreign_non_resident' ? (
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasDgtForm}
                    onChange={(e) => setHasDgtForm(e.target.checked)}
                    className="rounded border-slate-300 text-[#059669]"
                  />
                  <span>Upload DGT Form (Tax Treaty 10%)</span>
                </label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  aria-label="Unggah dokumen DGT Form"
                  onChange={(e) => {
                    const name = e.target.files?.[0]?.name || 'DGT-Form-Signed.pdf';
                    setDgtFileRef(name);
                    setHasDgtForm(true);
                  }}
                  className="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-300 file:text-xs file:font-semibold file:bg-white file:text-[#0F172A]"
                />
                {dgtFileRef && (
                  <span className="text-xs font-mono-tabular text-[#059669]">
                    Terlampir: {dgtFileRef}
                  </span>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                Pemodal badan/perorangan ber-NPWP Indonesia dikenakan pemotongan PPh Final
                otomatis sebesar <strong className="font-mono-tabular">15%</strong> dari imbal
                hasil bruto.
              </p>
            )}

            <div className="text-xs font-mono-tabular text-slate-700">
              Bruto Tahunan:{' '}
              <strong className="text-[#0F172A]">
                {formatIdr(portfolioProjection.grossReturnIdr)}
              </strong>{' '}
              · Pajak:{' '}
              <strong className="text-red-700">
                -{formatIdr(portfolioProjection.taxAmountIdr)}
              </strong>
            </div>
          </div>
        </section>

        {feedback && (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`p-4 rounded-xl border text-xs font-medium flex items-start gap-2.5 ${
              feedback.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-950'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Live Deal Room */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Live Deal Room — Pendanaan PO &amp; CapEx Mesin Terproteksi Escrow
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Seluruh arus kas pengembalian pokok dan imbal hasil dikunci melalui rekening
                sumber dana Closed-Loop.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669]">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Closed-Loop Escrow Verified</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {deals.map((deal) => {
              const progressPct = Math.min(
                100,
                Math.round((deal.funded_amount_idr / deal.target_amount_idr) * 100)
              );
              const remainingIdr = Math.max(
                0,
                deal.target_amount_idr - deal.funded_amount_idr
              );
              const trancheAmount = trancheInputs[deal.deal_code] ?? 50_000_000;
              const dealYield = calculateInvestorNetYield({
                principalIdr: trancheAmount,
                grossAnnualRatePct: deal.gross_annual_yield_pct,
                tenorDays: deal.tenor_days,
                residency: taxResidency,
                hasDgtForm,
              });

              return (
                <article
                  key={deal.deal_code}
                  className="bg-white border border-slate-200 rounded-xl flex flex-col justify-between divide-y divide-slate-200"
                >
                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-mono-tabular font-bold text-slate-500">
                        {deal.deal_code}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        {deal.deal_type}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-[#0F172A] leading-snug">
                      {deal.title}
                    </h3>

                    <p className="text-xs text-slate-600">{deal.corridor_or_sector}</p>

                    <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                      <div>
                        <p className="text-slate-500">Gross p.a.</p>
                        <p className="font-mono-tabular font-bold text-[#0F172A] mt-0.5">
                          {deal.gross_annual_yield_pct.toFixed(1)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Net Yield</p>
                        <p className="font-mono-tabular font-bold text-[#059669] mt-0.5">
                          {dealYield.effectiveNetAnnualYieldPct.toFixed(2)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Tenor</p>
                        <p className="font-mono-tabular font-bold text-[#0F172A] mt-0.5">
                          {deal.tenor_days} Hari
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">Progres Pendanaan</span>
                        <span className="font-mono-tabular font-bold text-[#0F172A]">
                          {progressPct}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-[#059669] transition-all"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-500">
                        <span>Terkumpul {formatIdr(deal.funded_amount_idr)}</span>
                        <span>Target {formatIdr(deal.target_amount_idr)}</span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 pt-1 space-y-1">
                      <p className="flex items-center gap-1.5 font-medium text-[#0F172A]">
                        <Building2 className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                        <span>{deal.escrow_bank}</span>
                      </p>
                      <p className="text-[11px] text-slate-500">{deal.collateral_summary}</p>
                    </div>
                  </div>

                  <div className="p-5 bg-slate-50/70 space-y-3 rounded-b-xl">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor={`tranche-${deal.deal_code}`}
                        className="font-semibold text-slate-700"
                      >
                        Nominal Tranche (IDR)
                      </label>
                      <span className="font-mono-tabular text-[11px] text-[#059669]">
                        Est. Net Tenor: +{formatIdr(dealYield.netReturnIdr)}
                      </span>
                    </div>

                    <select
                      id={`tranche-${deal.deal_code}`}
                      value={trancheAmount}
                      disabled={remainingIdr <= 0}
                      onChange={(e) =>
                        setTrancheInputs((prev) => ({
                          ...prev,
                          [deal.deal_code]: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                    >
                      <option value={25_000_000}>Rp 25.000.000</option>
                      <option value={50_000_000}>Rp 50.000.000</option>
                      <option value={100_000_000}>Rp 100.000.000</option>
                      <option value={250_000_000}>Rp 250.000.000</option>
                    </select>

                    <button
                      type="button"
                      disabled={remainingIdr <= 0}
                      onClick={() => void handleFundDeal(deal.deal_code)}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                    >
                      <Banknote className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {remainingIdr <= 0
                          ? 'Penawaran Terpenuhi 100%'
                          : 'Danai Tranche via Bank Escrow'}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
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
