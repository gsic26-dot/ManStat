/**
 * ============================================================================
 * ManStat: Subject Major & Manpower Analysis Engine (Phase 18.1)
 * ============================================================================
 * 100% pure, deterministic calculation engine (zero React / DB imports).
 * - Single Source of Truth for school-level quota: calculateManpowerV23()
 * - 12 canonical OBEC major groups for opportunity-expansion schools (อ.1–ม.3)
 * - Strict separation of จ.18 teaching staff vs executives vs contract/support
 * - 3-state request eligibility matrix (ขอได้ / ขอได้เมื่อมีอัตราว่าง / ขอไม่ได้)
 * - What-If retirement forecast (1–5 years) using พ.ร.บ.บำเหน็จบำนาญฯ ม.19 (กฎ 1 ต.ค.)
 * ============================================================================
 */

import type { TeacherRecord } from '@/lib/data/schoolData';
import { isCivilServantForSalary } from '@/lib/auth/roles';
import { getStaffBranch } from '@/lib/regulations/staff-sorting';
import {
  calculateRetirementInfo,
  getFiscalYearBE,
} from '@/lib/regulations/fiscal-and-retirement';
import {
  calculateManpowerV23,
  type ManpowerInput,
  type ManpowerResult,
} from '@/lib/regulations/manpower-v23-2563';
import { formatStaffName } from '@/lib/regulations/staff-formatting';

export type ObecMajorGroupCode =
  | 'early_childhood'
  | 'primary_ed'
  | 'thai'
  | 'math'
  | 'science'
  | 'social'
  | 'english'
  | 'pe_health'
  | 'art_music'
  | 'career'
  | 'computer'
  | 'special_guidance';

export interface ObecMajorGroupMeta {
  code: ObecMajorGroupCode;
  label: string;
  shortLabel: string;
  priorityOrder: number;
}

export const OBEC_MAJOR_GROUPS: readonly ObecMajorGroupMeta[] = [
  { code: 'early_childhood', label: 'ปฐมวัย', shortLabel: 'ปฐมวัย', priorityOrder: 1 },
  { code: 'primary_ed', label: 'ประถมศึกษา', shortLabel: 'ประถมศึกษา', priorityOrder: 2 },
  { code: 'thai', label: 'ภาษาไทย', shortLabel: 'ภาษาไทย', priorityOrder: 3 },
  { code: 'math', label: 'คณิตศาสตร์', shortLabel: 'คณิตศาสตร์', priorityOrder: 4 },
  { code: 'science', label: 'วิทยาศาสตร์', shortLabel: 'วิทยาศาสตร์', priorityOrder: 5 },
  { code: 'social', label: 'สังคมศึกษา', shortLabel: 'สังคมศึกษา', priorityOrder: 6 },
  {
    code: 'english',
    label: 'ภาษาอังกฤษ / ภาษาต่างประเทศ',
    shortLabel: 'ภาษาต่างประเทศ',
    priorityOrder: 7,
  },
  {
    code: 'pe_health',
    label: 'สุขศึกษาและพลศึกษา',
    shortLabel: 'สุขศึกษาฯ',
    priorityOrder: 8,
  },
  {
    code: 'art_music',
    label: 'ศิลปะ ดนตรี นาฏศิลป์',
    shortLabel: 'ศิลปะ/ดนตรี',
    priorityOrder: 9,
  },
  { code: 'career', label: 'การงานอาชีพ', shortLabel: 'การงานอาชีพ', priorityOrder: 10 },
  {
    code: 'computer',
    label: 'คอมพิวเตอร์ / เทคโนโลยี',
    shortLabel: 'คอมพิวเตอร์',
    priorityOrder: 11,
  },
  {
    code: 'special_guidance',
    label: 'การศึกษาพิเศษ / แนะแนว / อื่นๆ',
    shortLabel: 'พิเศษ/แนะแนว',
    priorityOrder: 12,
  },
] as const;

const VALID_GROUP_CODES = new Set<string>(OBEC_MAJOR_GROUPS.map((g) => g.code));

export function isValidObecMajorGroupCode(code: unknown): code is ObecMajorGroupCode {
  return typeof code === 'string' && VALID_GROUP_CODES.has(code);
}

