import { NextResponse } from 'next/server';
import { dbGetTeachers, dbUpsertTeacher, dbDeleteTeacher, recordAuditLog } from '@/lib/db/serverDb';
import { getSessionUser, verifyAdminSession } from '@/lib/auth/serverAuth';
import { mapAccessLevelToRole, sanitizeStaffForViewer } from '@/lib/auth/roles';
import { hashPassword } from '@/lib/auth/passwordHash';
import { stripPasswordHash } from '@/lib/auth/securityHelpers';
import type { TeacherRecord } from '@/lib/data/schoolData';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: 'กรุณาเข้าสู่ระบบก่อนเข้าถึงข้อมูลบุคลากร' },
        { status: 401 }
      );
    }

    const teachers = await dbGetTeachers();

    // Server-Side PDPA Sanitization: Strip passwordHash, raw 13-digit idCard & mask phone for unauthorized viewers
    const sanitizedTeachers = teachers.map((t) => sanitizeStaffForViewer(t, sessionUser));

    return NextResponse.json(
      { success: true, data: sanitizedTeachers },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (err: any) {
    console.error('[API /api/admin/staff GET Error]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'เกิดข้อผิดพลาดในการดึงข้อมูลบุคลากร' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    // 1. Verify administrative privileges
    const adminSession = await verifyAdminSession();
    if (!adminSession.authorized) {
      return NextResponse.json(
        { success: false, error: adminSession.error || 'ไม่มีสิทธิ์เข้าถึง (สำหรับผู้ดูแลระบบเท่านั้น)' },
        { status: adminSession.status }
      );
    }

    const body = await request.json();
    const updatedStaff: TeacherRecord = body;

    if (!updatedStaff || (!updatedStaff.id && !updatedStaff.employeeCode)) {
      return NextResponse.json(
        { success: false, error: 'ข้อมูลบุคลากรไม่ถูกต้อง (ต้องมี id หรือ employeeCode)' },
        { status: 400 }
      );
    }

    const currentTeachers = await dbGetTeachers();
    // Match row by id primarily, match employeeCode only when non-empty
    const existingIndex = currentTeachers.findIndex((t) => {
      if (updatedStaff.id && t.id === updatedStaff.id) return true;
      if (
        updatedStaff.employeeCode &&
        updatedStaff.employeeCode.trim() !== '' &&
        t.employeeCode &&
        t.employeeCode.trim() !== '' &&
        t.employeeCode === updatedStaff.employeeCode
      ) {
        return true;
      }
      return false;
    });

    const isNew = existingIndex === -1;
    let oldStaff: TeacherRecord | null = null;
    if (!isNew) {
      oldStaff = currentTeachers[existingIndex];
    }

    // SECURITY (Phase 13.1 P2-03): Prevent vertical privilege escalation to/from Superuser
    const requestedAccessLevel = updatedStaff.accessLevel || oldStaff?.accessLevel || 'User';
    const requestedRole = mapAccessLevelToRole(requestedAccessLevel);
    const existingRole = oldStaff ? mapAccessLevelToRole(oldStaff.accessLevel) : null;
    const isCallerSuperuser = adminSession.user?.role === 'superuser';

    if (!isCallerSuperuser && (requestedRole === 'superuser' || existingRole === 'superuser')) {
      return NextResponse.json(
        {
          success: false,
          error: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบสูงสุด (Superuser) ในการกำหนดหรือเปลี่ยนแปลงสิทธิ์ Superuser',
        },
        { status: 403 }
      );
    }

    // SECURITY (Phase 13.1 P0-02): Safe admin password reset via optional `newPassword` (min 8 chars, salted scrypt)
    const rawNewPassword = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';
    let resolvedPasswordHash = oldStaff?.passwordHash ?? undefined;
    if (rawNewPassword.length > 0) {
      if (rawNewPassword.length < 8) {
        return NextResponse.json(
          { success: false, error: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร' },
          { status: 400 }
        );
      }
      resolvedPasswordHash = hashPassword(rawNewPassword);
    }

    // Strip client-supplied password fields before spreading
    const { newPassword: _dropNewPwd, passwordHash: _dropPwdHash, password_hash: _dropSnakeHash, ...safeUpdatedStaff } =
      body as any;
    void _dropNewPwd;
    void _dropPwdHash;
    void _dropSnakeHash;

    // Map and synchronize role with accessLevel
    const mappedRole = requestedRole;
    const cleanOpt = (val?: string | null) =>
      val !== undefined ? (val && val.trim() !== '' ? val.trim() : null) : undefined;

    const resolvedMemberType =
      updatedStaff.khurusaphaMemberType !== undefined
        ? cleanOpt(updatedStaff.khurusaphaMemberType)
        : oldStaff?.khurusaphaMemberType || null;
    const resolvedMemberNo =
      resolvedMemberType === 'ไม่เป็นสมาชิก'
        ? null
        : updatedStaff.khurusaphaMemberNo !== undefined
        ? cleanOpt(updatedStaff.khurusaphaMemberNo)
        : oldStaff?.khurusaphaMemberNo || oldStaff?.memberId || null;

    const staffToSave: TeacherRecord = {
      ...(oldStaff || {}),
      ...safeUpdatedStaff,
      id: updatedStaff.id || updatedStaff.employeeCode || `TCH-${Date.now()}`,
      accessLevel: requestedAccessLevel,
      role: mappedRole,
      ...(resolvedPasswordHash !== undefined ? { passwordHash: resolvedPasswordHash } : {}),
      major:
        updatedStaff.major !== undefined
          ? updatedStaff.major?.trim() || null
          : oldStaff?.major || null,
      currentPositionDate:
        updatedStaff.currentPositionDate !== undefined
          ? updatedStaff.currentPositionDate?.trim() || null
          : oldStaff?.currentPositionDate || null,
      birthDate:
        updatedStaff.birthDate !== undefined
          ? updatedStaff.birthDate?.trim() || null
          : oldStaff?.birthDate || null,
      khurusaphaMemberType: resolvedMemberType,
      khurusaphaMemberNo: resolvedMemberNo,
      memberId: resolvedMemberNo || '',
      // Statutory leave balances are derived from approved leave requests; never manually overridden here
      sickUsed: oldStaff?.sickUsed ?? updatedStaff.sickUsed ?? 0,
      personalUsed: oldStaff?.personalUsed ?? updatedStaff.personalUsed ?? 0,
      vacationUsed: oldStaff?.vacationUsed ?? updatedStaff.vacationUsed ?? 0,
      standings: updatedStaff.standings || oldStaff?.standings || [],
      licenses: updatedStaff.licenses || oldStaff?.licenses || [],
      educations: updatedStaff.educations || oldStaff?.educations || [],
    };

    // Save directly to Relational Supabase / Server DB (throws if error)
    const saved = stripPasswordHash(await dbUpsertTeacher(staffToSave));

    // Record Immutable PDPA Audit Log with actual authenticated admin identity
    const actorName = `${adminSession.user?.name || 'ผู้ดูแลระบบ'} (${adminSession.user?.position || 'Admin'})`;
    const actorRole = adminSession.user?.role || 'hr_admin';
    const targetDisplayName = staffToSave.name || oldStaff?.name || staffToSave.id;

    // Phase 14.1: Dedicated RESET_STAFF_PASSWORD audit entry (NEVER log plaintext or hashed password)
    if (rawNewPassword.length > 0) {
      recordAuditLog(
        'RESET_STAFF_PASSWORD',
        actorName,
        actorRole,
        targetDisplayName,
        `ตั้งค่า/รีเซ็ตรหัสผ่านบัญชีผู้ใช้งานสำหรับ ${targetDisplayName} (${staffToSave.employeeCode || staffToSave.id})`
      );
    }

    const isPasswordOnlyReset =
      !isNew &&
      rawNewPassword.length > 0 &&
      Object.keys(safeUpdatedStaff).every((k) => k === 'id' || k === 'employeeCode');

    if (!isPasswordOnlyReset) {
      const changes: string[] = [];
      if (isNew) {
        changes.push(`เพิ่มบุคลากรใหม่: ${targetDisplayName} (${staffToSave.position})`);
      } else if (oldStaff) {
        if (oldStaff.accessLevel !== staffToSave.accessLevel) {
          changes.push(`เปลี่ยนสิทธิ์: ${oldStaff.accessLevel || 'User'} -> ${staffToSave.accessLevel}`);
        }
        if (oldStaff.academicStanding !== staffToSave.academicStanding) {
          changes.push(`เปลี่ยนวิทยฐานะ: ${oldStaff.academicStanding} -> ${staffToSave.academicStanding}`);
        }
        if (oldStaff.employment_type !== staffToSave.employment_type) {
          changes.push(`เปลี่ยนประเภทบุคลากร: ${oldStaff.employment_type || 'civil_servant'} -> ${staffToSave.employment_type}`);
        }
        if (oldStaff.position !== staffToSave.position) {
          changes.push(`เปลี่ยนตำแหน่ง: ${oldStaff.position} -> ${staffToSave.position}`);
        }
        if (oldStaff.department !== staffToSave.department) {
          changes.push(`เปลี่ยนกลุ่มสาระฯ: ${oldStaff.department} -> ${staffToSave.department}`);
        }
        if ((oldStaff.major || '') !== (staffToSave.major || '')) {
          changes.push(`เปลี่ยนวิชาเอก: ${oldStaff.major || '-'} -> ${staffToSave.major || '-'}`);
        }
        if ((oldStaff.currentPositionDate || '') !== (staffToSave.currentPositionDate || '')) {
          changes.push(
            `เปลี่ยนวันที่ดำรงตำแหน่งปัจจุบัน: ${oldStaff.currentPositionDate || '-'} -> ${staffToSave.currentPositionDate || '-'}`
          );
        }
        if (changes.length === 0) {
          changes.push(`แก้ไขข้อมูลทั่วไปของ ${targetDisplayName}`);
        }
      }

      recordAuditLog(
        isNew ? 'CREATE_STAFF' : 'UPDATE_STAFF',
        actorName,
        actorRole,
        targetDisplayName,
        changes.join(', ')
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'บันทึกข้อมูลบุคลากรลงฐานข้อมูลเรียบร้อยแล้ว',
        data: saved,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (err: any) {
    console.error('[API /api/admin/staff POST Error]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูลบุคลากร' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  return POST(request);
}

export async function DELETE(request: Request) {
  try {
    // 1. Verify administrative privileges
    const adminSession = await verifyAdminSession();
    if (!adminSession.authorized) {
      return NextResponse.json(
        { success: false, error: adminSession.error || 'ไม่มีสิทธิ์เข้าถึง (สำหรับผู้ดูแลระบบเท่านั้น)' },
        { status: adminSession.status }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Missing staff id' }, { status: 400 });
    }

    const currentTeachers = await dbGetTeachers();
    const target = currentTeachers.find((t) => t.id === id);

    if (!target) {
      return NextResponse.json({ success: false, error: 'ไม่พบบุคลากรที่ต้องการลบ' }, { status: 404 });
    }

    // Delete directly from Relational Supabase / Server DB (throws if error)
    await dbDeleteTeacher(id);

    const actorName = `${adminSession.user?.name || 'ผู้ดูแลระบบ'} (${adminSession.user?.position || 'Admin'})`;
    const actorRole = adminSession.user?.role || 'hr_admin';

    recordAuditLog(
      'DELETE_STAFF',
      actorName,
      actorRole,
      target.name,
      `ลบข้อมูลบุคลากร ${target.name} (${target.position}) ออกจากระบบ`
    );

    return NextResponse.json(
      {
        success: true,
        message: `ลบข้อมูลบุคลากร ${target.name} เรียบร้อยแล้ว`,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (err: any) {
    console.error('[API /api/admin/staff DELETE Error]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'เกิดข้อผิดพลาดในการลบข้อมูลบุคลากร' },
      { status: 500 }
    );
  }
}
