import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getAuthCookieOptions,
  getClearCookieOptions,
  createSessionToken,
  verifySessionToken,
} from '../sessionCookie';
import { isAdminRole } from '../roles';
import {
  calculateTeacherWeeklyLoads,
  DEFAULT_PERIODS_CONFIG,
} from '../../regulations/timetable-utils';
import type { TeacherRecord } from '../../data/schoolData';
import type { KindergartenSchedule, TimetableSlot } from '../../data/timetableTypes';

test('Phase 13.4 (P3-02): Session cookies enforce secure=true in production regardless of proxy headers', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    const authOpts = getAuthCookieOptions(null, 'http://internal-proxy:3000', true);
    const clearOpts = getClearCookieOptions(null, 'http://internal-proxy:3000');
    assert.equal(authOpts.secure, true);
    assert.equal(authOpts.httpOnly, true);
    assert.equal(authOpts.sameSite, 'lax');
    assert.equal(clearOpts.secure, true);
    assert.equal(clearOpts.maxAge, 0);
  } finally {
    (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
  }
});

test('Phase 13.4 (P1-13): Session token signing & RBAC admin role matrix reject tampering and non-admin roles', () => {
  const token = createSessionToken('TCH-001', 'teacher', false);
  const verified = verifySessionToken(token);
  assert.equal(verified.valid, true);
  assert.equal(verified.payload?.uid, 'TCH-001');
  assert.equal(verified.payload?.role, 'teacher');

  // Tampered signature must fail
  const tampered = `${token.slice(0, -4)}XXXX`;
  assert.equal(verifySessionToken(tampered).valid, false);

  // RBAC matrix check
  assert.equal(isAdminRole('superuser'), true);
  assert.equal(isAdminRole('director'), true);
  assert.equal(isAdminRole('hr_admin'), true);
  assert.equal(isAdminRole('teacher'), false);
  assert.equal(isAdminRole('viewer'), false);
});

test('Phase 13.4 (P3-03): calculateTeacherWeeklyLoads supports employeeCode fallback without double counting', () => {
  const staff: TeacherRecord[] = [
    {
      id: 'UUID-STAFF-1',
      employeeCode: 'TCH-LEGACY-01',
      name: 'นางสาวทดสอบ รหัสเดิม',
      position: 'ครู',
      department: 'ภาษาไทย',
      employmentType: 'ข้าราชการครูและบุคลากรทางการศึกษา',
    } as unknown as TeacherRecord,
    {
      id: 'UUID-KG-1',
      employeeCode: 'TCH-KG-LEGACY',
      name: 'นางสาวปฐมวัย รหัสเดิม',
      position: 'ครู',
      department: 'ปฐมวัย',
      employmentType: 'ข้าราชการครูและบุคลากรทางการศึกษา',
    } as unknown as TeacherRecord,
  ];

  const slots: TimetableSlot[] = [
    {
      id: 'SLOT-LEGACY-1',
      academicYear: '2569',
      semester: '1',
      roomName: 'ป.1',
      dayOfWeek: 1,
      periodNo: 1,
      subjectName: 'ภาษาไทย',
      subjectGroup: 'ภาษาไทย',
      subjectType: 'พื้นฐาน',
      teacherId: 'TCH-LEGACY-01', // keyed by legacy employeeCode
      isLocked: false,
    },
    {
      id: 'SLOT-MODERN-2',
      academicYear: '2569',
      semester: '1',
      roomName: 'ป.1',
      dayOfWeek: 1,
      periodNo: 2,
      subjectName: 'ภาษาไทย',
      subjectGroup: 'ภาษาไทย',
      subjectType: 'พื้นฐาน',
      teacherId: 'UUID-STAFF-1', // keyed by modern UUID
      isLocked: false,
    },
  ];

  const kgSchedules: KindergartenSchedule[] = [
    {
      id: 'KG-LEGACY-1',
      academicYear: '2569',
      semester: '1',
      roomName: 'อ.1',
      homeroomTeacherId: 'TCH-KG-LEGACY', // keyed by legacy employeeCode
      weeklyHours: 25,
      activitiesJson: [],
    },
  ];

  const loads = calculateTeacherWeeklyLoads(slots, staff, DEFAULT_PERIODS_CONFIG, kgSchedules);
  const s1 = loads.find((l) => l.teacherId === 'UUID-STAFF-1')!;
  const kg1 = loads.find((l) => l.teacherId === 'UUID-KG-1')!;

  assert.equal(s1.coreAndElectiveHours, 2);
  assert.equal(s1.totalPeriods, 2);
  assert.equal(kg1.kindergartenHours, 25);
  assert.equal(kg1.meetsW9Threshold, true);
});
