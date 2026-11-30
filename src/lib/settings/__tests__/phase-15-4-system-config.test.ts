import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SYSTEM_CONFIG,
  normalizeSystemConfig,
} from '@/lib/settings/systemConfig';
import { evaluateLicenseHealth } from '@/lib/regulations/khurusapha-and-pa';
import { validateChangePasswordInput } from '@/lib/auth/passwordPolicy';

test('Phase 15.4 (1): normalizeSystemConfig returns defaults for null/malformed input', () => {
  assert.deepEqual(normalizeSystemConfig(null), DEFAULT_SYSTEM_CONFIG);
  assert.deepEqual(normalizeSystemConfig('invalid'), DEFAULT_SYSTEM_CONFIG);
  assert.deepEqual(normalizeSystemConfig([]), DEFAULT_SYSTEM_CONFIG);
  assert.deepEqual(
    normalizeSystemConfig({
      defaultLandingView: 'unknown_page',
      pdpaRevealSeconds: 'not-a-number',
      sessionTimeoutMinutes: NaN,
      minPasswordLength: undefined,
    }),
    DEFAULT_SYSTEM_CONFIG
  );
});

test('Phase 15.4 (2): normalizeSystemConfig strictly clamps numeric ranges and preserves valid values', () => {
  const lowClamped = normalizeSystemConfig({
    defaultLandingView: 'timetable',
    pdpaRevealSeconds: 2,
    sessionTimeoutMinutes: 5,
    minPasswordLength: 4,
    licenseWarningDays: 10,
    retirementForecastYears: 0,
    exportFullContactForAdmin: true,
    allowSelfRetroLeave: true,
    maintenanceReadOnlyMode: true,
  });

  assert.equal(lowClamped.defaultLandingView, 'timetable');
  assert.equal(lowClamped.pdpaRevealSeconds, 15);
  assert.equal(lowClamped.sessionTimeoutMinutes, 15);
  assert.equal(lowClamped.minPasswordLength, 8);
  assert.equal(lowClamped.licenseWarningDays, 30);
  assert.equal(lowClamped.retirementForecastYears, 1);
  assert.equal(lowClamped.exportFullContactForAdmin, true);
  assert.equal(lowClamped.allowSelfRetroLeave, true);
  assert.equal(lowClamped.maintenanceReadOnlyMode, true);

  const highClamped = normalizeSystemConfig({
    defaultLandingView: 'staff_dir',
    pdpaRevealSeconds: 999,
    sessionTimeoutMinutes: 500,
    minPasswordLength: 64,
    licenseWarningDays: 365,
    retirementForecastYears: 25,
  });

  assert.equal(highClamped.defaultLandingView, 'staff_dir');
  assert.equal(highClamped.pdpaRevealSeconds, 120);
  assert.equal(highClamped.sessionTimeoutMinutes, 120);
  assert.equal(highClamped.minPasswordLength, 16);
  assert.equal(highClamped.licenseWarningDays, 180);
  assert.equal(highClamped.retirementForecastYears, 10);
});

test('Phase 15.4 (3): evaluateLicenseHealth respects custom licenseWarningDays threshold', () => {
  // Expiry is 120 days after reference date
  const defaultEval = evaluateLicenseHealth('2026-05-01', '2026-01-01', 90);
  assert.equal(defaultEval.health, 'VALID');
  assert.equal(defaultEval.isExpiringSoon, false);

  const custom150Eval = evaluateLicenseHealth('2026-05-01', '2026-01-01', 150);
  assert.equal(custom150Eval.health, 'EXPIRING_SOON');
  assert.equal(custom150Eval.isExpiringSoon, true);
});

test('Phase 15.4 (4): validateChangePasswordInput enforces dynamic minLength policy', () => {
  const shortFor12 = validateChangePasswordInput({
    currentPassword: 'OldPassword1!',
    newPassword: 'NewPass123', // 10 chars: valid for 8, invalid for 12
    confirmPassword: 'NewPass123',
    minLength: 12,
  });
  assert.equal(shortFor12.valid, false);
  assert.ok(shortFor12.error?.includes('12'));

  const validFor12 = validateChangePasswordInput({
    currentPassword: 'OldPassword1!',
    newPassword: 'NewPassword12!',
    confirmPassword: 'NewPassword12!',
    minLength: 12,
  });
  assert.equal(validFor12.valid, true);
});
