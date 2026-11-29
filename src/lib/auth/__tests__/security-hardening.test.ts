/**
 * ============================================================================
 * ManStat: Phase 13.1 Security & RBAC Hardening Unit Tests
 * ============================================================================
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionToken, verifySessionToken } from '../sessionCookie';
import { hashPassword, verifyPassword, verifyBootstrapPassword } from '../passwordHash';
import {
  isValidLeaveDocNo,
  pickNonAdminEditableLeaveFields,
  resolveEvaluationFieldsForRole,
  stripPasswordHash,
} from '../securityHelpers';

describe('Phase 13.1 Security & RBAC Hardening', () => {
  describe('1. Session Token Verification (P0-01 & P1-01)', () => {
    it('strictly rejects legacy mst_* tokens that previously allowed auth bypass', () => {
      assert.equal(verifySessionToken('mst_anything').valid, false);
      assert.equal(verifySessionToken(`mst_fake_${Date.now()}`).valid, false);
      assert.equal(verifySessionToken('mst_').valid, false);
    });

    it('rejects valid HMAC token with empty uid', () => {
      const emptyUidToken = createSessionToken('', 'superuser', true);
      const res = verifySessionToken(emptyUidToken);
      assert.equal(res.valid, false);
    });

    it('accepts properly HMAC-signed tokens with valid uid and rejects tampered signatures', () => {
      const validToken = createSessionToken('TCH-001', 'hr_admin', true);
      const ok = verifySessionToken(validToken);
      assert.equal(ok.valid, true);
      assert.equal(ok.payload?.uid, 'TCH-001');
      assert.equal(ok.payload?.role, 'hr_admin');

      const tampered = `${validToken.slice(0, -4)}AAAA`;
      assert.equal(verifySessionToken(tampered).valid, false);
    });
  });

  describe('2. Salted Scrypt Password Hashing (P0-02)', () => {
    it('generates unique random salts for the same password and verifies accurately', () => {
      const hash1 = hashPassword('MySecurePass!2569');
      const hash2 = hashPassword('MySecurePass!2569');

      assert.notEqual(hash1, hash2);
      assert.equal(hash1.startsWith('scrypt$'), true);
      assert.equal(verifyPassword('MySecurePass!2569', hash1), true);
      assert.equal(verifyPassword('MySecurePass!2569', hash2), true);
      assert.equal(verifyPassword('WrongPassword', hash1), false);
    });

    it('strictly rejects malformed, empty, or plaintext stored values', () => {
      assert.equal(verifyPassword('123456', '123456'), false);
      assert.equal(verifyPassword('123456', ''), false);
      assert.equal(verifyPassword('123456', null), false);
      assert.equal(verifyPassword('123456', 'scrypt$bad$short'), false);
    });

    it('verifies bootstrap password strictly against environment variables (never hardcoded)', () => {
      const prevPlain = process.env.ADMIN_BOOTSTRAP_PASSWORD;
      const prevHash = process.env.ADMIN_BOOTSTRAP_PASSWORD_HASH;
      try {
        delete process.env.ADMIN_BOOTSTRAP_PASSWORD;
        delete process.env.ADMIN_BOOTSTRAP_PASSWORD_HASH;
        const unconfigured = verifyBootstrapPassword('123456');
        assert.equal(unconfigured.configured, false);
        assert.equal(unconfigured.valid, false);

        process.env.ADMIN_BOOTSTRAP_PASSWORD = 'EnvOnlySecret#2569';
        assert.equal(verifyBootstrapPassword('123456').valid, false);
        assert.equal(verifyBootstrapPassword('EnvOnlySecret#2569').valid, true);
      } finally {
        if (prevPlain === undefined) delete process.env.ADMIN_BOOTSTRAP_PASSWORD;
        else process.env.ADMIN_BOOTSTRAP_PASSWORD = prevPlain;
        if (prevHash === undefined) delete process.env.ADMIN_BOOTSTRAP_PASSWORD_HASH;
        else process.env.ADMIN_BOOTSTRAP_PASSWORD_HASH = prevHash;
      }
    });
  });

  describe('3. PostgREST .or() Filter Injection Defense (P1-05)', () => {
    it('accepts valid Thai and ASCII leave document numbers', () => {
      assert.equal(isValidLeaveDocNo('LEV-2569-001'), true);
      assert.equal(isValidLeaveDocNo('ศธ 04052.12/050'), true);
      assert.equal(isValidLeaveDocNo('DOC_2569_AB12'), true);
    });

    it('rejects PostgREST filter injection payloads and malformed strings', () => {
      assert.equal(isValidLeaveDocNo('x,id.neq.0'), false);
      assert.equal(isValidLeaveDocNo('foo),id.eq.1'), false);
      assert.equal(isValidLeaveDocNo('a..b'), false);
      assert.equal(isValidLeaveDocNo(''), false);
      assert.equal(isValidLeaveDocNo("'; DROP TABLE leave_requests;--"), false);
    });
  });

  describe('4. Mass-Assignment & Password Hash Sanitizers (P1-03, P2-02)', () => {
    it('strips protected fields from non-admin leave edits', () => {
      const picked = pickNonAdminEditableLeaveFields({
        teacherId: 'HACKED-ID',
        status: 'approved',
        directorRemark: 'Approved by hacker',
        supervisorRemark: 'Fake remark',
        docNo: 'FAKE-999',
        reason: 'ป่วยเป็นไข้หวัด',
        startDate: '2026-04-02',
        endDate: '2026-04-03',
      });

      assert.equal(picked.reason, 'ป่วยเป็นไข้หวัด');
      assert.equal(picked.startDate, '2026-04-02');
      assert.equal('teacherId' in picked, false);
      assert.equal('status' in picked, false);
      assert.equal('directorRemark' in picked, false);
      assert.equal('supervisorRemark' in picked, false);
      assert.equal('docNo' in picked, false);
    });

    it('prevents non-managers from writing supervisorScores or supervisorComment', () => {
      const result = resolveEvaluationFieldsForRole({
        isManager: false,
        action: 'save_self',
        existing: {
          supervisor_scores: { q1: 3 },
          supervisor_comment: 'ความเห็นเดิมจาก ผอ.',
          self_scores: { q1: 3 },
          part1_snapshot: {},
        },
        bodySelfScores: { q1: 4 },
        bodySupervisorScores: { q1: 4 },
        bodySupervisorComment: 'ปลอมความเห็น ผอ.',
      });

      assert.deepEqual(result.effectiveSelfScores, { q1: 4 });
      assert.deepEqual(result.effectiveSupervisorScores, { q1: 3 });
      assert.equal(result.effectiveSupervisorComment, 'ความเห็นเดิมจาก ผอ.');
    });

    it('strips passwordHash and password_hash unconditionally', () => {
      const cleaned = stripPasswordHash({
        id: 'TCH-001',
        name: 'นางสาวทดสอบ',
        passwordHash: 'scrypt$abc$def',
        password_hash: 'scrypt$abc$def',
      });
      assert.equal('passwordHash' in cleaned, false);
      assert.equal('password_hash' in cleaned, false);
      assert.equal(cleaned.id, 'TCH-001');
    });
  });
});
