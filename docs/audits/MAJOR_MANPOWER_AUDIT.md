# รายงานการตรวจสอบระบบเชิงลึก (Read-Only Audit): โครงสร้างฐานข้อมูล วิชาเอกบุคลากร และยอดนักเรียนสำหรับระบบวิเคราะห์วิชาเอกและอัตรากำลัง (Phase 18.0)

- **วันที่ตรวจสอบ:** 2026-12-02
- **สถานะการตรวจสอบ:** **STRICTLY READ-ONLY** (ไม่มีการแก้ไขโค้ดแอปพลิเคชัน, CSS, SQL หรือไฟล์ตั้งค่าใด ๆ)
- **บริบทสถานศึกษา:** โรงเรียนชุมชนบ้านตะขบ (โรงเรียนขยายโอกาส อ.1–ม.3 สังกัด สพป.นครราชสีมา เขต 3, รหัสสถานศึกษา `30030099`)
- **เป้าหมาย:** รวบรวมหลักฐานจริง 100% จาก codebase ก่อนเริ่มพัฒนา **Phase 18: ระบบวิเคราะห์วิชาเอกและอัตรากำลัง (`วิเคราะห์วิชาเอกและอัตรากำลัง`)**

---

## 1. โครงสร้างข้อมูลบุคลากร วิชาเอก ประเภทบุคลากร และปีเกษียณ (Teacher / Staff Schema)

### 1.1 ฟิลด์หลักในตาราง `public.teachers` และ Interface `TeacherRecord`
อ้างอิงจาก `src/lib/data/schoolData.ts` (`L16–90`), `src/lib/db/serverDb.ts` (`L658–702`, `L757–802`, `L1301`), และ Migration `006`, `013`, `015`:

