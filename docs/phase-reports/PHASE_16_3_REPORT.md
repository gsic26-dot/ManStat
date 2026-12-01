# รายงานผลการดำเนินงาน Phase 16.3: Touch-Friendly Timetable (Tap-to-Place), Mobile Evaluation Workspace & Responsive HR / Workload / Salary Tables

**วันที่ดำเนินการ:** 1 ธันวาคม 2569  
**ขอบเขตงาน:** ปรับปรุงประสบการณ์ใช้งานบนมือถือ (`360px–430px`) และแท็บเล็ต (`768px`) สำหรับตารางสอน (เพิ่มโหมด Tap-to-Place), พื้นที่ประเมินผลการปฏิบัติงาน, ทะเบียนบุคลากร 4 ทะเบียน, คณะกรรมการสถานศึกษา, เงินเดือน, ภาระงาน 3 แท็บ, ผังองค์กร และข้อเสนอแนะ (รวม 11 ไฟล์) — **ZERO Desktop (`>= 1024px`) UI Regression**, **ZERO SQL Migrations**, **ZERO API/Calculation Changes**, **ZERO PrintView Changes**

---

## 1. สรุปการเปลี่ยนแปลงตามไฟล์เป้าหมาย (11 ไฟล์)

### 1.1 ตารางสอนบนหน้าจอสัมผัส (`src/components/views/ViewTimetable.tsx`)
- **เพิ่มโหมด Tap-to-Place สำหรับ Unplaced Queue (แก้ P0 จอสัมผัส):**
  - เพิ่ม state `selectedUnplacedItem` ที่เชื่อมต่อกับ `evaluateDropTargetsForSlot` เดิมจาก `drag-drop-utils.ts` โดยตรง
  - เมื่อผู้ใช้แตะการ์ดรายวิชาใน Unplaced Queue ระบบจะไฮไลต์ช่องว่างที่วางได้เป็นสีเขียว (`valid-move`) และช่องที่ครูติดสอนชนเป็นสีแดง (`conflict`), แสดง Sticky Banner ด้านบนตาราง (`แตะช่องสีเขียวเพื่อวางวิชา "..."` + ปุ่ม `ยกเลิก`) และเมื่อแตะช่องสีเขียวจะเรียก `placeUnplacedAllocation` บันทึกลงฐานข้อมูลทันที
  - คง HTML5 Drag & Drop บน Desktop 100% และซ่อนไอคอน `GripVertical` บนจอเล็ก (`hidden lg:inline-flex`)
- **ปรับตาราง 5×7 และปุ่มควบคุมบนมือถือ:**
  - ย่อคอลัมน์วันบนมือถือเป็น `w-[64px] sm:w-[96px]` พร้อมตัวย่อวันภาษาไทย (`จ.`, `อ.`, `พ.`, `พฤ.`, `ศ.`) บน `< sm` และแสดงชื่อเต็มบน `sm+`
  - ซ่อนปุ่มล็อกคาบขนาดเล็ก (`20×20px`) บนมือถือ (`hidden sm:inline-flex`) เพื่อป้องกันการแตะพลาด (ยังสามารถตั้งค่าล็อกใน Modal แก้ไขคาบเรียนได้ตามปกติ)
  - แก้ Dropdown เมนูจัดการระบบและเมนูพิมพ์จาก `right-0` เป็น `left-0 sm:left-auto sm:right-0 max-w-[calc(100vw-2rem)]` ป้องกันถูกตัดขอบซ้าย
  - ทำให้แถบ Smart Swap เป็น `sticky top-0 z-20` และปรับ `<select>` ปีการศึกษา/ภาคเรียนเป็น `text-base sm:text-xs`

### 1.2 หน้าประเมินผลการปฏิบัติงาน (`src/components/evaluation/EvaluationWorkspace.tsx`)
- **Compact Mobile Sticky Header:** ยุบแถบหัวข้อด้านบนบนมือถือให้กระชับ 2 แถว ซ่อนตำแหน่ง/วิทยฐานะบน `< sm` (`hidden sm:inline`) เพื่อไม่ให้กินพื้นที่จอแนวตั้ง 25–30%
- **Touch-Friendly Score Controls:** เรียงกลุ่มคะแนนตนเองและผู้บังคับบัญชาในแนวตั้งบนมือถือ (`flex-col sm:flex-row gap-3`) ขยายปุ่มให้คะแนนเป็น `w-9 h-9 sm:w-7 sm:h-7` ทั้ง Part 1, Part 2 และ Component 3, ปรับแถว Tab 3 เป็น `flex-col sm:flex-row` และเพิ่ม `min-w-[520px]` บนตารางสรุป Tab 5

