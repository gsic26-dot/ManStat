import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { dbGetTeachers } from '@/lib/db/serverDb';
import { mapAccessLevelToRole } from '@/lib/auth/roles';
import { verifySessionToken, getAuthCookieOptions } from '@/lib/auth/sessionCookie';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get('manstat_session_token')?.value;
    const authRoleCookie = cookieStore.get('manstat_auth_role')?.value;

    if (!sessionToken) {
      return NextResponse.json(
        { success: false, error: 'กรุณาเข้าสู่ระบบ' },
        {
          status: 401,
          headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate',
          },
        }
      );
    }

    const verification = verifySessionToken(sessionToken);
    if (!verification.valid || !verification.payload?.uid) {
      return NextResponse.json(
        { success: false, error: verification.error || 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่' },
        {
          status: 401,
          headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate',
          },
        }
      );
    }

    // SECURITY (Phase 13.1 P0-01): Derive userId EXCLUSIVELY from HMAC-verified token payload
    const userId = verification.payload.uid.trim();
    const teachers = await dbGetTeachers();

    const currentStaff = teachers.find((t) => t.id === userId || t.employeeCode === userId);

    if (!currentStaff) {
      if (userId === 'BOOTSTRAP_SUPERUSER' && verification.payload.role === 'superuser') {
        return NextResponse.json(
          {
            success: true,
            user: {
              id: 'BOOTSTRAP_SUPERUSER',
              employeeCode: 'BOOTSTRAP_SUPERUSER',
              name: 'ผู้ดูแลระบบสูงสุด',
              fullName: 'ผู้ดูแลระบบสูงสุด',
              position: 'ผู้ดูแลระบบ',
              department: 'บริหารสถานศึกษา',
              accessLevel: 'Superuser',
              role: 'superuser',
              isBootstrapAdmin: true,
              hasPassword: true,
            },
          },
          {
            headers: {
              'Cache-Control': 'no-store, no-cache, must-revalidate',
            },
          }
        );
      }

      return NextResponse.json(
        { success: false, error: 'ไม่พบข้อมูลบัญชีผู้ใช้งานในระบบ กรุณาเข้าสู่ระบบใหม่' },
        {
          status: 401,
          headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate',
          },
        }
      );
    }

    // Real-time role evaluation from active database
    const currentRole = mapAccessLevelToRole(currentStaff.accessLevel);

    const userData = {
      id: currentStaff.id,
      employeeCode: currentStaff.employeeCode,
      name: currentStaff.name,
      fullName: currentStaff.name,
      position: currentStaff.position,
      department: currentStaff.department,
      accessLevel: currentStaff.accessLevel || 'User',
      role: currentRole,
      email: currentStaff.email,
      isBootstrapAdmin: false,
      hasPassword: Boolean(currentStaff.passwordHash),
    };

    const response = NextResponse.json(
      {
        success: true,
        user: userData,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );

    // If database accessLevel changed since cookie was set, re-sync cookie immediately!
    if (authRoleCookie !== currentRole) {
      const isRememberMe = Boolean(verification.payload?.rem);
      const cookieOptions = getAuthCookieOptions(request.headers, request.url, isRememberMe);
      response.cookies.set('manstat_auth_role', currentRole, cookieOptions);
    }

    return response;
  } catch (err: any) {
    console.error('[API /api/auth/me Error]', err);
    return NextResponse.json(
      { success: false, error: err.message },
      {
        status: 500,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  }
}
