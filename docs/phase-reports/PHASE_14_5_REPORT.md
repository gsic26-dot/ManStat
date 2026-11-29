# รายงานผลการดำเนินงาน Phase 14.5: Full-System Icon-Only Button Standardization Scan & Refactor

- **วันที่ดำเนินการ:** 29 พฤศจิกายน 2569 (2026-11-29)
- **สถานะ:** เสร็จสมบูรณ์ (ผ่าน `tsc --noEmit`, `eslint src`, Unit Tests **334/334**, และ `next build`)
- **SQL Migration ใหม่:** **0 ไฟล์** (ไม่มีการเปลี่ยนแปลงฐานข้อมูลหรือ API)
- **สกิลที่ค้นพบและนำมาใช้งาน:** `no-emoji-ui-standard`, `ponytail` (ไม่พบโฟลเดอร์ `.agents/` ในเวิร์กสเปซ)

---

## 1. ตารางจุดที่ปรับเป็นไอคอนอย่างเดียวแล้ว (Converted to Icon-Only — Tier 1)

| ไฟล์ | ปุ่มเดิม | ไอคอนที่ใช้ (Lucide SVG) | Tooltip (`title` / `aria-label`) | ขนาด |
| :--- | :--- | :--- | :--- | :--- |
| `src/components/views/ViewStaffDirectory.tsx` | `ตาราง` / `การ์ด` | `LayoutList` / `LayoutGrid` | `มุมมองตาราง` / `มุมมองการ์ด` | `h-7 w-7` (ในกล่อง `h-9`) |
| `src/components/views/ViewRegStanding.tsx` | `ตาราง` / `การ์ด` | `LayoutList` / `LayoutGrid` | `มุมมองตาราง` / `มุมมองการ์ด` | `h-7 w-7` (ในกล่อง `h-9`) |
| `src/components/views/ViewRegScout.tsx` | `ตาราง` / `การ์ด` | `LayoutList` / `LayoutGrid` | `มุมมองตาราง` / `มุมมองการ์ด` | `h-7 w-7` (ในกล่อง `h-9`) |
| `src/components/views/ViewRegScout.tsx` | `แก้ไข` / `ลบ` (แถวขยาย) | `Pencil` / `Trash2` | `แก้ไขวุฒิทางลูกเสือ` / `ลบวุฒิทางลูกเสือ` | `h-8 w-8` |
| `src/components/views/ViewSchoolBoard.tsx` | `ตาราง` / `การ์ด` | `LayoutList` / `LayoutGrid` | `มุมมองตาราง` / `มุมมองการ์ด` | `h-7 w-7` (ในกล่อง `h-9`) |
| `src/components/export/ExcelExportButton.tsx` | `ส่งออกรายงาน Excel (สพฐ.)` | `FileSpreadsheet` / `Loader2` | `ส่งออกรายงาน Excel (.xlsx) 4 แผ่นงานตามมาตรฐาน สพฐ.` | `h-9 w-9` |
| `src/components/views/ViewOfficialReports.tsx` | `พิมพ์รายงาน A4` | `Printer` | `พิมพ์แบบสรุปวันลา A4 แนวนอน` | `h-9 w-9` |
| `src/components/views/AcademicDeliverablesModal.tsx` | `ส่งออก CSV (Excel)` / `พิมพ์รายงาน (A4)` | `FileSpreadsheet` / `Printer` | `ส่งออก CSV (Excel) ติดตามงานวิชาการ` / `พิมพ์รายงานติดตามงานวิชาการ (A4)` | `h-9 w-9` |
| `src/components/views/CurriculumAuditModal.tsx` | `ส่งออก CSV (Excel)` / `พิมพ์รายงาน SAR (A4)` | `FileSpreadsheet` / `Printer` | `ส่งออก CSV (Excel) ผลตรวจหลักสูตร SAR` / `พิมพ์รายงานตรวจหลักสูตร SAR (A4)` | `h-9 w-9` |
| `src/components/views/SubjectCatalogModal.tsx` | `พิมพ์โครงสร้างหลักสูตร A4` | `Printer` | `พิมพ์โครงสร้างหลักสูตร A4` | `h-7 w-7` (ใน pill bar) |
| `src/components/views/ViewTimetable.tsx` | `พิมพ์ A4 ⌄` (Dropdown) | `Printer` + `ChevronDown` | `เมนูพิมพ์เอกสาร A4` | `h-9 px-2.5` |
| `src/components/views/ViewTimetable.tsx` | `พิมพ์ตารางสอน A4` (รายบุคคล) | `Printer` | `พิมพ์ตารางสอนรายบุคคล A4` | `h-9 w-9` |
| `src/components/views/ViewTimetable.tsx` | `พิมพ์ตารางปฐมวัย A4` | `Printer` | `พิมพ์ตารางปฐมวัย A4` | `h-9 w-9` |
| `src/components/views/ViewLeaveRequests.tsx` | `พิมพ์ A4` (แถวขยาย) | `Printer` | `พิมพ์ใบลา A4` | `h-8 w-8` |
| `src/components/dashboard/MyRecentLeaveRequests.tsx` | `พิมพ์ A4` (รายการลาล่าสุด) | `Printer` | `พิมพ์ใบลา A4` | `h-8 w-8` |
| `src/components/dashboard/PendingApprovalQueue.tsx` | `พิมพ์ A4` (คิวรออนุมัติ) | `Printer` | `พิมพ์แบบฟอร์มใบลา A4` | `h-8 w-8` |
| `src/components/evaluation/EvaluationWorkspace.tsx` | `พิมพ์ A4` (แถบเครื่องมือบน) | `Printer` | `พิมพ์แบบประเมิน A4` | `h-9 w-9` |

