# รายงานการตรวจสอบระบบเชิงลึกทั้งระบบ (Full-System Audit Report — ManStat-Modern)

**วันที่ตรวจสอบ:** 2026-11-29  
**โหมดการตรวจสอบ:** **STRICT READ-ONLY MODE** (ไม่มีการแก้ไขซอร์สโค้ด, SQL Migration หรือ Unit Test ใดๆ)  
**ขอบเขต:** ตรวจสอบครบทั้ง 6 เสาหลัก (Security/Auth/RBAC, Data Integrity/DB/Timezone, Thai Government Regulations, React/Performance, UI/UX/Print CSS, Dead Code/Dependencies/Test Gaps)

---

## 0. สกิลที่ค้นพบและนำมาใช้งาน (Skills Discovered & Applied)
- **`no-emoji-ui-standard`** (`C:\Users\sic26\.gemini\config\skills\no-emoji-ui-standard\SKILL.md`): ใช้ตรวจสอบการปฏิบัติตามมาตรฐาน Zero-Emoji ทั่วทั้งซอร์สโค้ด (`src/**`)
- **`ponytail`** (`C:\Users\sic26\.gemini\config\skills\ponytail\SKILL.md`): ใช้ประเมินแนวทางแก้ไขที่กระชับ ตรงจุดต้นเหตุ และไม่เพิ่มความซับซ้อนเกินจำเป็นในแผน Remediation Roadmap
- *(ตรวจสอบ `.agents/` ใน Workspace `D:\ManStat-Modern` แล้ว: ไม่พบโฟลเดอร์ `.agents/` เพิ่มเติม)*

---

## 1. สรุปภาพรวมสุขภาพระบบ (Executive Health Score & Diagnostic Baseline)

### 1.1 ผลการรันเครื่องมือวินิจฉัยจริง (Baseline Diagnostics)
| เครื่องมือตรวจสอบ | ผลลัพธ์ | รายละเอียด |
| :--- | :---: | :--- |
| **`npx tsc --noEmit`** | **ผ่าน (Exit 0)** | 0 TypeScript errors |
| **`npm run lint`** | **ผ่าน (Exit 0)** | 0 ESLint errors / 0 warnings |
| **`npm test`** | **ผ่าน (Exit 0)** | **304 / 304 tests ผ่านทั้งหมด** (95 suites, 0 failed) |
| **`npm audit --omit=dev`** | **พบช่องโหว่ (Exit 1)** | **4 vulnerabilities (2 High, 2 Moderate)**: `xlsx` (Prototype Pollution + ReDoS, ไม่มี patch) และ `serialize-javascript <=7.1.2` (RCE/DoS/XSS ผ่าน `thai-address-database -> mocha`) |

### 1.2 สรุปจำนวนประเด็นแยกตามระดับความรุนแรง (รวม 39 ประเด็น)
- **P0 — Critical / อันตรายต้องแก้ทันที:** **8 ประเด็น** (Auth Bypass สู่สิทธิ์ Superuser, Hardcoded Backdoor/Plaintext Password, แก้ผลประเมินโดยไม่ต้อง Login, RLS ตารางเงินเดือนเปิดกว้าง, Silent Fallback สู่ RAM/JSON, ช่องโหว่ข้ามล็อกตารางสอน 5 จุด, ลบแล้วแทรกแบบไม่ Atomic เสี่ยงตารางหาย, ID Collision + Race Condition ใบลา)
- **P1 — High / บั๊กสำคัญกระทบการใช้งานจริงหรือระเบียบราชการ:** **13 ประเด็น** (HMAC Fallback Secret, API อ่านข้อมูล PII โดยไม่ Login, Mass Assignment คะแนนผู้บังคับบัญชา, Storage Bucket อ่านใบรับรองแพทย์/ลายเซ็นข้ามคน, PostgREST `.or()` Injection, ช่องโหว่ `npm audit`, Schema Drift, Timezone UTC+7 Off-by-One, ช่องโหว่ Conflict Detection/สอนแทน/ปฐมวัย, เกณฑ์ ว 9/2564, กดอนุมัติลาแล้ว error เงียบ, Print CSS ทับซ้อน, N+1 Query + 0% Test Coverage ใน Auth/DB/API)
- **P2 — Medium / ประสิทธิภาพ, UX และความเสี่ยงระยะยาว:** **12 ประเด็น** (CSV Formula Injection, Mass Assignment แก้ไขใบลา, ยกระดับสิทธิ์เป็น Superuser, API ภายในไม่ตรวจ Auth, Rate Limit ใน RAM, Batch/Rollover ไม่ Atomic, วันหยุดราชการ 1 พ.ค./หยุดที่ปี 2570, Auto-Scheduler ล็อกพักเที่ยงหลังคาบ 3, Modal Close Lock หลุด 10 จุด, ขาด `!res.ok` + `.catch(() => {})` เงียบ, Redundant Fetches + ไฟล์ UI ใหญ่เกิน 5,600 บรรทัด, Dead Code 24 ฟังก์ชันใน `queries.ts`)
- **P3 — Low / Tech Debt และข้อเสนอแนะ:** **6 ประเด็น**

