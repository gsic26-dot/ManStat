'use client';

/**
 * ============================================================================
 * ManStat: ViewMajorManpower (วิเคราะห์วิชาเอกและอัตรากำลัง — Phase 18.2)
 * ============================================================================
 * - 1:1 Header matching Sidebar ("วิเคราะห์วิชาเอกและอัตรากำลัง")
 * - Google Material 3 Pill Navigation (SegmentedTabs + compact filter pills)
 * - Powered by Phase 18.1 Pure Engine (calculateManpowerV23 + 12 OBEC groups)
 * - Dual Theme (Light/Dark), Zero-Emoji Lucide SVG, Mobile-First (360px–430px)
 * - Formula-safe CSV Export + Isolated A4 Landscape PrintView
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  PieChart,
  Download,
  Printer,
  AlertTriangle,
  Info,
  Users,
  UserCheck,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Sliders,
  Save,
  RotateCcw,
  Loader2,
  Sparkles,
  Building2,
  ShieldCheck,
  Minus,
  Plus,
  Calculator,
} from 'lucide-react';
import type {
  TeacherRecord,
  AcademicYearRecord,
  StudentCensusSnapshotRecord,
  SchoolInfoRecord,
} from '@/lib/data/schoolData';
import { isAdminRole, canManageSalaryPromotions } from '@/lib/auth/roles';
import { SegmentedTabs, type SegmentedTabItem } from '@/components/ui/SegmentedTabs';
import { buildCsvContent, triggerCsvDownload } from '@/lib/exports/hrExports';
import {
  OBEC_MAJOR_GROUPS,
  buildDefaultMajorQuotas,
  analyzeMajorManpower,
  type MajorQuotaConfigItem,
  type ObecMajorGroupCode,
  type RequestEligibilityStatus,
  type MajorGroupAnalysisRow,
} from '@/lib/regulations/major-manpower-analysis';
import { MajorManpowerPrintView } from './MajorManpowerPrintView';
import { MajorManpowerFormulaModal } from './MajorManpowerFormulaModal';

export interface ViewMajorManpowerProps {
  staffList: TeacherRecord[];
  schoolInfo: SchoolInfoRecord;
  currentUser: {
    id?: string;
    role?: string;
    position?: string;
    department?: string;
  } | null;
  currentRole: string;
  onStaffUpdated?: () => void;
}

type ActiveSubTab = 'matrix' | 'forecast' | 'settings';
type EligibilityFilter = 'ALL' | 'eligible' | 'conditional_vacancy' | 'ineligible';
type ForecastHorizon = 0 | 1 | 2 | 3 | 5;

const HORIZON_OPTIONS: ReadonlyArray<{ value: ForecastHorizon; label: string }> = [
  { value: 0, label: 'ปัจจุบัน (ปีนี้)' },
  { value: 1, label: '+1 ปี' },
  { value: 2, label: '+2 ปี' },
  { value: 3, label: '+3 ปี' },
  { value: 5, label: '+5 ปี' },
];

function getEligibilityBadgeClasses(status: RequestEligibilityStatus): string {
  switch (status) {
    case 'eligible':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70';
    case 'conditional_vacancy':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70';
    case 'ineligible':
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700';
  }
}

function formatCompletenessLabel(gap: number): string {
  if (gap < 0) return `ไม่ครบ (ขาด ${Math.abs(gap)})`;
  if (gap === 0) return 'ครบตามเกณฑ์';
  return `เกินเกณฑ์ (+${gap})`;
}

function getCompletenessTextClass(gap: number): string {
  if (gap < 0) return 'text-rose-600 dark:text-rose-400 font-semibold';
  if (gap === 0) return 'text-emerald-600 dark:text-emerald-400 font-medium';
  return 'text-sky-600 dark:text-sky-400 font-medium';
}

export const ViewMajorManpower: React.FC<ViewMajorManpowerProps> = ({
  staffList,
  schoolInfo,
  currentUser,
  currentRole,
  onStaffUpdated,
}) => {
  const canEdit = useMemo(
    () =>
      isAdminRole(currentRole) ||
      canManageSalaryPromotions(currentRole, currentUser?.position, currentUser?.department),
    [currentRole, currentUser?.position, currentUser?.department]
  );

  // Local staff copy so inline majorGroup overrides reflect immediately
  const [localStaff, setLocalStaff] = useState<TeacherRecord[]>(staffList);
  useEffect(() => {
    setLocalStaff(staffList);
  }, [staffList]);

  // Academic Years & Student Census Snapshots
  const [academicYears, setAcademicYears] = useState<AcademicYearRecord[]>([]);
  const [censusSnapshots, setCensusSnapshots] = useState<StudentCensusSnapshotRecord[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [selectedRoundCode, setSelectedRoundCode] = useState<'JUN_10' | 'NOV_10'>('JUN_10');
  const [loadingAcademic, setLoadingAcademic] = useState<boolean>(true);

  // Quotas state
  const [quotas, setQuotas] = useState<MajorQuotaConfigItem[]>([]);
  const [draftQuotas, setDraftQuotas] = useState<MajorQuotaConfigItem[]>([]);
  const [migrationPending, setMigrationPending] = useState<boolean>(false);
  const [loadingQuotas, setLoadingQuotas] = useState<boolean>(false);
  const [savingQuotas, setSavingQuotas] = useState<boolean>(false);
  const [savingTeacherId, setSavingTeacherId] = useState<string | null>(null);

  // UI state
  const [activeTab, setActiveTab] = useState<ActiveSubTab>('matrix');
  const [eligibilityFilter, setEligibilityFilter] = useState<EligibilityFilter>('ALL');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [forecastHorizon, setForecastHorizon] = useState<ForecastHorizon>(1);
  const [reviewFilterOnlyUnassigned, setReviewFilterOnlyUnassigned] = useState<boolean>(false);
  const [isPrintOpen, setIsPrintOpen] = useState<boolean>(false);
  const [isFormulaModalOpen, setIsFormulaModalOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  // 1. Load Academic Years & Census Snapshots
  useEffect(() => {
    let active = true;
    const loadAcademic = async () => {
      setLoadingAcademic(true);
      try {
        const res = await fetch('/api/admin/academic?schoolId=30030099', { cache: 'no-store' });
        const json = await res.json();
        if (!active) return;
        if (json?.success && json.data) {
          const years: AcademicYearRecord[] = Array.isArray(json.data.academicYears)
            ? json.data.academicYears
            : [];
          const snaps: StudentCensusSnapshotRecord[] = Array.isArray(json.data.censusSnapshots)
            ? json.data.censusSnapshots
            : [];
          const sortedYears = [...years].sort((a, b) => b.yearTh - a.yearTh);
          setAcademicYears(sortedYears);
          setCensusSnapshots(snaps);

          const defaultYear = sortedYears.find((y) => y.isActive) || sortedYears[0];
          if (defaultYear) {
            setSelectedYearId(defaultYear.id);
            const yearSnaps = snaps.filter((s) => s.academicYearId === defaultYear.id);
            const primary =
              yearSnaps.find((s) => s.isPrimaryForManpower) ||
              yearSnaps.find((s) => s.roundCode === 'JUN_10') ||
              yearSnaps[0];
            if (primary) {
              setSelectedRoundCode(primary.roundCode);
            }
          }
        }
      } catch (err) {
        console.error('[ViewMajorManpower] loadAcademic error:', err);
      } finally {
        if (active) setLoadingAcademic(false);
      }
    };
    loadAcademic();
    return () => {
      active = false;
    };
  }, []);

  const selectedYear = useMemo(
    () => academicYears.find((y) => y.id === selectedYearId) || academicYears[0] || null,
    [academicYears, selectedYearId]
  );

  const selectedYearTh = selectedYear?.yearTh ?? new Date().getFullYear() + 543;

  // When user changes academic year, snap roundCode to primary -> JUN_10 -> latest
  const handleSelectYear = (yearId: string) => {
    setSelectedYearId(yearId);
    const yearSnaps = censusSnapshots.filter((s) => s.academicYearId === yearId);
    const primary =
      yearSnaps.find((s) => s.isPrimaryForManpower) ||
      yearSnaps.find((s) => s.roundCode === 'JUN_10') ||
      yearSnaps[0];
    if (primary) {
      setSelectedRoundCode(primary.roundCode);
    }
  };

  const activeSnapshot = useMemo(() => {
    if (!selectedYear) return null;
    const yearSnaps = censusSnapshots.filter((s) => s.academicYearId === selectedYear.id);
    return (
      yearSnaps.find((s) => s.roundCode === selectedRoundCode) ||
      yearSnaps.find((s) => s.isPrimaryForManpower) ||
      yearSnaps[0] ||
      null
    );
  }, [censusSnapshots, selectedYear, selectedRoundCode]);

  // 2. Load Major Quotas for selected academic year
  const loadQuotas = useCallback(async (yearTh: number) => {
    setLoadingQuotas(true);
    try {
      const res = await fetch(
        `/api/admin/manpower?schoolId=30030099&academicYearTh=${encodeURIComponent(String(yearTh))}`,
        { cache: 'no-store' }
      );
      const json = await res.json();
      if (json?.success && json.data) {
        const list: MajorQuotaConfigItem[] = Array.isArray(json.data.quotas)
          ? json.data.quotas
          : [];
        setQuotas(list);
        setDraftQuotas(list);
        setMigrationPending(Boolean(json.data.migrationPending));
      }
    } catch (err) {
      console.error('[ViewMajorManpower] loadQuotas error:', err);
    } finally {
      setLoadingQuotas(false);
    }
  }, []);

  useEffect(() => {
    if (selectedYearTh) {
      loadQuotas(selectedYearTh);
    }
  }, [selectedYearTh, loadQuotas]);

  // Census input for V23/2563 engine
  const censusInput = useMemo(
    () => ({
      kStudents: activeSnapshot?.kindergartenStudents ?? 0,
      kRooms: activeSnapshot?.kindergartenClassrooms ?? 0,
      pStudents: activeSnapshot?.primaryStudents ?? 0,
      pRooms: activeSnapshot?.primaryClassrooms ?? 0,
      mLowerStudents: activeSnapshot?.secondaryStudents ?? 0,
      mLowerRooms: activeSnapshot?.secondaryClassrooms ?? 0,
    }),
    [activeSnapshot]
  );

  // Baseline analysis (horizon = 0)
  const baselineAnalysis = useMemo(
    () =>
      analyzeMajorManpower({
        teachers: localStaff,
        census: censusInput,
        quotas: quotas.length > 0 ? quotas : undefined,
        forecastHorizonYears: 0,
      }),
    [localStaff, censusInput, quotas]
  );

  // Forecast analysis (for Tab 2)
  const forecastAnalysis = useMemo(
    () =>
      analyzeMajorManpower({
        teachers: localStaff,
        census: censusInput,
        quotas: quotas.length > 0 ? quotas : undefined,
        forecastHorizonYears: forecastHorizon,
      }),
    [localStaff, censusInput, quotas, forecastHorizon]
  );

  const activeAnalysisForPrint = activeTab === 'forecast' ? forecastAnalysis : baselineAnalysis;

  const filteredMajorRows = useMemo(() => {
    if (eligibilityFilter === 'ALL') return baselineAnalysis.majorRows;
    return baselineAnalysis.majorRows.filter((r) => r.requestEligibility === eligibilityFilter);
  }, [baselineAnalysis.majorRows, eligibilityFilter]);

  const toggleGroupExpand = (code: string) => {
    setExpandedGroups((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  // Export CSV (UTF-8 BOM + Formula Injection safe)
  const handleExportCsv = () => {
    const analysis = activeTab === 'forecast' ? forecastAnalysis : baselineAnalysis;
    const headers = [
      'ลำดับ',
      'รหัสกลุ่มวิชาเอก',
      'กลุ่มวิชาเอกมาตรฐาน สพฐ.',
      'เกณฑ์ที่พึงมี',
      'ครู จ.18 จริง',
      'อัตราจ้าง/พนง.',
      'ขาด/เกิน',
      'สถานะความครบถ้วน',
      'สิทธิ์การขอ',
      'รายชื่อครู จ.18',
    ];
    const rows = analysis.majorRows.map((r, i) => [
      i + 1,
      r.majorGroupCode,
      r.majorGroupLabel,
      r.targetCount,
      r.actualCivil,
      r.actualContract,
      r.gap,
      formatCompletenessLabel(r.gap),
      r.requestEligibilityLabel,
      r.civilTeachers.map((t) => t.name).join(' / ') || '-',
    ]);
    const csv = buildCsvContent(headers, rows);
    const suffix =
      analysis.forecastHorizonYears > 0
        ? `Forecast_FY${analysis.targetFiscalYearBE}`
        : `AY${selectedYearTh}_${selectedRoundCode}`;
    triggerCsvDownload(csv, `ManStat_Major_Manpower_${suffix}.csv`);
  };

  // Save quotas (Tab 3)
  const handleSaveQuotas = async () => {
    if (!canEdit) return;
    setSavingQuotas(true);
    try {
      const res = await fetch('/api/admin/manpower', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_quotas',
          schoolId: '30030099',
          academicYearTh: selectedYearTh,
          quotas: draftQuotas,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        if (json?.migrationPending) setMigrationPending(true);
        showToast('error', json?.error || 'ไม่สามารถบันทึกเกณฑ์รายวิชาเอกได้');
        return;
      }
      setQuotas(draftQuotas);
      setMigrationPending(false);
      showToast('success', `บันทึกเกณฑ์รายวิชาเอกปีการศึกษา ${selectedYearTh} เรียบร้อยแล้ว`);
    } catch {
      showToast('error', 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setSavingQuotas(false);
    }
  };

  // Inline teacher majorGroup override
  const handleOverrideTeacherMajorGroup = async (
    teacherId: string,
    nextGroup: ObecMajorGroupCode | ''
  ) => {
    if (!canEdit) return;
    setSavingTeacherId(teacherId);
    const normalized: ObecMajorGroupCode | null = nextGroup === '' ? null : nextGroup;
    try {
      const res = await fetch('/api/admin/manpower', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_teacher_major_group',
          teacherId,
          majorGroup: normalized,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        if (json?.migrationPending) setMigrationPending(true);
        showToast('error', json?.error || 'ไม่สามารถอัปเดตกลุ่มวิชาเอกได้');
        return;
      }
      setLocalStaff((prev) =>
        prev.map((t) => (t.id === teacherId ? { ...t, majorGroup: normalized } : t))
      );
      setMigrationPending(false);
      onStaffUpdated?.();
      showToast(
        'success',
        normalized ? 'อัปเดตกลุ่มวิชาเอกบุคลากรเรียบร้อยแล้ว' : 'คืนค่าการจำแนกกลุ่มวิชาเอกอัตโนมัติแล้ว'
      );
    } catch {
      showToast('error', 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setSavingTeacherId(null);
    }
  };

  const handleApplyV23Defaults = () => {
    const defaults = buildDefaultMajorQuotas(baselineAnalysis.schoolTeacherQuota);
    setDraftQuotas(defaults);
  };

  const updateDraftTarget = (code: ObecMajorGroupCode, nextVal: number) => {
    const clamped = Math.max(0, Math.min(50, Math.round(nextVal)));
    setDraftQuotas((prev) =>
      prev.map((q) => (q.majorGroupCode === code ? { ...q, targetCount: clamped } : q))
    );
  };

  const updateDraftNotes = (code: ObecMajorGroupCode, notes: string) => {
    setDraftQuotas((prev) =>
      prev.map((q) => (q.majorGroupCode === code ? { ...q, notes: notes.slice(0, 300) } : q))
    );
  };

  const draftTotalTargets = useMemo(
    () => draftQuotas.reduce((sum, q) => sum + (Number(q.targetCount) || 0), 0),
    [draftQuotas]
  );

  // Main SegmentedTabs items
  const tabItems = useMemo<SegmentedTabItem<ActiveSubTab>[]>(() => {
    const base: SegmentedTabItem<ActiveSubTab>[] = [
      {
        id: 'matrix',
        label: 'ตารางวิเคราะห์วิชาเอก',
        icon: PieChart,
        badge: baselineAnalysis.eligibleMajors.length > 0 ? baselineAnalysis.eligibleMajors.length : undefined,
      },
      {
        id: 'forecast',
        label: 'คาดการณ์เกษียณ (What-If)',
        icon: Clock,
      },
    ];
    if (canEdit) {
      base.push({
        id: 'settings',
        label: 'ตั้งค่าเกณฑ์และจัดกลุ่มเอก',
        icon: Sliders,
      });
    }
    return base;
  }, [canEdit, baselineAnalysis.eligibleMajors.length]);

  const allTeachingForReview = useMemo(() => {
    const combined = [
      ...baselineAnalysis.civilTeachers.map((t) => ({ ...t, staffTypeLabel: 'ข้าราชการครู จ.18' })),
      ...baselineAnalysis.contractTeachers.map((t) => ({ ...t, staffTypeLabel: 'อัตราจ้าง / พนง.' })),
    ];
    if (reviewFilterOnlyUnassigned) {
      return combined.filter((t) => t.isUnassignedMajor || t.majorSource === 'fallback');
    }
    return combined;
  }, [baselineAnalysis.civilTeachers, baselineAnalysis.contractTeachers, reviewFilterOnlyUnassigned]);

  const renderMajorMatrixRows = (
    rows: MajorGroupAnalysisRow[],
    allowInlineOverride: boolean,
    newlyEligibleSet?: Set<ObecMajorGroupCode>
  ) => (
    <>
      {/* Desktop Table (md+) */}
      <div className="hidden md:block bg-white dark:bg-[#141b24] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/80 dark:bg-[#101822] text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200/90 dark:border-slate-800">
              <tr>
                <th scope="col" className="sticky left-0 z-10 bg-slate-100/95 dark:bg-[#101822] px-4 py-3 min-w-[210px]">
                  กลุ่มวิชาเอก
                </th>
                <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">เกณฑ์ที่พึงมี</th>
                <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">ครู จ.18</th>
                <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">อัตราจ้าง/พนง.</th>
                <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">ขาด/เกิน</th>
                <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">สถานะความครบถ้วน</th>
                <th scope="col" className="px-4 py-3 text-center whitespace-nowrap">สิทธิ์การขอ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    ไม่พบกลุ่มวิชาเอกที่ตรงตามตัวกรอง
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const isExpanded = Boolean(expandedGroups[row.majorGroupCode]);
                  const totalMembers = row.civilTeachers.length + row.contractTeachers.length;
                  const isNewlyEligible = newlyEligibleSet?.has(row.majorGroupCode) ?? false;

                  return (
                    <React.Fragment key={row.majorGroupCode}>
                      <tr
                        onClick={() => toggleGroupExpand(row.majorGroupCode)}
                        className="hover:bg-slate-50/90 dark:hover:bg-slate-800/35 transition-colors cursor-pointer"
                      >
                        <td className="sticky left-0 z-10 bg-white dark:bg-[#141b24] px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                          <div className="flex items-center gap-2 min-w-0">
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <span className="truncate">{row.majorGroupLabel}</span>
                            {isNewlyEligible && (
                              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                                เพิ่มสิทธิ์ใหม่
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {row.targetCount}
                        </td>
                        <td className="px-3 py-3 text-center font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                          {row.actualCivil}
                        </td>
                        <td className="px-3 py-3 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {row.actualContract}
                        </td>
                        <td className={`px-3 py-3 text-center font-mono tabular-nums ${getCompletenessTextClass(row.gap)}`}>
                          {row.gap > 0 ? `+${row.gap}` : row.gap}
                        </td>
                        <td className={`px-3 py-3 text-center whitespace-nowrap ${getCompletenessTextClass(row.gap)}`}>
                          {formatCompletenessLabel(row.gap)}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center justify-center px-2.5 py-1 rounded-full text-[11px] font-semibold border ${getEligibilityBadgeClasses(
                              row.requestEligibility
                            )}`}
                          >
                            {row.requestEligibilityLabel}
                          </span>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-slate-50/80 dark:bg-[#0f151e]">
                          <td colSpan={7} className="px-6 py-3.5">
                            {totalMembers === 0 ? (
                              <div className="text-xs text-slate-500 dark:text-slate-400 py-1">
                                ยังไม่มีบุคลากรสายการสอนในกลุ่มวิชาเอกนี้
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                  รายชื่อบุคลากรในกลุ่มวิชาเอก ({totalMembers} ท่าน)
                                </div>
                                <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#141b24]">
                                  {[
                                    ...row.civilTeachers.map((t) => ({ ...t, isCivil: true })),
                                    ...row.contractTeachers.map((t) => ({ ...t, isCivil: false })),
                                  ].map((member) => (
                                    <div
                                      key={member.id}
                                      className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                                    >
                                      <div className="min-w-0 space-y-0.5">
                                        <div className="flex items-center gap-2 flex-wrap">
                                          <span className="font-semibold text-slate-900 dark:text-white">
                                            {member.name}
                                          </span>
                                          <span
                                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                                              member.isCivil
                                                ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                                                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                            }`}
                                          >
                                            {member.isCivil ? 'ข้าราชการ จ.18' : 'อัตราจ้าง/พนง.'}
                                          </span>
                                          {member.isUnassignedMajor && (
                                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                                              ยังไม่ระบุวิชาเอก
                                            </span>
                                          )}
                                        </div>
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                                          <span>ตำแหน่ง: {member.position}</span>
                                          <span>เลขที่ตำแหน่ง: {member.positionNo || '-'}</span>
                                          <span>วิชาเอก: {member.major || 'ไม่ระบุ'}</span>
                                          <span>
                                            เกษียณ พ.ศ.: {member.retireFiscalYearBE ?? '-'}
                                          </span>
                                        </div>
                                      </div>

                                      {allowInlineOverride && canEdit && (
                                        <div className="flex items-center gap-1.5 shrink-0">
                                          <select
                                            aria-label={`กำหนดกลุ่มวิชาเอกของ ${member.name}`}
                                            disabled={savingTeacherId === member.id}
                                            value={
                                              member.majorSource === 'override'
                                                ? member.majorGroupCode
                                                : ''
                                            }
                                            onChange={(e) =>
                                              handleOverrideTeacherMajorGroup(
                                                member.id,
                                                e.target.value as ObecMajorGroupCode | ''
                                              )
                                            }
                                            className="h-8 bg-slate-50 dark:bg-[#101822] border border-slate-200 dark:border-slate-700 rounded-lg px-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
                                          >
                                            <option value="">อัตโนมัติ ({row.shortLabel})</option>
                                            {OBEC_MAJOR_GROUPS.map((g) => (
                                              <option key={g.code} value={g.code}>
                                                กำหนดเอง: {g.label}
                                              </option>
                                            ))}
                                          </select>
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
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

      {/* Mobile Card View (< md) */}
      <div className="md:hidden space-y-2.5">
        {rows.length === 0 ? (
          <div className="bg-white dark:bg-[#141b24] p-8 rounded-2xl border border-slate-200/90 dark:border-slate-800 text-center text-xs text-slate-400">
            ไม่พบกลุ่มวิชาเอกที่ตรงตามตัวกรอง
          </div>
        ) : (
          rows.map((row) => {
            const isExpanded = Boolean(expandedGroups[row.majorGroupCode]);
            const totalMembers = row.civilTeachers.length + row.contractTeachers.length;
            const isNewlyEligible = newlyEligibleSet?.has(row.majorGroupCode) ?? false;

            return (
              <div
                key={row.majorGroupCode}
                className="bg-white dark:bg-[#141b24] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleGroupExpand(row.majorGroupCode)}
                  className="w-full p-3.5 text-left space-y-2.5 min-h-[44px] cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                        {row.majorGroupLabel}
                      </div>
                      <div className={`text-xs mt-0.5 ${getCompletenessTextClass(row.gap)}`}>
                        {formatCompletenessLabel(row.gap)}
                        {isNewlyEligible ? ' · เพิ่มสิทธิ์ใหม่' : ''}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${getEligibilityBadgeClasses(
                        row.requestEligibility
                      )}`}
                    >
                      {row.requestEligibilityLabel}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-mono tabular-nums">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        เกณฑ์ {row.targetCount}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 font-semibold">
                        จ.18 {row.actualCivil}
                      </span>
                      {row.actualContract > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
                          อัตราจ้าง {row.actualContract}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        ผลต่าง {row.gap > 0 ? `+${row.gap}` : row.gap}
                      </span>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-2 bg-slate-50/70 dark:bg-[#0f151e]">
                    {totalMembers === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        ยังไม่มีบุคลากรสายการสอนในกลุ่มวิชาเอกนี้
                      </p>
                    ) : (
                      [
                        ...row.civilTeachers.map((t) => ({ ...t, isCivil: true })),
                        ...row.contractTeachers.map((t) => ({ ...t, isCivil: false })),
                      ].map((member) => (
                        <div
                          key={member.id}
                          className="p-2.5 rounded-xl bg-white dark:bg-[#141b24] border border-slate-200/80 dark:border-slate-800 space-y-1.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {member.name}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                                member.isCivil
                                  ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                              }`}
                            >
                              {member.isCivil ? 'จ.18' : 'อัตราจ้าง'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {member.position} · เลขที่ตำแหน่ง {member.positionNo || '-'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            วิชาเอก: {member.major || 'ไม่ระบุ'} · เกษียณ พ.ศ. {member.retireFiscalYearBE ?? '-'}
                          </div>
                          {allowInlineOverride && canEdit && (
                            <select
                              aria-label={`กำหนดกลุ่มวิชาเอกของ ${member.name}`}
                              disabled={savingTeacherId === member.id}
                              value={
                                member.majorSource === 'override' ? member.majorGroupCode : ''
                              }
                              onChange={(e) =>
                                handleOverrideTeacherMajorGroup(
                                  member.id,
                                  e.target.value as ObecMajorGroupCode | ''
                                )
                              }
                              className="w-full h-10 bg-slate-50 dark:bg-[#101822] border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 text-base text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500"
                            >
                              <option value="">อัตโนมัติ ({row.shortLabel})</option>
                              {OBEC_MAJOR_GROUPS.map((g) => (
                                <option key={g.code} value={g.code}>
                                  กำหนดเอง: {g.label}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </>
  );

  return (
    <div className="space-y-5">
      {/* Toast Notice */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 inset-x-4 sm:inset-x-auto sm:right-6 z-50 px-4 py-3 rounded-xl border shadow-lg text-xs font-medium flex items-center gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/90 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/90 dark:border-rose-800 dark:text-rose-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* 1. Minimalist 1:1 Header & Compact Toolbar */}
      <div className="bg-white dark:bg-[#141b24] p-4 sm:p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <PieChart className="w-5 h-5 text-indigo-500 dark:text-indigo-400 shrink-0" />
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
              วิเคราะห์วิชาเอกและอัตรากำลัง
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Academic Year Selector */}
            <select
              aria-label="เลือกปีการศึกษา"
              value={selectedYear?.id || ''}
              onChange={(e) => handleSelectYear(e.target.value)}
              disabled={loadingAcademic || academicYears.length === 0}
              className="h-10 sm:h-9 bg-slate-50 dark:bg-[#101822] border border-slate-200/90 dark:border-slate-700 rounded-lg px-2.5 text-base sm:text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500 cursor-pointer"
            >
              {academicYears.length === 0 ? (
                <option value="">ปีการศึกษา {selectedYearTh}</option>
              ) : (
                academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    ปีการศึกษา {y.yearTh}
                    {y.isActive ? ' (ปัจจุบัน)' : ''}
                  </option>
                ))
              )}
            </select>

            {/* Census Round Toggle (Google M3 Pill Bar) */}
            <div
              role="tablist"
              aria-label="รอบข้อมูลนักเรียน"
              className="h-9 p-1 rounded-full inline-flex items-center gap-0.5 bg-slate-100/90 dark:bg-[#13151a] border border-slate-200/80 dark:border-white/[0.08]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedRoundCode === 'JUN_10'}
                onClick={() => setSelectedRoundCode('JUN_10')}
                className={`h-7 px-3 rounded-full text-xs whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  selectedRoundCode === 'JUN_10'
                    ? 'bg-[#d3e3fd] text-[#041e49] dark:bg-[#004a77] dark:text-[#c2e7ff] font-semibold'
                    : 'bg-transparent text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                10 มิ.ย.
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={selectedRoundCode === 'NOV_10'}
                onClick={() => setSelectedRoundCode('NOV_10')}
                className={`h-7 px-3 rounded-full text-xs whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  selectedRoundCode === 'NOV_10'
                    ? 'bg-[#d3e3fd] text-[#041e49] dark:bg-[#004a77] dark:text-[#c2e7ff] font-semibold'
                    : 'bg-transparent text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                10 พ.ย.
              </button>
            </div>

            {/* Icon-Only Formula & Criteria Guide (h-9 w-9) */}
            <button
              type="button"
              onClick={() => setIsFormulaModalOpen(true)}
              title="สูตรและวิธีคำนวณเกณฑ์อัตรากำลัง (ว 23/2563)"
              aria-label="ดูสูตรและวิธีคำนวณเกณฑ์อัตรากำลัง"
              className="inline-flex items-center justify-center h-9 w-9 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 transition-colors cursor-pointer shrink-0"
            >
              <Calculator className="w-4 h-4 shrink-0" />
            </button>

            {/* Icon-Only CSV Export (h-9 w-9) */}
            <button
              type="button"
              onClick={handleExportCsv}
              title="ส่งออกรายงาน CSV"
              aria-label="ส่งออกรายงาน CSV"
              className="inline-flex items-center justify-center h-9 w-9 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 transition-colors cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" />
            </button>

            {/* Icon-Only A4 Print (h-9 w-9) */}
            <button
              type="button"
              onClick={() => setIsPrintOpen(true)}
              title="พิมพ์รายงาน A4 แนวนอน"
              aria-label="พิมพ์รายงาน A4 แนวนอน"
              className="inline-flex items-center justify-center h-9 w-9 rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer shrink-0"
            >
              <Printer className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>

        {/* Graceful Notice Banners */}
        {migrationPending && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/70 text-amber-800 dark:text-amber-200 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>
              กำลังคำนวณด้วยเกณฑ์มาตรฐานเริ่มต้น — กรุณารันไฟล์{' '}
              <code className="font-mono font-semibold">027_major_manpower_quotas.sql</code> ใน
              Supabase SQL Editor เพื่อเปิดใช้งานการบันทึกเกณฑ์รายวิชาเอกและจัดกลุ่มบุคลากร
            </span>
          </div>
        )}

        {activeSnapshot && activeSnapshot.secondaryClassrooms === 0 && (
          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>
              ข้อมูลรอบวันที่ {selectedRoundCode === 'NOV_10' ? '10 พ.ย.' : '10 มิ.ย.'} มีจำนวนห้องเรียนระดับ ม.ต้น ={' '}
              <strong className="font-mono">0 ห้อง</strong> (สูตร ว 23/2563 จึงยังไม่บวกอัตราครู ม.ต้น) — หากโรงเรียนเปิดสอนระดับ ม.1–ม.3 กรุณาตรวจสอบและบันทึกจำนวนห้อง ม.ต้น ที่หน้า{' '}
              <strong>ศูนย์ผู้ดูแลระบบ → ข้อมูลสถานศึกษา</strong>
            </span>
          </div>
        )}

        {baselineAnalysis.quotaAlignmentWarning !== 'balanced' && (
          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>
              ผลรวมเกณฑ์รายวิชาเอก ({baselineAnalysis.totalConfiguredMajorTargets} อัตรา){' '}
              {baselineAnalysis.quotaAlignmentWarning === 'over_allocated' ? 'มากกว่า' : 'น้อยกว่า'}{' '}
              กรอบอัตรากำลัง ว 23/2563 ({baselineAnalysis.schoolTeacherQuota} อัตรา)
            </span>
          </div>
        )}

        {baselineAnalysis.unassignedMajorCount > 0 && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/60 text-sky-800 dark:text-sky-200 text-xs">
            <Info className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <span>
              พบครูที่ยังไม่ระบุวิชาเอกในทะเบียนประวัติ {baselineAnalysis.unassignedMajorCount} ท่าน
              (ระบบจัดกลุ่มอัตโนมัติจากกลุ่มสาระ/ค่าเริ่มต้น)
            </span>
          </div>
        )}
      </div>

      {/* 2. Top 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>กรอบอัตรากำลังครู (ว 23/2563)</span>
            <Building2 className="w-4 h-4 text-sky-500 shrink-0" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {baselineAnalysis.schoolTeacherQuota}{' '}
            <span className="text-xs font-normal text-slate-500">อัตรา</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {baselineAnalysis.manpowerV23.summaryStudentsAndRooms}
          </div>
          <div
            className="text-[11px] font-mono tabular-nums text-sky-700 dark:text-sky-300/90 truncate"
            title={
              baselineAnalysis.manpowerV23.teacherDetails.isSmallSchoolFormula
                ? `อ.+ป. ${baselineAnalysis.manpowerV23.teacherDetails.kpStudents} คน (${baselineAnalysis.manpowerV23.teacherDetails.kpTeachers}) + ม.ต้น ${censusInput.mLowerRooms} ห้อง (${baselineAnalysis.manpowerV23.teacherDetails.mLowerTeachers})`
                : `สูตรชั่วโมงสอน: อ.${censusInput.kRooms} · ป.${censusInput.pRooms} · ม.ต้น ${censusInput.mLowerRooms} ห้อง`
            }
          >
            {baselineAnalysis.manpowerV23.teacherDetails.isSmallSchoolFormula
              ? `อ.+ป. ${baselineAnalysis.manpowerV23.teacherDetails.kpStudents} คน (${baselineAnalysis.manpowerV23.teacherDetails.kpTeachers}) + ม.ต้น ${censusInput.mLowerRooms} ห้อง (${baselineAnalysis.manpowerV23.teacherDetails.mLowerTeachers})`
              : `อ.${censusInput.kRooms} · ป.${censusInput.pRooms} · ม.ต้น ${censusInput.mLowerRooms} ห้อง`}
          </div>
        </div>

        <div className="bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>ข้าราชการครูจริง (จ.18)</span>
            <UserCheck className="w-4 h-4 text-indigo-500 shrink-0" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {baselineAnalysis.actualCivilTeachers}{' '}
            <span className="text-xs font-normal text-slate-500">อัตรา</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            อัตราจ้าง {baselineAnalysis.actualContractTeachers} · ผู้บริหาร {baselineAnalysis.actualExecutives}
          </div>
        </div>

        <div className="bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>สถานะอัตรากำลังรวม</span>
            <Users className="w-4 h-4 text-amber-500 shrink-0" />
          </div>
          <div
            className={`text-xl sm:text-2xl font-bold font-mono tabular-nums ${
              baselineAnalysis.schoolGap < 0
                ? 'text-rose-600 dark:text-rose-400'
                : baselineAnalysis.schoolGap === 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-sky-600 dark:text-sky-400'
            }`}
          >
            {baselineAnalysis.schoolGap < 0
              ? `ขาด ${Math.abs(baselineAnalysis.schoolGap)}`
              : baselineAnalysis.schoolGap === 0
                ? 'ครบเกณฑ์'
                : `เกิน +${baselineAnalysis.schoolGap}`}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {baselineAnalysis.manpowerV23.teacherDetails.isSmallSchoolFormula
              ? 'เกณฑ์โรงเรียนขนาดเล็ก (≤ 119 คน)'
              : 'เกณฑ์ชั่วโมงสอน (≥ 120 คน)'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>วิชาเอกที่ขอได้</span>
            <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {baselineAnalysis.eligibleMajors.length}{' '}
            <span className="text-xs font-normal text-slate-500">กลุ่ม</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            ขอได้เมื่อมีอัตราว่าง: {baselineAnalysis.conditionalMajors.length} กลุ่ม
          </div>
        </div>
      </div>

      {/* 3. Google Material 3 Pill Bar Tabs */}
      <SegmentedTabs
        ariaLabel="มุมมองวิเคราะห์วิชาเอกและอัตรากำลัง"
        activeId={activeTab}
        onChange={setActiveTab}
        columnsClassName={canEdit ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}
        items={tabItems}
      />

      {/* ================================================================= */}
      {/* TAB 1: ตารางวิเคราะห์วิชาเอก (Main Matrix)                         */}
      {/* ================================================================= */}
      {activeTab === 'matrix' && (
        <div className="space-y-4">
          {/* Quick Eligibility Filter Pills (Equal-Width 4-Column Google M3 Pill Bar) */}
          <div className="space-y-2">
            <div
              role="tablist"
              aria-label="กรองตามสิทธิ์การขออัตรากำลัง"
              className="grid grid-cols-2 sm:grid-cols-4 w-full gap-1 p-1 rounded-2xl sm:rounded-full bg-slate-100/90 dark:bg-[#13151a] border border-slate-200/80 dark:border-white/[0.08]"
            >
              {(() => {
                const ineligibleCount = baselineAnalysis.majorRows.filter(
                  (r) => r.requestEligibility === 'ineligible'
                ).length;
                return (
                  [
                    { id: 'ALL', label: `ทั้งหมด (${baselineAnalysis.majorRows.length})` },
                    { id: 'eligible', label: `ขอได้ (${baselineAnalysis.eligibleMajors.length})` },
                    {
                      id: 'conditional_vacancy',
                      label: `ขอได้เมื่อมีอัตราว่าง (${baselineAnalysis.conditionalMajors.length})`,
                    },
                    { id: 'ineligible', label: `ครบ/เกินเกณฑ์ (${ineligibleCount})` },
                  ] as const
                );
              })().map((pill) => {
                const isActive = eligibilityFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setEligibilityFilter(pill.id)}
                    title={pill.label}
                    className={`w-full min-w-0 min-h-[38px] sm:h-9 px-3 rounded-full text-xs inline-flex items-center justify-center whitespace-nowrap transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-[#d3e3fd] text-[#041e49] dark:bg-[#004a77] dark:text-[#c2e7ff] font-semibold'
                        : 'bg-transparent text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="truncate">{pill.label}</span>
                  </button>
                );
              })}
            </div>

            {loadingQuotas && (
              <div className="flex justify-end">
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>กำลังโหลดเกณฑ์...</span>
                </span>
              </div>
            )}
          </div>

          {renderMajorMatrixRows(filteredMajorRows, true)}

          {/* Footer Summary: Executives, Support Staff & Excluded Retired */}
          <div className="bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-sky-500 shrink-0" />
                <strong>สายบริหาร (ผอ./รอง ผอ.):</strong> {baselineAnalysis.actualExecutives} /{' '}
                {baselineAnalysis.executiveQuota} อัตรา
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-amber-500 shrink-0" />
                <strong>สายสนับสนุน:</strong> {baselineAnalysis.actualSupportStaff} /{' '}
                {baselineAnalysis.supportQuota} อัตรา ({baselineAnalysis.manpowerV23.supportLabel})
              </span>
            </div>
            {baselineAnalysis.excludedRetired.length > 0 && (
              <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                คัดออกผู้เกษียณอายุแล้ว {baselineAnalysis.excludedRetired.length} ท่าน
              </span>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: คาดการณ์เกษียณ (What-If Retirement Forecast)                */}
      {/* ================================================================= */}
      {activeTab === 'forecast' && (
        <div className="space-y-4">
          {/* Horizon Selector (Google M3 Pill Bar) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                จำลองอัตรากำลังล่วงหน้าตามปีงบประมาณเกษียณ (กฎ 1 ตุลาคม)
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                ปีเป้าหมายที่จำลอง: <strong>ปีงบประมาณ พ.ศ. {forecastAnalysis.targetFiscalYearBE}</strong>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="ระยะเวลาคาดการณ์เกษียณ"
              className="h-9 p-1 rounded-full inline-flex items-center gap-0.5 bg-slate-100/90 dark:bg-[#13151a] border border-slate-200/80 dark:border-white/[0.08] max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {HORIZON_OPTIONS.map((opt) => {
                const isActive = forecastHorizon === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setForecastHorizon(opt.value)}
                    className={`h-7 px-3 rounded-full text-xs whitespace-nowrap transition-all duration-200 cursor-pointer shrink-0 ${
                      isActive
                        ? 'bg-[#d3e3fd] text-[#041e49] dark:bg-[#004a77] dark:text-[#c2e7ff] font-semibold'
                        : 'bg-transparent text-slate-600 dark:text-slate-300 font-medium hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Forecast Impact Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                ครู จ.18 เกษียณภายในปี พ.ศ. {forecastAnalysis.targetFiscalYearBE}
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
                {forecastAnalysis.retiringTeachers.length}{' '}
                <span className="text-xs font-normal text-slate-500">ท่าน</span>
              </div>
            </div>
            <div className="bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                ครู จ.18 คงเหลือเทียบกรอบ ว 23/2563
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {forecastAnalysis.actualCivilTeachers} / {forecastAnalysis.schoolTeacherQuota}{' '}
                <span className="text-xs font-normal text-slate-500">อัตรา</span>
              </div>
            </div>
            <div className="bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                วิชาเอกที่เปลี่ยนเป็น &quot;ขอได้&quot; เพิ่มขึ้น
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                {forecastAnalysis.newlyEligibleMajors.length}{' '}
                <span className="text-xs font-normal text-slate-500">กลุ่ม</span>
              </div>
            </div>
          </div>

          {/* Retiring Teachers List */}
          <div className="bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                รายชื่อข้าราชการครูที่จะเกษียณอายุราชการ (พ.ศ. {forecastAnalysis.currentFiscalYearBE} –{' '}
                {forecastAnalysis.targetFiscalYearBE})
              </h2>
              <span className="text-xs font-mono text-slate-500">
                {forecastAnalysis.retiringTeachers.length} ท่าน
              </span>
            </div>

            {forecastAnalysis.retiringTeachers.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                ไม่มีข้าราชการครูสายการสอนที่จะเกษียณอายุราชการในช่วงเวลาที่เลือก
              </p>
            ) : (
              <div className="divide-y divide-slate-200/80 dark:divide-slate-800/70 rounded-xl border border-slate-200/80 dark:border-slate-800">
                {forecastAnalysis.retiringTeachers.map((t) => {
                  const groupMeta = OBEC_MAJOR_GROUPS.find((g) => g.code === t.majorGroupCode);
                  return (
                    <div
                      key={t.id}
                      className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {t.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          เลขที่ตำแหน่ง {t.positionNo || '-'} · กลุ่มวิชาเอก:{' '}
                          {groupMeta?.label || t.majorGroupCode}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold font-mono bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70 shrink-0">
                        เกษียณ พ.ศ. {t.retireFiscalYearBE}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Projected Major Gap Table / Cards */}
          {renderMajorMatrixRows(
            forecastAnalysis.majorRows,
            false,
            new Set(forecastAnalysis.newlyEligibleMajors)
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: ตั้งค่าเกณฑ์และจัดกลุ่มเอก (Admin / HR Only)                */}
      {/* ================================================================= */}
      {activeTab === 'settings' && canEdit && (
        <div className="space-y-5">
          {/* Live Quota Alignment Bar */}
          <div className="bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                กำหนดเกณฑ์จำนวนครูที่พึงมีรายกลุ่มวิชาเอก (ปีการศึกษา {selectedYearTh})
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                กด &quot;กระจายเกณฑ์อัตโนมัติ&quot; เพื่อตั้งต้นตัวเลขตามกรอบ ว 23/2563 จากนั้นปรับจำนวนแต่ละเอกตามมติโรงเรียน แล้วกด &quot;บันทึกเกณฑ์&quot;
              </p>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                ผลรวมเกณฑ์ที่ตั้งไว้:{' '}
                <strong
                  className={
                    draftTotalTargets === baselineAnalysis.schoolTeacherQuota
                      ? 'text-emerald-600 dark:text-emerald-400 font-mono'
                      : 'text-amber-600 dark:text-amber-400 font-mono'
                  }
                >
                  {draftTotalTargets}
                </strong>{' '}
                / กรอบ ว 23/2563:{' '}
                <strong className="font-mono text-slate-900 dark:text-white">
                  {baselineAnalysis.schoolTeacherQuota}
                </strong>{' '}
                อัตรา
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleApplyV23Defaults}
                title="ช่วยกระจายตัวเลขเกณฑ์ตั้งต้นให้ครบตามกรอบ ว 23/2563 อัตโนมัติ (ยังไม่บันทึกจนกว่าจะกดปุ่มบันทึกเกณฑ์)"
                className="inline-flex items-center justify-center gap-1.5 h-9 min-w-[160px] px-3.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>กระจายเกณฑ์อัตโนมัติ</span>
              </button>
              <button
                type="button"
                disabled={savingQuotas}
                onClick={handleSaveQuotas}
                title="บันทึกเกณฑ์จำนวนครูที่พึงมีทั้ง 12 กลุ่มวิชาเอกลงฐานข้อมูลเพื่อใช้วิเคราะห์ครบ/ไม่ครบและสิทธิ์การขอ"
                className="inline-flex items-center justify-center gap-1.5 h-9 min-w-[128px] px-4 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                {savingQuotas ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <Save className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>บันทึกเกณฑ์</span>
              </button>
            </div>
          </div>

          {/* Editable 12-Row Quota Form */}
          <div className="bg-white dark:bg-[#141b24] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs divide-y divide-slate-200/80 dark:divide-slate-800/70">
            {draftQuotas.map((item, idx) => (
              <div
                key={item.majorGroupCode}
                className="p-3.5 sm:px-5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0 sm:w-64 shrink-0">
                  <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[11px] font-mono font-semibold inline-flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="text-xs sm:text-sm font-medium text-slate-900 dark:text-white truncate">
                    {item.majorGroupLabel}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 justify-end">
                  <input
                    type="text"
                    value={item.notes}
                    onChange={(e) => updateDraftNotes(item.majorGroupCode, e.target.value)}
                    placeholder="หมายเหตุ (ถ้ามี)..."
                    className="h-10 sm:h-8 flex-1 sm:max-w-xs bg-slate-50 dark:bg-[#101822] border border-slate-200/90 dark:border-slate-700 rounded-lg px-2.5 text-base sm:text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-sky-500"
                  />

                  <div className="inline-flex items-center gap-1 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => updateDraftTarget(item.majorGroupCode, item.targetCount - 1)}
                      aria-label={`ลดเกณฑ์ ${item.majorGroupLabel}`}
                      className="h-10 w-10 sm:h-8 sm:w-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5 shrink-0" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      aria-label={`เกณฑ์ที่พึงมี ${item.majorGroupLabel}`}
                      value={item.targetCount}
                      onChange={(e) =>
                        updateDraftTarget(item.majorGroupCode, parseInt(e.target.value, 10) || 0)
                      }
                      className="h-10 sm:h-8 w-16 text-center font-mono tabular-nums bg-slate-50 dark:bg-[#101822] border border-slate-200/90 dark:border-slate-700 rounded-lg text-base sm:text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => updateDraftTarget(item.majorGroupCode, item.targetCount + 1)}
                      aria-label={`เพิ่มเกณฑ์ ${item.majorGroupLabel}`}
                      className="h-10 w-10 sm:h-8 sm:w-8 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Teacher Major Group Quick Review Section */}
          <div className="bg-white dark:bg-[#141b24] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  ตรวจสอบและปรับกลุ่มวิชาเอกรายบุคคล (Override)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  หากครูจบวิชาเอกผสมหรือระบบจำแนกไม่ตรง สามารถกำหนดกลุ่มวิชาเอกมาตรฐานได้ทันที
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={reviewFilterOnlyUnassigned}
                  onChange={(e) => setReviewFilterOnlyUnassigned(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600"
                />
                <span>เฉพาะผู้ที่ยังไม่ระบุวิชาเอก ({baselineAnalysis.unassignedMajorCount})</span>
              </label>
            </div>

            {allTeachingForReview.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                ไม่มีรายการที่ต้องตรวจสอบตามเงื่อนไขที่เลือก
              </p>
            ) : (
              <div className="divide-y divide-slate-200/80 dark:divide-slate-800/70 rounded-xl border border-slate-200/80 dark:border-slate-800">
                {allTeachingForReview.map((member) => {
                  const groupMeta = OBEC_MAJOR_GROUPS.find((g) => g.code === member.majorGroupCode);
                  return (
                    <div
                      key={member.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                          <span>{member.name}</span>
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {member.staffTypeLabel}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          วิชาเอกในทะเบียน: {member.major || 'ยังไม่ระบุ'} · กลุ่มสาระ:{' '}
                          {member.department || '-'}
                        </div>
                      </div>

                      <select
                        aria-label={`กำหนดกลุ่มวิชาเอกของ ${member.name}`}
                        disabled={savingTeacherId === member.id}
                        value={member.majorSource === 'override' ? member.majorGroupCode : ''}
                        onChange={(e) =>
                          handleOverrideTeacherMajorGroup(
                            member.id,
                            e.target.value as ObecMajorGroupCode | ''
                          )
                        }
                        className="h-10 sm:h-8 w-full sm:w-56 bg-slate-50 dark:bg-[#101822] border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 text-base sm:text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer shrink-0"
                      >
                        <option value="">อัตโนมัติ ({groupMeta?.shortLabel || '-'})</option>
                        {OBEC_MAJOR_GROUPS.map((g) => (
                          <option key={g.code} value={g.code}>
                            กำหนดเอง: {g.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Formula & Criteria Guide Modal (Close-Locked) */}
      {isFormulaModalOpen && (
        <MajorManpowerFormulaModal
          analysis={activeAnalysisForPrint}
          censusInput={censusInput}
          academicYearTh={selectedYearTh}
          roundCode={selectedRoundCode}
          onClose={() => setIsFormulaModalOpen(false)}
        />
      )}

      {/* A4 Landscape Print View Modal */}
      {isPrintOpen && (
        <MajorManpowerPrintView
          analysis={activeAnalysisForPrint}
          academicYearTh={selectedYearTh}
          roundCode={selectedRoundCode}
          schoolName={schoolInfo.schoolName}
          affiliation={schoolInfo.affiliation}
          directorName={schoolInfo.directorName}
          directorPosition={schoolInfo.directorPosition}
          onClose={() => setIsPrintOpen(false)}
        />
      )}
    </div>
  );
};
