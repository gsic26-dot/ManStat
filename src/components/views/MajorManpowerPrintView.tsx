'use client';

/**
 * ============================================================================
 * ManStat: Landscape A4 Print View for Subject Major & Manpower Analysis
 * ============================================================================
 * Phase 18.2:
 * - Clean, high-contrast black-on-white Landscape A4 print sheet
 * - Strict Phase 13.4 CSS Print Isolation (#major-manpower-print-root)
 * - PDPA-safe: NEVER prints citizen ID, phone number, or full birth date
 * - Zero emojis, pure Lucide SVG icons, Arabic numerals (0-9)
 * ============================================================================
 */

import React from 'react';
import { Printer, X } from 'lucide-react';
import type { MajorManpowerAnalysisResult } from '@/lib/regulations/major-manpower-analysis';

export interface MajorManpowerPrintViewProps {
  analysis: MajorManpowerAnalysisResult;
  academicYearTh: number;
  roundCode: 'JUN_10' | 'NOV_10';
  schoolName: string;
  affiliation: string;
  directorName: string;
  directorPosition: string;
  onClose: () => void;
}

function formatCompletenessText(gap: number): string {
  if (gap < 0) return `ไม่ครบ (ขาด ${Math.abs(gap)})`;
  if (gap === 0) return 'ครบตามเกณฑ์';
  return `เกินเกณฑ์ (+${gap})`;
}

