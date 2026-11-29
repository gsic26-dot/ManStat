# รายงานผลการดำเนินงาน Phase 13.1 — Critical Security & RBAC Hardening (ManStat-Modern)

**วันที่:** 2026-11-29  
**ขอบเขตงาน:** ปิดช่องโหว่ความปลอดภัยและสิทธิ์การเข้าถึงทั้ง **12 ประเด็นวิกฤต/สูง** จาก `FULL_SYSTEM_AUDIT_REPORT.md` (`P0-01`, `P0-02`, `P0-03`, `P0-04`, `P1-01`, `P1-02`, `P1-03`, `P1-04`, `P1-05`, `P2-02`, `P2-03`, `P2-04`) พร้อมสร้าง Migration 023 และชุด Security Unit Tests โดยไม่แตะต้องส่วนงาน Phase 13.2–13.4

---

## 1. สกิลที่ค้นพบและนำมาใช้งาน (Skills Discovered & Applied)
- **`no-emoji-ui-standard`:** คงมาตรฐาน Zero-Emoji 100% ในข้อความตอบกลับและโค้ดทุกไฟล์ที่สร้าง/แก้ไข
- **`ponytail`:** ใช้ Node built-in `crypto.scryptSync` + `timingSafeEqual` โดยไม่เพิ่ม dependency ภายนอก และรวมศูนย์ตัวกรองความปลอดภัยไว้ใน `securityHelpers.ts`

---

## 2. สรุปการแก้ไขครบทั้ง 12 ประเด็น (Before vs. After)

| รหัส | ไฟล์ที่แก้ไข / สร้าง | ปัญหาเดิม (Before) | การแก้ไขที่ดำเนินการ (After) |
| :---: | :--- | :--- | :--- |
| **P0-01** | `src/lib/auth/sessionCookie.ts`, `serverAuth.ts`, `api/auth/me/route.ts` | โทเคน `mst_*` ผ่านโดยไม่ตรวจลายเซ็น และ Fallback อ่านคุกกี้ `manstat_user_id` / `EXE-001` | ลบสาขา legacy `mst_*` ทั้งหมด บังคับ HMAC-SHA256 + `uid` จาก payload เท่านั้น ลบ `cookieUserId` และ `EXE-001` fallback |
| **P0-02** | `src/lib/auth/passwordHash.ts`, `api/auth/login/route.ts`, `api/admin/staff/route.ts`, `serverDb.ts`, `Migration 023` | Hardcoded Backdoor Superuser (`admin`/`123456`/`44123130114`) และ Plaintext universal password | สร้าง Salted `scrypt` (`scrypt$<salt>$<hash>`) + `timingSafeEqual`; Bootstrap Superuser ตรวจจาก `ADMIN_BOOTSTRAP_PASSWORD` / `ADMIN_BOOTSTRAP_PASSWORD_HASH` เท่านั้น; บุคลากรตรวจจาก `password_hash`; รองรับการตั้งรหัสผ่านใหม่ผ่าน `newPassword` (>= 8 ตัวอักษร) ใน `/api/admin/staff` และซ่อน `passwordHash` ทุก response |
| **P0-03** | `src/app/api/admin/evaluations/route.ts` | `POST` ไม่เช็ก `if (!sessionUser)` และ `action` ไม่มี `else` | บังคับ `401 Unauthorized` ด้านบนสุด และเพิ่ม `else return 400` สำหรับ `action` ที่ไม่รู้จัก |
| **P0-04** | `supabase/migrations/023_phase13_1_security_rls_hardening.sql` | RLS Migration 004 เปิด `USING (true) WITH CHECK (true)` บน `salary_promotion_records`, `academic_years`, `student_census_snapshots`, `fiscal_periods` | ลบ Policy เก่าและจำกัดการเขียนทั้งหมด + การอ่าน `salary_promotion_records` เฉพาะเจ้าของข้อมูลหรือ `fn_is_admin_or_director_strict()` |
| **P1-01** | `src/lib/auth/sessionCookie.ts` | ใช้ hardcoded secret fallback และนำ `SUPABASE_SERVICE_ROLE_KEY` มาเซ็นคุกกี้ | บังคับ `SESSION_SECRET` ใน Production (throw error ถ้าไม่ตั้งค่า) และใช้ ephemeral random secret บน `globalThis` เฉพาะ dev/test |
| **P1-02** | `api/admin/staff/route.ts`, `api/admin/board/route.ts`, `api/admin/leave/route.ts` | เรียก `GET` ได้โดยไม่ Login เปิดเผย PII และเบอร์โทรกรรมการฯ ไม่ Mask | บังคับ `getSessionUser()` คืน `401` ทั้ง 3 เส้น และ Mask เบอร์โทรกรรมการสถานศึกษาสำหรับ non-admin |
| **P1-03** | `api/admin/evaluations/route.ts`, `securityHelpers.ts`, `Migration 023` | ครูส่ง `supervisorScores`/`supervisorComment` ทับได้ และ RLS เชื่อ `user_metadata` | ใช้ `resolveEvaluationFieldsForRole()` กรองฟิลด์ผู้บังคับบัญชาออกสำหรับ non-manager และเปลี่ยน RLS `is_eval_admin()` ไปใช้ `app_metadata` |
| **P1-04** | `supabase/migrations/023_phase13_1_security_rls_hardening.sql` | Storage `leave-documents` & `signatures` อ่านได้ทุกคนที่ `authenticated` | จำกัด `SELECT/INSERT/UPDATE/DELETE` เฉพาะเจ้าของไฟล์ (`owner` / โฟลเดอร์ `auth.uid()`) หรือ `fn_is_admin_or_director_strict()` |
| **P1-05** | `src/app/verify/leave/[docNo]/page.tsx`, `securityHelpers.ts` | PostgREST `.or()` แทรก `decodedDocNo` ลงสตริงโดยตรง | ตรวจด้วย `isValidLeaveDocNo()` Allowlist Regex และเปลี่ยนเป็น parameterized `.eq('document_no', ...)` + fallback `.eq('id', ...)` |
| **P2-02** | `src/app/api/admin/leave/route.ts`, `securityHelpers.ts` | `{ ...existing, ...body }` ให้ครูแก้ `teacherId`/`status`/`directorRemark` บนใบลา `pending` | ใช้ `pickNonAdminEditableLeaveFields(body)` จำกัดเฉพาะฟิลด์ที่อนุญาต |
| **P2-03** | `src/app/api/admin/staff/route.ts` | `hr_admin`/`director` ตั้งหรือแก้สิทธิ์ `Superuser` ได้ | จำกัดการกำหนดหรือเปลี่ยนแปลงสิทธิ์ `Superuser` เฉพาะ `role === 'superuser'` (คืน `403`) |
| **P2-04** | `api/admin/academic`, `api/admin/scout`, `api/admin/workload`, `api/feedback` | เรียกอ่าน/ส่ง feedback ได้โดยไม่ Login และปลอมชื่อผู้ส่งได้ | บังคับ `getSessionUser()` คืน `401` ทุกเส้น และดึงชื่อผู้ส่ง `POST /api/feedback` จาก `sessionUser.name` บน Server เท่านั้น |

