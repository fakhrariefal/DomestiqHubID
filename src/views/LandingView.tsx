import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  Factory,
  Landmark,
  Menu,
  Scale,
  ShieldCheck,
  Truck,
  Warehouse,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ECOSYSTEM_PARTNERS } from '../data/ecosystem';
import type {
  LockedSimulation,
  PartnerRole,
  ProductCategory,
} from '../types/dhid';
import {
  calculateProfitSimulation,
  formatIdr,
  PRODUCT_CATEGORY_SPECS,
  TRADITIONAL_FACTORY_CAPEX_IDR,
} from '../utils/profitSimulator';

interface LandingViewProps {
  onOpenAuth: (options: {
    mode: 'login' | 'signup';
    role?: PartnerRole;
    lockedSimulation?: LockedSimulation | null;
  }) => void;
}

const CATEGORY_ORDER: ProductCategory[] = [
  'skincare_serum',
  'collagen_drink',
  'smart_iot',
  'apparel',
];

const QUANTITY_PRESETS = [50, 250, 500, 1000];

function renderRoleIcon(role: PartnerRole) {
  const cls = 'w-5 h-5 text-[#059669] shrink-0';
  switch (role) {
    case 'entrepreneur':
      return <Building2 className={cls} aria-hidden="true" />;
    case 'factory':
      return <Factory className={cls} aria-hidden="true" />;
    case 'warehouse':
      return <Warehouse className={cls} aria-hidden="true" />;
    case 'logistics':
      return <Truck className={cls} aria-hidden="true" />;
    case 'legal':
      return <Scale className={cls} aria-hidden="true" />;
    case 'investor':
      return <Landmark className={cls} aria-hidden="true" />;
  }
}