export function getObecMajorGroupMeta(code: ObecMajorGroupCode): ObecMajorGroupMeta {
  return (
    OBEC_MAJOR_GROUPS.find((g) => g.code === code) ??
    OBEC_MAJOR_GROUPS[OBEC_MAJOR_GROUPS.length - 1]
  );
}

export interface MajorQuotaConfigItem {
  majorGroupCode: ObecMajorGroupCode;
  majorGroupLabel: string;
  targetCount: number;
  minRequired: number;
  priorityOrder: number;
  notes: string;
}

/**
 * Builds sensible default target counts across the 12 OBEC major groups for an
 * opportunity-expansion school (อ.1–ม.3) summing exactly to `schoolTeacherQuota`.
 */
export function buildDefaultMajorQuotas(schoolTeacherQuota: number): MajorQuotaConfigItem[] {
  const safeQuota = Math.max(0, Math.min(200, Math.round(Number(schoolTeacherQuota) || 0)));

  // Priority sequence for allocating seats in an อ.1–ม.3 opportunity-expansion school
  const allocationPriority: ObecMajorGroupCode[] = [
    'early_childhood',
    'thai',
    'math',
    'science',
    'english',
    'social',
    'primary_ed',
    'pe_health',
    'computer',
    'art_music',
    'career',
    'special_guidance',
  ];

  // Secondary expansion order when quota exceeds 12 seats
  const expansionPriority: ObecMajorGroupCode[] = [
    'early_childhood',
    'primary_ed',
    'thai',
    'math',
    'science',
    'english',
    'social',
    'pe_health',
    'computer',
    'art_music',
    'career',
    'special_guidance',
  ];

  const counts = new Map<ObecMajorGroupCode, number>();
  OBEC_MAJOR_GROUPS.forEach((g) => counts.set(g.code, 0));

  let remaining = safeQuota;
  for (const code of allocationPriority) {
    if (remaining <= 0) break;
    counts.set(code, 1);
    remaining -= 1;
  }

  let idx = 0;
  while (remaining > 0) {
    const code = expansionPriority[idx % expansionPriority.length];
    counts.set(code, (counts.get(code) ?? 0) + 1);
    remaining -= 1;
    idx += 1;
  }

  return OBEC_MAJOR_GROUPS.map((meta) => {
    const target = counts.get(meta.code) ?? 0;
    return {
      majorGroupCode: meta.code,
      majorGroupLabel: meta.label,
      targetCount: target,
      minRequired: target > 0 ? 1 : 0,
      priorityOrder: meta.priorityOrder,
      notes: '',
    };
  });
}

export type MajorClassificationSource = 'override' | 'major' | 'department' | 'fallback';

export interface NormalizedMajorResult {
  groupCode: ObecMajorGroupCode;
  groupLabel: string;
  source: MajorClassificationSource;
  isUnassignedMajor: boolean;
}

/**
 * Ordered keyword rules covering ALL 105+ Thai majors in `src/lib/constants/majors.ts`
 * plus common free-text variants in OBEC schools.
 * Order matters: more specific terms (e.g., คอมพิวเตอร์, วิทยาศาสตร์การกีฬา, ปฐมวัย)
 * are checked before broader terms (e.g., วิทยาศาสตร์, เทคโนโลยี, ประถม).
 */