> **คะแนนสุขภาพระบบปัจจุบัน (Production Readiness):**
> - **ด้านฟังก์ชันและ Type/Build Hygiene:** ดีมาก (`tsc` / `lint` / 304 unit tests ผ่าน 100%, ปลอด Emoji 100%, ปลอด `window.alert/confirm` 100%)
> - **ด้านความปลอดภัยระดับ Production (Security & Data Durability):** **ต้องเร่งแก้ไขกลุ่ม P0 ก่อนเปิดใช้งานจริงบนอินเทอร์เน็ตสาธารณะ** (โดยเฉพาะ Auth Bypass `mst_*`, Hardcoded Backdoor Password, `POST /api/admin/evaluations`, และ Supabase RLS ใน Migration `004`)

---

## 2. ตารางสรุปรายการตรวจพบทั้งหมด (Master Findings Table)

| ID | ระดับ | หมวดหมู่ | ไฟล์และบรรทัด (`file:line`) | อาการ / ความเสี่ยง | แนวทางแก้ไขที่แนะนำ |
| :---: | :---: | :--- | :--- | :--- | :--- |
| **P0-01** | **P0** | Security / Auth | `src/lib/auth/sessionCookie.ts:283-317`, `src/lib/auth/serverAuth.ts:55,80-95`, `src/app/api/auth/me/route.ts:43,52-66` | **Auth Bypass สู่ Superuser:** โทเคน `mst_*` ผ่านการตรวจสอบโดยไม่เช็กลายเซ็น แล้ว Fallback ไปอ่านคุกกี้ `manstat_user_id` ที่ปลอมได้ (เช่น `EXE-001`) | ลบสาขา legacy `mst_*` ใน `verifySessionToken()`, ห้าม Fallback ไปใช้ `cookieUserId` และลบค่าเริ่มต้น `EXE-001` |
| **P0-02** | **P0** | Security / Auth | `src/app/api/auth/login/route.ts:87-96,142-151` | **Hardcoded Backdoor & Plaintext Password:** มีรหัส Superuser ตายตัว (`admin`/`123456`/`44123130114`) และบัญชีครูทุกคนใช้รหัสกลาง (`123456`, `password`) โดยไม่มีการ Hash | ลบรหัสผ่าน Hardcode ทั้งหมด เปลี่ยนไปใช้ Supabase Auth หรือเก็บ Password Hash แบบ Salted Argon2id/scrypt + `timingSafeEqual` |
| **P0-03** | **P0** | Security / RBAC | `src/app/api/admin/evaluations/route.ts:293-312,410-469,528-545` | **Unauthenticated/IDOR Overwrite:** `POST` ไม่เช็ก `if (!sessionUser)` และ `if/else if` ของ `action` ไม่มีสาขา `else` ส่ง `action` แปลกๆ เขียนทับผลประเมินใครก็ได้โดยไม่ต้อง Login | บังคับ `if (!sessionUser) return 401` ด้านบนสุด และเพิ่ม `else return 400` สำหรับ `action` ที่ไม่รู้จัก |
| **P0-04** | **P0** | Security / RLS | `supabase/migrations/004_academic_and_fiscal_split.sql:638-712` | **RLS เปิดกว้าง:** `salary_promotion_records`, `academic_years`, `student_census_snapshots`, `fiscal_periods` ใช้ `FOR ALL TO authenticated USING (true) WITH CHECK (true)` | จำกัดสิทธิ์เขียนและอ่านข้อมูลเงินเดือนด้วย `public.fn_is_admin_or_director()` (หรืออ่านเฉพาะของตนเอง) และตรวจสิทธิ์ใน RPC |
| **P0-05** | **P0** | Data Integrity | `src/lib/db/serverDb.ts:3175-3317, 2134-2545, 1080-1086, 286-327` | **Silent Fallback สู่ RAM/JSON:** เมื่อ Supabase error ชั่วคราว จะกลืน error แล้วเขียนลง RAM (`inMemoryPerformanceEvaluations`) หรืออ่าน JSON เก่า ส่งคืน HTTP 200 แต่ข้อมูลหายเมื่อ Cold Start | เมื่อ `isSupabaseConfigured()` เป็นจริง ห้าม fallback ลง RAM/JSON ให้ throw error เพื่อแจ้งเตือนจริง และคุม `NODE_ENV === 'production'` ไม่ใช่แค่ `VERCEL` |
| **P0-06** | **P0** | Domain / Lock | `src/app/api/admin/timetable/slots/route.ts:99-174`, `allocations/route.ts:84-115`, `kindergarten/route.ts:85-116`, `settings/route.ts:40-91` | **ข้ามล็อกตารางสอน (`423 Locked`) 5 จุด:** `DELETE/PATCH` คาบเรียน, `DELETE` แผนการสอน/ปฐมวัย ไม่เช็ก `dbIsTimetableLocked()` และ `settings` ส่ง `toggleLockOnly: true` แนบ `periodsConfig` แก้เวลาเรียนขณะล็อกได้ | เพิ่ม `dbIsTimetableLocked()` ทุก endpoint ลบ/แก้ไข และใน `settings/route.ts` เมื่อ `toggleLockOnly: true` ให้อัปเดตเฉพาะฟิลด์ `isLocked` เท่านั้น |
| **P0-07** | **P0** | Data Integrity | `src/lib/db/serverDb.ts:3729-3785, 3799-3886` | **Non-Atomic Delete-Then-Insert:** `dbReplaceTimetableSlotsForRooms` และ `dbSwapTimetableSlots` สั่ง `.delete()` แยก request กับ `.upsert()` หาก upsert ล้มเหลว คาบเรียนเดิมจะถูกลบหายถาวร | ย้ายไปทำใน PostgreSQL RPC Transaction (`BEGIN ... COMMIT`) |
| **P0-08** | **P0** | Data Integrity | `src/app/api/admin/leave/route.ts:68,89-168,223-224` | **Leave ID Collision & Race Condition:** สร้าง ID จาก `currentRequests.length + 1` แล้ว upsert (ชนกันเมื่อยื่นพร้อมกันหรือหลังลบใบลา = เขียนทับใบลาคนอื่น) + ไม่ล็อกสถานะขณะอนุมัติ + กลืน error วันหยุด | ใช้ `crypto.randomUUID()` เป็น ID, ตรวจสถานะก่อนอัปเดต (Optimistic Lock) และห้ามกลืน error ตอนโหลดวันหยุด |
| **P1-01** | **P1** | Security / Auth | `src/lib/auth/sessionCookie.ts:93-102` | **Hardcoded HMAC Secret Fallback:** มีรหัสลับตายตัว `'manstat-obec-hmac-secret-key-30030099'` และนำ `SUPABASE_SERVICE_ROLE_KEY` มาใช้เซ็นคุกกี้ | บังคับตั้ง `SESSION_SECRET` แยกต่างหาก และ throw error ใน Production หากไม่ได้ตั้งค่า |
| **P1-02** | **P1** | Security / PII | `src/app/api/admin/staff/route.ts:10-35`, `board/route.ts:52,65-84`, `leave/route.ts:22-50` | **Unauthenticated PII Read:** เรียก `GET` ได้โดยไม่ต้อง Login เปิดเผยรายชื่อ อีเมล วันเกิด ที่อยู่ ประวัติการลา และ **เบอร์โทรไม่ Mask ของกรรมการสถานศึกษา** | บังคับ `getSessionUser()` คืน `401` ใน `/api/admin/*` GET ทุกเส้น |
| **P1-03** | **P1** | Security / RBAC | `src/app/api/admin/evaluations/route.ts:482-490,528-545`, `007_create_performance_evaluations.sql:85,125-144` | **Mass Assignment คะแนนประเมิน:** ครูส่ง `supervisorScores`/`supervisorComment` แนบมากับ `save_self` แล้วถูกบันทึกทับจริง + RLS เชื่อ `user_metadata` ซึ่งผู้ใช้แก้เองได้ | ล็อกไม่ให้ non-manager เขียนฟิลด์ `supervisor_*` และเปลี่ยน RLS ไปเช็ก `app_metadata` |
| **P1-04** | **P1** | Security / Storage | `supabase/migrations/001_init_manstat_schema.sql:474-481`, `002_storage_buckets.sql:16-23` | **Storage Policy เปิดกว้าง:** ผู้ใช้ `authenticated` ทุกคนอ่านไฟล์ใน `leave-documents` (ใบรับรองแพทย์) และ `signatures` (ลายเซ็นดิจิทัล) ของคนอื่นได้ | จำกัด RLS ของ `storage.objects` ตามโฟลเดอร์เจ้าของไฟล์หรือ `fn_is_admin_or_director()` |
| **P1-05** | **P1** | Security / Injection | `src/app/verify/leave/[docNo]/page.tsx:102` | **PostgREST `.or()` Filter Injection:** แทรก `decodedDocNo` ลงสตริง `.or(...)` โดยตรง เสี่ยงถูกแทรกเงื่อนไข query แปลกปลอม | Validate `decodedDocNo` ด้วย allowlist regex หรือแยกเรียก `.eq()` 2 ครั้งแทน `.or()` |
| **P1-06** | **P1** | Dependencies | `package.json` / `package-lock.json` (`npm audit`) | **4 ช่องโหว่ใน Dependencies (2 High, 2 Moderate):** `xlsx` (Prototype Pollution & ReDoS ไม่มี fix) และ `serialize-javascript <=7.1.2` (ผ่าน `thai-address-database -> mocha`) | เปลี่ยน `xlsx` เป็น `exceljs` หรือ CSV pure helper และแยกข้อมูลที่อยู่ไทยเป็น static JSON แทน `thai-address-database` |
| **P1-07** | **P1** | Data / Schema Drift | `src/lib/db/serverDb.ts:663,877-980,1553-1690`, `001` & `018` vs `020` | **Schema Drift:** `dbDeleteHoliday(id)` ใช้ `.eq('holiday_date', id)` (ลบไม่สำเร็จเมื่อส่ง `id`), ตาราง `holidays`/`leave_requests`/`audit_logs` ไม่ตรง `001`, ขาด Base DDL 10 ตาราง, `018` ไม่รับ `'ประสบการณ์ปฐมวัย'` | แก้ `dbDeleteHoliday` ให้รองรับ `id` หรือ `holiday_date`, อัปเดต CHECK constraint `018`, และสร้าง baseline DDL migration ที่ครบถ้วน |
| **P1-08** | **P1** | Timezone / Date | `fiscal-and-retirement.ts:42-68,131,161,193`, `khurusapha-and-pa.ts:81,109`, `timetable-utils.ts:459-473`, `leave/route.ts:191`, `ThaiDatePicker.tsx:235`, `admin/page.tsx:549,876,919` | **Timezone Off-by-One (UTC vs UTC+7):** `setHours(0,0,0,0)` + `toISOString()` เลื่อนวันถอยหลัง 1 วันเสมอในไทย และ `new Date().toISOString().split('T')[0]` ผิดวันช่วง 00:00–06:59 น. | ใช้ `formatLocalDateBangkok()` และ UTC integer date parsing ทุกจุดแทน `toISOString().split('T')[0]` |
| **P1-09** | **P1** | Domain / Timetable | `slots/route.ts:15-97`, `timetable-utils.ts:243-309`, `auto-scheduler.ts:173-350`, `substitutions/route.ts:52-68` | **ช่องโหว่ตรวจคาบชนและสอนแทน:** `POST /slots` ไม่เช็กคาบชนฝั่ง Server, ครูปฐมวัยไม่ถูกตรวจคาบชนกับ ป.1–ม.3, และ `substitutions` ไม่ตรวจว่าครูสอนแทนติดสอนคาบปกติหรือลาอยู่หรือไม่ | เพิ่ม server-side conflict guard ใน `POST /slots` และ `POST /substitutions` และนำ `kindergartenSchedules` เข้าสู่ตัวตรวจคาบชน |
| **P1-10** | **P1** | Domain / ว 9/2564 | `src/lib/regulations/timetable-utils.ts:372-378,408-417,426` | **เกณฑ์ ว 9/2564 คลาดเคลื่อน 3 จุด:** ครูผู้ช่วยปฐมวัยได้ 0 ชม., คาบ 7 ถูกบังคับเป็นประจำชั้นแม้ตั้ง `isHomeroom: false`, และผอ.ถูกตรวจ `>= 12` แทน `>= 6` | รวม `assistantTeacherId` ในชั่วโมงปฐมวัย, ยกเลิก hardcode `periodNo === 7`, และใช้เกณฑ์ `6` ชม. สำหรับผู้บริหาร |
| **P1-11** | **P1** | React / UX | `src/components/views/ViewLeaveRequests.tsx:132-230` | **กลืน Error เมื่ออนุมัติ/ไม่อนุมัติใบลา:** `if (!res.ok) return;` และ `catch { // ignore }` ทำให้ผู้บริหารไม่รู้ว่าการอนุมัติล้มเหลว | แสดง Error Notice Banner / Toast เมื่อคำขอ API ล้มเหลว |
| **P1-12** | **P1** | Print CSS | `EvaluationA4PrintDocument.tsx:197`, `globals.css:154-158`, `ViewOfficialReports.tsx:483-523`, `*PrintView.tsx` | **Print CSS ชนกัน:** `EvaluationA4PrintDocument` เมื่อเปิดเป็น Modal จะพิมพ์หน้า Workspace ด้านหลังติดออกมาด้วย + `@page landscape/portrait` ชนกัน | ซ่อนพื้นหลังด้วย `print:hidden` หรือ `@media print` scoping และใช้ `@page` แยกเฉพาะตอนเปิดโหมดพิมพ์ |
| **P1-13** | **P1** | Perf & Test Gaps | `src/lib/db/serverDb.ts:1211-1223,1374-1390,3148-3162,4086-4097`, `src/app/api/**` | **N+1 Queries & 0% API/Auth/DB Tests:** วนลูป `await supabase.upsert()` ทีละแถวใน 4 ฟังก์ชัน + `serverAuth.ts`, `serverDb.ts`, และ 34/35 API routes ยังไม่มี Unit Test | เปลี่ยนเป็น batch `.upsert([...])` / `.in()` และเพิ่ม Test Suite สำหรับ Auth, RBAC, และ Leave/Timetable APIs |
| **P2-01** | **P2** | Security / CSV | `pa-summary-utils.ts:364-370`, `academic-deliverables-utils.ts:22`, `curriculum-audit-utils.ts:22` | **CSV Formula Injection (CWE-1236):** ไม่ป้องกันเซลล์ที่ขึ้นต้นด้วย `=`, `+`, `-`, `@` ใน 4 จาก 6 ตัวส่งออก CSV | ใช้ `escapeCsvCell` จาก `src/lib/exports/hrExports.ts:59-88` ร่วมกันทั้งระบบ |
| **P2-02** | **P2** | Security / API | `src/app/api/admin/leave/route.ts:153-159` | **Mass Assignment ใบลา:** `{ ...existing, ...body }` ทำให้ครูแก้ฟิลด์ `teacherId`, `docNo`, `supervisorRemark`, `directorRemark` บนใบลา `pending` ของตนเองได้ | เลือกเฉพาะฟิลด์ที่อนุญาต (Allowlist) สำหรับการแก้ไขโดย non-admin |
| **P2-03** | **P2** | Security / RBAC | `src/app/api/admin/staff/route.ts:40,81,100-101` | **Vertical Privilege Escalation:** `hr_admin`/`director` ตั้งค่า `accessLevel: 'Superuser'` ให้ตนเองหรือผู้อื่นได้ | จำกัดการตั้งหรือแก้สิทธิ์ `Superuser` เฉพาะผู้ที่มี `role === 'superuser'` |
| **P2-04** | **P2** | Security / API | `feedback/route.ts:9-84`, `academic/route.ts:28-78`, `scout/route.ts:9-27`, `workload/route.ts:9-27` | **API ภายในไม่ตรวจ Session:** อ่านข้อมูลภายในได้โดยไม่ Login และ `/api/feedback POST` ถูกสแปม/ปลอมชื่อผู้ส่งได้ | เพิ่ม `getSessionUser()` บนทุกเส้น |
| **P2-05** | **P2** | Security / Auth | `api/auth/login/route.ts:12,36-43,64-68`, `src/middleware.ts:125-129` | **Rate Limit ใน RAM & `user_metadata`:** Rate limit หลุดเมื่อ cold start + ปลอม `x-forwarded-for` ได้; Middleware เชื่อ `user_metadata.role` | ใช้ Distributed Rate Limiter และอ่าน role จาก `app_metadata.role` |
| **P2-06** | **P2** | Data Integrity | `serverDb.ts:3975-4062,4081-4100,2670-2678`, `allocations/batch/route.ts:68-117` | **Non-Atomic Batch/Rollover:** เขียนทีละส่วน หากล้มเหลวกลางคันได้ข้อมูลครึ่งๆ กลางๆ | Validate ข้อมูลทั้งหมดก่อนเริ่มเขียน และห่อด้วย DB RPC Transaction |
| **P2-07** | **P2** | Domain / Holidays | `src/lib/db/serverDb.ts:161-219`, `SmartLeaveForm.tsx:127-138` | **วันหยุดราชการคลาดเคลื่อน:** รวม **1 พ.ค. วันแรงงานแห่งชาติ** (ราชการไม่หยุด!) ทำให้นับวันลาขาดไป 1 วัน + ข้อมูลหยุดแค่ปี 2570 (2027) | ลบวันแรงงาน (1 พ.ค. และวันชดเชย) ออกจากวันหยุดราชการ และวางแผนอัปเดตปี 2571+ |
| **P2-08** | **P2** | Domain / Scheduler | `src/lib/regulations/auto-scheduler.ts:120-125` | **Hardcoded คาบพักกลางวัน:** `VALID_DOUBLE_PAIRS` ล็อกตายตัวหลังคาบ 3 ไม่สนค่า `lunchConfig.afterPeriod` (2 หรือ 4) | คำนวณคู่คาบติดกันแบบไดนามิกจาก `lunchConfig.afterPeriod` |
| **P2-09** | **P2** | UI / Modal Lock | `ConfirmModal.tsx:32,50`, `EvaluationAgreementModal.tsx:71,86`, `EvaluationWorkspace.tsx:463,1703`, `UserSettingsModal.tsx:37,49`, `ViewSalaryHistory.tsx:508,1194`, `ViewStaffDirectory.tsx:98,925`, `ViewLeaveTracking.tsx:389`, `ViewRegScout.tsx:811`, `ViewRegLicense.tsx:176`, `ViewRegStanding.tsx:176` | **Modal Close Lock หลุด 10 จุด:** ปิดได้เมื่อคลิกพื้นหลังหรือกด `Escape` | ลบ backdrop `onClick` และ `Escape` listener ออกจาก Modal ทั้ง 10 จุด |
| **P2-10** | **P2** | React / Error | `ViewSalaryHistory.tsx:338-346,460-554`, `admin/page.tsx:326-331,420-456,805,843,1148`, `page.tsx:199-270`, และ 11 View อื่นๆ | **ขาด `!res.ok` และกลืน `.catch(() => {})`:** เสี่ยง `SyntaxError` เมื่อ Gateway คืน HTML และหน้าจอว่างเปล่าโดยไม่มีปุ่มลองใหม่เมื่อโหลดล้มเหลว | ตรวจ `if (!res.ok)` ก่อน `res.json()` และแสดง Error/Retry state |
| **P2-11** | **P2** | Perf / Arch | 12 Child Views (`/api/auth/me`, `/api/admin/staff`) + `ViewTimetable.tsx` (5,677 บรรทัด), `admin/page.tsx` (2,898), `ViewWorkload.tsx` (2,839), `StaffEditModal.tsx` (2,601) | **Redundant Fetches & Monolithic Views:** ทุกครั้งที่สลับแท็บยิง `/api/auth/me` และ `/api/admin/staff` ซ้ำ + ไฟล์คอมโพเนนต์ขนาดใหญ่เกินไป | สร้าง Shared Auth/Staff Context และค่อยๆ แยก Sub-tab Components ออกจาก `ViewTimetable.tsx` |
| **P2-12** | **P2** | Dead Code | `src/lib/supabase/queries.ts` (24/30 exports ไม่ถูกเรียกใช้) | **Dead Code สะสม:** 24 ฟังก์ชันและ RPC เก่า (`rpcRevealCitizenId`, `rpcCalculateLeaveDays`, ฯลฯ) ไม่ถูกใช้งานจริงใน runtime | ลบหรือทำเครื่องหมาย `@deprecated` และเก็บเฉพาะ 6 ฟังก์ชันที่ยังใช้งาน |
| **P3-01** | **P3** | Security / API | `api/timetable/route.ts`, `deliverables`, `substitutions`, `subjects`, `admin/school`, `admin/holidays` | **Read Endpoints ไม่ตรวจ Session:** เปิดอ่านตารางสอน/การสอนแทนโดยไม่ Login | เพิ่ม `getSessionUser()` หากไม่ต้องการให้เป็นข้อมูลสาธารณะ |
| **P3-02** | **P3** | Security / Cookie | `src/lib/auth/sessionCookie.ts:65-76`, `src/middleware.ts:18` | **Cookie `secure` & CSP `'unsafe-inline'`:** พึ่งพา `x-forwarded-proto` แทนบังคับ `secure: true` ใน Production | บังคับ `secure: process.env.NODE_ENV === 'production'` |
| **P3-03** | **P3** | Domain / Minor | `timetable-utils.ts:393,423`, `deliverables/route.ts:15-78` | `calculateTeacherWeeklyLoads` ไม่มี fallback `employeeCode` และ `deliverables` ไม่มี comment ระบุเหตุผลยกเว้น Lock | เพิ่ม `employeeCode` fallback และระบุ comment ให้ชัดเจน |
| **P3-04** | **P3** | Tech Debt | `src/components/leave/SmartLeaveForm.tsx:127-139` | ซ้ำซ้อนชุดวันหยุด 50 วันแบบ Hardcode กับ `serverDb.ts` | โหลดจาก `/api/admin/holidays` เหมือน `ViewRetroLeave.tsx` |
| **P3-05** | **P3** | Repo Hygiene | `src/lib/data/timetableSeed2569_2.ts`, ไฟล์ `.zip`/`.xlsx`/`.sql` ใน root | ไฟล์ Seed ใช้เฉพาะใน Test + ไฟล์ archive/scratch ค้างอยู่ใน root directory | ย้ายไฟล์ archive ออกนอก repo หรือใส่ใน `.gitignore` |
| **P3-06** | **P3** | React State | `src/context/UserSettingsContext.tsx:215-255` | Optimistic update ไม่ rollback เมื่อ `persistGlobal` ล้มเหลว (fallback เป็น `local_only`) | แจ้ง Toast ชัดเจนเมื่อบันทึกแบบ Global ไม่สำเร็จ |

