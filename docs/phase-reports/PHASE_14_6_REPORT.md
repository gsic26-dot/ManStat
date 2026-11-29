# รายงานผลการดำเนินงาน Phase 14.6 — Full-System Expandable Icon Search (`ExpandableSearch`) & Collapsible Filter Toggle (`FilterToggleButton`) Standardization

- **โครงการ:** ManStat-Modern (ระบบสารสนเทศบริหารงานบุคคล โรงเรียนชุมชนบ้านตะขบ)
- **วันที่ดำเนินการ:** 2026-11-29
- **ขอบเขต:** Frontend UI/UX Standardization เท่านั้น (**ZERO new SQL migrations**, **ZERO API/DB/business-logic changes**, ไม่แตะ `*PrintView.tsx` และไม่แก้ไขรายงานเฟสก่อนหน้า)
- **มาตรฐาน UI:** Zero-Emoji (Lucide SVG ล้วน), รองรับ Light/Dark Mode เต็มรูปแบบ, คงความสามารถ Phase 14.1–14.5 ครบ 100%

---

## 1. คอมโพเนนต์มาตรฐานใหม่ (Reusable UI Primitives)

### 1.1 `src/components/ui/ExpandableSearch.tsx`
- **สถานะพับเก็บ (Default เมื่อ `value === ''`):** ปุ่มไอคอนสี่เหลี่ยมจัตุรัส (`h-9 w-9` หรือ `h-10 w-10`) ใช้ไอคอน `Search` ของ Lucide พร้อม `title` และ `aria-label` ที่ชัดเจน
- **สถานะกางออก (Inline Expand):** กางเป็นช่องพิมพ์แบบเรียบเนียนในแถวเดิมพร้อม Auto-Focus, ไอคอน `Search` ด้านซ้าย และปุ่ม `X` ด้านขวาสำหรับล้างคำค้นและพับเก็บ
- **UX Safeguards ครบ 3 ข้อ:**
  1. คลิกปุ่ม `X` → ล้างคำค้น (`onChange('')`) และพับกลับเป็นปุ่มไอคอนทันที (ใช้ `onMouseDown={e => e.preventDefault()}` เพื่อกันอาการกระพริบก่อน `onClick`)
  2. `onBlur` → พับเก็บอัตโนมัติ **เฉพาะเมื่อช่องค้นหาว่าง** หากมีคำค้นค้างอยู่จะเปิดค้างไว้ไม่ให้ผู้ใช้ลืมว่ากำลังกรองข้อมูลอยู่
  3. ปุ่ม `Escape` → เรียก `e.stopPropagation()` (ป้องกันการเผลอปิด Close-Locked Modal) พร้อมล้างคำค้นและพับเก็บ

### 1.2 `src/components/ui/FilterToggleButton.tsx`
- ปุ่มไอคอนสี่เหลี่ยมจัตุรัส (`h-9 w-9` หรือ `h-10 w-10`) ใช้ไอคอน `SlidersHorizontal` ของ Lucide
- แสดงสถานะ Active Tint (สีฟ้า `sky`) เมื่อแผงตัวกรองกางออกหรือมีตัวกรองทำงานอยู่
- แสดง **Circular Badge ตัวเลขอารบิก (`activeCount`)** ที่มุมขวาบนเมื่อมีตัวกรองที่เลือกไว้มากกว่า 0 รายการ เพื่อให้ผู้ใช้ทราบจำนวนตัวกรองที่ทำงานอยู่แม้ในขณะที่แผงตัวกรองพับเก็บอยู่

---

## 2. ตารางสแกนทั้งระบบ (Full-System Scan Inventory)

### ตารางที่ 1: ช่องค้นหาที่แปลงเป็น `ExpandableSearch` (13 จุด ใน 9 ไฟล์)