| หมวดข้อมูล | คอลัมน์ใน DB (`public.teachers`) | ฟิลด์ใน `TeacherRecord` (`schoolData.ts`) | ประเภทข้อมูล / รายละเอียดจริง |
| :--- | :--- | :--- | :--- |
| **วิชาเอกที่บรรจุแต่งตั้ง** | `major` (เพิ่มใน `013_add_staff_major_and_current_position_date.sql` `L17–24`) | `major?: string \| null` (`L29`) | `TEXT NULL` — ระบุวิชาเอกที่บรรจุแต่งตั้ง โดยเลือกจาก 105+ รายการใน `src/lib/constants/majors.ts` (`MAJOR_GROUPS` 8 หมวด, `L15–158`) หรือระบุเองผ่าน `CUSTOM_MAJOR_OPTION` (`'อื่นๆ (ระบุเอง)'`) |
| **ประวัติวุฒิการศึกษาทั้งหมด** | `educations` (`JSONB`) | `educations: Array<{ level?, programYears?, degree, major, institute, gradYear }>` (`L82–89`) | เก็บประวัติวุฒิหลายระดับ พร้อมฟิลด์สรุปวุฒิสูงสุด (`educationLevel`, `educationDegree`, `educationInstitution`, `educationGradYear`) |
| **กลุ่มสาระ / ฝ่ายงาน** | `department` / `division` | `department: string` (`L27`), `division: string` (`L28`) | กลุ่มสาระการเรียนรู้และฝ่ายงาน 4 ฝ่าย |
| **ประเภทการจ้างงาน** | `employment_type` (เพิ่มใน `006_staff_employment_type.sql` `L19–20`) | `employment_type?: EmploymentType`, `employmentType?: EmploymentType` (`L8`, `L25–26`) | ค่าที่รองรับ 3 ค่า: `'civil_servant'` (ข้าราชการครูฯ จ.18), `'government_employee'` (พนักงานราชการ), `'temporary_employee'` (ลูกจ้างชั่วคราว/อัตราจ้าง/ธุรการ/นักการภารโรง/พี่เลี้ยง) |
| **ตำแหน่งและวิทยฐานะ** | `position`, `academic_standing` | `position: string` (`L23`), `academicStanding: string` (`L24`) | แยกสายงานด้วย `getStaffBranch()` ใน `src/lib/regulations/staff-sorting.ts` (`L28–63`): `'management'` (ผอ./รอง ผอ. หรือ `EXE-*`), `'teaching'` (ครูผู้สอน), `'support'` (ธุรการ/นักการ/ภารโรง/พี่เลี้ยง/ลูกจ้าง หรือ `STF-*`) |
| **เลขที่ตำแหน่ง (จ.18)** | `position_no` (`serverDb.ts` `L691`, `L791`) | `positionNo?: string` (`L60`) | เลขที่ตำแหน่งราชการ จ.18 (เช่น ใช้ใน Phase 15.3 แทน `employeeCode`) |
| **วันเกิดและการคำนวณปีเกษียณ** | `birth_date` (`serverDb.ts` `L669`, `L769`) | `birthDate?: string \| null` (`L38`) | ใช้ฟังก์ชันกลาง **`calculateRetirementInfo(birthDate)`** ใน `src/lib/regulations/fiscal-and-retirement.ts` (`L78–120`) ที่ปฏิบัติตาม พ.ร.บ.บำเหน็จบำนาญข้าราชการ พ.ศ. 2494 มาตรา 19 (กฎเหล็ก 1 ตุลาคม: เกิด 2 ต.ค.–31 ธ.ค. บวก 1 ปี) คืนค่า `retireFiscalYearBE`, `retireDateCE`, `isRetired`, `remainingYears` — ใช้งานอยู่แล้วใน `ViewStaffDirectory.tsx` (`L200–205`) |
| **สถานะปฏิบัติงาน (Active Flag)** | **ข้อสังเกตสำคัญ:** ตาราง `public.teachers` **ไม่มีคอลัมน์ `is_active` หรือ `status`** ใน `dbGetTeachers()` (`serverDb.ts` `L1301`: `select('*').order('id')`) | ไม่มีฟิลด์ `isActive` / `status` ใน `TeacherRecord` | การลบ/ย้าย/เกษียณในระบบปัจจุบันอาศัยการลบแถวหรือเช็ก `calculateRetirementInfo(t.birthDate).isRetired` สำหรับผู้ที่เลยวันที่ 30 ก.ย. ของปีเกษียณ |

### 1.2 การแยกข้าราชการครูสายการสอน (จ.18) ออกจากผู้บริหารและสายสนับสนุน
ระบบมีฟังก์ชันมาตรฐานพร้อมใช้อยู่แล้ว 2 ตัว (ห้ามเขียน heuristic ซ้ำ):
1. **`isCivilServantForSalary(staff)`** (`src/lib/auth/roles.ts` `L175–207`): คืนค่า `true` เฉพาะข้าราชการ (`employment_type === 'civil_servant'`) และคัดสายสนับสนุน/ลูกจ้าง/อัตราจ้างออกอย่างเข้มงวด
2. **`getStaffBranch(staff)`** (`src/lib/regulations/staff-sorting.ts` `L28–63`): แยกเป็น `'management'` (ผอ./รอง ผอ.), `'teaching'` (ครูผู้สอน), และ `'support'` (สายสนับสนุน)

ดังนั้น **ข้าราชการครูสายการสอน (จ.18 ที่มีตัวจริงสำหรับเทียบเกณฑ์ ว 23/2563)** คือ:
`isCivilServantForSalary(t) && getStaffBranch(t) === 'teaching' && !isRetired`
ส่วน **ผู้บริหารสถานศึกษา (ผอ./รอง ผอ.)** คือ `isCivilServantForSalary(t) && getStaffBranch(t) === 'management'` และ **ครูอัตราจ้าง/พนักงานราชการสอน** คือ `!isCivilServantForSalary(t) && getStaffBranch(t) === 'teaching'` (ควรแสดงแยกคอลัมน์หรือ badge ชัดเจน ห้ามนำไปนับรวมกับโควตาข้าราชการ จ.18!)

