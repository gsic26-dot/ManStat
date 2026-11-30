# รายงานสำรวจข้อความใต้ชื่อบุคลากร, รหัสผู้ใช้ภายใน (`EXE`/`TCH`) และฟิลด์ `เลขที่ตำแหน่ง` ทั้งระบบ (Read-Only Inventory)

- **โครงการ:** ManStat-Modern (โรงเรียนชุมชนบ้านตะขบ)
- **วันที่สำรวจ:** 2026-11-30
- **ขอบเขต:** Read-Only Audit ครอบคลุม `src/components/views/**`, `src/components/**`, `src/app/**`, `src/lib/data/schoolData.ts`, `src/lib/db/serverDb.ts` และ `supabase/migrations/**` (ไม่มีการแก้ไขโค้ดระบบใดๆ)

---

## 1. โครงสร้างฟิลด์ข้อมูลบุคลากรในฐานข้อมูลและ TypeScript (Staff Identity Fields)

ตรวจสอบจาก `TeacherRecord` (`src/lib/data/schoolData.ts`) และ `teacherToDb` / `teacherFromDb` (`src/lib/db/serverDb.ts`) + `StaffEditModal.tsx`:

| ความหมาย | ชื่อฟิลด์ใน DB (`teachers`) | ชื่อฟิลด์ใน TypeScript (`TeacherRecord`) | ตัวอย่างค่า / รูปแบบ | มีให้กรอกใน `StaffEditModal` หรือไม่ | Nullable / เงื่อนไข |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **เลขที่ตำแหน่ง (มีอยู่แล้ว)** | **`position_no`** | **`positionNo`** | `"75362"` (placeholder: `"เช่น 75362"`) | **มี** (แท็บ 2 `ตำแหน่งและสังกัด`, บรรทัด 1248–1258) | Optional (`string`, default `''`) — **ว่างสำหรับลูกจ้าง/พนักงานราชการบางราย** |
| **รหัสผู้ใช้ภายใน (Internal Code)** | `employee_code` | `employeeCode` | `"EXE-001"`, `"TCH-001"` – `"TCH-015"` | **มี** (แท็บ 2 `ตำแหน่งและสังกัด`, บรรทัด 1498–1508) | NOT NULL / ใช้เป็นรหัส Login (Username) และ Key อ้างอิง |
| **รหัสแถวหลัก (Primary Key)** | `id` | `id` | `"EXE-001"`, `"TCH-003"` หรือ UUID | สร้างอัตโนมัติ | NOT NULL |
| **คำนำหน้า / ชื่อ / สกุล / ชื่อเต็ม** | `prefix`, `first_name`, `last_name`, `name` | `prefix`, `firstName`, `lastName`, `name` | `"นาย..."`, `"นางสาว..."` | **มี** (แท็บ 1 `ข้อมูลส่วนตัว`) | NOT NULL (แสดงผลผ่าน `formatStaffName()`) |
| **ตำแหน่ง** | `position` | `position` | `"ผู้อำนวยการสถานศึกษา"`, `"ครู"`, `"ครูผู้ช่วย"`, `"เจ้าหน้าที่ธุรการ"` | **มี** (แท็บ 2 `ตำแหน่งและสังกัด`, Dropdown มาตรฐาน สพฐ.) | NOT NULL |
| **วิทยฐานะ** | `academic_standing` | `academicStanding` | `"ชำนาญการ"`, `"ชำนาญการพิเศษ"`, `"-"` | **มี** (แท็บ 4 `วิทยฐานะ` + ซิงก์อัตโนมัติ) | Nullable / default `'-'` |
| **ประเภทบุคลากร** | `employment_type` | `employment_type` (`employmentType`) | `'civil_servant'` \| `'government_employee'` \| `'temporary_employee'` | **มี** (แท็บ 2 `ตำแหน่งและสังกัด`, บรรทัด 1241–1244) | มีตัวคำนวณสำรอง `deriveEmploymentType()` |
| **กลุ่มสาระการเรียนรู้** | `department` | `department` | `"คณิตศาสตร์"`, `"สายงานบริหารและสนับสนุนการศึกษา"` | **มี** (แท็บ 2 `ตำแหน่งและสังกัด`) | String |
| **สังกัดฝ่ายงาน (Legacy + Derived)** | `division` | `division` (+ คำนวณหลายฝ่ายจาก Workload หมวด 2) | `"ฝ่ายบริหารวิชาการ"` | คำนวณอัตโนมัติผ่าน `getStaffDivisions()` | Nullable / fallback legacy |
| **อีเมล (Login Identifier)** | `email` | `email` | `"teacher@school.ac.th"` | **มี** (แท็บ 1 `ข้อมูลส่วนตัว`) | ใช้เป็น Username เข้าระบบได้คู่กับ `employeeCode` |

