# รายงานผลการดำเนินงาน Phase 17.1: ยกระดับแถบเมนูแท็บแนวนอนและ Segmented Pill Bar ทั้งระบบเป็นสไตล์ Google Material 3 Pill Navigation (ManStat-Modern)

- **วันที่ดำเนินการ:** 2026-12-01
- **ขอบเขตงาน:** สแกนโค้ดทั้งระบบ (`src/**/*.tsx`) เพื่อรวบรวมแถบแท็บแนวนอน (Horizontal Tab Bars) และแถบตัวกรองแบบ Segmented Pill Bars ทั้งหมด จากนั้นยกระดับดีไซน์ให้เป็นมาตรฐานเดียวกันแบบ **Google Material 3 Floating Pill Navigation Bar** รองรับทั้ง **Light Mode** และ **Dark Mode** โดยคงความเข้ากันได้บนมือถือ (`360px–430px`) และแท็บเล็ต (`768px`) จาก Phase 16.1–16.4
- **ข้อกำหนดความปลอดภัยและขอบเขต:**
  - ไม่มีการสร้างหรือแก้ไข SQL Migration ใด ๆ
  - ไม่มีการแก้ไข API, Database, Business Logic หรือไฟล์ `*PrintView.tsx`
  - คงมาตรฐาน Zero-Emoji 100% (ใช้ไอคอน Lucide SVG เท่านั้น), ตัวเลขอารบิก (`0-9`), และ Modal Close Lock
  - ไม่กระทบ Vertical Sidebar, Mobile Bottom Navigation Bar และปุ่มสลับมุมมองตาราง/การ์ดแบบไอคอนเดี่ยว (`h-9 w-9`)

---

## 1. มาตรฐานดีไซน์ Google Material 3 Pill Bar ที่นำมาใช้ทั้งระบบ

| องค์ประกอบ | Light Mode | Dark Mode |
| :--- | :--- | :--- |
| **Outer Pill Track** | `bg-slate-100/90 border border-slate-200/80` (`rounded-full` สำหรับแถวเดียว / `rounded-2xl sm:rounded-full` หรือ `rounded-2xl lg:rounded-full` สำหรับกริดหลายแถวบนมือถือ) | `dark:bg-[#13151a] dark:border-white/[0.08]` |
| **Active Pill** | `rounded-full bg-[#d3e3fd] text-[#041e49] font-semibold` | `dark:bg-[#004a77] dark:text-[#c2e7ff] font-semibold` |
| **Inactive Pill** | `rounded-full bg-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-200/60` | `dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.06]` |
| **Count Badge ภายใน Pill** | Active: `rounded-full bg-[#041e49]/10 text-[#041e49]` / Inactive: `bg-slate-200/80 text-slate-600` | Active: `dark:bg-[#c2e7ff]/20 dark:text-[#c2e7ff]` / Inactive: `dark:bg-white/[0.08] dark:text-slate-300` |
| **Mobile Ergonomics** | แถบ 4–6 รายการหรือ Filter Strip ใช้ `max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden` หรือ Responsive Grid เพื่อไม่ให้ล้นจอ `360px` พร้อมความสูงแตะสะดวก (`min-h-[38px]`–`h-10` และ `h-9`/`h-7` สำหรับแถบเครื่องมือ Phase 15.4.1) | คงคอนทราสต์และระยะห่างเท่ากันใน Dark Mode |

---

## 2. ตารางสรุปแถบเมนูแท็บและ Segmented Pill Bar ทั้งหมดที่สแกนพบและปรับปรุง (18 จุดใน 13 ไฟล์)