### 1.3 มาตรฐานชื่อวิชาเอกที่มีอยู่จริง (`src/lib/constants/majors.ts`)
- ปัจจุบัน `src/lib/constants/majors.ts` (`L15–158`) แบ่งวิชาเอกไว้ **8 หมวด (105+ วิชาเอก)** เพื่อใช้ใน Combobox ของ `StaffEditModal.tsx` เช่น `'ภาษาไทย'`, `'ภาษาอังกฤษ'`, `'คณิตศาสตร์'`, `'วิทยาศาสตร์ทั่วไป'`, `'ฟิสิกส์'`, `'เคมี'`, `'ชีววิทยา'`, `'คอมพิวเตอร์ / คอมพิวเตอร์ศึกษา'`, `'สังคมศึกษา'`, `'สุขศึกษา'`, `'พลศึกษา'`, `'ศิลปศึกษา'`, `'ดนตรีศึกษา'`, `'นาฏศิลป์'`, `'การงานอาชีพและเทคโนโลยี'`, `'ปฐมวัย / อนุบาลศึกษา'`, `'การประถมศึกษา'`, `'การศึกษาพิเศษ'`, `'จิตวิทยาและการแนะแนว'` เป็นต้น
- นอกจากนี้ยังมีโอกาสพบข้อความวิชาเอกที่กรอกเอง (free-text) หรือวิชาเอกเดิมจากฐานข้อมูลจริง (เช่น `'พลศึกษาและสุขศึกษา'`, `'คณิตศาสตร์ศึกษา'`, `'คอมพิวเตอร์ธุรกิจ'`) จึงต้องมี **Deterministic Keyword Normalizer + Per-Teacher Override (`major_group`)** เพื่อรองรับ 12 กลุ่มวิชาเอกมาตรฐาน สพฐ. ได้แม่นยำ 100%

---

## 2. ข้อมูลยอดนักเรียน ห้องเรียน และเครื่องยนต์คำนวณเกณฑ์ ก.ค.ศ. ว 23/2563

### 2.1 ตารางฐานข้อมูลและ API ยอดนักเรียน/ห้องเรียน (`SchoolAcademicManager.tsx`)
อ้างอิงจาก `supabase/migrations/004_academic_and_fiscal_split.sql` (`L15–76`), `src/app/api/admin/academic/route.ts` (`L28–89`), และ `src/components/admin/SchoolAcademicManager.tsx` (`L312–560`):

- **ตาราง `public.academic_years` (`004` `L15–24`):**
  - คอลัมน์: `id (UUID)`, `school_id (TEXT, default '30030099')`, `year_th (INTEGER)`, `offered_grades (JSONB array ของระดับชั้นที่เปิดสอน เช่น อ.1–ม.3)`, `is_active (BOOLEAN, partial unique index 1 ปีต่อโรงเรียน)`
- **ตาราง `public.student_census_snapshots` (`004` `L40–71`):**
  - คอลัมน์: `id (UUID)`, `academic_year_id (UUID FK)`, `round_code ('JUN_10' | 'NOV_10')`, `snapshot_date (DATE)`, `fiscal_year_th (GENERATED ALWAYS)`, `kindergarten_students`, `kindergarten_classrooms`, `primary_students`, `primary_classrooms`, `secondary_students`, `secondary_classrooms`, `total_students`, `total_classrooms`, `is_primary_for_manpower (BOOLEAN — รอบหลักที่ใช้คิดอัตรากำลัง ปกติคือ 10 มิ.ย.)`, `is_locked (BOOLEAN)`, `notes (TEXT)`
  - **ข้อเท็จจริงสำคัญ:** ข้อมูลถูกเก็บในระดับ **3 ช่วงชั้น** (ปฐมวัย `kindergarten_*`, ประถม `primary_*`, ม.ต้น `secondary_*`) **ไม่ได้เก็บแยกเป็นรายชั้นเดี่ยว (`อ.1`, `ป.1` ฯลฯ)** ซึ่งตรงกับโครงสร้าง Input ของเกณฑ์ ก.ค.ศ. ว 23/2563 พอดี
