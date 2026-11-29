-- ============================================================================
-- ManStat: Migration 023 - Phase 13.1 Critical Security & RLS Hardening
-- ============================================================================
-- Idempotent migration addressing Full-System Audit findings:
--   - P0-02: Add `password_hash` column to `public.teachers` for salted scrypt auth
--   - P0-04: Lock down Migration 004 RLS policies on salary_promotion_records,
--            academic_years, student_census_snapshots, fiscal_periods
--   - P1-03: Replace mutable `user_metadata` role check in `is_eval_admin()` and
--            `performance_evaluations` RLS with immutable `app_metadata` / fn_is_admin_or_director()
--   - P1-04: Restrict `storage.objects` policies for `leave-documents` and `signatures`
--            to file owner or admin/director only
-- ============================================================================

-- 1. Staff Password Hash Column (P0-02)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'teachers'
    ) THEN
        ALTER TABLE public.teachers ADD COLUMN IF NOT EXISTS password_hash TEXT;
    END IF;
END $$;

-- 2. Helper: Secure Admin/Director check using immutable app_metadata (fallback if fn_is_admin_or_director missing)
CREATE OR REPLACE FUNCTION public.fn_is_admin_or_director_strict()
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER STABLE AS $$
DECLARE
    v_app_role TEXT;
BEGIN
    v_app_role := LOWER(COALESCE(
        auth.jwt() -> 'app_metadata' ->> 'role',
        ''
    ));
    IF v_app_role IN ('director', 'hr_admin', 'superuser', 'admin') THEN
        RETURN TRUE;
    END IF;

    -- Also delegate to existing public.fn_is_admin_or_director() if present
    IF to_regprocedure('public.fn_is_admin_or_director()') IS NOT NULL THEN
        RETURN public.fn_is_admin_or_director();
    END IF;

    RETURN FALSE;
EXCEPTION
    WHEN OTHERS THEN
        RETURN FALSE;
END;
$$;

-- 3. Harden Migration 004 RLS Policies (P0-04)
-- 3.1 academic_years: SELECT for authenticated, WRITES strictly admin/director
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'academic_years') THEN
        DROP POLICY IF EXISTS "Public read academic_years" ON public.academic_years;
        DROP POLICY IF EXISTS "Authenticated modify academic_years" ON public.academic_years;
        DROP POLICY IF EXISTS "academic_years_select_auth" ON public.academic_years;
        DROP POLICY IF EXISTS "academic_years_write_admin" ON public.academic_years;

        CREATE POLICY "academic_years_select_auth"
            ON public.academic_years
            FOR SELECT TO authenticated
            USING (true);

        CREATE POLICY "academic_years_write_admin"
            ON public.academic_years
            FOR ALL TO authenticated
            USING (public.fn_is_admin_or_director_strict())
            WITH CHECK (public.fn_is_admin_or_director_strict());

        REVOKE INSERT, UPDATE, DELETE ON public.academic_years FROM anon;
    END IF;
END $$;

-- 3.2 student_census_snapshots: SELECT for authenticated, WRITES strictly admin/director
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'student_census_snapshots') THEN
        DROP POLICY IF EXISTS "Public read student_census_snapshots" ON public.student_census_snapshots;
        DROP POLICY IF EXISTS "Authenticated modify student_census_snapshots" ON public.student_census_snapshots;
        DROP POLICY IF EXISTS "census_select_auth" ON public.student_census_snapshots;
        DROP POLICY IF EXISTS "census_write_admin" ON public.student_census_snapshots;

        CREATE POLICY "census_select_auth"
            ON public.student_census_snapshots
            FOR SELECT TO authenticated
            USING (true);

        CREATE POLICY "census_write_admin"
            ON public.student_census_snapshots
            FOR ALL TO authenticated
            USING (public.fn_is_admin_or_director_strict())
            WITH CHECK (public.fn_is_admin_or_director_strict());

        REVOKE INSERT, UPDATE, DELETE ON public.student_census_snapshots FROM anon;
    END IF;
END $$;

-- 3.3 fiscal_periods: SELECT for authenticated, WRITES strictly admin/director
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'fiscal_periods') THEN
        DROP POLICY IF EXISTS "Public read fiscal_periods" ON public.fiscal_periods;
        DROP POLICY IF EXISTS "Authenticated modify fiscal_periods" ON public.fiscal_periods;
        DROP POLICY IF EXISTS "fiscal_periods_select_auth" ON public.fiscal_periods;
        DROP POLICY IF EXISTS "fiscal_periods_write_admin" ON public.fiscal_periods;

        CREATE POLICY "fiscal_periods_select_auth"
            ON public.fiscal_periods
            FOR SELECT TO authenticated
            USING (true);

        CREATE POLICY "fiscal_periods_write_admin"
            ON public.fiscal_periods
            FOR ALL TO authenticated
            USING (public.fn_is_admin_or_director_strict())
            WITH CHECK (public.fn_is_admin_or_director_strict());

        REVOKE INSERT, UPDATE, DELETE ON public.fiscal_periods FROM anon;
    END IF;
