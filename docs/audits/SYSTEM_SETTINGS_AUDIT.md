# รายงานตรวจสอบระบบตั้งค่า (Settings Audit), การเชื่อมต่อจริง (Wiring Check) และพิมพ์เขียวหน้าจอแบบตารางกลุ่ม (Grouped List Redesign Blueprint)

- **โครงการ:** ManStat-Modern (โรงเรียนชุมชนบ้านตะขบ)
- **วันที่ตรวจสอบ:** 2026-11-30
- **ลักษณะงาน:** Read-Only Architectural Audit & UI/UX Blueprint (ไม่มีการแก้ไขโค้ดระบบใดๆ)

---

## 1. สถานะปัจจุบันของระบบตั้งค่า (Current Settings Architecture & Wiring Audit)

### 1.1 สถาปัตยกรรมไฟล์และฐานข้อมูลปัจจุบัน
- **UI หน้าผู้ดูแลระบบ (`/admin` แท็บ 6):** `src/components/settings/SystemSettingsTab.tsx` → เรนเดอร์คอมโพเนนต์เดียวกับหน้าต่างส่วนตัวคือ `src/components/settings/PreferencesFormBody.tsx` (`layout="cards"` แบบกริด 2×2)
- **UI หน้าต่างส่วนตัว (User Modal):** `src/components/settings/UserSettingsModal.tsx` → มี 2 แท็บ (`การแสดงผล (UI)` ที่ใช้ `PreferencesFormBody` แบบ `layout="modal"`, และ `ความปลอดภัย / รหัสผ่าน` ที่เรียก `POST /api/auth/change-password`)
- **State Context:** `src/context/UserSettingsContext.tsx` (ซิงก์ร่วมกับ `ThemeContext`, `localStorage['manstat-user-preferences']`, `GET /api/admin/settings` และ `supabase.auth.updateUser`)
- **API Route:** `src/app/api/admin/settings/route.ts` (`GET` สำหรับผู้ล็อกอินทุกคน, `POST` สำหรับ Admin/Superuser พร้อมบันทึก Audit Log `UPDATE_SYSTEM_SETTINGS`)
- **ตารางฐานข้อมูล (`system_settings`):** แมปใน `src/lib/db/serverDb.ts` (บรรทัด 115–123 และ 994–1023) เก็บแถวเดียว `id = 'default'` มี 7 คอลัมน์แบบ Fixed Schema:
  - `theme_mode` (`'light' | 'dark' | 'auto'`)
  - `preferred_view` (`'table' | 'grid'`)
  - `compact_mode` (`boolean`)
  - `mask_citizen_id` (`boolean`)
  - `fiscal_year`, `current_term`, `academic_year` *(ถูกจัดการจริงที่แท็บอื่นใน `/admin`)*

### 1.2 ตารางตรวจการเชื่อมต่อจริง (Wiring Check — พบช่องว่างชัดเจน 2 จาก 4 รายการ)

| ชื่อการตั้งค่าปัจจุบัน | เก็บที่ไหน (DB / localStorage) | ขอบเขตปัจจุบัน | เชื่อมต่อใช้งานจริงกี่หน้า / จุดที่ยังไม่เชื่อม (Wiring Gap) | สถานะ |
| :--- | :--- | :--- | :--- | :---: |
| **`theme_mode`** (`light`/`dark`/`auto`) | `system_settings.theme_mode` + `localStorage['manstat-theme-mode']` + `ThemeContext` | ค่าเริ่มต้นโรงเรียน + Override ส่วนตัว | เชื่อมต่อครบ **100% ทั้งระบบ** ผ่าน `ThemeProvider` และ `<script>` ใน `src/app/layout.tsx` | **เชื่อมครบ** |
| **`preferred_view`** (`table`/`grid`) | `system_settings.preferred_view` + `localStorage['manstat-user-preferences']` | ค่าเริ่มต้นโรงเรียน + Override ส่วนตัว | เชื่อมต่อครบ **5/5 หน้าที่มีโหมดตาราง/การ์ด** (`ViewStaffDirectory`, `ViewRegStanding`, `ViewRegLicense`, `ViewRegScout`, `ViewSchoolBoard`) | **เชื่อมครบ** |
| **`compact_mode`** (โหมดแถวกะทัดรัด) | `system_settings.compact_mode` + `localStorage` | ค่าเริ่มต้นโรงเรียน + Override ส่วนตัว | **เชื่อมเพียง 1 หน้า** (`ViewStaffDirectory.tsx:80`) — อีก **11+ ตาราง** (`ViewRegStanding`, `ViewRegLicense`, `ViewRegScout`, `ViewSchoolBoard`, `ViewLeaveRequests`, `ViewOfficialReports`, `ViewSalaryHistory`, `ViewWorkload`, `/admin` ฯลฯ) **ไม่ได้อ่านค่านี้เลย** | **เชื่อมบางส่วน (Gap)** |
| **`mask_citizen_id`** (ซ่อนเลขบัตร ปชช. PDPA) | `system_settings.mask_citizen_id` + `localStorage` | ค่าเริ่มต้นโรงเรียน + Override ส่วนตัว | **0 หน้า (Dead Toggle!)** — ทั้ง `CitizenIdShield.tsx` และ `PhoneShield.tsx` ล็อก `isRevealed = false` เสมอ (ปลอดภัยตาม PDPA) และ `hrExports.ts` ก็ซ่อนตาม Role แบบฮาร์ดโค้ด ทำให้การกดสลับปุ่มนี้ **ไม่มีผลต่อหน้าจอใดเลย** | **ไม่เชื่อมเลย (Dead)** |