---

## 2. ตารางสำรวจข้อความใต้ชื่อบุคลากรทุกจุดในระบบ (Full-System UI Subtitle Matrix)

| ลำดับ | หน้า / โมดูล (`ไฟล์`) | ตำแหน่งการแสดงผล | บรรทัดหลัก (ชื่อ) | ข้อความบรรทัดรองใต้ชื่อ (โค้ดฟิลด์จริง) | มีคอลัมน์ตำแหน่งแยกต่างหากไหม | แสดงรหัสผู้ใช้ (`EXE`/`TCH`) ไหม |
| :---: | :--- | :--- | :--- | :--- | :---: | :---: |
| 1 | **แถบโปรไฟล์ผู้ใช้ด้านบน** (`src/components/navigation/UserProfileDropdown.tsx:290-300`) | Dropdown Profile Card | `{displayName}` + Role Badge | `{displayPosition} {displayCode ? '• ' + displayCode : ''}` | ไม่มี | **แสดง (`displayCode`)** |
| 2 | **ทะเบียนประวัติบุคลากร** (`ViewStaffDirectory.tsx:643-660`) | Table Row | `{formatStaffName(teacher)}` | `รหัส: {teacher.employeeCode}` | **มี** (`displayPosition` + `standingSubtext`) | **แสดง (`teacher.employeeCode`)** |
| 3 | **ทะเบียนประวัติบุคลากร** (`ViewStaffDirectory.tsx:731-738`) | Table Expanded Accordion | `{teacher.position}` | `รหัสบุคลากร: {teacher.employeeCode}` + วันบรรจุ | - | **แสดง (`teacher.employeeCode`)** |
| 4 | **ทะเบียนประวัติบุคลากร** (`ViewStaffDirectory.tsx:834-843`) | Card View | `{formatStaffName(teacher)}` | `{teacher.position}` (ย่อ ผอ.) + ป้าย `{teacher.department}` | ไม่มี (อยู่ใน Card) | ไม่แสดง |
| 5 | **ทะเบียนประวัติบุคลากร** (`ViewStaffDirectory.tsx:954-969`) | Card Detail Modal | `{formatStaffName(selectedTeacher)}` | แถวแรกในกล่องสรุป: `รหัสบุคลากร: {selectedTeacher.employeeCode}` | มีแถวตำแหน่งแยก | **แสดง (`selectedTeacher.employeeCode`)** |
| 6 | **ทะเบียนวิทยฐานะ** (`ViewRegStanding.tsx:527-539`) | Table Row | `{formatStaffName(teacher)}` | `{teacher.employeeCode}` | **มี** (`posDisplay` + คอลัมน์วิทยฐานะ) | **แสดง (`teacher.employeeCode`)** |
| 7 | **ทะเบียนวิทยฐานะ** (`ViewRegStanding.tsx:738-740`) | Card View | `{formatStaffName(teacher)}` | `{posDisplay}` + `{teacher.department}` | ไม่มี (อยู่ใน Card) | ไม่แสดง |
| 8 | **ทะเบียนใบอนุญาตฯ** (`ViewRegLicense.tsx:643-650`) | Table Row | `{formatStaffName(person.name)}` | `{posDisplay}` (`person.position` ย่อ ผอ.) | ไม่มี (รวมใต้ชื่อ) | ไม่แสดง |
| 9 | **ทะเบียนใบอนุญาตฯ** (`ViewRegLicense.tsx:1012-1026`) | Card View | `{displayName}` | `{posDisplay}` | ไม่มี (อยู่ใน Card) | ไม่แสดง |
| 10 | **ทะเบียนวุฒิลูกเสือ** (`ViewRegScout.tsx:475-481`) | Table Row | `{formatStaffName(s.teacherName)}` | `{posDisplay}` (`s.position`) | ไม่มี (รวมใต้ชื่อ) | ไม่แสดง |
| 11 | **ทะเบียนวุฒิลูกเสือ** (`ViewRegScout.tsx:657-658`) | Card View | `{formatStaffName(s.teacherName)}` | `{s.position || '-'}` | ไม่มี (อยู่ใน Card) | ไม่แสดง |
| 12 | **เลื่อนเงินเดือนและประเมินผล** (`ViewSalaryHistory.tsx:1407-1410`) | Table Master Row | `{displayName}` | ไม่มีบรรทัดรอง (ชื่อบรรทัดเดียว) | **มี** (คอลัมน์ตำแหน่ง/วิทยฐานะ) | ไม่แสดง |
| 13 | **เลื่อนเงินเดือนและประเมินผล** (`ViewSalaryHistory.tsx:1508-1514`) | Table Expanded Detail Header | `{displayName}` | ป้าย `รหัสบุคลากร: {teacher.employeeCode || teacher.id}` | - | **แสดง (`teacher.employeeCode`)** |
| 14 | **พื้นที่ประเมินผล** (`EvaluationWorkspace.tsx:1717`) | Workspace Header / Form | `{part1Snapshot.evaluateeName \|\| formatStaffName(teacher)}` | ตำแหน่ง/วิทยฐานะจาก snapshot | มีช่องข้อมูลตำแหน่ง | ไม่แสดง |
| 15 | **รายการคำร้องและประวัติการลา** (`ViewLeaveRequests.tsx:428-431`) | Table Row | `{formatStaffName(req.teacherName)}` | `{posDisplay}` (`req.position`) | ไม่มี (รวมใต้ชื่อ) | ไม่แสดง |
| 16 | **ติดตามสถานะคำร้องขอลา** (`ViewLeaveTracking.tsx:244-251`) | List Card | `{formatStaffName(r.teacherName)}` | `{r.leaveTypeName} ({r.totalDays} วัน) • {startDate}` | ไม่มี | ไม่แสดง |
| 17 | **บันทึกการลาย้อนหลัง** (`ViewRetroLeave.tsx:1003-1011`) | Selected Staff Preview Card | `{formatStaffName(selectedTeacher)}` | `{selectedTeacher.position}` (ย่อ ผอ.) | ไม่มี | ไม่แสดง |
| 18 | **สรุปวันลาและรายงาน สพฐ.** (`ViewOfficialReports.tsx:399-410`) | Table กลุ่ม 1 (ข้าราชการ) | `{t.name}` | `{t.employeeCode}` | **มี** (`t.position` + `t.department`) | **แสดง (`t.employeeCode`)** |
| 19 | **สรุปวันลาและรายงาน สพฐ.** (`ViewOfficialReports.tsx:455-466`) | Table กลุ่ม 2 (สายสนับสนุน) | `{t.name}` | `{t.employeeCode}` | **มี** (`t.position` + `สายสนับสนุน`) | **แสดง (`t.employeeCode`)** |
| 20 | **คณะกรรมการสถานศึกษา** (`ViewSchoolBoard.tsx:240-248`) | Table Row | `{formatStaffName(member.fullName)}` | เฉพาะ ผอ.: `ผู้อำนวยการสถานศึกษา` (คนอื่นไม่มีบรรทัดรอง) | **มี** (ตำแหน่งในคณะกรรมการ) | ไม่แสดง |
| 21 | **คณะกรรมการสถานศึกษา** (`ViewSchoolBoard.tsx:399-420`) | Card View | `{formatStaffName(member.fullName)}` | อาชีพ / หน่วยงาน | มีป้ายตำแหน่งในคณะกรรมการ | ไม่แสดง |
| 22 | **ผังโครงสร้างการบริหารงาน** (`ViewOrgChart.tsx:480-540, 785-808`) | Cards + Division Modal | `{m.name}` / `{directorName}` | ป้ายหน้าที่ในฝ่าย (`m.roleTitles`) / `หัวหน้ากลุ่มบริหารงาน` | ไม่มี | ไม่แสดง |
| 23 | **ภาระงาน — แท็บ 1 รายการภาระงาน** (`ViewWorkload.tsx:1360-1365`) | Table Row | `{row.name}` | `{posDisplay} · {deptDisplay}` | ไม่มี (รวมใต้ชื่อ) | ไม่แสดง |
| 24 | **ภาระงาน — แท็บ 2 ทำเนียบระบบ สพฐ.** (`ViewWorkload.tsx:1745-1780`) | Table Row | `{staff.name}` (ชิปผู้รับผิดชอบหลัก/ร่วม) | ไม่มีบรรทัดรอง | ไม่มี | ไม่แสดง |
| 25 | **ภาระงาน — แท็บ 3 สรุป PA** (`ViewWorkload.tsx:2015-2022`) | Table Row | `{row.name}` | `{row.position}` | ไม่มี (รวมใต้ชื่อ) | ไม่แสดง |
| 26 | **รายละเอียดภาระงาน PA** (`PaStaffDetailModal.tsx:154-162`) | Modal Header | `{row.name}` | `{row.position} · ปีการศึกษา {academicYear} ภาคเรียนที่ {semester}` | ไม่มี | ไม่แสดง |
| 27 | **ตารางสอน (รายห้อง/รายบุคคล/สอนแทน/สรุป ว 9)** (`ViewTimetable.tsx`) | Grid / Dropdown / Summary | `{getCleanName(teacherId)}` / `{row.name}` | `{row.position}` (ในตารางสรุป) / ไม่มีรหัสผู้ใช้ | ไม่มี | ไม่แสดง |
| 28 | **ศูนย์ผู้ดูแลระบบ (`/admin`)** (`src/app/admin/page.tsx:1488-1514`) | Staff Table Row | `{formatStaffName(t)}` | **`{t.employeeCode}{t.positionNo ? ' · เลขที่ ' + t.positionNo : ''}`** | **มี** (`posDisplay` + `standingSubtext`) | **แสดง (`t.employeeCode` + `positionNo`)** |
| 29 | **หน้าต่างแก้ไขบุคลากร** (`StaffEditModal.tsx:820-828, 1504, 1539`) | Modal Header + Tab 2 | `{formatStaffName(staff)}` | **`รหัสประจำตัว: {staff.employeeCode}{staff.positionNo ? ' · เลขที่ตำแหน่ง: ' + staff.positionNo : ''}`** + ช่องกรอก + ป้าย Username | มีช่องตำแหน่งแยก | **แสดง (`staff.employeeCode` + `positionNo`)** |
| 30 | **หน้าต่างรีเซ็ตรหัสผ่าน** (`ResetPasswordModal.tsx:82-86`) | Modal Login Identifiers | `{displayName}` | ป้าย `รหัสประจำตัวบุคลากร: {staff.employeeCode}` + อีเมล | ไม่มี | **แสดง (`staff.employeeCode`)** |
| 31 | **เอกสารพิมพ์ A4 ทุกฉบับ** (`PaReportPrintView.tsx`, `TimetablePrintView.tsx`, `OfficialLeavePrintView.tsx`, `EvaluationA4PrintDocument.tsx`) | Print Views | ชื่อ-สกุลราชการ (ไม่มีรหัส `EXE`/`TCH`) | ตำแหน่ง / วิทยฐานะ (และ `positionNo` ในแบบประเมิน ก.ค.ศ.) | มีตามแบบฟอร์มราชการ | ไม่แสดง |