---

## 3. รายละเอียดเชิงลึกของประเด็นวิกฤต (P0 & P1 Key Evidence)

### 3.1 [P0-01] ช่องโหว่ข้ามระบบยืนยันตัวตนเป็น Superuser (`sessionCookie.ts:283-317` + `serverAuth.ts:55`)
- `verifySessionToken()` ใน `src/lib/auth/sessionCookie.ts:284-317` ยอมรับคุกกี้ใดๆ ที่ขึ้นต้นด้วย `mst_` ว่า `valid: true` โดยไม่ตรวจลายเซ็น HMAC และคืนค่า `payload.uid = ''`
- ต่อมา `getSessionUser()` ใน `src/lib/auth/serverAuth.ts:55` ทำคำสั่ง `const userId = verification.payload?.uid || cookieUserId` ทำให้ผู้โจมตีส่งคุกกี้ `manstat_session_token=mst_x; manstat_user_id=EXE-001` เพื่อเข้าถึงสิทธิ์ `superuser` ในทุก API รวมถึง `/api/pdpa/reveal` ได้ทันที

### 3.2 [P0-02] รหัสผ่าน Backdoor ตายตัวและไม่มี Password Hashing (`api/auth/login/route.ts:87-151`)
- บรรทัด `87-96` อนุญาตให้ใช้ `admin`/`superuser`/`root` คู่กับ `123456`/`admin`/`superuser`/`44123130114` เข้าเป็น `superuser` ได้โดยตรง
- บรรทัด `142-151` บัญชีบุคลากรทุกคนรับรหัสกลาง `123456`, `44123130114`, `password` หรือเลข 4 หลักท้ายบัตรประชาชนแบบ Plaintext โดยไม่ผ่านการ Hash

