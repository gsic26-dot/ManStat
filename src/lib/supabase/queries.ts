/**
 * ============================================================================
 * ManStat: Supabase Service Layer (queries.ts)
 * ============================================================================
 * Phase 13.4 (P2-12): Trimmed to ONLY actively referenced exports
 * (consumed by ExcelExportButton.tsx and useAcademicCensus.ts).
 * ============================================================================
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Database,
  SchoolSettings,
  StaffDirectoryView,
  LeavePromotionRadarView,
  LicenseStatusView,
  StudentCensusSnapshot,
} from '@/types/database.types';
import type { CensusDiffResult, StudentCensusSnapshotRecord } from '@/lib/data/schoolData';

export type TypedSupabaseClient = SupabaseClient<Database>;

// ----------------------------------------------------------------------------
// 1. School Settings Queries
// ----------------------------------------------------------------------------
export async function getSchoolSettings(supabase: TypedSupabaseClient): Promise<SchoolSettings | null> {
  const { data, error } = await supabase
    .from('school_settings')
    .select('*')
    .limit(1)
    .single();

  if (error) {
    console.error('[getSchoolSettings Error]', error.message);
    return null;
  }
  return data;
}

// ----------------------------------------------------------------------------
// 2. Staff Directory Views (PDPA Masked)
// ----------------------------------------------------------------------------
export async function getStaffDirectory(supabase: TypedSupabaseClient): Promise<StaffDirectoryView[]> {
  const { data, error } = await supabase
    .from('v_staff_directory')
    .select('*')
    .order('employee_code', { ascending: true });

  if (error) {
    console.error('[getStaffDirectory Error]', error.message);
    throw new Error(`Failed to load staff directory: ${error.message}`);
  }
  return data || [];
}

// ----------------------------------------------------------------------------
// 3. OPSC Promotion Radar View (ก.ค.ศ. ว15/2561)
// ----------------------------------------------------------------------------
export async function getLeavePromotionRadar(
  supabase: TypedSupabaseClient,
  fiscalYear?: number,
  evalRound?: 1 | 2
): Promise<LeavePromotionRadarView[]> {
  let query = supabase.from('v_leave_promotion_radar').select('*');

  if (fiscalYear) {
    query = query.eq('fiscal_year', fiscalYear);
  }
  if (evalRound) {
    query = query.eq('eval_round', evalRound);
  }

  const { data, error } = await query.order('sick_personal_days', { ascending: false });

  if (error) {
    console.error('[getLeavePromotionRadar Error]', error.message);
    throw new Error(`Failed to load leave promotion radar: ${error.message}`);
  }
  return data || [];
}

// ----------------------------------------------------------------------------
// 4. Khurusapha License Status View (90-Day Warning)
// ----------------------------------------------------------------------------
export async function getLicenseStatusList(
  supabase: TypedSupabaseClient,
  healthFilter?: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED'
): Promise<LicenseStatusView[]> {
  let query = supabase.from('v_license_status').select('*');

  if (healthFilter) {
    query = query.eq('license_health', healthFilter);
  }

  const { data, error } = await query.order('days_remaining', { ascending: true });

  if (error) {
    console.error('[getLicenseStatusList Error]', error.message);
    throw new Error(`Failed to load license status list: ${error.message}`);
  }
  return data || [];
}

// ----------------------------------------------------------------------------
// 5. Student Census Diff Calculator (NOV_10 vs JUN_10)
// ----------------------------------------------------------------------------
export function calculateCensusDiff(
  snapshots: Array<StudentCensusSnapshotRecord | StudentCensusSnapshot>
): CensusDiffResult {
  const junRound = snapshots.find((s) => (s as any).roundCode === 'JUN_10' || (s as any).round_code === 'JUN_10');
  const novRound = snapshots.find((s) => (s as any).roundCode === 'NOV_10' || (s as any).round_code === 'NOV_10');

  const junStudents = junRound ? Number((junRound as any).totalStudents ?? (junRound as any).total_students ?? 0) : 0;
  const novStudents = novRound ? Number((novRound as any).totalStudents ?? (novRound as any).total_students ?? 0) : 0;

  const junRooms = junRound ? Number((junRound as any).totalClassrooms ?? (junRound as any).total_classrooms ?? 0) : 0;
  const novRooms = novRound ? Number((novRound as any).totalClassrooms ?? (novRound as any).total_classrooms ?? 0) : 0;

  const diffStudents = novStudents - junStudents;
  const diffClassrooms = novRooms - junRooms;

  let diffText = '0';
  if (diffStudents > 0) {
    diffText = `+${diffStudents}`;
  } else if (diffStudents < 0) {
    diffText = `${diffStudents}`;
  }

  let diffLongText = 'เท่าเดิม (ไม่มีการเปลี่ยนแปลง)';
  if (diffStudents > 0) {
    diffLongText = `เพิ่มขึ้น ${diffStudents} คน${diffClassrooms !== 0 ? ` (${diffClassrooms > 0 ? `+${diffClassrooms}` : diffClassrooms} ห้อง)` : ''}`;
  } else if (diffStudents < 0) {
    diffLongText = `ลดลง ${Math.abs(diffStudents)} คน${diffClassrooms !== 0 ? ` (${diffClassrooms > 0 ? `+${diffClassrooms}` : diffClassrooms} ห้อง)` : ''}`;
  } else if (diffClassrooms !== 0) {
    diffLongText = `นักเรียนเท่าเดิม (${diffClassrooms > 0 ? `+${diffClassrooms}` : diffClassrooms} ห้อง)`;
  }

  return {
    diffStudents,
    diffClassrooms,
    diffText,
    diffLongText,
    junRound: junRound as StudentCensusSnapshotRecord | undefined,
    novRound: novRound as StudentCensusSnapshotRecord | undefined,
  };
}
