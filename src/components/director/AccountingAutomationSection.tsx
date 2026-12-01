import { useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  Plus,
  Save,
  Sliders,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  AccountingPolicySettings,
  ApprovalGuardStatus,
  AutomatedJournalEntry,
  AutomatedJournalSourceEvent,
  CurrencyCode,
} from '../../types/dhid';
import {
  evaluateCeilingApproval,
  summarizeAutomatedJournals,
} from '../../utils/directorLogic';
import { formatCurrencyAmount } from '../../utils/profitSimulator';

interface AccountingAutomationSectionProps {
  settings: AccountingPolicySettings;
  journals: AutomatedJournalEntry[];
  currency: CurrencyCode;
  canEditPolicy: boolean;
  canApproveNearCeiling: boolean;
  canDeleteAdminRecords: boolean;
  onSavePolicy: (next: AccountingPolicySettings) => Promise<void> | void;
  onApproveOrRejectJournal: (
    journalCode: string,
    decision: Extract<ApprovalGuardStatus, 'Disetujui Manual' | 'Ditolak'>
  ) => Promise<void> | void;
  onCreateManualJournal: (input: {
    source_event: AutomatedJournalSourceEvent;
    reference_code: string;
    brand_or_subject: string;
    gross_amount_idr: number;
    note: string;
  }) => Promise<void> | void;
  onDeleteJournal: (journalCode: string) => Promise<void> | void;
}

