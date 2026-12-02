import { NextResponse } from 'next/server';
import {
  dbGetAcademicYears,
  dbGetStudentCensusSnapshots,
  dbGetSchoolMajorQuotas,
  dbSaveSchoolMajorQuotas,
  dbUpdateTeacherMajorGroup,
  recordAuditLog,
  type DbMajorQuotaRow,
} from '@/lib/db/serverDb';
import { getSessionUser } from '@/lib/auth/serverAuth';
import { isAdminRole, canManageSalaryPromotions } from '@/lib/auth/roles';
import { calculateManpowerV23 } from '@/lib/regulations/manpower-v23-2563';
import {
  OBEC_MAJOR_GROUPS,
  buildDefaultMajorQuotas,
  getObecMajorGroupMeta,
  isValidObecMajorGroupCode,
  type MajorQuotaConfigItem,
} from '@/lib/regulations/major-manpower-analysis';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate',
};

function clampQuotaInt(value: unknown, fallback = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(50, Math.round(num)));
}

function sanitizeNotes(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 300);
}

/**
 * Resolves the default school teacher quota (V23/2563) for the given academic year
 * from the primary census snapshot (falling back to JUN_10 or latest snapshot).
 */
async function resolveDefaultSchoolTeacherQuota(
  schoolId: string,
  academicYearTh: number
): Promise<number> {
  try {
    const academicYears = await dbGetAcademicYears(schoolId);
    const matchedYear =
      academicYears.find((y) => y.yearTh === academicYearTh) ||
      academicYears.find((y) => y.isActive) ||
      academicYears[0];
    if (!matchedYear) return 12;

    const snapshots = await dbGetStudentCensusSnapshots(matchedYear.id);
    const primary =
      snapshots.find((s) => s.isPrimaryForManpower) ||
      snapshots.find((s) => s.roundCode === 'JUN_10') ||
      snapshots[0];
    if (!primary) return 12;

    const v23 = calculateManpowerV23({
      kStudents: primary.kindergartenStudents,
      kRooms: primary.kindergartenClassrooms,
      pStudents: primary.primaryStudents,
      pRooms: primary.primaryClassrooms,
      mLowerStudents: primary.secondaryStudents,
      mLowerRooms: primary.secondaryClassrooms,
    });
    return v23.teachers > 0 ? v23.teachers : 12;
  } catch {
    return 12;
  }
}

