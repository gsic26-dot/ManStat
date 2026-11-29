import test from 'node:test';
import assert from 'node:assert/strict';

import {
  formatDateBangkok,
  getBangkokDateParts,
  parseIsoDateParts,
  toIsoDateFromParts,
} from '../bangkokDate';
import {
  generateSafeLeaveId,
  validateLeaveStatusTransition,
  buildTimetableSettingsPayload,
} from '../integrityHelpers';
import {
  getFiscalYearBE,
  getEvalRound,
  calculateRetirementInfo,
  calculateTenure,
} from '../../regulations/fiscal-and-retirement';
import { evaluateLicenseHealth } from '../../regulations/khurusapha-and-pa';
import {
  getCurrentThaiAcademicTerm,
  getDefaultTimetableSettings,
} from '../../regulations/timetable-utils';

test('Phase 13.2 (P1-08): formatDateBangkok & getBangkokDateParts handle UTC midnight crossover accurately (UTC+7)', () => {
  // 2026-10-31T17:30:00Z is already 2026-11-01 00:30:00 in Asia/Bangkok (UTC+7)
  const utcEvening = new Date('2026-10-31T17:30:00.000Z');
  assert.equal(formatDateBangkok(utcEvening), '2026-11-01');
  assert.deepEqual(getBangkokDateParts(utcEvening), {
    year: 2026,
    month: 11,
    day: 1,
    beYear: 2569,
  });

  // 2026-10-31T16:59:59Z is still 2026-10-31 23:59:59 in Asia/Bangkok
  const utcJustBeforeMidnightBkk = new Date('2026-10-31T16:59:59.000Z');
  assert.equal(formatDateBangkok(utcJustBeforeMidnightBkk), '2026-10-31');

  // Academic term rollover at Bangkok midnight on Nov 1 -> Semester 2
  const term = getCurrentThaiAcademicTerm(utcEvening);
  assert.deepEqual(term, { academicYear: '2569', semester: '2' });

  // Fiscal year & eval round rollover at Bangkok midnight on Oct 1 (2026-09-30T17:15:00Z = 2026-10-01 00:15 BKK)
  const fiscalRollover = new Date('2026-09-30T17:15:00.000Z');
  assert.equal(getFiscalYearBE(fiscalRollover), 2570);
  assert.equal(getEvalRound(fiscalRollover), 1);
});

test('Phase 13.2 (P1-08): parseIsoDateParts & toIsoDateFromParts preserve exact YYYY-MM-DD without TZ drift', () => {
  assert.deepEqual(parseIsoDateParts('1986-10-01'), { year: 1986, month: 10, day: 1 });
  assert.deepEqual(parseIsoDateParts('1986-10-01T00:00:00.000Z'), { year: 1986, month: 10, day: 1 });
  assert.equal(parseIsoDateParts('invalid-date'), null);
  assert.equal(toIsoDateFromParts(2026, 9, 30), '2026-09-30');
});

test('Phase 13.2 (P1-08): Retirement & Tenure calculations avoid -1 day UTC shift on Oct 1 boundary', () => {
  // Born Oct 1, 1986 -> retires Sep 30, 2046 (พ.ศ. 2589) per Thai pension law (Oct 1 counts in current fiscal year)
  const refDate = new Date('2026-09-30T18:00:00.000Z'); // 2026-10-01 in Bangkok
  const infoOct1 = calculateRetirementInfo('1986-10-01', refDate);
  assert.equal(infoOct1.birthDateISO, '1986-10-01');
  assert.equal(infoOct1.retireDateCE, '2046-09-30');
  assert.equal(infoOct1.retireFiscalYearBE, 2589);
  assert.equal(infoOct1.isRetireExtended, false);

  // Born Oct 2, 1986 -> retires Sep 30, 2047 (พ.ศ. 2590)
  const infoOct2 = calculateRetirementInfo('1986-10-02', refDate);
  assert.equal(infoOct2.birthDateISO, '1986-10-02');
  assert.equal(infoOct2.retireDateCE, '2047-09-30');
  assert.equal(infoOct2.retireFiscalYearBE, 2590);
  assert.equal(infoOct2.isRetireExtended, true);

  // Tenure exact day calculation across UTC evening
  const tenure = calculateTenure('2021-10-01', refDate);
  assert.equal(tenure.startDateISO, '2021-10-01');
  assert.equal(tenure.years, 5);
  assert.equal(tenure.months, 0);
  assert.equal(tenure.days, 0);
});

