# รายงานผลการดำเนินงาน Phase 16.2: Mobile UX/UI Overhaul for Teacher #1 Workflows (Leave Submission, Requests, Tracking, Analytics, Official Reports, Approval Queue & Leave Criteria Modal)

**วันที่ดำเนินการ:** 1 ธันวาคม 2569  
**ขอบเขตงาน:** ปรับปรุงประสบการณ์ใช้งานบนมือถือ (`360px–430px`) และแท็บเล็ต (`768px`) สำหรับสายงานหลักด้านระบบใบลาและสถิติการลาทั้ง 11 ไฟล์ตามแผน Phase 16.2 ใน `docs/audits/MOBILE_UX_UI_AUDIT.md` — **ZERO Desktop (`>= 1024px`) UI Regression**, **ZERO SQL Migrations**, **ZERO API/Calculation Changes**, **ZERO PrintView Changes**

---

## 1. สรุปการเปลี่ยนแปลงตามไฟล์เป้าหมาย (11 ไฟล์)

### 1.1 รายการคำร้องขอลา (`src/components/views/ViewLeaveRequests.tsx`)
- **แก้ P0 ตารางถูกตัดขาด:** เพิ่ม `overflow-x-auto`, `min-w-[760px]` และ `sticky left-0 z-10` ที่คอลัมน์ชื่อผู้ขอลาในตาราง `md+`
- **เพิ่ม Mobile Card View (`md:hidden`):** แสดงการ์ดคำร้องขอลาที่อ่านง่ายบนมือถือ พร้อมป้ายสถานะ, ประเภทการลา, ช่วงวันที่/จำนวนวัน และปุ่มกดขนาดแตะสะดวก (`h-10`) สำหรับดูรายละเอียด พิมพ์ A4 และลบคำร้อง โดยคงตารางเดิมบน `hidden md:block`
- **Detail & Reject Modals:** ปรับ Detail Modal เป็น `max-h-[90dvh] flex flex-col overflow-hidden` พร้อมส่วนเนื้อหา `flex-1 min-h-0 overflow-y-auto`, ปรับกริดข้อมูลเป็น `grid-cols-1 sm:grid-cols-2`, เพิ่ม `flex-wrap gap-2` ที่ Footer 4 ปุ่ม และปรับ Reject Modal เป็น `max-h-[90dvh] overflow-y-auto` + textarea `text-base sm:text-xs`
- **ตัวกรองและปุ่มในแถว:** เปลี่ยน `<select>` ทั้ง 3 ตัวเป็น `h-10 sm:h-9 w-full sm:w-auto text-base sm:text-xs` และขยายปุ่มไอคอนในแถวเป็น `min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0`

### 1.2 ฟอร์มยื่นคำร้องขอลา (`src/components/views/ViewLeaveSubmit.tsx`, `src/components/leave/SmartLeaveForm.tsx`)
- **ลด Padding ซ้อนทับ:** ปรับ `ViewLeaveSubmit` เป็น `p-3 sm:p-6` และ `SmartLeaveForm` เป็น `p-4 sm:p-6` เพิ่มพื้นที่กรอกข้อมูลบนหน้าจอ `360px`
- **ป้องกัน iOS Auto-Zoom:** ปรับ `<input>`, `<select>`, `<textarea>` ทุกจุดในทั้ง 3 โหมด (ขอออกนอกโรงเรียน, ไปราชการ, การลา 11 ประเภท) เป็น `text-base sm:text-xs` และช่องภาระงานสอนเป็น `h-10 sm:h-8`
- **แก้แถวล้นจอ:** เพิ่ม `flex-wrap gap-2` ที่แถบคำนวณชั่วโมง, หัวข้อภาระงานสอน, ตัวเลือกรูปแบบไปราชการ และแถบแจ้งเตือน 0 วัน
- **อัปโหลดไฟล์และปุ่มส่งคำร้อง:** ขยายปุ่มลบไฟล์แนบ `X` เป็น `h-9 w-9 sm:h-6 sm:w-6`, ปุ่มเลือกไฟล์เป็น `w-full sm:w-auto min-h-[42px] sm:min-h-0` และปุ่มส่งคำร้องหลักเป็น `w-full sm:w-auto min-h-[44px] sm:min-h-0`