---

## 3. รายการจุดทั้งหมดที่ยังแสดงรหัสผู้ใช้ภายใน (`EXE-001` / `TCH-xxx`) บนหน้าจอ UI (รวม 13 จุด ใน 8 ไฟล์)

### กลุ่ม A — หน้าผู้ใช้งานทั่วไป (8 จุด ใน 5 ไฟล์ — ควรพิจารณาแทนที่ด้วย `เลขที่ตำแหน่ง` หรือตัดออก)
1. **`src/components/navigation/UserProfileDropdown.tsx:299`** — แถบโปรไฟล์ด้านบน (`{displayPosition} • {displayCode}`)
2. **`src/components/views/ViewStaffDirectory.tsx:648`** — ทะเบียนประวัติบุคลากร มุมมองตาราง ใต้ชื่อ (`รหัส: {teacher.employeeCode}`)
3. **`src/components/views/ViewStaffDirectory.tsx:734`** — ทะเบียนประวัติบุคลากร แผงขยาย Accordion (`รหัสบุคลากร: {teacher.employeeCode}`)
4. **`src/components/views/ViewStaffDirectory.tsx:956`** — ทะเบียนประวัติบุคลากร Modal รายละเอียดการ์ด (`รหัสบุคลากร: {selectedTeacher.employeeCode}`)
5. **`src/components/views/ViewRegStanding.tsx:532`** — ทะเบียนวิทยฐานะ มุมมองตาราง ใต้ชื่อ (`{teacher.employeeCode}`)
6. **`src/components/views/ViewOfficialReports.tsx:402`** — สรุปวันลาและรายงาน สพฐ. ตารางกลุ่ม 1 ข้าราชการ ใต้ชื่อ (`{t.employeeCode}`)
7. **`src/components/views/ViewOfficialReports.tsx:458`** — สรุปวันลาและรายงาน สพฐ. ตารางกลุ่ม 2 สายสนับสนุน ใต้ชื่อ (`{t.employeeCode}`)
8. **`src/components/views/ViewSalaryHistory.tsx:1512`** — เลื่อนเงินเดือนและประเมินผล แผงขยายแถว (`รหัสบุคลากร: {teacher.employeeCode || teacher.id}`)

