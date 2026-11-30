# รายงานผลการดำเนินงาน Phase 15.4 — System Settings Redesign (Grouped List/Table), `config_json` Migration (`026`), Real Wiring Across Modules & Personal vs Global Scope Separation

- **โครงการ:** ManStat-Modern (โรงเรียนชุมชนบ้านตะขบ)
- **วันที่ดำเนินการ:** 2026-11-30
- **ขอบเขต:** ยกเครื่องหน้า `/admin` แท็บ `ตั้งค่าระบบ` เป็น **Grouped Settings List/Table**, เพิ่ม Migration `026` (`config_json JSONB`), ตัด Dead Toggle `mask_citizen_id`, ต่อสาย `compact_mode` ครบทุกตาราง และเชื่อมต่อนโยบายทั้ง 9 รายการเข้ากับระบบจริง — ไม่แตะ `*PrintView.tsx`, ไม่ซ้ำซ้อนกับแท็บ `/admin` อื่น
- **สกิลที่ค้นพบและนำมาใช้งาน (Skills Discovered & Applied):**
  - `no-emoji-ui-standard` — ใช้ Lucide SVG ล้วน (Zero-Emoji 100%) พร้อม Dual Theme และตัวเลขอารบิก (`0-9`)
  - `ponytail` — ใช้ `<html data-compact="true">` + CSS `@media screen` เพื่อต่อสาย `compact_mode` ครบทุกตารางด้วยโค้ด 6 บรรทัด และเพิ่มคอลัมน์เดียว `config_json JSONB` ที่ยืดหยุ่นระยะยาว
  - `modern-web-guidance` — ใช้ `role="switch"` + `aria-checked` + `aria-label` บน Toggle ทุกตัว และ Close-Locked `ConfirmModal` แทน `window.confirm`

---

## 1. ฐานข้อมูลและ API (`Migration 026` + `systemConfig.ts`)
- **Migration 026** (`supabase/migrations/026_system_settings_config_json.sql`): เพิ่มคอลัมน์ `config_json JSONB NOT NULL DEFAULT '{}'::jsonb` ใน `public.system_settings` โดยคงคอลัมน์เดิมทั้ง 7 คอลัมน์ไว้ 100%
- **Typed Sanitizer** (`src/lib/settings/systemConfig.ts`): สร้าง `SystemConfig`, `DEFAULT_SYSTEM_CONFIG` และ `normalizeSystemConfig()` บังคับช่วงตัวเลขและ Enum อย่างเคร่งครัด
- **Graceful Fallback & RBAC** (`serverDb.ts`, `/api/admin/settings/route.ts`):
  - หากยังไม่ได้รัน Migration 026 บน Supabase ระบบจะ Fallback อัตโนมัติไม่ Crash
  - บังคับสิทธิ์ **Superuser เท่านั้น** สำหรับการสลับ `maintenanceReadOnlyMode` (คืน `403 Forbidden` หาก Admin ทั่วไปพยายามเปลี่ยน) และบันทึก Audit Log `UPDATE_SYSTEM_SETTINGS`

---

## 2. ตารางยืนยันการเชื่อมต่อจริงทั้งระบบ (Settings Wiring Matrix — 0 Dead Toggles)