END $$;

-- 3.4 salary_promotion_records (CONFIDENTIAL): SELECT own or admin/director; WRITES strictly admin/director
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'salary_promotion_records') THEN
        DROP POLICY IF EXISTS "Authenticated read salary_promotion_records" ON public.salary_promotion_records;
        DROP POLICY IF EXISTS "Authenticated modify salary_promotion_records" ON public.salary_promotion_records;
        DROP POLICY IF EXISTS "salary_select_owner_or_admin" ON public.salary_promotion_records;
        DROP POLICY IF EXISTS "salary_write_admin" ON public.salary_promotion_records;

        CREATE POLICY "salary_select_owner_or_admin"
            ON public.salary_promotion_records
            FOR SELECT TO authenticated
            USING (
                public.fn_is_admin_or_director_strict()
                OR staff_id::text = auth.uid()::text
                OR staff_id::text = COALESCE(auth.jwt() -> 'app_metadata' ->> 'employee_code', '')
            );

        CREATE POLICY "salary_write_admin"
            ON public.salary_promotion_records
            FOR ALL TO authenticated
            USING (public.fn_is_admin_or_director_strict())
            WITH CHECK (public.fn_is_admin_or_director_strict());

        REVOKE ALL ON public.salary_promotion_records FROM anon;
    END IF;
END $$;

-- 4. Harden performance_evaluations RLS (P1-03): Never trust mutable `user_metadata`
CREATE OR REPLACE FUNCTION public.is_eval_admin()
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER STABLE AS $$
BEGIN
    RETURN public.fn_is_admin_or_director_strict();
END;
$$;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'performance_evaluations') THEN
        DROP POLICY IF EXISTS "perf_eval_select_policy" ON public.performance_evaluations;
        CREATE POLICY "perf_eval_select_policy"
            ON public.performance_evaluations
            FOR SELECT TO authenticated
            USING (
                public.is_eval_admin()
                OR staff_id = auth.uid()::text
                OR staff_id = COALESCE(auth.jwt() -> 'app_metadata' ->> 'employee_code', '')
            );

        DROP POLICY IF EXISTS "perf_eval_insert_policy" ON public.performance_evaluations;
        CREATE POLICY "perf_eval_insert_policy"
            ON public.performance_evaluations
            FOR INSERT TO authenticated
            WITH CHECK (
                public.is_eval_admin()
                OR staff_id = auth.uid()::text
                OR staff_id = COALESCE(auth.jwt() -> 'app_metadata' ->> 'employee_code', '')
            );

        DROP POLICY IF EXISTS "perf_eval_update_policy" ON public.performance_evaluations;
        CREATE POLICY "perf_eval_update_policy"
            ON public.performance_evaluations
            FOR UPDATE TO authenticated
            USING (
                public.is_eval_admin()
                OR (
                    (staff_id = auth.uid()::text OR staff_id = COALESCE(auth.jwt() -> 'app_metadata' ->> 'employee_code', ''))
                    AND status IN ('draft', 'self_submitted')
                )
            )
            WITH CHECK (
                public.is_eval_admin()
                OR (
                    (staff_id = auth.uid()::text OR staff_id = COALESCE(auth.jwt() -> 'app_metadata' ->> 'employee_code', ''))
                    AND status IN ('draft', 'self_submitted')
                )
            );
    END IF;
END $$;

-- 5. Harden Supabase Storage Bucket Policies (`leave-documents` & `signatures`) (P1-04)
DROP POLICY IF EXISTS "allow_auth_read_leave_docs" ON storage.objects;
DROP POLICY IF EXISTS "allow_auth_upload_leave_docs" ON storage.objects;
DROP POLICY IF EXISTS "allow_auth_update_leave_docs" ON storage.objects;
DROP POLICY IF EXISTS "allow_auth_delete_leave_docs" ON storage.objects;

CREATE POLICY "allow_auth_read_leave_docs" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id IN ('leave-documents', 'signatures')
        AND (
            public.fn_is_admin_or_director_strict()
            OR auth.uid() = owner
            OR (storage.foldername(name))[1] = auth.uid()::text
        )
    );

CREATE POLICY "allow_auth_upload_leave_docs" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id IN ('leave-documents', 'signatures')
        AND (
            public.fn_is_admin_or_director_strict()
            OR (storage.foldername(name))[1] = auth.uid()::text
        )
    );

CREATE POLICY "allow_auth_update_leave_docs" ON storage.objects
    FOR UPDATE TO authenticated
    USING (
        bucket_id IN ('leave-documents', 'signatures')
        AND (
            public.fn_is_admin_or_director_strict()
            OR auth.uid() = owner
            OR (storage.foldername(name))[1] = auth.uid()::text
        )
    );

CREATE POLICY "allow_auth_delete_leave_docs" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id IN ('leave-documents', 'signatures')
        AND (
            public.fn_is_admin_or_director_strict()
            OR auth.uid() = owner
            OR (storage.foldername(name))[1] = auth.uid()::text
        )
    );

NOTIFY pgrst, 'reload schema';
