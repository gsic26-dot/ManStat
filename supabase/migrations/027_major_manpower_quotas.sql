-- ============================================================================
-- Migration 027: Subject Major & Manpower Quotas (Phase 18.1)
-- ManStat Modernization Standard (PostgreSQL / Supabase)
-- ============================================================================
-- 1. Extend public.teachers with optional `major_group` override column
-- 2. Create public.school_major_quotas for per-year 12-group OBEC major targets
-- 3. Enable Row Level Security (RLS) consistent with Migration 023 conventions
-- Idempotent and safe to re-run.
-- ============================================================================

-- 1. Optional per-teacher normalized major group override on public.teachers
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'teachers'
  ) THEN
    ALTER TABLE public.teachers
      ADD COLUMN IF NOT EXISTS major_group TEXT NULL;

    COMMENT ON COLUMN public.teachers.major_group
      IS 'กลุ่มวิชาเอกมาตรฐาน สพฐ. 12 กลุ่ม (Manual Override สำหรับวิเคราะห์อัตรากำลัง; หากเป็น NULL จะอนุมานอัตโนมัติจาก major/department)';
  END IF;
END $$;

-- 2. School-wide configurable subject major quotas per academic year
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

CREATE INDEX IF NOT EXISTS idx_school_major_quotas_school_year_priority
  ON public.school_major_quotas (school_id, academic_year_th, priority_order);

COMMENT ON TABLE public.school_major_quotas
  IS 'เกณฑ์จำนวนครูที่พึงมีรายกลุ่มวิชาเอกมาตรฐาน สพฐ. 12 กลุ่ม แยกตามโรงเรียนและปีการศึกษา';

-- 3. Row Level Security (RLS) Hardening (Consistent with Migration 023)
ALTER TABLE public.school_major_quotas ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS "school_major_quotas_service_role_all" ON public.school_major_quotas;
  DROP POLICY IF EXISTS "school_major_quotas_select_auth" ON public.school_major_quotas;

  CREATE POLICY "school_major_quotas_service_role_all"
    ON public.school_major_quotas
    FOR ALL TO service_role
    USING (true)
    WITH CHECK (true);

  CREATE POLICY "school_major_quotas_select_auth"
    ON public.school_major_quotas
    FOR SELECT TO authenticated
    USING (true);

  REVOKE INSERT, UPDATE, DELETE ON public.school_major_quotas FROM anon;
END $$;
