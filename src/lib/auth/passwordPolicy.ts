/**
 * ============================================================================
 * ManStat: Password Policy & Temporary Password Generator (Phase 14.1)
 * ============================================================================
 * - Pure, universal (Browser + Node.js) helpers
 * - Zero external dependencies, 100% unit-testable
 * ============================================================================
 */

export const MIN_PASSWORD_LENGTH = 8;

const UPPERCASE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // Excludes I, O
const LOWERCASE_CHARS = 'abcdefghijkmnpqrstuvwxyz'; // Excludes l, o
const DIGIT_CHARS = '23456789'; // Excludes 0, 1
const SYMBOL_CHARS = '!@#$%';
const ALL_SAFE_CHARS = `${UPPERCASE_CHARS}${LOWERCASE_CHARS}${DIGIT_CHARS}${SYMBOL_CHARS}`;

function secureRandomIndex(max: number): number {
  if (max <= 1) return 0;
  const buf = new Uint32Array(1);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(buf);
    return buf[0] % max;
  }
  return Math.floor(Math.random() * max);
}

/**
 * Generates a cryptographically random temporary password avoiding ambiguous characters
 * (`0`, `O`, `1`, `l`, `I`), guaranteed to contain at least 1 uppercase, 1 lowercase, and 1 digit.
 */
export function generateSecureTempPassword(length: number = 10): string {
  const safeLen = Math.max(MIN_PASSWORD_LENGTH, Math.min(32, Math.floor(length) || 10));
  const chars: string[] = [
    UPPERCASE_CHARS[secureRandomIndex(UPPERCASE_CHARS.length)],
    LOWERCASE_CHARS[secureRandomIndex(LOWERCASE_CHARS.length)],
    DIGIT_CHARS[secureRandomIndex(DIGIT_CHARS.length)],
    SYMBOL_CHARS[secureRandomIndex(SYMBOL_CHARS.length)],
  ];

  while (chars.length < safeLen) {
    chars.push(ALL_SAFE_CHARS[secureRandomIndex(ALL_SAFE_CHARS.length)]);
  }

  // Fisher-Yates shuffle using CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export interface ChangePasswordValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates self-service change-password payload.
 */
export function validateChangePasswordInput(params: {
  currentPassword?: string | null;
  newPassword?: string | null;
  confirmPassword?: string | null;
  minLength?: number;
}): ChangePasswordValidationResult {
  const requiredMin =
    typeof params.minLength === 'number' && Number.isFinite(params.minLength)
      ? Math.max(MIN_PASSWORD_LENGTH, Math.min(16, Math.round(params.minLength)))
      : MIN_PASSWORD_LENGTH;
  const current = typeof params.currentPassword === 'string' ? params.currentPassword.trim() : '';
  const next = typeof params.newPassword === 'string' ? params.newPassword.trim() : '';

  if (!current) {
    return { valid: false, error: 'กรุณากรอกรหัสผ่านปัจจุบัน' };
  }

  if (!next || next.length < requiredMin) {
    return {
      valid: false,
      error: `รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย ${requiredMin} ตัวอักษร`,
    };
  }

  if (next === current) {
    return {
      valid: false,
      error: 'รหัสผ่านใหม่ต้องแตกต่างจากรหัสผ่านปัจจุบัน',
    };
  }

  if (params.confirmPassword !== undefined && params.confirmPassword !== null) {
    const confirm = String(params.confirmPassword).trim();
    if (next !== confirm) {
      return { valid: false, error: 'รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน' };
    }
  }

  return { valid: true };
}
