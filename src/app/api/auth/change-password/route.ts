import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth/serverAuth';
import { hashPassword, verifyPassword } from '@/lib/auth/passwordHash';
import { validateChangePasswordInput } from '@/lib/auth/passwordPolicy';
import { dbGetSettings, dbGetTeachers, dbUpsertTeacher, recordAuditLog } from '@/lib/db/serverDb';
import { normalizeSystemConfig } from '@/lib/settings/systemConfig';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * POST /api/auth/change-password
 * Phase 14.1: Self-service password change for authenticated staff accounts.
 * - Requires active authenticated session (401 otherwise)
 * - Rejects Bootstrap Env-Var Superuser account cleanly (400)
 * - Verifies currentPassword via salted scrypt `verifyPassword`
 * - Enforces newPassword >= 8 chars and distinct from currentPassword
 * - Hashes newPassword with `hashPassword` and persists via `dbUpsertTeacher`
 * - Logs `CHANGE_OWN_PASSWORD` in immutable Audit Log (NEVER logs passwords)
 */
export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { ok: false, success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' },
        { status: 401 }
      );
    }

    if (sessionUser.id === 'BOOTSTRAP_SUPERUSER') {
      return NextResponse.json(
        {
          ok: false,
          success: false,
          error:
            'บัญชีผู้ดูแลระบบเริ่มต้นควบคุมรหัสผ่านผ่านตัวแปรสภาพแวดล้อมบนเซิร์ฟเวอร์ (ADMIN_BOOTSTRAP_PASSWORD)',
        },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword =
      typeof body?.confirmPassword === 'string' ? body.confirmPassword : undefined;

    const sysSettings = await dbGetSettings().catch(() => null);
    const configuredMinLen = normalizeSystemConfig(sysSettings?.config).minPasswordLength;

    const validation = validateChangePasswordInput({
      currentPassword,
      newPassword,
      confirmPassword,
      minLength: configuredMinLen,
    });
    if (!validation.valid) {
      return NextResponse.json(
        { ok: false, success: false, error: validation.error || 'ข้อมูลรหัสผ่านไม่ถูกต้อง' },
        { status: 400 }
      );
    }

    const teachers = await dbGetTeachers();
    const target = teachers.find(
      (t) =>
        t.id === sessionUser.id ||
        (sessionUser.employeeCode && t.employeeCode === sessionUser.employeeCode)
    );

    if (!target) {
      return NextResponse.json(
        { ok: false, success: false, error: 'ไม่พบข้อมูลบัญชีผู้ใช้งานในระบบ' },
        { status: 404 }
      );
    }

    if (!target.passwordHash) {
      return NextResponse.json(
        {
          ok: false,
          success: false,
          error: 'บัญชีนี้ยังไม่ได้กำหนดรหัสผ่านในฐานข้อมูล กรุณาให้ผู้ดูแลระบบตั้งค่ารหัสผ่านเริ่มต้นก่อน',
        },
        { status: 400 }
      );
    }

    const isCurrentValid = verifyPassword(currentPassword.trim(), target.passwordHash);
    if (!isCurrentValid) {
      return NextResponse.json(
        { ok: false, success: false, error: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' },
        { status: 400 }
      );
    }

    const newHash = hashPassword(newPassword.trim());
    await dbUpsertTeacher({
      ...target,
      passwordHash: newHash,
    });

    const actorName = `${sessionUser.name} (${sessionUser.position || 'บุคลากร'})`;
    recordAuditLog(
      'CHANGE_OWN_PASSWORD',
      actorName,
      sessionUser.role,
      sessionUser.name,
      `ผู้ใช้งานเปลี่ยนรหัสผ่านบัญชีของตนเอง (${sessionUser.employeeCode || sessionUser.id})`
    );

    return NextResponse.json(
      { ok: true, success: true, message: 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว' },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: unknown) {
    console.error('[API /api/auth/change-password POST Error]', err);
    return NextResponse.json(
      { ok: false, success: false, error: 'เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน กรุณาลองใหม่อีกครั้ง' },
      { status: 500 }
    );
  }
}