| ลำดับ | ไฟล์ (File Path) | คอมโพเนนต์ / ตำแหน่ง (Component / Section) | ก่อนปรับปรุง (Before) | หลังปรับปรุง (After — Google M3 Pill Bar) |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `src/components/ui/SegmentedTabs.tsx` | คอมโพเนนต์กลาง `SegmentedTabs` (รองรับ `size="md" \| "sm"`) | `rounded-2xl` track + `rounded-xl` ปุ่มขาว/เทาเข้ม (`#1E293B`) + badge `rounded-md` | `rounded-full` / responsive pill track (`dark:bg-[#13151a]`) + ปุ่ม `rounded-full` Tonal Blue (`#d3e3fd`/`#041e49`, Dark `#004a77`/`#c2e7ff`) + badge `rounded-full` + รองรับ `size="sm"` (`h-9`/`h-7`) |
| 2 | `src/components/views/ViewLeaveReportsHub.tsx` | แท็บรายงานและสถิติวันลา (2 แท็บ) | ใช้ `SegmentedTabs` รุ่นเดิม (เหลี่ยมมน `rounded-xl`) | อัปเกรดอัตโนมัติผ่าน `SegmentedTabs` เป็น M3 Pill Bar |
| 3 | `src/components/views/ViewWorkload.tsx` | แท็บภาระงาน (3 แท็บ: สอน / งาน 4 ฝ่าย / PA) | ใช้ `SegmentedTabs` รุ่นเดิม (เหลี่ยมมน `rounded-xl`) | อัปเกรดอัตโนมัติผ่าน `SegmentedTabs` เป็น M3 Pill Bar (`rounded-2xl sm:rounded-full`) |
| 4 | `src/components/views/ViewTimetable.tsx` | แท็บตารางสอน (6 แท็บ) | ใช้ `SegmentedTabs` รุ่นเดิม (เหลี่ยมมน `rounded-xl`) | อัปเกรดอัตโนมัติผ่าน `SegmentedTabs` เป็น M3 Pill Bar (`rounded-2xl lg:rounded-full`) |
| 5 | `src/components/views/ViewPersonnelHub.tsx` | แท็บศูนย์งานทะเบียนประวัติบุคลากร (4 แท็บ) | โค้ด Custom `rounded-lg` + `rounded-md` ซ้ำซ้อน 64 บรรทัด | รีแฟกเตอร์มาใช้คอมโพเนนต์กลาง `SegmentedTabs` (`grid-cols-2 lg:grid-cols-4`) เป็น M3 Pill Bar |
| 6 | `src/components/views/ViewLeaveHub.tsx` | แท็บรายการคำร้องขอลา / ติดตามสถานะ (2 แท็บ + Badge นับรออนุมัติ) | กล่องหุ้มซ้อน 2 ชั้น `rounded-lg` + ปุ่ม `rounded-md` | ปรับเป็น M3 Floating Pill Bar (`rounded-full` track + `rounded-full` pills + `role="tablist"` + badge `rounded-full`) |
| 7 | `src/components/views/ViewStaffDirectory.tsx` | แท็บประเภทบุคลากร (3 แท็บ: ทั้งหมด / ข้าราชการครู / ลูกจ้างฯ) | `rounded-xl` track + ปุ่ม `rounded-lg` สีแยก `bg-sky-600` / `bg-amber-600` | ปรับเป็น M3 Pill Bar (`rounded-2xl sm:rounded-full` track + `rounded-full` pills + Tonal Blue active + badge `rounded-full`) |
| 8 | `src/components/views/ViewStaffDirectory.tsx` | แถบกรองด่วนกลุ่มสาระการเรียนรู้ | `rounded-xl` track + ปุ่ม `rounded-lg` | ปรับเป็น M3 Pill Bar (`rounded-2xl` wrap track + `rounded-full` pills + Tonal Blue active + badge `rounded-full`) |
| 9 | `src/components/views/ViewLeaveAnalytics.tsx` | แถบสลับช่วงเวลารายงาน (`ทั้งปี` / `รอบที่ 1` / `รอบที่ 2`) | `h-10 rounded-xl` + ปุ่ม `h-8 rounded-lg bg-sky-600` | ปรับเป็น M3 Pill Bar (`h-10 rounded-full` track + `h-8 rounded-full` Tonal Blue active) |
| 10 | `src/components/views/ViewSalaryHistory.tsx` | แถบเลือกรอบปีงบประมาณ (3 สถานะ) | `rounded-xl` track + ปุ่ม `rounded-lg` | ปรับเป็น M3 Pill Bar (`rounded-2xl sm:rounded-full` track + `rounded-full` pills, คงสีเขียวมรกตสำหรับรอบปัจจุบัน และใช้ M3 Tonal Blue เมื่อดูรอบอื่น) |
| 11 | `src/components/evaluation/EvaluationWorkspace.tsx` | แถบนำทาง 5 ส่วนของแบบประเมินผลการปฏิบัติงาน | `rounded-2xl` กล่องขาว + ปุ่ม `rounded-xl bg-sky-600` | ปรับพื้นหลังเป็น M3 surface (`dark:bg-[#13151a]`) + ปุ่ม `rounded-full` Tonal Blue active + `role="tablist"` |
| 12 | `src/app/admin/page.tsx` | แถบแท็บหลัก Admin Center (6 แท็บ + Count Badges) | กล่องซ้อน 2 ชั้น `rounded-lg` + ปุ่ม `h-10 rounded-md` | ปรับเป็น M3 Floating Pill Bar (`rounded-2xl lg:rounded-full` track + ปุ่ม `h-10 rounded-full` Tonal Blue active + badge `rounded-full`, คง `min-w-0`/`truncate` จาก Phase 16.4) |
| 13 | `src/app/admin/page.tsx` | แถบกรองปีวันหยุดราชการ (`ทั้งหมด` / `ปี 25xx`) | `rounded-lg` track + ปุ่ม `rounded-md` | ปรับเป็น M3 Pill Bar (`rounded-2xl sm:rounded-full` track + `rounded-full` pills) |
| 14 | `src/app/admin/page.tsx` | แถบกรองประเภทกิจกรรม PDPA (4 ปุ่ม) | `h-9 rounded-xl` + ปุ่ม `h-7 rounded-lg bg-emerald-600` | ปรับเป็น M3 Pill Bar (`h-9 rounded-full` scrollable track + ปุ่ม `h-7 rounded-full` Tonal Blue active, คงความสูง `h-9`/`h-7` ตาม Phase 15.4.1) |
| 15 | `src/components/settings/SystemSettingsTab.tsx` | แถบกรองหมวดหมู่การตั้งค่าระบบ (5 หมวดหมู่) | `h-9 rounded-xl` + ปุ่ม `h-7 rounded-lg bg-white` | ปรับเป็น M3 Pill Bar (`h-9 rounded-full` scrollable track + ปุ่ม `h-7 rounded-full` Tonal Blue active, คงความสูง `h-9`/`h-7` ตาม Phase 15.4.1) |
| 16 | `src/components/settings/UserSettingsModal.tsx` | แท็บ Modal ตั้งค่าส่วนบุคคล (2 แท็บ: UI / ความปลอดภัย) | `rounded-xl` track + ปุ่ม `rounded-lg` | ปรับเป็น M3 Pill Bar (`rounded-full` track + `rounded-full` pills + `role="tablist"`) |
| 17 | `src/components/admin/StaffEditModal.tsx` | แท็บ Modal แก้ไขข้อมูลบุคลากร (6 แท็บ กริด 3×2 + Dirty Dot) | `rounded-xl` track + ปุ่ม `h-9 rounded-lg` | ปรับเป็น M3 Pill Grid (`rounded-2xl` track + ปุ่ม `h-9 rounded-full` Tonal Blue active + Dirty Dot ปรับสีตามสถานะ) |
| 18 | `src/components/leave/LeaveCriteriaModal.tsx` | แท็บหมวดหมู่เกณฑ์การลาใน Modal (3 แท็บ) | `rounded-xl` track + ปุ่ม `rounded-lg` | ปรับเป็น M3 Pill Bar (`rounded-full` scrollable track + `rounded-full` pills + `role="tablist"`) |
| 19* | `src/components/admin/SchoolAcademicManager.tsx` & `src/components/admin/FiscalPeriodManager.tsx` | แถบเลือกปีการศึกษา และแถบเลือกรอบปีงบประมาณในหน้า Admin | `rounded-xl` track + ปุ่ม `rounded-lg` | ปรับเป็น M3 Pill Bar (`rounded-2xl sm:rounded-full` track + `rounded-full` pills, คงสีเขียวมรกตสำหรับรอบที่ใช้งานอยู่ และ M3 Tonal Blue เมื่อดูรอบอื่น) |

---

## 3. ผลการตรวจสอบคุณภาพ (Verification Results)

- `npx tsc --noEmit`: ผ่าน (0 errors)
- `npm run lint`: ผ่าน (0 errors)
- `npm test`: ผ่านครบทุก Unit Test (0 failures)
- `npm run build`: ผ่าน (Next.js Production Build สมบูรณ์)
