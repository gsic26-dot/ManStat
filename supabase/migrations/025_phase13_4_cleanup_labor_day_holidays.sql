-- ============================================================================
-- Migration 025: Phase 13.4 Final Audit Closure — Cleanup Labor Day Holidays
-- ============================================================================
-- Per Thai civil service regulations (ระเบียบสำนักนายกรัฐมนตรีว่าด้วยการลา พ.ศ. 2555),
-- May 1 (วันแรงงานแห่งชาติ) and its substitute holidays are NOT official government
-- holidays for civil servant teachers and educational personnel.
--
-- This migration is 100% IDEMPOTENT (safe to re-run multiple times).
-- ============================================================================

DELETE FROM public.holidays
WHERE name ILIKE '%แรงงาน%'
   OR TO_CHAR(holiday_date, 'MM-DD') = '05-01';

-- Reload PostgREST schema cache cleanly
NOTIFY pgrst, 'reload schema';