const MAJOR_KEYWORD_RULES: ReadonlyArray<{
  code: ObecMajorGroupCode;
  keywords: readonly string[];
}> = [
  {
    code: 'early_childhood',
    keywords: ['ปฐมวัย', 'อนุบาล', 'การศึกษาปฐมวัย', 'เด็กเล็ก'],
  },
  {
    code: 'computer',
    keywords: [
      'คอมพิวเตอร์',
      'วิทยาการคำนวณ',
      'เทคโนโลยีสารสนเทศ',
      'ซอฟต์แวร์',
      'มัลติมีเดีย',
      'เทคโนโลยีดิจิทัล',
      'เทคโนโลยีและสื่อสารการศึกษา',
      'นวัตกรรมและเทคโนโลยีการศึกษา',
      'สารสนเทศ',
      '(it)',
    ],
  },
  {
    code: 'pe_health',
    keywords: ['พลศึกษา', 'สุขศึกษา', 'วิทยาศาสตร์การกีฬา', 'นันทนาการ', 'กีฬา'],
  },
  {
    code: 'art_music',
    keywords: [
      'ศิลปศึกษา',
      'ศิลปะ',
      'ทัศนศิลป์',
      'จิตรกรรม',
      'ประติมากรรม',
      'ออกแบบนิเทศศิลป์',
      'ศิลปกรรม',
      'ดนตรี',
      'ดุริยางคศิลป์',
      'นาฏศิลป์',
      'การแสดง',
    ],
  },
  {
    code: 'thai',
    keywords: ['ภาษาไทย', 'วรรณคดีไทย', 'การสอนภาษาไทย'],
  },
  {
    code: 'english',
    keywords: [
      'ภาษาอังกฤษ',
      'ภาษาต่างประเทศ',
      'ภาษาจีน',
      'ภาษาญี่ปุ่น',
      'ภาษาเกาหลี',
      'ภาษาฝรั่งเศส',
      'ภาษาเยอรมัน',
      'ภาษาสเปน',
      'ภาษารัสเซีย',
      'ภาษาเวียดนาม',
      'ภาษาพม่า',
      'ภาษาเขมร',
      'ภาษามลายู',
      'ภาษาอาหรับ',
      'english',
    ],
  },
  {
    code: 'math',
    keywords: ['คณิตศาสตร์', 'สถิติ', 'คณิต'],
  },
  {
    code: 'science',
    keywords: [
      'วิทยาศาสตร์',
      'ฟิสิกส์',
      'เคมี',
      'ชีววิทยา',
      'จุลชีววิทยา',
      'ชีวเคมี',
      'ธรณีวิทยา',
      'ดาราศาสตร์',
      'เทคโนโลยีชีวภาพ',
      'สิ่งแวดล้อม',
    ],
  },
  {
    code: 'social',
    keywords: [
      'สังคมศึกษา',
      'ประวัติศาสตร์',
      'ภูมิศาสตร์',
      'รัฐศาสตร์',
      'รัฐประศาสนศาสตร์',
      'เศรษฐศาสตร์',
      'สังคมวิทยา',
      'มานุษยวิทยา',
      'พัฒนาสังคม',
      'พัฒนาชุมชน',
      'พระพุทธศาสนา',
      'อิสลามศึกษา',
      'ปรัชญาและศาสนา',
      'ศาสนา',
      'นิติศาสตร์',
    ],
  },
  {
    code: 'career',
    keywords: [
      'การงานอาชีพ',
      'เกษตร',
      'พืชศาสตร์',
      'สัตวศาสตร์',
      'ประมง',
      'คหกรรม',
      'อาหารและโภชนาการ',
      'ผ้าและเครื่องแต่งกาย',
      'อุตสาหกรรมศิลป์',
      'ครุศาสตร์อุตสาหกรรม',
      'ช่างยนต์',
      'ช่างไฟฟ้า',
      'ช่างอิเล็กทรอนิกส์',
      'ช่างก่อสร้าง',
      'ช่างเชื่อม',
      'วิศวกรรม',
      'สถาปัตยกรรม',
      'ธุรกิจศึกษา',
      'พาณิชยกรรม',
      'การบัญชี',
      'บริหารธุรกิจ',
      'การตลาด',
      'การจัดการ',
      'นิเทศศาสตร์',
      'เลขานุการ',
      'โลจิสติกส์',
      'การท่องเที่ยว',
    ],
  },
  {
    code: 'primary_ed',
    keywords: ['ประถมศึกษา', 'การประถมศึกษา', 'การสอนระดับประถม'],
  },
  {
    code: 'special_guidance',
    keywords: [
      'การศึกษาพิเศษ',
      'จิตวิทยา',
      'แนะแนว',
      'บรรณารักษศาสตร์',
      'กิจกรรมบำบัด',
      'กายภาพบำบัด',
      'อรรถบำบัด',
      'พยาบาลศาสตร์',
      'สาธารณสุข',
      'หลักสูตรและการสอน',
      'การบริหารการศึกษา',
      'การบริหารและพัฒนาการศึกษา',
      'การบริหารจัดการการศึกษา',
      'ภาวะผู้นำทางการศึกษา',
      'นโยบายและการวางแผน',
      'การนิเทศการศึกษา',
      'การวิจัยและประเมินผล',
      'การวัดและประเมินผล',
      'พัฒนศึกษาศาสตร์',
      'การศึกษานอกระบบ',
      'การประกันคุณภาพ',
      'มัธยมศึกษา',
    ],
  },
];