### กลุ่ม B — หน้าหลังบ้าน / จัดการบัญชี (5 จุด ใน 3 ไฟล์ — จำเป็นต้องเห็นเพื่อจัดการ Username/Login)
1. **`src/app/admin/page.tsx:1493`** — ตารางบุคลากรใน `/admin` ใต้ชื่อ (`{t.employeeCode}{t.positionNo ? ' · เลขที่ ' + t.positionNo : ''}`)
2. **`src/components/admin/StaffEditModal.tsx:826`** — ส่วนหัว `StaffEditModal` (`รหัสประจำตัว: {staff.employeeCode} · เลขที่ตำแหน่ง: {staff.positionNo}`)
3. **`src/components/admin/StaffEditModal.tsx:1504`** — ช่องกรอก `รหัสประจำตัวบุคลากร` ในแท็บ 2 (`ตำแหน่งและสังกัด`)
4. **`src/components/admin/StaffEditModal.tsx:1539`** — ป้าย `ข้อมูลสำหรับเข้าสู่ระบบ (Username)` ในแท็บ 2
5. **`src/components/admin/ResetPasswordModal.tsx:85`** — ป้าย `รหัสประจำตัวบุคลากร` ในหน้าต่างตั้ง/รีเซ็ตรหัสผ่าน

