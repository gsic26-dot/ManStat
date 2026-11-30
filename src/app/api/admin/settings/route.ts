import { NextResponse } from 'next/server';
import {
  dbGetSettings,
  dbSaveSettings,
  recordAuditLog,
  type SystemSettingsRecord,
} from '@/lib/db/serverDb';
import { getSessionUser, verifyAdminSession } from '@/lib/auth/serverAuth';
import { normalizeSystemConfig } from '@/lib/settings/systemConfig';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' },
        {
          status: 401,
          headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate',
          },
        }
      );
    }

    const settings = await dbGetSettings();
    return NextResponse.json(
      { success: true, data: settings },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (err: any) {
    console.error('[API /api/admin/settings GET Error]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'เกิดข้อผิดพลาดในการดึงข้อมูลการตั้งค่าระบบ' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const adminSession = await verifyAdminSession();
    if (!adminSession.authorized) {
      return NextResponse.json(
        { success: false, error: adminSession.error || 'ไม่มีสิทธิ์เข้าถึง (สำหรับผู้ดูแลระบบเท่านั้น)' },
        { status: adminSession.status }
      );
    }

    const body = await request.json().catch(() => ({}));
    const current = await dbGetSettings();
    const currentConfig = normalizeSystemConfig(current.config);

    const incomingConfig =
      body?.config && typeof body.config === 'object'
        ? normalizeSystemConfig({ ...currentConfig, ...body.config })
        : currentConfig;

    const actorRole = adminSession.user?.role || 'hr_admin';
    const isSuperuser = actorRole === 'superuser';

    if (
      !isSuperuser &&
      incomingConfig.maintenanceReadOnlyMode !== currentConfig.maintenanceReadOnlyMode
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'เฉพาะผู้ดูแลระบบสูงสุด (Superuser) เท่านั้นที่สามารถเปิด-ปิดโหมดปิดปรับปรุงระบบได้',
        },
        { status: 403 }
      );
    }

    const updatedSettings: Partial<SystemSettingsRecord> = {
      ...(body?.themeMode !== undefined ? { themeMode: body.themeMode } : {}),
      ...(body?.preferredView !== undefined ? { preferredView: body.preferredView } : {}),
      ...(body?.compactMode !== undefined ? { compactMode: Boolean(body.compactMode) } : {}),
      ...(body?.maskCitizenId !== undefined ? { maskCitizenId: Boolean(body.maskCitizenId) } : {}),
      ...(body?.fiscalYear !== undefined ? { fiscalYear: Number(body.fiscalYear) } : {}),
      ...(body?.currentTerm !== undefined ? { currentTerm: String(body.currentTerm) } : {}),
      ...(body?.academicYear !== undefined ? { academicYear: String(body.academicYear) } : {}),
      config: incomingConfig,
    };

    const saved = await dbSaveSettings(updatedSettings);
    const savedConfig = normalizeSystemConfig(saved.config);

    const actorName = `${adminSession.user?.name || 'ผู้ดูแลระบบ'} (${adminSession.user?.position || 'Admin'})`;

    recordAuditLog(
      'UPDATE_SYSTEM_SETTINGS',
      actorName,
      actorRole,
      'การตั้งค่าระบบ (System Settings)',
      `ปรับปรุงการตั้งค่าระบบ: Theme=${saved.themeMode}, View=${saved.preferredView}, Compact=${saved.compactMode}, Landing=${savedConfig.defaultLandingView}, PDPA=${savedConfig.pdpaRevealSeconds}s, Timeout=${savedConfig.sessionTimeoutMinutes}m, MinPwd=${savedConfig.minPasswordLength}, LicenseWarn=${savedConfig.licenseWarningDays}d, Maintenance=${savedConfig.maintenanceReadOnlyMode}`
    );

    return NextResponse.json(
      {
        success: true,
        message: 'บันทึกการตั้งค่าระบบลงฐานข้อมูลเรียบร้อยแล้ว',
        data: saved,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (err: any) {
    console.error('[API /api/admin/settings POST Error]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'เกิดข้อผิดพลาดในการบันทึกการตั้งค่าระบบ' },
      { status: 500 }
    );
  }
}
