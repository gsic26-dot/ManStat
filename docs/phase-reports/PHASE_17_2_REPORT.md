# รายงานผลการดำเนินงาน Phase 17.2: ปรับปรุงโครงสร้างหมวดหมู่เมนูด้านซ้าย ขยายขนาดหัวข้อหมวดหมู่ บังคับตัดคำบรรทัดเดียว (`...`) และซิงก์ชื่อเมนู-หัวข้อหน้าจอ (`<h1>`) แบบ 1:1 (ManStat-Modern)

- **วันที่ดำเนินการ:** 2026-12-01
- **ขอบเขตงาน:**
  1. ปรับโครงสร้างหมวดหมู่เมนูใน **Desktop Sidebar** และ **Mobile Drawer** (`src/app/page.tsx`) เป็น 4 หมวดหมู่สะอาดตา (นำคำนำหน้า `หมวด 1:` – `หมวด 4:` ออกทั้งหมด) พร้อมจัดเรียงลำดับเมนูใหม่ในหมวด **บริหารงานและวิชาการ**
  2. ขยายฟอนต์หัวข้อหมวดหมู่เป็น `text-[13px] font-semibold tracking-tight text-slate-700 dark:text-slate-300` พร้อมระยะห่างแนวตั้งที่ชัดเจนทั้ง Light Mode และ Dark Mode
  3. บังคับ Single-Line Ellipsis Truncation (`min-w-0 flex-1 truncate text-left text-sm`) และเพิ่ม `title` Tooltip ครบทุกปุ่มเมนู ทั้ง Desktop Sidebar และ Mobile Drawer โดยคงไอคอนและ badge ท้ายปุ่มด้วย `shrink-0` และคง touch target `min-h-[40px]` บน Mobile Drawer
  4. ปรับหัวข้อหน้าจอหลัก (`<h1>`) ทั้ง 15 หน้าจอ และตัวเลือก `defaultLandingView` ใน `SystemSettingsTab.tsx` ให้ตรงกับชื่อเมนูแบบ 1:1
- **ข้อกำหนดความปลอดภัยและขอบเขต:**
  - ไม่มีการสร้างหรือแก้ไข SQL Migration ใด ๆ
  - ไม่มีการแก้ไข API, Route, Database, Enum Values หรือไฟล์ `*PrintView.tsx`
  - คงมาตรฐาน Zero-Emoji 100%, ตัวเลขอารบิก (`0-9`), Dual Theme (Light/Dark), Phase 16 Mobile UX และ Phase 17.1 Google Material 3 Pill Bars

---

## 1. ตารางเทียบชื่อเมนูและหัวข้อหน้าจอ 1:1 (Sidebar = Mobile Drawer = Page `<h1>`)

