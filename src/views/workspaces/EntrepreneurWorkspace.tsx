import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Box,
  CheckCircle2,
  ClipboardList,
  Lock,
  LogOut,
  Menu,
  Plus,
  QrCode,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { KybVerificationDrawer } from '../../components/KybVerificationDrawer';
import { createMasterOrderWithSpks } from '../../lib/supabase';
import type {
  ConfiguratorCategory,
  CurrencyCode,
  IncotermType,
  LegalAddonKey,
  LockedSimulation,
  MasterOrder,
  OrderLineItem,
  SubSpk,
  TradeMode,
  UserProfile,
} from '../../types/dhid';
import { formatCurrencyAmount } from '../../utils/profitSimulator';
import {
  calculateConfiguratorTotals,
  CONFIGURATOR_CATEGORIES,
  CONFIGURATOR_CATEGORY_MAP,
  generateEscrowOrderCode,
  generateEscrowVaNumber,
  LEGAL_ADDONS,
} from '../../utils/workspaceLogic';

interface EntrepreneurWorkspaceProps {
  profile: UserProfile;
  lockedSimulation: LockedSimulation | null;
  onProfileUpdated: (updated: UserProfile) => void;
  onSignOut: () => void;
}

type EntrepreneurTab = 'configurator' | 'tracking' | 'vault' | 'warehouse';

