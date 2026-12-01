# รายงานผลการตรวจสอบและแก้ไข Phase 17.2.1: ตรวจสอบสาเหตุหน้าจอ PC ไม่เปลี่ยน & รวมโค้ด Desktop Sidebar + Mobile Drawer เป็น Single Canonical Renderer (ManStat-Modern)

- **วันที่ดำเนินการ:** 2026-12-01
- **วัตถุประสงค์:** ตรวจสอบเชิงลึก (Forensic Inspection) กรณีผู้ใช้รายงานว่าบน PC (`>= 1024px`) เมนูด้านซ้ายยังไม่เปลี่ยนแปลงหลัง Phase 17.1 & 17.2 และปรับปรุงสถาปัตยกรรมเมนูให้ Desktop และ Mobile ใช้ข้อมูลและตัวเรนเดอร์ชุดเดียวกัน 100%

---

## 1. สาเหตุหลักที่พบ (Root Cause)

1. **สาเหตุหลัก (Deployment / Git State):** จากการตรวจสอบ `git log -n 5 --oneline` และ `git status --short` พบว่า commit ล่าสุดที่ push ขึ้น `origin/main` ยังอยู่ที่ **`a46d91f` (Phase 16.4)** โดยไฟล์ที่แก้ไขใน Phase 17.1 และ Phase 17.2 ทั้งหมด (28 ไฟล์) ยังคงอยู่ใน Working Tree ในเครื่อง (`D:\ManStat-Modern`) **ยังไม่ได้ `git commit` และ `git push` ขึ้น `origin/main` / Vercel** ทำให้หน้าเว็บบน Production ยังแสดงโค้ดเดิมของ Phase 16.4 อยู่
2. **การตรวจพบเชิงโครงสร้างในโค้ด (`src/app/page.tsx`):** แม้โค้ดในเครื่องจะไม่มีข้อความเก่า (`หมวด 1:` – `หมวด 4:`, `สถิติและภาพรวม`, `การเลื่อนเงินเดือน`) และไม่มีคลาส `lg:rounded-*` ที่ขัดกับ Google Pill Bar แล้ว แต่ Desktop Sidebar (`<aside className="hidden lg:block ...">`) และ Mobile Drawer (`lg:hidden`) ยังเขียนแยกกันเป็น JSX ซ้ำซ้อนกว่า 550 บรรทัด ซึ่งเสี่ยงต่อการเกิดความไม่ตรงกันระหว่าง PC กับ Mobile ในอนาคต

---

## 2. การแก้ไขที่ดำเนินการ (Exact Fixes Made)

- **[`src/app/page.tsx`](../../src/app/page.tsx):**
  - สร้างคอนฟิกกลาง **`SIDEBAR_NAV_GROUPS`** (4 หมวดหมู่: `ภาพรวม`, `งานวันลา`, `งานบุคคลและทะเบียน`, `บริหารงานและวิชาการ`) พร้อมลำดับเมนูและชื่อมาตรฐาน 1:1 ครบทุกข้อ
  - สร้างฟังก์ชันกลาง **`renderNavigationGroups(variant: 'desktop' | 'mobile')`** ใช้ร่วมกันทั้ง Desktop Sidebar (`lg+`) และ Mobile Drawer (`< lg`) ลดโค้ดซ้ำซ้อนลงกว่า 500 บรรทัด และรับประกันว่า PC กับ Mobile จะแสดงผลตรงกัน 100% เสมอ
  - ปรับปุ่ม Utility ด้านล่าง (`ศูนย์ผู้ดูแลระบบ` และ `แจ้งปรับปรุงระบบ`) ทั้งฝั่ง Desktop และ Mobile ให้ใช้ `min-w-0 flex-1 truncate text-left` + `shrink-0` และ `title` ครบทุกปุ่ม (คง `min-h-[40px]` บน Mobile)

---

## 3. ผลการตรวจสอบ Phase 17.1 & 17.2 บน Desktop (`>= 1024px`)

- **Sidebar & Mobile Drawer:** ไม่มีคำนำหน้า `หมวด 1:`–`หมวด 4:`, หัวข้อหมวดหมู่ใช้ `text-[13px] font-semibold tracking-tight text-slate-700 dark:text-slate-300`, ปุ่มเมนูทุกปุ่มใช้ `min-w-0 flex-1 truncate text-left text-sm` + `title`, ลำดับหมวด `บริหารงานและวิชาการ` เรียงตรงตามสเปก (`โครงสร้างองค์กร` → `คณะกรรมการสถานศึกษา` → `ภาระงาน 4 ฝ่าย` → `ตารางสอนและหลักสูตร`)
- **Google Pill Bar (Phase 17.1):** ตรวจสอบทั้ง `src/` แล้ว ไม่พบคลาส `lg:rounded-md` / `lg:rounded-lg` / `lg:rounded-xl` ที่ขัดกับ `rounded-full` ของ Material 3 Pill Bar ใน `SegmentedTabs.tsx`, `src/app/admin/page.tsx`, `SystemSettingsTab.tsx`, `ViewLeaveHub.tsx`, `ViewStaffDirectory.tsx`, `ViewWorkload.tsx`, และ `ViewTimetable.tsx`

---

## 4. ผลการตรวจสอบคุณภาพ (Verification Results)

- `npx tsc --noEmit`: ผ่าน (0 errors)
- `npm run lint`: ผ่าน (0 errors)
- `npm test`: ผ่านครบ 347/347 tests (100 suites, 0 failures)
- `npm run build`: ผ่าน (Next.js Production Build สมบูรณ์)