- **API Endpoint:** `GET /api/admin/academic?schoolId=30030099` (`src/app/api/admin/academic/route.ts` `L28–89`)
  - อนุญาตให้ผู้ใช้ที่เข้าสู่ระบบทุกคน (`getSessionUser()`) เรียกดู `academicYears` และ `censusSnapshots` ได้ (คืนค่า 401 หากยังไม่ล็อกอิน) พร้อม `Cache-Control: no-store`

### 2.2 เครื่องยนต์คำนวณเกณฑ์ ก.ค.ศ. ว 23/2563 ที่มีอยู่แล้ว!
**ค้นพบไฟล์พร้อมใช้งานและมี Unit Test ครบแล้ว:**
- **`src/lib/regulations/manpower-v23-2563.ts`** (`L1–222`) + **`src/lib/regulations/manpower-v23-2563.test.ts`**
- ฟังก์ชัน **`calculateManpowerV23(input: ManpowerInput): ManpowerResult`** (`L57–222`) คำนวณครบทั้ง 3 สายงาน:
  1. **สายงานการสอน (`teachers`):**
     - กรณี `totalStudents <= 119`: สูตรโรงเรียนขนาดเล็ก/ขยายโอกาสขนาดเล็ก (`kpStudents <= 40` -> 1–4 คน, `<= 80` -> 6 คน, `81–119` -> 8 คน) + ม.ต้น `(mLowerRooms * 30) / 20` + ม.ปลาย `(mUpperRooms * 35) / 20` แล้ว `Math.round()`
     - กรณี `totalStudents >= 120`: สูตรชั่วโมงสอน `(kRooms*20 + pRooms*25 + mLowerRooms*30 + mUpperRooms*35) / 20` แล้ว `Math.round()`
  2. **สายงานบริหาร (`director`, `viceDirector`):** แยกตามช่วงยอดนักเรียน (`<= 40`, `<= 119`, `<= 719`, `<= 1079`, `<= 1679`, `>= 1680`)
  3. **สายงานสนับสนุน (`supportStaff`, `supportType`, `supportLabel`):** `<= 359` (พนักงานราชการ/อัตราจ้าง 1), `<= 719` (ม.38 ค.(2) 1), ฯลฯ
- **ข้อแนะนำ:** Phase 18.1 **ต้องเรียกใช้ `calculateManpowerV23()` โดยตรง (Single Source of Truth)** ห้ามเขียนสูตร ว 23/2563 ซ้ำ เพื่อรับประกันว่าตัวเลขกรอบอัตรากำลังในหน้า `ข้อมูลสถานศึกษา` กับหน้า `วิเคราะห์วิชาเอกและอัตรากำลัง` ตรงกัน 100% เสมอ

---

## 3. สถาปัตยกรรม Migrations และข้อเสนอการออกแบบ Migration `027`

### 3.1 Migration ล่าสุดที่ยืนยันแล้ว
- ไฟล์ล่าสุดใน `supabase/migrations/` คือ **`026_system_settings_config_json.sql`** (เพิ่มคอลัมน์ `config_json JSONB NOT NULL DEFAULT '{}'::jsonb` ใน `public.system_settings`)
- ดังนั้น Migration ถัดไปคือ **`027_major_manpower_quotas.sql`**

### 3.2 การเปรียบเทียบและข้อเสนอโครงสร้าง Migration `027` ที่สะอาดและรองรับอนาคตที่สุด
แนะนำใช้รูปแบบ **Hybrid Relational + Safe Column Extension** (ดีกว่ายัดทุกอย่างลง `system_settings.config_json` เพราะสามารถ query/audit/version ตามปีการศึกษาและผูก foreign key หรือ constraint ได้ชัดเจน):