---

## 3. คู่มือการตั้งค่าหลัง Deploy (Post-Deploy Env Vars & Password Setup Guide)

1. **ตั้งค่า Environment Variables บน Vercel / Production (จำเป็นต้องทำก่อนเปิดใช้งานจริง):**
   - `SESSION_SECRET`: สตริงสุ่มความยาวอย่างน้อย **32–64 ตัวอักษร** (สร้างด้วย `openssl rand -hex 32`) — ห้ามใช้ค่าเดียวกับ `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_BOOTSTRAP_PASSWORD` (หรือ `ADMIN_BOOTSTRAP_PASSWORD_HASH` รูปแบบ `scrypt$...`): รหัสผ่านสำหรับบัญชี `admin` / `superuser` ในการเข้าสู่ระบบครั้งแรกเพื่อตั้งรหัสผ่านให้บุคลากร
2. **รัน SQL Migration บน Supabase SQL Editor:**
   - รันไฟล์ `supabase/migrations/023_phase13_1_security_rls_hardening.sql` (Idempotent รันซ้ำได้ปลอดภัย)
3. **ตั้งรหัสผ่านให้บุคลากร:**
   - หลังเข้าสู่ระบบด้วยบัญชีผู้ดูแลระบบ ให้กำหนดรหัสผ่านให้บุคลากรแต่ละท่าน (ความยาวอย่างน้อย 8 ตัวอักษร) ผ่าน `POST /api/admin/staff` ด้วยฟิลด์ `newPassword`

---

## 4. ผลการตรวจสอบคุณภาพ (Verification Suite)
- **TypeScript (`npx tsc --noEmit`):** ผ่าน (0 errors)
- **ESLint (`npm run lint`):** ผ่าน (0 warnings / 0 errors)
- **Unit Tests (`npm test`):** ผ่านทั้งหมด **315/315** tests (เพิ่ม `security-hardening.test.ts` 11 cases + อัปเดต `sessionCookie.test.ts`)
- **Production Build (`npm run build`):** ผ่านสมบูรณ์
