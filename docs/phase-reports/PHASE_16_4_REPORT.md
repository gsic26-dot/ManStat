# รายงานผลการดำเนินงาน Phase 16.4 (FINAL MOBILE PHASE): Admin Center Responsive Overhaul, System-Wide `90dvh` Modal Standard & Touch Target Polish (`40–44px`)

**วันที่ดำเนินการ:** 1 ธันวาคม 2569  
**ขอบเขตงาน:** ปิดงาน Mobile UX/UI เฟสสุดท้าย (**Phase 16.4**) ครอบคลุมศูนย์ผู้ดูแลระบบ (`/admin`), ตัวจัดการข้อมูลวิชาการและปีงบประมาณ, มาตรฐาน Modal `max-h-[90dvh]` ทั้งระบบ, การตั้งค่า และ Touch Targets ของคอมโพเนนต์ความปลอดภัย PDPA (รวม 17 ไฟล์) — **ZERO Desktop (`>= 1024px`) UI Regression**, **ZERO SQL Migrations**, **ZERO API/Logic Changes**, **ZERO PrintView Changes**, และคงมาตรฐาน Phase 15.4.1 (`h-9`/`h-7`/`h-10`) บน Desktop 100%

---

## 1. สรุปการเปลี่ยนแปลงตามไฟล์เป้าหมาย (17 ไฟล์)

### 1.1 ศูนย์ผู้ดูแลระบบ (`src/app/admin/page.tsx`)
- **Top Header (แก้ P0 ล้นจอ `360px`):** ซ่อนข้อความ `"กลับสู่หน้าหลัก"` บน `< sm` (`<span className="hidden sm:inline">`) เหลือปุ่มลูกศร `h-10 w-10 sm:h-auto sm:w-auto` พร้อม `aria-label`, เพิ่ม `min-w-0 flex-1` และ `truncate` บนหัวข้อ `ศูนย์ผู้ดูแลระบบ` และ `shrink-0` ที่กลุ่มปุ่มขวา
- **แถบ 6 แท็บหลัก (แก้ P0 ล้นช่อง `grid-cols-2`):** เพิ่ม `min-w-0` ที่ปุ่มแท็บและ `truncate` บนชื่อแท็บ `คณะกรรมการสถานศึกษา`, `ข้อมูลสถานศึกษา`, `ปีงบประมาณและวันหยุด` โดยคงความสูง `h-10` ของ Phase 15.4.1 บน Desktop 100%
- **Board Modal:** ปรับเป็น `max-h-[90dvh] flex flex-col overflow-hidden` พร้อมส่วนเนื้อหา `flex-1 min-h-0 overflow-y-auto` และ Footer `flex-wrap gap-2`
- **ตาราง, ปุ่มไอคอน, PDPA & Toast:** ขยายปุ่มไอคอนในแถวบุคลากรจาก `26px` เป็น `min-h-10 min-w-10 sm:min-h-0 sm:min-w-0`, ลด `pl-14` เป็น `pl-4 sm:pl-14` ใน PDPA expanded row, เพิ่ม `max-w-full overflow-x-auto` ให้แถบตัวกรอง PDPA (คง `h-9`/`h-7` บน Desktop) และแก้ Toast เป็น `inset-x-4 sm:inset-x-auto sm:right-6 sm:w-auto sm:max-w-md`

### 1.2 ตัวจัดการวิชาการและปีงบประมาณ (`SchoolAcademicManager.tsx`, `FiscalPeriodManager.tsx`)
- **`SchoolAcademicManager.tsx` (แก้ P0 `ClassroomStepper` ถูกบีบเหลือ `17px`):** เปลี่ยนแถวกรอกจำนวนนักเรียน/ห้องเรียนทั้งรอบ 10 มิ.ย. และ 10 พ.ย. เป็นชื่อระดับชั้นด้านบน (`col-span-2 sm:col-span-1`) + `grid-cols-2 sm:grid-cols-3` ด้านล่าง, ขยาย `ClassroomStepper` เป็น `h-10 sm:h-8` + `text-base sm:text-xs`, ขยายปุ่มล็อกเป็น `h-9 w-9 sm:h-7 sm:w-7` และเพิ่ม `flex-wrap` ที่แถบเลือกปีการศึกษา
- **`FiscalPeriodManager.tsx` (แก้ P0 Layout แท็บเล็ต `768px` พัง):** แยกแถวบน (วันที่ประเมิน + อ้างอิงยอดนักเรียน) ออกจากแถวล่าง (`border-t` Auto-Unlock Lead Days) ด้วย `space-y-2.5` และปรับ `<select>` / `<input>` เป็น `text-base sm:text-xs`

