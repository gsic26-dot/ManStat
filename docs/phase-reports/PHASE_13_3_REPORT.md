# รายงานผลการดำเนินงาน Phase 13.3: Thai OBEC Domain Accuracy & CSV Safety (`P1-09`, `P1-10`, `P2-01`, `P2-07`, `P2-08`)

- **วันที่ดำเนินการ:** 29 พฤศจิกายน 2569 (2026-11-29)
- **สถานะ:** เสร็จสมบูรณ์ (ผ่าน `tsc --noEmit`, `eslint src`, Unit Tests **328/328**, และ `next build`)
- **SQL Migration ใหม่:** **0 ไฟล์** (ไม่จำเป็นต้องรัน SQL Migration เพิ่มเติม)
- **สกิลที่ค้นพบและนำมาใช้งาน:** `no-emoji-ui-standard`, `ponytail` (ตรวจไม่พบโฟลเดอร์ `.agents/` ในเวิร์กสเปซ)
- **อ้างอิง Audit:** ปิดประเด็นระดับ **P1 จำนวน 2 รายการ** (`P1-09`, `P1-10`) และ **P2 จำนวน 3 รายการ** (`P2-01`, `P2-07`, `P2-08`) จาก [FULL_SYSTEM_AUDIT_REPORT.md](./FULL_SYSTEM_AUDIT_REPORT.md)

---

## 1. ตารางสรุปการแก้ไข (Before vs. After) ครบทั้ง 5 ประเด็น

