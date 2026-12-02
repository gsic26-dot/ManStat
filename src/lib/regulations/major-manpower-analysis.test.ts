import test from 'node:test';
import assert from 'node:assert/strict';
import type { TeacherRecord } from '@/lib/data/schoolData';
import { STANDARD_APPOINTMENT_MAJORS } from '@/lib/constants/majors';
import { calculateManpowerV23 } from '@/lib/regulations/manpower-v23-2563';
import {
  OBEC_MAJOR_GROUPS,
  buildDefaultMajorQuotas,
  normalizeTeacherMajorGroup,
  analyzeMajorManpower,
  type MajorQuotaConfigItem,
} from '@/lib/regulations/major-manpower-analysis';

function makeTeacher(overrides: Partial<TeacherRecord> & { id: string }): TeacherRecord {
  return {
    id: overrides.id,
    employeeCode: overrides.employeeCode ?? overrides.id,
    name: overrides.name ?? `ครูทดสอบ ${overrides.id}`,
    prefix: overrides.prefix ?? 'นางสาว',
    firstName: overrides.firstName ?? `ทดสอบ`,
    lastName: overrides.lastName ?? overrides.id,
    position: overrides.position ?? 'ครู',
    academicStanding: overrides.academicStanding ?? 'ชำนาญการ',
    employment_type: overrides.employment_type ?? 'civil_servant',
    employmentType: overrides.employmentType ?? overrides.employment_type ?? 'civil_servant',
    department: overrides.department ?? '',
    division: overrides.division ?? 'กลุ่มบริหารวิชาการ',
    major: overrides.major ?? '',
    majorGroup: overrides.majorGroup ?? null,
    startDate: overrides.startDate ?? '2015-05-01',
    birthDate: overrides.birthDate ?? '1990-05-15',
    email: overrides.email ?? `${overrides.id}@school.ac.th`,
    phone: overrides.phone ?? '0812345678',
    maskedCitizenId: overrides.maskedCitizenId ?? 'x-xxxx-xxxxx-xx-x',
    idCard: overrides.idCard ?? '1100100100101',
    positionNo: overrides.positionNo ?? '30001',
    sickUsed: 0,
    personalUsed: 0,
    vacationUsed: 0,
    licenses: [],
    standings: [],
    educations: [],
  };
}

test('Phase 18.1 (1): normalizeTeacherMajorGroup prioritizes override > major > department > fallback across all 12 groups', () => {
  assert.strictEqual(OBEC_MAJOR_GROUPS.length, 12);

  // 1. Explicit manual override wins even when major says something else
  const overridden = normalizeTeacherMajorGroup({
    majorGroup: 'computer',
    major: 'ภาษาไทย',
    department: 'กลุ่มสาระการเรียนรู้ภาษาไทย',
  });
  assert.strictEqual(overridden.groupCode, 'computer');
  assert.strictEqual(overridden.source, 'override');
  assert.strictEqual(overridden.isUnassignedMajor, false);

  // 2. Keyword matching across all 12 groups + common Thai free-text variants
  const samples: Array<[string, string]> = [
    ['อนุบาลศึกษา', 'early_childhood'],
    ['การประถมศึกษา', 'primary_ed'],
    ['การสอนภาษาไทย', 'thai'],
    ['คณิตศาสตร์ศึกษา', 'math'],
    ['ฟิสิกส์', 'science'],
    ['ประวัติศาสตร์', 'social'],
    ['ภาษาอังกฤษธุรกิจ', 'english'],
    ['พลศึกษาและสุขศึกษา', 'pe_health'],
    ['ดนตรีไทย', 'art_music'],
    ['เกษตรกรรม / เกษตรศาสตร์', 'career'],
    ['คอมพิวเตอร์ธุรกิจ', 'computer'],
    ['จิตวิทยาและการแนะแนว', 'special_guidance'],
  ];

  for (const [majorText, expectedCode] of samples) {
    const res = normalizeTeacherMajorGroup({ major: majorText, department: '', majorGroup: null });
    assert.strictEqual(
      res.groupCode,
      expectedCode,
      `Expected major "${majorText}" to map to "${expectedCode}", got "${res.groupCode}"`
    );
    assert.strictEqual(res.source, 'major');
    assert.strictEqual(res.isUnassignedMajor, false);
  }

  // 3. Every single standard major in majors.ts (105+ items) resolves via 'major' source without fallback
  for (const stdMajor of STANDARD_APPOINTMENT_MAJORS) {
    const res = normalizeTeacherMajorGroup({ major: stdMajor, department: '', majorGroup: null });
    assert.strictEqual(
      res.source,
      'major',
      `Standard major "${stdMajor}" should match via 'major' source, got '${res.source}'`
    );
  }

  // 4. Department fallback when major is blank
  const deptFallback = normalizeTeacherMajorGroup({
    major: '',
    department: 'กลุ่มสาระการเรียนรู้คณิตศาสตร์',
    majorGroup: null,
  });
  assert.strictEqual(deptFallback.groupCode, 'math');
  assert.strictEqual(deptFallback.source, 'department');
  assert.strictEqual(deptFallback.isUnassignedMajor, true);

  // 5. Unassigned fallback when both major and department are empty
  const unknown = normalizeTeacherMajorGroup({ major: '', department: '', majorGroup: null });
  assert.strictEqual(unknown.groupCode, 'special_guidance');
  assert.strictEqual(unknown.source, 'fallback');
  assert.strictEqual(unknown.isUnassignedMajor, true);
});