function matchTextToMajorGroup(text: string): ObecMajorGroupCode | null {
  const normalized = text.trim().toLowerCase();
  if (!normalized || normalized === '-' || normalized === 'ไม่ระบุ') return null;

  for (const rule of MAJOR_KEYWORD_RULES) {
    for (const kw of rule.keywords) {
      if (normalized.includes(kw.toLowerCase())) {
        return rule.code;
      }
    }
  }
  return null;
}

/**
 * Deterministically normalizes a teacher record into one of the 12 OBEC major groups.
 * Priority: override (`majorGroup`) > `major` keyword > `department` fallback > `'special_guidance'`.
 */
export function normalizeTeacherMajorGroup(
  teacher: Pick<TeacherRecord, 'majorGroup' | 'major' | 'department'>
): NormalizedMajorResult {
  // 1. Explicit manual override
  if (isValidObecMajorGroupCode(teacher.majorGroup)) {
    const meta = getObecMajorGroupMeta(teacher.majorGroup);
    return {
      groupCode: meta.code,
      groupLabel: meta.label,
      source: 'override',
      isUnassignedMajor: false,
    };
  }

  const rawMajor = (teacher.major || '').trim();
  const hasExplicitMajor = rawMajor.length > 0 && rawMajor !== '-' && rawMajor !== 'ไม่ระบุ';

  // 2. Keyword match against `teacher.major`
  if (hasExplicitMajor) {
    const matchedFromMajor = matchTextToMajorGroup(rawMajor);
    if (matchedFromMajor) {
      const meta = getObecMajorGroupMeta(matchedFromMajor);
      return {
        groupCode: meta.code,
        groupLabel: meta.label,
        source: 'major',
        isUnassignedMajor: false,
      };
    }
  }

  // 3. Fallback match against `teacher.department`
  const rawDept = (teacher.department || '').trim();
  if (rawDept) {
    const matchedFromDept = matchTextToMajorGroup(rawDept);
    if (matchedFromDept) {
      const meta = getObecMajorGroupMeta(matchedFromDept);
      return {
        groupCode: meta.code,
        groupLabel: meta.label,
        source: 'department',
        isUnassignedMajor: !hasExplicitMajor,
      };
    }
  }

  // 4. Safe fallback
  const fallbackMeta = getObecMajorGroupMeta('special_guidance');
  return {
    groupCode: fallbackMeta.code,
    groupLabel: fallbackMeta.label,
    source: 'fallback',
    isUnassignedMajor: true,
  };
}

/**
 * PDPA-safe staff summary (NEVER includes citizenId, phone, or full birthDate).
 */
export interface ManpowerStaffSummary {
  id: string;
  name: string;
  position: string;
  positionNo: string;
  department: string;
  major: string;
  majorGroupCode: ObecMajorGroupCode;
  majorSource: MajorClassificationSource;
  isUnassignedMajor: boolean;
  retireFiscalYearBE: number | null;
  remainingYears: number | null;
}

export type MajorCompletenessStatus = 'shortage' | 'complete' | 'surplus';
export type RequestEligibilityStatus = 'eligible' | 'conditional_vacancy' | 'ineligible';
export type QuotaAlignmentWarning = 'balanced' | 'under_allocated' | 'over_allocated';

export interface MajorGroupAnalysisRow {
  majorGroupCode: ObecMajorGroupCode;
  majorGroupLabel: string;
  shortLabel: string;
  priorityOrder: number;
  targetCount: number;
  minRequired: number;
  actualCivil: number;
  actualContract: number;
  gap: number; // actualCivil - targetCount
  completenessStatus: MajorCompletenessStatus;
  requestEligibility: RequestEligibilityStatus;
  requestEligibilityLabel: string;
  notes: string;
  civilTeachers: ManpowerStaffSummary[];
  contractTeachers: ManpowerStaffSummary[];
}

export interface MajorManpowerAnalysisInput {
  teachers: readonly TeacherRecord[];
  census: ManpowerInput;
  quotas?: readonly MajorQuotaConfigItem[];
  referenceDate?: Date | string;
  forecastHorizonYears?: 0 | 1 | 2 | 3 | 4 | 5;
}

