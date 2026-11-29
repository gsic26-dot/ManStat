/**
 * ============================================================================
 * ManStat: Pure Drag & Drop Timetable Conflict Evaluator (Phase 15.1)
 * ============================================================================
 * - Evaluates all 5x7 cells in real time while dragging a grid slot or an
 *   unplaced allocation card.
 * - Checks primary teacher AND co-teacher across all other classrooms.
 * - Ignores the active room's own source/target slots during swap evaluation
 *   so teachers never false-conflict with themselves.
 * - Pure TypeScript, zero React/DOM dependencies, 100% unit-testable.
 * ============================================================================
 */

import type { TimetableAllocation, TimetableSlot } from '@/lib/data/timetableTypes';

export type DropTargetStatus =
  | 'source'
  | 'valid-move'
  | 'valid-swap'
  | 'locked'
  | 'conflict';

export interface DropTargetEvaluation {
  dayOfWeek: number;
  periodNo: number;
  status: DropTargetStatus;
  reason?: string;
}

export type DragSourceItem =
  | {
      kind: 'grid-slot';
      slot: TimetableSlot;
    }
  | {
      kind: 'unplaced';
      allocation: Pick<
        TimetableAllocation,
        | 'id'
        | 'roomName'
        | 'subjectCode'
        | 'subjectName'
        | 'subjectGroup'
        | 'subjectType'
        | 'teacherId'
        | 'coTeacherId'
      >;
    };

export interface EvaluateDropTargetsParams {
  dragSource: DragSourceItem;
  roomName: string;
  allSlots: TimetableSlot[];
  teacherNames?: Map<string, string>;
  fixedPeriodNos?: Set<number>;
}

function getTeacherIds(item: { teacherId: string; coTeacherId?: string }): string[] {
  const ids: string[] = [];
  if (item.teacherId && item.teacherId.trim()) {
    ids.push(item.teacherId.trim());
  }
  if (
    item.coTeacherId &&
    item.coTeacherId.trim() &&
    item.coTeacherId.trim() !== item.teacherId.trim()
  ) {
    ids.push(item.coTeacherId.trim());
  }
  return ids;
}

interface ExternalConflict {
  teacherId: string;
  roomName: string;
  subjectName: string;
}

function findExternalConflict(
  teacherIds: string[],
  dayOfWeek: number,
  periodNo: number,
  currentRoomName: string,
  allSlots: TimetableSlot[]
): ExternalConflict | null {
  if (teacherIds.length === 0) return null;
  const teacherSet = new Set(teacherIds);

  for (const s of allSlots) {
    if (s.roomName === currentRoomName) continue;
    if (s.dayOfWeek !== dayOfWeek || s.periodNo !== periodNo) continue;

    if (s.teacherId && teacherSet.has(s.teacherId)) {
      return { teacherId: s.teacherId, roomName: s.roomName, subjectName: s.subjectName };
    }
    if (s.coTeacherId && teacherSet.has(s.coTeacherId)) {
      return { teacherId: s.coTeacherId, roomName: s.roomName, subjectName: s.subjectName };
    }
  }
  return null;
}

function formatTeacherPrefix(teacherId: string, teacherNames?: Map<string, string>): string {
  const name = teacherNames?.get(teacherId)?.trim();
  return name ? `ครู${name}` : 'ครู';
}

/**
 * Evaluates every cell in the 5-day x 7-period grid for the active room
 * and returns a lookup dictionary keyed by `${dayOfWeek}-${periodNo}`.
 */
