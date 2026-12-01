'use client';

/**
 * ============================================================================
 * ManStat: PaStaffDetailModal (รายละเอียดภาระงานรวมรายบุคคล PA — Phase 14.2)
 * ============================================================================
 * - Close-Locked: closes ONLY via top-right X or ปิดหน้าต่าง (no backdrop / Escape)
 * - Displays full untruncated PA details in 3 structured sections:
 *   1. Staff summary & ว 9/2564 compliance status
 *   2. Divisions & Administrative/Project Responsibilities (grouped by division)
 *   3. Assigned OBEC Reporting Systems (full code + full Thai/English name)
 * - Zero emojis, pure Lucide SVG icons with 8px gap, Dual Theme, Arabic numerals
 * ============================================================================
 */

import React, { useMemo } from 'react';
import {
  X,
  Award,
  Briefcase,
  Database,
  Clock,
  ClipboardList,
  Building2,
  UserCheck,
} from 'lucide-react';
import type { WorkloadItem } from '@/lib/data/schoolData';
import type { TimetableSemester } from '@/lib/data/timetableTypes';
import type { PaStaffSummaryRow } from '@/lib/regulations/pa-summary-utils';
import { OBEC_SYSTEM_CATALOG, OBEC_SYSTEM_CODE_ALIASES } from '@/lib/regulations/obec-admin-roles';
import {
  STANDARD_DIVISIONS,
  WORKLOAD_ADMIN_CATEGORY,
  normalizeDivisionName,
} from '@/lib/staffDivisions';

export interface PaStaffDetailModalProps {
  row: PaStaffSummaryRow | null;
  workloads: readonly WorkloadItem[];
  academicYear: string;
  semester: TimetableSemester;
  onClose: () => void;
}

const ADHOC_PROJECT_CATEGORY = 'งานโครงการ กิจกรรม และงานที่ได้รับมอบหมายพิเศษ';

