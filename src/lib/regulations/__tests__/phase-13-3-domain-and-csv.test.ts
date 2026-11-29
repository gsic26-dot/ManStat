import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_PERIODS_CONFIG,
  detectTimetableConflicts,
  checkSlotConflict,
  validateSubstitutionAvailability,
  calculateTeacherWeeklyLoads,
} from '../timetable-utils';
import {
  buildValidDoublePairs,
  generateAutoSchedule,
} from '../auto-scheduler';
import { calculateLeaveDuration } from '../leave-calculator';
import { exportPaSummaryCsv, type PaStaffSummaryResult } from '../pa-summary-utils';
import { exportDeliverablesCsv } from '../academic-deliverables-utils';
import { exportCurriculumAuditCsv, type SchoolCurriculumAuditReport } from '../curriculum-audit-utils';
import { INITIAL_HOLIDAYS } from '../../db/serverDb';
import type { TeacherRecord } from '../../data/schoolData';
import type {
  KindergartenSchedule,
  PeriodConfigItem,
  TimetableAllocation,
  TimetableSlot,
} from '../../data/timetableTypes';

// ============================================================================
// P1-09: Server-Side Conflict Detection & Substitution Availability Guards
// ============================================================================

test('Phase 13.3 (P1-09): detectTimetableConflicts & checkSlotConflict catch primary, co-teacher, and kindergarten conflicts', () => {
  const existingSlots: TimetableSlot[] = [
    {
      id: 'SLOT-2569-1-ป.1-D1-P1',
      academicYear: '2569',
      semester: '1',
      roomName: 'ป.1',
      dayOfWeek: 1,
      periodNo: 1,
      subjectName: 'ภาษาไทย',
      subjectGroup: 'ภาษาไทย',
      subjectType: 'พื้นฐาน',
      teacherId: 'TCH-01',
      coTeacherId: 'TCH-02',
      isLocked: false,
    },
  ];

  const kgSchedules: KindergartenSchedule[] = [
    {
      id: 'KG-2569-1-อ.1',
      academicYear: '2569',
      semester: '1',
      roomName: 'อ.1',
      homeroomTeacherId: 'TCH-KG1',
      assistantTeacherId: 'TCH-KG2',
      weeklyHours: 25,
      activitiesJson: [],
    },
  ];

  // 1. Primary teacher conflict
  const primaryClash = checkSlotConflict(
    {
      id: 'SLOT-2569-1-ป.2-D1-P1',
      academicYear: '2569',
      semester: '1',
      roomName: 'ป.2',
      dayOfWeek: 1,
      periodNo: 1,
      subjectName: 'คณิตศาสตร์',
      subjectGroup: 'คณิตศาสตร์',
      subjectType: 'พื้นฐาน',
      teacherId: 'TCH-01',
      isLocked: false,
    },
    existingSlots,
    kgSchedules
  );
  assert.equal(primaryClash.length, 1);

  // 2. Co-teacher conflict
  const coTeacherClash = checkSlotConflict(
    {
      id: 'SLOT-2569-1-ป.3-D1-P1',
      academicYear: '2569',
      semester: '1',
      roomName: 'ป.3',
      dayOfWeek: 1,
      periodNo: 1,
      subjectName: 'วิทยาศาสตร์',
      subjectGroup: 'วิทยาศาสตร์',
      subjectType: 'พื้นฐาน',
      teacherId: 'TCH-03',
      coTeacherId: 'TCH-02',
      isLocked: false,
    },
    existingSlots,
    kgSchedules
  );
  assert.equal(coTeacherClash.length, 1);

  // 3. Kindergarten homeroom & assistant teacher conflict
  const kgHomeroomClash = checkSlotConflict(
    {
      id: 'SLOT-2569-1-ป.4-D2-P2',
      academicYear: '2569',
      semester: '1',
      roomName: 'ป.4',
      dayOfWeek: 2,
      periodNo: 2,
      subjectName: 'ศิลปะ',
      subjectGroup: 'ศิลปะ',
      subjectType: 'พื้นฐาน',
      teacherId: 'TCH-KG1',
      isLocked: false,
    },
    existingSlots,
    kgSchedules
  );
  assert.equal(kgHomeroomClash.length, 1);

  const kgAssistantClash = detectTimetableConflicts(
    [
      {
        id: 'SLOT-2569-1-ป.5-D3-P3',
        academicYear: '2569',
        semester: '1',
        roomName: 'ป.5',
        dayOfWeek: 3,
        periodNo: 3,
        subjectName: 'ดนตรี',
        subjectGroup: 'ศิลปะ',
        subjectType: 'พื้นฐาน',
        teacherId: 'TCH-09',
        coTeacherId: 'TCH-KG2',
        isLocked: false,
      },
    ],
    kgSchedules
  );
  assert.equal(kgAssistantClash.conflicts.length, 1);
  assert.ok(kgAssistantClash.conflicts[0].reason.includes('ปฐมวัย'));
});