1. **เพิ่มคอลัมน์ `major_group` (Optional Override) ใน `public.teachers`:**
   ```sql
   ALTER TABLE public.teachers
     ADD COLUMN IF NOT EXISTS major_group TEXT NULL;
   COMMENT ON COLUMN public.teachers.major_group
     IS 'กลุ่มวิชาเอกมาตรฐาน สพฐ. (12 กลุ่ม) สำหรับวิเคราะห์อัตรากำลัง หากเป็น NULL จะอนุมานอัตโนมัติจาก major/department';
   ```
   - **ข้อดี:** ไม่ต้องแก้ข้อมูล `major` เดิมของผู้ใช้ (Backward Compatible 100%) หากระบบ auto-classify ผิดหรือครูจบเอกผสม ผู้ดูแล/งานบุคคลสามารถ override กลุ่มวิชาเอกได้เป็นรายคนทันที
2. **สร้างตารางใหม่ `public.school_major_quotas` (เกณฑ์จำนวนครูที่พึงมีรายกลุ่มวิชาเอกของโรงเรียน):**
   ```sql
   CREATE TABLE IF NOT EXISTS public.school_major_quotas (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     school_id TEXT NOT NULL DEFAULT '30030099',
     academic_year_th INTEGER NOT NULL,
     major_group_code TEXT NOT NULL,
     major_group_label TEXT NOT NULL,
     target_count INTEGER NOT NULL DEFAULT 0 CHECK (target_count >= 0 AND target_count <= 50),
     min_required INTEGER NOT NULL DEFAULT 0 CHECK (min_required >= 0 AND min_required <= 50),
     priority_order INTEGER NOT NULL DEFAULT 100,
     notes TEXT NOT NULL DEFAULT '',
     updated_by TEXT NULL,
     created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     CONSTRAINT uq_school_major_quotas_school_year_group
       UNIQUE (school_id, academic_year_th, major_group_code)
   );
   ```
   - **เหตุผลที่แยกตาม `academic_year_th`:** แต่ละปีการศึกษายอดนักเรียนและกรอบ ว 23/2563 เปลี่ยนแปลงได้ การผูกเกณฑ์รายวิชาเอกไว้กับ `academic_year_th` ทำให้ย้อนดูประวัติปีเก่าได้ และเมื่อขึ้นปีการศึกษาใหม่สามารถ seed ค่าเริ่มต้น (12 กลุ่มวิชาเอกมาตรฐาน สพฐ. สำหรับโรงเรียนขยายโอกาส อ.1–ม.3) หรือคัดลอกจากปีก่อนได้ทันที
   - **RLS Hardening (ตามมาตรฐาน Migration `023`):** เปิด `ENABLE ROW LEVEL SECURITY` และกำหนด policy ให้ `service_role` จัดการเต็มสิทธิ์ ส่วน API Route ใช้ `getSessionUser()` + `canManageSalaryPromotions()` / `isAdminRole()` ตรวจสอบสิทธิ์ฝั่งเซิร์ฟเวอร์ (รูปแบบเดียวกับ API ทั้งระบบใน ManStat-Modern)

---

## 4. โครงสร้างเมนูนำทาง (Navigation), RBAC, Export CSV และ A4 PrintView

### 4.1 จุดเชื่อมโยงในเมนูด้านซ้าย (`src/app/page.tsx`)
- หลัง Phase 17.2.1 เมนูทั้ง Desktop Sidebar และ Mobile Drawer ใช้คอนฟิกเดียวคือ **`SIDEBAR_NAV_GROUPS`** (`src/app/page.tsx` `L135–257`)
- ในหมวด **`งานบุคคลและทะเบียน`** (`L181–221`):
  1. `ทะเบียนประวัติบุคลากร` (`id: 'staff_directory'`)
  2. **[จุดเพิ่มใหม่ Phase 18.2]** **`วิเคราะห์วิชาเอกและอัตรากำลัง`** (`id: 'major_manpower'`, icon เช่น `PieChart` หรือ `BarChart3` จาก Lucide)
  3. `ทะเบียนวิทยฐานะ` (`dir_standing`)
  4. `ทะเบียนใบอนุญาตฯ` (`dir_license`)
  5. `ทะเบียนวุฒิลูกเสือ` (`dir_scout`)
  6. `เลื่อนเงินเดือนและประเมินผล` (`salary_history`)