### 3.3 [P0-03] เขียนทับผลการประเมิน ก.ค.ศ. ของบุคลากรทุกคนโดยไม่ต้อง Login (`api/admin/evaluations/route.ts:293-469`)
- `POST /api/admin/evaluations` เรียก `getSessionUser()` แต่ไม่มี `if (!sessionUser) return 401`
- บล็อก `if/else if` บรรทัด `410-469` ตรวจเฉพาะ `save_supervisor`, `finalize_evaluation`, `save_self`, `submit_self`, `acknowledge` **ไม่มีสาขา `else`** ทำให้การส่ง `{ staffId: "...", action: "anything", supervisorScores: {...} }` ข้ามการตรวจสิทธิ์ทั้งหมดและบันทึกลงฐานข้อมูลทันที

### 3.4 [P0-04] Supabase RLS เปิดกว้างใน Migration 004 (`004_academic_and_fiscal_split.sql:638-712`)
- `salary_promotion_records` (ข้อมูลเงินเดือนลับ) มี Policy `FOR SELECT TO authenticated USING (true)` และ `FOR ALL TO authenticated USING (true) WITH CHECK (true)` พร้อม `GRANT ALL` ให้ `authenticated` ทุกคน ส่งผลให้ผู้ใช้ที่ล็อกอิน Supabase ทุกคนอ่านและแก้ข้อมูลเงินเดือนทั้งโรงเรียนได้ตรงผ่าน REST API

