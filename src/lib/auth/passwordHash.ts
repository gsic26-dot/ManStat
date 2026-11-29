/**
 * ============================================================================
 * ManStat: Salted Scrypt Password Hashing & Verification Engine (Phase 13.1)
 * ============================================================================
 * - Uses Node.js built-in crypto.scryptSync with 16-byte random salt (no 3P deps)
 * - Format: scrypt$<saltHex>$<hashHex> (64-byte derived key)
 * - Constant-time comparison via crypto.timingSafeEqual
 * - Zero hardcoded passwords or plaintext fallbacks
 * ============================================================================
 */

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SCRYPT_PREFIX = 'scrypt';
const SALT_BYTES = 16;
const KEY_LENGTH = 64;

/**
 * Constant-time string comparison using Buffer + crypto.timingSafeEqual.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) {
    // Compare against self to avoid leaking length-check timing shortcut
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/**
 * Hashes a plaintext password using scrypt with a fresh 16-byte random salt.
 */
export function hashPassword(plainPassword: string): string {
  if (!plainPassword || typeof plainPassword !== 'string') {
    throw new Error('Password must be a non-empty string');
  }
  const saltHex = randomBytes(SALT_BYTES).toString('hex');
  const derivedHex = scryptSync(plainPassword, saltHex, KEY_LENGTH).toString('hex');
  return `${SCRYPT_PREFIX}$${saltHex}$${derivedHex}`;
}

/**
 * Verifies a plaintext password against a stored `scrypt$<saltHex>$<hashHex>` string.
 * Rejects malformed, empty, or plaintext values unconditionally.
 */
export function verifyPassword(plainPassword: string, storedHash?: string | null): boolean {
  if (!plainPassword || !storedHash || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== SCRYPT_PREFIX) {
    return false;
  }
  const [, saltHex, expectedHashHex] = parts;
  if (!saltHex || !expectedHashHex || expectedHashHex.length !== KEY_LENGTH * 2) {
    return false;
  }

  try {
    const derived = scryptSync(plainPassword, saltHex, KEY_LENGTH);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) {
      return false;
    }
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Verifies bootstrap Superuser login against environment-configured secret only:
 * - Prefers `ADMIN_BOOTSTRAP_PASSWORD_HASH` (scrypt$...)
 * - Falls back to `ADMIN_BOOTSTRAP_PASSWORD` (constant-time compare)
 * - NEVER falls back to any hardcoded literal string.
 */
export function verifyBootstrapPassword(plainPassword: string): {
  configured: boolean;
  valid: boolean;
} {
  const envHash = process.env.ADMIN_BOOTSTRAP_PASSWORD_HASH?.trim();
  if (envHash) {
    return {
      configured: true,
      valid: verifyPassword(plainPassword, envHash),
    };
  }

  const envPlain = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();
  if (envPlain) {
    return {
      configured: true,
      valid: plainPassword.length > 0 && timingSafeEqualStrings(plainPassword, envPlain),
    };
  }

  return { configured: false, valid: false };
}
