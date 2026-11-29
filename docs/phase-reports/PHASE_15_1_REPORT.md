# รายงานผลการดำเนินงาน Phase 15.1 — Interactive Drag & Drop Timetable Scheduling with Real-Time Conflict Highlighting

- **โครงการ:** ManStat-Modern (ระบบสารสนเทศบริหารงานบุคคล โรงเรียนชุมชนบ้านตะขบ)
- **วันที่ดำเนินการ:** 2026-11-29
- **ขอบเขต:** เพิ่มระบบลากวาง (Native HTML5 Drag & Drop — ไม่ติดตั้งแพ็กเกจภายนอก) พร้อมตรวจคาบสอนชนแบบเรียลไทม์บนตารางสอน 5×7 (`ViewTimetable.tsx`) + Pure Conflict Evaluator (`drag-drop-utils.ts`) + Unit Tests 7 กรณี — **ZERO new SQL migrations**, **ZERO DB schema changes**, ไม่แตะ `*PrintView.tsx`
- **สกิลที่ค้นพบและนำมาใช้งาน (Skills Discovered & Applied):**
  - `no-emoji-ui-standard` — ใช้ Lucide SVG (`GripVertical`, `Loader2`, `AlertTriangle`) และแถบสถานะจุดสีล้วน (Zero-Emoji 100%)
  - `ponytail` — ใช้ Native HTML5 Drag & Drop และเรียกใช้ API Atomic Swap/Slot เดิม (`/api/admin/timetable/slots/swap`, `/api/admin/timetable/slots`) โดยไม่เพิ่มไลบรารีหรือ Endpoint ซ้ำซ้อน
  - `modern-web-guidance` — ตรวจสอบคู่มือ `drag-and-drop` (`select-none` บนการ์ดลากเพื่อกันการคลุมข้อความใน Safari, แสดง `GripVertical` เป็นตัวจับลากที่ชัดเจน, และรักษาทางเลือกคีย์บอร์ด/คลิกเดิมอย่าง Smart Swap และ Slot Editor ครบถ้วน)

---

## 1. โมดูลประเมินคาบชนแบบเรียลไทม์ (`src/lib/timetable/drag-drop-utils.ts`)
- Export ประเภท `DropTargetStatus` (`'source' | 'valid-move' | 'valid-swap' | 'locked' | 'conflict'`), `DropTargetEvaluation` และ `DragSourceItem` (รองรับทั้งการลากจากตาราง `grid-slot` และจากคิวรอจัด `unplaced`)
- Export ฟังก์ชันบริสุทธิ์ **`evaluateDropTargetsForSlot(...)`** คืนค่า `Record<string, DropTargetEvaluation>` ครบทั้ง 5 วัน × 7 ชั่วโมง (`${dayOfWeek}-${periodNo}`):
  - ตรวจสอบทั้ง **ครูผู้สอนหลัก (`teacherId`)** และ **ครูร่วมสอน (`coTeacherId`)** ข้ามทุกห้องเรียนในภาคเรียนเดียวกัน
  - ละเว้นคาบต้นทาง/ปลายทางของห้องปัจจุบันเองขณะประเมินสลับคาบ เพื่อไม่ให้ครูชนกับตัวเอง
  - แจ้งเหตุผลภาษาไทยกระชับเมื่อชน เช่น `ครู...ติดสอนห้อง ป.3` หรือ `ครูฝ่ายเป้าหมาย (...) ติดสอนห้อง ม.1` หรือ `คาบ "..." ถูกล็อกอยู่`

---

## 2. Interactive Drag & Drop UI ใน `src/components/views/ViewTimetable.tsx`
- **Permission & Lock Guards เข้มงวด:** เปิดให้ลากได้เฉพาะเมื่อ `canManage` (`ฝ่ายบริหารวิชาการ / Admin / Superuser` และภาคเรียนไม่ถูกล็อก `!isMasterLocked`) และคาบนั้นไม่ถูกปักหมุดล็อก (`!slot.isLocked`) และไม่อยู่ในโหมด Smart Swap เดิม
- **Real-Time Visual Feedback (Light & Dark Mode):**
  - แสดงไอคอน `GripVertical` และเคอร์เซอร์ `cursor-grab active:cursor-grabbing select-none` บนการ์ดที่ลากได้
  - ขณะกำลังลาก แสดงแถบ Legend สถานะเหนือตาราง 5×7 (`เขียว: ว่าง — วางได้ทันที`, `ฟ้า: สลับชั่วโมงได้`, `แดง: ครูติดสอนชน / คาบล็อก`) และแสดงสปินเนอร์ขณะบันทึก
  - ไฮไลต์ทุกช่องตามผลประเมินสด: `'source'` จางพร้อมขอบประ, `'valid-move'` ขอบ/พื้นเขียวมรกต, `'valid-swap'` ขอบ/พื้นฟ้า, `'conflict'`/`'locked'` พื้นแดงจาง `cursor-not-allowed` พร้อมปฏิเสธ `dropEffect = 'none'` และแสดงป้ายเหตุผลภาษาไทยเมื่อชี้เมาส์/ลากผ่าน
- **รองรับการลากจาก Unplaced Queue:** การ์ดในคิวรอจัดของห้องปัจจุบันสามารถลากไปวางลงช่องว่างสีเขียวบนตารางได้ทันที
- **เชื่อมต่อ Backend เดิมอย่างปลอดภัย:** เรียก `POST /api/admin/timetable/slots/swap` (ย้าย/สลับคาบแบบ Atomic) และ `POST /api/admin/timetable/slots` (วางจากคิวรอจัด) พร้อมจัดการ Error `409`/`423` ด้วย Inline Notice Banner (ไม่ใช้ `window.alert`) และคงพฤติกรรมคลิกเดิม (แก้ไขคาบ, ปักหมุดล็อก, Smart Swap, Auto-Scheduler, พิมพ์ A4) ครบ 100%

---

## 3. Unit Tests & ผลการตรวจสอบคุณภาพ (`src/lib/timetable/__tests__/phase-15-1-drag-drop.test.ts`)
เพิ่มชุดทดสอบ 7 กรณีครอบคลุม:
1. ช่องว่างครูว่าง → `'valid-move'` และช่องต้นทาง → `'source'`
2. ช่องมีวิชาแต่ไม่ชนทั้งสองฝั่ง → `'valid-swap'`
3. ช่องว่างที่ครูหลักติดสอนห้องอื่น → `'conflict'` (ระบุชื่อห้องใน `reason`)
4. ช่องว่างที่ **ครูร่วมสอน (Co-Teacher)** ติดสอนห้องอื่น → `'conflict'`
5. ช่องมีวิชาที่ครูฝ่ายเป้าหมายจะชนเมื่อย้ายกลับช่องต้นทาง → `'conflict'`
6. ช่องปลายทางที่ปักหมุดล็อก (`isLocked: true`) → `'locked'`
7. การลากการ์ดจาก Unplaced Queue → ช่องว่างครูว่างเป็น `'valid-move'`, ช่องมีวิชาหรือครูติดสอนเป็น `'conflict'`

| การตรวจสอบ | คำสั่ง | ผลลัพธ์ |
| :--- | :--- | :--- |
| TypeScript Strict Check | `npx tsc --noEmit` | ผ่าน (0 errors) |
| ESLint Check | `npm run lint` | ผ่าน (0 errors) |
| Unit & Regression Tests | `npm test` | ผ่านครบ **341 / 341 tests** (100 suites, 0 failed) |
| Production Build | `npm run build` | ผ่าน (Next.js 16.4.6 Turbopack compiled cleanly) |