- ต้องเพิ่ม `'major_manpower'` เข้าไปใน `ActiveView` (`L100–119`), deep-link `validViews` (`L130+`), และบล็อกเรนเดอร์ `<ViewMajorManpower />` ใน `<main>`

### 4.2 สิทธิ์การใช้งาน (RBAC — `src/lib/auth/roles.ts`)
- **สิทธิ์เข้าดู (View):** ผู้ใช้ที่เข้าสู่ระบบทุกคน (ครูและบุคลากร) สามารถดูภาพรวมอัตรากำลังและวิชาเอกได้ — **โดยไม่เปิดเผยข้อมูลอ่อนไหว PDPA** (ไม่แสดงเลขบัตรประชาชน, เบอร์โทร, วันเดือนปีเกิดเต็ม — แสดงเฉพาะชื่อ-ตำแหน่ง, เลขที่ตำแหน่ง, วิชาเอก, และปีงบฯ เกษียณ พ.ศ.)
- **สิทธิ์แก้ไขเกณฑ์รายวิชาเอก / Override กลุ่มวิชาเอกรายบุคคล (Edit):** ใช้ **`canManageSalaryPromotions(role, position, department)`** หรือ **`isAdminRole(role)`** (`superuser`, `director`, `hr_admin`, และเจ้าหน้าที่ฝ่ายบริหารงานบุคคล) ฝั่งเซิร์ฟเวอร์ผ่าน `getSessionUser()` พร้อมบันทึก `recordAuditLog()` ทุกครั้งที่มีการแก้ไข

### 4.3 มาตรฐาน CSV Export และ A4 PrintView
- **CSV Export (`src/lib/exports/hrExports.ts` `L59–107`):** ใช้ฟังก์ชันกลาง **`buildCsvContent(headers, rows)`** และ **`escapeCsvCell()`** ที่มี UTF-8 BOM (`\uFEFF`) สำหรับเปิดภาษาไทยใน Excel และป้องกัน Formula Injection (CWE-1236) ครบแล้ว
- **A4 PrintView Isolation (Phase 13.4):** ใช้รูปแบบเดียวกับ `PaReportPrintView.tsx` (`L48–50`) และ `AcademicDeliverablesPrintView.tsx` (`L38–40`):
  ```css
  @page { size: A4 landscape; margin: 10mm; }
  body * { visibility: hidden; }
  #major-manpower-print-root, #major-manpower-print-root * { visibility: visible; }
  ```
  (ตัวอักษรดำบนพื้นขาวคมชัด ไม่มีเงา/พื้นหลังมืด)

---

## 5. แผนสถาปัตยกรรมทางเทคนิค (Technical Blueprint สำหรับ Phase 18.1 & 18.2)