### 3.5 [P0-05] Silent Fallback สู่ RAM / Local JSON (`serverDb.ts:3175-3317, 2134-2545`)
- หาก Supabase เกิด Timeout ชั่วคราว `dbSavePerformanceEvaluation` จะเขียนลง `inMemoryPerformanceEvaluations` แล้วตอบ HTTP 200 (ข้อมูลหายเมื่อ Lambda Cold Start) ส่วน `dbGetWorkloads` / `dbGetAcademicYears` / `dbGetFiscalPeriods` จะกลืน error แล้วอ่านไฟล์ JSON เก่าแทน

### 3.6 [P0-06] ข้ามล็อกตารางสอน (`423 Locked`) 5 จุด
- `DELETE/PATCH /api/admin/timetable/slots`, `DELETE /api/admin/timetable/allocations`, `DELETE /api/admin/timetable/kindergarten` ไม่เรียก `dbIsTimetableLocked()` และ `POST /api/admin/timetable/settings` ยอมให้ส่ง `toggleLockOnly: true` พร้อมแนบ `periodsConfig` แก้เวลาเรียนขณะล็อกได้

### 3.7 [P0-07 & P0-08] Non-Atomic Writes & Leave ID Collision
- `dbReplaceTimetableSlotsForRooms` และ `dbSwapTimetableSlots` ทำ `.delete()` แยก HTTP request กับ `.upsert()` — หาก upsert พลาด คาบเรียนเดิมหายถาวร
- `POST /api/admin/leave` สร้าง `LEV-2569-00X` จาก `currentRequests.length + 1` แล้ว upsert — หากมีการลบใบลาก่อนหน้าหรือยื่นพร้อมกัน 2 คน จะเขียนทับใบลาของครูท่านอื่นทันที