| หมวดหมู่ (ไม่มีคำนำหน้า) | ลำดับ | ชื่อเดิม (Sidebar / Page Header) | ชื่อใหม่มาตรฐาน 1:1 (Sidebar = Drawer = `<h1>`) | ไฟล์ที่ปรับปรุง |
| :--- | :---: | :--- | :--- | :--- |
| **ภาพรวม** | 1 | `สถิติและภาพรวม` / `ภาพรวมการบริหารงานบุคคล` | **`ภาพรวมระบบ`** | `src/app/page.tsx` |
| **งานวันลา** | 1 | `ยื่นคำร้องขอลา` (`<h2>`) | **`ยื่นคำร้องขอลา`** (`<h1>`) | `src/app/page.tsx`, `src/components/views/ViewLeaveSubmit.tsx` |
| **งานวันลา** | 2 | `ติดตามและประวัติการลา` (ไม่มี `<h1>` ที่ Hub) | **`ติดตามและประวัติการลา`** (`<h1>`) | `src/app/page.tsx`, `src/components/views/ViewLeaveHub.tsx` |
| **งานวันลา** | 3 | `บันทึกการลาย้อนหลัง` / `บันทึกการลาย้อนหลังและขออนุญาตราชการ` | **`บันทึกการลาย้อนหลัง`** (`<h1>`) | `src/app/page.tsx`, `src/components/views/ViewRetroLeave.tsx` |
| **งานวันลา** | 4 | `รายงานและสถิติวันลา` (ไม่มี `<h1>` ที่ Hub) | **`รายงานและสถิติวันลา`** (`<h1>`) | `src/app/page.tsx`, `src/components/views/ViewLeaveReportsHub.tsx` |
| **งานบุคคลและทะเบียน** | 1 | `ทะเบียนประวัติบุคลากร` (`<h2>`) | **`ทะเบียนประวัติบุคลากร`** (`<h1>`) | `src/app/page.tsx`, `src/components/views/ViewStaffDirectory.tsx` |
| **งานบุคคลและทะเบียน** | 2 | `ทะเบียนวิทยฐานะ` (`<h2>`) | **`ทะเบียนวิทยฐานะ`** (`<h1>`) | `src/app/page.tsx`, `src/components/views/ViewRegStanding.tsx` |
| **งานบุคคลและทะเบียน** | 3 | `ทะเบียนใบอนุญาตฯ` (`<h2>`) | **`ทะเบียนใบอนุญาตฯ`** (`<h1>`) | `src/app/page.tsx`, `src/components/views/ViewRegLicense.tsx` |
| **งานบุคคลและทะเบียน** | 4 | `ทะเบียนวุฒิลูกเสือ` (`<h2>`) | **`ทะเบียนวุฒิลูกเสือ`** (`<h1>`) | `src/app/page.tsx`, `src/components/views/ViewRegScout.tsx` |
| **งานบุคคลและทะเบียน** | 5 | `การเลื่อนเงินเดือน` (`<h2>`) | **`เลื่อนเงินเดือนและประเมินผล`** (`<h1>`, คงไอคอน Lock/Unlock `shrink-0`) | `src/app/page.tsx`, `src/components/views/ViewSalaryHistory.tsx` |
| **บริหารงานและวิชาการ** | 1 | `โครงสร้างองค์กร` (เดิมลำดับ 2) / `โครงสร้างการบริหารงาน` | **`โครงสร้างองค์กร`** (ย้ายเป็นลำดับ 1, `<h1>`) | `src/app/page.tsx`, `src/components/views/ViewOrgChart.tsx` |
| **บริหารงานและวิชาการ** | 2 | `คณะกรรมการสถานศึกษา` (เดิมลำดับ 1) / `คณะกรรมการสถานศึกษาขั้นพื้นฐาน` | **`คณะกรรมการสถานศึกษา`** (ย้ายเป็นลำดับ 2, `<h1>`) | `src/app/page.tsx`, `src/components/views/ViewSchoolBoard.tsx` |
| **บริหารงานและวิชาการ** | 3 | `ภาระงาน` (`<h2>`) | **`ภาระงาน 4 ฝ่าย`** (`<h1>`) | `src/app/page.tsx`, `src/components/views/ViewWorkload.tsx` |
| **บริหารงานและวิชาการ** | 4 | `ตารางสอน` / `ตารางสอนและชั่วโมงสอน` | **`ตารางสอนและหลักสูตร`** (`<h1>`) | `src/app/page.tsx`, `src/components/views/ViewTimetable.tsx` |
| *(Footer — คงเดิม)* | — | `แจ้งปรับปรุงระบบ` / `แจ้งปรับปรุงระบบและข้อเสนอแนะ` | **`แจ้งปรับปรุงระบบ`** (`<h1>`) | `src/components/views/ViewFeedback.tsx` |
| *(Settings Sync)* | — | ตัวเลือก `defaultLandingView` (`สถิติและภาพรวม`, `ตารางสอน`) | ซิงก์เป็น **`ภาพรวมระบบ`**, **`ติดตามและประวัติการลา`**, **`ทะเบียนประวัติบุคลากร`**, **`ตารางสอนและหลักสูตร`** (คงค่า enum เดิมทุกตัว) | `src/components/settings/SystemSettingsTab.tsx` |

---

## 2. ผลการตรวจสอบคุณภาพ (Verification Results)

- `npx tsc --noEmit`: ผ่าน (0 errors)
- `npm run lint`: ผ่าน (0 errors)
- `npm test`: ผ่านครบ 347/347 tests (100 suites, 0 failures)
- `npm run build`: ผ่าน (Next.js Production Build สมบูรณ์)
