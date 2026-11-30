/**
 * ============================================================================
 * ManStat: Typed School-Wide System Configuration & Sanitizer (Phase 15.4)
 * ============================================================================
 * Stored in `public.system_settings.config_json` (JSONB).
 * Pure, zero-dependency module usable on both server (API/DB) and client (UI).
 * ============================================================================
 */

export type DefaultLandingView = 'dashboard' | 'leave' | 'staff_dir' | 'timetable';

export interface SystemConfig {
  defaultLandingView: DefaultLandingView;
  pdpaRevealSeconds: number;
  sessionTimeoutMinutes: number;
  minPasswordLength: number;
  exportFullContactForAdmin: boolean;
  licenseWarningDays: number;
  retirementForecastYears: number;
  allowSelfRetroLeave: boolean;
  maintenanceReadOnlyMode: boolean;
}

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  defaultLandingView: 'dashboard',
  pdpaRevealSeconds: 45,
  sessionTimeoutMinutes: 45,
  minPasswordLength: 8,
  exportFullContactForAdmin: false,
  licenseWarningDays: 90,
  retirementForecastYears: 5,
  allowSelfRetroLeave: false,
  maintenanceReadOnlyMode: false,
};

const VALID_LANDING_VIEWS: readonly DefaultLandingView[] = [
  'dashboard',
  'leave',
  'staff_dir',
  'timetable',
];

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value === 'boolean' || value === null || value === undefined || value === '') {
    return fallback;
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  const rounded = Math.round(num);
  return Math.max(min, Math.min(max, rounded));
}

function toBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1) return true;
  if (value === 'false' || value === 0) return false;
  return fallback;
}

/**
 * Strictly normalizes and clamps arbitrary/untrusted input into a valid SystemConfig.
 */
export function normalizeSystemConfig(raw: unknown): SystemConfig {
  const src =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const landingRaw = typeof src.defaultLandingView === 'string' ? src.defaultLandingView.trim() : '';
  const defaultLandingView: DefaultLandingView = VALID_LANDING_VIEWS.includes(
    landingRaw as DefaultLandingView
  )
    ? (landingRaw as DefaultLandingView)
    : DEFAULT_SYSTEM_CONFIG.defaultLandingView;

  return {
    defaultLandingView,
    pdpaRevealSeconds: clampInt(
      src.pdpaRevealSeconds,
      15,
      120,
      DEFAULT_SYSTEM_CONFIG.pdpaRevealSeconds
    ),
    sessionTimeoutMinutes: clampInt(
      src.sessionTimeoutMinutes,
      15,
      120,
      DEFAULT_SYSTEM_CONFIG.sessionTimeoutMinutes
    ),
    minPasswordLength: clampInt(
      src.minPasswordLength,
      8,
      16,
      DEFAULT_SYSTEM_CONFIG.minPasswordLength
    ),
    exportFullContactForAdmin: toBool(
      src.exportFullContactForAdmin,
      DEFAULT_SYSTEM_CONFIG.exportFullContactForAdmin
    ),
    licenseWarningDays: clampInt(
      src.licenseWarningDays,
      30,
      180,
      DEFAULT_SYSTEM_CONFIG.licenseWarningDays
    ),
    retirementForecastYears: clampInt(
      src.retirementForecastYears,
      1,
      10,
      DEFAULT_SYSTEM_CONFIG.retirementForecastYears
    ),
    allowSelfRetroLeave: toBool(
      src.allowSelfRetroLeave,
      DEFAULT_SYSTEM_CONFIG.allowSelfRetroLeave
    ),
    maintenanceReadOnlyMode: toBool(
      src.maintenanceReadOnlyMode,
      DEFAULT_SYSTEM_CONFIG.maintenanceReadOnlyMode
    ),
  };
}
