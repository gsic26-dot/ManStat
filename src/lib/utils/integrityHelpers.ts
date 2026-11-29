/**
 * ============================================================================
 * ManStat: Pure Data Integrity Helpers (Phase 13.2)
 * ============================================================================
 * - Collision-safe Leave Request ID generator (P0-08)
 * - Optimistic Leave Status Transition validator (P0-08)
 * - Safe Timetable Settings payload builder for `toggleLockOnly` (P0-06)
 * ============================================================================
 */

import { randomUUID } from 'node:crypto';
import type { TimetableSemester, TimetableSettings } from '@/lib/data/timetableTypes';
import { DEFAULT_LUNCH_CONFIG, clampPeriodDurationMinutes } from '@/lib/regulations/timetable-utils';

/**
 * Generates a collision-safe Leave Request primary ID using crypto.randomUUID().
 * Prevents concurrent submissions or post-deletion submissions from overwriting existing records.
 */
export function generateSafeLeaveId(beYear: number): string {
  const shortUuid = randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
  return `LEV-${beYear}-${shortUuid}`;
}

/**
 * Optimistic status transition guard for leave approval/rejection/cancellation.
 * Prevents double-approval, stale overwrites, and invalid state transitions (returns 409 Conflict).
 */
export function validateLeaveStatusTransition(
  currentStatus: string,
  nextStatus: string
): { allowed: boolean; reason?: string } {
  if (!nextStatus || currentStatus === nextStatus) {
    // Allow same-status update ONLY when still 'pending' (editing pending leave details)
    if (currentStatus === 'pending' && nextStatus === 'pending') {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: `คำร้องขอลาฉบับนี้ถูกดำเนินการไปแล้ว (สถานะปัจจุบัน: ${currentStatus})`,
    };
  }

  const ALLOWED_TRANSITIONS: Record<string, readonly string[]> = {
    pending: ['supervisor_approved', 'approved', 'rejected', 'cancelled'],
    supervisor_approved: ['approved', 'rejected', 'cancelled'],
    approved: ['cancelled'],
    rejected: [],
    cancelled: [],
  };

  const validTargets = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!validTargets.includes(nextStatus)) {
    return {
      allowed: false,
      reason: `คำร้องขอลาฉบับนี้ถูกดำเนินการไปแล้ว ไม่สามารถเปลี่ยนสถานะจาก "${currentStatus}" เป็น "${nextStatus}" ได้`,
    };
  }

  return { allowed: true };
}

/**
 * Builds the TimetableSettings record to persist.
 * SECURITY (Phase 13.2 P0-06): When `toggleLockOnly === true`, strictly preserves
 * existing `periodsConfig`, `fixedSlotsConfig`, `footerNote`, and `lunchConfig`
 * so a caller can NEVER mutate time settings while bypassing the 423 lock check.
 */
export function buildTimetableSettingsPayload(params: {
  academicYear: string;
  semester: TimetableSemester;
  existingSettings: TimetableSettings;
  body: Record<string, any>;
  isLockToggleOnly: boolean;
}): TimetableSettings {
  const { academicYear, semester, existingSettings, body, isLockToggleOnly } = params;
  const nextIsLocked =
    typeof body?.isLocked === 'boolean' ? body.isLocked : Boolean(existingSettings.isLocked);

  if (isLockToggleOnly) {
    return {
      ...existingSettings,
      id: `${academicYear}-${semester}`,
      academicYear,
      semester,
      isLocked: nextIsLocked,
    };
  }

  const rawPeriods =
    Array.isArray(body?.periodsConfig) && body.periodsConfig.length > 0
      ? body.periodsConfig
      : existingSettings.periodsConfig;

  const clampedPeriods = rawPeriods.map((p: any) => {
    const mins = clampPeriodDurationMinutes(p?.durationMinutes ?? 60);
    return {
      ...p,
      durationMinutes: mins,
      durationHours: Math.round((mins / 60) * 100) / 100,
    };
  });

  const rawLunch =
    body?.lunchConfig && typeof body.lunchConfig === 'object'
      ? body.lunchConfig
      : existingSettings.lunchConfig || DEFAULT_LUNCH_CONFIG;

  const clampedLunch = {
    afterPeriod: Math.max(2, Math.min(4, Number(rawLunch.afterPeriod) || 3)),
    startTime: String(rawLunch.startTime || DEFAULT_LUNCH_CONFIG.startTime),
    endTime: String(rawLunch.endTime || DEFAULT_LUNCH_CONFIG.endTime),
    durationMinutes: clampPeriodDurationMinutes(rawLunch.durationMinutes ?? 60),
  };

  return {
    id: `${academicYear}-${semester}`,
    academicYear,
    semester,
    periodsConfig: clampedPeriods,
    fixedSlotsConfig: Array.isArray(body?.fixedSlotsConfig)
      ? body.fixedSlotsConfig
      : existingSettings.fixedSlotsConfig || [],
    footerNote:
      typeof body?.footerNote === 'string' ? body.footerNote : existingSettings.footerNote || '',
    isLocked: nextIsLocked,
    lunchConfig: clampedLunch,
  };
}
