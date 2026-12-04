---
description: เรียกทีม ManStat Squad 4 บทบาททำงานคู่ขนานแบบล็อกขอบเขตไฟล์ ไม่ชนกัน
---

# ManStat Squad Workflow (`/manstat-team`)

ใช้เวิร์กโฟลว์นี้เมื่อดำเนินงานขนาดกลางถึงใหญ่ใน **ManStat-Modern** (รองรับทั้งการทำงานแบบ Subagents และการเรียกคู่กับ `/swarm`) โดยยึดกฎใน `AGENTS.md` และ `.agent/rules/manstat-standards.md` อย่างเคร่งครัด

---

## 1. โครงสร้างทีมและขอบเขตความเป็นเจ้าของไฟล์ (Strict File Ownership)

| บทบาท | โซนไฟล์ที่ถือสิทธิ์ (Exclusive Ownership) | หน้าที่หลัก |
| :--- | :--- | :--- |
| **Role 1: Tech Lead** *(Orchestrator / Single Integrator)* | `src/lib/data/schoolData.ts`, `src/app/page.tsx`, `docs/phase-reports/**` | อ่านโค้ดจริงก่อนวางแผน (Zero Guessing), ล็อก TypeScript Interfaces & API Contracts, แจกขอบเขตไฟล์ที่ไม่ทับซ้อน, เชื่อมหน้าจอ/เมนู และรัน Verification Gate ขั้นสุดท้าย |
| **Role 2: Zone A — Data & API Owner** *(Single Writer)* | `supabase/migrations/**`, `src/lib/db/**`, `src/types/**`, `src/app/api/**` | ออกแบบ Migration (Idempotent + RLS), สร้างโมดูล DB ใหม่ใน `src/lib/db/<domain>Db.ts` (ไม่พอก `serverDb.ts`), และสร้าง API Routes พร้อม RBAC + `recordAuditLog()` + Pre-Migration Fallback |
| **Role 3: Zone B — Domain & QA Owner** | `src/lib/regulations/**`, `**/*.test.ts` | พัฒนา Pure TypeScript Calculation Engine (ไม่มี React/DB import), เขียน Unit Tests ครอบคลุมขอบเขตและกฎ ก.ค.ศ./สพฐ., ตรวจสอบความสะอาดด้าน PDPA/Security |
| **Role 4: Zone C — Frontend & Print Owner** | `src/components/**` *(แตกย่อยตามโดเมนที่ไม่ซ้ำไฟล์ได้: Leave / HR / Academic / Admin / Shared UI)* | พัฒนา UI แบบ Dual Theme, Zero-Emoji Lucide SVG, Google M3 Pill Bar, Mobile-First (`360px–430px`, `90dvh` Close-Locked Modal) และ `*PrintView.tsx` โดยปฏิบัติตาม God-File Single-Writer Lock อย่างเคร่งครัด |

---

## 2. ขั้นตอนการทำงาน 3 ระยะ (Mandatory 3-Stage Flow)

### Stage 1: Discovery & Contract Lock (Sequential — Tech Lead Only)
1. ตรวจสอบไฟล์จริงที่เกี่ยวข้องใน codebase (ห้ามเดาชื่อฟิลด์/ตาราง/route)
2. ประกาศ **TypeScript Interfaces & API Contract** กลางให้ทุกโซนใช้ตรงกัน
3. กำหนดรายการ **File Ownership** แบบไม่ทับซ้อนให้แต่ละบทบาท (และยืนยันว่าไม่มี 2 Agent แก้ God File เดียวกัน)

### Stage 2: Parallel Implementation (Parallel — Zones A, B, C)
1. รันงานของ **Zone A**, **Zone B**, และ **Zone C** พร้อมกันภายในขอบเขตไฟล์ที่ได้รับมอบหมายเท่านั้น
2. ห้าม Agent ใดแก้ไฟล์ข้ามโซน หรือแก้ `src/app/page.tsx`, `serverDb.ts`, `docs/phase-reports/README.md` นอกสิทธิ์ที่ได้รับ
3. หากพบจุดที่ต้องเปลี่ยน Contract ให้รายงานกลับมาที่ Tech Lead เพื่อปรับกลาง

### Stage 3: Integration, Verification & Reporting (Sequential — Tech Lead Only)
1. เชื่อมต่อเมนู (`SIDEBAR_NAV_GROUPS` ใน `src/app/page.tsx`) และตรวจสอบการเชื่อมต่อครบทุกจุด
2. รัน **Mandatory Verification Gate** ให้ผ่านครบทั้ง 4 คำสั่งด้วย 0 errors:
   - `npx tsc --noEmit`
   - `npm run lint`
   - `npm test`
   - `npm run build`
3. สร้างรายงานเฟส `docs/phase-reports/PHASE_<N>_REPORT.md` และเพิ่ม 1 แถวใน `docs/phase-reports/README.md` (ห้ามแก้รายงานเฟสก่อนหน้า)
4. สรุปผลเป็นภาษาไทยพร้อมรายชื่อไฟล์ที่เปลี่ยนแปลง ผล Verification Gate และขั้นตอนที่ผู้ใช้ต้องทำเอง (เช่น การรัน SQL Migration หรือ `git push`)
