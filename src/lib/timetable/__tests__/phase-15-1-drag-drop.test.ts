import test from 'node:test';
import assert from 'node:assert/strict';
import type { TimetableSlot } from '@/lib/data/timetableTypes';
import { evaluateDropTargetsForSlot } from '@/lib/timetable/drag-drop-utils';

function makeSlot(overrides: Partial<TimetableSlot>): TimetableSlot {
  return {
    id: overrides.id || 'slot-1',
    academicYear: '2569',
    semester: '1',
    roomName: overrides.roomName || 'ป.1',
    dayOfWeek: overrides.dayOfWeek ?? 1,
    periodNo: overrides.periodNo ?? 1,
    subjectName: overrides.subjectName || 'คณิตศาสตร์',
    subjectGroup: 'คณิตศาสตร์',
    subjectType: 'พื้นฐาน',
    teacherId: overrides.teacherId || 'T01',
    coTeacherId: overrides.coTeacherId,
    isLocked: overrides.isLocked ?? false,
  };
}

const TEACHER_NAMES = new Map<string, string>([
  ['T01', 'สมชาย ใจดี'],
  ['T02', 'สมหญิง รักเรียน'],
  ['T03', 'วิชัย เก่งมาก'],
]);

test('Phase 15.1 (1): Empty unlocked target with free teacher evaluates to valid-move and source evaluates to source', () => {
  const sourceSlot = makeSlot({ id: 's1', roomName: 'ป.1', dayOfWeek: 1, periodNo: 1, teacherId: 'T01' });
  const evalMap = evaluateDropTargetsForSlot({
    dragSource: { kind: 'grid-slot', slot: sourceSlot },
    roomName: 'ป.1',
    allSlots: [sourceSlot],
    teacherNames: TEACHER_NAMES,
  });

  assert.equal(evalMap['1-1'].status, 'source');
  assert.equal(evalMap['2-3'].status, 'valid-move');
  assert.equal(evalMap['2-3'].reason, undefined);
});

test('Phase 15.1 (2): Occupied unlocked target with no conflicts on either side evaluates to valid-swap', () => {
  const sourceSlot = makeSlot({ id: 's1', roomName: 'ป.1', dayOfWeek: 1, periodNo: 1, teacherId: 'T01', subjectName: 'คณิตศาสตร์' });
  const targetSlot = makeSlot({ id: 's2', roomName: 'ป.1', dayOfWeek: 1, periodNo: 2, teacherId: 'T02', subjectName: 'ภาษาไทย' });

  const evalMap = evaluateDropTargetsForSlot({
    dragSource: { kind: 'grid-slot', slot: sourceSlot },
    roomName: 'ป.1',
    allSlots: [sourceSlot, targetSlot],
    teacherNames: TEACHER_NAMES,
  });

  assert.equal(evalMap['1-2'].status, 'valid-swap');
});

test('Phase 15.1 (3): Empty target where dragged primary teacher teaches another room evaluates to conflict with room name', () => {
  const sourceSlot = makeSlot({ id: 's1', roomName: 'ป.1', dayOfWeek: 1, periodNo: 1, teacherId: 'T01' });
  const otherRoomSlot = makeSlot({ id: 's-other', roomName: 'ป.3', dayOfWeek: 2, periodNo: 2, teacherId: 'T01' });

  const evalMap = evaluateDropTargetsForSlot({
    dragSource: { kind: 'grid-slot', slot: sourceSlot },
    roomName: 'ป.1',
    allSlots: [sourceSlot, otherRoomSlot],
    teacherNames: TEACHER_NAMES,
  });

  assert.equal(evalMap['2-2'].status, 'conflict');
  assert.ok(evalMap['2-2'].reason?.includes('ป.3'), `Expected room ป.3 in reason, got: ${evalMap['2-2'].reason}`);
});