test('Phase 13.3 (P1-09): validateSubstitutionAvailability rejects substitute on approved leave or busy teaching', () => {
  const slots: TimetableSlot[] = [
    {
      id: 'SLOT-2569-1-ป.2-D1-P2',
      academicYear: '2569',
      semester: '1',
      roomName: 'ป.2',
      dayOfWeek: 1, // Monday
      periodNo: 2,
      subjectName: 'คณิตศาสตร์',
      subjectGroup: 'คณิตศาสตร์',
      subjectType: 'พื้นฐาน',
      teacherId: 'TCH-BUSY',
      isLocked: false,
    },
  ];
  const kgSchedules: KindergartenSchedule[] = [
    {
      id: 'KG-2569-1-อ.2',
      academicYear: '2569',
      semester: '1',
      roomName: 'อ.2',
      homeroomTeacherId: 'TCH-KG',
      weeklyHours: 25,
      activitiesJson: [],
    },
  ];
  const approvedLeaves = [
    {
      staffId: 'TCH-LEAVE',
      status: 'approved',
      startDate: '2026-06-08', // Monday
      endDate: '2026-06-10',
    },
  ];

  // Reject substitute on approved leave
  const leaveCheck = validateSubstitutionAvailability({
    subDate: '2026-06-08',
    dayOfWeek: 1,
    periodNo: 2,
    roomName: 'ป.1',
    substituteTeacherId: 'TCH-LEAVE',
    existingSubstitutions: [],
    slots,
    kindergartenSchedules: kgSchedules,
    approvedLeaves,
  });
  assert.equal(leaveCheck.ok, false);
  assert.ok(leaveCheck.reason?.includes('การลาที่อนุมัติแล้ว'));

  // Reject substitute already teaching regular slot at Mon P2
  const busyCheck = validateSubstitutionAvailability({
    subDate: '2026-06-08', // 2026-06-08 is Monday (dayOfWeek = 1)
    dayOfWeek: 1,
    periodNo: 2,
    roomName: 'ป.1',
    substituteTeacherId: 'TCH-BUSY',
    existingSubstitutions: [],
    slots,
    kindergartenSchedules: kgSchedules,
    approvedLeaves,
  });
  assert.equal(busyCheck.ok, false);
  assert.ok(busyCheck.reason?.includes('ติดสอนคาบปกติ'));

  // Reject substitute assigned to kindergarten schedule
  const kgCheck = validateSubstitutionAvailability({
    subDate: '2026-06-08',
    dayOfWeek: 1,
    periodNo: 3,
    roomName: 'ป.1',
    substituteTeacherId: 'TCH-KG',
    existingSubstitutions: [],
    slots,
    kindergartenSchedules: kgSchedules,
    approvedLeaves,
  });
  assert.equal(kgCheck.ok, false);
  assert.ok(kgCheck.reason?.includes('ปฐมวัย'));

  // Allow free teacher
  const okCheck = validateSubstitutionAvailability({
    subDate: '2026-06-08',
    dayOfWeek: 1,
    periodNo: 2,
    roomName: 'ป.1',
    substituteTeacherId: 'TCH-FREE',
    existingSubstitutions: [],
    slots,
    kindergartenSchedules: kgSchedules,
    approvedLeaves,
  });
  assert.equal(okCheck.ok, true);
});

// ============================================================================
// P1-10: ว 9/2564 Weekly Teaching Load Accuracy
// ============================================================================