---

## 4. สรุปภาพรวมความไม่สอดคล้องที่พบ (Inconsistency Summary)

- **จำนวนจุดแสดงชื่อบุคลากรที่สแกนทั้งหมด:** **31 จุด** ครอบคลุมทุกโมดูลหลัก, Modal และเอกสารพิมพ์ A4
- **จำนวนจุดที่แสดงรหัสผู้ใช้ภายใน (`EXE`/`TCH`):** **13 จุด** (แบ่งเป็นหน้าผู้ใช้งานทั่วไป **8 จุด** และหน้าหลังบ้าน/จัดการบัญชี **5 จุด**)
- **จำนวนจุดที่แสดงตำแหน่งใต้ชื่อ:** **9 จุด** (เช่น `ViewRegLicense`, `ViewRegScout`, `ViewLeaveRequests`, `ViewWorkload` แท็บ 1/3, `PaStaffDetailModal`, `ViewStaffDirectory` Card, `ViewRegStanding` Card, `ViewRetroLeave`)
- **จำนวนจุดที่แสดง `เลขที่ตำแหน่ง` (`positionNo`):** เพียง **2 จุด** เท่านั้น — ทั้งสองจุดอยู่ในหน้าหลังบ้าน (`/admin` และส่วนหัว `StaffEditModal`) ยังไม่มีหน้าทะเบียนผู้ใช้งานทั่วไปหน้าใดแสดง `เลขที่ตำแหน่ง` เลย ทั้งที่มีคอลัมน์ `position_no` และช่องกรอกใน `StaffEditModal` พร้อมใช้งานอยู่แล้ว
- **ข้อสังเกตสำคัญสำหรับเฟสถัดไป:**
  1. ในหน้าทะเบียนที่มีคอลัมน์ "ตำแหน่ง" แยกอยู่แล้ว (`ViewStaffDirectory`, `ViewRegStanding`, `ViewOfficialReports`) ปัจจุบันเอา `employeeCode` (`EXE-001`/`TCH-xxx`) มาวางใต้ชื่อ ซึ่งเป็นรหัสล็อกอินภายใน ไม่ใช่ข้อมูลราชการ — หากเปลี่ยนไปแสดง **`เลขที่ตำแหน่ง {teacher.positionNo}`** (เมื่อมีค่า และซ่อนบรรทัดรองเมื่อว่าง เช่น ลูกจ้างชั่วคราว) จะดูเป็นราชการและสะอาดตากว่ามาก
  2. `UserProfileDropdown` บรรทัดรองแสดง `{displayPosition} • {displayCode}` — ควรพิจารณาตัด `displayCode` ออกในหน้าผู้ใช้ทั่วไป (หรือเก็บไว้เฉพาะในแท็บตั้งค่าบัญชี)
  3. หน้าหลังบ้านทั้ง 5 จุดในกลุ่ม B (`/admin`, `StaffEditModal`, `ResetPasswordModal`) **ควรคงการแสดง `employeeCode` ไว้** เพราะผู้ดูแลระบบต้องใช้ตรวจ Username สำหรับเข้าสู่ระบบและรีเซ็ตรหัสผ่าน
