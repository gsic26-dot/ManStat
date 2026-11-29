import { NextResponse } from 'next/server';
import {
  dbGetTimetableBundle,
  dbUpsertTimetableSettings,
  recordAuditLog,
} from '@/lib/db/serverDb';
import { verifyTimetableManagerSession } from '@/lib/auth/serverAuth';
import { buildTimetableSettingsPayload } from '@/lib/utils/integrityHelpers';
import type { TimetableSemester } from '@/lib/data/timetableTypes';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(request: Request) {
  try {
    const session = await verifyTimetableManagerSession();
    if (!session.authorized) {
      return NextResponse.json(
        { success: false, error: session.error || 'ไม่มีสิทธิ์เข้าถึง' },
        { status: session.status }
      );
    }

    const body = await request.json().catch(() => ({}));
    const academicYear = String(body?.academicYear || '').trim();
    const semester: TimetableSemester = String(body?.semester || '1').trim() === '2' ? '2' : '1';

    if (!academicYear) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุปีการศึกษา' },
        { status: 400 }
      );
    }

    const existingBundle = await dbGetTimetableBundle(academicYear, semester);
    const existingSettings = existingBundle.settings;
    const isLockToggleOnly = typeof body?.toggleLockOnly === 'boolean' && body.toggleLockOnly;

    // SECURITY (Phase 13.2 P0-06):
    // - If locked and NOT toggleLockOnly, reject with 423 Locked.
    // - If toggleLockOnly === true, buildTimetableSettingsPayload strictly preserves all existing time settings.
    if (existingSettings.isLocked && !isLockToggleOnly) {
      return NextResponse.json(
        { success: false, error: 'ตารางสอนภาคเรียนนี้ถูกล็อกโดยฝ่ายวิชาการ กรุณาปลดล็อกก่อนแก้ไข' },
        { status: 423 }
      );
    }

    const settings = buildTimetableSettingsPayload({
      academicYear,
      semester,
      existingSettings,
      body,
      isLockToggleOnly,
    });
    const nextIsLocked = Boolean(settings.isLocked);

    const saved = await dbUpsertTimetableSettings(settings);

    const actorName = `${session.user?.name || 'ผู้ดูแลระบบ'} (${session.user?.position || 'Academic'})`;
    const actorRole = session.user?.role || 'hr_admin';
    recordAuditLog(
      isLockToggleOnly ? 'TOGGLE_MASTER_TIMETABLE_LOCK' : 'UPDATE_TIMETABLE_SETTINGS',
      actorName,
      actorRole,
      settings.id,
      isLockToggleOnly
        ? `${nextIsLocked ? 'ล็อก' : 'ปลดล็อก'}ตารางสอนภาคเรียน ${academicYear}/${semester}`
        : `อัปเดตตั้งค่าเวลาเรียนและพักกลางวัน ปีการศึกษา ${academicYear} ภาคเรียนที่ ${semester}`
    );

    return NextResponse.json(
      { success: true, data: saved },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกตั้งค่าเวลาเรียน';
    console.error('[API /api/admin/timetable/settings POST Error]', err);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