export async function GET(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: 'กรุณาเข้าสู่ระบบก่อนเข้าถึงข้อมูลวิเคราะห์วิชาเอกและอัตรากำลัง' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const { searchParams } = new URL(request.url);
    const schoolId = (searchParams.get('schoolId') || '30030099').trim() || '30030099';
    const rawYear = Number(searchParams.get('academicYearTh'));
    const academicYearTh =
      Number.isInteger(rawYear) && rawYear >= 2500 && rawYear <= 2650
        ? rawYear
        : new Date().getFullYear() + 543;

    const dbResult = await dbGetSchoolMajorQuotas(schoolId, academicYearTh);

    let quotas: MajorQuotaConfigItem[];
    if (dbResult.quotas.length > 0) {
      const savedByCode = new Map(dbResult.quotas.map((q) => [q.majorGroupCode, q]));
      quotas = OBEC_MAJOR_GROUPS.map((meta) => {
        const saved = savedByCode.get(meta.code);
        return {
          majorGroupCode: meta.code,
          majorGroupLabel: saved?.majorGroupLabel || meta.label,
          targetCount: clampQuotaInt(saved?.targetCount, 0),
          minRequired: clampQuotaInt(saved?.minRequired, 0),
          priorityOrder: saved?.priorityOrder ?? meta.priorityOrder,
          notes: sanitizeNotes(saved?.notes),
        };
      }).sort((a, b) => a.priorityOrder - b.priorityOrder);
    } else {
      const defaultTeacherQuota = await resolveDefaultSchoolTeacherQuota(
        schoolId,
        academicYearTh
      );
      quotas = buildDefaultMajorQuotas(defaultTeacherQuota);
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          quotas,
          academicYearTh,
          isDefault: dbResult.isDefault,
          migrationPending: dbResult.migrationPending,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    console.error('[API /api/admin/manpower GET Error]', err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'เกิดข้อผิดพลาดในการดึงข้อมูลเกณฑ์วิชาเอกและอัตรากำลัง',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const canEdit =
      isAdminRole(sessionUser.role) ||
      canManageSalaryPromotions(sessionUser.role, sessionUser.position, sessionUser.department);

    if (!canEdit) {
      return NextResponse.json(
        {
          success: false,
          error: 'ไม่มีสิทธิ์แก้ไขเกณฑ์วิชาเอกและอัตรากำลัง (เฉพาะผู้บริหาร/ผู้ดูแลระบบ/งานบุคคล)',
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const body = await request.json();
    const action = typeof body?.action === 'string' ? body.action.trim() : '';
    const actorName = sessionUser.name || sessionUser.employeeCode || 'Admin';
    const actorRole = sessionUser.role || 'hr_admin';

    if (action === 'save_quotas') {
      const schoolId =
        typeof body?.schoolId === 'string' && body.schoolId.trim()
          ? body.schoolId.trim()
          : '30030099';
      const academicYearTh = Number(body?.academicYearTh);
      if (!Number.isInteger(academicYearTh) || academicYearTh < 2500 || academicYearTh > 2650) {
        return NextResponse.json(
          { success: false, error: 'กรุณาระบุปีการศึกษา พ.ศ. ที่ถูกต้อง (2500–2650)' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      if (!Array.isArray(body?.quotas) || body.quotas.length === 0) {
        return NextResponse.json(
          { success: false, error: 'ไม่พบรายการเกณฑ์รายวิชาเอกที่ต้องการบันทึก' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const validatedRows: DbMajorQuotaRow[] = [];
      const seenCodes = new Set<string>();

      for (const item of body.quotas) {
        const code = item?.majorGroupCode;
        if (!isValidObecMajorGroupCode(code)) {
          return NextResponse.json(
            { success: false, error: `รหัสกลุ่มวิชาเอกไม่ถูกต้อง: ${String(code ?? '')}` },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        if (seenCodes.has(code)) continue;
        seenCodes.add(code);

        const meta = getObecMajorGroupMeta(code);
        validatedRows.push({
          majorGroupCode: meta.code,
          majorGroupLabel: meta.label,
          targetCount: clampQuotaInt(item?.targetCount, 0),
          minRequired: clampQuotaInt(item?.minRequired, 0),
          priorityOrder:
            Number.isInteger(Number(item?.priorityOrder)) && Number(item?.priorityOrder) > 0
              ? Number(item.priorityOrder)
              : meta.priorityOrder,
          notes: sanitizeNotes(item?.notes),
        });
      }

      const saveRes = await dbSaveSchoolMajorQuotas(
        schoolId,
        academicYearTh,
        validatedRows,
        actorName
      );

      if (saveRes.migrationPending) {
        return NextResponse.json(
          {
            success: false,
            migrationPending: true,
            error:
              'ยังไม่ได้รัน SQL Migration 027 (027_major_manpower_quotas.sql) ในฐานข้อมูล Supabase จึงยังไม่สามารถบันทึกเกณฑ์รายวิชาเอกได้',
          },
          { status: 503, headers: NO_STORE_HEADERS }
        );
      }

      const totalTargets = validatedRows.reduce((s, r) => s + r.targetCount, 0);
      await recordAuditLog(
        'UPDATE_MAJOR_MANPOWER_QUOTAS',
        actorName,
        actorRole,
        `${schoolId}:${academicYearTh}`,
        `บันทึกเกณฑ์รายวิชาเอก ${validatedRows.length} กลุ่ม ปีการศึกษา ${academicYearTh} (รวม ${totalTargets} อัตรา)`
      );

      return NextResponse.json(
        {
          success: true,
          data: {
            quotas: saveRes.quotas,
            academicYearTh,
            isDefault: false,
            migrationPending: false,
          },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === 'update_teacher_major_group') {
      const teacherId = typeof body?.teacherId === 'string' ? body.teacherId.trim() : '';
      if (!teacherId) {
        return NextResponse.json(
          { success: false, error: 'กรุณาระบุรหัสบุคลากร (teacherId)' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const rawGroup = body?.majorGroup;
      let normalizedGroup: string | null = null;
      if (rawGroup !== null && rawGroup !== undefined && rawGroup !== '') {
        if (!isValidObecMajorGroupCode(rawGroup)) {
          return NextResponse.json(
            { success: false, error: `รหัสกลุ่มวิชาเอกไม่ถูกต้อง: ${String(rawGroup)}` },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        normalizedGroup = rawGroup;
      }

      const updateRes = await dbUpdateTeacherMajorGroup(teacherId, normalizedGroup);
      if (updateRes.migrationPending) {
        return NextResponse.json(
          {
            success: false,
            migrationPending: true,
            error:
              'ยังไม่ได้รัน SQL Migration 027 (คอลัมน์ teachers.major_group) ในฐานข้อมูล Supabase',
          },
          { status: 503, headers: NO_STORE_HEADERS }
        );
      }

      await recordAuditLog(
        'UPDATE_TEACHER_MAJOR_GROUP',
        actorName,
        actorRole,
        teacherId,
        normalizedGroup
          ? `กำหนดกลุ่มวิชาเอกมาตรฐานเป็น ${getObecMajorGroupMeta(normalizedGroup as any).label} (${normalizedGroup})`
          : 'ล้างการกำหนดกลุ่มวิชาเอก (กลับไปจำแนกอัตโนมัติ)'
      );

      return NextResponse.json(
        {
          success: true,
          data: {
            teacherId,
            majorGroup: normalizedGroup,
            updated: updateRes.updated,
            migrationPending: false,
          },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { success: false, error: 'ไม่รองรับคำสั่ง (action) ที่ระบุ' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  } catch (err: any) {
    console.error('[API /api/admin/manpower PUT Error]', err);
    return NextResponse.json(
      {
        success: false,
        error: err?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูลอัตรากำลังและวิชาเอก',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
