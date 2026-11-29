import { NextResponse } from 'next/server';
import { resolveEvaluationFieldsForRole } from '@/lib/auth/securityHelpers';
import {
  dbGetTeachers,
  dbGetWorkloads,
  dbGetLeaveRequests,
  dbGetPerformanceEvaluation,
  dbSavePerformanceEvaluation,
  dbGetPerformanceEvaluationsForRound,
  dbGetFiscalPeriods,
  dbGetSalaryPromotionRecords,
  recordAuditLog,
} from '@/lib/db/serverDb';
import { getSessionUser } from '@/lib/auth/serverAuth';
import { canManageSalaryPromotions } from '@/lib/auth/roles';
import { formatStaffName } from '@/lib/regulations/staff-formatting';
import {
  resolveEvaluationTemplate,
  calculateEvaluationTotals,
  type EvaluationScores,
} from '@/lib/evaluationEngine';
import type { EvaluationTemplateKey } from '@/data/evaluationTemplates';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * คำนวณช่วงวันที่ของรอบการประเมินตามปีงบประมาณ พ.ศ.
 * รอบที่ 1: 1 ต.ค. (ปีก่อนหน้า ค.ศ.) ถึง 31 มี.ค. (ปี ค.ศ.)
 * รอบที่ 2: 1 เม.ย. (ปี ค.ศ.) ถึง 30 ก.ย. (ปี ค.ศ.)
 */
function getRoundDateRange(fiscalYear: number, roundNumber: number) {
  const ceYear = fiscalYear - 543;
  if (roundNumber === 1) {
    return {
      startDate: `${ceYear - 1}-10-01`,
      endDate: `${ceYear}-03-31`,
      label: `ครั้งที่ 1 (1 ตุลาคม ${fiscalYear - 1} – 31 มีนาคม ${fiscalYear})`,
    };
  }
  return {
    startDate: `${ceYear}-04-01`,
    endDate: `${ceYear}-09-30`,
    label: `ครั้งที่ 2 (1 เมษายน ${fiscalYear} – 30 กันยายน ${fiscalYear})`,
  };
}