| # | โมดูล / หน้า | ไฟล์ | ตำแหน่งเดิม → ตำแหน่งใหม่ | ขนาด (`size`) |
| :---: | :--- | :--- | :--- | :---: |
| 1 | ทะเบียนประวัติบุคลากร | `src/components/views/ViewStaffDirectory.tsx` | ช่องค้นหาในแถวตัวกรอง → แถบหัวเรื่องขวาสุดข้าง `FilterToggleButton` และปุ่ม `ตาราง/การ์ด` | `sm` (`h-9`) |
| 2 | ทะเบียนใบอนุญาตประกอบวิชาชีพ | `src/components/views/ViewRegLicense.tsx` | ช่องค้นหาแบบเต็มความกว้าง → แถบหัวเรื่องขวาสุดข้างปุ่ม `ตาราง/การ์ด` และ `CSV` | `sm` (`h-9`) |
| 3 | ทะเบียนวุฒิทางลูกเสือ | `src/components/views/ViewRegScout.tsx` | การ์ดช่องค้นหาแยกแถวด้านล่าง → ย้ายขึ้นแถบหัวเรื่องขวาสุดข้าง `FilterToggleButton` และปุ่ม `ตาราง/การ์ด` | `sm` (`h-9`) |
| 4 | ทะเบียนวิทยฐานะ | `src/components/views/ViewRegStanding.tsx` | ช่องค้นหาแบบเปิดค้างในแถบเครื่องมือ → `ExpandableSearch` ในแถบเครื่องมือหลัก | `sm` (`h-9`) |
| 5 | รายการคำร้องและประวัติการลา | `src/components/views/ViewLeaveRequests.tsx` | แถวช่องค้นหาด้านบนตาราง → แถบหัวเรื่องขวาสุดข้าง `FilterToggleButton` และปุ่ม `ยื่นใบลาใหม่` | `sm` (`h-9`) |
| 6 | ติดตามสถานะคำร้องขอลา | `src/components/views/ViewLeaveTracking.tsx` | ช่องค้นหาแบบเปิดค้าง (`w-72`) ในแถบหัวเรื่อง → `ExpandableSearch` ในแถบหัวเรื่องขวาสุด | `sm` (`h-9`) |
| 7 | สรุปวันลาและรายงาน สพฐ. | `src/components/views/ViewOfficialReports.tsx` | ช่องค้นหาแบบเปิดค้างในแถวตัวกรองแยก → แถบหัวเรื่องขวาสุดข้าง `roundFilter`, `FilterToggleButton`, `Excel` และ `Print` | `sm` (`h-9`) |
| 8 | ภาระงานบริหาร — แท็บ 1 (`รายการภาระงาน`) | `src/components/views/ViewWorkload.tsx` | Grid 12 คอลัมน์แบบเปิดค้าง → แถบเครื่องมือบรรทัดเดียวข้าง `ปีการศึกษา` และ `FilterToggleButton` | `sm` (`h-9`) |
| 9 | ภาระงานบริหาร — แท็บ 2 (`ทำเนียบระบบ สพฐ. 38 ระบบ`) | `src/components/views/ViewWorkload.tsx` | แถวค้นหาแยกด้านล่าง → ย้ายขึ้นแถบเครื่องมือด้านบนข้าง `FilterToggleButton`, `ปีการศึกษา`, `CSV` และ `Print` | `sm` (`h-9`) |
| 10 | ศูนย์ผู้ดูแลระบบ — แท็บ `บุคลากร` | `src/app/admin/page.tsx` | ช่องค้นหา `max-w-md` → `ExpandableSearch` (คงปุ่ม Pill **`ยังไม่ตั้งรหัสผ่าน (X ท่าน)`** แสดงชัดเจนตลอดเวลา) | `sm` (`h-9`) |
| 11 | ศูนย์ผู้ดูแลระบบ — แท็บ `คณะกรรมการสถานศึกษา` | `src/app/admin/page.tsx` | ช่องค้นหา `max-w-md` → `ExpandableSearch` | `sm` (`h-9`) |
| 12 | ศูนย์ผู้ดูแลระบบ — แท็บ `ปีงบประมาณและวันหยุด` | `src/app/admin/page.tsx` | ช่องค้นหาในแผงวันหยุด → `ExpandableSearch` | `sm` (`h-9`) |
| 13 | ศูนย์ผู้ดูแลระบบ — แท็บ `บันทึกความปลอดภัย PDPA` | `src/app/admin/page.tsx` | ช่องค้นหา `sm:w-80` → `ExpandableSearch` | `sm` (`h-9`) |

---

### ตารางที่ 2: โมดูลที่เพิ่ม `FilterToggleButton` + แผงตัวกรองแบบพับเก็บ (Collapsible Filter Drawer — Default ปิด)

