# ภาพรวมโครงสร้างและสถานะปัจจุบันของโปรเจกต์ ManStat-Modern (Read-Only Snapshot)

- **วันที่สำรวจ:** 2026-12-04
- **เส้นทางโปรเจกต์:** `D:\ManStat-Modern`
- **สถานะการสำรวจ:** Read-Only 100% (ไม่มีการแก้ไขโค้ด/ฐานข้อมูลใด ๆ)

---

## 1. การตั้งค่า AI / Agent และ Skills ที่มีอยู่แล้ว

### ภายในโปรเจกต์ (`D:\ManStat-Modern`)
- **พบไฟล์:** `AGENTS.md` (113 บรรทัด) — กำหนด 5 Iron Laws (Zero GAS, Strict TypeScript, กฎหมาย ก.ค.ศ./สพฐ. ม.19/ระเบียบลา 2555/ว15/2561, PDPA/RLS/Auto-Remask/Inactivity Guard, และ Verification Gate)
- **ยังไม่พบโฟลเดอร์/ไฟล์:** `.agent/`, `.agent/rules/`, `.agent/workflows/`, `.agents/`, `.cursorrules`, `CLAUDE.md`, `.github/copilot-instructions.md`

### Global User Skills (`C:\Users\sic26\.gemini\config\skills\`)
- `caveman` — โหมดตอบกระชับประหยัดโทเค็น
- `gas-modularization` — มาตรฐานแยกโมดูล Google Apps Script (สำหรับโปรเจกต์ GAS)
- `no-emoji-ui-standard` — กฎเหล็ก Zero-Emoji ใช้ Lucide SVG ล้วน + ระยะห่าง 8px
- `ponytail` — โหมดเขียนโค้ดเท่าที่จำเป็น ไม่ over-engineer

---

## 2. Tech Stack & โครงสร้างโฟลเดอร์ (`package.json` & `src/`)

### Tech Stack หลัก
- **Framework:** Next.js `^16.4.6` (App Router + Turbopack), React `^19.3.1`
- **Language & Styling:** TypeScript `^5.9.3` (Strict Mode), Tailwind CSS `^3.4.19`, Lucide Icons `^1.73.0`
- **Database & Auth:** `@supabase/supabase-js` `^2.119.0`, `@supabase/ssr` `^0.12.7`, `pg` `^8.23.1`
- **Utilities & Tooling:** `xlsx` `^0.18.5`, `qrcode.react` `^4.2.0`, `thai-address-database` `^0.0.33`, `tsx` `^4.23.15` (`npm test` = 353 tests / 100 suites), `eslint` `^10.15.0`

### แผนผังโฟลเดอร์และจำนวนไฟล์
| โซนโฟลเดอร์ | จำนวนไฟล์ | บทบาทหลัก |
| :--- | :---: | :--- |
| `src/app/` (รวม `src/app/api/`) | 49 ไฟล์ (38 ไฟล์ใน `api/`, **37 API Routes**) | App Router Pages (`/`, `/admin`, `/login`, `/evaluations/[staffId]`, `/leave/print/[id]`, `/verify/leave/[docNo]`) และ REST API |
| `src/components/` | 64 ไฟล์ | คอมโพเนนต์ทั้งหมดของระบบ แบ่งย่อยดังนี้: |
| ├─ `src/components/views/` | 30 ไฟล์ | หน้าจอหลักทุกโมดูล + `*PrintView.tsx` + Modals วิชาการ |
| ├─ `src/components/admin/` | 5 ไฟล์ | `StaffEditModal`, `SchoolAcademicManager`, `FiscalPeriodManager`, `ResetPasswordModal` |
| ├─ `src/components/ui/` | 6 ไฟล์ | `SegmentedTabs`, `ThaiDatePicker`, `SearchableCombobox`, `ExpandableSearch`, `FilterToggleButton`, `ConfirmModal` |
| ├─ `src/components/evaluation/` | 3 ไฟล์ | `EvaluationWorkspace`, `EvaluationAgreementModal`, `EvaluationA4PrintDocument` |
| ├─ `src/components/settings/` | 3 ไฟล์ | `SystemSettingsTab`, `UserSettingsModal`, `PreferencesFormBody` |
| └─ `src/components/leave/` | 2 ไฟล์ | `SmartLeaveForm`, `LeaveCriteriaModal` |
| `src/lib/` | 94 ไฟล์ | Pure Domain Engine + DB + Auth + Exports: |
| ├─ `src/lib/regulations/` | 54 ไฟล์ | สูตรกฎหมาย สพฐ./ก.ค.ศ. + Unit Tests (ว 23/2563, ลา 2555, ม.19, ว15/2561, ตารางสอน, วิเคราะห์วิชาเอก) |
| ├─ `src/lib/auth/` | 11 ไฟล์ | RBAC (`roles.ts`), Session Cookie, Scrypt Hash, Password Policy |
| └─ `src/lib/db/` | 1 ไฟล์ | `serverDb.ts` (Monolithic Data Access Layer — 4,952 บรรทัด) |
| `src/types/` | 2 ไฟล์ | `database.types.ts` และ Type Definitions |
| `supabase/migrations/` | 28 ไฟล์ | SQL Migrations ตั้งแต่ `001` ถึง `027` |
| `docs/phase-reports/` & `docs/audits/` | 56 + 5 ไฟล์ | เอกสารรายงานเฟสและรายงานตรวจสอบ |