### 1.3 บันทึกใบลาย้อนหลัง (`src/components/views/ViewRetroLeave.tsx`)
- ปรับ padding การ์ดฟอร์มเป็น `p-4 sm:p-6` และปรับ `<input>`, `<select>`, `<textarea>` ทุกช่องเป็น `text-base sm:text-xs` (ช่องภาระงาน `h-10 sm:h-8`)
- เพิ่ม `flex-wrap gap-2` ในแถบคำนวณชั่วโมง, หัวข้อภาระงานสอน, รูปแบบไปราชการ และแถบแจ้งเตือน 0 วัน
- ย้ายการ์ดสรุปโควตาวันลาปัจจุบันขึ้นมาด้านบนบนมือถือด้วย `order-first lg:order-none` (คงลำดับ 2 คอลัมน์เดิมบน Desktop) และขยายปุ่มบันทึกเป็น `w-full sm:w-auto min-h-[44px] sm:min-h-0`

### 1.4 ศูนย์ติดตามและประวัติการลา (`src/components/views/ViewLeaveHub.tsx`, `src/components/views/ViewLeaveTracking.tsx`)
- **`ViewLeaveHub.tsx`:** เปลี่ยนแถบแท็บจาก `inline-flex` เป็น `grid grid-cols-2 w-full sm:w-auto sm:inline-flex` พร้อม `min-h-[40px] sm:min-h-0` และปุ่ม `ยื่นคำร้องขอลาใหม่` เป็น `w-full sm:w-auto`
- **`ViewLeaveTracking.tsx`:** เพิ่ม `flex-wrap gap-2` บนแถบค้นหา, ป้ายเลขที่เอกสาร/ประเภทการลา, แถบปุ่ม 3 ปุ่ม (`พิมพ์ใบลา`, `สแกน QR`, `ลบคำร้อง`) และหัวข้อ Stepper; ปรับความสูงรายการคำร้องเป็น `max-h-[260px] lg:max-h-[600px]` เพื่อให้เลื่อนถึง Stepper ได้ง่ายบนมือถือ

### 1.5 กราฟวิเคราะห์และรายงานสรุปวันลา (`src/components/views/ViewLeaveAnalytics.tsx`, `src/components/views/ViewOfficialReports.tsx`)
- **`ViewLeaveAnalytics.tsx`:** ครอบกราฟแท่ง 12 เดือนด้วย `overflow-x-auto` + `min-w-[460px]`, แสดงตัวเลขวันลาตลอดเวลาบนมือถือ (`opacity-100 sm:opacity-0 sm:group-hover:opacity-100`), เพิ่ม `flex-wrap gap-2` บนหัวกราฟ/ท้ายกราฟ และปรับ `<select>` ปีงบประมาณเป็น `text-base sm:text-xs`
- **`ViewOfficialReports.tsx`:** ปรับ `<select>` รอบการประเมินและกลุ่มสาระเป็น `h-10 sm:h-9 w-full sm:w-auto max-w-full text-base sm:text-xs` และเพิ่ม `sticky left-0 z-10` ที่คอลัมน์ `ชื่อ - นามสกุล` ทั้งหัวตารางและแถวข้าราชการครู/สายสนับสนุน

### 1.6 คิวรออนุมัติ ผอ., หน้าต่างเกณฑ์การลา และหน้าตรวจสอบ QR (`PendingApprovalQueue.tsx`, `LeaveCriteriaModal.tsx`, `verify/leave/[docNo]/page.tsx`)
- **`PendingApprovalQueue.tsx`:** เพิ่ม `flex-wrap gap-x-2 gap-y-1` บนแถวชื่อ+ป้ายและวันที่+ผู้สอนแทน, ขยายปุ่มอนุมัติ/ไม่อนุมัติ/พิมพ์/ลบให้สูงอย่างน้อย `36px` บนมือถือ, ปรับ Modal อนุมัติเป็น `max-h-[90dvh] flex flex-col overflow-hidden` + body เลื่อนได้ และปรับ textarea เป็น `text-base sm:text-xs`
- **`LeaveCriteriaModal.tsx` (แก้ P0 Tab Clipping):** ครอบแถบหมวดหมู่ 3 แท็บด้วย `w-full sm:w-auto max-w-full overflow-x-auto`, เปลี่ยนความสูง Modal เป็น `max-h-[90dvh]` และปรับช่องค้นหาเป็น `h-10 sm:h-9 text-base sm:text-xs`
- **`src/app/verify/leave/[docNo]/page.tsx`:** ปรับแถวข้อมูลหลักและช่วงวันที่ลาเป็น `flex-col sm:flex-row sm:justify-between gap-1 sm:gap-3` พร้อม `min-w-0 break-words sm:text-right` แทน `max-w-[240px]` ตายตัว

---

## 2. ผลการตรวจสอบคุณภาพ (Verification)
- `npx tsc --noEmit`: 0 errors
- `npm run lint`: 0 errors
- `npm test`: 347/347 tests passing
- `npm run build`: Production build ผ่านสมบูรณ์