---

## 2. แยกขอบเขตให้ชัดเจน: ตั้งค่าระบบ (Global Admin) vs ตั้งค่าส่วนตัว (User Modal)

เพื่อแก้ปัญหาความซ้ำซ้อนที่ปัจจุบันทั้ง `/admin` แท็บ `ตั้งค่าระบบ` และ `UserSettingsModal` แสดงการ์ด 4 กล่องเหมือนกันแทบ 100% ควรแบ่งขอบเขตความรับผิดชอบดังนี้:

| ขอบเขต | หน้าที่หลัก | รายการที่ควรอยู่ | สิ่งที่ห้ามซ้ำซ้อน |
| :--- | :--- | :--- | :--- |
| **ตั้งค่าระบบ (`/admin` แท็บ 6 — Global Admin Policies)** | กำหนด **นโยบายระดับโรงเรียน, เกณฑ์แจ้งเตือน, ความปลอดภัย และค่าเริ่มต้นสำหรับผู้ใช้ใหม่** (Admin / Superuser เท่านั้น) | ค่าเริ่มต้นธีม/มุมมอง/ความหนาแน่นตาราง, นโยบายความปลอดภัย & PDPA (Timeout, รหัสผ่าน, เวลาแสดงเลขบัตร), เกณฑ์แจ้งเตือนวันลา/ใบอนุญาตฯ, ค่าเริ่มต้นตารางสอน/PA, โหมดบำรุงรักษาระบบ | **ห้ามซ้ำ** กับแท็บ `ข้อมูลสถานศึกษา` (ชื่อโรงเรียน/ผอ./รหัส 10 หลัก) และแท็บ `ปีงบประมาณและวันหยุด` (ปีงบประมาณ/รอบประเมิน/วันหยุดราชการ) |
| **ตั้งค่าส่วนตัว (`UserSettingsModal` — Personal Preferences)** | ปรับแต่ง **ความชอบส่วนตัวเฉพาะอุปกรณ์/บัญชี** และเปลี่ยนรหัสผ่านตัวเอง | แท็บ 1: ธีมส่วนตัว (`Light/Dark/Auto`), มุมมองตาราง/การ์ด, โหมดแถวกะทัดรัด (เมื่อต่อสายครบทุกตาราง)<br>แท็บ 2: เปลี่ยนรหัสผ่านส่วนตัว | **ตัด `mask_citizen_id` ออกจาก User Modal** (นโยบาย PDPA ต้องควบคุมโดยผู้ดูแลระบบ/กฎหมาย ไม่ใช่ให้ผู้ใช้ทั่วไปปิดเอง) |

---

## 3. รายการค่าที่ซ่อน/ฮาร์ดโค้ดอยู่ในโค้ดและควรดึงมาตั้งค่าได้ (Discovered Configurable Settings Catalog — 16 รายการ ใน 5 หมวด)

