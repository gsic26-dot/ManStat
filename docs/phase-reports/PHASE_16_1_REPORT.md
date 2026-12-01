# รายงานผลการดำเนินงาน Phase 16.1: Mobile Foundation, Viewport/Safe-Area, System-Wide iOS Anti-Zoom, Navigation Shell & Core Shared Inputs

**วันที่ดำเนินการ:** 1 ธันวาคม 2569  
**ขอบเขตงาน:** ปรับโครงสร้างพื้นฐานสำหรับหน้าจอมือถือ (`360px–430px`) และแท็บเล็ต (`768px`) ตามรายงาน `docs/audits/MOBILE_UX_UI_AUDIT.md` — **ZERO Desktop (`>= 1024px`) UI Regression**, **ZERO SQL Migrations**, **ZERO API/Logic Changes**, **ZERO PrintView Changes**

---

## 1. สรุปการเปลี่ยนแปลงตามไฟล์เป้าหมาย (11 ไฟล์)

### 1.1 Global Viewport, Safe Areas & System-Wide iOS Anti-Zoom
- **`src/app/layout.tsx`**
  - Export `viewport: Viewport` (`width: 'device-width'`, `initialScale: 1`, `viewportFit: 'cover'`) เพื่อให้ `env(safe-area-inset-bottom)` ทำงานจริงบน iPhone รุ่นที่มี Home Indicator
  - เปลี่ยน `min-h-screen` บน `<body>` เป็น `min-h-dvh`
- **`src/app/globals.css`**
  - ปรับ `body` จาก `min-height: 100vh; overflow-x: hidden;` เป็น `min-height: 100dvh; overflow-x: clip;` เพื่อไม่ให้ `overflow-x: hidden` ทำลาย `position: sticky` บนเบราว์เซอร์มือถือ
  - เพิ่มกฎ `@media screen and (max-width: 639px)` บังคับ `font-size: 16px` ให้ `<input>` (ยกเว้น checkbox/radio/range), `<select>`, และ `<textarea>` ป้องกัน **iOS Safari Auto-Zoom** ครอบคลุมทั้งระบบโดยไม่กระทบหน้าจอ Desktop (`>= 640px`) หรือ `@media print`

### 1.2 App Shell, Top Navbar, Dashboard Header, Mobile Drawer, Bottom Nav & Toast
- **`src/app/page.tsx`**
  - **Top Navbar:** เพิ่ม `min-w-0 flex-1` ที่ wrapper ซ้าย, `max-w-full truncate` ที่ชื่อโรงเรียน และ `shrink-0` ที่กลุ่มปุ่มขวา ป้องกันชื่อโรงเรียนดันปุ่ม Admin/Profile ตกขอบบน `360px`
  - **Touch Targets:** ขยายปุ่ม Hamburger, ปุ่ม Admin Gear และปุ่มปิด Drawer เป็น `h-10 w-10 sm:h-9 sm:w-9` (`40px` บนมือถือ, คงขนาด `36px` เดิมบน Desktop)
  - **Dashboard Header:** เพิ่ม `flex-wrap gap-2` ให้แถบวันที่/ปีงบประมาณและปุ่ม `ระเบียบกฎหมาย` เพื่อไม่ให้ล้นขอบขวา
  - **Mobile Drawer:** เพิ่ม `useEffect` ล็อก `document.body.style.overflow = 'hidden'` ขณะเปิด Drawer พร้อมคืนค่าเมื่อปิด/unmount และเพิ่ม `pb-[calc(1.25rem+env(safe-area-inset-bottom))]`
  - **Bottom Nav & Main Padding:** เพิ่ม `pb-[max(0.375rem,env(safe-area-inset-bottom))]` บน Bottom Nav และเพิ่ม `pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:py-6` บน container หลักเพื่อไม่ให้เนื้อหาถูกบัง
  - **Realtime Toast:** เปลี่ยนจาก `w-full right-5` เป็น `inset-x-4 sm:inset-x-auto sm:right-5 sm:w-auto sm:max-w-md` พร้อมชดเชย `env(safe-area-inset-bottom)` แก้ปัญหาล้นขอบซ้ายบน `360px`