### 1.3 ทำเนียบบุคลากรและคณะกรรมการสถานศึกษา (`ViewStaffDirectory.tsx`, `ViewSchoolBoard.tsx`)
- **`ViewStaffDirectory.tsx`:** แก้ P0 แท็บ 3 ประเภทบุคลากรล้นจอจาก `grid-cols-3` + `min-w-[120px]` เป็น `grid-cols-1 sm:grid-cols-3` (ไม่มี `min-w` บนมือถือ), เพิ่ม `min-w-[720px]` + `sticky left-0 z-10` คอลัมน์ชื่อ, ลด `pl-14` เป็น `pl-4 sm:pl-14`, ปรับ Profile Modal เป็น `max-h-[90dvh] flex flex-col overflow-hidden`, ขยายปุ่มสลับมุมมองเป็น `h-9 w-9 sm:h-7 sm:w-7` และปรับ `<select>` ตัวกรองเป็น `h-10 sm:h-9 w-full sm:w-auto text-base sm:text-xs`
- **`ViewSchoolBoard.tsx`:** แก้ P0 หัวข้อ `คณะกรรมการสถานศึกษาขั้นพื้นฐาน` ล้นจอจาก `whitespace-nowrap` เป็น `sm:whitespace-nowrap leading-snug`, เพิ่ม `min-w-[640px]` + `sticky left-0 z-10` คอลัมน์ชื่อ, ลด `pl-14` เป็น `pl-4 sm:pl-14` และขยายปุ่มสลับมุมมองเป็น `h-9 w-9 sm:h-7 sm:w-7`

### 1.4 ประวัติการเลื่อนเงินเดือน (`ViewSalaryHistory.tsx`)
- **แก้ P0 Header & แถบควบคุม 3 สถานะ:** เปลี่ยน breakpoint header เป็น `lg:flex-row lg:flex-nowrap` และแถบควบคุมรอบเป็น `grid grid-cols-3 w-full sm:w-auto sm:inline-flex`
- **ตารางและการ์ดรายละเอียด:** เพิ่ม `sticky left-0 z-10` คอลัมน์ชื่อ, ขยายปุ่มล็อก `22px` เป็น `h-9 w-9 sm:h-8 sm:w-8`, ปรับการ์ดใบที่ 5 ในกริด 5 คอลัมน์เป็น `col-span-2 sm:col-span-1`, ปรับ Footer รายละเอียดขยายเป็น `flex-col sm:flex-row gap-2` และปรับ input แก้ไขเงินเดือนเป็น `text-base sm:text-xs`

### 1.5 ทะเบียนวิทยฐานะ, ใบอนุญาต, ลูกเสือ, ภาระงาน, ผังองค์กร และข้อเสนอแนะ
- **`ViewRegStanding.tsx`:** เพิ่ม `flex-wrap` แถวคำสั่งใน Accordion, เพิ่ม `min-w-[640px]` + `sticky left-0 z-10`, ลด `pl-14` → `pl-4 sm:pl-14`, ปรับ CRUD Modal เป็น `max-h-[90dvh] flex flex-col overflow-hidden` และฟิลด์ฟอร์ม `text-base sm:text-xs`
- **`ViewRegLicense.tsx`:** เพิ่ม `col-span-2 lg:col-span-1` บน KPI การ์ดใบที่ 5, เพิ่ม `min-w-[780px]` + `sticky left-0 z-10`, ลด `pl-14` → `pl-4 sm:pl-14`, ปรับ CRUD Modal เป็น `max-h-[90dvh] flex flex-col overflow-hidden` และฟิลด์ฟอร์ม `text-base sm:text-xs`
- **`ViewRegScout.tsx`:** ปรับตัวกรอง `<select>` เป็น `h-10 sm:h-9 w-full sm:w-auto text-base sm:text-xs`, เพิ่ม `min-w-[700px]` + `sticky left-0 z-10`, ลด `pl-14` → `pl-4 sm:pl-14` และปรับ Modal 7 ฟิลด์เป็น `max-h-[90dvh] flex flex-col overflow-hidden`
- **`ViewWorkload.tsx`:** เพิ่ม `min-w-[740px]` (Tab 1), `min-w-[820px]` (Tab 2), `min-w-[900px]` (Tab 3) พร้อม `sticky left-0 z-10` คอลัมน์หลักทั้ง 3 แท็บ, ปรับ `ExpandableSearch` เป็น `w-full sm:w-80`, ขยายปุ่มแก้ไข/ลบในการ์ดหน้าที่เป็น `h-9 w-9 sm:h-7 sm:w-7` และตัวกรอง `text-base sm:text-xs`
- **`ViewOrgChart.tsx`:** ปรับ `<select>` ปีการศึกษาเป็น `text-base sm:text-xs` และเพิ่ม `flex-wrap` ที่หัวข้อส่วน B ใน Modal
- **`ViewFeedback.tsx`:** ปรับ `<select>`, `<input>`, `<textarea>` ทุกช่องเป็น `text-base sm:text-xs` และแก้ข้อความ `"แบบฟอร์มด้านซ้าย"` เป็น `"แบบฟอร์มส่งข้อเสนอแนะ"`

---

## 2. ผลการตรวจสอบคุณภาพ (Verification)
- `npx tsc --noEmit`: 0 errors
- `npm run lint`: 0 errors
- `npm test`: 347/347 tests passing
- `npm run build`: Production build ผ่านสมบูรณ์