---

## 4. ตารางตรวจสอบสิทธิ์ API ทุกเส้น (Full API Auth & RBAC Matrix — 35 Routes)

> หมายเหตุ: `src/middleware.ts:51` ยกเว้น `/api/*` ทั้งหมด ดังนั้น API Route ทุกเส้นต้องตรวจสอบ Auth/RBAC ด้วยตนเอง 100%

| เส้นทาง API (`src/app/api/...`) | Methods | การตรวจสิทธิ์ปัจจุบัน | สถานะ |
| :--- | :--- | :--- | :---: |
| `auth/login` | `POST` | Public + In-memory rate limit | **P0** (Backdoor + Plaintext) |
| `auth/logout` | `POST` | Public (clear cookies) | ปลอดภัย |
| `auth/me` | `GET` | `verifySessionToken` | **P0** (Legacy `mst_*` + `cookieUserId`) |
| `public/school` | `GET` | Public (เฉพาะชื่อโรงเรียน) | ปลอดภัย |
| `pdpa/reveal` | `POST` | `getSessionUser` + `canViewSensitiveData` + Audit | ปลอดภัย |
| `feedback` | `GET`, `POST` / `PATCH` | **NONE** (GET/POST) / `verifyAdminSession` (PATCH) | **P2** (เปิดอ่าน/สแปม) |
| `admin/evaluations` | `GET` / `POST`, `PATCH` | Guarded (GET) / **ขาด `!sessionUser` & `else`** (POST) | **P0 + P1** |
| `admin/staff` | `GET` / `POST`,`PATCH`,`DELETE` | **NONE** (GET) / `verifyAdminSession` (Writes) | **P1** (PII) + **P2** (Superuser escalation) |
| `admin/board` | `GET` / `POST`,`PATCH`,`DELETE` | **NONE** (GET, unmasked phone) / `verifyAdminSession` | **P1** (PII) |
| `admin/leave` | `GET` / `POST`,`PUT`,`PATCH` / `DELETE` | **NONE** (GET) / `getSessionUser` / `verifyAdminSession` | **P1** (PII) + **P0** (ID Collision) + **P2** (Mass Assign) |
| `admin/academic` | `GET` / `POST` | Partial (salary only) / `verifyAdminSession` | **P2** (GET ไม่ตรวจ Auth สำหรับ census/fiscal) |
| `admin/audit` | `GET` / `POST` | `verifyAdminSession` / `getSessionUser` | ปลอดภัย (หมายเหตุ: user ทั่วไปเขียน audit entry ได้) |
| `admin/holidays` | `GET` / `POST`,`DELETE` | **NONE** (GET) / `verifyAdminSession` | **P1** (Delete bug ใน `serverDb`) |
| `admin/school` | `GET` / `POST` | **NONE** (GET) / `verifyAdminSession` | P3 |
| `admin/scout` | `GET` / `POST`,`DELETE` | **NONE** (GET) / `verifyAdminSession` | **P2** |
| `admin/settings` | `GET` / `POST` | `getSessionUser` / `verifyAdminSession` | ปลอดภัย |
| `admin/workload` | `GET` / `POST`,`DELETE` | **NONE** (GET) / `verifyAdminSession` | **P2** |
| `admin/workload/rollover` | `POST` | `verifyAdminSession` | ปลอดภัย |
| `admin/timetable/*` (13 routes) | `POST`, `PATCH`, `DELETE` | `verifyTimetableManagerSession` ทุกเส้น | **P0** (5 จุดข้าม `423 Locked`) |
| `timetable/*` (4 routes) | `GET` | **NONE** | P3 |