export function LandingView({ onOpenAuth }: LandingViewProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<ProductCategory>('skincare_serum');
  const [quantity, setQuantity] = useState<number>(100);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const simulation = useMemo(
    () => calculateProfitSimulation(selectedCategory, quantity),
    [selectedCategory, quantity]
  );

  const handleLockAndRegister = () => {
    const locked: LockedSimulation = {
      code: simulation.estimateCode,
      category: simulation.category,
      categoryLabel: simulation.categoryLabel,
      quantity: simulation.quantity,
      initialCapitalIdr: simulation.initialCapitalIdr,
      estimatedNetProfitIdr: simulation.estimatedNetProfitIdr,
      recommendedRetailIdr: simulation.recommendedRetailIdr,
      lockedAtIso: new Date().toISOString(),
    };
    onOpenAuth({
      mode: 'signup',
      role: 'entrepreneur',
      lockedSimulation: locked,
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#beranda"
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] rounded-lg"
          >
            <BrandLogo showSubtitle size="md" />
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#cara-kerja"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Cara Kerja
            </a>
            <a
              href="#simulasi-profit"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Simulasi Profit
            </a>
            <a
              href="#mitra-ekosistem"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              6 Mitra Ekosistem
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth({ mode: 'login' })}
              className="px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth({ mode: 'signup', role: 'entrepreneur' })}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Daftar Gratis
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]"
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
            <nav aria-label="Navigasi seluler" className="flex flex-col gap-2">
              <a
                href="#cara-kerja"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-sm font-medium text-slate-700 hover:text-[#0F172A]"
              >
                Cara Kerja
              </a>
              <a
                href="#simulasi-profit"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-sm font-medium text-slate-700 hover:text-[#0F172A]"
              >
                Simulasi Profit
              </a>
              <a
                href="#mitra-ekosistem"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-sm font-medium text-slate-700 hover:text-[#0F172A]"
              >
                6 Mitra Ekosistem
              </a>
            </nav>
            <div className="pt-2 border-t border-slate-100 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth({ mode: 'login' });
                }}
                className="flex-1 py-2.5 text-sm font-semibold text-[#0F172A] border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth({ mode: 'signup', role: 'entrepreneur' });
                }}
                className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg"
              >
                Daftar Gratis
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Split Hero + Live Profit Simulator */}
        <section
          id="beranda"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left Column: Value Proposition & CapEx Comparison */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-7">
              <div className="space-y-4">
                <p className="text-xs font-semibold tracking-wide text-[#059669]">
                  PT Domestiq Hub Indonesia · Platform Manufaktur Terdistribusi
                </p>
                <h1
                  className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-[#0F172A] leading-[1.15]"
                  style={{ textWrap: 'balance' }}
                >
                  Wujudkan Brand Produk Fisik &amp; Digital Tanpa Pabrik Sendiri
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                  Orkestrasi produksi end-to-end bagi entrepreneur dan perusahaan: dari formulasi
                  produk, pengurusan legalitas resmi, produksi micro-factory tersertifikasi, hingga
                  distribusi gudang nasional.
                </p>
              </div>

              {/* Clean unboxed proof metadata */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-slate-700 border-y border-slate-200 py-3.5">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                  MOQ Mulai 10–50 Pcs
                </span>
                <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                  BPOM / HAKI Terjamin
                </span>
                <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                  100% Bank Escrow
                </span>
              </div>

              {/* CapEx Comparison Card (flat hairline split, zero nested card borders) */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/70">
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    Perbandingan Belanja Modal (CapEx)
                  </h2>
                  <span className="text-xs font-mono-tabular text-slate-500">
                    Efisiensi Biaya Awal
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">
                      Bangun Pabrik Mandiri
                    </p>
                    <p className="mt-1 text-xl font-bold text-slate-700 font-mono-tabular">
                      ~{formatIdr(TRADITIONAL_FACTORY_CAPEX_IDR)}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                      Sewa bangunan, pembelian mesin, izin industri, dan beban gaji tetap bulanan.
                    </p>
                  </div>

                  <div className="p-5 bg-emerald-50/40">
                    <p className="text-xs font-semibold text-[#059669]">
                      Ekosistem DomestiqHubID
                    </p>
                    <p className="mt-1 text-xl font-bold text-[#0F172A] font-mono-tabular">
                      Mulai Rp 3.500.000
                    </p>
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                      Produksi sesuai batch permintaan, akses micro-factory siap pakai &amp; escrow
                      aman.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Profit Simulator */}
            <div
              id="simulasi-profit"
              className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-7"
            >
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <h2 className="text-lg font-bold text-[#0F172A]">
                    Simulasi Modal &amp; Profit
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hitung estimasi kebutuhan modal batch pertama dan proyeksi margin usaha Anda.
                  </p>
                </div>
                <span className="text-xs font-mono-tabular font-medium text-slate-600 shrink-0">
                  {simulation.estimateCode}
                </span>
              </div>

              {/* Product Category Tabs */}
              <div className="mt-5">
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Pilih Kategori Produk
                </label>
                <div
                  role="tablist"
                  aria-label="Kategori produk simulasi"
                  className="grid grid-cols-2 gap-2.5"
                >
                  {CATEGORY_ORDER.map((categoryKey) => {
                    const spec = PRODUCT_CATEGORY_SPECS[categoryKey];
                    const isActive = selectedCategory === categoryKey;
                    return (
                      <button
                        key={categoryKey}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setSelectedCategory(categoryKey)}
                        className={`px-3.5 py-2.5 text-xs font-semibold rounded-lg border text-left transition-colors ${
                          isActive
                            ? 'bg-[#0F172A] text-white border-[#0F172A]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <span className="block whitespace-nowrap">{spec.label}</span>
                        <span
                          className={`block text-[11px] font-normal mt-0.5 whitespace-nowrap ${
                            isActive ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {spec.unitLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity Slider & Presets */}
              <div className="mt-6">
                <div className="flex items-center justify-between gap-4 mb-2">
                  <label
                    htmlFor="simulator-qty-range"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Kuantitas Batch Produksi (50–1.000 pcs)
                  </label>
                  <span className="text-sm font-bold font-mono-tabular text-[#0F172A]">
                    {simulation.quantity.toLocaleString('id-ID')} pcs
                  </span>
                </div>

                <input
                  id="simulator-qty-range"
                  type="range"
                  min={50}
                  max={1000}
                  step={10}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="dhid-slider"
                />

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  {QUANTITY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setQuantity(preset)}
                      className={`flex-1 py-1.5 text-xs font-mono-tabular font-medium rounded-md border transition-colors ${
                        quantity === preset
                          ? 'border-[#059669] bg-emerald-50 text-[#059669]'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {preset.toLocaleString('id-ID')} pcs
                    </button>
                  ))}
                </div>
              </div>

              {/* Financial Output Table */}
              <div className="mt-6 pt-5 border-t border-slate-200 space-y-3">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Estimasi Modal Awal</p>
                    <p
                      data-testid="sim-initial-capital"
                      className="text-xl font-bold font-mono-tabular text-[#0F172A] mt-0.5"
                    >
                      {formatIdr(simulation.initialCapitalIdr)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Termasuk produksi &amp; setup legalitas
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Estimasi Profit Bersih</p>
                    <p
                      data-testid="sim-net-profit"
                      className="text-xl font-bold font-mono-tabular text-[#059669] mt-0.5"
                    >
                      {formatIdr(simulation.estimatedNetProfitIdr)}
                    </p>
                    <p className="text-[11px] text-slate-600 font-mono-tabular mt-0.5">
                      Margin bersih ~{simulation.netMarginPercent}%
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">HPP / Unit</span>
                    <span className="font-mono-tabular font-semibold text-[#0F172A]">
                      {formatIdr(simulation.unitCostIdr)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Rekomendasi HET</span>
                    <span className="font-mono-tabular font-semibold text-[#0F172A]">
                      {formatIdr(simulation.recommendedRetailIdr)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Proyeksi Omzet</span>
                    <span className="font-mono-tabular font-semibold text-[#0F172A]">
                      {formatIdr(simulation.projectedRevenueIdr)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={handleLockAndRegister}
                  className="w-full py-3 px-5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <span>Kunci Estimasi &amp; Daftar</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <p className="mt-2.5 text-[11px] text-slate-500 text-center">
                  Estimasi bersifat indikatif dan akan dikunci dengan kode{' '}
                  <span className="font-mono-tabular text-slate-700">
                    {simulation.estimateCode}
                  </span>{' '}
                  saat pembuatan akun.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Cara Kerja Section */}
        <section
          id="cara-kerja"
          className="border-y border-slate-200 bg-white py-14 lg:py-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-semibold text-[#059669]">Cara Kerja</p>
              <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
                Dari Konsep Produk ke Distribusi Nasional dalam Satu Alur
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6">
                <div className="h-full min-h-[260px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative">
                  {!heroImgFailed ? (
                    <img
                      src="/src/assets/images/hero_manufacturing_hub_1796112139183.jpg"
                      alt="Fasilitas micro-factory terstandarisasi dan pusat logistik DomestiqHubID di Indonesia"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full min-h-[260px] flex flex-col items-center justify-center p-8 text-center bg-slate-50">
                      <Factory
                        className="w-10 h-10 text-[#059669] mb-3"
                        aria-hidden="true"
                      />
                      <p className="text-sm font-semibold text-[#0F172A]">
                        Jaringan Micro-Factory &amp; Gudang Hub DomestiqHubID
                      </p>
                      <p className="text-xs text-slate-500 mt-1 max-w-xs">
                        Fasilitas produksi terkurasi dengan pengawasan mutu dan pemenuhan standar
                        BPOM/CPKB.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-6 flex flex-col justify-between gap-6">
                <div className="pb-6 border-b border-slate-200">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    01. Formulasi &amp; Penguncian Bank Escrow
                  </p>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Kunci spesifikasi produk dan kuantitas MOQ kecil Anda. Dana ditempatkan aman di
                    rekening Bank Escrow dan hanya dicairkan bertahap sesuai pencapaian milestone
                    produksi.
                  </p>
                </div>

                <div className="pb-6 border-b border-slate-200">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    02. Produksi Micro-Factory &amp; Legalitas Paralel
                  </p>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Order dialokasikan ke pabrik mitra tersertifikasi sementara notaris dan konsultan
                    legal memproses pendaftaran merek HAKI, NIB, Halal, hingga BPOM secara paralel.
                  </p>
                </div>

                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    03. Gudang Hub Regional &amp; Orkestrasi Logistik
                  </p>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Produk jadi yang lolos inspeksi mutu dikirim ke gudang hub strategis untuk
                    pemenuhan order marketplace, distribusi B2B, atau pengiriman ekspor.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6 Ecosystem Partner Cards */}
        <section
          id="mitra-ekosistem"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#059669]">
                6 Mitra Ekosistem
              </p>
              <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
                Pilih Peran Anda dalam Ekosistem DomestiqHubID
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-md">
              Setiap mitra mendapatkan ruang kerja khusus sesuai peran operasional dan legalitas di
              platform.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {ECOSYSTEM_PARTNERS.map((partner) => (
              <article
                key={partner.role}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center">
                      {renderRoleIcon(partner.role)}
                    </div>
                    <span className="text-xs font-mono-tabular text-slate-500">
                      {partner.codePrefix}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#0F172A]">
                    {partner.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {partner.summary}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 space-y-4">
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold text-[#0F172A]">Fokus verifikasi: </span>
                    {partner.verificationFocus}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAuth({
                        mode: 'signup',
                        role: partner.role,
                      })
                    }
                    className="w-full py-2.5 px-4 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#059669] hover:text-white hover:border-[#059669] text-[#0F172A] text-xs font-semibold inline-flex items-center justify-between transition-colors"
                  >
                    <span>{partner.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      {/* Quiet Enterprise Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <BrandLogo showSubtitle size="sm" />
            <p className="mt-2 text-xs text-slate-500">
              Jakarta Selatan, DKI Jakarta, Indonesia · Orkestrasi Manufaktur &amp; Supply Chain
              Finance
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-500">
            <a href="#cara-kerja" className="hover:text-[#0F172A]">
              Cara Kerja
            </a>
            <a href="#simulasi-profit" className="hover:text-[#0F172A]">
              Simulasi Profit
            </a>
            <a href="#mitra-ekosistem" className="hover:text-[#0F172A]">
              Mitra Ekosistem
            </a>
            <span>© 2026 PT Domestiq Hub Indonesia</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