### Phase 18.1: Database Migration, Pure Calculation Engine, API Routes & Unit Tests
1. **Migration:** สร้าง `supabase/migrations/027_major_manpower_quotas.sql` (`teachers.major_group` + `school_major_quotas` + RLS + indexes)
2. **Pure Engine (`src/lib/regulations/major-manpower-analysis.ts`):**
   - **12 กลุ่มวิชาเอกมาตรฐาน สพฐ. (โรงเรียนขยายโอกาส อ.1–ม.3):**
     1. ปฐมวัย (`early_childhood`)
     2. ประถมศึกษา (`primary_ed`)
     3. ภาษาไทย (`thai`)
     4. คณิตศาสตร์ (`math`)
     5. วิทยาศาสตร์ (`science`)
     6. สังคมศึกษา (`social`)
     7. ภาษาอังกฤษ / ภาษาต่างประเทศ (`english`)
     8. สุขศึกษาและพลศึกษา (`pe_health`)
     9. ศิลปะ ดนตรี นาฏศิลป์ (`art_music`)
     10. การงานอาชีพ (`career`)
     11. คอมพิวเตอร์ / เทคโนโลยี (`computer`)
     12. การศึกษาพิเศษ / แนะแนว / อื่น ๆ (`special_guidance`)
   - **`normalizeTeacherMajorGroup(teacher)`:** ตรวจ `teacher.majorGroup` ก่อน -> จับคู่จาก `teacher.major` ด้วยตาราง keyword ที่ครอบคลุม 105+ วิชาเอกใน `majors.ts` -> fallback จาก `teacher.department` -> fallback `'special_guidance'` พร้อมคืน `source: 'override' | 'major' | 'department' | 'fallback'`
   - **`analyzeMajorManpower(input)`:**
     - เรียก `calculateManpowerV23(census)` เป็นกรอบอัตรากำลังครูรวมของโรงเรียน (`schoolTeacherQuota`)
     - นับเฉพาะข้าราชการครูสายการสอน (`civil_servant` + `teaching` + ยังไม่เกษียณ ณ ปีเป้าหมาย) เป็น `actualCivilTeachers` และแยกนับครูอัตราจ้าง/พนักงานราชการสอน (`contractTeachers`) + ผู้บริหาร (`executives`)
     - คำนวณ **School-Level Surplus/Deficit:** `schoolGap = actualCivilTeachers - schoolTeacherQuota` (ติดลบ = ขาดอัตรารวม, `0` = พอดีเกณฑ์, บวก = เกินเกณฑ์)
     - คำนวณ **Per-Major Gap & Eligibility Matrix (เกณฑ์ขออัตรากำลัง / ขอย้าย / สอบบรรจุ):**
       - **`ขอได้` (`eligible`):** วิชาเอกขาด (`majorActual < majorTarget`) **และ** ภาพรวมโรงเรียนยังขาดอัตรา (`actualCivilTeachers < schoolTeacherQuota`)
       - **`ขอได้เมื่อมีอัตราว่าง` (`conditional_vacancy`):** วิชาเอกขาด (`majorActual < majorTarget`) **แต่** ภาพรวมโรงเรียนเต็มหรือเกินเกณฑ์ (`actualCivilTeachers >= schoolTeacherQuota`) — ขอรับย้าย/บรรจุได้เมื่อมีครูเกษียณหรือย้ายออก
       - **`ขอไม่ได้` (`ineligible`):** วิชาเอกครบหรือเกินเกณฑ์แล้ว (`majorActual >= majorTarget`)
     - **What-If Retirement Forecast (`forecastYearBE`):** จำลองปีงบประมาณล่วงหน้า 1–5 ปี โดยตัดข้าราชการครูที่ `retireFiscalYearBE <= forecastYearBE` ออกจาก `actualCivilTeachers` อัตโนมัติ (ใช้ `calculateRetirementInfo()` กฎ 1 ต.ค.) พร้อมแสดงรายชื่อครูที่จะเกษียณในแต่ละปีและวิชาเอกที่จะเปลี่ยนสถานะเป็น `ขอได้`
3. **API Route (`src/app/api/admin/manpower/route.ts`):**
   - `GET ?schoolId=30030099&academicYearTh=2569`: คืนค่า quotas จาก `school_major_quotas` (ถ้ายังไม่มีใน DB คืนค่า default 12 กลุ่มที่ปรับสัดส่วนให้สมดุลกับ `calculateManpowerV23` โดยไม่ error)
   - `PUT`: บันทึกเกณฑ์รายวิชาเอก (`school_major_quotas`) หรืออัปเดต `teachers.major_group` (ตรวจสิทธิ์ Admin/HR + บันทึก `recordAuditLog`)
