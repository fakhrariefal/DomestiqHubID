import { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Coins,
  Plus,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  CurrencyCode,
  HrdEmployeeRecord,
  HrdLeaveRequest,
  HrdRecruitmentCandidate,
} from '../../types/dhid';
import { summarizeHrdPayroll } from '../../utils/directorLogic';
import { formatCurrencyAmount } from '../../utils/profitSimulator';

interface HrdOpsModuleProps {
  employees: HrdEmployeeRecord[];
  leaves: HrdLeaveRequest[];
  candidates: HrdRecruitmentCandidate[];
  currency: CurrencyCode;
  canDeleteAdminRecords: boolean;
  canDeleteOperationalItems: boolean;
  onAddEmployee: (emp: Omit<HrdEmployeeRecord, 'id'>) => Promise<void> | void;
  onUpdateEmployeeStatus: (
    employeeCode: string,
    status: HrdEmployeeRecord['status']
  ) => Promise<void> | void;
  onDeleteEmployee: (employeeCode: string) => Promise<void> | void;
  onAddLeaveRequest: (leave: Omit<HrdLeaveRequest, 'id'>) => Promise<void> | void;
  onDecideLeave: (
    leaveCode: string,
    decision: 'Disetujui' | 'Ditolak'
  ) => Promise<void> | void;
  onDeleteLeave: (leaveCode: string) => Promise<void> | void;
  onAddCandidate: (cand: Omit<HrdRecruitmentCandidate, 'id'>) => Promise<void> | void;
  onAdvanceCandidateStage: (
    candidateCode: string,
    stage: HrdRecruitmentCandidate['stage']
  ) => Promise<void> | void;
  onDeleteCandidate: (candidateCode: string) => Promise<void> | void;
  onRunMonthlyPayroll: () => Promise<void> | void;
}

