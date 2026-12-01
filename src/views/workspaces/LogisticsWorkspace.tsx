import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  LogOut,
  PackageCheck,
  QrCode,
  ShieldCheck,
  Ship,
  Truck,
} from 'lucide-react';
import { KybVerificationDrawer } from '../../components/KybVerificationDrawer';
import { settleExportEscrowInDb } from '../../lib/supabase';
import type {
  DropshipWaybillBatchItem,
  ExportFreightBooking,
  FirstMilePickupOrder,
  UserProfile,
} from '../../types/dhid';
import {
  completeFirstMilePickup,
  generateWhiteLabelAwbBatch,
  settleExportBookingWithDocument,
} from '../../utils/workspaceLogic';

interface LogisticsWorkspaceProps {
  profile: UserProfile;
  onProfileUpdated: (updated: UserProfile) => void;
  onSignOut: () => void;
}

type LogisticsDeskTab = 'first_mile' | 'last_mile' | 'export_freight';

const INITIAL_FIRST_MILE_ORDERS: FirstMilePickupOrder[] = [
  {
    log_code: 'DHID-LOG-882',
    spk_code: 'DHID-SPK-882',
    corridor: 'Cibitung · Kawasan Industri → Hub Jababeka 01',
    destination_hub: 'Hub Regional Jababeka 01',
    volume_cbm: 2.4,
    weight_kg: 310,
    dangerous_goods_flag: 'Li-Ion / Flammable',
    expected_seal: 'SEAL-882-ID',
    status: 'Menunggu Pickup',
  },
  {
    log_code: 'DHID-LOG-891',
    spk_code: 'DHID-SPK-891',
    corridor: 'Rungkut Surabaya → Hub Tanjung Perak',
    destination_hub: 'Hub Regional Surabaya 02',
    volume_cbm: 3.8,
    weight_kg: 520,
    dangerous_goods_flag: null,
    expected_seal: 'SEAL-891-ID',
    status: 'Menunggu Pickup',
  },
  {
    log_code: 'DHID-LOG-904',
    spk_code: 'DHID-SPK-904',
    corridor: 'Cimahi Bandung → Hub Jababeka 01',
    destination_hub: 'Hub Regional Jababeka 01',
    volume_cbm: 1.6,
    weight_kg: 185,
    dangerous_goods_flag: 'Aerosol / Alkohol Kosmetik',
    expected_seal: 'SEAL-904-ID',
    status: 'e-POD Terverifikasi di Hub',
    epod_ref: 'epod-DHID-LOG-904.pdf',
  },
];

const INITIAL_DROPSHIP_BATCH: DropshipWaybillBatchItem[] = [
  {
    id: 'ds-1',
    order_code: 'DHID-ORD-2026-411',
    brand_sender: 'Lumina Botanika ID',
    origin_hub: 'Hub Jababeka 01',
    recipient_city: 'Jakarta Selatan',
    courier: 'JNE Express',
    awb_number: null,
    selected: true,
  },
  {
    id: 'ds-2',
    order_code: 'DHID-ORD-2026-412',
    brand_sender: 'Lumina Botanika ID',
    origin_hub: 'Hub Jababeka 01',
    recipient_city: 'Kota Bandung',
    courier: 'SiCepat Best',
    awb_number: null,
    selected: true,
  },
  {
    id: 'ds-3',
    order_code: 'DHID-ORD-2026-419',
    brand_sender: 'Aura Botanica Studio',
    origin_hub: 'Hub Surabaya 02',
    recipient_city: 'Denpasar, Bali',
    courier: 'Anteraja Reguler',
    awb_number: null,
    selected: false,
  },
  {
    id: 'ds-4',
    order_code: 'DHID-ORD-2026-425',
    brand_sender: 'Nusa Smart Tech',
    origin_hub: 'Hub Jababeka 01',
    recipient_city: 'Medan, Sumatera Utara',
    courier: 'JNE Cargo',
    awb_number: 'JNE-WL-408812',
    selected: false,
  },
];