4. **Unit Tests (`src/lib/regulations/__tests__/major-manpower-analysis.test.ts`):** ทดสอบการจำแนก 12 กลุ่มวิชาเอก, การแยก จ.18 vs อัตราจ้าง vs ผอ., สูตร Eligibility Matrix ทั้ง 3 สถานะ, และ What-If Retirement Forecast (รวมกฎเหล็ก 1 ต.ค.)

### Phase 18.2: UI Workspace, CSV Export & A4 PrintView
- คอมโพเนนต์ใหม่ `src/components/views/ViewMajorManpower.tsx` + `src/components/views/MajorManpowerPrintView.tsx`
- เชื่อมเมนูใน `SIDEBAR_NAV_GROUPS` (`src/app/page.tsx`) ใต้หมวด `งานบุคคลและทะเบียน` ลำดับที่ 2 (ต่อจาก `ทะเบียนประวัติบุคลากร`)
- ใช้ **Google Material 3 Pill Bar** (`SegmentedTabs`) สำหรับสลับมุมมอง: `ภาพรวมและตารางวิเคราะห์` / `คาดการณ์เกษียณ (What-If)` / `ตั้งค่าเกณฑ์วิชาเอก` (เฉพาะ Admin/HR)
- รองรับ Mobile (`360px–430px`) ด้วย Card Layout + Sticky Summary, Dual Theme (Light/Dark), Zero-Emoji Lucide SVG, CSV Export (`buildCsvContent`), และ A4 Print Report

---

## 6. จุดเสี่ยงและข้อควรระวังก่อนเริ่ม Phase 18.1 (Risk Register)

1. **ความเสี่ยงนับยอดครูผิดกลุ่ม (จ.18 ปนกับ ผอ./อัตราจ้าง):** ต้องกรองผ่าน `isCivilServantForSalary(t) && getStaffBranch(t) === 'teaching'` เสมอ เพื่อไม่ให้เอา ผอ. หรือ ธุรการ/ครูอัตราจ้าง มานับหักโควตาสายการสอน ว 23/2563
2. **ความเสี่ยงผลรวมเกณฑ์รายวิชาเอกไม่เท่ากรอบ ว 23/2563 (`sum(target_count) !== schoolTeacherQuota`):** หน้าตั้งค่าเกณฑ์ต้องแสดงตัวนับสดเทียบ `ผลรวมเกณฑ์รายวิชาเอก / กรอบ ว 23/2563` และแจ้งเตือน (Warning Banner) เมื่อผลรวมเกินหรือน้อยกว่ากรอบอัตรากำลังโรงเรียน
3. **ความเสี่ยงข้อมูล `teachers.major` เป็นค่าว่าง (`NULL`/`""`) หรือกรอกเอง (Free-Text):** บุคลากรที่ยังไม่ระบุ `major` ต้องมีป้ายแจ้งเตือน `"ยังไม่ระบุวิชาเอก"` พร้อม fallback ไปดู `department` และให้ Admin/HR กด Override `major_group` ได้โดยตรงโดยไม่ต้องไปไล่แก้ข้อมูลประวัติทั้งหมดก่อน
4. **ความเสี่ยงตาราง `teachers` ไม่มีคอลัมน์ `is_active`:** หากในฐานข้อมูลมีครูที่เกษียณไปแล้วแต่ยังไม่ได้ลบแถวออก เครื่องยนต์วิเคราะห์ควรมีตัวเลือกกรองผู้ที่ `isRetired === true` ออกจากการนับปัจจุบัน (พร้อมแสดงจำนวนที่ถูกคัดออกเพื่อความโปร่งใส)
5. **ความเสี่ยงข้อมูล Census ยังไม่ครบทั้ง 2 รอบ (`JUN_10` / `NOV_10`):** ต้องเลือก Snapshot ที่ `isPrimaryForManpower === true` ก่อน หากไม่มีให้ fallback เป็น `JUN_10` -> snapshot ล่าสุด และอนุญาตให้ผู้ใช้สลับดูเทียบระหว่างรอบ `10 มิ.ย.` กับ `10 พ.ย.` ได้
