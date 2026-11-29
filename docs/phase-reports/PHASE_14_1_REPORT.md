# รายงานผลการดำเนินงาน Phase 14.1: Account & Password Management Suite (Option B)

- **วันที่ดำเนินการ:** 29 พฤศจิกายน 2569 (2026-11-29)
- **สถานะ:** เสร็จสมบูรณ์ (ผ่าน `tsc --noEmit`, `eslint src`, Unit Tests **334/334**, และ `next build`)
- **SQL Migration ใหม่:** **0 ไฟล์** (ใช้คอลัมน์ `password_hash` เดิมที่มีอยู่ใน `teachers` และไม่แก้ไข Schema)
- **สกิลที่ค้นพบและนำมาใช้งาน:** `no-emoji-ui-standard`, `ponytail` (ไม่พบโฟลเดอร์ `.agents/` ในเวิร์กสเปซ)

---

## 1. สรุปการเปลี่ยนแปลงครบทั้ง 4 ส่วนหลัก

| ส่วนงาน | รายละเอียดการพัฒนา | ไฟล์ที่สร้าง / แก้ไข |
| :--- | :--- | :--- |
| **1. Backend API, `hasPassword` Indicator & Audit Trail** | - ส่งค่า boolean ปลอดภัย `hasPassword: Boolean(passwordHash)` ผ่าน `sanitizeStaffForViewer()` และ `stripPasswordHash()` โดยยังคงลบ `passwordHash` ออกจากทุก API Response<br>- บันทึก Audit Log แยกเฉพาะเหตุการณ์ **`RESET_STAFF_PASSWORD`** เมื่อแอดมินตั้งค่า/รีเซ็ตรหัสผ่านใน `POST /api/admin/staff` (ไม่บันทึกรหัสผ่านหรือ Hash ลง Log) พร้อมคงสิทธิ์ Superuser Guard (`403`)<br>- สร้าง Endpoint ใหม่ **`POST /api/auth/change-password`** สำหรับเปลี่ยนรหัสผ่านด้วยตนเอง (ตรวจ `currentPassword` ด้วย `verifyPassword`, ขั้นต่ำ 8 ตัวอักษร, ไม่ซ้ำรหัสเดิม, hash ด้วย `hashPassword` และบันทึก Audit Log **`CHANGE_OWN_PASSWORD`**; ปฏิเสธบัญชี Bootstrap Env-Var ด้วย `400`)<br>- อัปเดต `GET /api/auth/me` ให้ส่ง `isBootstrapAdmin` และ `hasPassword` และเพิ่มคำแปลภาษาไทยใน `audit-translation.ts` | `src/lib/auth/passwordPolicy.ts`, `src/lib/auth/roles.ts`, `src/lib/auth/securityHelpers.ts`, `src/lib/data/schoolData.ts`, `src/app/api/admin/staff/route.ts`, `src/app/api/auth/change-password/route.ts`, `src/app/api/auth/me/route.ts`, `src/lib/regulations/audit-translation.ts` |
| **2. `ResetPasswordModal.tsx` & ปุ่มลัดใน `/admin`** | - สร้าง `ResetPasswordModal.tsx` (Close-Locked ปิดได้เฉพาะ `X`/`ยกเลิก`): แสดงชื่อเต็ม สถานะรหัสผ่าน และชื่อผู้ใช้ที่ใช้เข้าสู่ระบบได้ (`อีเมล`/`รหัสประจำตัวบุคลากร`), ปุ่ม **`สุ่มรหัสผ่าน`** (CSPRNG 10 ตัวอักษร เลี่ยง `0/O/1/l/I`), ปุ่ม **`คัดลอกรหัสผ่าน`** พร้อมสถานะยืนยัน และปุ่มแสดง/ซ่อนรหัสผ่าน (`Eye`/`EyeOff`)<br>- เพิ่มตัวกรองด่วน **`ยังไม่ตั้งรหัสผ่าน (X ท่าน)`**, ป้ายสถานะ `ตั้งรหัสแล้ว`/`ยังไม่ตั้งรหัส` และปุ่ม **`KeyRound`** 1 คลิกบนทุกแถวในหน้า `/admin` (ซ่อนปุ่มบนแถว `Superuser` หากผู้ใช้งานไม่ใช่ `superuser`) | `src/components/admin/ResetPasswordModal.tsx`, `src/app/admin/page.tsx` |
| **3. อัปเกรดแท็บ 2 `บัญชีและสิทธิ์ระบบ` ใน `StaffEditModal.tsx`** | - คงโครงสร้าง 6 แท็บ (3×2) เดิมครบถ้วน<br>- แสดงป้ายสถานะ `ตั้งรหัสผ่านแล้ว`/`ยังไม่ตั้งรหัสผ่าน`, แสดงชื่อผู้ใช้ที่ใช้เข้าสู่ระบบได้ และปุ่ม **`ตั้งค่า / รีเซ็ตรหัสผ่าน`** (`KeyRound`) เพื่อเปิด `ResetPasswordModal` แยกจากการบันทึกข้อมูล HR (พร้อม Superuser Guard) | `src/components/admin/StaffEditModal.tsx` |
| **4. แท็บ `ความปลอดภัย / รหัสผ่าน` ใน `UserSettingsModal.tsx`** | - จัดระเบียบเป็น 2 แท็บเท่ากัน: **`การแสดงผล (UI)`** และ **`ความปลอดภัย / รหัสผ่าน`** (ยังคง Close-Locked)<br>- รองรับฟอร์มเปลี่ยนรหัสผ่านด้วยตนเองผ่าน `POST /api/auth/change-password` พร้อมแถบแจ้งเตือน `role="alert"` และล้างช่องกรอกอัตโนมัติเมื่อสำเร็จ<br>- แสดงกล่องคำแนะนำชัดเจนสำหรับบัญชี Bootstrap Admin (`ADMIN_BOOTSTRAP_PASSWORD`) และบัญชีที่ยังไม่ได้ตั้งรหัสเริ่มต้น | `src/components/settings/UserSettingsModal.tsx` |

---

## 2. ผลการตรวจสอบคุณภาพ (Verification Gates)

| Gate | คำสั่งตรวจสอบ | ผลลัพธ์ |
| :--- | :--- | :--- |
| TypeScript Check | `npx tsc --noEmit` | ผ่าน (0 Errors) |
| ESLint | `npm run lint` | ผ่าน (0 Errors, 0 Warnings) |
| Unit Tests | `npm test` (`tsx --test src/**/*.test.ts`) | **ผ่าน 334 / 334 Tests** (+3 เคสใหม่ใน `src/lib/auth/__tests__/phase-14-1-password-management.test.ts`) |
| Production Build | `npm run build` (`next build` Turbopack) | ผ่าน (0 Errors) |