export interface MajorManpowerAnalysisResult {
  currentFiscalYearBE: number;
  targetFiscalYearBE: number;
  forecastHorizonYears: 0 | 1 | 2 | 3 | 4 | 5;
  manpowerV23: ManpowerResult;
  // School-level headline metrics
  schoolTeacherQuota: number;
  actualCivilTeachers: number;
  actualContractTeachers: number;
  schoolGap: number; // actualCivilTeachers - schoolTeacherQuota
  totalConfiguredMajorTargets: number;
  quotaAlignmentWarning: QuotaAlignmentWarning;
  // Executive & Support comparison against V23/2563
  executiveQuota: number;
  actualExecutives: number;
  supportQuota: number;
  actualSupportStaff: number;
  // Classified lists (PDPA-safe)
  civilTeachers: ManpowerStaffSummary[];
  contractTeachers: ManpowerStaffSummary[];
  executives: ManpowerStaffSummary[];
  supportStaff: ManpowerStaffSummary[];
  excludedRetired: ManpowerStaffSummary[];
  retiringTeachers: ManpowerStaffSummary[];
  unassignedMajorCount: number;
  // Per-major 12-group rows
  majorRows: MajorGroupAnalysisRow[];
  eligibleMajors: ObecMajorGroupCode[];
  conditionalMajors: ObecMajorGroupCode[];
  newlyEligibleMajors: ObecMajorGroupCode[];
}

function getEligibilityLabel(status: RequestEligibilityStatus): string {
  switch (status) {
    case 'eligible':
      return 'ขอได้';
    case 'conditional_vacancy':
      return 'ขอได้เมื่อมีอัตราว่าง';
    case 'ineligible':
    default:
      return 'ขอไม่ได้';
  }
}

function evaluateGroupStatus(
  actualCivil: number,
  targetCount: number,
  actualSchoolCivilTeachers: number,
  schoolTeacherQuota: number
): {
  gap: number;
  completenessStatus: MajorCompletenessStatus;
  requestEligibility: RequestEligibilityStatus;
} {
  const gap = actualCivil - targetCount;
  const completenessStatus: MajorCompletenessStatus =
    gap < 0 ? 'shortage' : gap === 0 ? 'complete' : 'surplus';

  let requestEligibility: RequestEligibilityStatus;
  if (actualCivil >= targetCount) {
    requestEligibility = 'ineligible';
  } else if (actualSchoolCivilTeachers < schoolTeacherQuota) {
    requestEligibility = 'eligible';
  } else {
    requestEligibility = 'conditional_vacancy';
  }

  return { gap, completenessStatus, requestEligibility };
}

function toStaffSummary(
  teacher: TeacherRecord,
  referenceDate?: Date | string
): {
  summary: ManpowerStaffSummary;
  isAlreadyRetired: boolean;
} {
  const norm = normalizeTeacherMajorGroup(teacher);
  let retireFiscalYearBE: number | null = null;
  let remainingYears: number | null = null;
  let isAlreadyRetired = false;

  if (teacher.birthDate && teacher.birthDate.trim()) {
    try {
      const info = calculateRetirementInfo(teacher.birthDate, referenceDate);
      retireFiscalYearBE = info.retireFiscalYearBE;
      remainingYears = info.remainingYears;
      isAlreadyRetired = info.isRetired;
    } catch {
      retireFiscalYearBE = null;
      remainingYears = null;
      isAlreadyRetired = false;
    }
  }

  return {
    summary: {
      id: teacher.id,
      name: formatStaffName(teacher),
      position: teacher.position || '-',
      positionNo: (teacher.positionNo || '').trim(),
      department: teacher.department || '',
      major: (teacher.major || '').trim(),
      majorGroupCode: norm.groupCode,
      majorSource: norm.source,
      isUnassignedMajor: norm.isUnassignedMajor,
      retireFiscalYearBE,
      remainingYears,
    },
    isAlreadyRetired,
  };
}

/**
 * Runs complete Subject Major & Manpower Analysis combining:
 * 1. ก.ค.ศ. ว 23/2563 school-level quota (`calculateManpowerV23`)
 * 2. Strict civil-servant teaching vs executive vs contract/support separation
 * 3. 12 OBEC major groups gap + 3-state eligibility matrix
 * 4. Optional What-If retirement forecast (1–5 years ahead)
 */
