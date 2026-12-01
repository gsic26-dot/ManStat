'use client';

/**
 * ============================================================================
 * ManStat: ViewLeaveRequests (รายการคำร้องและประวัติการลา)
 * ============================================================================
 * - Tabular view of all leave requests (Pending, Approved, Rejected)
 * - Filtering by status, leave type, and teacher name search
 * - Direct link to print official A4 with QR code (/leave/print/[id])
 * - Direct approval / rejection actions for Supervisor / Director
 * - Zero Emojis, Pure Lucide SVG Icons, 8px Standard Spacing
 * ============================================================================
 */

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  FileText,
  CheckCircle2,
  Clock,
  XCircle,
  Printer,
  Eye,
  AlertCircle,
  FileCheck,
  Trash2,
  X,
  ChevronRight,
  QrCode,
  RotateCcw,
} from 'lucide-react';
import { ExpandableSearch } from '@/components/ui/ExpandableSearch';
import { FilterToggleButton } from '@/components/ui/FilterToggleButton';
import { LeaveRequestRecord, TeacherRecord } from '@/lib/data/schoolData';
import { formatStaffName } from '@/lib/regulations/staff-formatting';
import { getLeaveCountingRule } from '@/lib/regulations/leave-calculator';
import { isZeroDayLeaveType } from '@/lib/regulations/leaveTypes';
import { formatPDPAProtectedLeaveReason, isCivilServantForSalary, isAdminRole } from '@/lib/auth/roles';

interface ViewLeaveRequestsProps {
  onOpenSubmitModal?: () => void;
  onLeaveMutated?: () => void;
}