export const MajorManpowerPrintView: React.FC<MajorManpowerPrintViewProps> = ({
  analysis,
  academicYearTh,
  roundCode,
  schoolName,
  affiliation,
  directorName,
  directorPosition,
  onClose,
}) => {
  const roundLabel = roundCode === 'NOV_10' ? '10 พฤศจิกายน' : '10 มิถุนายน';
  const modeLabel =
    analysis.forecastHorizonYears > 0
      ? `คาดการณ์เกษียณล่วงหน้า +${analysis.forecastHorizonYears} ปี (ปีงบประมาณ พ.ศ. ${analysis.targetFiscalYearBE})`
      : `สถานการณ์ปัจจุบัน (ปีงบประมาณ พ.ศ. ${analysis.currentFiscalYearBE})`;

  const schoolGapText =
    analysis.schoolGap < 0
      ? `ขาด ${Math.abs(analysis.schoolGap)} อัตรา`
      : analysis.schoolGap === 0
        ? 'ครบตามเกณฑ์ (0)'
        : `เกินเกณฑ์ +${analysis.schoolGap} อัตรา`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ตัวอย่างก่อนพิมพ์รายงานวิเคราะห์อัตรากำลังและวิชาเอก"
      className="fixed inset-0 z-[80] bg-slate-900/80 overflow-y-auto print:static print:bg-white print:overflow-visible"
    >
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 10mm; }
          body * { visibility: hidden; }
          #major-manpower-print-root, #major-manpower-print-root * { visibility: visible; }
          #major-manpower-print-root { position: absolute; left: 0; top: 0; width: 100%; }
        }
      `}</style>

      {/* Non-printable preview toolbar */}
      <div className="sticky top-0 z-10 bg-slate-900 text-white px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 print:hidden">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Printer className="w-4 h-4 text-sky-400 shrink-0" />
          <span>ตัวอย่างก่อนพิมพ์ (กระดาษ A4 แนวนอน)</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 min-h-[38px] sm:min-h-0 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>สั่งพิมพ์ / บันทึก PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
          >
            <X className="w-3.5 h-3.5 shrink-0" />
            <span>ปิด</span>
          </button>
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <div
        id="major-manpower-print-root"
        className="max-w-[1120px] mx-auto my-6 print:my-0 print:max-w-none bg-white text-black p-6 print:p-0 shadow-2xl print:shadow-none"
      >
        <header className="text-center mb-3">
          <h1 className="text-base font-bold leading-snug">
            รายงานวิเคราะห์อัตรากำลังและวิชาเอก (เกณฑ์ ก.ค.ศ. ว 23/2563)
          </h1>
          <p className="text-xs font-medium mt-0.5">
            {schoolName} · {affiliation}
          </p>
          <p className="text-[11px] text-neutral-700 mt-0.5">
            ปีการศึกษา {academicYearTh} · ข้อมูลนักเรียนรอบวันที่ {roundLabel} · โหมดการวิเคราะห์: {modeLabel}
          </p>
        </header>

        {/* Summary Strip */}
        <div className="grid grid-cols-5 gap-2 border border-black p-2 mb-3 text-[11px]">
          <div>
            <div className="text-neutral-600">ยอดนักเรียน / ห้องเรียน</div>
            <div className="font-bold">
              {analysis.manpowerV23.totalStudents.toLocaleString()} คน · {analysis.manpowerV23.totalRooms} ห้อง
            </div>
          </div>
          <div>
            <div className="text-neutral-600">กรอบครู (ว 23/2563)</div>
            <div className="font-bold">{analysis.schoolTeacherQuota} อัตรา</div>
            <div className="text-[10px] text-neutral-700">
              {analysis.manpowerV23.teacherDetails.isSmallSchoolFormula
                ? `อ.+ป. ${analysis.manpowerV23.teacherDetails.kpStudents} คน (${analysis.manpowerV23.teacherDetails.kpTeachers}) + ม.ต้น (${analysis.manpowerV23.teacherDetails.mLowerTeachers})`
                : `สูตรชั่วโมงสอน (รวมดิบ ${analysis.manpowerV23.teacherDetails.rawTotalTeachers.toFixed(1)})`}
            </div>
          </div>
          <div>
            <div className="text-neutral-600">ครู จ.18 ที่มีตัวจริง</div>
            <div className="font-bold">
              {analysis.actualCivilTeachers} อัตรา (อัตราจ้าง {analysis.actualContractTeachers})
            </div>
          </div>
          <div>
            <div className="text-neutral-600">สถานะอัตรากำลังรวม</div>
            <div className="font-bold">{schoolGapText}</div>
          </div>
          <div>
            <div className="text-neutral-600">บริหาร / สนับสนุน (ว 23)</div>
            <div className="font-bold">
              บริหาร {analysis.actualExecutives}/{analysis.executiveQuota} · สนับสนุน {analysis.actualSupportStaff}/{analysis.supportQuota}
            </div>
          </div>
        </div>

        {/* 12-Major Matrix Table */}
        <table className="w-full border-collapse border border-black text-[11px]">
          <thead>
            <tr className="bg-neutral-100">
              <th className="border border-black px-1.5 py-1.5 text-center w-9">ที่</th>
              <th className="border border-black px-2 py-1.5 text-left w-44">กลุ่มวิชาเอกมาตรฐาน สพฐ.</th>
              <th className="border border-black px-1.5 py-1.5 text-center w-14">เกณฑ์</th>
              <th className="border border-black px-1.5 py-1.5 text-center w-14">ครู จ.18</th>
              <th className="border border-black px-1.5 py-1.5 text-center w-14">อัตราจ้าง</th>
              <th className="border border-black px-1.5 py-1.5 text-center w-14">ขาด/เกิน</th>
              <th className="border border-black px-2 py-1.5 text-center w-28">ความครบถ้วน</th>
              <th className="border border-black px-2 py-1.5 text-center w-32">สิทธิ์การขอ</th>
              <th className="border border-black px-2 py-1.5 text-left">รายชื่อข้าราชการครู จ.18 ในกลุ่มวิชาเอก</th>
            </tr>
          </thead>
          <tbody>
            {analysis.majorRows.map((row, idx) => (
              <tr key={row.majorGroupCode} className="align-top">
                <td className="border border-black px-1.5 py-1 text-center">{idx + 1}</td>
                <td className="border border-black px-2 py-1 font-medium">{row.majorGroupLabel}</td>
                <td className="border border-black px-1.5 py-1 text-center font-mono">
                  {row.targetCount}
                </td>
                <td className="border border-black px-1.5 py-1 text-center font-mono font-bold">
                  {row.actualCivil}
                </td>
                <td className="border border-black px-1.5 py-1 text-center font-mono">
                  {row.actualContract}
                </td>
                <td className="border border-black px-1.5 py-1 text-center font-mono font-bold">
                  {row.gap > 0 ? `+${row.gap}` : row.gap}
                </td>
                <td className="border border-black px-2 py-1 text-center">
                  {formatCompletenessText(row.gap)}
                </td>
                <td className="border border-black px-2 py-1 text-center font-semibold">
                  {row.requestEligibilityLabel}
                </td>
                <td className="border border-black px-2 py-1 leading-snug">
                  {row.civilTeachers.length === 0 ? (
                    <span className="text-neutral-500">-</span>
                  ) : (
                    row.civilTeachers
                      .map((t) =>
                        t.retireFiscalYearBE
                          ? `${t.name} (เกษียณ ${t.retireFiscalYearBE})`
                          : t.name
                      )
                      .join(', ')
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-neutral-100 font-bold">
              <td colSpan={2} className="border border-black px-2 py-1.5 text-right">
                รวมทั้งหมด (12 กลุ่มวิชาเอก)
              </td>
              <td className="border border-black px-1.5 py-1.5 text-center font-mono">
                {analysis.totalConfiguredMajorTargets}
              </td>
              <td className="border border-black px-1.5 py-1.5 text-center font-mono">
                {analysis.actualCivilTeachers}
              </td>
              <td className="border border-black px-1.5 py-1.5 text-center font-mono">
                {analysis.actualContractTeachers}
              </td>
              <td className="border border-black px-1.5 py-1.5 text-center font-mono">
                {analysis.schoolGap > 0 ? `+${analysis.schoolGap}` : analysis.schoolGap}
              </td>
              <td colSpan={3} className="border border-black px-2 py-1.5 text-left font-normal">
                วิชาเอกที่ขอได้: <strong>{analysis.eligibleMajors.length}</strong> กลุ่ม · ขอได้เมื่อมีอัตราว่าง:{' '}
                <strong>{analysis.conditionalMajors.length}</strong> กลุ่ม
              </td>
            </tr>
          </tfoot>
        </table>

        {/* Retiring Teachers Note (when What-If Horizon > 0) */}
        {analysis.forecastHorizonYears > 0 && analysis.retiringTeachers.length > 0 && (
          <div className="mt-3 border border-black p-2 text-[11px]">
            <div className="font-bold mb-1">
              รายชื่อข้าราชการครูที่จะเกษียณอายุราชการภายในปีงบประมาณ พ.ศ. {analysis.targetFiscalYearBE} ({analysis.retiringTeachers.length} ท่าน):
            </div>
            <div>
              {analysis.retiringTeachers
                .map((t) => `${t.name} (เลขที่ตำแหน่ง ${t.positionNo || '-'}, เกษียณ พ.ศ. ${t.retireFiscalYearBE ?? '-'})`)
                .join(' · ')}
            </div>
          </div>
        )}

        {/* Formal Signature Block */}
        <div className="mt-6 grid grid-cols-2 gap-8 text-xs">
          <div className="text-center">
            <div>ลงชื่อ ............................................................ ผู้จัดทำข้อมูล</div>
            <div className="mt-1">( ............................................................ )</div>
            <div className="mt-0.5 text-[11px]">เจ้าหน้าที่บริหารงานบุคคล</div>
          </div>
          <div className="text-center">
            <div>ลงชื่อ ............................................................ ผู้รับรองข้อมูล</div>
            <div className="mt-1">({directorName || 'ผู้อำนวยการสถานศึกษา'})</div>
            <div className="mt-0.5 text-[11px]">{directorPosition || 'ผู้อำนวยการสถานศึกษา'}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