| # | การตั้งค่า | หมวด | ขอบเขต | ไฟล์ที่เชื่อมต่อใช้งานจริง | สถานะ |
| :---: | :--- | :--- | :---: | :--- | :---: |
| 1 | `themeMode` (`auto`/`light`/`dark`) | 1. การแสดงผล | โรงเรียน + ส่วนตัว | `ThemeContext.tsx`, `UserSettingsContext.tsx`, `layout.tsx` | **เชื่อมจริง 100%** |
| 2 | `preferredView` (`table`/`grid`) | 1. การแสดงผล | โรงเรียน + ส่วนตัว | 5/5 หน้า Table/Card (`ViewStaffDirectory`, `ViewRegStanding`, `ViewRegLicense`, `ViewRegScout`, `ViewSchoolBoard`) | **เชื่อมจริง 100%** |
| 3 | `compactMode` (โหมดแถวกะทัดรัด) | 1. การแสดงผล | โรงเรียน + ส่วนตัว | `UserSettingsContext.tsx` (`<html data-compact="true">`) + `globals.css` (`@media screen` ทุกตารางทั้งระบบ) | **เชื่อมจริง 100%** |
| 4 | `defaultLandingView` | 1. การแสดงผล | ระดับโรงเรียน | `src/app/page.tsx` (เมื่อไม่มี `?view=` deep-link) | **เชื่อมจริง 100%** |
| 5 | `pdpaRevealSeconds` (15–120 วินาที) | 2. ความปลอดภัย & PDPA | ระดับโรงเรียน | `/api/pdpa/reveal/route.ts`, `CitizenIdShield.tsx`, `PhoneShield.tsx` | **เชื่อมจริง 100%** |
| 6 | `sessionTimeoutMinutes` (15–120 นาที) | 2. ความปลอดภัย & PDPA | ระดับโรงเรียน | `InactivityGuard.tsx` (แจ้งเตือนก่อนหมดเวลา 1 นาที) | **เชื่อมจริง 100%** |
| 7 | `minPasswordLength` (8–16 ตัวอักษร) | 2. ความปลอดภัย & PDPA | ระดับโรงเรียน | `passwordPolicy.ts`, `/api/auth/change-password`, `UserSettingsModal.tsx`, `ResetPasswordModal.tsx` | **เชื่อมจริง 100%** |
| 8 | `exportFullContactForAdmin` | 2. ความปลอดภัย & PDPA | ระดับโรงเรียน | `src/lib/exports/hrExports.ts` + `ViewStaffDirectory.tsx` | **เชื่อมจริง 100%** |
| 9 | `licenseWarningDays` (30–180 วัน) | 3. วันลาและทะเบียน | ระดับโรงเรียน | `khurusapha-and-pa.ts`, `license-grouping.ts`, `ViewRegLicense.tsx` (KPI Card Dynamic) | **เชื่อมจริง 100%** |
| 10 | `retirementForecastYears` (1–10 ปี) | 3. วันลาและทะเบียน | ระดับโรงเรียน | `ViewStaffDirectory.tsx` (ตัวกรองคาดการณ์เกษียณ + ป้ายปี พ.ศ.) | **เชื่อมจริง 100%** |
| 11 | `allowSelfRetroLeave` | 3. วันลาและทะเบียน | ระดับโรงเรียน | `ViewRetroLeave.tsx` (`canRecordRetro`) | **เชื่อมจริง 100%** |
| 12 | สถานะล็อกตารางสอนภาคเรียนปัจจุบัน | 4. วิชาการและระบบ | Read-Only Indicator | `SystemSettingsTab.tsx` (ดึงจาก `/api/timetable` + ลิงก์ไป `/?view=timetable`) | **เชื่อมจริง 100%** |
| 13 | `maintenanceReadOnlyMode` | 4. วิชาการและระบบ | Superuser Only | `/api/admin/settings` (403 Guard) + แถบแจ้งเตือนสีอำพันบน `src/app/page.tsx` | **เชื่อมจริง 100%** |
| 14 | คืนค่าเริ่มต้นของระบบทั้งหมด | 4. วิชาการและระบบ | Admin Action | `SystemSettingsTab.tsx` + Close-Locked `ConfirmModal` | **เชื่อมจริง 100%** |

- **ลบ Dead Toggle:** ลบสวิตช์ `mask_citizen_id` ออกจาก `PreferencesFormBody.tsx` และ `UserSettingsModal.tsx` เรียบร้อยแล้ว (นโยบายปิดบัง PDPA บังคับใช้ตามกฎหมายเสมอ)

---

## 3. ผลการตรวจสอบคุณภาพ (Verification Gates)

| การตรวจสอบ | คำสั่ง | ผลลัพธ์ |
| :--- | :--- | :--- |
| TypeScript Strict Check | `npx tsc --noEmit` | ผ่าน (0 errors) |
| ESLint Check | `npm run lint` | ผ่าน (0 errors) |
| Unit & Regression Tests | `npm test` | ผ่านครบ **347 / 347 tests** (100 suites, 0 failed — รวม 4 Tests ใหม่ใน `phase-15-4-system-config.test.ts`) |
| Production Build | `npm run build` | ผ่าน (Next.js 16.4.6 Turbopack compiled cleanly) |