### 1.3 บัญชีผู้ใช้และการตั้งค่า (`StaffEditModal.tsx`, `ResetPasswordModal.tsx`, `UserSettingsModal.tsx`, `PreferencesFormBody.tsx`, `SystemSettingsTab.tsx`)
- **`StaffEditModal.tsx`:** เพิ่ม `max-h-[90dvh] overflow-hidden` บนการ์ด Modal และเปลี่ยนความสูงเนื้อหากลางจาก `h-[460px] sm:h-[500px]` เป็น **`flex-1 min-h-0 overflow-y-auto sm:h-[500px] sm:flex-none`** ป้องกันหัว Modal ถูกตัดบนมือถือ
- **`ResetPasswordModal.tsx` & `UserSettingsModal.tsx`:** ใช้มาตรฐาน `max-h-[90dvh] flex flex-col overflow-hidden` + body เลื่อนได้, ขยายปุ่มปิด `X` เป็น `h-9 w-9 sm:h-8 sm:w-8` และปรับช่องรหัสผ่านเป็น `text-base sm:text-sm`
- **`PreferencesFormBody.tsx` & `SystemSettingsTab.tsx`:** เปลี่ยนกริดตัวเลือกมุมมองเป็น `grid-cols-1 sm:grid-cols-2` และปรับ `<select>` 3 ช่อง + `<input type="number">` 5 ช่องใน `SystemSettingsTab` เป็น `text-base sm:text-xs` (คงสัดส่วนปุ่ม `h-9`/`h-7`/`min-w-[144px]` ของ Phase 15.4.1)

### 1.4 มาตรฐาน `90dvh` Modal ทั่วระบบ (6 Modals)
- **`EvaluationAgreementModal.tsx`, `SubjectCatalogModal.tsx`, `AcademicDeliverablesModal.tsx`, `CurriculumAuditModal.tsx`, `PaStaffDetailModal.tsx`, `ConfirmModal.tsx`:** เปลี่ยน `90vh`/`92vh`/`88vh` เป็น `max-h-[90dvh] flex flex-col overflow-hidden` (หรือ `max-h-[90dvh] overflow-y-auto` สำหรับ ConfirmModal), ปรับ padding มือถือเป็น `p-4 sm:p-6`, ขยายปุ่มปิด `X` และปุ่มพิมพ์เป็น `h-9 w-9 sm:h-8 sm:w-8` / `h-9 w-9 sm:h-7 sm:w-7` และเพิ่ม `flex-wrap` ใน Footer

### 1.5 คอมโพเนนต์ความปลอดภัย PDPA (`PhoneShield.tsx`, `CitizenIdShield.tsx`, `InactivityGuard.tsx`)
- **`PhoneShield.tsx` & `CitizenIdShield.tsx`:** ขยายพื้นที่แตะปุ่มเปิดดูข้อมูลจาก `20–28px` เป็น `min-h-10 min-w-10 sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center -my-2 sm:my-0` โดยไม่เพิ่มความสูงแถวตารางบน Desktop
- **`InactivityGuard.tsx`:** เพิ่ม `max-h-[90dvh] overflow-y-auto` บน Modal แจ้งเตือนหมดเวลาเซสชัน

---

## 2. Final Mobile Readiness Closure Scorecard (Phases 16.1–16.4)

สรุปการปิดประเด็นทั้ง **53 รายการ** จากรายงาน [MOBILE_UX_UI_AUDIT.md](../audits/MOBILE_UX_UI_AUDIT.md) ครบทั้ง 7 แกนหลัก:

| ระดับความรุนแรง | จำนวนที่พบใน Audit | ปิดงานแล้ว (Phase 16.1–16.4) | สถานะ |
|---|---:|---:|---|
| **P0 (วิกฤต — ใช้งานไม่ได้ / ล้นจอ / ถูกตัดขาด)** | 15 | **15 / 15 (100%)** | ปิดครบทุกรายการ |
| **P1 (สูง — Modal ตัดหัว / iOS Auto-Zoom / ปุ่มเล็ก / Scroll ยาก)** | 24 | **24 / 24 (100%)** | ปิดครบทุกรายการ |
| **P2 (ปานกลาง — Touch Targets / `dvh` / Padding / Toast)** | 14 | **14 / 14 (100%)** | ปิดครบทุกรายการ |
| **รวมทั้งหมด** | **53** | **53 / 53 (100%)** | **พร้อมใช้งานเต็มรูปแบบบน `360px–430px` และ `768px`** |

### ความคืบหน้าคะแนนความพร้อม 7 แกนหลัก (ก่อน → หลัง Phase 16.1–16.4)
1. **App Shell, Top Header & Mobile Navigation:** `6.0` → **`9.5 / 10`** (Phase 16.1 + 16.4)
2. **Tab Bars & Segmented Controls:** `6.0` → **`9.5 / 10`** (Phase 16.2 + 16.3 + 16.4)
3. **Page Headers, Toolbars, `ExpandableSearch` & `FilterToggleButton`:** `5.5` → **`9.5 / 10`** (Phase 16.1 + 16.3)
4. **Data Tables vs Card Views & Horizontal Overflow:** `5.0` → **`9.5 / 10`** (Phase 16.2 + 16.3)
5. **Complex & Touch-Interactive Views (Leave / Timetable / Analytics / OrgChart):** `4.5` → **`9.5 / 10`** (Phase 16.2 + 16.3)
6. **Modals, Forms & Touch Ergonomics (`90dvh` + `40–44px` + Anti-Zoom):** `4.5` → **`9.5 / 10`** (Phase 16.1 + 16.2 + 16.4)
7. **Global CSS, Viewport & Safe Areas (`viewportFit: cover`, `100dvh`, `overflow-x: clip`):** `5.5` → **`9.5 / 10`** (Phase 16.1)

---

## 3. ผลการตรวจสอบคุณภาพ (Verification)
- `npx tsc --noEmit`: 0 errors
- `npm run lint`: 0 errors
- `npm test`: 347/347 tests passing
- `npm run build`: Production build ผ่านสมบูรณ์
