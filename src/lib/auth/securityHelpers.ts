/**
 * ============================================================================
 * ManStat: Pure Security Sanitizers & Allowlist Helpers (Phase 13.1)
 * ============================================================================
 * - PostgREST filter injection defense (strict docNo allowlist)
 * - Non-admin pending leave edit field allowlist (P2-02)
 * - Non-manager evaluation field sanitizer (P1-03)
 * - Password hash stripping helper (P0-02)
 * ============================================================================
 */

/**
 * Strict allowlist for leave document numbers / IDs used in `/verify/leave/[docNo]`.
 * Permits ASCII alphanumerics, Thai script, spaces, `/`, `-`, `_`, `.` (max 64 chars).
 * Strictly rejects commas, parentheses, quotes, and PostgREST operators.
 */
const VALID_DOC_NO_REGEX = /^[A-Za-z0-9\u0E00-\u0E7F/_.\-\s]{1,64}$/;

export function isValidLeaveDocNo(docNo: string | undefined | null): boolean {
  if (!docNo || typeof docNo !== 'string') return false;
  const trimmed = docNo.trim();
  if (!trimmed || trimmed.length > 64) return false;
  if (trimmed.includes('..')) return false;
  return VALID_DOC_NO_REGEX.test(trimmed);
}

/**
 * Explicit allowlist of fields a regular staff member may modify on their own pending leave.
 * Strictly strips teacherId, teacherName, docNo, status, supervisorRemark, directorRemark,
 * currentStep, and submittedAt to prevent mass-assignment privilege escalation.
 */
export function pickNonAdminEditableLeaveFields(body: Record<string, unknown>): Record<string, unknown> {
  const ALLOWED_KEYS = [
    'leaveType',
    'leaveTypeName',
    'startDate',
    'endDate',
    'startTime',
    'endTime',
    'totalHours',
    'place',
    'destination',
    'reason',
    'substituteTeacherName',
    'workloadJson',
    'workloads',
    'contactInfo',
    'attachmentUrl',
  ] as const;

  const picked: Record<string, unknown> = {};
  for (const key of ALLOWED_KEYS) {
    if (body[key] !== undefined) {
      if (key === 'destination') {
        picked.place = body[key];
      } else if (key === 'workloads') {
        picked.workloadJson = body[key];
      } else {
        picked[key] = body[key];
      }
    }
  }
  return picked;
}

/**
 * Prevents non-manager users from mass-assigning supervisor evaluation fields
 * (`supervisorScores`, `supervisorComment`, `supervisorTotal`, `ratingLevel`, etc.)
 * during `save_self`, `submit_self`, or `acknowledge`.
 */
export function resolveEvaluationFieldsForRole<
  TExisting extends {
    supervisor_scores?: Record<string, any> | null;
    supervisor_comment?: string | null;
    supervisor_total?: number | null;
    self_scores?: Record<string, any> | null;
    part1_snapshot?: Record<string, unknown> | null;
  } | null | undefined,
>(params: {
  isManager: boolean;
  action: string;
  existing: TExisting;
  bodySelfScores?: Record<string, any>;
  bodySupervisorScores?: Record<string, any>;
  bodySupervisorComment?: string;
  bodyPart1Snapshot?: Record<string, unknown>;
}): {
  effectiveSelfScores: Record<string, any>;
  effectiveSupervisorScores: Record<string, any>;
  effectiveSupervisorComment: string;
  effectivePart1Snapshot: Record<string, unknown>;
} {
  const {
    isManager,
    action,
    existing,
    bodySelfScores = {},
    bodySupervisorScores = {},
    bodySupervisorComment = '',
    bodyPart1Snapshot = {},
  } = params;

  const isSupervisorAction = isManager && (action === 'save_supervisor' || action === 'finalize_evaluation');

  if (isSupervisorAction) {
    return {
      effectiveSelfScores: existing?.self_scores ?? bodySelfScores,
      effectiveSupervisorScores: bodySupervisorScores,
      effectiveSupervisorComment: bodySupervisorComment,
      effectivePart1Snapshot: existing?.part1_snapshot ?? bodyPart1Snapshot,
    };
  }

  // Non-manager actions (save_self, submit_self, acknowledge): NEVER allow writing supervisor fields
  return {
    effectiveSelfScores: action === 'acknowledge' ? (existing?.self_scores ?? {}) : bodySelfScores,
    effectiveSupervisorScores: existing?.supervisor_scores ?? {},
    effectiveSupervisorComment: existing?.supervisor_comment ?? '',
    effectivePart1Snapshot: action === 'acknowledge' ? (existing?.part1_snapshot ?? {}) : bodyPart1Snapshot,
  };
}

/**
 * Strips `passwordHash` and `password_hash` from any staff object before returning in API responses,
 * while exposing a safe boolean `hasPassword` indicator (Phase 14.1).
 */
export function stripPasswordHash<T extends Record<string, any>>(record: T): T & { hasPassword: boolean } {
  if (!record || typeof record !== 'object') return record as T & { hasPassword: boolean };
  const clone: Record<string, any> = { ...record };
  const rawHash = clone.passwordHash ?? clone.password_hash;
  clone.hasPassword =
    typeof rawHash === 'string'
      ? rawHash.trim().length > 0
      : Boolean(clone.hasPassword);
  if ('passwordHash' in clone) delete clone.passwordHash;
  if ('password_hash' in clone) delete clone.password_hash;
  return clone as T & { hasPassword: boolean };
}