const INITIAL_EXPORT_BOOKINGS: ExportFreightBooking[] = [
  {
    booking_code: 'DHID-EXP-2026-101',
    order_code: 'DHID-ORD-2026-882',
    corridor: 'IDJKT (Tanjung Priok) → SGSIN (Port of Singapore)',
    mode: 'Sea FCL 20ft',
    incoterm: 'CIF',
    peb_ready: true,
    coo_ready: true,
    packing_list_ready: false,
    transport_doc_ref: null,
    escrow_settled: false,
  },
  {
    booking_code: 'DHID-EXP-2026-108',
    order_code: 'DHID-ORD-2026-905',
    corridor: 'CGK (Soekarno-Hatta) → NRT (Tokyo Narita)',
    mode: 'Air Cargo',
    incoterm: 'FOB',
    peb_ready: true,
    coo_ready: false,
    packing_list_ready: true,
    transport_doc_ref: null,
    escrow_settled: false,
  },
];

export function LogisticsWorkspace({
  profile,
  onProfileUpdated,
  onSignOut,
}: LogisticsWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<LogisticsDeskTab>('first_mile');
  const [kybDrawerOpen, setKybDrawerOpen] = useState(false);

  const [firstMileOrders, setFirstMileOrders] = useState<FirstMilePickupOrder[]>(
    INITIAL_FIRST_MILE_ORDERS
  );
  const [sealInputs, setSealInputs] = useState<Record<string, string>>({
    'DHID-LOG-882': '',
    'DHID-LOG-891': '',
  });
  const [epodInputs, setEpodInputs] = useState<Record<string, string>>({});

  const [dropshipItems, setDropshipItems] = useState<DropshipWaybillBatchItem[]>(
    INITIAL_DROPSHIP_BATCH
  );

  const [exportBookings, setExportBookings] = useState<ExportFreightBooking[]>(
    INITIAL_EXPORT_BOOKINGS
  );
  const [blDocInputs, setBlDocInputs] = useState<Record<string, string>>({
    'DHID-EXP-2026-101': 'BL-COSCO-2026-8821',
    'DHID-EXP-2026-108': 'MAWB-126-88492011',
  });

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const isKybVerified = profile.kyb_status === 'verified';
  const isPreview = profile.id.startsWith('preview-');

  const stats = useMemo(() => {
    const pendingFirstMile = firstMileOrders.filter(
      (o) => o.status === 'Menunggu Pickup'
    ).length;
    const issuedAwbs = dropshipItems.filter((d) => Boolean(d.awb_number)).length;
    const settledExports = exportBookings.filter((b) => b.escrow_settled).length;
    const totalVolume = firstMileOrders.reduce((sum, o) => sum + o.volume_cbm, 0);
    return { pendingFirstMile, issuedAwbs, settledExports, totalVolume };
  }, [firstMileOrders, dropshipItems, exportBookings]);

  const handleConfirmFirstMile = (logCode: string) => {
    setFeedback(null);
    const target = firstMileOrders.find((o) => o.log_code === logCode);
    if (!target) return;

    const { updated, error } = completeFirstMilePickup(
      target,
      sealInputs[logCode] ?? '',
      epodInputs[logCode]
    );

    if (error) {
      setFeedback({ type: 'error', text: error });
      return;
    }

    setFirstMileOrders((prev) =>
      prev.map((o) => (o.log_code === logCode ? updated : o))
    );
    setFeedback({
      type: 'success',
      text: `Manifest ${logCode} terverifikasi. Segel 3PL cocok dan e-POD inbound (${updated.epod_ref}) terkirim ke Gudang Hub.`,
    });
  };

  const handleToggleDropshipSelect = (id: string) => {
    setDropshipItems((prev) =>
      prev.map((item) =>
        item.id === id && !item.awb_number
          ? { ...item, selected: !item.selected }
          : item
      )
    );
  };

  const handleGenerateBatchAwb = () => {
    setFeedback(null);
    const selectedCount = dropshipItems.filter(
      (i) => i.selected && !i.awb_number
    ).length;
    if (selectedCount === 0) {
      setFeedback({
        type: 'error',
        text: 'Pilih minimal satu pengiriman last-mile yang belum memiliki resi.',
      });
      return;
    }
    setDropshipItems((prev) => generateWhiteLabelAwbBatch(prev));
    setFeedback({
      type: 'success',
      text: `${selectedCount} resi White-Label berhasil diterbitkan atas nama Brand Owner pengirim.`,
    });
  };

  const handleToggleCustomsDoc = (
    bookingCode: string,
    field: 'peb_ready' | 'coo_ready' | 'packing_list_ready'
  ) => {
    setExportBookings((prev) =>
      prev.map((b) =>
        b.booking_code === bookingCode && !b.escrow_settled
          ? { ...b, [field]: !b[field] }
          : b
      )
    );
  };

  const handleSettleExport = async (bookingCode: string) => {
    setFeedback(null);
    const target = exportBookings.find((b) => b.booking_code === bookingCode);
    if (!target) return;

    const docRef = blDocInputs[bookingCode] ?? '';
    const { updated, error } = settleExportBookingWithDocument(target, docRef);
    if (error) {
      setFeedback({ type: 'error', text: error });
      return;
    }

    await settleExportEscrowInDb(target.order_code, docRef, isPreview);
    setExportBookings((prev) =>
      prev.map((b) => (b.booking_code === bookingCode ? updated : b))
    );
    setFeedback({
      type: 'success',
      text: `Dokumen ${updated.transport_doc_ref} terunggah. Settlement Escrow Ekspor untuk ${updated.order_code} (${updated.incoterm}) telah dibuka.`,
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Deep Navy/Slate Fleet Dispatch Header */}
      <header className="bg-[#0F172A] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5 text-[#10B981]" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs font-mono-tabular text-slate-400">
                <span>DomestiqHubID</span>
                <span>·</span>
                <span>Fleet Dispatch &amp; Customs Freight</span>
              </div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                {profile.brand_name}
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                Koridor Aktif: IDJKT ↔ SGSIN · Jababeka ↔ Surabaya · {profile.city_country}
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
                  ? 'KYB SIUJPT/PPJK Terverifikasi'
                  : 'Lengkapi KYB SIUJPT / PPJK'}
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
        {/* Flat Operational Metrics Strip */}
        <section
          aria-label="Ringkasan Muatan & Kepatuhan Logistik"
          className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200"
        >
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500 font-medium">Antrean Blind Pickup</p>
            <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0F172A]">
              {stats.pendingFirstMile} Manifest
            </p>
            <p className="mt-1 text-xs text-slate-500">First-Mile Pabrik → Hub</p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500 font-medium">Total Volume First-Mile</p>
            <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0F172A]">
              {stats.totalVolume.toFixed(1)} CBM
            </p>
            <p className="mt-1 text-xs text-slate-500">Terjadwal armada reguler &amp; DG</p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500 font-medium">Resi White-Label Terbit</p>
            <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#059669]">
              {stats.issuedAwbs} / {dropshipItems.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Identitas pengirim atas nama Brand</p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500 font-medium">Settlement Ekspor Cair</p>
            <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0F172A]">
              {stats.settledExports} / {exportBookings.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Tervalidasi B/L &amp; AWB</p>
          </div>
        </section>

        {/* Desk Switcher */}
        <nav
          aria-label="Modul Konsol Logistik"
          className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3"
        >
          <button
            type="button"
            onClick={() => setActiveTab('first_mile')}
            className={`px-4 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'first_mile'
                ? 'bg-[#0F172A] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Truck className="w-4 h-4" aria-hidden="true" />
            <span>1. First-Mile Blind Pickup</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('last_mile')}
            className={`px-4 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'last_mile'
                ? 'bg-[#0F172A] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <PackageCheck className="w-4 h-4" aria-hidden="true" />
            <span>2. Last-Mile White-Label Dropship</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('export_freight')}
            className={`px-4 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              activeTab === 'export_freight'
                ? 'bg-[#0F172A] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Ship className="w-4 h-4" aria-hidden="true" />
            <span>3. International Freight &amp; Customs (FOB/CIF)</span>
          </button>
        </nav>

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

        {/* TAB 1: FIRST-MILE BLIND PICKUP */}
        {activeTab === 'first_mile' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Manifest Pickup Pabrik UMKM → Gudang Hub Regional
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Protokol Blind Pickup aktif: identitas brand pemilik produk disamarkan untuk
                  menjaga kerahasiaan rantai pasok.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
              {firstMileOrders.map((order) => {
                const isDone = order.status === 'e-POD Terverifikasi di Hub';
                return (
                  <article
                    key={order.log_code}
                    className="bg-white border border-slate-200 rounded-xl flex flex-col divide-y divide-slate-200"
                  >
                    <div className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold font-mono-tabular text-[#0F172A]">
                            {order.log_code}
                          </p>
                          <p className="text-xs font-mono-tabular text-slate-500 mt-0.5">
                            Ref SPK: {order.spk_code} · Klien Terenkripsi
                          </p>
                        </div>
                        <span
                          className={`px-2 py-1 rounded text-[11px] font-semibold whitespace-nowrap ${
                            isDone
                              ? 'bg-emerald-50 text-[#059669] border border-emerald-200'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {order.status}
                        </span>
                      </div>

                      <p className="text-xs font-medium text-slate-700 leading-relaxed">
                        {order.corridor}
                      </p>

                      <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                        <div>
                          <p className="text-slate-500">Volume Muatan</p>
                          <p className="font-mono-tabular font-bold text-[#0F172A] mt-0.5">
                            {order.volume_cbm} CBM
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Berat Kotor</p>
                          <p className="font-mono-tabular font-bold text-[#0F172A] mt-0.5">
                            {order.weight_kg} kg
                          </p>
                        </div>
                      </div>

                      {order.dangerous_goods_flag ? (
                        <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                          <span>
                            Dangerous Goods:{' '}
                            <strong className="font-semibold">
                              {order.dangerous_goods_flag}
                            </strong>
                          </span>
                        </div>
                      ) : (
                        <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                          Kargo Reguler (Non-Dangerous Goods)
                        </div>
                      )}
                    </div>

                    <div className="p-5 bg-slate-50/70 space-y-3 rounded-b-xl">
                      {isDone ? (
                        <div className="space-y-1.5 text-xs">
                          <p className="font-semibold text-[#059669] flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            <span>e-POD Inbound Tersimpan</span>
                          </p>
                          <p className="font-mono-tabular text-slate-600">
                            Segel: {order.expected_seal} · Berkas: {order.epod_ref}
                          </p>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between text-[11px] text-slate-500">
                            <span>Segel Manifest 3PL:</span>
                            <button
                              type="button"
                              onClick={() =>
                                setSealInputs((prev) => ({
                                  ...prev,
                                  [order.log_code]: order.expected_seal,
                                }))
                              }
                              className="font-mono-tabular font-semibold text-[#059669] hover:underline"
                            >
                              {order.expected_seal} (Salin Scan)
                            </button>
                          </div>
                          <div>
                            <label
                              htmlFor={`seal-${order.log_code}`}
                              className="sr-only"
                            >
                              Kode Segel 3PL untuk {order.log_code}
                            </label>
                            <div className="relative">
                              <QrCode
                                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                                aria-hidden="true"
                              />
                              <input
                                id={`seal-${order.log_code}`}
                                type="text"
                                value={sealInputs[order.log_code] ?? ''}
                                onChange={(e) =>
                                  setSealInputs((prev) => ({
                                    ...prev,
                                    [order.log_code]: e.target.value,
                                  }))
                                }
                                placeholder={`Scan kode segel (${order.expected_seal})`}
                                className="w-full pl-9 pr-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                              />
                            </div>
                          </div>
                          <input
                            type="text"
                            aria-label={`Referensi foto e-POD untuk ${order.log_code}`}
                            value={epodInputs[order.log_code] ?? ''}
                            onChange={(e) =>
                              setEpodInputs((prev) => ({
                                ...prev,
                                [order.log_code]: e.target.value,
                              }))
                            }
                            placeholder={`Foto e-POD (opsional: epod-${order.log_code}.pdf)`}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                          />
                          <button
                            type="button"
                            onClick={() => handleConfirmFirstMile(order.log_code)}
                            className="w-full py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold transition-colors"
                          >
                            Scan Segel &amp; Upload e-POD Inbound
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 2: LAST-MILE WHITE-LABEL DROPSHIP */}
        {activeTab === 'last_mile' && (
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-[#0F172A]">
                  Generator Resi Batch Last-Mile (White-Label Dropship)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Seluruh paket diberangkatkan dari Hub Regional menggunakan nama pengirim Brand
                  Owner, tanpa mencantumkan alamat pabrik pembuat.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateBatchAwb}
                className="px-4 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <PackageCheck className="w-4 h-4" aria-hidden="true" />
                <span>Terbitkan Batch Resi White-Label</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Pilih</th>
                    <th className="py-3 px-4">Kode Order</th>
                    <th className="py-3 px-4">Nama Pengirim (White-Label)</th>
                    <th className="py-3 px-4">Hub Asal</th>
                    <th className="py-3 px-4">Kota Tujuan</th>
                    <th className="py-3 px-4">Kurir</th>
                    <th className="py-3 px-4">No. Resi (AWB)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {dropshipItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <input
                          type="checkbox"
                          aria-label={`Pilih pengiriman ${item.order_code}`}
                          checked={item.selected}
                          disabled={Boolean(item.awb_number)}
                          onChange={() => handleToggleDropshipSelect(item.id)}
                          className="rounded border-slate-300 text-[#059669] disabled:opacity-40"
                        />
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular font-semibold text-[#0F172A]">
                        {item.order_code}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#0F172A]">
                        {item.brand_sender}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{item.origin_hub}</td>
                      <td className="py-3.5 px-4 text-slate-600">{item.recipient_city}</td>
                      <td className="py-3.5 px-4 text-slate-700">{item.courier}</td>
                      <td className="py-3.5 px-4 font-mono-tabular">
                        {item.awb_number ? (
                          <span className="font-bold text-[#059669]">
                            {item.awb_number}
                          </span>
                        ) : (
                          <span className="text-slate-400">Menunggu Generate</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 3: INTERNATIONAL FREIGHT & CUSTOMS (FOB/CIF) */}
        {activeTab === 'export_freight' && (
          <section className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Antrean Freight Ekspor &amp; Kepabeanan (Sea FCL/LCL · Air Cargo)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Verifikasi dokumen PEB/COO sebelum mengunggah Bill of Lading (B/L) atau Air
                Waybill (AWB) untuk membuka pencairan Escrow Ekspor.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              {exportBookings.map((booking) => (
                <article
                  key={booking.booking_code}
                  className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
                >
                  <div className="p-5 flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-mono-tabular text-slate-500">
                        <span>{booking.booking_code}</span>
                        <span>·</span>
                        <span>Order {booking.order_code}</span>
                      </div>
                      <h3 className="text-sm font-bold text-[#0F172A] mt-1">
                        {booking.corridor}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        Moda: <strong className="text-[#0F172A]">{booking.mode}</strong> ·
                        Incoterm:{' '}
                        <strong className="font-mono-tabular text-[#0F172A]">
                          {booking.incoterm}
                        </strong>
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap ${
                        booking.escrow_settled
                          ? 'bg-emerald-50 text-[#059669] border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {booking.escrow_settled ? 'Escrow Ekspor Cair' : 'Menunggu B/L / AWB'}
                    </span>
                  </div>

                  {/* Customs Checklist */}
                  <div className="p-5 space-y-2.5">
                    <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                      <span>Checklist Kepabeanan Ekspor</span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={booking.peb_ready}
                          disabled={booking.escrow_settled}
                          onChange={() =>
                            handleToggleCustomsDoc(booking.booking_code, 'peb_ready')
                          }
                          className="rounded border-slate-300 text-[#059669]"
                        />
                        <span>PEB Bea Cukai</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={booking.coo_ready}
                          disabled={booking.escrow_settled}
                          onChange={() =>
                            handleToggleCustomsDoc(booking.booking_code, 'coo_ready')
                          }
                          className="rounded border-slate-300 text-[#059669]"
                        />
                        <span>COO (SKA)</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={booking.packing_list_ready}
                          disabled={booking.escrow_settled}
                          onChange={() =>
                            handleToggleCustomsDoc(
                              booking.booking_code,
                              'packing_list_ready'
                            )
                          }
                          className="rounded border-slate-300 text-[#059669]"
                        />
                        <span>Packing List &amp; Inv</span>
                      </label>
                    </div>
                  </div>

                  {/* Upload B/L / AWB Action */}
                  <div className="p-5 bg-slate-50/70 rounded-b-xl space-y-3">
                    {booking.escrow_settled ? (
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#059669] flex items-center gap-1.5">
                          <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                          <span>Dokumen Terverifikasi: {booking.transport_doc_ref}</span>
                        </span>
                        <span className="font-mono-tabular font-bold text-[#0F172A]">
                          SETTLED
                        </span>
                      </div>
                    ) : (
                      <>
                        <div>
                          <label
                            htmlFor={`bl-${booking.booking_code}`}
                            className="block text-xs font-semibold text-slate-700 mb-1"
                          >
                            Nomor / Referensi Bill of Lading (B/L) atau AWB
                          </label>
                          <input
                            id={`bl-${booking.booking_code}`}
                            type="text"
                            value={blDocInputs[booking.booking_code] ?? ''}
                            onChange={(e) =>
                              setBlDocInputs((prev) => ({
                                ...prev,
                                [booking.booking_code]: e.target.value,
                              }))
                            }
                            placeholder="Contoh: BL-COSCO-2026-8821"
                            className="w-full px-3.5 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleSettleExport(booking.booking_code)}
                          className="w-full py-2.5 px-4 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                        >
                          <Anchor className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
                          <span>Unggah Bill of Lading (B/L) / AWB</span>
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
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
