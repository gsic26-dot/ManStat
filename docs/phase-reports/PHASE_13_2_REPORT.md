# รายงานผลการดำเนินงาน Phase 13.2: Data Integrity, Timetable Lock (`423 Locked`), Atomic DB RPCs, Leave Concurrency, Schema Sync & `Asia/Bangkok` (UTC+7) Standardization (`Migration 024`)

- **วันที่ดำเนินการ:** 29 พฤศจิกายน 2569 (2026-11-29)
- **สถานะ:** เสร็จสมบูรณ์ (ผ่าน `tsc --noEmit`, `eslint src`, Unit Tests **322/322**, และ `next build`)
- **อ้างอิง Audit:** ปิดช่องโหว่ระดับ **P0 ที่เหลือทั้งหมด 4 รายการ** (`P0-05`, `P0-06`, `P0-07`, `P0-08`), **P1 จำนวน 2 รายการ** (`P1-07`, `P1-08`) และ **P2 จำนวน 1 รายการ** (`P2-06`) จาก [FULL_SYSTEM_AUDIT_REPORT.md](./FULL_SYSTEM_AUDIT_REPORT.md)

---

## 1. ตารางสรุปการแก้ไข (Before vs. After) ครบทั้ง 7 รายการ

| Audit ID | ความรุนแรง | ปัญหาเดิม (Before) | การแก้ไขใน Phase 13.2 (After) | ไฟล์ที่เกี่ยวข้อง |
| :--- | :--- | :--- | :--- | :--- |
| **P0-05** | **CRITICAL** | เมื่อ `isSupabaseConfigured()` เป็นจริงแต่ query ล้มเหลว ระบบกลืน Error แล้วตกลงไปเก็บข้อมูลใน RAM (`inMemoryPerformanceEvaluations`) หรืออ่านไฟล์ JSON เก่าพร้อมส่ง HTTP 200 ทำให้ข้อมูลหายเงียบใน Production และ `verifyVercelConfiguration()` เช็กเฉพาะ `process.env.VERCEL` | บังคับ `throw error` ทันทีเมื่อ Supabase คืน Error ใน `dbGetWorkloads`, `dbGetPerformanceEvaluation`, `dbGetPerformanceEvaluationsForRound`, `dbSavePerformanceEvaluation` และขยาย `verifyVercelConfiguration()` ให้ครอบคลุม `process.env.NODE_ENV === 'production'` ด้วย | `src/lib/db/serverDb.ts` |
| **P0-06** | **CRITICAL** | การล็อกตารางสอน (`423 Locked`) ถูกบายพาสได้ถึง 5 จุด: `DELETE /slots`, `PATCH /slots`, `DELETE /allocations`, `DELETE /kindergarten` ไม่ได้เช็กล็อก และ `POST /settings` เมื่อส่ง `toggleLockOnly: true` ยังนำ `periodsConfig` / `lunchConfig` / `footerNote` ที่แนบมาไปเขียนทับได้ | เพิ่ม DB lookup (`dbGetTimetableSlotById`, `dbGetTimetableAllocationById`, `dbGetKindergartenScheduleById`) และตรวจ `dbIsTimetableLocked()` คืน `423 Locked` ครบทั้ง 4 จุด และใช้ `buildTimetableSettingsPayload()` ล็อกไม่ให้แก้ฟิลด์อื่นเมื่อ `toggleLockOnly: true` | `src/lib/db/serverDb.ts`, `src/lib/utils/integrityHelpers.ts`, `src/app/api/admin/timetable/{slots,allocations,kindergarten,settings}/route.ts` |
| **P0-07** | **CRITICAL** | `dbReplaceTimetableSlotsForRooms()` ลบข้อมูลเดิมก่อนแล้วค่อย insert ใหม่โดยไม่มี Transaction หาก insert ล้มเหลวตารางสอนทั้งห้องจะหายถาวร และ `dbSwapTimetableSlots()` ทำ 2 `UPDATE` แยกกันเสี่ยงข้อมูลชนกันครึ่งทาง | สร้าง PostgreSQL Atomic RPC 2 ตัวใน **Migration 024**: `rpc_replace_timetable_slots_for_rooms` และ `rpc_swap_timetable_slots` (ทำงานใน Transaction เดียวและ Rollback อัตโนมัติหากผิดพลาด) พร้อมเรียกผ่าน `supabase.rpc(...)` ใน `serverDb.ts` | `supabase/migrations/024_phase13_2_atomic_rpc_and_schema_sync.sql`, `src/lib/db/serverDb.ts` |
| **P0-08** | **CRITICAL** | 1) สร้าง Leave ID ด้วย `leaves.length + 1` เสี่ยงชนกันเมื่อยื่นพร้อมกันหรือหลังลบข้อมูล 2) การอนุมัติ/ปฏิเสธใบลาไม่มี Optimistic Status Guard จึงกดอนุมัติซ้ำหรือเขียนทับสถานะเดิมได้ 3) โหลดวันหยุดราชการล้มเหลวแล้วกลืน Error คืน `[]` ทำให้นับวันลาผิดระเบียบ | 1) ใช้ `generateSafeLeaveId()` (`LEV-{BE}-{8-char-UUID}`) 2) ใช้ `validateLeaveStatusTransition()` คืน `409 Conflict` เมื่อสถานะซ้ำหรือผิดลำดับ 3) หากโหลดวันหยุดล้มเหลวให้คืน `503 Service Unavailable` ทันที | `src/lib/utils/integrityHelpers.ts`, `src/app/api/admin/leave/route.ts` |
| **P1-07** | **HIGH** | 1) `dbDeleteHoliday(id)` ลบด้วยคอลัมน์ `id` เพียงอย่างเดียว แต่ UI ส่ง `YYYY-MM-DD` ทำให้ลบวันหยุดไม่สำเร็จ 2) `CHECK constraint` ของ `subject_type` ใน `timetable_allocations` และ `timetable_slots` ยังไม่มีค่า `'ประสบการณ์ปฐมวัย'` | 1) ปรับ `dbDeleteHoliday(id)` ให้ตรวจรูปแบบ `YYYY-MM-DD` แล้วลบด้วย `holiday_date` (มิฉะนั้นลบด้วย `id`) 2) ปรับปรุง `CHECK constraint` ใน **Migration 024** แบบ idempotent ให้รองรับ `'ประสบการณ์ปฐมวัย'` ทั้งสองตาราง | `src/lib/db/serverDb.ts`, `supabase/migrations/024_phase13_2_atomic_rpc_and_schema_sync.sql` |
| **P1-08** | **HIGH** | ใช้ `new Date().toISOString().split('T')[0]` และ `getMonth()/getDate()` ในหลายจุด ซึ่งบนเซิร์ฟเวอร์ UTC (Vercel) ช่วงเวลา 00:00–06:59 น. เวลาไทย (17:00–23:59 UTC) วันที่จะถอยหลัง 1 วัน กระทบวันเกษียณ วันต่อใบอนุญาต ภาคเรียน และวันยื่นใบลา | สร้าง `src/lib/utils/bangkokDate.ts` (`formatDateBangkok`, `getBangkokDateParts`, `parseIsoDateParts`, `toIsoDateFromParts`, `resolveDateParts`, `datePartsToUtcMs`) และนำไปใช้มาตรฐานเดียวกันในทุกโมดูลวันที่และระเบียบราชการ | `src/lib/utils/bangkokDate.ts`, `src/lib/regulations/{fiscal-and-retirement,khurusapha-and-pa,timetable-utils}.ts`, `src/app/api/admin/leave/route.ts`, `src/components/ui/ThaiDatePicker.tsx`, `src/app/admin/page.tsx` |
| **P2-06** | **MEDIUM** | `POST /api/admin/timetable/allocations/batch` วนลูป upsert ทีละรายการ (N+1 queries) และหากรายการกลางทางผิดพลาด ข้อมูลจะถูกบันทึกไปเพียงบางส่วน (Partial Commit) | ตรวจสอบความถูกต้องของทุกรายการก่อน แล้วส่งบันทึกแบบ Atomic Bulk Upsert ครั้งเดียวผ่าน `dbUpsertTimetableAllocationsBatch()` | `src/lib/db/serverDb.ts`, `src/app/api/admin/timetable/allocations/batch/route.ts` |

