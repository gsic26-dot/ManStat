'use client';

/**
 * ============================================================================
 * ManStat: MajorManpowerFormulaModal (Phase 18.2.2)
 * ============================================================================
 * - Close-Locked modal explaining ก.ค.ศ. ว 23/2563 criteria & live school math
 * - Mobile-responsive (max-h-[90dvh] flex flex-col overflow-hidden)
 * - Dual Theme (Light/Dark), Zero-Emoji Lucide SVG, Arabic numerals (0-9)
 * ============================================================================
 */

import React from 'react';
import {
  Calculator,
  X,
  BookOpen,
  Scale,
  CheckCircle2,
  Clock,
  Info,
} from 'lucide-react';
import type { MajorManpowerAnalysisResult } from '@/lib/regulations/major-manpower-analysis';
import type { ManpowerInput } from '@/lib/regulations/manpower-v23-2563';

export interface MajorManpowerFormulaModalProps {
  analysis: MajorManpowerAnalysisResult;
  censusInput: ManpowerInput;
  academicYearTh: number;
  roundCode: 'JUN_10' | 'NOV_10';
  onClose: () => void;
}

export const MajorManpowerFormulaModal: React.FC<MajorManpowerFormulaModalProps> = ({
  analysis,
  censusInput,
  academicYearTh,
  roundCode,
  onClose,
}) => {
  const roundLabel = roundCode === 'NOV_10' ? '10 พฤศจิกายน' : '10 มิถุนายน';
  const v23 = analysis.manpowerV23;
  const td = v23.teacherDetails;

  const kStudents = censusInput.kStudents ?? 0;
  const kRooms = censusInput.kRooms ?? 0;
  const pStudents = censusInput.pStudents ?? 0;
  const pRooms = censusInput.pRooms ?? 0;
  const mLowerStudents = censusInput.mLowerStudents ?? 0;
  const mLowerRooms = censusInput.mLowerRooms ?? 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="สูตรและเกณฑ์การคำนวณอัตรากำลัง ว 23/2563"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 dark:bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="bg-white dark:bg-[#121822] border border-slate-200/90 dark:border-slate-800/80 rounded-2xl max-w-2xl w-full max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl text-slate-800 dark:text-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-200/90 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border border-sky-200/70 dark:border-sky-800/60 shrink-0">
              <Calculator className="w-5 h-5 shrink-0" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                สูตรและเกณฑ์การคำนวณอัตรากำลัง (ว 23/2563)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                หลักเกณฑ์ ก.ค.ศ. และกติกาการประเมินสิทธิ์ขออัตรากำลังรายวิชาเอก
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            title="ปิดหน้าต่าง"
            className="inline-flex items-center justify-center h-9 w-9 sm:h-8 sm:w-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5 shrink-0" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 space-y-5 text-xs">
          {/* =============================================================== */}
          {/* SECTION 1: การคำนวณจริงของโรงเรียนในรอบที่เลือก                    */}
          {/* =============================================================== */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Calculator className="w-4 h-4 text-sky-500 shrink-0" />
              <span>1. การคำนวณจริงของโรงเรียนในรอบที่เลือก</span>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0e141d] border border-slate-200/80 dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  ปีการศึกษา {academicYearTh} · รอบข้อมูลวันที่ {roundLabel}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/70">
                  {td.isSmallSchoolFormula
                    ? 'เกณฑ์โรงเรียนขนาดเล็ก (≤ 119 คน)'
                    : 'เกณฑ์ชั่วโมงสอน (≥ 120 คน)'}
                </span>
              </div>

              {/* Tier Breakdown */}
              <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
                <div className="p-2 rounded-lg bg-white dark:bg-[#141b24] border border-slate-200/80 dark:border-slate-800">
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">ปฐมวัย (อ.1–อ.3)</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {kStudents} คน · {kRooms} ห้อง
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-[#141b24] border border-slate-200/80 dark:border-slate-800">
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">ประถม (ป.1–ป.6)</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {pStudents} คน · {pRooms} ห้อง
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-[#141b24] border border-slate-200/80 dark:border-slate-800">
                  <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">ม.ต้น (ม.1–ม.3)</div>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {mLowerStudents} คน · {mLowerRooms} ห้อง
                  </div>
                </div>
              </div>

              {/* Step-by-step equation */}
              <div className="p-3 rounded-lg bg-white dark:bg-[#141b24] border border-slate-200/80 dark:border-slate-800 space-y-1.5 font-mono tabular-nums">
                <div className="font-sans text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  สมการคำนวณสายงานการสอน (ครูผู้สอน):
                </div>
                {td.isSmallSchoolFormula ? (
                  <>
                    <div className="text-slate-700 dark:text-slate-300">
                      • ปฐมวัย + ประถม ({td.kpStudents} คน) = <strong>{td.kpTeachers}</strong> อัตรา
                    </div>
                    <div className="text-slate-700 dark:text-slate-300">
                      • มัธยมศึกษาตอนต้น ({mLowerRooms} ห้อง × 30 ชม. ÷ 20) ={' '}
                      <strong>{td.mLowerTeachers}</strong> อัตรา
                    </div>
                    <div className="pt-1 border-t border-slate-100 dark:border-slate-800 text-slate-900 dark:text-white font-semibold">
                      รวมดิบ {td.kpTeachers} + {td.mLowerTeachers} = {td.rawTotalTeachers} → ปัดเศษ (≥ 0.50 ปัดขึ้น) ={' '}
                      <span className="text-sky-600 dark:text-sky-400">{v23.teachers} อัตรา</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-slate-700 dark:text-slate-300">
                      • ({kRooms}×20 + {pRooms}×25 + {mLowerRooms}×30) ÷ 20 ={' '}
                      <strong>{td.rawTotalTeachers.toFixed(2)}</strong> อัตรา
                    </div>
                    <div className="pt-1 border-t border-slate-100 dark:border-slate-800 text-slate-900 dark:text-white font-semibold">
                      ปัดเศษ (≥ 0.50 ปัดขึ้น) ={' '}
                      <span className="text-sky-600 dark:text-sky-400">{v23.teachers} อัตรา</span>
                    </div>
                  </>
                )}
              </div>

              {/* Management & Support summary */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>
                  <strong>สายบริหาร:</strong> ผอ. {v23.director} · รอง ผอ. {v23.viceDirector}
                </span>
                <span>
                  <strong>สายสนับสนุน:</strong> {v23.supportStaff} อัตรา ({v23.supportLabel})
                </span>
              </div>
            </div>
          </section>

          {/* =============================================================== */}
          {/* SECTION 2: ตารางอ้างอิงหลักเกณฑ์ ก.ค.ศ. ว 23/2563                */}
          {/* =============================================================== */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <BookOpen className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>2. ตารางอ้างอิงหลักเกณฑ์ ก.ค.ศ. ว 23/2563</span>
            </div>

            <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100/90 dark:bg-[#101822] text-slate-600 dark:text-slate-400 font-semibold">
                  <tr>
                    <th className="px-3 py-2">เงื่อนไขขนาดสถานศึกษา</th>
                    <th className="px-3 py-2">สูตรคำนวณกรอบอัตราครูผู้สอน</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70">
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200 align-top">
                      นักเรียนรวม ≤ 119 คน
                      <div className="text-[11px] font-normal text-slate-500">(โรงเรียนขนาดเล็ก / ขยายโอกาส)</div>
                    </td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300 space-y-1">
                      <div>
                        • <strong>ปฐมวัย + ประถม:</strong> 1–40 คน = 1–4 อัตรา · 41–80 คน = <strong>6 อัตรา</strong> · 81–119 คน = <strong>8 อัตรา</strong>
                      </div>
                      <div>
                        • <strong>ม.ต้น:</strong> (จำนวนห้อง ม.ต้น × 30 ชม.) ÷ 20 แล้วรวมกับ อ.+ป. ปัดเศษ ≥ 0.50 ขึ้นเป็น 1 อัตรา
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200 align-top">
                      นักเรียนรวม ≥ 120 คน
                    </td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                      (ห้อง อ.×20 + ห้อง ป.×25 + ห้อง ม.ต้น×30 + ห้อง ม.ปลาย×35) ÷ 20 แล้วปัดเศษ ≥ 0.50 ขึ้นเป็น 1 อัตรา
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200 align-top">
                      การนับตัวจริง (จ.18)
                    </td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                      นับเฉพาะ <strong>ข้าราชการครูสายการสอนที่ยังไม่เกษียณอายุราชการ</strong> แยกผู้บริหาร (ผอ./รอง ผอ.) และครูอัตราจ้าง/พนักงานราชการออกจากการหักโควตา จ.18
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* =============================================================== */}
          {/* SECTION 3: กติกาการตัดสินสถานะ "ขอได้ / ขอไม่ได้"                 */}
          {/* =============================================================== */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Scale className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>3. กติกาการตัดสินสถานะ &quot;ครบ/ไม่ครบ&quot; และ &quot;สิทธิ์การขออัตรากำลัง&quot;</span>
            </div>

            <div className="space-y-2">
              <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-emerald-800 dark:text-emerald-300">ขอได้:</span>{' '}
                  <span className="text-slate-700 dark:text-slate-300">
                    วิชาเอกนั้นมีครู จ.18 น้อยกว่าเกณฑ์ที่ตั้งไว้ <strong>และ</strong> ภาพรวมโรงเรียนยังขาดอัตรา (จ.18 รวม &lt; กรอบ ว 23/2563)
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-amber-800 dark:text-amber-300">ขอได้เมื่อมีอัตราว่าง:</span>{' '}
                  <span className="text-slate-700 dark:text-slate-300">
                    วิชาเอกนั้นขาดครู <strong>แต่</strong> ภาพรวมโรงเรียนมีครู จ.18 ครบหรือเกินเกณฑ์แล้ว (สามารถขอรับย้าย/บรรจุทดแทนเมื่อมีครูเกษียณหรือย้ายออก)
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-800 dark:text-slate-200">ขอไม่ได้:</span>{' '}
                  <span className="text-slate-600 dark:text-slate-300">
                    วิชาเอกนั้นมีครู จ.18 ครบหรือเกินเกณฑ์ที่กำหนดแล้ว
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                <strong>หมายเหตุการคาดการณ์เกษียณ (What-If):</strong> ใช้กฎเหล็กวันที่ 1 ตุลาคม ตาม พ.ร.บ.บำเหน็จบำนาญข้าราชการ พ.ศ. 2494 มาตรา 19 (ผู้เกิดวันที่ 1 ต.ค. เกษียณในปีงบประมาณที่ครบ 60 ปีพอดี ส่วนผู้เกิด 2 ต.ค. – 31 ธ.ค. ขยายปีเกษียณเพิ่ม 1 ปี)
              </p>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200/90 dark:border-slate-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700 transition-colors cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
