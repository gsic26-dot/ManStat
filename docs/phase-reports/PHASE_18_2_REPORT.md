# รายงานผลการดำเนินงาน Phase 18.2: หน้าจอวิเคราะห์วิชาเอกและอัตรากำลัง (`ViewMajorManpower.tsx`), การเชื่อมเมนู Sidebar, แท็บคาดการณ์เกษียณ (What-If), ตั้งค่าเกณฑ์, ส่งออก CSV และพิมพ์รายงาน A4 แนวนอน (ManStat-Modern)

- **วันที่ดำเนินการ:** 2026-12-02
- **อ้างอิง:** Phase 18.1 (`src/lib/regulations/major-manpower-analysis.ts`, `/api/admin/manpower`) และ `docs/audits/MAJOR_MANPOWER_AUDIT.md`
- **ขอบเขตงาน:** พัฒนาส่วนหน้าจอ UI เต็มรูปแบบของระบบ **วิเคราะห์วิชาเอกและอัตรากำลัง** พร้อมเชื่อมต่อเข้ากับ Sidebar ทั้ง PC และ Mobile ผ่าน `SIDEBAR_NAV_GROUPS` (Phase 17.2.1), แถบ Google Material 3 Pill Bar (Phase 17.1), Mobile UX (`360px–430px`), CSV Export และ A4 Landscape PrintView — โดยไม่มี SQL Migration เพิ่มเติมและไม่กระทบ `*PrintView.tsx` เดิม

---

## 1. ไฟล์ที่สร้างและแก้ไข (Exact Files Created / Modified)

| ลำดับ | ไฟล์ | บทบาทและรายละเอียด |
| :---: | :--- | :--- |
| 1 | `src/app/page.tsx` | เพิ่ม `'major_manpower'` ใน `ActiveView`, deep-link `validViews`, `<main>` view renderer, และเพิ่มเมนู **`วิเคราะห์วิชาเอกและอัตรากำลัง`** (ไอคอน `PieChart`) ใน `SIDEBAR_NAV_GROUPS` ใต้หมวด **`งานบุคคลและทะเบียน`** ลำดับที่ 2 (ต่อจาก `ทะเบียนประวัติบุคลากร` และก่อน `ทะเบียนวิทยฐานะ`) แสดงผลพร้อมกันทั้ง Desktop Sidebar และ Mobile Drawer |
| 2 | `src/components/views/ViewMajorManpower.tsx` | หน้าจอหลักครบวงจร: Header 1:1 (`<h1>วิเคราะห์วิชาเอกและอัตรากำลัง</h1>`), ตัวเลือกปีการศึกษา & รอบ `10 มิ.ย.`/`10 พ.ย.`, ปุ่ม icon-only `h-9 w-9` Export CSV และ Print A4, แบนเนอร์แจ้งเตือน `migrationPending` / `quotaAlignmentWarning` / `unassignedMajorCount`, การ์ดสรุป 4 KPI, แถบ Google M3 Pill Bar (`SegmentedTabs`) 3 แท็บ (`ตารางวิเคราะห์วิชาเอก`, `คาดการณ์เกษียณ (What-If)`, `ตั้งค่าเกณฑ์และจัดกลุ่มเอก` เฉพาะ Admin/HR), Desktop Table + Accordion ขยายดูรายชื่อครู + Inline Override, และ Mobile Card View (`360px–430px`) |
| 3 | `src/components/views/MajorManpowerPrintView.tsx` | หน้าพิมพ์รายงานราชการกระดาษ A4 แนวนอน (`@page { size: A4 landscape; margin: 10mm; }`) แบบ Phase 13.4 CSS Print Isolation (`#major-manpower-print-root`), สรุปกรอบ ว 23/2563, ตาราง 12 กลุ่มวิชาเอกครบถ้วน, รายชื่อครูที่จะเกษียณ (เมื่อพิมพ์โหมด What-If) และบล็อกลงนามผู้จัดทำ/ผู้อำนวยการ |

---

## 2. สรุปความสามารถหลักที่พร้อมใช้งาน

1. **ตารางวิเคราะห์วิชาเอก (Tab 1):**
   - ตัวกรองสิทธิ์แบบ Google M3 Pill Bar (`ทั้งหมด (12)` / `ขอได้` / `ขอได้เมื่อมีอัตราว่าง` / `ครบ/เกินเกณฑ์`)
   - ตาราง Desktop (`sticky left-0`) + การ์ด Mobile (`md:hidden`) พร้อมกดขยายดูรายชื่อครู จ.18 และอัตราจ้างในแต่ละกลุ่มวิชาเอก (PDPA-Safe 100% ไม่มีเลขบัตรประชาชน เบอร์โทร หรือวันเกิดเต็ม)
   - Admin/HR สามารถ Override กลุ่มวิชาเอกรายบุคคลได้ทันทีจากแถวขยาย
   - สรุปสายบริหาร (ผอ./รอง ผอ.), สายสนับสนุน และจำนวนผู้เกษียณที่คัดออกด้านล่าง
2. **คาดการณ์เกษียณ What-If (Tab 2):**
   - สลับช่วงเวลาคาดการณ์ (`ปัจจุบัน`, `+1 ปี`, `+2 ปี`, `+3 ปี`, `+5 ปี`) ด้วย Google M3 Pill Bar
   - แสดงผลกระทบครู จ.18 ที่จะเกษียณตามกฎ 1 ตุลาคม, วิชาเอกที่เปลี่ยนสถานะเป็น **`ขอได้`** (`เพิ่มสิทธิ์ใหม่`), รายชื่อผู้เกษียณ และตารางจำลองรายวิชาเอก
3. **ตั้งค่าเกณฑ์และจัดกลุ่มเอก (Tab 3 — เฉพาะ Admin/HR):**
   - แถบเทียบสด `ผลรวมเกณฑ์ที่ตั้งไว้ / กรอบ ว 23/2563` พร้อมปุ่ม **`เติมค่าเริ่มต้นตามกรอบ ว 23/2563`** แบบ 1 คลิก
   - ฟอร์มปรับเกณฑ์ 12 กลุ่ม (`-`/`+` stepper + `input[type="number"]` `text-base sm:text-xs` กัน iOS zoom) + หมายเหตุ + ปุ่มบันทึก (`PUT /api/admin/manpower`)
   - ส่วนตรวจสอบและปรับกลุ่มวิชาเอกรายบุคคลพร้อมตัวกรองเฉพาะผู้ที่ยังไม่ระบุวิชาเอก
4. **ส่งออก CSV & พิมพ์รายงาน A4:**
   - CSV ส่งออกด้วย `buildCsvContent()` (UTF-8 BOM + ป้องกัน Formula Injection)
   - A4 Landscape PrintView แยก CSS อิสระ ปราศจากเงาและสีพื้นหลังมืดเมื่อสั่งพิมพ์

---

## 3. ผลการตรวจสอบคุณภาพ (Verification Results)

- `npx tsc --noEmit`: ผ่าน (0 errors)
- `npm run lint`: ผ่าน (0 errors)
- `npm test`: ผ่านครบ **352/352 tests** (100 suites, 0 failures)
- `npm run build`: ผ่าน (Next.js Production Build สมบูรณ์)
