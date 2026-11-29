-- ============================================================================
-- ManStat: Migration 024 - Phase 13.2 Atomic Timetable RPCs & Schema Drift Sync
-- ============================================================================
-- Idempotent migration addressing Full-System Audit findings:
--   - P1-07: Allow 'ประสบการณ์ปฐมวัย' in timetable_allocations & timetable_slots
--            subject_type CHECK constraints (matching Migration 020 school_subjects)
--   - P0-07 & P2-06: Atomic PostgreSQL RPC transactions for:
--            1) rpc_replace_timetable_slots_for_rooms
--            2) rpc_swap_timetable_slots
-- ============================================================================

-- 1. Schema Drift Fix (P1-07): Allow 'ประสบการณ์ปฐมวัย' in timetable_allocations & timetable_slots
DO $$
DECLARE
    v_con_name TEXT;
BEGIN
    -- 1.1 timetable_allocations.subject_type CHECK constraint
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'timetable_allocations') THEN
        FOR v_con_name IN
            SELECT con.conname
            FROM pg_constraint con
            JOIN pg_class rel ON rel.oid = con.conrelid
            JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
            WHERE nsp.nspname = 'public'
              AND rel.relname = 'timetable_allocations'
              AND con.contype = 'c'
              AND pg_get_constraintdef(con.oid) ILIKE '%subject_type%'
        LOOP
            EXECUTE format('ALTER TABLE public.timetable_allocations DROP CONSTRAINT IF EXISTS %I', v_con_name);
        END LOOP;

        ALTER TABLE public.timetable_allocations
            ADD CONSTRAINT chk_timetable_allocations_subject_type
            CHECK (subject_type IN ('พื้นฐาน', 'เพิ่มเติม', 'กิจกรรมพัฒนาผู้เรียน', 'ประจำชั้น', 'ประสบการณ์ปฐมวัย'));
    END IF;

    -- 1.2 timetable_slots.subject_type CHECK constraint
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'timetable_slots') THEN
        FOR v_con_name IN
            SELECT con.conname
            FROM pg_constraint con
            JOIN pg_class rel ON rel.oid = con.conrelid
            JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
            WHERE nsp.nspname = 'public'
              AND rel.relname = 'timetable_slots'
              AND con.contype = 'c'
              AND pg_get_constraintdef(con.oid) ILIKE '%subject_type%'
        LOOP
            EXECUTE format('ALTER TABLE public.timetable_slots DROP CONSTRAINT IF EXISTS %I', v_con_name);
        END LOOP;

        ALTER TABLE public.timetable_slots
            ADD CONSTRAINT chk_timetable_slots_subject_type
            CHECK (subject_type IN ('พื้นฐาน', 'เพิ่มเติม', 'กิจกรรมพัฒนาผู้เรียน', 'ประจำชั้น', 'ประสบการณ์ปฐมวัย'));
    END IF;
END $$;

-- 2. Atomic RPC: Replace Timetable Slots for Target Rooms (P0-07)
-- Executes DELETE + INSERT inside a single PostgreSQL transaction (automatic rollback on any failure).
CREATE OR REPLACE FUNCTION public.rpc_replace_timetable_slots_for_rooms(
    p_academic_year TEXT,
    p_semester TEXT,
    p_rooms TEXT[],
    p_slots JSONB
)
RETURNS SETOF public.timetable_slots
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    DELETE FROM public.timetable_slots
    WHERE academic_year = p_academic_year
      AND semester = p_semester
      AND room_name = ANY(p_rooms);

    IF p_slots IS NULL OR jsonb_typeof(p_slots) <> 'array' OR jsonb_array_length(p_slots) = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    INSERT INTO public.timetable_slots (
        id,
        academic_year,
        semester,
        room_name,
        day_of_week,
        period_no,
        allocation_id,
        subject_code,
        subject_name,
        subject_group,
        subject_type,
        teacher_id,
        co_teacher_id,
        is_locked,
        updated_at
    )
    SELECT
        s->>'id',
        p_academic_year,
        p_semester,
        s->>'room_name',
        (s->>'day_of_week')::INTEGER,
        (s->>'period_no')::INTEGER,
        COALESCE(s->>'allocation_id', ''),
        COALESCE(s->>'subject_code', ''),
        s->>'subject_name',
        COALESCE(s->>'subject_group', ''),
        COALESCE(s->>'subject_type', 'พื้นฐาน'),
        s->>'teacher_id',
        COALESCE(s->>'co_teacher_id', ''),
        COALESCE((s->>'is_locked')::BOOLEAN, FALSE),
        COALESCE((s->>'updated_at')::TIMESTAMPTZ, NOW())
    FROM jsonb_array_elements(p_slots) AS s
    ON CONFLICT (academic_year, semester, room_name, day_of_week, period_no)
    DO UPDATE SET
        id = EXCLUDED.id,
        allocation_id = EXCLUDED.allocation_id,
        subject_code = EXCLUDED.subject_code,
        subject_name = EXCLUDED.subject_name,
        subject_group = EXCLUDED.subject_group,
        subject_type = EXCLUDED.subject_type,
        teacher_id = EXCLUDED.teacher_id,
        co_teacher_id = EXCLUDED.co_teacher_id,
        is_locked = EXCLUDED.is_locked,
        updated_at = EXCLUDED.updated_at
    RETURNING *;