test('Phase 13.3 (P1-10): calculateTeacherWeeklyLoads credits assistant KG teacher, respects custom Period 7, and uses >= 6 hrs for Directors', () => {
  const staff: TeacherRecord[] = [
    {
      id: 'TCH-DIR',
      name: 'นายสมชาย ผู้อำนวยการ',
      position: 'ผู้อำนวยการสถานศึกษา',
      department: 'บริหารสถานศึกษา',
      employmentType: 'ข้าราชการครูและบุคลากรทางการศึกษา',
    } as unknown as TeacherRecord,
    {
      id: 'TCH-DIR-LOW',
      name: 'นายสมศักดิ์ รองผอ',
      position: 'รองผู้อำนวยการสถานศึกษา',
      department: 'บริหารสถานศึกษา',
      employmentType: 'ข้าราชการครูและบุคลากรทางการศึกษา',
    } as unknown as TeacherRecord,
    {
      id: 'TCH-KG-MAIN',
      name: 'นางสาวกมล ปฐมวัยหลัก',
      position: 'ครู',
      department: 'ปฐมวัย',
      employmentType: 'ข้าราชการครูและบุคลากรทางการศึกษา',
    } as unknown as TeacherRecord,
    {
      id: 'TCH-KG-ASST',
      name: 'นางสาววิภา ปฐมวัยผู้ช่วย',
      position: 'ครูผู้ช่วย',
      department: 'ปฐมวัย',
      employmentType: 'ข้าราชการครูและบุคลากรทางการศึกษา',
    } as unknown as TeacherRecord,
    {
      id: 'TCH-P7',
      name: 'นายมานะ สอนคาบ7',
      position: 'ครู',
      department: 'คณิตศาสตร์',
      employmentType: 'ข้าราชการครูและบุคลากรทางการศึกษา',
    } as unknown as TeacherRecord,
  ];

  // Custom periodsConfig where Period 7 is a regular 1.0-hr teaching period (isHomeroom: false)
  const customPeriods: PeriodConfigItem[] = DEFAULT_PERIODS_CONFIG.map((p) =>
    p.periodNo === 7 ? { ...p, isHomeroom: false, durationMinutes: 60, durationHours: 1.0 } : p
  );

  // Director with 6 hours, Deputy with 5 hours, Teacher teaching on Period 7 (isHomeroom: false)
  const slots: TimetableSlot[] = [
    ...Array.from({ length: 6 }, (_, idx) => ({
      id: `DIR-S-${idx}`,
      academicYear: '2569',
      semester: '1' as const,
      roomName: 'ป.1',
      dayOfWeek: (idx % 5) + 1,
      periodNo: idx < 5 ? 1 : 2,
      subjectName: 'ภาษาไทย',
      subjectGroup: 'ภาษาไทย',
      subjectType: 'พื้นฐาน' as const,
      teacherId: 'TCH-DIR',
      isLocked: false,
    })),
    ...Array.from({ length: 5 }, (_, idx) => ({
      id: `DIRLOW-S-${idx}`,
      academicYear: '2569',
      semester: '1' as const,
      roomName: 'ป.2',
      dayOfWeek: idx + 1,
      periodNo: 2,
      subjectName: 'สังคมศึกษา',
      subjectGroup: 'สังคมศึกษา',
      subjectType: 'พื้นฐาน' as const,
      teacherId: 'TCH-DIR-LOW',
      isLocked: false,
    })),
    {
      id: 'P7-NON-HR',
      academicYear: '2569',
      semester: '1',
      roomName: 'ม.3',
      dayOfWeek: 1,
      periodNo: 7,
      subjectName: 'คณิตศาสตร์เพิ่มเติม',
      subjectGroup: 'คณิตศาสตร์',
      subjectType: 'เพิ่มเติม',
      teacherId: 'TCH-P7',
      isLocked: false,
    },
  ];

  const kgSchedules: KindergartenSchedule[] = [
    {
      id: 'KG-2569-1-อ.1',
      academicYear: '2569',
      semester: '1',
      roomName: 'อ.1',
      homeroomTeacherId: 'TCH-KG-MAIN',
      assistantTeacherId: 'TCH-KG-ASST',
      weeklyHours: 25,
      activitiesJson: [],
    },
  ];

  const loads = calculateTeacherWeeklyLoads(slots, staff, customPeriods, kgSchedules);

  const dir = loads.find((l) => l.teacherId === 'TCH-DIR')!;
  const dirLow = loads.find((l) => l.teacherId === 'TCH-DIR-LOW')!;
  const kgMain = loads.find((l) => l.teacherId === 'TCH-KG-MAIN')!;
  const kgAsst = loads.find((l) => l.teacherId === 'TCH-KG-ASST')!;
  const p7Teacher = loads.find((l) => l.teacherId === 'TCH-P7')!;

  // Director threshold >= 6 hours/week
  assert.equal(dir.isDirector, true);
  assert.equal(dir.teachingHoursExclHomeroom, 6);
  assert.equal(dir.meetsW9Threshold, true);

  assert.equal(dirLow.isDirector, true);
  assert.equal(dirLow.teachingHoursExclHomeroom, 5);
  assert.equal(dirLow.meetsW9Threshold, false);

  // Assistant kindergarten teacher receives full 25 hrs/week (not 0)
  assert.equal(kgMain.kindergartenHours, 25);
  assert.equal(kgAsst.kindergartenHours, 25);
  assert.equal(kgAsst.teachingHoursExclHomeroom, 25);
  assert.equal(kgAsst.meetsW9Threshold, true);

  // Period 7 with isHomeroom: false counts as core/elective teaching, NOT homeroom
  assert.equal(p7Teacher.homeroomHours, 0);
  assert.equal(p7Teacher.coreAndElectiveHours, 1);
  assert.equal(p7Teacher.teachingHoursExclHomeroom, 1);
});

