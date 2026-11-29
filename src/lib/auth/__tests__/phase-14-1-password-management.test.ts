import test from 'node:test';
import assert from 'node:assert/strict';

import {
  generateSecureTempPassword,
  validateChangePasswordInput,
} from '../passwordPolicy';
import { sanitizeStaffForViewer } from '../roles';
import { stripPasswordHash } from '../securityHelpers';

test('Phase 14.1: validateChangePasswordInput enforces current password, min 8 chars, distinctness, and confirmation', () => {
  assert.equal(
    validateChangePasswordInput({ currentPassword: '', newPassword: 'NewPassword99' }).valid,
    false
  );
  assert.equal(
    validateChangePasswordInput({ currentPassword: 'OldPassword1', newPassword: 'short' }).valid,
    false
  );
  assert.equal(
    validateChangePasswordInput({
      currentPassword: 'SamePassword1',
      newPassword: 'SamePassword1',
    }).valid,
    false
  );
  assert.equal(
    validateChangePasswordInput({
      currentPassword: 'OldPassword1',
      newPassword: 'NewPassword2',
      confirmPassword: 'DifferentPassword3',
    }).valid,
    false
  );
  assert.equal(
    validateChangePasswordInput({
      currentPassword: 'OldPassword1',
      newPassword: 'NewPassword2',
      confirmPassword: 'NewPassword2',
    }).valid,
    true
  );
});

test('Phase 14.1: generateSecureTempPassword creates unambiguous 10-char password with uppercase, lowercase, and digit', () => {
  for (let i = 0; i < 30; i++) {
    const pwd = generateSecureTempPassword(10);
    assert.equal(pwd.length, 10);
    assert.match(pwd, /[A-Z]/, 'Must include uppercase letter');
    assert.match(pwd, /[a-z]/, 'Must include lowercase letter');
    assert.match(pwd, /[0-9]/, 'Must include digit');
    assert.equal(/[0O1lI]/.test(pwd), false, `Must exclude ambiguous chars: ${pwd}`);
  }
});

test('Phase 14.1: sanitizeStaffForViewer and stripPasswordHash expose hasPassword boolean while stripping passwordHash', () => {
  const staffWithPwd = {
    id: 'TCH-001',
    name: 'นางสาวทดสอบ ระบบ',
    email: 'test@bantakhob.ac.th',
    phone: '0812345678',
    idCard: '1234567890123',
    passwordHash: 'scrypt$abcdef$1234567890',
  };
  const staffWithoutPwd = {
    id: 'TCH-002',
    name: 'นายไม่มี รหัสผ่าน',
    email: 'nopwd@bantakhob.ac.th',
    phone: '0898765432',
    idCard: '9876543210987',
    passwordHash: null,
  };

  const stripped1 = stripPasswordHash(staffWithPwd);
  assert.equal(stripped1.hasPassword, true);
  assert.equal('passwordHash' in stripped1, false);

  const stripped2 = stripPasswordHash(staffWithoutPwd);
  assert.equal(stripped2.hasPassword, false);
  assert.equal('passwordHash' in stripped2, false);

  const sanitizedAdmin1 = sanitizeStaffForViewer(staffWithPwd, { role: 'superuser' });
  assert.equal(sanitizedAdmin1.hasPassword, true);
  assert.equal('passwordHash' in sanitizedAdmin1, false);

  const sanitizedTeacher2 = sanitizeStaffForViewer(staffWithoutPwd, { id: 'OTHER', role: 'teacher' });
  assert.equal(sanitizedTeacher2.hasPassword, false);
  assert.equal('passwordHash' in sanitizedTeacher2, false);
});
