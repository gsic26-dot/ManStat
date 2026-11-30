-- ============================================================================
-- Migration 026: System Settings Extensible JSONB Configuration (Phase 15.4)
-- ============================================================================
-- Preserves all 7 existing columns in public.system_settings
-- (theme_mode, preferred_view, compact_mode, mask_citizen_id, fiscal_year,
--  current_term, academic_year) 100% untouched for backward compatibility.
-- Adds a single future-proof `config_json` JSONB column for school-wide
-- operational policies and thresholds.
-- ============================================================================

ALTER TABLE public.system_settings
  ADD COLUMN IF NOT EXISTS config_json JSONB NOT NULL DEFAULT '{}'::jsonb;