| หมวด | ชื่อการตั้งค่า | ประเภทตัวควบคุม | ค่าปัจจุบันในโค้ด + ไฟล์ต้นทาง | ต้องเพิ่มคอลัมน์/Migration ไหม | ความคุ้มค่า |
| :--- | :--- | :---: | :--- | :---: | :---: |
| **1. การแสดงผลและค่าเริ่มต้น** | ธีมเริ่มต้นของระบบ (`defaultThemeMode`) | `Select` (`auto`/`light`/`dark`) | `'auto'` (`system_settings.theme_mode`) | ไม่ต้อง (มีคอลัมน์แล้ว) | สูง |
| **1. การแสดงผลและค่าเริ่มต้น** | มุมมองทะเบียนเริ่มต้น (`defaultViewMode`) | `Select` (`table`/`grid`) | `'table'` (`system_settings.preferred_view`) | ไม่ต้อง (มีคอลัมน์แล้ว) | สูง |
| **1. การแสดงผลและค่าเริ่มต้น** | โหมดตารางกะทัดรัดเริ่มต้น (`defaultCompactMode`) | `Toggle` | `false` (`system_settings.compact_mode` — ควรต่อสายเพิ่มให้ครบทุกตาราง) | ไม่ต้อง (มีคอลัมน์แล้ว) | กลาง |
| **1. การแสดงผลและค่าเริ่มต้น** | หน้าเริ่มต้นหลังเข้าสู่ระบบ (`defaultLandingView`) | `Select` (`dashboard`/`leave`/`staff_dir`/`timetable`) | ฮาร์ดโค้ด `'dashboard'` (`src/app/page.tsx`) | ใช้ `config_json` | กลาง |
| **2. ความปลอดภัย บัญชี & PDPA** | ระยะเวลาแสดงข้อมูล PDPA ก่อนซ่อนอัตโนมัติ (`pdpaRevealSeconds`) | `Number` (15–120 วินาที) | ฮาร์ดโค้ด `45` วินาที (`CitizenIdShield.tsx:48`, `/api/pdpa/reveal/route.ts:94`) | ใช้ `config_json` | **สูง** |
| **2. ความปลอดภัย บัญชี & PDPA** | เวลาออกจากระบบอัตโนมัติเมื่อไม่ใช้งาน (`sessionTimeoutMinutes`) | `Number` (15–120 นาที) | ฮาร์ดโค้ด `45` นาที / แจ้งเตือน `44` นาที (`src/app/layout.tsx:68`) | ใช้ `config_json` | **สูง** |
| **2. ความปลอดภัย บัญชี & PDPA** | ความยาวรหัสผ่านขั้นต่ำ (`minPasswordLength`) | `Number` (8–16 ตัวอักษร) | ฮาร์ดโค้ด `MIN_PASSWORD_LENGTH = 8` (`src/lib/auth/passwordPolicy.ts:10`) | ใช้ `config_json` | สูง |
| **2. ความปลอดภัย บัญชี & PDPA** | จำกัดจำนวนครั้งล็อกอินผิดพลาด (`loginMaxAttempts` / `windowMinutes`) | `Number` | ฮาร์ดโค้ด `15` นาที (`src/app/api/auth/login/route.ts:11`) | ใช้ `config_json` | กลาง |
| **2. ความปลอดภัย บัญชี & PDPA** | อนุญาตให้ส่งออกเบอร์โทรไม่ปิดบังใน CSV สำหรับ Admin (`exportFullContactForAdmin`) | `Toggle` | ฮาร์ดโค้ดตาม Role (`src/lib/exports/hrExports.ts:9-11`) | ใช้ `config_json` | สูง |
| **3. งานวันลาและทะเบียนบุคลากร** | เกณฑ์แจ้งเตือนใบอนุญาตฯ ใกล้หมดอายุ (`licenseWarningDays`) | `Number` (30–180 วัน) | ฮาร์ดโค้ด `90` วัน (`src/lib/regulations/khurusapha-and-pa.ts:102` + `ViewRegLicense.tsx:501`) | ใช้ `config_json` | **สูง** |
| **3. งานวันลาและทะเบียนบุคลากร** | ช่วงปีแจ้งเตือนบุคลากรใกล้เกษียณ (`retirementForecastYears`) | `Number` (1–10 ปี) | ฮาร์ดโค้ด `5` ปี (`ViewStaffDirectory.tsx:248`) | ใช้ `config_json` | กลาง |
| **3. งานวันลาและทะเบียนบุคลากร** | เปิด/ปิดการบันทึกใบลาย้อนหลังสำหรับครูทั่วไป (`allowSelfRetroLeave`) | `Toggle` | เปิดเฉพาะ Admin/HR หรือตรวจสิทธิ์ใน `ViewRetroLeave.tsx` | ใช้ `config_json` | สูง |
| **4. วิชาการ ตารางสอน & PA** | ล็อกตารางสอนภาคเรียนปัจจุบันแบบด่วน (Quick Link / Status Indicator) | `Status + Action` | จัดการใน `timetable_settings.is_locked` (`ViewTimetable.tsx:313`) — แสดงสถานะและลิงก์ไปจัดการโดยไม่ซ้ำซ้อน | ไม่ต้อง | กลาง |
| **4. วิชาการ ตารางสอน & PA** | เกณฑ์ชั่วโมงสอนขั้นต่ำครู (ว 9/2564) (`w9MinTeachingHours`) | `Number` (ค่าเริ่มต้น 12 ชม. + 20 ชม.รวม) | ฮาร์ดโค้ดใน `src/lib/regulations/timetable-utils.ts` & `khurusapha-and-pa.ts` | ใช้ `config_json` | ต่ำ (ตามระเบียบ ก.ค.ศ. คงที่ แต่ดูอ้างอิงได้) |
| **5. ส่งออก พิมพ์ & บำรุงรักษาระบบ** | โหมดปิดปรับปรุงระบบแบบอ่านอย่างเดียว (`maintenanceReadOnlyMode`) | `Toggle` (Superuser เท่านั้น) | ยังไม่มีในโค้ด (ป้องกันการแก้ไขข้อมูลขณะตรวจรายงานประจำปี/เลื่อนขั้น) | ใช้ `config_json` | **สูง** |
| **5. ส่งออก พิมพ์ & บำรุงรักษาระบบ** | คืนค่าเริ่มต้นของระบบ & ล้างแคชอุปกรณ์ (`resetDefaults`) | `Action` (พร้อม Close-Locked `ConfirmModal`) | มีปุ่มเดิมใน `SystemSettingsTab.tsx:120` (ยังไม่มี ConfirmModal ยืนยัน) | ไม่ต้อง | สูง |