export function AccountingAutomationSection({
  settings,
  journals,
  currency,
  canEditPolicy,
  canApproveNearCeiling,
  canDeleteAdminRecords,
  onSavePolicy,
  onApproveOrRejectJournal,
  onCreateManualJournal,
  onDeleteJournal,
}: AccountingAutomationSectionProps) {
  const [draft, setDraft] = useState<AccountingPolicySettings>(settings);
  const [prevSettingsRef, setPrevSettingsRef] = useState(settings);
  if (settings !== prevSettingsRef) {
    setPrevSettingsRef(settings);
    setDraft(settings);
  }

  const [approvalFilter, setApprovalFilter] = useState<'all' | ApprovalGuardStatus>('all');
  const [manualSubject, setManualSubject] = useState('');
  const [manualRef, setManualRef] = useState('');
  const [manualAmount, setManualAmount] = useState('120000000');
  const [manualNote, setManualNote] = useState('');

  const summary = summarizeAutomatedJournals(journals);
  const thresholdPreview = evaluateCeilingApproval(draft.auto_approve_ceiling_idr, draft);

  const visibleJournals = journals.filter((j) =>
    approvalFilter === 'all' ? true : j.approval_status === approvalFilter
  );

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(manualAmount));
    if (!manualSubject.trim() || !Number.isFinite(amt) || amt <= 0) return;
    void onCreateManualJournal({
      source_event: 'Penyesuaian Manual Akunting',
      reference_code:
        manualRef.trim() || `ADJ-${String(Math.floor(1000 + Math.random() * 8999))}`,
      brand_or_subject: manualSubject.trim(),
      gross_amount_idr: amt,
      note: manualNote.trim() || 'Penyesuaian akunting korporat manual',
    });
    setManualSubject('');
    setManualRef('');
    setManualNote('');
  };

  return (
    <div className="space-y-6">
      {/* 1. Manual Revenue Rules & Ceiling Approval Guard Settings */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Sliders className="w-4 h-4 text-[#059669] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Pengaturan Nilai Pendapatan Akunting &amp; Batas Approval Otomatis
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Ubah tarif pendapatan komisi, pajak PPN/PPh, dan batas atas nominal manual.
                Transaksi di bawah ambang batas disetujui otomatis; transaksi yang mendekati
                atau melampaui batas atas masuk antrean Approval.
              </p>
            </div>
          </div>

          {canEditPolicy && (
            <button
              type="button"
              onClick={() => void onSavePolicy(draft)}
              className="px-3.5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Simpan &amp; Hitung Ulang Jurnal</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label
              htmlFor="acc-take-rate"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Take-Rate Komisi Dasar (%)
            </label>
            <input
              id="acc-take-rate"
              type="number"
              min={1}
              max={90}
              step={0.5}
              disabled={!canEditPolicy}
              value={draft.default_platform_take_rate_pct}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  default_platform_take_rate_pct: Number(e.target.value) || 0,
                }))
              }
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
            />
          </div>

          <div>
            <label
              htmlFor="acc-export-fee"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Biaya Handling Ekspor (%)
            </label>
            <input
              id="acc-export-fee"
              type="number"
              min={0}
              max={30}
              step={0.5}
              disabled={!canEditPolicy}
              value={draft.export_handling_fee_pct}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  export_handling_fee_pct: Number(e.target.value) || 0,
                }))
              }
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
            />
          </div>

          <div>
            <label
              htmlFor="acc-ppn"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Tarif PPN PMSE (%)
            </label>
            <input
              id="acc-ppn"
              type="number"
              min={0}
              max={30}
              step={0.5}
              disabled={!canEditPolicy}
              value={draft.ppn_rate_pct}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  ppn_rate_pct: Number(e.target.value) || 0,
                }))
              }
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
            />
          </div>

          <div>
            <label
              htmlFor="acc-pph"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Cadangan PPh Jasa (%)
            </label>
            <input
              id="acc-pph"
              type="number"
              min={0}
              max={25}
              step={0.5}
              disabled={!canEditPolicy}
              value={draft.pph_service_rate_pct}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  pph_service_rate_pct: Number(e.target.value) || 0,
                }))
              }
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
            />
          </div>

          <div>
            <label
              htmlFor="acc-admin-fee"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Admin Escrow Tetap / Order (IDR)
            </label>
            <input
              id="acc-admin-fee"
              type="number"
              min={0}
              step={50000}
              disabled={!canEditPolicy}
              value={draft.escrow_admin_fee_idr}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  escrow_admin_fee_idr: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
            />
          </div>

          <div>
            <label
              htmlFor="acc-ceiling"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Batas Atas Auto-Approve (IDR)
            </label>
            <input
              id="acc-ceiling"
              type="number"
              min={1000000}
              step={5000000}
              disabled={!canEditPolicy}
              value={draft.auto_approve_ceiling_idr}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  auto_approve_ceiling_idr: Math.max(
                    1_000_000,
                    Number(e.target.value) || 1_000_000
                  ),
                }))
              }
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-amber-300 bg-amber-50/40 focus:outline-none focus:border-[#059669]"
            />
          </div>

          <div>
            <label
              htmlFor="acc-warning-pct"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Ambang Peringatan Batas Atas (%)
            </label>
            <input
              id="acc-warning-pct"
              type="number"
              min={10}
              max={100}
              step={5}
              disabled={!canEditPolicy}
              value={draft.near_ceiling_warning_pct}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  near_ceiling_warning_pct: Math.min(
                    100,
                    Math.max(10, Number(e.target.value) || 80)
                  ),
                }))
              }
              className="w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
            />
          </div>

          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 flex flex-col justify-center">
            <p className="text-[11px] font-semibold text-slate-500">
              Pemicu Wajib Approval Manual
            </p>
            <p className="text-sm font-bold font-mono-tabular text-amber-800 mt-0.5">
              &ge; {formatCurrencyAmount(thresholdPreview.thresholdIdr, currency)}
            </p>
            <p className="text-[11px] text-slate-500">
              ({draft.near_ceiling_warning_pct}% dari batas atas)
            </p>
          </div>
        </div>
      </section>

      {/* 2. Automated General Ledger + Approval Queue */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <BookOpenCheck
              className="w-4 h-4 text-[#059669] mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Pembukuan Besar Perusahaan Otomatis (Automated General Ledger)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tercatat otomatis setiap klien menerbitkan order, mencairkan termin SPK,
                atau HRD/Finance memposting OpEx &amp; Payroll.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-mono-tabular font-semibold text-amber-800">
              Perlu Approval: {summary.pendingCeilingApprovalCount}
            </span>
            <span className="text-slate-300">|</span>
            <span className="font-mono-tabular font-semibold text-[#059669]">
              Auto-Posted: {summary.autoApprovedCount}
            </span>
          </div>
        </div>

        {/* Filter Bar + Manual Adjustment Entry */}
        <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
            {(
              [
                'all',
                'Perlu Approval',
                'Otomatis Disetujui',
                'Disetujui Manual',
                'Ditolak',
              ] as const
            ).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setApprovalFilter(status)}
                className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap transition-colors ${
                  approvalFilter === status
                    ? 'bg-[#09090B] text-white'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {status === 'all' ? `Semua (${journals.length})` : status}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleManualSubmit}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              value={manualSubject}
              onChange={(e) => setManualSubject(e.target.value)}
              placeholder="Subjek jurnal penyesuaian..."
              aria-label="Subjek jurnal manual"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs w-44 focus:outline-none focus:border-[#059669]"
            />
            <input
              type="text"
              value={manualRef}
              onChange={(e) => setManualRef(e.target.value)}
              placeholder="Ref Kode"
              aria-label="Referensi jurnal manual"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono-tabular w-24 focus:outline-none focus:border-[#059669]"
            />
            <input
              type="number"
              min={10000}
              step={100000}
              value={manualAmount}
              onChange={(e) => setManualAmount(e.target.value)}
              aria-label="Nominal jurnal manual"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono-tabular w-32 focus:outline-none focus:border-[#059669]"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-[#09090B] hover:bg-zinc-800 text-amber-300 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Catat Jurnal</span>
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 whitespace-nowrap">Jurnal &amp; Event</th>
                <th className="py-3 px-4 whitespace-nowrap">Entri Akun (D / K)</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Bruto / Pajak</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">
                  Pendapatan Diakui
                </th>
                <th className="py-3 px-4 whitespace-nowrap">Status Guard Batas Atas</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {visibleJournals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-slate-500">
                    Belum ada entri jurnal pembukuan sesuai filter aktif.
                  </td>
                </tr>
              ) : (
                visibleJournals.map((jrn) => {
                  const guard = evaluateCeilingApproval(jrn.gross_amount_idr, draft);
                  return (
                    <tr key={jrn.journal_code} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <p className="font-mono-tabular font-bold text-[#0F172A]">
                          {jrn.journal_code} · {jrn.source_event}
                        </p>
                        <p className="text-slate-600 font-semibold">
                          {jrn.brand_or_subject}{' '}
                          <span className="font-mono-tabular font-normal text-slate-500">
                            ({jrn.reference_code})
                          </span>
                        </p>
                        {jrn.note && (
                          <p className="text-[11px] text-slate-500 mt-0.5">{jrn.note}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-600">
                        <p className="font-semibold text-[#0F172A]">D: {jrn.debit_account}</p>
                        <p>K: {jrn.credit_account}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular whitespace-nowrap">
                        <p className="font-bold text-[#0F172A]">
                          {formatCurrencyAmount(jrn.gross_amount_idr, currency)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Pajak: {formatCurrencyAmount(jrn.tax_payable_idr, currency)}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-bold text-[#059669] whitespace-nowrap">
                        {formatCurrencyAmount(jrn.recognized_revenue_idr, currency)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {jrn.approval_status === 'Perlu Approval' ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Perlu Approval ({guard.ratioPct}% batas)</span>
                            </span>
                            <p className="text-[11px] text-slate-500">
                              Mendekati / melebihi batas atas
                            </p>
                          </div>
                        ) : jrn.approval_status === 'Ditolak' ? (
                          <span className="font-semibold text-red-700">Ditolak</span>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 font-semibold text-[#059669]">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{jrn.approval_status}</span>
                            </span>
                            {jrn.approved_by && (
                              <p className="text-[11px] text-slate-500">
                                Oleh {jrn.approved_by}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {jrn.approval_status === 'Perlu Approval' &&
                            canApproveNearCeiling && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onApproveOrRejectJournal(
                                      jrn.journal_code,
                                      'Disetujui Manual'
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold"
                                >
                                  Setujui
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onApproveOrRejectJournal(
                                      jrn.journal_code,
                                      'Ditolak'
                                    )
                                  }
                                  aria-label={`Tolak jurnal ${jrn.journal_code}`}
                                  className="px-2 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-semibold inline-flex items-center gap-1"
                                >
                                  <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Tolak</span>
                                </button>
                              </>
                            )}
                          {canDeleteAdminRecords && (
                            <button
                              type="button"
                              onClick={() => void onDeleteJournal(jrn.journal_code)}
                              aria-label={`Hapus jurnal ${jrn.journal_code} (Admin)`}
                              className="px-2 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-semibold inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Hapus (Admin)</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