---

## 2. สรุป Migration 024 (`supabase/migrations/024_phase13_2_atomic_rpc_and_schema_sync.sql`)

ไฟล์ Migration 024 ออกแบบเป็น **Idempotent SQL** (สามารถรันซ้ำใน Supabase SQL Editor ได้อย่างปลอดภัย) ประกอบด้วย:
1. **Schema Drift Sync (`P1-07`):** อัปเดต `CHECK constraint` ของคอลัมน์ `subject_type` ในตาราง `public.timetable_allocations` และ `public.timetable_slots` ให้รองรับ `'ประสบการณ์ปฐมวัย'`
2. **Atomic RPC `public.rpc_replace_timetable_slots_for_rooms` (`P0-07`):** ลบคาบเดิมเฉพาะห้องที่ระบุแล้ว insert ชุดใหม่ภายใน PostgreSQL Transaction เดียว (Rollback อัตโนมัติหากผิดพลาด)
3. **Atomic RPC `public.rpc_swap_timetable_slots` (`P0-07`):** สลับตำแหน่ง `(day_of_week, period)` หรือย้ายคาบอย่างปลอดภัยใน Transaction เดียวโดยไม่ติด Unique Constraint ชั่วคราว
4. **สิทธิ์การใช้งาน (Least Privilege):** `REVOKE ALL` จาก `PUBLIC`, `anon`, `authenticated` และ `GRANT EXECUTE` เฉพาะ `service_role` พร้อม `NOTIFY pgrst, 'reload schema'`

---

## 3. ผลการทดสอบอัตโนมัติและการยืนยันคุณภาพ (Verification Gates)

| Gate | คำสั่งตรวจสอบ | ผลลัพธ์ |
| :--- | :--- | :--- |
| TypeScript Check | `npx tsc --noEmit` | ผ่าน (0 Errors) |
| ESLint | `npm run lint` | ผ่าน (0 Errors, 0 Warnings) |
| Unit Tests | `npm test` (`tsx --test src/**/*.test.ts`) | **ผ่าน 322 / 322 Tests** (เพิ่มชุดทดสอบใหม่ 7 เคสใน `src/lib/utils/__tests__/bangkok-date-and-integrity.test.ts`) |
| Production Build | `npm run build` (`next build` Turbopack) | ผ่าน (0 Errors) |
