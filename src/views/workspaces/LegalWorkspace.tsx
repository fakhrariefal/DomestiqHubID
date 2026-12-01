import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileCheck2,
  Lock,
  LogOut,
  Scale,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { BrandLogo } from '../../components/BrandLogo';
import { KybVerificationDrawer } from '../../components/KybVerificationDrawer';
import { unlockOrderLegalPermitInDb } from '../../lib/supabase';
import type {
  LegalCaseTicket,
  LegalTicketCategory,
  UserProfile,
} from '../../types/dhid';
import { formatIdr } from '../../utils/profitSimulator';
import {
  calculateLegalTicketTotals,
  issueLegalCertificateForTicket,
} from '../../utils/workspaceLogic';

interface LegalWorkspaceProps {
  profile: UserProfile;
  onProfileUpdated: (updated: UserProfile) => void;
  onSignOut: () => void;
}

const LEGAL_CATEGORIES: Array<'Semua' | LegalTicketCategory> = [
  'Semua',
  'HAKI DJKI',
  'BPOM',
  'Halal BPJPH',
  'PT / PT PMA',
  'Ekspor (PEB/COO/FDA/CE)',
];

const INITIAL_LEGAL_TICKETS: LegalCaseTicket[] = [
  {
    ticket_code: 'DHID-LEG-2026-882',
    master_order_code: 'DHID-ORD-2026-882',
    brand_name: 'Lumina Botanika ID',
    category: 'BPOM',
    filing_title: 'Notifikasi BPOM Kosmetik — Serum Bakuchiol 20ml',
    pnbp_state_fee_idr: 500_000,
    professional_fee_idr: 1_900_000,
    checklist: [
      { id: 'c-1', label: 'Surat Perjanjian Maklon CPKB Golongan A', verified: true },
      { id: 'c-2', label: 'Certificate of Analysis (CoA) & Formula Kuantitatif', verified: true },
      { id: 'c-3', label: 'Desain Etiket Kemasan & Klaim Kosmetik Final', verified: false },
    ],
    status: 'Verifikasi Berkas',
    certificate_number: null,
    legal_permit_unlocked: false,
  },
  {
    ticket_code: 'DHID-LEG-2026-891',
    master_order_code: 'DHID-ORD-2026-891',
    brand_name: 'Aura Botanica Studio',
    category: 'HAKI DJKI',
    filing_title: 'Pendaftaran Merek Dagang Kelas 3 (DJKI)',
    pnbp_state_fee_idr: 1_800_000,
    professional_fee_idr: 1_200_000,
    checklist: [
      { id: 'c-4', label: 'Penelusuran Kemiripan Merek Kelas 3', verified: true },
      { id: 'c-5', label: 'Surat Kuasa Konsultan HAKI & Etiket Logo', verified: true },
      { id: 'c-6', label: 'Surat Pernyataan Kepemilikan Merek (UMK/Reguler)', verified: true },
    ],
    status: 'Pengajuan Regulator',
    certificate_number: null,
    legal_permit_unlocked: false,
  },
  {
    ticket_code: 'DHID-LEG-2026-899',
    master_order_code: 'DHID-ORD-2026-899',
    brand_name: 'Sari Nutri Indonesia',
    category: 'Halal BPJPH',
    filing_title: 'Sertifikasi Halal BPJPH — Minuman Serbuk Kolagen',
    pnbp_state_fee_idr: 650_000,
    professional_fee_idr: 1_450_000,
    checklist: [
      { id: 'c-7', label: 'Matriks Bahan Baku & Sertifikat Halal Pemasok', verified: true },
      { id: 'c-8', label: 'Manual Sistem Jaminan Produk Halal (SJPH)', verified: false },
    ],
    status: 'Verifikasi Berkas',
    certificate_number: null,
    legal_permit_unlocked: false,
  },
  {
    ticket_code: 'DHID-LEG-2026-905',
    master_order_code: 'DHID-ORD-2026-905',
    brand_name: 'Nusantara Craft Export',
    category: 'PT / PT PMA',
    filing_title: 'Pendirian PT Perorangan / PT PMA & NIB OSS RBA',
    pnbp_state_fee_idr: 1_000_000,
    professional_fee_idr: 3_500_000,
    checklist: [
      { id: 'c-9', label: 'Pengecekan Nama Perseroan di AHU Kemenkumham', verified: true },
      { id: 'c-10', label: 'KTP/Paspor Pemegang Saham & NPWP Direktur', verified: true },
    ],
    status: 'Pengajuan Regulator',
    certificate_number: null,
    legal_permit_unlocked: false,
  },
  {
    ticket_code: 'DHID-LEG-2026-912',
    master_order_code: 'DHID-ORD-2026-912',
    brand_name: 'Nusa Smart Tech',
    category: 'Ekspor (PEB/COO/FDA/CE)',
    filing_title: 'Registrasi PEB, COO (SKA), & Kepatuhan CE/FDA Ekspor',
    pnbp_state_fee_idr: 350_000,
    professional_fee_idr: 1_650_000,
    checklist: [
      { id: 'c-11', label: 'Commercial Invoice & HS Code Verification', verified: true },
      { id: 'c-12', label: 'Laporan Uji Keamanan Produk (CE / FDA Prior Notice)', verified: true },
    ],
    status: 'Sertifikat Terbit',
    certificate_number: 'CERT-DHID-LEG-2026-912',
    legal_permit_unlocked: true,
  },
];