test('Phase 18.1 (2): strictly separates จ.18 teaching staff vs executives vs contract teachers vs support vs already-retired', () => {
  const teachers: TeacherRecord[] = [
    // 2 civil-servant teachers (จ.18)
    makeTeacher({ id: 'TCH-01', major: 'ภาษาไทย', position: 'ครู', birthDate: '1988-03-10' }),
    makeTeacher({ id: 'TCH-02', major: 'คณิตศาสตร์', position: 'ครูผู้ช่วย', birthDate: '1994-06-20' }),
    // 1 executive (ผอ.)
    makeTeacher({
      id: 'EXE-01',
      employeeCode: 'EXE-001',
      position: 'ผู้อำนวยการสถานศึกษา',
      major: 'การบริหารการศึกษา',
      birthDate: '1975-05-01',
    }),
    // 1 contract teacher (พนักงานราชการ teaching)
    makeTeacher({
      id: 'CTR-01',
      position: 'ครูอัตราจ้าง',
      employment_type: 'government_employee',
      major: 'ภาษาไทย',
      birthDate: '1995-01-10',
    }),
    // 1 support staff (ธุรการ)
    makeTeacher({
      id: 'STF-01',
      employeeCode: 'STF-001',
      position: 'เจ้าหน้าที่ธุรการ',
      employment_type: 'temporary_employee',
      major: 'การบัญชี',
      birthDate: '1992-07-01',
    }),
    // 1 already-retired civil teacher (born 1960-05-01 -> retired 2020-09-30)
    makeTeacher({
      id: 'RET-01',
      position: 'ครู',
      major: 'วิทยาศาสตร์ทั่วไป',
      birthDate: '1960-05-01',
    }),
  ];

  const result = analyzeMajorManpower({
    teachers,
    census: {
      kStudents: 25,
      kRooms: 3,
      pStudents: 60,
      pRooms: 6,
      mLowerStudents: 30,
      mLowerRooms: 3,
    },
    referenceDate: '2026-06-15',
  });

  // Verify V23/2563 single source of truth (115 students <= 119 small school formula)
  const expectedV23 = calculateManpowerV23({
    kStudents: 25,
    kRooms: 3,
    pStudents: 60,
    pRooms: 6,
    mLowerStudents: 30,
    mLowerRooms: 3,
  });
  assert.strictEqual(result.schoolTeacherQuota, expectedV23.teachers);
  assert.strictEqual(result.actualCivilTeachers, 2);
  assert.strictEqual(result.actualContractTeachers, 1);
  assert.strictEqual(result.actualExecutives, 1);
  assert.strictEqual(result.actualSupportStaff, 1);
  assert.strictEqual(result.excludedRetired.length, 1);
  assert.strictEqual(result.excludedRetired[0].id, 'RET-01');

  // Verify contract teacher is counted in actualContract, NOT actualCivil
  const thaiRow = result.majorRows.find((r) => r.majorGroupCode === 'thai')!;
  assert.strictEqual(thaiRow.actualCivil, 1);
  assert.strictEqual(thaiRow.actualContract, 1);

  // Verify PDPA safety: ManpowerStaffSummary never exposes idCard/phone/birthDate
  const sampleSummary = thaiRow.civilTeachers[0] as unknown as Record<string, unknown>;
  assert.strictEqual('idCard' in sampleSummary, false);
  assert.strictEqual('phone' in sampleSummary, false);
  assert.strictEqual('birthDate' in sampleSummary, false);
});