---

## 2. ตารางจุดที่สแกนพบแต่คงข้อความไว้ตามหลัก UX (Intentionally Kept with Text — Tier 2)

| หมวดปุ่ม | ตัวอย่างปุ่มที่คงข้อความไว้ | เหตุผลตามเกณฑ์ Tier 2 |
| :--- | :--- | :--- |
| **Primary CTAs** | `เพิ่มบุคลากร`, `เพิ่มใบอนุญาต`, `เพิ่มวิทยฐานะ`, `เพิ่มวุฒิลูกเสือ`, `มอบหมายงาน`, `คัดลอกข้ามปี`, `ยื่นคำร้องขอลา`, `บันทึกการลาย้อนหลัง` | เป็นปุ่มสร้าง/สั่งการหลักของแต่ละหน้า ผู้ใช้ต้องมองเห็นเป้าหมายได้ทันที |
| **ปุ่มอนุมัติ / ยืนยัน / Modal Footer** | `บันทึก`, `ยกเลิก`, `ยืนยัน`, `อนุมัติ`, `ไม่อนุมัติ`, `ปิดหน้าต่าง`, `พิมพ์ใบลา A4` (ใน Modal Footer `ViewLeaveRequests`), `พิมพ์รายงาน A4 (Print)` (แถบ Action ล่าง `EvaluationWorkspace`) | ป้องกันการกดผิดในการตัดสินใจสำคัญและคงความชัดเจนในท้าย Modal |
| **คำสั่งเฉพาะโดเมนสถานศึกษา** | `คลังรายวิชา`, `ตรวจหลักสูตร (SAR)`, `ติดตามงานวิชาการ`, `ล็อกตารางสอน` / `ปลดล็อกตารางสอน`, `จัดตารางอัตโนมัติ`, `สลับชั่วโมง`, `จัดการระบบ`, `พิมพ์ห้องนี้` / `พิมพ์ทุกห้อง` (ใน Dropdown) | เป็นคำสั่งเฉพาะทาง สพฐ. ที่ไม่มีสัญลักษณ์สากลแทนได้ชัดเจน |
| **ลิงก์ภายนอก / แถบนำทาง / สถานะว่าง** | `KSP e-Service`, เมนู Sidebar, `SegmentedTabs`, ปุ่มเลือกห้อง `ป.1`–`ม.3`, `ล้างตัวกรอง` (ในแถบสรุปผลกรอง `ViewStaffDirectory`) | ชื่อเฉพาะของระบบภายนอก การนำทางหลัก และการรีเซ็ตตัวกรองในแถบข้อความ |

---

## 3. ผลการตรวจสอบคุณภาพ (Verification Gates)

| Gate | คำสั่งตรวจสอบ | ผลลัพธ์ |
| :--- | :--- | :--- |
| TypeScript Check | `npx tsc --noEmit` | ผ่าน (0 Errors) |
| ESLint | `npm run lint` | ผ่าน (0 Errors, 0 Warnings) |
| Unit Tests | `npm test` (`tsx --test src/**/*.test.ts`) | **ผ่าน 334 / 334 Tests** |
| Production Build | `npm run build` (`next build` Turbopack) | ผ่าน (0 Errors) |