// ----------------------------------------------------------------------------
// GET: ดึงข้อมูลแบบประเมินพร้อม Auto-Fill ข้อมูลส่วนที่ ๑ จากฐานข้อมูล
// ----------------------------------------------------------------------------
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const staffId = searchParams.get('staffId');
    const fiscalYear = parseInt(searchParams.get('year') || '2570', 10);
    const roundNumber = parseInt(searchParams.get('round') || '1', 10);

    const sessionUser = await getSessionUser();
    const isManager = sessionUser
      ? canManageSalaryPromotions(sessionUser.role, sessionUser.position, sessionUser.department)
      : false;

    // หากไม่ระบุ staffId ให้ส่งรายการประเมินทั้งหมดในรอบนั้น (สำหรับ Admin/HR)
    if (!staffId) {
      if (!isManager) {
        return NextResponse.json(
          { success: false, error: 'สงวนสิทธิ์เฉพาะผู้บริหารและฝ่ายบุคคล' },
          { status: 403 }
        );
      }
      const list = await dbGetPerformanceEvaluationsForRound(fiscalYear, roundNumber);
      return NextResponse.json({ success: true, data: list });
    }

    // ตรวจสอบสิทธิ์การเข้าถึงข้อมูลของตนเอง
    const isSelf =
      sessionUser &&
      (sessionUser.id === staffId ||
        sessionUser.employeeCode === staffId ||
        sessionUser.email === staffId);

    if (!isManager && !isSelf) {
      return NextResponse.json(
        { success: false, error: 'ไม่อนุญาตให้เข้าถึงแบบประเมินของผู้อื่น (PDPA)' },
        { status: 403 }
      );
    }

    // 1. ดึงข้อมูลครู/บุคลากร
    const allTeachers = await dbGetTeachers();
    const teacher = allTeachers.find(
      (t) => t.id === staffId || t.employeeCode === staffId
    );

    if (!teacher) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบบุคลากรที่ระบุในระบบ' },
        { status: 404 }
      );
    }

    // 2. ดึงข้อมูลภาระงานสอน (Teaching Workload)
    const allWorkloads = await dbGetWorkloads();
    const teacherWorkloads = allWorkloads.filter(
      (w) => w.teacherId === teacher.id || w.teacherId === teacher.employeeCode
    );

    const teachingTasks = teacherWorkloads.filter(
      (w) => w.category === 'งานสอนและการจัดการเรียนรู้' || !w.category
    );

    const subjectsList = Array.from(
      new Set(teachingTasks.map((w) => w.title).filter(Boolean))
    );
    const gradesList = Array.from(
      new Set(teachingTasks.map((w) => w.subGroupOrLevel).filter(Boolean))
    );
    const totalTeachingHours = teachingTasks.reduce(
      (acc, w) => acc + (Number(w.hoursPerWeek) || 0),
      0
    );

    // 3. คำนวณสถิติวันลาในรอบการประเมิน (Live Query Approved Leaves)
    const allLeaves = await dbGetLeaveRequests();
    const { startDate, endDate } = getRoundDateRange(fiscalYear, roundNumber);

    const teacherLeaves = allLeaves.filter((l) => {
      const isOwner = l.teacherId === teacher.id || l.teacherId === teacher.employeeCode;
      const isApproved = l.status === 'approved' || l.status === 'supervisor_approved';
      if (!isOwner || !isApproved) return false;

      // ตรวจสอบช่วงวันที่
      const start = l.startDate;
      return start >= startDate && start <= endDate;
    });

    let sickLeaveCount = 0;
    let sickLeaveDays = 0;
    let businessLeaveCount = 0;
    let businessLeaveDays = 0;
    let otherLeaveCount = 0;
    let otherLeaveDays = 0;
    const otherLeaveTypes: string[] = [];

    teacherLeaves.forEach((l) => {
      const type = (l.leaveType || '').toLowerCase();
      const typeName = l.leaveTypeName || '';
      const days = Number(l.totalDays) || 0;

      if (type === 'sick' || typeName.includes('ป่วย')) {
        sickLeaveCount += 1;
        sickLeaveDays += days;
      } else if (type === 'business' || typeName.includes('กิจ')) {
        businessLeaveCount += 1;
        businessLeaveDays += days;
      } else {
        otherLeaveCount += 1;
        otherLeaveDays += days;
        if (typeName && !otherLeaveTypes.includes(typeName)) {
          otherLeaveTypes.push(typeName);
        }
      }
    });

    const totalLeaveDays = sickLeaveDays + businessLeaveDays + otherLeaveDays;

    // 4. ข้อมูลผู้ประเมิน
    const isEvaluateeDirector =
      teacher.position.includes('ผู้อำนวยการ') || teacher.employeeCode === 'EXE-001';

    const evaluatorName = isEvaluateeDirector
      ? ''
      : 'นายธีรศักดิ์ มโนธรรม';
    const evaluatorPosition = isEvaluateeDirector
      ? 'ผู้อำนวยการสำนักงานเขตพื้นที่การศึกษาประถมศึกษานครราชสีมา เขต 3'
      : 'ผู้อำนวยการโรงเรียน';

    // 5. หาแม่แบบประเมินที่ตรงสายงานและวิทยฐานะ
    const resolvedTemplateKey = resolveEvaluationTemplate(
      teacher.position,
      teacher.academicStanding
    );

    // 6. ดึงข้อมูลแบบประเมินที่บันทึกไว้ในฐานข้อมูล (ถ้ามี)
    const existingEval = await dbGetPerformanceEvaluation(
      teacher.id,
      fiscalYear,
      roundNumber
    );

    // คำนวณเงินเดือนปัจจุบัน (Unmasked Salary สำหรับพิมพ์แบบฟอร์ม A4 ทางราชการ)
    let currentSalary = (teacher as any).salary || (teacher as any).currentSalary || 0;
    if (existingEval?.part1_snapshot?.currentSalary) {
      currentSalary = existingEval.part1_snapshot.currentSalary;
    } else {
      try {
        const periods = await dbGetFiscalPeriods('30030099');
        const matchPeriod = periods.find(
          (p) => p.fiscalYearTh === fiscalYear && p.roundNo === roundNumber
        );
        if (matchPeriod) {
          const sRecords = await dbGetSalaryPromotionRecords(matchPeriod.id);
          const sMatch = sRecords.find(
            (r) => r.staffId === teacher.id || r.staffId === teacher.employeeCode
          );
          if (sMatch?.calculationBase || sMatch?.salaryBefore) {
            currentSalary = sMatch.calculationBase || sMatch.salaryBefore;
          }
        }
      } catch (err) {
        console.warn('[Auto-fill Salary] Could not query salary records:', err);
      }
    }

    // มาตรฐานเงินเดือนข้าราชการครูขั้นต่ำตามวิทยฐานะ (หากไม่มีบันทึกเดิม)
    if (!currentSalary || currentSalary <= 0) {
      const pos = teacher.position || '';
      const standing = teacher.academicStanding || '';
      if (pos.includes('ผู้อำนวยการ')) currentSalary = 54000;
      else if (standing.includes('ชำนาญการพิเศษ') || pos.includes('ชำนาญการพิเศษ')) currentSalary = 38500;
      else if (standing.includes('ชำนาญการ') || pos.includes('ชำนาญการ')) currentSalary = 28000;
      else if (pos.includes('ครูผู้ช่วย')) currentSalary = 15800;
      else currentSalary = 21500;
    }

    // ประกอบข้อมูลส่วนที่ ๑ (Auto-Fill Snapshot)
    const autoFilledPart1 = {
      roundNumber,
      fiscalYear,
      roundDateRange: getRoundDateRange(fiscalYear, roundNumber).label,
      evaluateeName: formatStaffName(teacher),
      position: teacher.position || 'ครูผู้สอน',
      academicStanding: teacher.academicStanding || '-',
      currentSalary,
      schoolName: 'โรงเรียนชุมชนบ้านตะขบ',
      affiliation: 'สำนักงานเขตพื้นที่การศึกษาประถมศึกษานครราชสีมา เขต 3',
      teachingGrade: gradesList.length > 0 ? gradesList.join(', ') : '',
      teachingSubject: subjectsList.length > 0 ? subjectsList.join(', ') : '',
      teachingHoursPerWeek: totalTeachingHours > 0 ? totalTeachingHours : '',
      leaveStats: {
        totalDays: totalLeaveDays,
        sickCount: sickLeaveCount,
        sickDays: sickLeaveDays,
        businessCount: businessLeaveCount,
        businessDays: businessLeaveDays,
        otherCount: otherLeaveCount,
        otherDays: otherLeaveDays,
        otherTypes: otherLeaveTypes.join(', '),
      },
      evaluatorName,
      evaluatorPosition,
    };

    return NextResponse.json({
      success: true,
      data: {
        staffId: teacher.id,
        employeeCode: teacher.employeeCode,
        teacher,
        fiscalYear,
        roundNumber,
        templateKey: existingEval?.template_key || resolvedTemplateKey,
        part1Snapshot: {
          ...autoFilledPart1,
          ...(existingEval?.part1_snapshot || {}),
        },
        selfScores: existingEval?.self_scores || {},
        supervisorScores: existingEval?.supervisor_scores || {},
        selfTotal: existingEval?.self_total ?? null,
        supervisorTotal: existingEval?.supervisor_total ?? null,
        ratingLevel: existingEval?.rating_level ?? null,
        supervisorComment: existingEval?.supervisor_comment ?? '',
        status: existingEval?.status || 'draft',
        selfSignedAt: existingEval?.self_signed_at ?? null,
        supervisorSignedAt: existingEval?.supervisor_signed_at ?? null,
        acknowledgedAt: existingEval?.acknowledged_at ?? null,
        termsAcceptedAt: existingEval?.terms_accepted_at ?? null,
        createdAt: existingEval?.created_at ?? null,
        updatedAt: existingEval?.updated_at ?? null,
      },
    });
  } catch (err: any) {
    console.error('[API /api/admin/evaluations GET Error]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'เกิดข้อผิดพลาดในการโหลดแบบประเมิน' },
      { status: 500 }
    );
  }
}