test('Phase 18.1 (3): computes all 3 request eligibility states (eligible / conditional_vacancy / ineligible) for both <=119 and >=120 formulas', () => {
  // Case A: Small-school formula (<=119): total 95 students (k=20/3r, p=45/6r -> kp=65 -> 6, mLower=30/3r -> 4.5 => raw 10.5 -> round 11)
  const smallCensus = {
    kStudents: 20,
    kRooms: 3,
    pStudents: 45,
    pRooms: 6,
    mLowerStudents: 30,
    mLowerRooms: 3,
  };
  const smallV23 = calculateManpowerV23(smallCensus);
  assert.strictEqual(smallV23.teachers, 11);

  const customQuotas: MajorQuotaConfigItem[] = buildDefaultMajorQuotas(11).map((q) => {
    if (q.majorGroupCode === 'math') return { ...q, targetCount: 2 };
    if (q.majorGroupCode === 'thai') return { ...q, targetCount: 1 };
    if (q.majorGroupCode === 'career') return { ...q, targetCount: 0 };
    return q;
  });

  // 3 civil teachers total (< 11 school quota):
  // - thai: actual 1 vs target 1 -> ineligible (complete)
  // - math: actual 1 vs target 2 -> eligible (shortage AND school < quota)
  // - science: actual 1 vs target 1 -> ineligible
  const deficitResult = analyzeMajorManpower({
    teachers: [
      makeTeacher({ id: 'T1', major: 'ภาษาไทย' }),
      makeTeacher({ id: 'T2', major: 'คณิตศาสตร์' }),
      makeTeacher({ id: 'T3', major: 'วิทยาศาสตร์ทั่วไป' }),
    ],
    census: smallCensus,
    quotas: customQuotas,
    referenceDate: '2026-06-15',
  });

  assert.strictEqual(deficitResult.schoolGap, 3 - 11); // -8
  assert.strictEqual(
    deficitResult.majorRows.find((r) => r.majorGroupCode === 'thai')!.requestEligibility,
    'ineligible'
  );
  assert.strictEqual(
    deficitResult.majorRows.find((r) => r.majorGroupCode === 'math')!.requestEligibility,
    'eligible'
  );

  // Case B: Classroom-hours formula (>=120): 150 students, k=3r(60h), p=6r(150h), m=3r(90h) => 300/20 = 15 teachers
  const mediumCensus = {
    kStudents: 30,
    kRooms: 3,
    pStudents: 75,
    pRooms: 6,
    mLowerStudents: 45,
    mLowerRooms: 3,
  };
  const mediumV23 = calculateManpowerV23(mediumCensus);
  assert.strictEqual(mediumV23.teachers, 15);

  // Give school 15 civil teachers all in 'thai' (school is FULL: 15 >= 15), while 'math' has 0 vs target > 0
  const fullTeachers = Array.from({ length: 15 }, (_, i) =>
    makeTeacher({ id: `TF-${i + 1}`, major: 'ภาษาไทย' })
  );
  const fullResult = analyzeMajorManpower({
    teachers: fullTeachers,
    census: mediumCensus,
    quotas: buildDefaultMajorQuotas(15),
    referenceDate: '2026-06-15',
  });

  assert.strictEqual(fullResult.schoolGap, 0);
  const mathRowFull = fullResult.majorRows.find((r) => r.majorGroupCode === 'math')!;
  const thaiRowFull = fullResult.majorRows.find((r) => r.majorGroupCode === 'thai')!;
  assert.strictEqual(mathRowFull.requestEligibility, 'conditional_vacancy');
  assert.strictEqual(mathRowFull.requestEligibilityLabel, 'ขอได้เมื่อมีอัตราว่าง');
  assert.strictEqual(thaiRowFull.completenessStatus, 'surplus');
  assert.strictEqual(thaiRowFull.requestEligibility, 'ineligible');
});