---

## 3. สถานะโมดูลและฐานข้อมูลล่าสุด

### 4 หมวดเมนูหลักในระบบ (16 หน้าจอหลักใน `SIDEBAR_NAV_GROUPS` + `/admin`)
1. **ภาพรวม:** `ภาพรวมระบบ` (Dashboard, KPI, Leave Rings, Promotion Radar, Pending Approvals)
2. **งานวันลา:** `ยื่นคำร้องขอลา`, `ติดตามและประวัติการลา`, `บันทึกการลาย้อนหลัง`, `รายงานและสถิติวันลา` (+ QR Verify & A4 Print)
3. **งานบุคคลและทะเบียน:** `ทะเบียนประวัติบุคลากร`, `วิเคราะห์วิชาเอกและอัตรากำลัง` (Phase 18), `ทะเบียนวิทยฐานะ`, `ทะเบียนใบอนุญาตฯ`, `ทะเบียนวุฒิลูกเสือ`, `เลื่อนเงินเดือนและประเมินผล` (+ Evaluation Workspace)
4. **บริหารงานและวิชาการ:** `โครงสร้างองค์กร`, `คณะกรรมการสถานศึกษา`, `ภาระงาน 4 ฝ่าย`, `ตารางสอนและหลักสูตร` (+ Auto-Scheduler, Deliverables, Curriculum Audit)
5. **ส่วนกลาง/ผู้ดูแล:** `ศูนย์ผู้ดูแลระบบ` (`/admin` — 6 แท็บ) และ `แจ้งปรับปรุงระบบ`

### ฐานข้อมูล & เอกสารล่าสุด
- **Migration ล่าสุด:** `027_major_manpower_quotas.sql` (`teachers.major_group` + `school_major_quotas` + RLS)
- **API Routes:** **37 endpoints** (`route.ts`) ใน `src/app/api/`
- **รายงานเฟสล่าสุด:** `PHASE_18_2_2_REPORT.md` (รวมทั้งหมด 56 ไฟล์ใน `docs/phase-reports/`)

---

## 4. สถานะ Git และไฟล์ขนาดใหญ่ที่ต้องระวัง (Large Files / Bottlenecks)

### สถานะ Git (`main`)
- **Commit ล่าสุด:** `90376a9` (`feat(hr): Phase 18.2.1-18.2.2 V23/2563 formula modal, equal-width 4-pill filter bar & quota button clarity`)
- **สถานะ Working Tree:** สะอาด (มีเพียง `M tsconfig.tsbuildinfo` ที่เป็น cache build ชั่วคราว ไม่มีงานค้าง commit/push)