export function EntrepreneurWorkspace({
  profile,
  lockedSimulation,
  onProfileUpdated,
  onSignOut,
}: EntrepreneurWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<EntrepreneurTab>('configurator');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [kybDrawerOpen, setKybDrawerOpen] = useState(false);

  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(
    profile.currency || 'IDR'
  );
  const [tradeMode, setTradeMode] = useState<TradeMode>('domestic');
  const [incoterm, setIncoterm] = useState<IncotermType>('FOB');

  // Configurator form state
  const [selectedCat, setSelectedCat] = useState<ConfiguratorCategory>('kosmetik');
  const [draftName, setDraftName] = useState(
    lockedSimulation ? `${lockedSimulation.categoryLabel} Batch Awal` : ''
  );
  const [draftQty, setDraftQty] = useState<number>(
    lockedSimulation?.quantity ?? 100
  );
  const [selectedAddons, setSelectedAddons] = useState<LegalAddonKey[]>([
    'haki_djki',
    'bpom',
  ]);

  const [orderItems, setOrderItems] = useState<OrderLineItem[]>(() => {
    if (!lockedSimulation) {
      return [
        {
          id: 'seed-item-1',
          category: 'kosmetik',
          categoryLabel: 'Kosmetik',
          productName: 'Brightening Serum 20ml',
          quantity: 100,
          unitPriceIdr: 42_000,
          subtotalIdr: 4_200_000,
        },
      ];
    }
    return [
      {
        id: 'locked-sim-1',
        category: 'kosmetik',
        categoryLabel: lockedSimulation.categoryLabel,
        productName: `Rencana ${lockedSimulation.categoryLabel}`,
        quantity: lockedSimulation.quantity,
        unitPriceIdr: Math.round(
          lockedSimulation.initialCapitalIdr / Math.max(1, lockedSimulation.quantity)
        ),
        subtotalIdr: lockedSimulation.initialCapitalIdr,
      },
    ];
  });

  const [orders, setOrders] = useState<MasterOrder[]>([
    {
      order_code: 'DHID-ORD-2026-882',
      user_id: profile.id,
      brand_name:
        profile.brand_name === 'Belum Ada Brand'
          ? profile.full_name
          : profile.brand_name,
      trade_mode: 'domestic',
      currency: 'IDR',
      incoterm: null,
      legal_addons: ['haki_djki', 'bpom'],
      legal_permit_unlocked: true,
      items_subtotal_idr: 10_500_000,
      legal_fee_idr: 4_250_000,
      incoterm_freight_idr: 0,
      total_amount_idr: 14_750_000,
      escrow_va_number: '88081249102831',
      escrow_bank_name: 'Bank Mandiri Escrow',
      status: 'Produksi Berjalan (Termin 1)',
      items: [
        {
          id: 'ord-882-1',
          category: 'kosmetik',
          categoryLabel: 'Kosmetik',
          productName: 'Botanika Niacinamide Serum',
          quantity: 250,
          unitPriceIdr: 42_000,
          subtotalIdr: 10_500_000,
        },
      ],
      created_at: '2026-11-28T09:00:00Z',
    },
  ]);

  const [subSpks, setSubSpks] = useState<SubSpk[]>([
    {
      spk_code: 'DHID-SPK-882',
      master_order_code: 'DHID-ORD-2026-882',
      category: 'kosmetik',
      category_label: 'Kosmetik',
      masked_title: 'Formulasi Serum Kosmetik (Batch #882)',
      spec_summary: 'Botol kaca pipet 20ml · CPKB',
      quantity: 250,
      unit_price_idr: 42_000,
      total_spk_idr: 10_500_000,
      stage: 'dp_50_drawn',
      created_at: '2026-11-28T09:00:00Z',
    },
  ]);

  const [configError, setConfigError] = useState<string | null>(null);
  const [orderFeedback, setOrderFeedback] = useState<string | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const kybVerified = profile.kyb_status === 'verified';
  const activeBrand =
    profile.brand_name === 'Belum Ada Brand'
      ? profile.full_name
      : profile.brand_name;

  const totals = useMemo(
    () =>
      calculateConfiguratorTotals({
        items: orderItems,
        tradeMode,
        incoterm,
        selectedAddons,
      }),
    [orderItems, tradeMode, incoterm, selectedAddons]
  );

  const handleTradeModeChange = (nextMode: TradeMode) => {
    setTradeMode(nextMode);
    if (nextMode === 'domestic') {
      setDisplayCurrency('IDR');
    } else if (displayCurrency === 'IDR') {
      setDisplayCurrency('USD');
      if (!selectedAddons.includes('peb_coo')) {
        setSelectedAddons((prev) => [...prev, 'peb_coo']);
      }
    }
  };

  const handleAddItem = () => {
    setConfigError(null);
    const spec = CONFIGURATOR_CATEGORY_MAP[selectedCat];
    const safeQty = Math.max(spec.moqMin, Math.round(draftQty || spec.moqMin));
    const itemName = draftName.trim() || `${spec.label} Custom Batch`;

    const newItem: OrderLineItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: selectedCat,
      categoryLabel: spec.label,
      productName: itemName,
      quantity: safeQty,
      unitPriceIdr: spec.unitPriceIdr,
      subtotalIdr: safeQty * spec.unitPriceIdr,
    };

    setOrderItems((prev) => [...prev, newItem]);
    setDraftName('');
  };

  const handleRemoveItem = (id: string) => {
    setOrderItems((prev) => prev.filter((item) => item.id !== id));
  };

  const toggleAddon = (addonId: LegalAddonKey) => {
    setSelectedAddons((prev) =>
      prev.includes(addonId)
        ? prev.filter((a) => a !== addonId)
        : [...prev, addonId]
    );
  };

  const handleGenerateEscrowOrder = async () => {
    setConfigError(null);
    setOrderFeedback(null);

    if (!kybVerified) {
      setConfigError(
        'Pembuatan Order & Bank Escrow VA memerlukan verifikasi KYB Tahap 2 terlebih dahulu.'
      );
      setKybDrawerOpen(true);
      return;
    }

    if (orderItems.length === 0) {
      setConfigError('Tambahkan minimal 1 item produk sebelum membuat Bank Escrow VA Order.');
      return;
    }

    setSubmittingOrder(true);
    const orderCode = generateEscrowOrderCode();
    const vaNumber = generateEscrowVaNumber(orderCode);

    const newOrder: MasterOrder = {
      order_code: orderCode,
      user_id: profile.id,
      brand_name: activeBrand,
      trade_mode: tradeMode,
      currency: displayCurrency,
      incoterm: tradeMode === 'export' ? incoterm : null,
      legal_addons: selectedAddons,
      legal_permit_unlocked: false,
      items_subtotal_idr: totals.itemsSubtotalIdr,
      legal_fee_idr: totals.legalFeeIdr,
      incoterm_freight_idr: totals.incotermFreightIdr,
      total_amount_idr: totals.totalAmountIdr,
      escrow_va_number: vaNumber,
      escrow_bank_name: 'Bank Mandiri Escrow',
      status: 'Menunggu Setoran VA Escrow',
      items: orderItems,
      created_at: new Date().toISOString(),
    };

    const generatedSpks: SubSpk[] = orderItems.map((item, idx) => ({
      spk_code: `DHID-SPK-${orderCode.slice(-3)}${idx + 1}`,
      master_order_code: orderCode,
      category: item.category,
      category_label: item.categoryLabel,
      masked_title: `Produksi ${item.categoryLabel} (Batch #${orderCode.slice(-3)}${idx + 1})`,
      spec_summary: `${item.quantity} ${CONFIGURATOR_CATEGORY_MAP[item.category].unitLabel}`,
      quantity: item.quantity,
      unit_price_idr: item.unitPriceIdr,
      total_spk_idr: item.subtotalIdr,
      stage: 'pending_nda',
      created_at: new Date().toISOString(),
    }));

    const dbResult = await createMasterOrderWithSpks(newOrder, generatedSpks);
    setSubmittingOrder(false);

    setOrders((prev) => [newOrder, ...prev]);
    setSubSpks((prev) => [...generatedSpks, ...prev]);
    setOrderItems([]);

    setOrderFeedback(
      dbResult.syncedToDb
        ? `Order ${orderCode} & VA Escrow ${vaNumber} berhasil dibuat dan tersimpan ke Supabase.`
        : `Order ${orderCode} & VA Escrow ${vaNumber} aktif pada sesi ini.`
    );
  };

  const navItems: { id: EntrepreneurTab; label: string; icon: typeof Plus }[] = [
    { id: 'configurator', label: 'Rancang Produk Baru', icon: Plus },
    { id: 'tracking', label: 'Lacak Produksi & QC', icon: ClipboardList },
    { id: 'vault', label: 'Brankas Legalitas & QR', icon: QrCode },
    { id: 'warehouse', label: 'Stok Gudang & Dropship', icon: Box },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200 shrink-0">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center">
          <BrandLogo showSubtitle={false} size="sm" />
        </div>

        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-[11px] font-mono-tabular text-slate-500">
            Brand Owner Workspace
          </p>
          <p className="mt-0.5 text-sm font-bold text-[#0F172A] truncate">
            {activeBrand}
          </p>
          <p className="text-xs text-slate-500 truncate">{profile.city_country}</p>
        </div>

        <nav aria-label="Menu Brand Owner" className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-emerald-50 text-[#059669] font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <p className="font-semibold text-[#0F172A] truncate">{profile.full_name}</p>
          <p className="font-mono-tabular truncate">{profile.whatsapp}</p>
        </div>
      </aside>

      {/* Mobile Drawer Nav */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between">
              <BrandLogo showSubtitle={false} size="sm" />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Tutup menu"
                className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      activeTab === item.id
                        ? 'bg-emerald-50 text-[#059669] font-semibold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka navigasi"
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0F172A] truncate">
                {activeBrand}
              </p>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                {navItems.find((n) => n.id === activeTab)?.label}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Currency Switcher */}
            <div
              role="group"
              aria-label="Pilih mata uang"
              className="hidden sm:inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200"
            >
              {(['IDR', 'USD', 'SGD'] as CurrencyCode[]).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => setDisplayCurrency(curr)}
                  className={`px-2.5 py-1 text-xs font-mono-tabular font-semibold rounded-md transition-colors ${
                    displayCurrency === curr
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-slate-500 hover:text-[#0F172A]'
                  }`}
                >
                  {curr}
                </button>
              ))}
            </div>

            {/* KYB Status Indicator */}
            <button
              type="button"
              onClick={() => setKybDrawerOpen(true)}
              data-testid="kyb-status-trigger"
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                kybVerified
                  ? 'bg-emerald-50 border-emerald-200 text-[#059669]'
                  : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
              }`}
            >
              {kybVerified ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {kybVerified ? 'KYB Terverifikasi' : 'Verifikasi KYB'}
              </span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* TAB 1: PRODUCT CONFIGURATOR */}
          {activeTab === 'configurator' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
                    Rancang Produk Baru &amp; Bank Escrow Order
                  </h1>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Pilih hingga 9 kategori manufaktur, tambahkan layanan legalitas, dan terbitkan
                    Virtual Account Bank Escrow.
                  </p>
                </div>

                {/* Domestic vs Export Toggle */}
                <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start">
                  <button
                    type="button"
                    onClick={() => handleTradeModeChange('domestic')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      tradeMode === 'domestic'
                        ? 'bg-white text-[#0F172A] shadow-sm'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    Domestik (IDR)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTradeModeChange('export')}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      tradeMode === 'export'
                        ? 'bg-white text-[#0F172A] shadow-sm'
                        : 'text-slate-600 hover:text-[#0F172A]'
                    }`}
                  >
                    Ekspor (USD/SGD)
                  </button>
                </div>
              </div>

              {orderFeedback && (
                <div
                  role="status"
                  className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900"
                >
                  <CheckCircle2
                    className="w-4 h-4 text-[#059669] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{orderFeedback}</span>
                </div>
              )}

              {configError && (
                <div
                  role="alert"
                  className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start justify-between gap-3 text-xs text-red-800"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{configError}</span>
                  </div>
                  {!kybVerified && (
                    <button
                      type="button"
                      onClick={() => setKybDrawerOpen(true)}
                      className="px-3 py-1 rounded-md bg-red-700 text-white font-semibold whitespace-nowrap"
                    >
                      Buka KYB
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left 7 cols: 9-Category Visual Grid + Item Composer + Legal Add-ons */}
                <div className="lg:col-span-7 space-y-6">
                  {/* 9 Categories Visual Grid */}
                  <section className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="text-sm font-bold text-[#0F172A] mb-3">
                      1. Pilih Kategori Manufaktur (9 Lini Tersedia)
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {CONFIGURATOR_CATEGORIES.map((cat) => {
                        const isSelected = selectedCat === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setSelectedCat(cat.id);
                              setDraftQty((q) => Math.max(cat.moqMin, q));
                            }}
                            className={`p-3 rounded-lg border text-left transition-colors ${
                              isSelected
                                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                                : 'bg-slate-50 text-[#0F172A] border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold">{cat.label}</span>
                              <span
                                className={`text-[11px] font-mono-tabular ${
                                  isSelected ? 'text-emerald-300' : 'text-slate-500'
                                }`}
                              >
                                MOQ {cat.moqMin}
                              </span>
                            </div>
                            <p
                              className={`mt-1 text-[11px] leading-snug ${
                                isSelected ? 'text-slate-300' : 'text-slate-500'
                              }`}
                            >
                              {cat.highlight}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    {/* Add Item Controls */}
                    <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-6">
                        <label
                          htmlFor="cfg-item-name"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Nama SKU / Varian Produk
                        </label>
                        <input
                          id="cfg-item-name"
                          type="text"
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          placeholder={`Contoh: ${CONFIGURATOR_CATEGORY_MAP[selectedCat].label} Seri A`}
                          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label
                          htmlFor="cfg-item-qty"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Qty ({CONFIGURATOR_CATEGORY_MAP[selectedCat].unitLabel})
                        </label>
                        <input
                          id="cfg-item-qty"
                          type="number"
                          min={CONFIGURATOR_CATEGORY_MAP[selectedCat].moqMin}
                          value={draftQty}
                          onChange={(e) => setDraftQty(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <button
                          type="button"
                          onClick={handleAddItem}
                          className="w-full py-2.5 px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          <span>Tambah Item</span>
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* Export Incoterms & Legal Add-ons */}
                  <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    {tradeMode === 'export' && (
                      <div className="pb-4 border-b border-slate-200">
                        <p className="text-xs font-bold text-[#0F172A] mb-2">
                          Pengaturan Ekspor &amp; Incoterms
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                          {(['FOB', 'CIF'] as IncotermType[]).map((term) => (
                            <button
                              key={term}
                              type="button"
                              onClick={() => setIncoterm(term)}
                              className={`p-3 rounded-lg border text-left transition-colors ${
                                incoterm === term
                                  ? 'border-[#059669] bg-emerald-50/70'
                                  : 'border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              <p className="text-xs font-bold font-mono-tabular text-[#0F172A]">
                                {term}
                              </p>
                              <p className="text-[11px] text-slate-600 mt-0.5">
                                {term === 'FOB'
                                  ? 'Free On Board (Pelabuhan Muat ID)'
                                  : 'Cost, Insurance & Freight ke Tujuan'}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <h2 className="text-sm font-bold text-[#0F172A] mb-3">
                        2. Pilih Add-on Legalitas &amp; Sertifikasi
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {LEGAL_ADDONS.map((addon) => {
                          const checked = selectedAddons.includes(addon.id);
                          return (
                            <label
                              key={addon.id}
                              className={`p-3 rounded-lg border flex items-start gap-2.5 cursor-pointer transition-colors ${
                                checked
                                  ? 'border-[#059669] bg-emerald-50/50'
                                  : 'border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleAddon(addon.id)}
                                className="mt-0.5 rounded border-slate-300 text-[#059669]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-[#0F172A]">
                                    {addon.label}
                                  </span>
                                  <span className="text-[11px] font-mono-tabular text-[#059669] font-semibold">
                                    {formatCurrencyAmount(addon.feeIdr, displayCurrency)}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  {addon.description}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                </div>

                {/* Right 5 cols: Multi-item Draft Cart & Bank Escrow VA Generator */}
                <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Ringkasan Order Multi-Item
                    </h2>
                    <span className="text-xs font-mono-tabular text-slate-500">
                      {orderItems.length} item · {displayCurrency}
                    </span>
                  </div>

                  {orderItems.length === 0 ? (
                    <p className="py-6 text-xs text-slate-500 text-center">
                      Belum ada item di daftar pesanan. Pilih kategori di sebelah kiri untuk
                      menambahkan item.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                      {orderItems.map((item) => (
                        <li
                          key={item.id}
                          className="py-2.5 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0F172A] truncate">
                              {item.productName}
                            </p>
                            <p className="text-slate-500 font-mono-tabular">
                              {item.categoryLabel} · {item.quantity} pcs
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono-tabular font-semibold text-[#0F172A]">
                              {formatCurrencyAmount(item.subtotalIdr, displayCurrency)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.id)}
                              aria-label={`Hapus ${item.productName}`}
                              className="p-1 text-slate-400 hover:text-red-600 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="pt-3 border-t border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Subtotal Produksi</span>
                      <span className="font-mono-tabular font-medium">
                        {formatCurrencyAmount(totals.itemsSubtotalIdr, displayCurrency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">
                        Add-on Legalitas ({selectedAddons.length})
                      </span>
                      <span className="font-mono-tabular font-medium">
                        {formatCurrencyAmount(totals.legalFeeIdr, displayCurrency)}
                      </span>
                    </div>
                    {tradeMode === 'export' && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          Alokasi Ekspor ({incoterm})
                        </span>
                        <span className="font-mono-tabular font-medium">
                          {formatCurrencyAmount(totals.incotermFreightIdr, displayCurrency)}
                        </span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
                      <span className="font-bold text-[#0F172A]">
                        Total Bank Escrow VA
                      </span>
                      <span
                        data-testid="configurator-total"
                        className="text-lg font-bold font-mono-tabular text-[#059669]"
                      >
                        {formatCurrencyAmount(totals.totalAmountIdr, displayCurrency)}
                      </span>
                    </div>
                  </div>

                  {!kybVerified && (
                    <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                      <div className="flex items-start gap-2">
                        <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                        <span>
                          Penerbitan Bank Escrow VA terkunci hingga verifikasi KYB Tahap 2 selesai.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setKybDrawerOpen(true)}
                        className="w-full py-2 px-3 rounded-md bg-amber-700 hover:bg-amber-800 text-white font-semibold"
                      >
                        Lengkapi / Verifikasi KYB Sekarang
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleGenerateEscrowOrder}
                    disabled={submittingOrder || orderItems.length === 0}
                    className={`w-full py-3 px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                      kybVerified
                        ? 'bg-[#059669] hover:bg-[#047857] text-white'
                        : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                    }`}
                  >
                    {!kybVerified && <Lock className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>
                      {submittingOrder
                        ? 'Menerbitkan VA Escrow...'
                        : 'Terbitkan Order & Bank Escrow VA'}
                    </span>
                  </button>
                </aside>
              </div>
            </div>
          )}

          {/* TAB 2: LACAK PRODUKSI & QC */}
          {activeTab === 'tracking' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
                  Lacak Produksi, Sub-SPK &amp; Bank Escrow VA
                </h1>
                <p className="text-sm text-slate-600 mt-0.5">
                  Pantau status pembayaran Virtual Account Escrow serta progres pengerjaan di
                  micro-factory mitra.
                </p>
              </div>

              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Daftar Master Order &amp; Rekening Escrow VA
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                        <th className="py-3 px-4 font-semibold">Kode Order</th>
                        <th className="py-3 px-4 font-semibold">Nomor VA Escrow</th>
                        <th className="py-3 px-4 font-semibold">Mode</th>
                        <th className="py-3 px-4 font-semibold text-right">Total Nilai</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {orders.map((ord) => (
                        <tr key={ord.order_code}>
                          <td className="py-3 px-4 font-mono-tabular text-xs font-semibold">
                            {ord.order_code}
                          </td>
                          <td className="py-3 px-4 font-mono-tabular text-xs">
                            <span className="font-semibold text-[#0F172A]">
                              {ord.escrow_va_number}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {ord.escrow_bank_name}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {ord.trade_mode === 'export'
                              ? `Ekspor (${ord.incoterm ?? 'FOB'})`
                              : 'Domestik'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono-tabular font-semibold">
                            {formatCurrencyAmount(ord.total_amount_idr, displayCurrency)}
                          </td>
                          <td className="py-3 px-4 text-xs font-semibold text-[#059669]">
                            {ord.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Sub-SPK Produksi Aktif ({subSpks.length})
                  </h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {subSpks.map((spk) => (
                    <div
                      key={spk.spk_code}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-mono-tabular font-semibold text-[#0F172A]">
                          {spk.spk_code} · {spk.master_order_code}
                        </p>
                        <p className="text-sm font-semibold text-[#0F172A] mt-0.5">
                          {spk.category_label} ({spk.quantity} pcs)
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#059669]">
                        {spk.stage === 'pending_nda'
                          ? 'Menunggu NDA & DP 50%'
                          : spk.stage === 'dp_50_drawn'
                          ? 'Produksi Berjalan (DP 50% Cair)'
                          : spk.stage === 'hub_shipped_30'
                          ? 'Dikirim ke Hub (30% Cair)'
                          : 'Lulus QC Hub (100% Lunas)'}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: BRANKAS LEGALITAS & QR */}
          {activeTab === 'vault' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
                  Brankas Legalitas &amp; QR Autentikasi Produk
                </h1>
                <p className="text-sm text-slate-600 mt-0.5">
                  Akses sertifikat HAKI DJKI, notifikasi BPOM, sertifikat Halal, serta kode QR
                  ketertelusuran batch produk Anda.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {orders.map((ord) => (
                  <div
                    key={ord.order_code}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex items-start gap-4"
                  >
                    {/* Deterministic inline SVG QR representation */}
                    <div
                      className="w-20 h-20 rounded-lg border border-slate-200 bg-white p-2 shrink-0 flex items-center justify-center"
                      aria-label={`QR Verifikasi ${ord.order_code}`}
                    >
                      <svg viewBox="0 0 24 24" className="w-full h-full text-[#0F172A]">
                        <rect x="2" y="2" width="7" height="7" fill="currentColor" />
                        <rect x="3.5" y="3.5" width="4" height="4" fill="#FFFFFF" />
                        <rect x="4.5" y="4.5" width="2" height="2" fill="currentColor" />
                        <rect x="15" y="2" width="7" height="7" fill="currentColor" />
                        <rect x="16.5" y="3.5" width="4" height="4" fill="#FFFFFF" />
                        <rect x="17.5" y="4.5" width="2" height="2" fill="currentColor" />
                        <rect x="2" y="15" width="7" height="7" fill="currentColor" />
                        <rect x="3.5" y="16.5" width="4" height="4" fill="#FFFFFF" />
                        <rect x="4.5" y="17.5" width="2" height="2" fill="currentColor" />
                        <rect x="11" y="11" width="3" height="3" fill="#059669" />
                        <rect x="15" y="15" width="3" height="3" fill="currentColor" />
                        <rect x="19" y="19" width="3" height="3" fill="currentColor" />
                        <rect x="11" y="4" width="2" height="5" fill="currentColor" />
                        <rect x="15" y="11" width="6" height="2" fill="currentColor" />
                      </svg>
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-xs font-mono-tabular font-semibold text-slate-500">
                        {ord.order_code}
                      </p>
                      <p className="text-sm font-bold text-[#0F172A]">
                        {ord.brand_name}
                      </p>
                      <p className="text-xs text-slate-600">
                        Add-on:{' '}
                        {ord.legal_addons.length > 0
                          ? ord.legal_addons.map((a) => a.toUpperCase()).join(' · ')
                          : 'Standar'}
                      </p>
                      <p
                        className={`text-xs font-semibold ${
                          ord.legal_permit_unlocked
                            ? 'text-[#059669]'
                            : 'text-amber-700'
                        }`}
                      >
                        {ord.legal_permit_unlocked
                          ? 'Izin Edar & Dropship Terbuka'
                          : 'Menunggu Penerbitan Izin Edar'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: STOK GUDANG & DROPSHIP */}
          {activeTab === 'warehouse' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
                  Stok Gudang Hub &amp; Kesiapan Dropship
                </h1>
                <p className="text-sm text-slate-600 mt-0.5">
                  Fitur dropship otomatis terbuka setelah barang lulus QC fisik di Gudang Hub dan
                  izin edar legalitas aktif.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                      <th className="py-3 px-4 font-semibold">Order</th>
                      <th className="py-3 px-4 font-semibold">Izin Edar</th>
                      <th className="py-3 px-4 font-semibold text-right">Estimasi Unit</th>
                      <th className="py-3 px-4 font-semibold">Status Dropship</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((ord) => (
                      <tr key={ord.order_code}>
                        <td className="py-3 px-4 font-mono-tabular text-xs font-semibold">
                          {ord.order_code}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {ord.legal_permit_unlocked ? 'Terbuka' : 'Terkunci'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-tabular">
                          {ord.items.reduce((s, i) => s + i.quantity, 0)} pcs
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          {ord.legal_permit_unlocked ? (
                            <span className="text-[#059669]">Siap Dropship Marketplace</span>
                          ) : (
                            <span className="text-slate-500">
                              Menunggu Lulus QC &amp; Izin Edar
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>

      <KybVerificationDrawer
        open={kybDrawerOpen}
        onClose={() => setKybDrawerOpen(false)}
        profile={profile}
        onProfileUpdated={onProfileUpdated}
      />
    </div>
  );
}