### 1.3 Core Shared Inputs (`SearchableCombobox`, `ExpandableSearch`, `FilterToggleButton`, `ThaiDatePicker`)
- **`src/components/ui/SearchableCombobox.tsx` (แก้ P0 Virtual-Keyboard Bug)**
  - เก็บ `window.innerWidth` ตอนเปิด Dropdown ไว้ใน `openWidthRef`: เมื่อเกิด `window.resize` หากความกว้างไม่เปลี่ยน (เกิดจากคีย์บอร์ดมือถือเด้งขึ้น) จะเรียก `updatePosition()` แทนการปิด Dropdown; ปิดเฉพาะเมื่อความกว้าง/แนวหน้าจอเปลี่ยนจริง และป้องกัน `handleScroll` ปิดขณะโฟกัสอยู่ภายใน popover
  - Clamp ค่า `top` ด้วย `Math.max(8, ...)` และปรับช่องค้นหาเป็น `h-9 sm:h-8 text-base sm:text-xs`
- **`src/components/ui/ExpandableSearch.tsx` & `src/components/ui/FilterToggleButton.tsx`**
  - เปลี่ยน default `expandedWidthClass` เป็น `w-full sm:w-64` และเปลี่ยน `shrink-0` เป็น `min-w-0 sm:shrink-0` เพื่อไม่ให้ชนหัวข้อหรือดันปุ่มข้างเคียงตกขอบบน `360px`
  - ปรับปุ่ม trigger ทั้งสองคอมโพเนนต์เป็น `h-10 w-10 sm:h-9 sm:w-9` (ขยายเป็น `h-10 sm:h-9`), ช่องค้นหาเป็น `text-base sm:text-xs` และปุ่มล้าง `X` เป็น `h-8 w-8 sm:h-6 sm:w-6`
- **`src/components/ui/ThaiDatePicker.tsx`**
  - Clamp ตำแหน่งแนวตั้ง `Math.max(8, Math.min(rect.bottom + 8, viewportH - 360))` พร้อมเพิ่ม `max-h-[calc(100dvh-16px)] overflow-y-auto max-w-[calc(100vw-16px)]`
  - ใช้ `openWidthRef` ป้องกันการปิดปฏิทินเมื่อเปิด `<select>` เดือน/ปี บนมือถือ
  - ปรับ `<select>` เดือน/ปี เป็น `h-9 sm:h-8 text-base sm:text-xs` และปุ่มวันเป็น `h-10 sm:h-8`

### 1.4 Viewport-Safe Popovers & Login / NotFound Polish
- **`src/components/theme/ThemeSwitcher.tsx`:** ขยาย trigger เป็น `h-10 w-10 sm:h-9 sm:w-9` และปรับ dropdown เป็น `right-[-3rem] sm:right-0 w-64 max-w-[calc(100vw-2rem)]` ป้องกันถูกตัดขอบซ้ายบน `360px`
- **`src/components/navigation/UserProfileDropdown.tsx`:** เพิ่ม `max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-5rem)] overflow-y-auto` ป้องกัน Avatar Picker ล้นจอเตี้ย
- **`src/app/login/page.tsx`:** เปลี่ยนช่อง username/password เป็น `text-base sm:text-sm` และเพิ่ม `py-2` ให้ label "จดจำการเข้าสู่ระบบ"
- **`src/app/not-found.tsx`:** เปลี่ยน `min-h-screen` เป็น `min-h-dvh`

---

## 2. ผลการตรวจสอบคุณภาพ (Verification)
- `npx tsc --noEmit`: 0 errors
- `npm run lint`: 0 errors
- `npm test`: 347/347 tests passing
- `npm run build`: Production build ผ่านสมบูรณ์