// ----------------------------------------------------------------------------
// POST: บันทึก อัปเดต หรือส่งแบบประเมินตนเอง / ผู้บังคับบัญชา
// ----------------------------------------------------------------------------
export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการประเมินผลการปฏิบัติราชการ' },
        { status: 401 }
      );
    }

    const isManager = canManageSalaryPromotions(
      sessionUser.role,
      sessionUser.position,
      sessionUser.department
    );

    const body = await request.json();
    const {
      staffId,
      fiscalYear = 2570,
      roundNumber = 1,
      templateKey: bodyTemplateKey,
      part1Snapshot = {},
      selfScores = {},
      supervisorScores = {},
      supervisorComment = '',
      termsAcceptedAt: bodyTermsAcceptedAt,
      action = 'save_self', // 'accept_terms' | 'save_self' | 'submit_self' | 'save_supervisor' | 'finalize_evaluation' | 'acknowledge'
    } = body;

    if (!staffId) {
      return NextResponse.json(
        { success: false, error: 'ข้อมูลไม่ครบถ้วน (จำเป็นต้องระบุ staffId)' },
        { status: 400 }
      );
    }

    // Resolve teacher record to normalize staff_id and allow auto-resolving templateKey
    const allTeachers = await dbGetTeachers();
    const matchedTeacher = allTeachers.find(
      (t) => t.id === staffId || t.employeeCode === staffId
    );
    const canonicalStaffId = matchedTeacher?.id || staffId;

    const isSelf = Boolean(
      sessionUser &&
        (sessionUser.id === staffId ||
          sessionUser.employeeCode === staffId ||
          sessionUser.email === staffId ||
          (matchedTeacher &&
            (sessionUser.id === matchedTeacher.id ||
              sessionUser.employeeCode === matchedTeacher.employeeCode)))
    );

    const existing = await dbGetPerformanceEvaluation(canonicalStaffId, fiscalYear, roundNumber);

    // ------------------------------------------------------------------------
    // Special Action: accept_terms (บันทึกวันเวลายอมรับข้อตกลงก่อนเริ่มประเมิน)
    // ------------------------------------------------------------------------
    if (action === 'accept_terms') {
      if (!isSelf) {
        return NextResponse.json(
          { success: false, error: 'สามารถยืนยันข้อตกลงได้เฉพาะเจ้าตัวผู้รับการประเมินเท่านั้น' },
          { status: 403 }
        );
      }

      const resolvedTemplateKey =
        existing?.template_key ||
        bodyTemplateKey ||
        (matchedTeacher
          ? resolveEvaluationTemplate(matchedTeacher.position, matchedTeacher.academicStanding)
          : 'teacher_no_standing');

      const acceptedTimestamp =
        existing?.terms_accepted_at ||
        (typeof bodyTermsAcceptedAt === 'string' && bodyTermsAcceptedAt.trim()
          ? bodyTermsAcceptedAt
          : new Date().toISOString());

      const savedTermsRecord = await dbSavePerformanceEvaluation({
        staff_id: canonicalStaffId,
        fiscal_year: fiscalYear,
        round_number: roundNumber,
        template_key: resolvedTemplateKey,
        part1_snapshot: existing?.part1_snapshot || {},
        self_scores: existing?.self_scores || {},
        supervisor_scores: existing?.supervisor_scores || {},
        self_total: existing?.self_total ?? null,
        supervisor_total: existing?.supervisor_total ?? null,
        rating_level: existing?.rating_level ?? null,
        supervisor_comment: existing?.supervisor_comment ?? null,
        status: existing?.status || 'draft',
        self_signed_at: existing?.self_signed_at ?? null,
        supervisor_signed_at: existing?.supervisor_signed_at ?? null,
        acknowledged_at: existing?.acknowledged_at ?? null,
        terms_accepted_at: acceptedTimestamp,
      });

      recordAuditLog(
        'ACCEPT_EVALUATION_TERMS',
        sessionUser?.name || matchedTeacher?.firstName || 'User',
        sessionUser?.role || 'teacher',
        canonicalStaffId,
        `ยอมรับข้อตกลงก่อนเริ่มการประเมิน ปีงบ ${fiscalYear} รอบที่ ${roundNumber} เวลา ${acceptedTimestamp}`
      );

      return NextResponse.json({
        success: true,
        data: {
          ...savedTermsRecord,
          termsAcceptedAt: savedTermsRecord.terms_accepted_at || acceptedTimestamp,
        },
        message: 'บันทึกการยอมรับข้อตกลงการประเมินเรียบร้อยแล้ว',
      });
    }

    const templateKey = bodyTemplateKey || existing?.template_key;
    if (!templateKey) {
      return NextResponse.json(
        { success: false, error: 'ข้อมูลไม่ครบถ้วน (staffId และ templateKey จำเป็น)' },
        { status: 400 }
      );
    }

    // ตรวจสอบสิทธิ์และลำดับขั้นตอนตาม Action (Sequential Lock)
    if (['save_supervisor', 'finalize_evaluation'].includes(action)) {
      if (!isManager) {
        return NextResponse.json(
          { success: false, error: 'สงวนสิทธิ์เฉพาะผู้บังคับบัญชาและผู้ดูแลระบบ' },
          { status: 403 }
        );
      }
      // Enforce sequential lock: supervisor cannot score/finalize before teacher submits
      if (!existing || !['self_submitted', 'evaluated'].includes(existing.status)) {
        return NextResponse.json(
          {
            success: false,
            error:
              'ไม่สามารถประเมินผลได้ เนื่องจากผู้รับการประเมินยังไม่ได้ส่งแบบประเมินตนเอง',
          },
          { status: 409 }
        );
      }
      if (existing.status === 'acknowledged') {
        return NextResponse.json(
          {
            success: false,
            error: 'แบบประเมินนี้ได้รับการลงนามรับทราบเสร็จสมบูรณ์แล้ว ไม่สามารถแก้ไขได้',
          },
          { status: 409 }
        );
      }
    } else if (['save_self', 'submit_self'].includes(action)) {
      if (!isSelf && !isManager) {
        return NextResponse.json(
          { success: false, error: 'ไม่อนุญาตให้แก้ไขคะแนนประเมินตนเองของผู้อื่น' },
          { status: 403 }
        );
      }
      if (existing && ['evaluated', 'acknowledged'].includes(existing.status)) {
        return NextResponse.json(
          {
            success: false,
            error: 'ผลการประเมินถูกล็อกหลังผู้บังคับบัญชาพิจารณาแล้ว ไม่สามารถแก้ไขย้อนหลังได้',
          },
          { status: 409 }
        );
      }
    } else if (action === 'acknowledge') {
      if (!isSelf && !isManager) {
        return NextResponse.json(
          { success: false, error: 'ไม่อนุญาตให้ลงนามรับทราบผลแทนผู้อื่น' },
          { status: 403 }
        );
      }
      if (!existing || existing.status !== 'evaluated') {
        return NextResponse.json(
          {
            success: false,
            error: 'ยังไม่สามารถลงนามรับทราบผลได้ เนื่องจากผู้บังคับบัญชายังไม่ได้ส่งผลการประเมิน',
          },
          { status: 409 }
        );
      }
    } else {
      return NextResponse.json(
        { success: false, error: `รูปแบบคำสั่ง action ไม่ถูกต้อง (${String(action)})` },
        { status: 400 }
      );
    }

    // SECURITY (Phase 13.1 P1-03): Prevent mass assignment of supervisor fields by non-managers
    const {
      effectiveSelfScores,
      effectiveSupervisorScores,
      effectiveSupervisorComment,
      effectivePart1Snapshot,
    } = resolveEvaluationFieldsForRole({
      isManager,
      action,
      existing,
      bodySelfScores: selfScores,
      bodySupervisorScores: supervisorScores,
      bodySupervisorComment: supervisorComment,
      bodyPart1Snapshot: part1Snapshot,
    });

    // คำนวณผลคะแนนอัตโนมัติ
    let selfTotal: number | null = existing?.self_total ?? null;
    let supervisorTotal: number | null = existing?.supervisor_total ?? null;
    let ratingLevel: string | null = existing?.rating_level ?? null;

    if (effectiveSelfScores && Object.keys(effectiveSelfScores).length > 0) {
      const calcSelf = calculateEvaluationTotals(
        templateKey as EvaluationTemplateKey,
        effectiveSelfScores
      );
      selfTotal = calcSelf.grandTotal;
      if (!supervisorTotal) {
        ratingLevel = calcSelf.ratingLevel;
      }
    }

    if (
      isManager &&
      ['save_supervisor', 'finalize_evaluation'].includes(action) &&
      effectiveSupervisorScores &&
      Object.keys(effectiveSupervisorScores).length > 0
    ) {
      const calcSuper = calculateEvaluationTotals(
        templateKey as EvaluationTemplateKey,
        effectiveSupervisorScores
      );
      supervisorTotal = calcSuper.grandTotal;
      // หากผู้บังคับบัญชาประเมินแล้ว ให้ยึดระดับผลการประเมินของผู้บังคับบัญชาเป็นหลัก
      ratingLevel = calcSuper.ratingLevel;
    }

    // กำหนดสถานะและเวลาการลงนาม
    let newStatus: 'draft' | 'self_submitted' | 'evaluated' | 'acknowledged' = 'draft';
    let selfSignedAt: string | null = null;
    let supervisorSignedAt: string | null = null;
    let acknowledgedAt: string | null = null;
    // Deferred agreement persistence: save terms_accepted_at alongside save_self / submit_self
    const termsAcceptedAt: string | null =
      existing?.terms_accepted_at ??
      (typeof bodyTermsAcceptedAt === 'string' && bodyTermsAcceptedAt.trim()
        ? bodyTermsAcceptedAt
        : null);

    if (existing) {
      newStatus = existing.status;
      selfSignedAt = existing.self_signed_at;
      supervisorSignedAt = existing.supervisor_signed_at;
      acknowledgedAt = existing.acknowledged_at;
    }

    const now = new Date().toISOString();

    if (action === 'save_self') {
      if (newStatus === 'draft') newStatus = 'draft';
    } else if (action === 'submit_self') {
      newStatus = 'self_submitted';
      selfSignedAt = now;
    } else if (action === 'save_supervisor') {
      // บันทึกแบบร่างของผู้บังคับบัญชา
    } else if (action === 'finalize_evaluation') {
      newStatus = 'evaluated';
      supervisorSignedAt = now;
    } else if (action === 'acknowledge') {
      newStatus = 'acknowledged';
      acknowledgedAt = now;
    }

    const savedRecord = await dbSavePerformanceEvaluation({
      staff_id: canonicalStaffId,
      fiscal_year: fiscalYear,
      round_number: roundNumber,
      template_key: templateKey,
      part1_snapshot: effectivePart1Snapshot,
      self_scores: effectiveSelfScores,
      supervisor_scores: effectiveSupervisorScores,
      self_total: selfTotal,
      supervisor_total: supervisorTotal,
      rating_level: ratingLevel,
      supervisor_comment: effectiveSupervisorComment,
      status: newStatus,
      self_signed_at: selfSignedAt,
      supervisor_signed_at: supervisorSignedAt,
      acknowledged_at: acknowledgedAt,
      terms_accepted_at: termsAcceptedAt,
    });

    // บันทึก Audit Log
    recordAuditLog(
      'UPDATE_PERFORMANCE_EVALUATION',
      sessionUser?.name || 'System',
      sessionUser?.role || 'user',
      staffId,
      `บันทึกผลการประเมิน ปีงบ ${fiscalYear} รอบที่ ${roundNumber} (${action}) สถานะ: ${newStatus} คะแนน: ${supervisorTotal ?? selfTotal ?? '-'}`
    );

    return NextResponse.json({
      success: true,
      data: savedRecord,
      message:
        action === 'submit_self'
          ? 'บันทึกและส่งผลการประเมินตนเองเรียบร้อยแล้ว'
          : action === 'finalize_evaluation'
          ? 'บันทึกและอนุมัติผลการประเมินของผู้บังคับบัญชาเรียบร้อยแล้ว'
          : 'บันทึกข้อมูลเรียบร้อยแล้ว',
    });
  } catch (err: any) {
    console.error('[API /api/admin/evaluations POST Error]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'เกิดข้อผิดพลาดในการบันทึกแบบประเมิน' },
      { status: 500 }
    );
  }
}

// ----------------------------------------------------------------------------
// PATCH: บันทึกการยอมรับข้อตกลงก่อนเริ่มการประเมิน (terms_accepted_at)
// ----------------------------------------------------------------------------
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const patchedRequest = new Request(request.url, {
      method: 'POST',
      headers: request.headers,
      body: JSON.stringify({
        ...body,
        action: body.action || 'accept_terms',
      }),
    });
    return POST(patchedRequest);
  } catch (err: any) {
    console.error('[API /api/admin/evaluations PATCH Error]', err);
    return NextResponse.json(
      { success: false, error: err.message || 'เกิดข้อผิดพลาดในการอัปเดตข้อตกลงการประเมิน' },
      { status: 500 }
    );
  }
}
