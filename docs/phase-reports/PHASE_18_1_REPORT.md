# รายงานผลการดำเนินงาน Phase 18.1: ฐานข้อมูล Migration 027, เครื่องยนต์คำนวณวิเคราะห์วิชาเอกและอัตรากำลัง (ว 23/2563 + 12 กลุ่มวิชาเอก สพฐ. + What-If เกษียณ), API Routes และ Unit Tests (ManStat-Modern)

- **วันที่ดำเนินการ:** 2026-12-02
- **อ้างอิงเอกสารตรวจสอบ:** `docs/audits/MAJOR_MANPOWER_AUDIT.md`
- **ขอบเขตงาน:** พัฒนาส่วน Backend, Database Migration `027`, Pure Calculation Engine, Server API และ Unit Tests ของระบบ **วิเคราะห์วิชาเอกและอัตรากำลัง** (ยังไม่แก้ไข UI / Sidebar / `*PrintView.tsx` ซึ่งจะดำเนินการใน Phase 18.2)

---

## 1. ไฟล์ที่สร้างและแก้ไข (Exact Files Created / Modified)

| ลำดับ | ไฟล์ | บทบาทและรายละเอียด |
| :---: | :--- | :--- |
| 1 | `supabase/migrations/027_major_manpower_quotas.sql` | เพิ่มคอลัมน์ `teachers.major_group TEXT NULL` (Manual Override), สร้างตาราง `public.school_major_quotas` (Unique `(school_id, academic_year_th, major_group_code)`, CHECK `0..50`, Index `(school_id, academic_year_th, priority_order)`), และเปิด RLS Hardening สอดคล้องกับ Migration `023` |
| 2 | `src/lib/data/schoolData.ts` | เพิ่ม `majorGroup?: string \| null` ใน `TeacherRecord` |
| 3 | `src/lib/db/serverDb.ts` | เพิ่มการแมป `major_group` ↔ `majorGroup` พร้อม Pre-Migration Graceful Fallback ใน `dbUpsertTeacher()` (กัน Error `42703`/`PGRST204` กรณียังไม่รัน Migration `027`) และเพิ่มฟังก์ชัน `dbGetSchoolMajorQuotas()`, `dbSaveSchoolMajorQuotas()`, `dbUpdateTeacherMajorGroup()` ที่คืน `migrationPending: true` อย่างปลอดภัยเมื่อตาราง/คอลัมน์ยังไม่ถูกสร้าง |
| 4 | `src/lib/regulations/major-manpower-analysis.ts` | เครื่องยนต์คำนวณ Pure TypeScript (ไม่มี React/DB import) ครอบคลุม 12 กลุ่มวิชาเอกมาตรฐาน สพฐ., `buildDefaultMajorQuotas()`, `normalizeTeacherMajorGroup()` (รองรับ 105+ วิชาเอกใน `majors.ts` + free-text), และ `analyzeMajorManpower()` ที่เรียก `calculateManpowerV23()` เป็น Single Source of Truth |
| 5 | `src/app/api/admin/manpower/route.ts` | API Endpoint `GET` และ `PUT` (`/api/admin/manpower`) พร้อม `Cache-Control: no-store`, ตรวจสิทธิ์ `getSessionUser()` + `isAdminRole()` / `canManageSalaryPromotions()`, Validate ข้อมูลเข้มงวด และบันทึก `recordAuditLog()` |
| 6 | `src/lib/regulations/major-manpower-analysis.test.ts` | ชุดทดสอบ Unit Tests 5 กลุ่มหลัก ครอบคลุมการจำแนก 12 กลุ่มวิชาเอก + 105+ วิชาเอกมาตรฐาน, การแยก จ.18 vs ผอ./อัตราจ้าง/สนับสนุน/เกษียณแล้ว, Eligibility Matrix ทั้ง 3 สถานะ (ทั้งสูตร `<=119` และ `>=120`), `quotaAlignmentWarning`, และ What-If Retirement Forecast (กฎเหล็ก 1 ตุลาคม) |

---

## 2. สรุปสถาปัตยกรรม Engine & API Contract

### 2.1 12 กลุ่มวิชาเอกมาตรฐาน สพฐ. (`OBEC_MAJOR_GROUPS`)
1. `early_childhood` (ปฐมวัย)
2. `primary_ed` (ประถมศึกษา)
3. `thai` (ภาษาไทย)
4. `math` (คณิตศาสตร์)
5. `science` (วิทยาศาสตร์)
6. `social` (สังคมศึกษา)
7. `english` (ภาษาอังกฤษ / ภาษาต่างประเทศ)
8. `pe_health` (สุขศึกษาและพลศึกษา)
9. `art_music` (ศิลปะ ดนตรี นาฏศิลป์)
10. `career` (การงานอาชีพ)
11. `computer` (คอมพิวเตอร์ / เทคโนโลยี)
12. `special_guidance` (การศึกษาพิเศษ / แนะแนว / อื่นๆ)

### 2.2 เมทริกซ์สิทธิ์การขออัตรากำลัง (`RequestEligibilityStatus`)
- **`eligible` (`ขอได้`):** วิชาเอกขาด (`actualCivil < targetCount`) **และ** ภาพรวมโรงเรียนยังขาดอัตรา (`actualCivilTeachers < schoolTeacherQuota`)
- **`conditional_vacancy` (`ขอได้เมื่อมีอัตราว่าง`):** วิชาเอกขาด (`actualCivil < targetCount`) **แต่** ภาพรวมโรงเรียนเต็มหรือเกินเกณฑ์ (`actualCivilTeachers >= schoolTeacherQuota`)
- **`ineligible` (`ขอไม่ได้`):** วิชาเอกครบหรือเกินเกณฑ์แล้ว (`actualCivil >= targetCount`)

### 2.3 API Contract (`/api/admin/manpower`)
- **`GET /api/admin/manpower?schoolId=30030099&academicYearTh=2569`** (Auth: ผู้ใช้ที่เข้าสู่ระบบทุกคน) → คืน `{ success: true, data: { quotas, academicYearTh, isDefault, migrationPending } }`
- **`PUT /api/admin/manpower`** (Auth: `isAdminRole` หรือ `canManageSalaryPromotions`, 403 หากไม่มีสิทธิ์):
  - `{ action: 'save_quotas', schoolId, academicYearTh, quotas }` → Upsert เกณฑ์ 12 กลุ่ม + `UPDATE_MAJOR_MANPOWER_QUOTAS` Audit Log
  - `{ action: 'update_teacher_major_group', teacherId, majorGroup }` → อัปเดตหรือล้าง `teachers.major_group` + `UPDATE_TEACHER_MAJOR_GROUP` Audit Log

---

## 3. ผลการตรวจสอบคุณภาพ (Verification Results)

- `npx tsc --noEmit`: ผ่าน (0 errors)
- `npm run lint`: ผ่าน (0 errors)
- `npm test`: ผ่านครบทุก Unit Test (รวม 5 ชุดทดสอบใหม่ของ Phase 18.1 — 352/352 tests, 0 failures)
- `npm run build`: ผ่าน (Next.js Production Build สมบูรณ์ รวมถึง route `/api/admin/manpower`)