test('Phase 13.2 (P1-08): evaluateLicenseHealth calculates exact remaining days in Asia/Bangkok', () => {
  // 2026-09-30T18:00:00Z = 2026-10-01 in Bangkok -> expiry 2026-10-31 is exactly 30 days away
  const refDate = new Date('2026-09-30T18:00:00.000Z');
  const result = evaluateLicenseHealth('2026-10-31', refDate);
  assert.equal(result.daysRemaining, 30);
  assert.equal(result.isExpiringSoon, true);
  assert.equal(result.isExpired, false);
});

test('Phase 13.2 (P0-08): generateSafeLeaveId produces 100% unique collision-safe IDs', () => {
  const ids = new Set<string>();
  for (let i = 0; i < 100; i++) {
    const id = generateSafeLeaveId(2569);
    assert.match(id, /^LEV-2569-[A-F0-9]{8}$/);
    ids.add(id);
  }
  assert.equal(ids.size, 100);
});

test('Phase 13.2 (P0-08): validateLeaveStatusTransition blocks double-approval and invalid state transitions', () => {
  assert.equal(validateLeaveStatusTransition('pending', 'approved').allowed, true);
  assert.equal(validateLeaveStatusTransition('pending', 'supervisor_approved').allowed, true);
  assert.equal(validateLeaveStatusTransition('pending', 'rejected').allowed, true);
  assert.equal(validateLeaveStatusTransition('supervisor_approved', 'approved').allowed, true);
  assert.equal(validateLeaveStatusTransition('approved', 'cancelled').allowed, true);

  // Must block double approval / stale overwrite (409 Conflict)
  assert.equal(validateLeaveStatusTransition('approved', 'approved').allowed, false);
  assert.equal(validateLeaveStatusTransition('rejected', 'approved').allowed, false);
  assert.equal(validateLeaveStatusTransition('cancelled', 'approved').allowed, false);
  assert.equal(validateLeaveStatusTransition('approved', 'rejected').allowed, false);
});

test('Phase 13.2 (P0-06): buildTimetableSettingsPayload with toggleLockOnly=true strictly preserves existing settings', () => {
  const existing = getDefaultTimetableSettings('2569', '1');
  existing.isLocked = true;
  existing.footerNote = 'หมายเหตุเดิมที่ถูกล็อกไว้';

  // Attacker sends toggleLockOnly: true along with tampered periodsConfig, lunchConfig, footerNote
  const payload = buildTimetableSettingsPayload({
    academicYear: '2569',
    semester: '1',
    existingSettings: existing,
    isLockToggleOnly: true,
    body: {
      toggleLockOnly: true,
      isLocked: false,
      footerNote: 'TAMPERED_NOTE',
      periodsConfig: [{ period: 1, label: 'HACKED', startTime: '00:00', endTime: '23:59', durationMinutes: 999 }],
      lunchConfig: { afterPeriod: 4, startTime: '15:00', endTime: '16:00', durationMinutes: 60 },
    },
  });

  assert.equal(payload.isLocked, false);
  assert.equal(payload.footerNote, 'หมายเหตุเดิมที่ถูกล็อกไว้');
  assert.deepEqual(payload.periodsConfig, existing.periodsConfig);
  assert.deepEqual(payload.lunchConfig, existing.lunchConfig);
  assert.deepEqual(payload.fixedSlotsConfig, existing.fixedSlotsConfig);
});