test('Phase 15.1 (4): Empty target where dragged co-teacher teaches another room evaluates to conflict', () => {
  const sourceSlot = makeSlot({
    id: 's1',
    roomName: 'ป.1',
    dayOfWeek: 1,
    periodNo: 1,
    teacherId: 'T01',
    coTeacherId: 'T03',
  });
  const coBusySlot = makeSlot({
    id: 's-co',
    roomName: 'ม.2',
    dayOfWeek: 3,
    periodNo: 4,
    teacherId: 'T03',
  });

  const evalMap = evaluateDropTargetsForSlot({
    dragSource: { kind: 'grid-slot', slot: sourceSlot },
    roomName: 'ป.1',
    allSlots: [sourceSlot, coBusySlot],
    teacherNames: TEACHER_NAMES,
  });

  assert.equal(evalMap['3-4'].status, 'conflict');
  assert.ok(evalMap['3-4'].reason?.includes('ม.2'), `Expected room ม.2 in reason, got: ${evalMap['3-4'].reason}`);
});

test('Phase 15.1 (5): Occupied target where target teacher would conflict at source slot evaluates to conflict', () => {
  const sourceSlot = makeSlot({ id: 's1', roomName: 'ป.1', dayOfWeek: 1, periodNo: 1, teacherId: 'T01' });
  const targetSlot = makeSlot({ id: 's2', roomName: 'ป.1', dayOfWeek: 2, periodNo: 1, teacherId: 'T02' });
  // T02 is already teaching ม.1 at Day 1 Period 1 (source slot's time!)
  const targetTeacherBusyAtSource = makeSlot({
    id: 's3',
    roomName: 'ม.1',
    dayOfWeek: 1,
    periodNo: 1,
    teacherId: 'T02',
  });

  const evalMap = evaluateDropTargetsForSlot({
    dragSource: { kind: 'grid-slot', slot: sourceSlot },
    roomName: 'ป.1',
    allSlots: [sourceSlot, targetSlot, targetTeacherBusyAtSource],
    teacherNames: TEACHER_NAMES,
  });

  assert.equal(evalMap['2-1'].status, 'conflict');
  assert.ok(evalMap['2-1'].reason?.includes('ม.1'), `Expected room ม.1 in reason, got: ${evalMap['2-1'].reason}`);
  assert.ok(evalMap['2-1'].reason?.includes('ครูฝ่ายเป้าหมาย'), `Expected target-side message, got: ${evalMap['2-1'].reason}`);
});

test('Phase 15.1 (6): Target cell pinned/locked (isLocked: true) evaluates to locked', () => {
  const sourceSlot = makeSlot({ id: 's1', roomName: 'ป.1', dayOfWeek: 1, periodNo: 1, teacherId: 'T01' });
  const lockedTarget = makeSlot({
    id: 's2',
    roomName: 'ป.1',
    dayOfWeek: 4,
    periodNo: 3,
    teacherId: 'T02',
    subjectName: 'ลูกเสือ',
    isLocked: true,
  });

  const evalMap = evaluateDropTargetsForSlot({
    dragSource: { kind: 'grid-slot', slot: sourceSlot },
    roomName: 'ป.1',
    allSlots: [sourceSlot, lockedTarget],
    teacherNames: TEACHER_NAMES,
  });

  assert.equal(evalMap['4-3'].status, 'locked');
  assert.ok(evalMap['4-3'].reason?.includes('ล็อก'), `Expected lock reason, got: ${evalMap['4-3'].reason}`);
});

test('Phase 15.1 (7): Unplaced allocation drag evaluates empty free cell as valid-move and busy/occupied cells as conflict', () => {
  const occupied = makeSlot({ id: 's1', roomName: 'ป.1', dayOfWeek: 1, periodNo: 1, teacherId: 'T02' });
  const otherRoomBusy = makeSlot({ id: 's2', roomName: 'ป.4', dayOfWeek: 1, periodNo: 2, teacherId: 'T01' });

  const evalMap = evaluateDropTargetsForSlot({
    dragSource: {
      kind: 'unplaced',
      allocation: {
        id: 'alloc-1',
        roomName: 'ป.1',
        subjectName: 'วิทยาศาสตร์',
        subjectGroup: 'วิทยาศาสตร์และเทคโนโลยี',
        subjectType: 'พื้นฐาน',
        teacherId: 'T01',
      },
    },
    roomName: 'ป.1',
    allSlots: [occupied, otherRoomBusy],
    teacherNames: TEACHER_NAMES,
  });

  assert.equal(evalMap['1-1'].status, 'conflict');
  assert.equal(evalMap['1-2'].status, 'conflict');
  assert.ok(evalMap['1-2'].reason?.includes('ป.4'));
  assert.equal(evalMap['1-3'].status, 'valid-move');
});