---

## 5. รายการจุดที่ตรวจสอบแล้วปลอดภัย (Verified Safe Areas)

1. **`SUPABASE_SERVICE_ROLE_KEY` ไม่รั่วไหลไปยัง Client:** ตรวจสอบทั้ง `src/**` แล้ว ไม่มีการ import ในไฟล์ `'use client'` และไม่มีตัวแปร `NEXT_PUBLIC_*` ที่เปิดเผย Service Role Key (`src/lib/supabase/admin.ts`, `server.ts`, `sessionCookie.ts`)
2. **ปลอด `window.alert` / `window.confirm` / `window.prompt` 100%:** ไม่พบการใช้งาน Native Browser Dialog ใดๆ ใน `src/**`
3. **ปลอด Emoji 100% (`no-emoji-ui-standard`):** ไม่พบ Unicode Emoji ใน `src/**` (พบเฉพาะเครื่องหมายราชการ `☑`, `☐`, `✓` ในแบบฟอร์มพิมพ์ A4)
4. **`dangerouslySetInnerHTML` ปลอดภัย 100%:** พบเพียง 3 จุด (`layout.tsx:37`, `OfficialLeavePrintView.tsx:143`, `ViewOfficialReports.tsx:484`) ทั้งหมดเป็น Static Literal ไม่มี User Input
5. **Security Headers ครบถ้วน:** `src/middleware.ts:16-38` ตั้งค่า HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `CSP` (`frame-ancestors 'none'`)
6. **HR & License CSV Export ปลอดภัยจาก Formula Injection:** `src/lib/exports/hrExports.ts:59-88` ป้องกัน `=`, `+`, `-`, `@`, `\t`, `\r` เรียบร้อยแล้ว
7. **Core Leave Calculation (`leave-calculator.ts` Phase 12.5):** `calculateLeaveDuration()` ใช้ `Date.UTC` + `getUTCDay()` ปลอดบั๊ก Timezone และครอบคลุมครบทั้ง 11 ประเภทตามระเบียบฯ พ.ศ. 2555
8. **PDPA Unmask Endpoint (`/api/pdpa/reveal`):** ตรวจสิทธิ์ `canViewSensitiveData()` พร้อมบันทึก Audit Log ทุกครั้ง และไม่มี Orphaned API Routes หรือ Unused Component Files ใน `src/`