export function HrdOpsModule({
  employees,
  leaves,
  candidates,
  currency,
  canDeleteAdminRecords,
  canDeleteOperationalItems,
  onAddEmployee,
  onUpdateEmployeeStatus,
  onDeleteEmployee,
  onAddLeaveRequest,
  onDecideLeave,
  onDeleteLeave,
  onAddCandidate,
  onAdvanceCandidateStage,
  onDeleteCandidate,
  onRunMonthlyPayroll,
}: HrdOpsModuleProps) {
  const [empName, setEmpName] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empDept, setEmpDept] = useState('Divisi Supply Chain & Orkestrasi');
  const [empPos, setEmpPos] = useState('');
  const [empType, setEmpType] =
    useState<HrdEmployeeRecord['employment_type']>('PKWT (Kontrak)');
  const [empSalary, setEmpSalary] = useState('9500000');
  const [empAllowance, setEmpAllowance] = useState('1500000');

  const [leaveEmpName, setLeaveEmpName] = useState('');
  const [leaveType, setLeaveType] =
    useState<HrdLeaveRequest['leave_type']>('Cuti Tahunan');
  const [leaveRange, setLeaveRange] = useState('2026-12-15 s/d 2026-12-16');
  const [leaveReason, setLeaveReason] = useState('');

  const [candName, setCandName] = useState('');
  const [candRole, setCandRole] = useState('');
  const [candDept, setCandDept] = useState('Divisi Operasional & QC');

  const payroll = summarizeHrdPayroll(employees);
  const pendingLeaves = leaves.filter((l) => l.status === 'Menunggu HRD').length;

  const handleEmployeeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName.trim() || !empEmail.trim() || !empPos.trim()) return;
    const code = `EMP-DHID-${String(Math.floor(100 + Math.random() * 899))}`;
    void onAddEmployee({
      employee_code: code,
      full_name: empName.trim(),
      email: empEmail.trim().toLowerCase(),
      department: empDept.trim(),
      position_title: empPos.trim(),
      employment_type: empType,
      base_salary_idr: Math.max(0, Math.round(Number(empSalary) || 0)),
      allowance_idr: Math.max(0, Math.round(Number(empAllowance) || 0)),
      npwp_nik: '-',
      status: 'Aktif',
    });
    setEmpName('');
    setEmpEmail('');
    setEmpPos('');
  };

  const handleLeaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveEmpName.trim() || !leaveReason.trim()) return;
    void onAddLeaveRequest({
      leave_code: `LVE-2026-${String(Math.floor(200 + Math.random() * 799))}`,
      employee_name: leaveEmpName.trim(),
      department: 'Internal PT DHID',
      leave_type: leaveType,
      date_range: leaveRange.trim() || '2026-12-15',
      days: 1,
      reason: leaveReason.trim(),
      status: 'Menunggu HRD',
    });
    setLeaveEmpName('');
    setLeaveReason('');
  };

  const handleCandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!candName.trim() || !candRole.trim()) return;
    void onAddCandidate({
      candidate_code: `REC-2026-${String(Math.floor(100 + Math.random() * 899))}`,
      full_name: candName.trim(),
      target_role: candRole.trim(),
      target_department: candDept.trim(),
      stage: 'Screening CV',
    });
    setCandName('');
    setCandRole('');
  };

  return (
    <div className="space-y-6">
      {/* Header + Auto Payroll Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0F172A]">
            Operasional HRD &amp; SDM Internal PT Domestiq Hub Indonesia
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Pengelolaan kontrak PKWTT/PKWT, rekap payroll bulanan otomatis ke Finance
            &amp; Buku Besar, izin/cuti survei, dan rekrutmen internal perusahaan.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onRunMonthlyPayroll()}
          className="px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Coins className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Jalankan Rekap Payroll Bulanan Otomatis</span>
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Karyawan Internal Aktif</p>
          <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F172A]">
            {payroll.activeHeadcount} / {payroll.totalHeadcount} SDM
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Beban Payroll Bulanan</p>
          <p className="mt-1 text-xl font-bold font-mono-tabular text-[#059669]">
            {formatCurrencyAmount(payroll.totalMonthlyPayrollIdr, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Pengajuan Cuti / Dinas Menunggu</p>
          <p className="mt-1 text-xl font-bold font-mono-tabular text-amber-700">
            {pendingLeaves} Berkas
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Kandidat Rekrutmen Aktif</p>
          <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F172A]">
            {candidates.length} Kandidat
          </p>
        </div>
      </div>

      {/* 1. Employee Directory + Contract Master (Admin-Only Delete) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#059669]" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#0F172A]">
              Direktori Karyawan &amp; Kontrak Internal PT DHID ({employees.length})
            </h3>
          </div>
          <span className="text-[11px] text-slate-500">
            {canDeleteAdminRecords
              ? 'Admin dapat menghapus data induk karyawan'
              : 'Penghapusan data kontrak karyawan dikunci khusus Direktur Utama'}
          </span>
        </div>

        <form
          onSubmit={handleEmployeeSubmit}
          className="p-4 bg-slate-50/70 border-b border-slate-200 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-7 gap-2.5 items-end"
        >
          <div>
            <label htmlFor="hrd-emp-name" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Nama Lengkap
            </label>
            <input
              id="hrd-emp-name"
              type="text"
              value={empName}
              onChange={(e) => setEmpName(e.target.value)}
              placeholder="Nama karyawan..."
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
            />
          </div>
          <div>
            <label htmlFor="hrd-emp-email" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Email Kerja
            </label>
            <input
              id="hrd-emp-email"
              type="email"
              value={empEmail}
              onChange={(e) => setEmpEmail(e.target.value)}
              placeholder="nama@domestiqhub.com"
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
            />
          </div>
          <div>
            <label htmlFor="hrd-emp-pos" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Jabatan
            </label>
            <input
              id="hrd-emp-pos"
              type="text"
              value={empPos}
              onChange={(e) => setEmpPos(e.target.value)}
              placeholder="QC / Staff Ops"
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
            />
          </div>
          <div>
            <label htmlFor="hrd-emp-dept" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Divisi
            </label>
            <input
              id="hrd-emp-dept"
              type="text"
              value={empDept}
              onChange={(e) => setEmpDept(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
            />
          </div>
          <div>
            <label htmlFor="hrd-emp-type" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Kontrak
            </label>
            <select
              id="hrd-emp-type"
              value={empType}
              onChange={(e) =>
                setEmpType(e.target.value as HrdEmployeeRecord['employment_type'])
              }
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669]"
            >
              <option value="PKWTT (Tetap)">PKWTT (Tetap)</option>
              <option value="PKWT (Kontrak)">PKWT (Kontrak)</option>
              <option value="Probation">Probation</option>
            </select>
          </div>
          <div>
            <label htmlFor="hrd-emp-sal" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Gaji + Tunjangan (IDR)
            </label>
            <div className="flex gap-1">
              <input
                id="hrd-emp-sal"
                type="number"
                value={empSalary}
                onChange={(e) => setEmpSalary(e.target.value)}
                aria-label="Gaji pokok"
                className="w-1/2 px-2 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="number"
                value={empAllowance}
                onChange={(e) => setEmpAllowance(e.target.value)}
                aria-label="Tunjangan"
                className="w-1/2 px-2 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-3 py-2 rounded-lg bg-[#09090B] hover:bg-zinc-800 text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tambah Karyawan</span>
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 whitespace-nowrap">Karyawan &amp; Email</th>
                <th className="py-3 px-4 whitespace-nowrap">Divisi / Jabatan</th>
                <th className="py-3 px-4 whitespace-nowrap">Kontrak</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Take-Home Payroll</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Kontrol</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-slate-500">
                    Daftar karyawan kosong. Tambahkan karyawan PT DHID melalui formulir di atas.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.employee_code} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-bold text-[#0F172A]">
                        {emp.full_name}{' '}
                        <span className="font-mono-tabular font-normal text-slate-500">
                          ({emp.employee_code})
                        </span>
                      </p>
                      <p className="text-slate-500 font-mono-tabular">{emp.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0F172A]">{emp.position_title}</p>
                      <p className="text-slate-500">{emp.department}</p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-semibold text-slate-700">
                      {emp.employment_type}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-bold text-[#0F172A] whitespace-nowrap">
                      {formatCurrencyAmount(
                        emp.base_salary_idr + emp.allowance_idr,
                        currency
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <select
                        aria-label={`Status karyawan ${emp.full_name}`}
                        value={emp.status}
                        onChange={(e) =>
                          void onUpdateEmployeeStatus(
                            emp.employee_code,
                            e.target.value as HrdEmployeeRecord['status']
                          )
                        }
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0F172A]"
                      >
                        <option value="Aktif">Aktif</option>
                        <option value="Cuti">Cuti</option>
                        <option value="Nonaktif">Nonaktif</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canDeleteAdminRecords ? (
                        <button
                          type="button"
                          onClick={() => void onDeleteEmployee(emp.employee_code)}
                          aria-label={`Hapus kontrak karyawan ${emp.full_name} (Admin)`}
                          className="px-2.5 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                          <span>Hapus Kontrak (Admin)</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Hapus Khusus Admin</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Leave Requests + Recruitment Pipeline (Staff + Admin Delete) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Izin, Cuti &amp; Perjalanan Dinas Survei ({leaves.length})
            </h3>
            <span className="text-[11px] font-semibold text-[#059669]">
              Staff HRD &amp; Admin dapat hapus
            </span>
          </div>

          <form
            onSubmit={handleLeaveSubmit}
            className="p-4 bg-slate-50/70 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2"
          >
            <input
              type="text"
              value={leaveEmpName}
              onChange={(e) => setLeaveEmpName(e.target.value)}
              placeholder="Nama staf pengaju..."
              aria-label="Nama staf pengaju cuti"
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
            <select
              aria-label="Jenis pengajuan HRD"
              value={leaveType}
              onChange={(e) =>
                setLeaveType(e.target.value as HrdLeaveRequest['leave_type'])
              }
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            >
              <option value="Cuti Tahunan">Cuti Tahunan</option>
              <option value="Izin Sakit">Izin Sakit</option>
              <option value="Perjalanan Dinas Survei">Perjalanan Dinas Survei</option>
              <option value="Lembur Operasional">Lembur Operasional</option>
            </select>
            <input
              type="text"
              value={leaveRange}
              onChange={(e) => setLeaveRange(e.target.value)}
              placeholder="Rentang tanggal..."
              aria-label="Rentang tanggal pengajuan"
              className="px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-slate-300 bg-white"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="Alasan / tujuan..."
                aria-label="Alasan pengajuan"
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ajukan</span>
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-200">
            {leaves.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                Tidak ada data pengajuan cuti atau izin aktif.
              </p>
            ) : (
              leaves.map((lve) => (
                <div
                  key={lve.leave_code}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#0F172A]">
                      {lve.employee_name} · {lve.leave_type}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-slate-500 mt-0.5">
                      {lve.leave_code} · {lve.date_range} ({lve.days} hari)
                    </p>
                    <p className="text-slate-600 mt-0.5">{lve.reason}</p>
                    <p
                      className={`text-[11px] font-semibold mt-1 ${
                        lve.status === 'Disetujui'
                          ? 'text-[#059669]'
                          : lve.status === 'Ditolak'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      Status: {lve.status}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {lve.status === 'Menunggu HRD' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void onDecideLeave(lve.leave_code, 'Disetujui')}
                          className="px-2.5 py-1 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-semibold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          <span>Setujui</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDecideLeave(lve.leave_code, 'Ditolak')}
                          className="px-2.5 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-semibold inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3 h-3" aria-hidden="true" />
                          <span>Tolak</span>
                        </button>
                      </>
                    )}
                    {canDeleteOperationalItems && (
                      <button
                        type="button"
                        onClick={() => void onDeleteLeave(lve.leave_code)}
                        aria-label={`Hapus pengajuan ${lve.leave_code}`}
                        className="px-2 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-red-50 hover:text-red-700 font-semibold inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#059669]" aria-hidden="true" />
              <h3 className="text-sm font-bold text-[#0F172A]">
                Pipeline Rekrutmen Internal PT DHID ({candidates.length})
              </h3>
            </div>
            <span className="text-[11px] font-semibold text-[#059669]">
              Staff HRD &amp; Admin dapat hapus
            </span>
          </div>

          <form
            onSubmit={handleCandSubmit}
            className="p-4 bg-slate-50/70 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            <input
              type="text"
              value={candName}
              onChange={(e) => setCandName(e.target.value)}
              placeholder="Nama kandidat..."
              aria-label="Nama kandidat rekrutmen"
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
            <input
              type="text"
              value={candRole}
              onChange={(e) => setCandRole(e.target.value)}
              placeholder="Posisi target..."
              aria-label="Posisi target rekrutmen"
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={candDept}
                onChange={(e) => setCandDept(e.target.value)}
                aria-label="Divisi target rekrutmen"
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#09090B] hover:bg-zinc-800 text-amber-300 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tambah</span>
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-200">
            {candidates.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                Belum ada kandidat rekrutmen di pipeline saat ini.
              </p>
            ) : (
              candidates.map((cand) => (
                <div
                  key={cand.candidate_code}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#0F172A]">{cand.full_name}</p>
                    <p className="text-slate-600 mt-0.5">
                      {cand.target_role} · {cand.target_department}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-slate-500 mt-0.5">
                      {cand.candidate_code}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label={`Tahap rekrutmen ${cand.full_name}`}
                      value={cand.stage}
                      onChange={(e) =>
                        void onAdvanceCandidateStage(
                          cand.candidate_code,
                          e.target.value as HrdRecruitmentCandidate['stage']
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#059669]"
                    >
                      <option value="Screening CV">Screening CV</option>
                      <option value="Wawancara User">Wawancara User</option>
                      <option value="Offering">Offering</option>
                      <option value="Diterima">Diterima</option>
                    </select>
                    {canDeleteOperationalItems && (
                      <button
                        type="button"
                        onClick={() => void onDeleteCandidate(cand.candidate_code)}
                        aria-label={`Hapus kandidat ${cand.full_name}`}
                        className="px-2 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-red-50 hover:text-red-700 font-semibold inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
