# รายงานผลการดำเนินงาน Phase 15.3 — Replace Internal Employee Codes (`EXE`/`TCH`) with Official Position Number (`เลขที่ตำแหน่ง` / `positionNo`) Across User-Facing UI Views

- **โครงการ:** ManStat-Modern (โรงเรียนชุมชนบ้านตะขบ)
- **วันที่ดำเนินการ:** 2026-11-30
- **ขอบเขต:** เปลี่ยนการแสดงรหัสล็อกอินภายใน (`employeeCode`) เป็น **`เลขที่ตำแหน่ง` (`positionNo`)** ครบทั้ง **8 จุด (ใน 5 ไฟล์หน้าผู้ใช้งานทั่วไป)** ตามรายงาน `docs/audits/STAFF_SUBTITLE_UI_INVENTORY.md` — **ZERO new SQL migrations**, **ZERO DB schema changes**, ไม่แตะหน้าหลังบ้าน/จัดการบัญชี (`/admin`, `StaffEditModal`, `ResetPasswordModal`) และไม่แตะ `*PrintView.tsx`
- **สกิลที่ค้นพบและนำมาใช้งาน (Skills Discovered & Applied):**
  - `no-emoji-ui-standard` — คงมาตรฐาน Zero-Emoji 100%
  - `ponytail` — แก้ไขเฉพาะ 8 จุดเป้าหมายอย่างแม่นยำพร้อมรองรับการค้นหาด้วย `positionNo`

---

## 1. ตารางสรุปการเปลี่ยนแปลงครบทั้ง 8 จุด (Before → After)

| ลำดับ | ไฟล์ / หน้า | ตำแหน่งที่แก้ไข | เดิม (Before) | ใหม่ (After) |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `src/components/navigation/UserProfileDropdown.tsx` | แถบโปรไฟล์ผู้ใช้ด้านบน | `{displayPosition} • {displayCode}` | **`{displayPosition}`** เท่านั้น (ลบ `displayCode` ที่ไม่ใช้ออก) |
| 2 | `src/components/views/ViewStaffDirectory.tsx` | Table Row ใต้ชื่อ | `รหัส: {teacher.employeeCode}` | **`เลขที่ตำแหน่ง {teacher.positionNo}`** เมื่อมีค่า (หากว่างซ่อนบรรทัดรองเพื่อให้ชื่ออยู่บรรทัดเดียวสะอาดตา) + รองรับค้นหาด้วย `positionNo` |
| 3 | `src/components/views/ViewStaffDirectory.tsx` | Table Expanded Accordion | `รหัสบุคลากร: {teacher.employeeCode}` | **`เลขที่ตำแหน่ง: {teacher.positionNo?.trim() \|\| '-'}`** |
| 4 | `src/components/views/ViewStaffDirectory.tsx` | Card Detail Modal | `รหัสบุคลากร: {selectedTeacher.employeeCode}` | **`เลขที่ตำแหน่ง: {selectedTeacher.positionNo?.trim() \|\| '-'}`** |
| 5 | `src/components/views/ViewRegStanding.tsx` | Table Row ใต้ชื่อ | `{teacher.employeeCode}` | **`เลขที่ตำแหน่ง {teacher.positionNo}`** เมื่อมีค่า (หากว่างซ่อนบรรทัดรอง) + รองรับค้นหาด้วย `positionNo` |
| 6 | `src/components/views/ViewOfficialReports.tsx` | กลุ่ม 1 ข้าราชการ ใต้ชื่อ | `{t.employeeCode}` | **`เลขที่ตำแหน่ง {t.positionNo}`** เมื่อมีค่า (หากว่างซ่อนบรรทัดรอง) |
| 7 | `src/components/views/ViewOfficialReports.tsx` | กลุ่ม 2 สายสนับสนุน ใต้ชื่อ | `{t.employeeCode}` | **ลบข้อความบรรทัดรองออกทั้งหมด** (คอลัมน์ข้างเคียงแสดงตำแหน่ง + `สายสนับสนุน` อยู่แล้ว) |
| 8 | `src/components/views/ViewSalaryHistory.tsx` | Table Expanded Detail Header | `รหัสบุคลากร: {teacher.employeeCode \|\| teacher.id}` | **`เลขที่ตำแหน่ง: {teacher.positionNo?.trim() \|\| '-'}`** |

---

## 2. การคุ้มครองหน้าหลังบ้านและมาตรฐานที่คงเดิม
- คงการแสดง `employeeCode` ครบทั้ง 5 จุดในหน้าจัดการบัญชี (`/admin/page.tsx`, `StaffEditModal.tsx`, `ResetPasswordModal.tsx`) เพื่อใช้จัดการ Username และรีเซ็ตรหัสผ่าน
- ไม่แก้ไขหน้าแสดงตำแหน่งอย่างเดียว (`ViewRegLicense`, `ViewRegScout`, `ViewWorkload`, `ViewLeaveRequests`, `ViewTimetable`) และไม่แก้ไขไฟล์พิมพ์ `*PrintView.tsx`
- รองรับ Light Mode / Dark Mode และแสดงเลขที่ตำแหน่งด้วยตัวเลขอารบิก (`0-9`, `font-mono`) ครบทุกจุด

---

## 3. ผลการตรวจสอบคุณภาพ (Verification Gates)

| การตรวจสอบ | คำสั่ง | ผลลัพธ์ |
| :--- | :--- | :--- |
| TypeScript Strict Check | `npx tsc --noEmit` | ผ่าน (0 errors) |
| ESLint Check | `npm run lint` | ผ่าน (0 errors) |
| Unit & Regression Tests | `npm test` | ผ่านครบ **343 / 343 tests** (100 suites, 0 failed) |
| Production Build | `npm run build` | ผ่าน (Next.js 16.4.6 Turbopack compiled cleanly) |