---

## 4. แนวทางออกแบบหน้าจอใหม่แบบรายการตาราง (Grouped List / Table UI Blueprint)

### 4.1 โครงสร้างหน้าจอแบบ High-Density Grouped List (แทนการ์ดใหญ่ 2×2)
แทนที่กล่องการ์ด 4 กล่องขนาดใหญ่ใน `SystemSettingsTab.tsx` ด้วยโครงสร้าง **Single-Column Grouped Settings List** ที่อ่านและสแกนได้เร็วกว่ามาก:
1. **Top Action Bar (บรรทัดเดียว):**
   - ซ้าย: หัวข้อ `ตั้งค่าระบบ` + ป้ายสถานะซิงก์ (`ซิงค์ทั้งระบบแล้ว` / `มีการเปลี่ยนแปลงที่ยังไม่บันทึก`)
   - ขวา: `ExpandableSearch` (ค้นหาชื่อการตั้งค่าได้ทันที), ตัวกรองหมวดหมู่แบบ Pill (`ทั้งหมด | การแสดงผล | ความปลอดภัย | วันลา/ทะเบียน | ระบบ`), ปุ่ม `บันทึกการตั้งค่า` (`h-9`, แสดงเมื่อมีการแก้ไข)
2. **Grouped Section Table (5 หมวดชัดเจน):**
   - แต่ละหมวดใช้กล่องการ์ดเดียว (`rounded-2xl border divide-y`) มี Section Header กะทัดรัด (ไอคอน Lucide + ชื่อหมวด)
   - แต่ละแถว (`px-5 py-3.5 flex items-center justify-between gap-4`):
     - **ฝั่งซ้าย:** ชื่อการตั้งค่า (ตัวหนา `text-sm`) + คำอธิบายสั้น 1 บรรทัด (`text-xs text-slate-500`) + ป้ายค่าเริ่มต้นหากต่างจากค่ามาตรฐาน
     - **ฝั่งขวา:** ตัวควบคุมขนาดกะทัดรัด (`Toggle` Switch, `Select h-9`, `Number Input h-9 w-24` พร้อมหน่วยเช่น `วัน`/`วินาที`/`นาที`, หรือปุ่ม `Action`)
3. **ความปลอดภัยก่อนคืนค่าเริ่มต้น:**
   - ปุ่ม `คืนค่าเริ่มต้น` ในหมวด 5 เปิด Close-Locked `ConfirmModal` เพื่อป้องกันการเผลอกดรีเซ็ต

### 4.2 ข้อพิจารณาด้านฐานข้อมูล (SQL Migration Strategy)
- ตาราง `system_settings` ปัจจุบันเก็บคอลัมน์แบบ Fixed Schema (`theme_mode`, `preferred_view`, `compact_mode`, `mask_citizen_id`, `fiscal_year`, `current_term`, `academic_year`) **ยังไม่มีคอลัมน์ JSONB**
- **แนวทางที่สะอาดและยืดหยุ่นที่สุด (1-Column Future-Proof Migration):**
  - เพิ่มเพียง 1 คอลัมน์ใน Migration เดียว (`026_system_settings_config_json.sql`):
    ```sql
    ALTER TABLE public.system_settings
      ADD COLUMN IF NOT EXISTS config_json JSONB NOT NULL DEFAULT '{}'::jsonb;
    ```
  - คงคอลัมน์เดิมทั้ง 7 คอลัมน์ไว้ 100% เพื่อ Backward Compatibility และเก็บการตั้งค่านโยบายใหม่ทั้งหมดใน `config_json` พร้อมฟังก์ชัน Merge + Validation ฝั่ง Server ใน `serverDb.ts` — ทำให้ในอนาคตสามารถเพิ่มการตั้งค่าใหม่ได้ตลอดโดย **ไม่ต้องสร้าง SQL Migration เพิ่มอีกเลย**