test('Phase 18.1 (4): buildDefaultMajorQuotas sums to quota and quotaAlignmentWarning detects balanced / under / over', () => {
  const defaults15 = buildDefaultMajorQuotas(15);
  assert.strictEqual(
    defaults15.reduce((s, q) => s + q.targetCount, 0),
    15
  );

  const census = { kStudents: 30, kRooms: 3, pStudents: 75, pRooms: 6, mLowerStudents: 45, mLowerRooms: 3 }; // V23 = 15

  const balanced = analyzeMajorManpower({
    teachers: [],
    census,
    quotas: defaults15,
    referenceDate: '2026-06-15',
  });
  assert.strictEqual(balanced.quotaAlignmentWarning, 'balanced');

  const under = analyzeMajorManpower({
    teachers: [],
    census,
    quotas: buildDefaultMajorQuotas(12),
    referenceDate: '2026-06-15',
  });
  assert.strictEqual(under.quotaAlignmentWarning, 'under_allocated');

  const over = analyzeMajorManpower({
    teachers: [],
    census,
    quotas: buildDefaultMajorQuotas(18),
    referenceDate: '2026-06-15',
  });
  assert.strictEqual(over.quotaAlignmentWarning, 'over_allocated');
});

test('Phase 18.1 (5): What-If retirement forecast applies 1 October rule and detects newly eligible majors', () => {
  // Reference date: 2026-06-15 -> currentFiscalYearBE = 2569 (CE 2026)
  // Teacher A (math): born 1967-10-01 -> turns 60 on 2027-10-01 -> 1 Oct rule (NOT extended) -> retires FY 2570 (2027-09-30) -> +1 year!
  // Teacher B (science): born 1967-10-02 -> 2 Oct rule (EXTENDED +1 year) -> retires FY 2571 (2028-09-30) -> +2 years!
  const census = {
    kStudents: 20,
    kRooms: 2,
    pStudents: 20,
    pRooms: 2,
    mLowerStudents: 0,
    mLowerRooms: 0,
  }; // total 40 students, kpRooms 4 -> V23 = 4 teachers

  const quotas = buildDefaultMajorQuotas(4).map((q) => {
    if (q.majorGroupCode === 'math') return { ...q, targetCount: 1 };
    if (q.majorGroupCode === 'science') return { ...q, targetCount: 1 };
    if (q.majorGroupCode === 'thai') return { ...q, targetCount: 1 };
    if (q.majorGroupCode === 'english') return { ...q, targetCount: 1 };
    return { ...q, targetCount: 0 };
  });

  // Baseline: 4 teachers (school FULL 4/4, all 4 core majors complete -> all ineligible)
  const teachers: TeacherRecord[] = [
    makeTeacher({ id: 'OCT1', major: 'คณิตศาสตร์', birthDate: '1967-10-01' }), // retires FY 2570
    makeTeacher({ id: 'OCT2', major: 'วิทยาศาสตร์ทั่วไป', birthDate: '1967-10-02' }), // retires FY 2571
    makeTeacher({ id: 'Y1', major: 'ภาษาไทย', birthDate: '1990-01-01' }),
    makeTeacher({ id: 'Y2', major: 'ภาษาอังกฤษ', birthDate: '1991-01-01' }),
  ];

  const nowRes = analyzeMajorManpower({
    teachers,
    census,
    quotas,
    referenceDate: '2026-06-15',
    forecastHorizonYears: 0,
  });
  assert.strictEqual(nowRes.currentFiscalYearBE, 2569);
  assert.strictEqual(nowRes.actualCivilTeachers, 4);
  assert.strictEqual(nowRes.eligibleMajors.length, 0);

  // +1 year forecast (FY 2570): ONLY OCT1 (math) retires; OCT2 (science) still active!
  const plus1 = analyzeMajorManpower({
    teachers,
    census,
    quotas,
    referenceDate: '2026-06-15',
    forecastHorizonYears: 1,
  });
  assert.strictEqual(plus1.targetFiscalYearBE, 2570);
  assert.strictEqual(plus1.retiringTeachers.length, 1);
  assert.strictEqual(plus1.retiringTeachers[0].id, 'OCT1');
  assert.strictEqual(plus1.actualCivilTeachers, 3);
  assert.deepStrictEqual(plus1.newlyEligibleMajors, ['math']);
  assert.strictEqual(
    plus1.majorRows.find((r) => r.majorGroupCode === 'science')!.requestEligibility,
    'ineligible'
  );

  // +2 years forecast (FY 2571): BOTH OCT1 (math) and OCT2 (science) retire!
  const plus2 = analyzeMajorManpower({
    teachers,
    census,
    quotas,
    referenceDate: '2026-06-15',
    forecastHorizonYears: 2,
  });
  assert.strictEqual(plus2.targetFiscalYearBE, 2571);
  assert.strictEqual(plus2.retiringTeachers.length, 2);
  assert.strictEqual(plus2.actualCivilTeachers, 2);
  assert.ok(plus2.newlyEligibleMajors.includes('math'));
  assert.ok(plus2.newlyEligibleMajors.includes('science'));
});

