import { NextResponse } from 'next/server';
import { dbGetFeedbacks, dbCreateFeedback, dbUpdateFeedback, recordAuditLog } from '@/lib/db/serverDb';
import { getSessionUser, verifyAdminSession } from '@/lib/auth/serverAuth';
import type { FeedbackItem } from '@/lib/data/schoolData';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: 'กรุณาเข้าสู่ระบบก่อนเข้าถึงข้อมูลข้อเสนอแนะ' },
        { status: 401 }
      );
    }

    const feedbacks = await dbGetFeedbacks();
    return NextResponse.json(
      { success: true, data: feedbacks },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (err: any) {
    console.error('[API /api/feedback GET Error]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'เกิดข้อผิดพลาดในการดึงข้อมูลข้อเสนอแนะ' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: 'กรุณาเข้าสู่ระบบก่อนส่งข้อเสนอแนะ' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { category, title, description } = body;

    if (!title || !description) {
      return NextResponse.json(
        { success: false, error: 'กรุณากรอกหัวข้อและรายละเอียดข้อเสนอแนะ' },
        { status: 400 }
      );
    }

    // SECURITY (Phase 13.1 P2-04): Derive submitter identity strictly from verified sessionUser
    const verifiedSenderName = sessionUser.name || 'บุคลากรสถานศึกษา';

    const newFeedback: FeedbackItem = {
      id: `FB-${Date.now()}`,
      category: category || 'feature',
      title,
      description,
      senderName: verifiedSenderName,
      status: 'pending',
      submittedAt: new Date().toISOString(),
    };

    const saved = await dbCreateFeedback(newFeedback);

    recordAuditLog(
      'SUBMIT_FEEDBACK',
      verifiedSenderName,
      sessionUser.role,
      title,
      `ส่งข้อคิดเห็น/แจ้งปัญหา: ${title} (${category})`
    );

    return NextResponse.json(
      {
        success: true,
        message: 'ส่งข้อเสนอแนะเรียบร้อยแล้ว ขอบคุณที่ร่วมพัฒนาปรับปรุงระบบ',
        data: saved,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (err: any) {
    console.error('[API /api/feedback POST Error]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'เกิดข้อผิดพลาดในการส่งข้อเสนอแนะ' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const adminSession = await verifyAdminSession();
    if (!adminSession.authorized) {
      return NextResponse.json(
        { success: false, error: adminSession.error || 'ไม่มีสิทธิ์เข้าถึง (สำหรับผู้ดูแลระบบเท่านั้น)' },
        { status: adminSession.status }
      );
    }

    const body = await request.json();
    const feedback: FeedbackItem = body;

    if (!feedback || !feedback.id) {
      return NextResponse.json(
        { success: false, error: 'ข้อมูลข้อเสนอแนะไม่ถูกต้อง (ต้องระบุ id)' },
        { status: 400 }
      );
    }

    const saved = await dbUpdateFeedback(feedback);

    return NextResponse.json(
      {
        success: true,
        message: 'อัปเดตสถานะข้อเสนอแนะเรียบร้อยแล้ว',
        data: saved,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      }
    );
  } catch (err: any) {
    console.error('[API /api/feedback PATCH Error]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'เกิดข้อผิดพลาดในการอัปเดตข้อเสนอแนะ' },
      { status: 500 }
    );
  }
}