// ============================================================================
// P2-07: May 1 Labor Day is NOT a Thai Government Holiday
// ============================================================================

test('Phase 13.3 (P2-07): Default Thai government holidays exclude May 1 Labor Day and count May 1 sick leave as 1 working day', () => {
  const hasLaborDay = INITIAL_HOLIDAYS.some(
    (h) => h.date.endsWith('-05-01') || h.name.includes('แรงงาน')
  );
  assert.equal(hasLaborDay, false);

  // 2026-05-01 is Friday (a regular Thai government working day)
  const holidayDates = INITIAL_HOLIDAYS.map((h) => h.date);
  const res = calculateLeaveDuration({
    leaveType: 'ลาป่วย',
    startDate: '2026-05-01',
    endDate: '2026-05-01',
    holidays: holidayDates,
  });
  assert.equal(res.calculatedLeaveDays, 1);
});

// ============================================================================
// P2-08: Dynamic Lunch-Aware Double-Period Pairs in Auto-Scheduler
// ============================================================================

test('Phase 13.3 (P2-08): buildValidDoublePairs dynamically excludes pairs crossing lunchAfterPeriod', () => {
  assert.deepEqual(buildValidDoublePairs(2, 6), [
    [1, 2],
    [3, 4],
    [4, 5],
    [5, 6],
  ]);
  assert.deepEqual(buildValidDoublePairs(3, 6), [
    [1, 2],
    [2, 3],
    [4, 5],
    [5, 6],
  ]);
  assert.deepEqual(buildValidDoublePairs(4, 6), [
    [1, 2],
    [2, 3],
    [3, 4],
    [5, 6],
  ]);

  // Verify auto-scheduler respects lunchAfterPeriod=2 (never places double-period on [2, 3])
  const allocs: TimetableAllocation[] = [
    {
      id: 'A-1',
      academicYear: '2569',
      semester: '1',
      roomName: 'ป.1',
      subjectName: 'วิทยาศาสตร์',
      subjectGroup: 'วิทยาศาสตร์',
      subjectType: 'พื้นฐาน',
      teacherId: 'TCH-01',
      periodsPerWeek: 2,
      preferMorning: true,
      consecutivePeriods: 2,
    },
  ];
  const scheduled = generateAutoSchedule({
    academicYear: '2569',
    semester: '1',
    allocations: allocs,
    existingSlots: [],
    lunchAfterPeriod: 2,
  });
  const periods = scheduled.slots.map((s) => s.periodNo).sort((a, b) => a - b);
  assert.deepEqual(periods, [1, 2]);
});