test('Phase 18.2.1 (6): V23/2563 91-student opportunity-expansion regression (0 vs 3 secondary rooms -> 6 vs 11 teachers)', () => {
  // 91 total students: k+p = 65 (in 41..80 bracket -> 6 teachers), secondary = 26 students
  const zeroSecondaryRooms = analyzeMajorManpower({
    teachers: [],
    census: {
      kStudents: 19,
      kRooms: 3,
      pStudents: 46,
      pRooms: 6,
      mLowerStudents: 26,
      mLowerRooms: 0,
    },
    referenceDate: '2026-11-15',
  });
  assert.strictEqual(zeroSecondaryRooms.manpowerV23.totalStudents, 91);
  assert.strictEqual(zeroSecondaryRooms.manpowerV23.totalRooms, 9);
  assert.strictEqual(zeroSecondaryRooms.schoolTeacherQuota, 6);

  // Same 91 students with 3 secondary rooms (ม.1-ม.3 -> total 12 rooms): 6 + (3*30)/20 = 10.5 -> rounds to 11
  const threeSecondaryRooms = analyzeMajorManpower({
    teachers: [],
    census: {
      kStudents: 19,
      kRooms: 3,
      pStudents: 46,
      pRooms: 6,
      mLowerStudents: 26,
      mLowerRooms: 3,
    },
    referenceDate: '2026-11-15',
  });
  assert.strictEqual(threeSecondaryRooms.manpowerV23.totalStudents, 91);
  assert.strictEqual(threeSecondaryRooms.manpowerV23.totalRooms, 12);
  assert.strictEqual(threeSecondaryRooms.manpowerV23.teacherDetails.kpTeachers, 6);
  assert.strictEqual(threeSecondaryRooms.manpowerV23.teacherDetails.mLowerTeachers, 4.5);
  assert.strictEqual(threeSecondaryRooms.schoolTeacherQuota, 11);
});