---

## 6. แผนการแก้ไขแบบแบ่งเฟส (Recommended Remediation Roadmap)

| เฟสแนะนำ | เป้าหมายหลัก | ประเด็นที่ปิดจบ |
| :--- | :--- | :--- |
| **Phase 13.1 — Critical Security & RBAC Hardening (เร่งด่วนที่สุด)** | ปิดช่องโหว่ Auth Bypass, Backdoor Password, Evaluation Overwrite, RLS Migration 004/Storage, และบังคับ Auth บน `/api/admin/*` GET | P0-01, P0-02, P0-03, P0-04, P1-01, P1-02, P1-03, P1-04, P1-05, P2-02, P2-03, P2-04 |
| **Phase 13.2 — Data Integrity, Timetable Lock & Timezone Fixes** | ยกเลิก Silent RAM/JSON Fallback, อุดช่องข้าม `423 Locked` 5 จุด, ใช้ UUID + Atomic RPC สำหรับ Leave/Timetable, แก้ `dbDeleteHoliday` & Timezone UTC+7 | P0-05, P0-06, P0-07, P0-08, P1-07, P1-08, P2-06 |
| **Phase 13.3 — Domain Accuracy (ว 9/2564, Holidays, Conflicts & CSV Safety)** | แก้เกณฑ์ชั่วโมงผู้ช่วยปฐมวัย/คาบ 7/ผอ., เพิ่ม Server-side Conflict/Substitution Guard, ลบวันแรงงาน 1 พ.ค. ออกจากวันหยุดราชการ, รวมศูนย์ `escapeCsvCell` | P1-09, P1-10, P2-01, P2-07, P2-08 |
| **Phase 13.4 — UI/UX Polish, Print CSS Isolation, Perf & Security Tests** | แก้ `EvaluationA4PrintDocument` + `@page` collision, ปิด Modal Close Lock 10 จุด, แก้ Error Handling/N+1 Queries, เปลี่ยน `xlsx` และเพิ่ม Auth/API Unit Tests | P1-06, P1-11, P1-12, P1-13, P2-09, P2-10, P2-11, P2-12, P3-* |