| # | โมดูล / แท็บ | ไฟล์ | ตัวกรองที่พับเก็บใน Drawer (`activeCount`) | ตัวเลือกบริบทหลักที่คงแสดงตลอดเวลา | ปุ่มล้างตัวกรอง (`RotateCcw`) |
| :---: | :--- | :--- | :--- | :--- | :---: |
| 1 | ทะเบียนประวัติบุคลากร | `src/components/views/ViewStaffDirectory.tsx` | 5 ตัวกรอง: ประเภทบุคลากร, กลุ่มสาระ, สังกัดฝ่ายงาน, วิชาเอก, ปีเกษียณ | จำนวนบุคลากรทั้งหมด, ปุ่ม `ตาราง/การ์ด`, `CSV` | มี (แสดงเมื่อ `activeCount > 0`) |
| 2 | ทะเบียนวุฒิทางลูกเสือ | `src/components/views/ViewRegScout.tsx` | 1 ตัวกรอง: ระดับวุฒิทางลูกเสือ (`levelFilter`) | ปุ่ม `ตาราง/การ์ด`, `เพิ่มข้อมูล` | มี |
| 3 | รายการคำร้องและประวัติการลา | `src/components/views/ViewLeaveRequests.tsx` | 2 ตัวกรอง: สถานะคำร้อง (`statusFilter`), ประเภทการลา (`typeFilter`) | ปุ่ม `ยื่นใบลาใหม่` | มี |
| 4 | สรุปวันลาและรายงาน สพฐ. | `src/components/views/ViewOfficialReports.tsx` | 1 ตัวกรอง: กลุ่มสาระ/ฝ่ายงาน (`deptFilter`) | **รอบการประเมิน (`roundFilter`)**, `Excel`, `Print A4` | มี |
| 5 | ภาระงานบริหาร — แท็บ 1 (`รายการภาระงาน`) | `src/components/views/ViewWorkload.tsx` | 1 ตัวกรอง: สังกัดฝ่ายงาน (`divisionFilter`) | **ปีการศึกษา (`academicYearFilter`)** | มี |
| 6 | ภาระงานบริหาร — แท็บ 2 (`ทำเนียบระบบ สพฐ.`) | `src/components/views/ViewWorkload.tsx` | 2 ตัวกรอง: ฝ่ายที่เกี่ยวข้อง (`obecDivisionFilter`), สถานะการมอบหมาย (`obecStatusFilter`) | **ปีการศึกษา (`academicYearFilter`)**, `CSV`, `Print A4` | มี |

---

### ตารางที่ 3: ช่องค้นหาภายใน Modal ที่คงแบบเปิดค้างไว้ตามเจตนา (Modal-Internal Search Inputs — Kept Expanded)

| # | คอมโพเนนต์ / Modal | ไฟล์และบรรทัด | เหตุผลที่คงแบบเปิดค้าง |
| :---: | :--- | :--- | :--- |
| 1 | `AcademicDeliverablesModal` | `src/components/timetable/AcademicDeliverablesModal.tsx` (line 349) | ช่องค้นหาภายในหน้าต่าง Modal ติดตามเอกสาร (ไม่ใช่แถบเครื่องมือหน้าหลัก) |
| 2 | `SubjectCatalogModal` | `src/components/timetable/SubjectCatalogModal.tsx` (line 529) | ช่องค้นหารายวิชาภายในหน้าต่าง Modal คลังรายวิชา (ผู้ใช้เปิด Modal เพื่อค้นหาวิชาทันที) |
| 3 | Co-Responsible Multi-Select Picker | `src/components/views/ViewWorkload.tsx` (line 2610) | ช่องค้นหาชื่อผู้ร่วมรับผิดชอบภายใน Form Modal มอบหมายงาน (Multi-Select Picker) |

---

## 3. ผลการตรวจสอบคุณภาพ (Verification Gates)

| การตรวจสอบ | คำสั่ง | ผลลัพธ์ |
| :--- | :--- | :--- |
| TypeScript Strict Check | `npx tsc --noEmit` | ผ่าน (0 errors) |
| ESLint Check | `npm run lint` | ผ่าน (0 errors) |
| Unit & Regression Tests | `npm test` | ผ่านครบ **334 / 334 tests** (100 suites, 0 failed) |
| Production Build | `npm run build` | ผ่าน (Next.js 16.4.6 Turbopack compiled cleanly) |