### ไฟล์ขนาดใหญ่ (God Files — จุดเสี่ยง Merge Conflict สูงเมื่อหลาย Agent ทำพร้อมกัน)
| อันดับ | จำนวนบรรทัด | ไฟล์ | ความเสี่ยงเมื่อทำงานคู่ขนาน |
| :---: | :---: | :--- | :--- |
| 1 | **6,166** | `src/components/views/ViewTimetable.tsx` | ใหญ่ที่สุดในระบบ (รวม 6 แท็บตารางสอนไว้ในไฟล์เดียว) |
| 2 | **4,952** | `src/lib/db/serverDb.ts` | จุดคอขวดหลัก — ทุกโมดูลต้องแก้ไฟล์นี้เมื่อเพิ่ม DB function |
| 3 | **2,999** | `src/app/admin/page.tsx` | รวม 6 แท็บ Admin ไว้ในไฟล์เดียว |
| 4 | **2,915** | `src/components/views/ViewWorkload.tsx` | รวม 3 แท็บภาระงานไว้ในไฟล์เดียว |
| 5 | **2,678** | `src/components/admin/StaffEditModal.tsx` | ฟอร์ม 6 แท็บแก้ไขประวัติบุคลากร |
| 6 | **1,872** | `src/components/evaluation/EvaluationWorkspace.tsx` | เวิร์กสเปซประเมินผล 5 ส่วน |
| 7 | **1,736** | `src/components/views/ViewSalaryHistory.tsx` | หน้าเลื่อนเงินเดือนและประเมินผล |
| 8 | **1,487** | `src/components/views/ViewMajorManpower.tsx` | หน้าวิเคราะห์วิชาเอกและอัตรากำลัง |

---

## 5. ข้อเสนอการตั้งค่า Rules และแบ่งโซนไฟล์สำหรับทีม Agent (File Ownership Matrix)

### 5.1 โครงสร้างกฎประจำโปรเจกต์ที่ควรตั้ง (`.agent/rules/` หรืออัปเดต `AGENTS.md`)
- แปลงมาตรฐานที่ใช้จริงอยู่แล้วให้เป็นกฎถาวร: Zero-Emoji (Lucide SVG), ตัวเลขอารบิก (`0-9`), Dual Theme (Light/Dark), Google M3 Pill Bar (`SegmentedTabs`), Mobile `90dvh` / Anti-Zoom `text-base sm:text-xs`, PDPA-Safe Export/UI, และบังคับรัน `tsc + lint + test + build`

### 5.2 การแบ่งโซน File Ownership เพื่อลดการชนกันเมื่อรันหลาย Agent พร้อมกัน
1. **Zone A — Data & Schema Owner (Single Writer):** ถือสิทธิ์ `supabase/migrations/**`, `src/lib/db/serverDb.ts`, `src/types/database.types.ts` *(ห้ามให้ 2 Agent แก้ `serverDb.ts` พร้อมกัน หรือทยอยแยก `serverDb.ts` ออกเป็นไฟล์ย่อยตามโดเมน เช่น `src/lib/db/manpowerDb.ts`, `timetableDb.ts`)*
2. **Zone B — Domain & Tests Owner:** ถือสิทธิ์ `src/lib/regulations/**` + `*.test.ts` (Pure TypeScript 100% รันคู่ขนานได้ปลอดภัยที่สุด)
3. **Zone C — Feature UI Owners (แยกตามโดเมน):**
   - *Leave UI:* `src/components/leave/**`, `ViewLeave*.tsx`, `ViewRetroLeave.tsx`, `ViewOfficialReports.tsx`
   - *HR & Manpower UI:* `ViewStaffDirectory.tsx`, `ViewReg*.tsx`, `ViewMajorManpower.tsx`, `ViewSalaryHistory.tsx`, `src/components/evaluation/**`
   - *Academic & Timetable UI:* `ViewTimetable.tsx`, `ViewWorkload.tsx`, `SubjectCatalogModal.tsx`, `AcademicDeliverablesModal.tsx`
   - *Admin & Shell UI:* `src/app/admin/page.tsx`, `src/components/admin/**`, `src/components/settings/**`, `src/app/page.tsx`
4. **Zone D — Shared UI & Print Owner:** ถือสิทธิ์ `src/components/ui/**` และ `*PrintView.tsx` (แก้เฉพาะเมื่อจำเป็นและแจ้งทีมก่อน)
