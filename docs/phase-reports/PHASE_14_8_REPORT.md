# รายงานผลการดำเนินงาน Phase 14.8 — License Registry UI Parity (`ViewRegLicense.tsx`: Icon-Only `KSP e-Service` & Table/Card View Mode)

- **โครงการ:** ManStat-Modern (ระบบสารสนเทศบริหารงานบุคคล โรงเรียนชุมชนบ้านตะขบ)
- **วันที่ดำเนินการ:** 2026-11-29
- **ขอบเขต:** Frontend UI/UX เฉพาะไฟล์ `src/components/views/ViewRegLicense.tsx` — **ZERO new SQL migrations**, **ZERO API/DB/business-logic changes**
- **สกิลที่ค้นพบและนำมาใช้งาน (Skills Discovered & Applied):**
  - `no-emoji-ui-standard` — บังคับใช้มาตรฐาน Zero-Emoji 100% ด้วยไอคอน Lucide SVG (`ExternalLink`, `LayoutList`, `LayoutGrid`, `Calendar`, `ChevronDown`, `PlusCircle`, `Pencil`, `Trash2`)
  - `ponytail` — อ้างอิงรูปแบบจาก `ViewRegStanding.tsx` และ `useUserSettings()` โดยตรง แก้ไขเฉพาะ `ViewRegLicense.tsx` ไม่มี Abstraction หรือโค้ดเกินความจำเป็น
  - `modern-web-guidance` — ตรวจสอบเงื่อนไขแล้ว ไม่ต้องเรียก search/retrieve เพิ่มเติมเนื่องจากใช้มาตรฐาน CSS Grid/Flexbox และ Accessibility attributes ที่กำหนดชัดเจนแล้ว

---

## 1. สรุปการปรับปรุง `src/components/views/ViewRegLicense.tsx`

### 1.1 ปุ่ม `KSP e-Service` แบบ Icon-Only มาตรฐาน (`h-9 w-9`)
- เปลี่ยนปุ่มข้อความ `KSP e-Service` เป็นลิงก์ไอคอนสี่เหลี่ยมจัตุรัส `h-9 w-9` (`inline-flex items-center justify-center`) ใช้ไอคอน Lucide `ExternalLink` (`w-4 h-4`)
- คง `target="_blank" rel="noopener noreferrer"` และเพิ่ม `title="เปิดระบบ KSP e-Service (คุรุสภา)"` และ `aria-label="เปิดระบบ KSP e-Service (คุรุสภา)"`
- ปรับลำดับแถบเครื่องมือด้านขวาให้สอดคล้องกับอีก 3 ทะเบียน HR ครบ 100%: `[Search] [+] [CSV] [KSP] [Table/Card]` (ทุกปุ่มสูง `h-9` เสมอกัน)

### 1.2 ตัวสลับมุมมองตาราง / การ์ด (`LayoutList` / `LayoutGrid`) ซิงก์กับ `UserSettingsContext`
- เชื่อมต่อ `useUserSettings()` (`preferences.preferred_view` และ `updatePreferences({ preferred_view: mode })`) แบบเดียวกับ `ViewStaffDirectory.tsx` และ `ViewRegStanding.tsx`
- ใช้ Segmented Control ขนาด `h-9` พร้อมปุ่ม `h-7 w-7` (`title="มุมมองตาราง"` / `title="มุมมองการ์ด"`)

### 1.3 มุมมองการ์ด (Card / Grid View) ที่ครบฟังก์ชันและรองรับ CRUD เต็มรูปแบบ
- คงการจัดกลุ่มตามสายงาน (`สายบริหาร`, `สายการสอน`, `สายสนับสนุน` พร้อมจำนวนบุคลากรในแต่ละกลุ่ม), การ์ด KPI กรองสถานะทั้ง 5 ใบ และการค้นหาให้ทำงานสอดคล้องกันทั้งโหมดตารางและการ์ด
- จัดเลย์เอาต์การ์ดแบบ Responsive `grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4` รองรับ Light Mode และ Dark Mode:
  - **Header:** ป้ายอักษรย่อชื่อ (Initials Avatar), ชื่อ-สกุลเต็ม, ตำแหน่ง และ Status Pill (`ปกติ` / `ใกล้หมดอายุ` / `หมดอายุแล้ว` / `ยังไม่บันทึกข้อมูล`)
  - **Body:** สรุปรายการใบอนุญาตที่ถือครองพร้อมจำนวนฉบับ, วันหมดอายุใกล้สุด (วันที่ไทยตัวเลขอารบิก) และจำนวนวันคงเหลือแบ่งสีตามความเร่งด่วน
  - **Inline Expandable Details & Footer CRUD:** คลิกที่การ์ดหรือปุ่ม `ดูรายละเอียด` เพื่อกางดูใบอนุญาตทุกฉบับของบุคลากรนั้นพร้อมปุ่มแก้ไข (`Pencil`) / ลบ (`Trash2`) สำหรับผู้ดูแลระบบ และปุ่ม `+ เพิ่มใบอนุญาต` ที่ส่วนท้ายการ์ด (เปิด Close-Locked Modal เดิมโดยไม่ใช้ native dialog)

---

## 2. ผลการตรวจสอบคุณภาพ (Verification Gates)

| การตรวจสอบ | คำสั่ง | ผลลัพธ์ |
| :--- | :--- | :--- |
| TypeScript Strict Check | `npx tsc --noEmit` | ผ่าน (0 errors) |
| ESLint Check | `npm run lint` | ผ่าน (0 errors) |
| Unit & Regression Tests | `npm test` | ผ่านครบ **334 / 334 tests** (100 suites, 0 failed) |
| Production Build | `npm run build` | ผ่าน (Next.js 16.4.6 Turbopack compiled cleanly) |