export function evaluateDropTargetsForSlot(
  params: EvaluateDropTargetsParams
): Record<string, DropTargetEvaluation> {
  const { dragSource, roomName, allSlots, teacherNames, fixedPeriodNos } = params;
  const result: Record<string, DropTargetEvaluation> = {};

  // Map current room's slots by `${day}-${period}`
  const roomSlotMap = new Map<string, TimetableSlot>();
  for (const s of allSlots) {
    if (s.roomName === roomName) {
      roomSlotMap.set(`${s.dayOfWeek}-${s.periodNo}`, s);
    }
  }

  const draggedTeacherIds =
    dragSource.kind === 'grid-slot'
      ? getTeacherIds(dragSource.slot)
      : getTeacherIds(dragSource.allocation);

  for (let dayOfWeek = 1; dayOfWeek <= 5; dayOfWeek++) {
    for (let periodNo = 1; periodNo <= 7; periodNo++) {
      const key = `${dayOfWeek}-${periodNo}`;

      // 1. Exact source cell being dragged
      if (
        dragSource.kind === 'grid-slot' &&
        dragSource.slot.dayOfWeek === dayOfWeek &&
        dragSource.slot.periodNo === periodNo
      ) {
        result[key] = { dayOfWeek, periodNo, status: 'source' };
        continue;
      }

      const targetSlot = roomSlotMap.get(key);

      // 2. Fixed/non-editable period or pinned/locked target slot
      if (fixedPeriodNos?.has(periodNo)) {
        result[key] = {
          dayOfWeek,
          periodNo,
          status: 'locked',
          reason: 'คาบเวลาที่กำหนดตายตัว ไม่สามารถย้ายหรือสลับได้',
        };
        continue;
      }

      if (targetSlot?.isLocked) {
        result[key] = {
          dayOfWeek,
          periodNo,
          status: 'locked',
          reason: `คาบ "${targetSlot.subjectName}" ถูกล็อกอยู่`,
        };
        continue;
      }

      // 3. Unplaced Queue card can only be dropped onto an empty non-conflicting cell
      if (dragSource.kind === 'unplaced') {
        if (targetSlot) {
          result[key] = {
            dayOfWeek,
            periodNo,
            status: 'conflict',
            reason: 'คาบนี้มีรายวิชาอยู่แล้ว (วางได้เฉพาะคาบว่าง)',
          };
          continue;
        }

        const extConflict = findExternalConflict(
          draggedTeacherIds,
          dayOfWeek,
          periodNo,
          roomName,
          allSlots
        );
        if (extConflict) {
          result[key] = {
            dayOfWeek,
            periodNo,
            status: 'conflict',
            reason: `${formatTeacherPrefix(extConflict.teacherId, teacherNames)}ติดสอนห้อง ${extConflict.roomName}`,
          };
          continue;
        }

        result[key] = { dayOfWeek, periodNo, status: 'valid-move' };
        continue;
      }

      // 4. Grid slot drag: check dragged teacher(s) at target cell
      const sourceConflictAtTarget = findExternalConflict(
        draggedTeacherIds,
        dayOfWeek,
        periodNo,
        roomName,
        allSlots
      );
      if (sourceConflictAtTarget) {
        result[key] = {
          dayOfWeek,
          periodNo,
          status: 'conflict',
          reason: `${formatTeacherPrefix(sourceConflictAtTarget.teacherId, teacherNames)}ติดสอนห้อง ${sourceConflictAtTarget.roomName}`,
        };
        continue;
      }

      // 5. Empty unlocked target -> valid-move
      if (!targetSlot) {
        result[key] = { dayOfWeek, periodNo, status: 'valid-move' };
        continue;
      }

      // 6. Occupied unlocked target -> check target teacher(s) at source cell
      const targetTeacherIds = getTeacherIds(targetSlot);
      const targetConflictAtSource = findExternalConflict(
        targetTeacherIds,
        dragSource.slot.dayOfWeek,
        dragSource.slot.periodNo,
        roomName,
        allSlots
      );
      if (targetConflictAtSource) {
        const targetLabel = teacherNames?.get(targetConflictAtSource.teacherId)?.trim();
        result[key] = {
          dayOfWeek,
          periodNo,
          status: 'conflict',
          reason: targetLabel
            ? `ครูฝ่ายเป้าหมาย (${targetLabel}) ติดสอนห้อง ${targetConflictAtSource.roomName}`
            : `ครูฝ่ายเป้าหมายติดสอนห้อง ${targetConflictAtSource.roomName}`,
        };
        continue;
      }

      result[key] = { dayOfWeek, periodNo, status: 'valid-swap' };
    }
  }

  return result;
}
