/**
 * ============================================================================
 * ManStat: Standardized Asia/Bangkok (UTC+7) Date Utility (Phase 13.2 P1-08)
 * ============================================================================
 * Eliminates UTC off-by-one bugs caused by `new Date().toISOString().split('T')[0]`
 * and `setHours(0,0,0,0) + toISOString()` between 00:00–06:59 Bangkok time.
 * ============================================================================
 */

export interface DateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export interface BangkokDateParts extends DateParts {
  beYear: number;
}

const BANGKOK_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Bangkok',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Formats a Date object as `YYYY-MM-DD` in `Asia/Bangkok` (UTC+7).
 */
export function formatDateBangkok(date: Date = new Date()): string {
  if (isNaN(date.getTime())) {
    return formatDateBangkok(new Date());
  }
  return BANGKOK_DATE_FORMATTER.format(date);
}

/**
 * Extracts integer `{ year, month, day, beYear }` in `Asia/Bangkok` (UTC+7).
 */
export function getBangkokDateParts(date: Date = new Date()): BangkokDateParts {
  const iso = formatDateBangkok(date);
  const parsed = parseIsoDateParts(iso);
  if (!parsed) {
    const y = date.getUTCFullYear();
    return { year: y, month: date.getUTCMonth() + 1, day: date.getUTCDate(), beYear: y + 543 };
  }
  return {
    ...parsed,
    beYear: parsed.year + 543,
  };
}

/**
 * Pure timezone-free parser for `YYYY-MM-DD` (or ISO strings starting with `YYYY-MM-DD`).
 */
export function parseIsoDateParts(iso: string | undefined | null): DateParts | null {
  if (!iso || typeof iso !== 'string') return null;
  const datePart = iso.trim().split('T')[0];
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/**
 * Formats integer `{ year, month, day }` as `YYYY-MM-DD`.
 */
export function toIsoDateFromParts(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Resolves either a `YYYY-MM-DD` string (timezone-free) or a `Date` object (in `Asia/Bangkok`)
 * into exact `{ year, month, day }` integers without local-UTC midnight shifts.
 */
export function resolveDateParts(input: Date | string): DateParts | null {
  if (typeof input === 'string') {
    const pure = parseIsoDateParts(input);
    if (pure) return pure;
    const d = new Date(input);
    if (isNaN(d.getTime())) return null;
    return getBangkokDateParts(d);
  }
  if (input instanceof Date && !isNaN(input.getTime())) {
    return getBangkokDateParts(input);
  }
  return null;
}

/**
 * Converts `{ year, month, day }` to UTC midnight milliseconds for exact integer day-diff math.
 */
export function datePartsToUtcMs(parts: DateParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day);
}