END;
$$;

-- 3. Atomic RPC: Swap Two Timetable Slots (P0-07)
-- Deletes old slot IDs and inserts swapped positions inside one transaction so no slot is ever lost.
CREATE OR REPLACE FUNCTION public.rpc_swap_timetable_slots(
    p_academic_year TEXT,
    p_semester TEXT,
    p_delete_ids TEXT[],
    p_slots JSONB
)
RETURNS SETOF public.timetable_slots
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF p_delete_ids IS NOT NULL AND array_length(p_delete_ids, 1) > 0 THEN
        DELETE FROM public.timetable_slots
        WHERE academic_year = p_academic_year
          AND semester = p_semester
          AND id = ANY(p_delete_ids);
    END IF;

    IF p_slots IS NULL OR jsonb_typeof(p_slots) <> 'array' OR jsonb_array_length(p_slots) = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    INSERT INTO public.timetable_slots (
        id,
        academic_year,
        semester,
        room_name,
        day_of_week,
        period_no,
        allocation_id,
        subject_code,
        subject_name,
        subject_group,
        subject_type,
        teacher_id,
        co_teacher_id,
        is_locked,
        updated_at
    )
    SELECT
        s->>'id',
        p_academic_year,
        p_semester,
        s->>'room_name',
        (s->>'day_of_week')::INTEGER,
        (s->>'period_no')::INTEGER,
        COALESCE(s->>'allocation_id', ''),
        COALESCE(s->>'subject_code', ''),
        s->>'subject_name',
        COALESCE(s->>'subject_group', ''),
        COALESCE(s->>'subject_type', 'พื้นฐาน'),
        s->>'teacher_id',
        COALESCE(s->>'co_teacher_id', ''),
        COALESCE((s->>'is_locked')::BOOLEAN, FALSE),
        COALESCE((s->>'updated_at')::TIMESTAMPTZ, NOW())
    FROM jsonb_array_elements(p_slots) AS s
    ON CONFLICT (academic_year, semester, room_name, day_of_week, period_no)
    DO UPDATE SET
        id = EXCLUDED.id,
        allocation_id = EXCLUDED.allocation_id,
        subject_code = EXCLUDED.subject_code,
        subject_name = EXCLUDED.subject_name,
        subject_group = EXCLUDED.subject_group,
        subject_type = EXCLUDED.subject_type,
        teacher_id = EXCLUDED.teacher_id,
        co_teacher_id = EXCLUDED.co_teacher_id,
        is_locked = EXCLUDED.is_locked,
        updated_at = EXCLUDED.updated_at
    RETURNING *;
END;
$$;

-- Restrict RPC execution strictly to backend service_role
REVOKE ALL ON FUNCTION public.rpc_replace_timetable_slots_for_rooms(TEXT, TEXT, TEXT[], JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_replace_timetable_slots_for_rooms(TEXT, TEXT, TEXT[], JSONB) TO service_role;

REVOKE ALL ON FUNCTION public.rpc_swap_timetable_slots(TEXT, TEXT, TEXT[], JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_swap_timetable_slots(TEXT, TEXT, TEXT[], JSONB) TO service_role;

NOTIFY pgrst, 'reload schema';