export function LegalWorkspace({
  profile,
  onProfileUpdated,
  onSignOut,
}: LegalWorkspaceProps) {
  const [kybDrawerOpen, setKybDrawerOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | LegalTicketCategory>(
    'Semua'
  );
  const [tickets, setTickets] = useState<LegalCaseTicket[]>(INITIAL_LEGAL_TICKETS);
  const [selectedTicketCode, setSelectedTicketCode] = useState<string>(
    INITIAL_LEGAL_TICKETS[0].ticket_code
  );
  const [certInputs, setCertInputs] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const isKybVerified = profile.kyb_status === 'verified';
  const isPreview = profile.id.startsWith('preview-');

  const filteredTickets = useMemo(() => {
    if (categoryFilter === 'Semua') return tickets;
    return tickets.filter((t) => t.category === categoryFilter);
  }, [tickets, categoryFilter]);

  const activeTicket = useMemo(() => {
    return (
      tickets.find((t) => t.ticket_code === selectedTicketCode) ??
      filteredTickets[0] ??
      tickets[0]
    );
  }, [tickets, filteredTickets, selectedTicketCode]);

  const ticketTotals = useMemo(
    () =>
      calculateLegalTicketTotals(
        activeTicket.pnbp_state_fee_idr,
        activeTicket.professional_fee_idr
      ),
    [activeTicket]
  );

  const verifiedDocCount = activeTicket.checklist.filter((c) => c.verified).length;

  const handleToggleChecklistItem = (ticketCode: string, itemId: string) => {
    setFeedback(null);
    setTickets((prev) =>
      prev.map((ticket) => {
        if (ticket.ticket_code !== ticketCode || ticket.legal_permit_unlocked) {
          return ticket;
        }
        return {
          ...ticket,
          checklist: ticket.checklist.map((item) =>
            item.id === itemId ? { ...item, verified: !item.verified } : item
          ),
        };
      })
    );
  };

  const handleVerifyAllDocs = (ticketCode: string) => {
    setFeedback(null);
    setTickets((prev) =>
      prev.map((ticket) =>
        ticket.ticket_code === ticketCode && !ticket.legal_permit_unlocked
          ? {
              ...ticket,
              checklist: ticket.checklist.map((c) => ({ ...c, verified: true })),
            }
          : ticket
      )
    );
  };

  const handleIssueCertificate = async (ticketCode: string) => {
    setFeedback(null);
    const target = tickets.find((t) => t.ticket_code === ticketCode);
    if (!target) return;

    const customCert = certInputs[ticketCode]?.trim();
    const preparedTarget: LegalCaseTicket = customCert
      ? { ...target, certificate_number: customCert }
      : target;

    const { updated, error } = issueLegalCertificateForTicket(preparedTarget);
    if (error) {
      setFeedback({ type: 'error', text: error });
      return;
    }

    const dbRes = await unlockOrderLegalPermitInDb(
      updated.master_order_code,
      updated.certificate_number ?? '',
      isPreview
    );

    setTickets((prev) =>
      prev.map((t) => (t.ticket_code === ticketCode ? updated : t))
    );
    setFeedback({
      type: 'success',
      text: `Sertifikat ${updated.certificate_number} terbit. Kunci distribusi gudang untuk order ${updated.master_order_code} telah dibuka (legal_permit_unlocked = true)${
        dbRes.syncedToDb ? ' dan tersinkron ke Supabase.' : '.'
      }`,
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* RegTech Compliance Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BrandLogo size="sm" />
            <div className="hidden sm:block h-6 w-px bg-slate-200" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#059669]">
                RegTech Compliance Case Desk
              </p>
              <p className="text-sm font-bold text-[#0F172A]">
                {profile.brand_name} · {profile.full_name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setKybDrawerOpen(true)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                isKybVerified
                  ? 'border-emerald-200 bg-emerald-50 text-[#059669]'
                  : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>
                {isKybVerified
                  ? 'Lisensi Notaris / DJKI Terverifikasi'
                  : 'Lengkapi Lisensi SK / DJKI'}
              </span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#0F172A] hover:bg-slate-100 border border-slate-200 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Category Filter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {LEGAL_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setCategoryFilter(category)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  categoryFilter === category
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
          <p className="text-xs font-mono-tabular text-slate-500">
            Total Tiket Aktif: {filteredTickets.length} · Izin Terbuka:{' '}
            {tickets.filter((t) => t.legal_permit_unlocked).length} / {tickets.length}
          </p>
        </div>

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

        {/* Split-Pane Legal Case Manager */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT PANE: Ticket Queue DHID-LEG-... */}
          <section
            aria-label="Antrean Tiket Legalitas"
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Antrean Tiket Kepatuhan
                </h2>
              </div>
              <span className="text-[11px] font-mono-tabular text-slate-500">
                DHID-LEG-*
              </span>
            </div>

            <div className="divide-y divide-slate-200">
              {filteredTickets.map((ticket) => {
                const isSelected = ticket.ticket_code === activeTicket.ticket_code;
                return (
                  <button
                    key={ticket.ticket_code}
                    type="button"
                    onClick={() => {
                      setSelectedTicketCode(ticket.ticket_code);
                      setFeedback(null);
                    }}
                    className={`w-full text-left p-4 transition-colors ${
                      isSelected ? 'bg-emerald-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-mono-tabular font-bold text-[#0F172A]">
                          {ticket.ticket_code}
                        </p>
                        <p className="text-sm font-semibold text-[#0F172A] mt-0.5">
                          {ticket.brand_name}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap ${
                          ticket.legal_permit_unlocked
                            ? 'bg-emerald-50 text-[#059669] border border-emerald-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {ticket.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 mt-1.5 line-clamp-1">
                      {ticket.filing_title}
                    </p>

                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-700">
                        {ticket.category}
                      </span>
                      <span className="font-mono-tabular">
                        Order: {ticket.master_order_code}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* RIGHT PANE: Document Checklist & Certificate Issuer */}
          <section
            aria-label="Detail Checklist & Penerbitan Sertifikat"
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
          >
            {/* Case Header */}
            <div className="p-5 sm:p-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-slate-500">
                  <span className="font-bold text-[#0F172A]">
                    {activeTicket.ticket_code}
                  </span>
                  <span>·</span>
                  <span>{activeTicket.category}</span>
                  <span>·</span>
                  <span>Order {activeTicket.master_order_code}</span>
                </div>
                <h2 className="text-lg font-bold text-[#0F172A] mt-1">
                  {activeTicket.filing_title}
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  Entitas / Brand Pemohon:{' '}
                  <strong className="text-[#0F172A]">{activeTicket.brand_name}</strong>
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs font-semibold">
                {activeTicket.legal_permit_unlocked ? (
                  <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[#059669] inline-flex items-center gap-1.5">
                    <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Distribusi Terbuka</span>
                  </span>
                ) : (
                  <span className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Distribusi Gudang Terkunci</span>
                  </span>
                )}
              </div>
            </div>

            {/* PNBP vs Professional Service Fee Separation */}
            <div className="p-5 sm:p-6 bg-slate-50/60">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Pemisahan Biaya Resmi Negara (PNBP) &amp; Jasa Profesional
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <p className="text-slate-500">Biaya Negara (PNBP Resmi)</p>
                  <p className="text-base font-bold font-mono-tabular text-[#0F172A] mt-1">
                    {formatIdr(ticketTotals.pnbpIdr)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Jasa Profesi Notaris / Konsultan</p>
                  <p className="text-base font-bold font-mono-tabular text-[#0F172A] mt-1">
                    {formatIdr(ticketTotals.serviceIdr)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Total Tagihan Legalitas</p>
                  <p className="text-base font-bold font-mono-tabular text-[#059669] mt-1">
                    {formatIdr(ticketTotals.grandTotalIdr)}
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive Document Checklist */}
            <div className="p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                  <span>
                    Checklist Dokumen Kepatuhan ({verifiedDocCount}/
                    {activeTicket.checklist.length} Terverifikasi)
                  </span>
                </h3>
                {!activeTicket.legal_permit_unlocked && (
                  <button
                    type="button"
                    onClick={() => handleVerifyAllDocs(activeTicket.ticket_code)}
                    className="text-xs font-semibold text-[#059669] hover:underline"
                  >
                    Tandai Semua Berkas Lengkap
                  </button>
                )}
              </div>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {activeTicket.checklist.map((item) => (
                  <label
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3.5 text-xs cursor-pointer hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-3 text-[#0F172A] font-medium">
                      <input
                        type="checkbox"
                        checked={item.verified}
                        disabled={activeTicket.legal_permit_unlocked}
                        onChange={() =>
                          handleToggleChecklistItem(activeTicket.ticket_code, item.id)
                        }
                        className="rounded border-slate-300 text-[#059669]"
                      />
                      <span>{item.label}</span>
                    </span>
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold ${
                        item.verified ? 'text-[#059669]' : 'text-slate-400'
                      }`}
                    >
                      {item.verified ? 'LENGKAP' : 'MENUNGGU'}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Certificate Issuer */}
            <div className="p-5 sm:p-6 bg-slate-50/70 space-y-3 rounded-b-xl">
              {activeTicket.legal_permit_unlocked ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#059669] flex items-center gap-1.5">
                      <Award className="w-4 h-4" aria-hidden="true" />
                      <span>Sertifikat Resmi Telah Diterbitkan</span>
                    </p>
                    <p className="text-sm font-bold font-mono-tabular text-[#0F172A] mt-1">
                      No. Sertifikat: {activeTicket.certificate_number}
                    </p>
                  </div>
                  <span className="text-xs font-mono-tabular font-semibold text-[#059669]">
                    legal_permit_unlocked = true
                  </span>
                </div>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="cert-number-input"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Nomor Registrasi / Sertifikat Resmi (Opsional, Otomatis Jika Kosong)
                    </label>
                    <input
                      id="cert-number-input"
                      type="text"
                      value={certInputs[activeTicket.ticket_code] ?? ''}
                      onChange={(e) =>
                        setCertInputs((prev) => ({
                          ...prev,
                          [activeTicket.ticket_code]: e.target.value,
                        }))
                      }
                      placeholder={`CERT-${activeTicket.ticket_code}-2026`}
                      className="w-full px-3.5 py-2.5 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleIssueCertificate(activeTicket.ticket_code)}
                    className="w-full py-3 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Award className="w-4 h-4" aria-hidden="true" />
                    <span>Terbitkan Sertifikat &amp; Buka Kunci Distribusi</span>
                  </button>
                </>
              )}
            </div>
          </section>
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