export function analyzeMajorManpower(
  input: MajorManpowerAnalysisInput
): MajorManpowerAnalysisResult {
  const refDate = input.referenceDate ?? new Date();
  const currentFiscalYearBE = getFiscalYearBE(refDate);
  const horizonRaw = Number(input.forecastHorizonYears) || 0;
  const forecastHorizonYears = Math.max(0, Math.min(5, Math.round(horizonRaw))) as
    | 0
    | 1
    | 2
    | 3
    | 4
    | 5;
  const targetFiscalYearBE = currentFiscalYearBE + forecastHorizonYears;

  // 1. Single Source of Truth for V23/2563 quota
  const manpowerV23 = calculateManpowerV23(input.census);
  const schoolTeacherQuota = manpowerV23.teachers;
  const executiveQuota = manpowerV23.director + manpowerV23.viceDirector;
  const supportQuota = manpowerV23.supportStaff;

  // 2. Resolve 12-group quota configuration (fallback to sensible defaults)
  const defaultQuotas = buildDefaultMajorQuotas(schoolTeacherQuota);
  const quotaMap = new Map<ObecMajorGroupCode, MajorQuotaConfigItem>();
  defaultQuotas.forEach((q) => quotaMap.set(q.majorGroupCode, q));

  if (input.quotas && input.quotas.length > 0) {
    for (const q of input.quotas) {
      if (isValidObecMajorGroupCode(q.majorGroupCode)) {
        const meta = getObecMajorGroupMeta(q.majorGroupCode);
        quotaMap.set(q.majorGroupCode, {
          majorGroupCode: meta.code,
          majorGroupLabel: q.majorGroupLabel || meta.label,
          targetCount: Math.max(0, Math.min(50, Math.round(Number(q.targetCount) || 0))),
          minRequired: Math.max(0, Math.min(50, Math.round(Number(q.minRequired) || 0))),
          priorityOrder: Number.isFinite(q.priorityOrder) ? q.priorityOrder : meta.priorityOrder,
          notes: q.notes || '',
        });
      }
    }
  }

  // 3. Classify all staff records cleanly
  const baselineCivilTeachers: ManpowerStaffSummary[] = [];
  const activeCivilTeachers: ManpowerStaffSummary[] = [];
  const contractTeachers: ManpowerStaffSummary[] = [];
  const executives: ManpowerStaffSummary[] = [];
  const supportStaff: ManpowerStaffSummary[] = [];
  const excludedRetired: ManpowerStaffSummary[] = [];
  const retiringTeachers: ManpowerStaffSummary[] = [];

  for (const teacher of input.teachers) {
    const branch = getStaffBranch(teacher);
    const isCivil = isCivilServantForSalary(teacher);
    const { summary, isAlreadyRetired } = toStaffSummary(teacher, refDate);

    if (isAlreadyRetired) {
      excludedRetired.push(summary);
      continue;
    }

    if (branch === 'management') {
      executives.push(summary);
      continue;
    }

    if (branch === 'support') {
      supportStaff.push(summary);
      continue;
    }

    // Teaching branch: strictly separate จ.18 civil servants vs contract/temp teachers
    if (isCivil) {
      baselineCivilTeachers.push(summary);

      const retiresWithinForecast =
        forecastHorizonYears > 0 &&
        summary.retireFiscalYearBE !== null &&
        summary.retireFiscalYearBE <= targetFiscalYearBE;

      if (retiresWithinForecast) {
        retiringTeachers.push(summary);
      } else {
        activeCivilTeachers.push(summary);
      }
    } else {
      contractTeachers.push(summary);
    }
  }

  // Sort retiring teachers chronologically by retirement fiscal year
  retiringTeachers.sort(
    (a, b) => (a.retireFiscalYearBE ?? 9999) - (b.retireFiscalYearBE ?? 9999)
  );

  // 4. Group teachers by the 12 OBEC major groups
  const civilByGroup = new Map<ObecMajorGroupCode, ManpowerStaffSummary[]>();
  const baselineCivilByGroup = new Map<ObecMajorGroupCode, number>();
  const contractByGroup = new Map<ObecMajorGroupCode, ManpowerStaffSummary[]>();

  for (const meta of OBEC_MAJOR_GROUPS) {
    civilByGroup.set(meta.code, []);
    baselineCivilByGroup.set(meta.code, 0);
    contractByGroup.set(meta.code, []);
  }

  for (const t of baselineCivilTeachers) {
    baselineCivilByGroup.set(
      t.majorGroupCode,
      (baselineCivilByGroup.get(t.majorGroupCode) ?? 0) + 1
    );
  }
  for (const t of activeCivilTeachers) {
    civilByGroup.get(t.majorGroupCode)!.push(t);
  }
  for (const t of contractTeachers) {
    contractByGroup.get(t.majorGroupCode)!.push(t);
  }

  // 5. Evaluate school-level & per-major metrics
  const actualCivilTeachers = activeCivilTeachers.length;
  const baselineCivilTotal = baselineCivilTeachers.length;
  const schoolGap = actualCivilTeachers - schoolTeacherQuota;

  const sortedQuotas = Array.from(quotaMap.values()).sort(
    (a, b) => a.priorityOrder - b.priorityOrder
  );

  const totalConfiguredMajorTargets = sortedQuotas.reduce((sum, q) => sum + q.targetCount, 0);
  const quotaAlignmentWarning: QuotaAlignmentWarning =
    totalConfiguredMajorTargets === schoolTeacherQuota
      ? 'balanced'
      : totalConfiguredMajorTargets < schoolTeacherQuota
        ? 'under_allocated'
        : 'over_allocated';

  const eligibleMajors: ObecMajorGroupCode[] = [];
  const conditionalMajors: ObecMajorGroupCode[] = [];
  const newlyEligibleMajors: ObecMajorGroupCode[] = [];

  const majorRows: MajorGroupAnalysisRow[] = sortedQuotas.map((q) => {
    const meta = getObecMajorGroupMeta(q.majorGroupCode);
    const groupCivil = civilByGroup.get(q.majorGroupCode) ?? [];
    const groupContract = contractByGroup.get(q.majorGroupCode) ?? [];
    const actualCivil = groupCivil.length;
    const actualContract = groupContract.length;

    const currentEval = evaluateGroupStatus(
      actualCivil,
      q.targetCount,
      actualCivilTeachers,
      schoolTeacherQuota
    );

    if (currentEval.requestEligibility === 'eligible') {
      eligibleMajors.push(q.majorGroupCode);
    } else if (currentEval.requestEligibility === 'conditional_vacancy') {
      conditionalMajors.push(q.majorGroupCode);
    }

    if (forecastHorizonYears > 0) {
      const baselineActual = baselineCivilByGroup.get(q.majorGroupCode) ?? 0;
      const baselineEval = evaluateGroupStatus(
        baselineActual,
        q.targetCount,
        baselineCivilTotal,
        schoolTeacherQuota
      );
      const becameEligible =
        currentEval.requestEligibility === 'eligible' &&
        baselineEval.requestEligibility !== 'eligible';
      const deeperEligibleShortage =
        currentEval.requestEligibility === 'eligible' &&
        currentEval.gap < baselineEval.gap;
      if (becameEligible || deeperEligibleShortage) {
        newlyEligibleMajors.push(q.majorGroupCode);
      }
    }

    return {
      majorGroupCode: q.majorGroupCode,
      majorGroupLabel: q.majorGroupLabel,
      shortLabel: meta.shortLabel,
      priorityOrder: q.priorityOrder,
      targetCount: q.targetCount,
      minRequired: q.minRequired,
      actualCivil,
      actualContract,
      gap: currentEval.gap,
      completenessStatus: currentEval.completenessStatus,
      requestEligibility: currentEval.requestEligibility,
      requestEligibilityLabel: getEligibilityLabel(currentEval.requestEligibility),
      notes: q.notes,
      civilTeachers: groupCivil,
      contractTeachers: groupContract,
    };
  });

  const unassignedMajorCount =
    activeCivilTeachers.filter((t) => t.isUnassignedMajor).length +
    contractTeachers.filter((t) => t.isUnassignedMajor).length;

  return {
    currentFiscalYearBE,
    targetFiscalYearBE,
    forecastHorizonYears,
    manpowerV23,
    schoolTeacherQuota,
    actualCivilTeachers,
    actualContractTeachers: contractTeachers.length,
    schoolGap,
    totalConfiguredMajorTargets,
    quotaAlignmentWarning,
    executiveQuota,
    actualExecutives: executives.length,
    supportQuota,
    actualSupportStaff: supportStaff.length,
    civilTeachers: activeCivilTeachers,
    contractTeachers,
    executives,
    supportStaff,
    excludedRetired,
    retiringTeachers,
    unassignedMajorCount,
    majorRows,
    eligibleMajors,
    conditionalMajors,
    newlyEligibleMajors,
  };
}