export function ViewLeaveRequests({ onOpenSubmitModal, onLeaveMutated }: ViewLeaveRequestsProps) {
  const [requests, setRequests] = useState<LeaveRequestRecord[]>([]);
  const [teachersList, setTeachersList] = useState<TeacherRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'pending' | 'approved' | 'rejected'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'sick' | 'personal' | 'vacation'>('ALL');
  const [employmentFilter, setEmploymentFilter] = useState<'ALL' | 'civil_servant' | 'temporary_employee'>('ALL');
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequestRecord | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [currentRole, setCurrentRole] = useState<string>('teacher');
  const [rejectModalReq, setRejectModalReq] = useState<LeaveRequestRecord | null>(null);
  const [rejectRemarkInput, setRejectRemarkInput] = useState('');
  const [deleteModalReq, setDeleteModalReq] = useState<LeaveRequestRecord | null>(null);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);

  const canManage = isAdminRole(currentRole);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const storedRole = localStorage.getItem('manstat_auth_role');
        const storedUser = localStorage.getItem('manstat_auth_user');
        if (storedRole) setCurrentRole(storedRole);
        if (storedUser) setCurrentUser(JSON.parse(storedUser));
      } catch {}
    }
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.user) {
          setCurrentUser(res.user);
          setCurrentRole(res.user.role || 'teacher');
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let isMounted = true;
    fetch('/api/admin/leave')
      .then((r) => r.json())
      .then((res) => {
        if (res.success && Array.isArray(res.data) && isMounted) {
          setRequests(res.data);
        }
      })
      .catch(() => {});

    fetch('/api/admin/staff', { cache: 'no-store' })
      .then((r) => r.json())
      .then((res) => {
        if (res.success && Array.isArray(res.data) && isMounted) {
          setTeachersList(res.data);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const filteredRequests = requests.filter((req) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      (req.teacherName || '').toLowerCase().includes(q) ||
      (req.docNo || '').toLowerCase().includes(q) ||
      (req.reason || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || req.status === statusFilter;
    const matchesType = typeFilter === 'ALL' || req.leaveType === typeFilter;

    let matchesEmployment = true;
    if (employmentFilter !== 'ALL') {
      const matchStaff = teachersList.find((t) => t.id === req.teacherId || t.employeeCode === req.teacherId);
      const isCivil = matchStaff
        ? ((matchStaff.employment_type || (matchStaff as any).employmentType) ? (matchStaff.employment_type || (matchStaff as any).employmentType) === 'civil_servant' : isCivilServantForSalary(matchStaff))
        : !['STF-001', 'STF-002', 'STF-003', 'TCH-014'].includes(req.teacherId);
      matchesEmployment = employmentFilter === 'civil_servant' ? isCivil : !isCivil;
    }

    return matchesSearch && matchesStatus && matchesType && matchesEmployment;
  });

  const handleApprove = async (id: string) => {
    if (!canManage) return;
    setActionError(null);
    setIsActionLoading(true);
    try {
      const res = await fetch('/api/admin/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          status: 'approved',
          currentStep: 3,
          directorRemark: 'อนุมัติผ่านระบบ ManStat',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setActionError(json.error || `ไม่สามารถอนุมัติคำร้องขอลาได้ (HTTP ${res.status})`);
        return;
      }

      setRequests((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: 'approved',
                currentStep: 3,
                directorRemark: 'อนุมัติผ่านระบบ ManStat',
              }
            : r
        )
      );
      if (selectedRequest?.id === id) {
        setSelectedRequest((prev) =>
          prev
            ? {
                ...prev,
                status: 'approved',
                currentStep: 3,
                directorRemark: 'อนุมัติผ่านระบบ ManStat',
              }
            : null
        );
      }
      onLeaveMutated?.();
    } catch {
      setActionError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่ออนุมัติคำร้องขอลาได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!canManage || !rejectModalReq) return;
    const id = rejectModalReq.id;
    const remark = `ไม่อนุมัติ: ${rejectRemarkInput.trim() || 'ภาระงานไม่เอื้ออำนวย'}`;
    setActionError(null);
    setIsActionLoading(true);
    try {
      const res = await fetch('/api/admin/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          status: 'rejected',
          currentStep: 3,
          directorRemark: remark,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setActionError(json.error || `ไม่สามารถปฏิเสธคำร้องขอลาได้ (HTTP ${res.status})`);
        return;
      }

      setRequests((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: 'rejected',
                currentStep: 3,
                directorRemark: remark,
              }
            : r
        )
      );
      if (selectedRequest?.id === id) {
        setSelectedRequest((prev) =>
          prev
            ? {
                ...prev,
                status: 'rejected',
                currentStep: 3,
                directorRemark: remark,
              }
            : null
        );
      }
      setRejectModalReq(null);
      setRejectRemarkInput('');
      onLeaveMutated?.();
    } catch {
      setActionError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อปฏิเสธคำร้องขอลาได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!canManage || !deleteModalReq) return;
    const id = deleteModalReq.id;
    setIsActionLoading(true);
    try {
      const res = await fetch(`/api/admin/leave?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) return;

      setRequests((prev) => prev.filter((r) => r.id !== id));
      if (selectedRequest?.id === id) {
        setSelectedRequest(null);
      }
      setDeleteModalReq(null);
      onLeaveMutated?.();
    } catch {
      setActionError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อลบคำร้องขอลาได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Action Bar */}
      <div className="bg-white dark:bg-[#141b24] p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-5 h-5 text-sky-500 shrink-0" />
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white whitespace-nowrap">
              รายการคำร้องและประวัติการลา
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <ExpandableSearch
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="ค้นหาชื่อครู, เลขที่หนังสือ, เหตุผลการลา..."
              size="sm"
            />
            <FilterToggleButton
              isOpen={isFiltersOpen}
              activeCount={
                (employmentFilter !== 'ALL' ? 1 : 0) +
                (statusFilter !== 'ALL' ? 1 : 0) +
                (typeFilter !== 'ALL' ? 1 : 0)
              }
              onToggle={() => setIsFiltersOpen((prev) => !prev)}
              size="sm"
              title="ตัวกรองคำร้องขอลา"
            />
          </div>
        </div>

        {/* Collapsible Secondary Filter Panel (Phase 14.6) */}
        {isFiltersOpen && (
          <div className="pt-3 border-t border-slate-200/90 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
            <select
              aria-label="กรองตามประเภทบุคลากร"
              value={employmentFilter}
              onChange={(e) => setEmploymentFilter(e.target.value as 'ALL' | 'civil_servant' | 'temporary_employee')}
              className="h-10 sm:h-9 w-full sm:w-auto bg-slate-50 dark:bg-[#111822] border border-slate-200/90 dark:border-slate-700/80 rounded-lg px-3 text-base sm:text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer font-medium"
            >
              <option value="ALL" className="bg-white dark:bg-[#171a21] text-slate-900 dark:text-slate-100">บุคลากรทุกประเภท</option>
              <option value="civil_servant" className="bg-white dark:bg-[#171a21] text-slate-900 dark:text-slate-100">ข้าราชการครู</option>
              <option value="temporary_employee" className="bg-white dark:bg-[#171a21] text-slate-900 dark:text-slate-100">ลูกจ้าง / สายสนับสนุน</option>
            </select>

            <select
              aria-label="กรองตามสถานะคำร้อง"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'pending' | 'approved' | 'rejected')}
              className="h-10 sm:h-9 w-full sm:w-auto bg-slate-50 dark:bg-[#111822] border border-slate-200/90 dark:border-slate-700/80 rounded-lg px-3 text-base sm:text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
            >
              <option value="ALL" className="bg-white dark:bg-[#171a21] text-slate-900 dark:text-slate-100">สถานะทั้งหมด</option>
              <option value="pending" className="bg-white dark:bg-[#171a21] text-slate-900 dark:text-slate-100">รออนุมัติ</option>
              <option value="approved" className="bg-white dark:bg-[#171a21] text-slate-900 dark:text-slate-100">อนุมัติแล้ว</option>
              <option value="rejected" className="bg-white dark:bg-[#171a21] text-slate-900 dark:text-slate-100">ไม่อนุมัติ</option>
            </select>

            <select
              aria-label="กรองตามประเภทการลา"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | 'sick' | 'personal' | 'vacation')}
              className="h-10 sm:h-9 w-full sm:w-auto bg-slate-50 dark:bg-[#111822] border border-slate-200/90 dark:border-slate-700/80 rounded-lg px-3 text-base sm:text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
            >
              <option value="ALL" className="bg-white dark:bg-[#171a21] text-slate-900 dark:text-slate-100">ทุกประเภทการลา</option>
              <option value="sick" className="bg-white dark:bg-[#171a21] text-slate-900 dark:text-slate-100">ลาป่วย</option>
              <option value="personal" className="bg-white dark:bg-[#171a21] text-slate-900 dark:text-slate-100">ลากิจส่วนตัว</option>
              <option value="vacation" className="bg-white dark:bg-[#171a21] text-slate-900 dark:text-slate-100">ลาพักผ่อน</option>
            </select>

            {(employmentFilter !== 'ALL' || statusFilter !== 'ALL' || typeFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setEmploymentFilter('ALL');
                  setStatusFilter('ALL');
                  setTypeFilter('ALL');
                }}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-600 hover:text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 dark:hover:text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>ล้างตัวกรอง</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Phase 13.4 (P1-11): Surface API / network errors instead of silent failure */}
      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300 text-xs font-medium"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="px-2 py-0.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 font-semibold cursor-pointer shrink-0"
          >
            ปิด
          </button>
        </div>
      )}

      {/* Mobile Card View (< md) — Phase 16.2 */}
      <div className="md:hidden space-y-3">
        {filteredRequests.length === 0 ? (
          <div className="bg-white dark:bg-[#111822] rounded-2xl border border-slate-200/90 dark:border-slate-800 p-8 text-center text-slate-500 shadow-sm">
            <div className="flex flex-col items-center justify-center gap-2 text-xs">
              <AlertCircle className="w-6 h-6 text-slate-500" />
              <span>ไม่พบข้อมูลรายการคำร้องขอลา</span>
            </div>
          </div>
        ) : (
          filteredRequests.map((req) => {
            const posDisplay = (req.position || '-').replace('ผู้อำนวยการสถานศึกษา', 'ผอ.สถานศึกษา');
            const daysLabel = (() => {
              const rawType = req.leaveTypeName || req.leaveType;
              if (isZeroDayLeaveType(rawType)) return '0 วัน (ไม่ตัดโควตา)';
              const rule = getLeaveCountingRule(rawType);
              if (rule?.calculationCountingMode === 'continuous') {
                return `${req.totalDays} วัน (นับต่อเนื่อง)`;
              }
              return `${req.totalDays} วันทำการ`;
            })();

            return (
              <div
                key={`mobile-${req.id}`}
                onClick={() => setSelectedRequest(req)}
                className="bg-white dark:bg-[#111822] rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-sm space-y-3 active:scale-[0.99] transition-transform cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {formatStaffName(req.teacherName)}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {posDisplay}
                    </div>
                  </div>
                  <div className="shrink-0">
                    {req.status === 'approved' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>อนุมัติแล้ว</span>
                      </span>
                    )}
                    {req.status === 'pending' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>รอพิจารณา</span>
                      </span>
                    )}
                    {req.status === 'rejected' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>ไม่อนุมัติ</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 font-medium rounded-full ${
                      req.leaveType === 'sick'
                        ? 'bg-rose-500/10 text-rose-600 dark:text-rose-300 border border-rose-500/30'
                        : req.leaveType === 'personal'
                        ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                        : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                    }`}
                  >
                    {req.leaveTypeName}
                  </span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {new Date(req.startDate).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} –{' '}
                    {new Date(req.endDate).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}
                  </span>
                  <span className="font-mono font-semibold text-sky-600 dark:text-sky-400">
                    ({daysLabel})
                  </span>
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800/80"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="font-mono text-[11px] text-slate-400 truncate">{req.docNo}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedRequest(req)}
                      className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-200 text-xs font-medium cursor-pointer"
                    >
                      <Eye className="w-4 h-4 shrink-0" />
                      <span>รายละเอียด</span>
                    </button>
                    <Link
                      href={`/leave/print/${req.id}`}
                      target="_blank"
                      title="พิมพ์แบบฟอร์ม A4"
                      aria-label="พิมพ์แบบฟอร์ม A4"
                      className="inline-flex items-center justify-center h-10 w-10 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-600 hover:text-sky-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-sky-300"
                    >
                      <Printer className="w-4 h-4 shrink-0" />
                    </Link>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => setDeleteModalReq(req)}
                        title="ลบคำร้อง"
                        aria-label="ลบคำร้อง"
                        className="inline-flex items-center justify-center h-10 w-10 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 dark:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Requests Table (md+) */}
      <div className="hidden md:block bg-white dark:bg-[#111822] rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-[#16202c] text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200/90 dark:border-slate-800 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="w-10 px-3 py-3 text-center"></th>
                <th className="px-4 py-3 sticky left-0 z-10 bg-slate-50 dark:bg-[#16202c]">ผู้ขอลา / ตำแหน่ง</th>
                <th className="px-4 py-3">ประเภทการลา</th>
                <th className="px-4 py-3">ช่วงวันที่ลา &amp; จำนวน</th>
                <th className="px-4 py-3 text-center min-w-[120px]">สถานะ</th>
                <th className="px-4 py-3 text-center min-w-[110px]">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/60 font-sans">
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertCircle className="w-6 h-6 text-slate-600" />
                      <span>ไม่พบข้อมูลรายการคำร้องขอลา</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => {
                  const isExpanded = expandedId === req.id;
                  const posDisplay = (req.position || '-').replace('ผู้อำนวยการสถานศึกษา', 'ผอ.สถานศึกษา');
                  return (
                    <React.Fragment key={req.id}>
                      <tr
                        onClick={() => toggleExpand(req.id)}
                        className={`hover:bg-slate-50 dark:hover:bg-[#162231]/60 transition-colors cursor-pointer ${
                          isExpanded ? 'bg-slate-100/70 dark:bg-[#15202e]' : ''
                        }`}
                      >
                        <td className="w-10 px-3 py-3.5 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleExpand(req.id);
                            }}
                            className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/50 transition-colors duration-200"
                            title={isExpanded ? 'ย่อรายละเอียด' : 'ดูรายละเอียดเพิ่มเติม'}
                          >
                            <ChevronRight
                              className={`w-4 h-4 transition-transform duration-200 ${
                                isExpanded ? 'rotate-90 text-sky-400' : ''
                              }`}
                            />
                          </button>
                        </td>
                        <td className="px-4 py-3.5 sticky left-0 z-10 bg-white dark:bg-[#111822]">
                          <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[200px]" title={formatStaffName(req.teacherName)}>{formatStaffName(req.teacherName)}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5 truncate max-w-[200px]" title={req.position}>{posDisplay}</div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-2.5 py-0.5 text-xs font-medium rounded-full ${
                              req.leaveType === 'sick'
                                ? 'bg-rose-500/10 text-rose-300 border border-rose-500/30'
                                : req.leaveType === 'personal'
                                ? 'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                                : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                            }`}
                          >
                            {req.leaveTypeName}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs">
                          <div className="text-slate-800 dark:text-slate-200">
                            {new Date(req.startDate).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} – {new Date(req.endDate).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}
                          </div>
                          <div className="text-sky-400 font-semibold mt-0.5 text-[11px]">
                            {(() => {
                              const rawType = req.leaveTypeName || req.leaveType;
                              if (isZeroDayLeaveType(rawType)) return '0 วัน (ไม่ตัดโควตา)';
                              const rule = getLeaveCountingRule(rawType);
                              if (rule?.calculationCountingMode === 'continuous') {
                                return `${req.totalDays} วัน (นับต่อเนื่อง)`;
                              }
                              return `${req.totalDays} วันทำการ`;
                            })()}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          {req.status === 'approved' && (
                            <span className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 px-2.5 py-0.5 text-xs font-medium rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>อนุมัติแล้ว</span>
                            </span>
                          )}
                          {req.status === 'pending' && (
                            <span className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 px-2.5 py-0.5 text-xs font-medium rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>รอพิจารณา</span>
                            </span>
                          )}
                          {req.status === 'rejected' && (
                            <span className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 px-2.5 py-0.5 text-xs font-medium rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30">
                              <XCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>ไม่อนุมัติ</span>
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedRequest(req)}
                              title="ดูรายละเอียดฉบับเต็ม"
                              className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/50 transition-colors duration-200"
                            >
                              <Eye className="w-4 h-4 shrink-0" />
                            </button>
                            <Link
                              href={`/leave/print/${req.id}`}
                              target="_blank"
                              title="พิมพ์แบบฟอร์ม A4"
                              className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 p-1.5 rounded-md text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors duration-200"
                            >
                              <Printer className="w-4 h-4 shrink-0" />
                            </Link>
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => setDeleteModalReq(req)}
                                title="ลบคำร้อง"
                                className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 p-1.5 rounded-md text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors duration-200 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4 shrink-0" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Detail Panel */}
                      {isExpanded && (
                        <tr className="bg-slate-50/90 dark:bg-[#0b1016]/90 border-y border-slate-200/90 dark:border-slate-800/80">
                          <td colSpan={6} className="px-6 py-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                              <div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">เลขที่เอกสาร &amp; วันที่ยื่น</div>
                                <div className="font-mono text-sky-400 font-medium">{req.docNo}</div>
                                <div className="text-slate-400 text-[11px] mt-0.5">
                                  ยื่นเมื่อ: {new Date(req.submittedAt).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </div>
                              </div>

                              <div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">ครูผู้ปฏิบัติหน้าที่แทน</div>
                                <div className="text-slate-800 dark:text-slate-200 font-medium">{formatStaffName(req.substituteTeacherName || 'ไม่มีการระบุ')}</div>
                                <div className="text-slate-400 text-[11px] mt-0.5">กลุ่มสาระ: {req.department}</div>
                              </div>

                              <div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">คำสั่ง/ความเห็นผู้อำนวยการ</div>
                                <div className="text-slate-800 dark:text-slate-200">{req.directorRemark || req.supervisorRemark || 'ยังไม่มีความเห็นเพิ่มเติม'}</div>
                              </div>

                              <div className="flex flex-col justify-between">
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-1">ลิงก์และเอกสารทางการ</div>
                                <div className="flex items-center gap-2">
                                  <Link
                                    href={`/verify/leave/${encodeURIComponent(req.docNo)}`}
                                    target="_blank"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200/80 text-slate-700 hover:text-slate-900 border border-slate-200/90 dark:bg-[#121822] dark:hover:bg-slate-800/70 dark:text-slate-300 dark:hover:text-white dark:border-slate-800/80 text-xs transition-colors duration-200"
                                  >
                                    <QrCode className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                    <span>ตรวจสอบ QR</span>
                                  </Link>
                                  <Link
                                    href={`/leave/print/${req.id}`}
                                    target="_blank"
                                    title="พิมพ์ใบลา A4"
                                    aria-label="พิมพ์ใบลา A4"
                                    className="inline-flex items-center justify-center h-8 w-8 rounded-md bg-slate-100 hover:bg-slate-200/80 text-slate-700 hover:text-slate-900 border border-slate-200/90 dark:bg-[#121822] dark:hover:bg-slate-800/70 dark:text-slate-300 dark:hover:text-white dark:border-slate-800/80 transition-colors duration-200 shrink-0"
                                  >
                                    <Printer className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
                                  </Link>
                                </div>
                              </div>
                            </div>

                            {req.reason && (
                              <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-800/60 text-xs">
                                <span className="text-[11px] text-slate-400">เหตุผลความจำเป็น: </span>
                                <span className="text-slate-800 dark:text-slate-200">
                                  {formatPDPAProtectedLeaveReason(req, currentUser, currentRole)}
                                </span>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Details & Action Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#141d27] border border-slate-200/90 dark:border-slate-700 rounded-2xl max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl text-slate-800 dark:text-slate-200">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/90 dark:border-slate-800 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0">
              <div className="flex items-center gap-2 text-sky-400 font-bold text-sm min-w-0">
                <FileText className="w-4 h-4 shrink-0" />
                <span className="truncate">รายละเอียดคำร้องขอลา ({selectedRequest.docNo})</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="inline-flex items-center justify-center h-9 w-9 sm:h-8 sm:w-8 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors duration-200 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 space-y-3 text-xs text-slate-700 dark:text-slate-300">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 dark:bg-[#0e141c] p-3 rounded-lg border border-slate-200/80 dark:border-slate-800">
                <div>
                  <span className="text-slate-500">ผู้ขอลา:</span>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{formatStaffName(selectedRequest.teacherName)}</p>
                </div>
                <div>
                  <span className="text-slate-500">สังกัด / กลุ่มสาระ:</span>
                  <p className="font-medium text-slate-700 dark:text-slate-200 mt-0.5">{selectedRequest.department}</p>
                </div>
                <div>
                  <span className="text-slate-500">ประเภทการลา:</span>
                  <p className="font-medium text-sky-600 dark:text-sky-300 mt-0.5">
                    {selectedRequest.leaveTypeName} ({selectedRequest.totalDays} วัน)
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">ผู้ปฏิบัติหน้าที่แทน:</span>
                  <p className="font-medium text-slate-700 dark:text-slate-200 mt-0.5">{formatStaffName(selectedRequest.substituteTeacherName)}</p>
                </div>
              </div>

              <div>
                <span className="text-slate-500 block mb-1">เหตุผลและความจำเป็น:</span>
                <p className="bg-slate-50 dark:bg-[#0e141c] p-3 rounded-lg border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200">
                  {formatPDPAProtectedLeaveReason(selectedRequest, currentUser, currentRole)}
                </p>
              </div>

              {selectedRequest.supervisorRemark && (
                <div>
                  <span className="text-slate-500 block mb-1">ความเห็นผู้บังคับบัญชาชั้นต้น:</span>
                  <p className="bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-lg text-amber-800 dark:text-amber-200">
                    {selectedRequest.supervisorRemark}
                  </p>
                </div>
              )}

              {selectedRequest.directorRemark && (
                <div>
                  <span className="text-slate-500 block mb-1">คำสั่งผู้อำนวยการ:</span>
                  <p className="bg-emerald-500/10 border border-emerald-500/20 p-2.5 rounded-lg text-emerald-800 dark:text-emerald-200">
                    {selectedRequest.directorRemark}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-t border-slate-200/90 dark:border-slate-800 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/leave/print/${selectedRequest.id}`}
                  target="_blank"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-700 hover:text-slate-900 border border-slate-200/90 dark:bg-[#121822] dark:hover:bg-slate-800/70 dark:text-slate-300 dark:hover:text-white dark:border-slate-800/80 text-xs font-medium transition-colors duration-200"
                >
                  <Printer className="w-3.5 h-3.5 shrink-0" />
                  <span>พิมพ์ใบลา A4</span>
                </Link>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => setDeleteModalReq(selectedRequest)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-xs font-medium transition-colors duration-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>ลบคำร้อง</span>
                  </button>
                )}
              </div>

              {canManage && selectedRequest.status === 'pending' ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isActionLoading}
                    onClick={() => {
                      setRejectModalReq(selectedRequest);
                      setRejectRemarkInput('');
                    }}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-xs font-medium transition-colors duration-200 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>ไม่อนุมัติ</span>
                  </button>
                  <button
                    type="button"
                    disabled={isActionLoading}
                    onClick={() => handleApprove(selectedRequest.id)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white border border-transparent text-xs font-medium transition-colors duration-200 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>อนุมัติคำร้อง</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-700 hover:text-slate-900 border border-slate-200/90 dark:bg-[#121822] dark:hover:bg-slate-800/70 dark:text-slate-300 dark:hover:text-white dark:border-slate-800/80 text-xs font-medium transition-colors duration-200 cursor-pointer"
                >
                  ปิดหน้าต่าง
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal (Admin Only — Close-Locked) */}
      {rejectModalReq && canManage && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="bg-white dark:bg-[#141d27] border border-slate-200/90 dark:border-slate-700 rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-6 shadow-2xl space-y-4 text-slate-800 dark:text-slate-200">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-sm">
              <XCircle className="w-5 h-5 shrink-0" />
              <span>ระบุเหตุผลการไม่อนุมัติ ({rejectModalReq.docNo})</span>
            </div>
            <textarea
              rows={3}
              value={rejectRemarkInput}
              onChange={(e) => setRejectRemarkInput(e.target.value)}
              placeholder="กรุณาระบุเหตุผลการไม่อนุมัติ..."
              className="w-full bg-slate-50 dark:bg-[#0e141c] border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-base sm:text-xs text-slate-900 dark:text-white focus:outline-none focus:border-rose-500"
            />
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/90 dark:border-slate-800">
              <button
                type="button"
                disabled={isActionLoading}
                onClick={() => setRejectModalReq(null)}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isActionLoading}
                onClick={handleConfirmReject}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
              >
                {isActionLoading ? 'กำลังบันทึก...' : 'ยืนยันไม่อนุมัติ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal (Admin Only — Close-Locked) */}
      {deleteModalReq && canManage && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="bg-white dark:bg-[#141d27] border border-slate-200/90 dark:border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-slate-800 dark:text-slate-200">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>ยืนยันการลบคำร้องขอลา</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              คุณแน่ใจหรือไม่ว่าต้องการลบคำร้องเลขที่ <span className="font-mono font-semibold text-slate-900 dark:text-white">{deleteModalReq.docNo}</span> ออกจากระบบฐานข้อมูล?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/90 dark:border-slate-800">
              <button
                type="button"
                disabled={isActionLoading}
                onClick={() => setDeleteModalReq(null)}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isActionLoading}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
              >
                {isActionLoading ? 'กำลังลบ...' : 'ลบคำร้อง'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