export const PaStaffDetailModal: React.FC<PaStaffDetailModalProps> = ({
  row,
  workloads,
  academicYear,
  semester,
  onClose,
}) => {
  const obecCatalogMap = useMemo(() => {
    const map = new Map<string, (typeof OBEC_SYSTEM_CATALOG)[number]>();
    for (const item of OBEC_SYSTEM_CATALOG) {
      map.set(item.code, item);
    }
    for (const [legacyCode, canonicalCode] of Object.entries(OBEC_SYSTEM_CODE_ALIASES)) {
      const target = map.get(canonicalCode);
      if (target) map.set(legacyCode, target);
    }
    return map;
  }, []);

  const groupedResponsibilities = useMemo(() => {
    if (!row) return { byDivision: [] as Array<{ division: string; items: Array<{ title: string; role: string; isCo: boolean }> }>, projects: [] as Array<{ title: string; role: string; isCo: boolean }> };

    const cleanYear = (academicYear || '').trim();
    const relevantWorkloads = workloads.filter((w) => {
      if (cleanYear && cleanYear !== 'ALL' && (w.academicYear || '').trim() !== cleanYear) {
        return false;
      }
      const isPrimary = w.teacherId === row.teacherId;
      const isCo =
        !isPrimary &&
        Array.isArray(w.coResponsibleIds) &&
        w.coResponsibleIds.includes(row.teacherId);
      return isPrimary || isCo;
    });

    const divMap = new Map<string, Array<{ title: string; role: string; isCo: boolean }>>();
    const projects: Array<{ title: string; role: string; isCo: boolean }> = [];

    for (const w of relevantWorkloads) {
      const isCo = w.teacherId !== row.teacherId;
      if (w.category === WORKLOAD_ADMIN_CATEGORY) {
        const div = normalizeDivisionName(w.subGroupOrLevel) || 'ฝ่ายงานอื่น ๆ';
        const list = divMap.get(div) || [];
        list.push({
          title: w.title || '-',
          role: isCo ? 'ผู้ร่วมรับผิดชอบ' : w.roleInTask || 'ผู้รับผิดชอบหลัก',
          isCo,
        });
        divMap.set(div, list);
      } else if (w.category === ADHOC_PROJECT_CATEGORY) {
        projects.push({
          title: w.title || '-',
          role: isCo ? 'ผู้ร่วมรับผิดชอบ' : w.roleInTask || 'ผู้รับผิดชอบหลัก',
          isCo,
        });
      }
    }

    const orderedDivisions: Array<{
      division: string;
      items: Array<{ title: string; role: string; isCo: boolean }>;
    }> = [];

    for (const stdDiv of STANDARD_DIVISIONS) {
      const items = divMap.get(stdDiv);
      if (items && items.length > 0) {
        orderedDivisions.push({ division: stdDiv, items });
        divMap.delete(stdDiv);
      }
    }
    for (const [div, items] of divMap.entries()) {
      if (items.length > 0) {
        orderedDivisions.push({ division: div, items });
      }
    }

    return { byDivision: orderedDivisions, projects };
  }, [row, workloads, academicYear]);

  if (!row) return null;

  const statusBadgeClass =
    row.w9StatusLabel === 'ผ่านเกณฑ์'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/70'
      : row.w9StatusLabel === 'ต่ำกว่าเกณฑ์'
      ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/70'
      : row.w9StatusLabel === 'ผู้บริหารสถานศึกษา'
      ? 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/70'
      : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  const totalAdminTasks = row.adminRoles.length + row.projects.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pa-staff-detail-modal-title"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/65 dark:bg-black/80 backdrop-blur-xs p-4"
    >
      <div className="bg-white dark:bg-[#121822] border border-slate-200/90 dark:border-slate-700 rounded-2xl max-w-2xl w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl text-slate-800 dark:text-slate-200 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200/90 dark:border-slate-800 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="pa-staff-detail-modal-title"
                className="text-base font-bold text-slate-900 dark:text-white leading-snug"
              >
                {row.name}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {row.position} · ปีการศึกษา {academicYear} ภาคเรียนที่ {semester}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center h-9 w-9 sm:h-8 sm:w-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer shrink-0"
            title="ปิดหน้าต่าง"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 p-4 sm:p-6 overflow-y-auto space-y-5 text-xs">
          {/* Section 1: Staff Summary & ว 9/2564 Compliance */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Award className="w-4 h-4 text-sky-500 shrink-0" />
                <span>สรุปภาระงานสอนและเกณฑ์ ว 9/2564</span>
              </div>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border ${statusBadgeClass}`}
              >
                {row.w9StatusLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0d141d] border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Clock className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                  <span>สอน/สัปดาห์</span>
                </div>
                <div className="mt-1 text-base font-bold font-mono text-slate-900 dark:text-white">
                  {row.teachingHoursExclHomeroom}{' '}
                  <span className="text-[11px] font-sans font-normal text-slate-500">ชม.</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0d141d] border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <ClipboardList className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>สอนแทนสะสม</span>
                </div>
                <div className="mt-1 text-base font-bold font-mono text-slate-900 dark:text-white">
                  {row.substituteHours}{' '}
                  <span className="text-[11px] font-sans font-normal text-slate-500">
                    ชม. ({row.substituteCount} ครั้ง)
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0d141d] border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Briefcase className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>งานบริหาร/โครงการ</span>
                </div>
                <div className="mt-1 text-base font-bold font-mono text-slate-900 dark:text-white">
                  {totalAdminTasks}{' '}
                  <span className="text-[11px] font-sans font-normal text-slate-500">งาน</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0d141d] border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Database className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span>ระบบ สพฐ.</span>
                </div>
                <div className="mt-1 text-base font-bold font-mono text-slate-900 dark:text-white">
                  {row.obecSystems.length}{' '}
                  <span className="text-[11px] font-sans font-normal text-slate-500">ระบบ</span>
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Divisions & Administrative / Project Responsibilities */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Building2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>สังกัดฝ่ายงาน และงานบริหาร / โครงการพิเศษ</span>
            </div>

            {groupedResponsibilities.byDivision.length === 0 &&
            groupedResponsibilities.projects.length === 0 &&
            row.adminRoles.length === 0 &&
            row.projects.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0d141d] border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-center">
                ยังไม่มีรายการงานบริหาร 4 ฝ่ายหรือโครงการพิเศษในปีการศึกษานี้
              </div>
            ) : (
              <div className="space-y-2.5">
                {groupedResponsibilities.byDivision.map((group) => (
                  <div
                    key={group.division}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0d141d] border border-slate-200/80 dark:border-slate-800 space-y-2"
                  >
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {group.division}
                    </div>
                    <ul className="space-y-1.5">
                      {group.items.map((item, i) => (
                        <li
                          key={`${group.division}-${i}`}
                          className="flex items-start justify-between gap-2 text-slate-700 dark:text-slate-300"
                        >
                          <span className="leading-relaxed">• {item.title}</span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-medium shrink-0 border ${
                              item.isCo
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                : 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200/80 dark:border-sky-800/70'
                            }`}
                          >
                            {item.role}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                {groupedResponsibilities.projects.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0d141d] border border-slate-200/80 dark:border-slate-800 space-y-2">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      งานโครงการ กิจกรรม และงานที่ได้รับมอบหมายพิเศษ
                    </div>
                    <ul className="space-y-1.5">
                      {groupedResponsibilities.projects.map((proj, i) => (
                        <li
                          key={`proj-${i}`}
                          className="flex items-start justify-between gap-2 text-slate-700 dark:text-slate-300"
                        >
                          <span className="leading-relaxed">• {proj.title}</span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-medium shrink-0 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/70">
                            {proj.role}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Section 3: Assigned OBEC Reporting Systems */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Database className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>ระบบรายงาน สพฐ. ที่รับผิดชอบ ({row.obecSystems.length} ระบบ)</span>
            </div>

            {row.obecSystems.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0d141d] border border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-center">
                ยังไม่มีระบบรายงาน สพฐ. ที่ได้รับมอบหมาย
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-[#0d141d] overflow-hidden">
                {row.obecSystems.map((code) => {
                  const meta = obecCatalogMap.get(code);
                  return (
                    <div
                      key={code}
                      className="px-3.5 py-2.5 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md font-mono font-semibold text-[11px] bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/80 shrink-0 mt-0.5">
                          {code}
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 dark:text-white leading-snug">
                            {meta ? meta.name : code}
                          </div>
                          {meta && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {meta.division} · รอบรายงาน: {meta.cycle}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-3.5 border-t border-slate-200/90 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-medium transition-colors cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
