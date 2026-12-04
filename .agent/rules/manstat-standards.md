# ManStat-Modern: Permanent Project Standards & Multi-Agent Rules

> **Core Foundation:** This ruleset complements and inherits all **5 Iron Laws** in `AGENTS.md` (Zero GAS, Strict TypeScript, Thai OBEC / ก.ค.ศ. Regulatory Compliance, PDPA/RLS Security Shield, and Verification Gate). Never contradict `AGENTS.md`.

---

## 1. UI/UX & Mobile Standards (Phase 14–18)
- **Zero-Emoji Policy (100%):** Never use emojis anywhere in UI or code. Use pure Lucide SVG icons (`w-4 h-4 shrink-0`) with `8px` (`gap-2`) spacing before text.
- **Arabic Numerals & Dual Theme:** Use Arabic numerals (`0-9`) everywhere. Every new or edited UI must maintain full visual parity and readable contrast in both **Light Mode** and **Dark Mode**.
- **Canonical Navigation & 1:1 Headers:** Manage all main menu items exclusively through `SIDEBAR_NAV_GROUPS` in `src/app/page.tsx` (shared by Desktop Sidebar and Mobile Drawer). Every view's primary `<h1>` must match its sidebar label **1:1**, and sidebar items must enforce single-line ellipsis truncation (`min-w-0 flex-1 truncate`) with a `title` tooltip.
- **Google Material 3 Pill Controls & Uniform Toolbars:**
  - Use `SegmentedTabs` (`rounded-full`, Light `#d3e3fd`/`#041e49`, Dark `#004a77`/`#c2e7ff`) or matching M3 Pill Bars for all horizontal tab bars and filter strips.
  - Use uniform `h-9 w-9` icon-only secondary/primary toolbar buttons with both `title` and `aria-label`.
- **Mobile-First (`360px–430px`) & Close-Locked Modals:**
  - All modals must use `max-h-[90dvh] flex flex-col overflow-hidden` with a scrollable body (`flex-1 min-h-0 overflow-y-auto`) and **Close-Lock** (no accidental backdrop-click dismissal — close via `X` or explicit footer button only).
  - Prevent iOS Safari auto-zoom on form controls using `text-base sm:text-xs` or `text-base sm:text-sm`.
  - Maintain mobile touch targets `>= 38px–40px` (`min-h-[38px]` / `h-10 sm:h-9`).
- **A4 Print Isolation:** Dedicated `*PrintView.tsx` components must use `@page` + `#<name>-print-root` visibility isolation (crisp black-on-white, zero dark backgrounds/shadows). Never modify existing `*PrintView.tsx` files unless explicitly requested.

---

## 2. Architecture, Security & Data Hygiene
- **Server-Side RBAC & Audit Logging:** Every mutating API route must authenticate via `getSessionUser()`, authorize via `isAdminRole()` or `canManageSalaryPromotions()` (return `401`/`403`), validate inputs strictly, return `Cache-Control: no-store`, and log changes via `recordAuditLog()`.
- **Formula-Safe CSV Exports & PDPA Hygiene:** Always build CSV exports with `buildCsvContent()` (`src/lib/exports/hrExports.ts`) for UTF-8 BOM + CWE-1236 Formula Injection protection. Never expose raw Citizen ID, phone, or full birth date in public views, summaries, or unauthorized exports.
- **Modular Database Rule (Phase 19+):** Do **NOT** append new domain query modules into `src/lib/db/serverDb.ts` (4,952 lines). Place new domain data-access layers in `src/lib/db/<domain>Db.ts` and keep `serverDb.ts` untouched unless maintaining legacy functions.
- **Graceful Pre-Migration Fallback:** Any code reading/writing new SQL columns or tables must gracefully handle missing-migration errors (`42P01`, `42703`, `PGRST204`, `PGRST205`) without crashing existing screens (return safe defaults + `migrationPending: true` where applicable).

---

## 3. God-File Single-Writer Lock (Multi-Agent Safety)
Never allow 2 or more parallel agents to edit any of the following high-contention files simultaneously — assign exactly **one** owner per task:
- `src/components/views/ViewTimetable.tsx`
- `src/lib/db/serverDb.ts`
- `src/app/admin/page.tsx`
- `src/components/views/ViewWorkload.tsx`
- `src/components/admin/StaffEditModal.tsx`
- `src/components/evaluation/EvaluationWorkspace.tsx`
- `src/components/views/ViewSalaryHistory.tsx`
- `src/components/views/ViewMajorManpower.tsx`
- `src/app/page.tsx`
- `docs/phase-reports/README.md`

---

## 4. Mandatory Verification Gate & Phase Reporting
- **Zero-Error Gate:** Every code change must pass all 4 commands with exit code `0` before completion:
  1. `npx tsc --noEmit`
  2. `npm run lint`
  3. `npm test`
  4. `npm run build`
- **Phase Reports:** Major phases must create `docs/phase-reports/PHASE_<N>_REPORT.md` in Thai and append 1 summary row to `docs/phase-reports/README.md`. Never modify or overwrite earlier phase reports.