| Audit ID | ความรุนแรง | ปัญหาเดิม (Before) | การแก้ไขใน Phase 13.3 (After) | ไฟล์ที่เกี่ยวข้อง |
| :--- | :--- | :--- | :--- | :--- |
| **P1-09** | **HIGH** | 1) `POST /api/admin/timetable/slots` ไม่ตรวจคาบชนฝั่งเซิร์ฟเวอร์ ทำให้บันทึกครูหลัก/ครูร่วมสอนชนคาบได้ 2) `detectTimetableConflicts()` และ `auto-scheduler.ts` ไม่นับตารางปฐมวัย (`อ.1–อ.3`) จึงจัดครูปฐมวัยชนกับ ป.1–ม.3 ได้ 3) `POST /api/admin/timetable/substitutions` ตรวจเฉพาะสอนแทนซ้ำห้อง แต่ไม่ตรวจว่าครูสอนแทนกำลังติดสอนคาบปกติ/ปฐมวัย หรืออยู่ระหว่างลาที่อนุมัติแล้ว | 1) ขยาย `detectTimetableConflicts(slots, kindergartenSchedules)` และสร้าง `checkSlotConflict()` ตรวจครบทั้ง `teacherId`, `coTeacherId`, และ `kindergartenSchedules` (`homeroomTeacherId` + `assistantTeacherId`) พร้อมบังคับใช้ใน `POST /slots` คืน **`409 Conflict`** 2) สร้าง `validateSubstitutionAvailability()` ตรวจทั้งการลาที่อนุมัติแล้ว, คาบสอนปกติ/ร่วมสอน, ปฐมวัย, และสอนแทนซ้ำ ใน `POST /substitutions` คืน **`409 Conflict`** 3) ส่ง `kindergartenSchedules` เข้า `generateAutoSchedule()` และ `ViewTimetable.tsx` | `src/lib/regulations/timetable-utils.ts`, `src/lib/regulations/auto-scheduler.ts`, `src/app/api/admin/timetable/slots/route.ts`, `src/app/api/admin/timetable/substitutions/route.ts`, `src/app/api/admin/timetable/auto-schedule/route.ts`, `src/components/views/ViewTimetable.tsx` |
| **P1-10** | **HIGH** | ใน `calculateTeacherWeeklyLoads()`: 1) นับชั่วโมงปฐมวัยเฉพาะ `homeroomTeacherId` แต่ไม่นับให้ครูผู้ช่วยปฐมวัย (`assistantTeacherId` ได้ 0 ชม.) 2) Hardcode `slot.periodNo === 7` เป็นคาบโฮมรูมแม้ `periodsConfig` กำหนด `isHomeroom: false` 3) ใช้เกณฑ์ `>= 12` ชม./สัปดาห์กับทุกคน รวมทั้งผู้บริหารสถานศึกษา | 1) นับชั่วโมงปฐมวัยให้ทั้ง `homeroomTeacherId` และ `assistantTeacherId` (ป้องกันนับซ้ำหากเป็น ID เดียวกัน) 2) ตัดเงื่อนไข hardcode `slot.periodNo === 7` โดยอิงเฉพาะ `slot.subjectType === 'ประจำชั้น' \|\| Boolean(pCfg?.isHomeroom)` 3) ใช้เกณฑ์ ว 9/2564 สำหรับผู้บริหาร (`ผู้อำนวยการ` / `รองผู้อำนวยการ` / `ผู้บริหาร`) ที่ **`>= 6` ชม./สัปดาห์** และครูผู้สอนที่ **`>= 12` ชม./สัปดาห์** | `src/lib/regulations/timetable-utils.ts` |
| **P2-07** | **MEDIUM** | รายการวันหยุดราชการเริ่มต้นมี **1 พฤษภาคม (วันแรงงานแห่งชาติ)** และวันชดเชย (3 พ.ค. 2570) ซึ่งตามระเบียบราชการไม่ใช่วันหยุดของข้าราชการครูและบุคลากรทางการศึกษา ทำให้หักวันลาผิดพลาด | ลบวันแรงงานแห่งชาติ (`2026-05-01`, `2027-05-01`) และวันหยุดชดเชยวันแรงงาน (`2027-05-03`) ออกจาก `INITIAL_HOLIDAYS` ใน `serverDb.ts` และ `officialHolidays` fallback ใน `SmartLeaveForm.tsx` | `src/lib/db/serverDb.ts`, `src/components/leave/SmartLeaveForm.tsx` |
| **P2-08** | **MEDIUM** | `auto-scheduler.ts` hardcode `VALID_DOUBLE_PAIRS = [[1,2],[2,3],[4,5],[5,6]]` โดยสมมติว่าพักกลางวันหลังคาบ 3 เสมอ หากตั้งค่าพักหลังคาบ 2 หรือคาบ 4 คาบคู่จะคร่อมเวลาพักกลางวัน | สร้างฟังก์ชัน `buildValidDoublePairs(lunchAfterPeriod, maxTeachingPeriod)` ที่คำนวณคู่คาบติดกันแบบไดนามิกโดยไม่คร่อมคาบพักกลางวัน พร้อมส่ง `lunchConfig.afterPeriod` จาก `auto-schedule/route.ts` | `src/lib/regulations/auto-scheduler.ts`, `src/app/api/admin/timetable/auto-schedule/route.ts` |
| **P2-01** | **MEDIUM** | `pa-summary-utils.ts` (และ `academic-deliverables-utils.ts`, `curriculum-audit-utils.ts` ที่นำเข้าไปใช้) ใช้ `escapeCsvCell` แบบพื้นฐานที่ไม่ป้องกัน Excel Formula Injection (`=`, `+`, `-`, `@`, `\t`, `\r`) | ปรับปรุง `escapeCsvCell` ใน `hrExports.ts` ให้ป้องกัน Formula Injection ทั้งกรณีขึ้นต้นตรงและมีช่องว่างนำหน้า (CWE-1236) พร้อม re-export ผ่าน `pa-summary-utils.ts` เพื่อให้ตัวส่งออก CSV ทั้งระบบใช้มาตรฐานเดียวกันและขึ้นต้นด้วย UTF-8 BOM `\uFEFF` | `src/lib/exports/hrExports.ts`, `src/lib/regulations/pa-summary-utils.ts` |

---

## 2. ผลการทดสอบอัตโนมัติและการยืนยันคุณภาพ (Verification Gates)

| Gate | คำสั่งตรวจสอบ | ผลลัพธ์ |
| :--- | :--- | :--- |
| TypeScript Check | `npx tsc --noEmit` | ผ่าน (0 Errors) |
| ESLint | `npm run lint` | ผ่าน (0 Errors, 0 Warnings) |
| Unit Tests | `npm test` (`tsx --test src/**/*.test.ts`) | **ผ่าน 328 / 328 Tests** (+6 เคสใหม่ใน `src/lib/regulations/__tests__/phase-13-3-domain-and-csv.test.ts`) |
| Production Build | `npm run build` (`next build` Turbopack) | ผ่าน (0 Errors) |