// ============================================================================
// P2-01: System-Wide CSV Formula Injection Prevention (CWE-1236)
// ============================================================================

test('Phase 13.3 (P2-01): All regulation CSV exporters neutralize Excel formula injection (=, +, -, @)', () => {
  const paSummary: PaStaffSummaryResult = {
    rows: [
      {
        teacherId: 'TCH-1',
        name: '=CMD()|"/c calc"',
        position: '+1+1',
        w9StatusLabel: 'ผ่านเกณฑ์',
        coreAndElectiveHours: 14,
        activityHours: 2,
        kindergartenHours: 0,
        homeroomHours: 2.5,
        teachingHoursExclHomeroom: 16,
        totalHoursInclHomeroom: 18.5,
        substituteCount: 0,
        substituteHours: 0,
        divisions: ['-2+3'],
        adminRoles: ['@SUM(A1)'],
        projects: [],
        obecSystems: [],
      },
    ],
    stats: {
      totalActiveStaff: 1,
      teachersPassingW9: 1,
      teachersBelowW9: 0,
      totalSubstituteHours: 0,
      totalObecAssigned: 0,
      totalObecSystems: 38,
    },
  };

  const paCsv = exportPaSummaryCsv(paSummary, '2569', '1');
  assert.ok(paCsv.startsWith('\uFEFF'));
  assert.ok(paCsv.includes("'=CMD()"));
  assert.ok(paCsv.includes("'+1+1"));
  assert.ok(paCsv.includes("'-2+3"));
  assert.ok(paCsv.includes("'@SUM(A1)"));

  const delivCsv = exportDeliverablesCsv(
    [
      {
        key: 'TCH-1|ป.1|ภาษาไทย',
        academicYear: '2569',
        semester: '1',
        teacherId: 'TCH-1',
        teacherName: '@EVAL()',
        roomName: 'ป.1',
        subjectName: '+2+2',
        subjectCode: '=HYPERLINK("http://evil")',
        weeklyHours: 5,
        isCoTeaching: false,
        lessonPlanStatus: 'submitted',
        gradebookStatus: 'pending',
        remarks: ' =1+1',
      },
    ],
    '2569',
    '1'
  );
  assert.ok(delivCsv.startsWith('\uFEFF'));
  assert.ok(delivCsv.includes("'=HYPERLINK("));
  assert.ok(delivCsv.includes("'+2+2"));
  assert.ok(delivCsv.includes("'@EVAL()"));
  assert.ok(delivCsv.includes("' =1+1"));

  const auditReport: SchoolCurriculumAuditReport = {
    academicYear: '2569',
    semester: '1',
    rooms: [
      {
        roomName: 'ป.1',
        level: 'primary',
        requiredTotalHours: 25,
        scheduledCurriculumHours: 25,
        enrichmentHours: 0,
        homeroomHours: 2.5,
        totalScheduledSlots: 25,
        totalRequiredSubjects: 1,
        matchedSubjectsCount: 1,
        issueCount: 0,
        compliancePercent: 100,
        isCompliant: true,
        subjects: [
          {
            subjectCode: '=CMD()',
            subjectName: '+1+1',
            subjectGroup: '@SUM(A1)',
            subjectType: 'พื้นฐาน',
            requiredHoursPerWeek: 5,
            scheduledHoursPerWeek: 5,
            diffHours: 0,
            status: 'match',
          },
        ],
        enrichmentItems: [],
        unmatchedSlots: [],
      },
    ],
    stats: {
      totalRooms: 1,
      compliantRooms: 1,
      totalRequiredSubjects: 1,
      totalMatchedSubjects: 1,
      totalIssues: 0,
      overallCompliancePercent: 100,
    },
  };

  const auditCsv = exportCurriculumAuditCsv(auditReport);
  assert.ok(auditCsv.startsWith('\uFEFF'));
  assert.ok(auditCsv.includes("'=CMD()"));
  assert.ok(auditCsv.includes("'+1+1"));
  assert.ok(auditCsv.includes("'@SUM(A1)"));
});
