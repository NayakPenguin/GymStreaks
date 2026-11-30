-- Free-text notes (and pasted links) on each exercise in a workout plan. Change request 30 Nov 2026, #9.
alter table public.routine_exercises
    add column notes text check (notes is null or char_length(notes) <= 2000);

-- Same as before, plus each exercise's optional "notes" from the plan JSON:
-- [{ exercise_id, notes?, sets: [{ reps, weight_kg, type }] }]
create or replace function public.save_routine_plan(
    target_routine_id uuid, routine_name text, routine_auto_rest boolean, plan jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
    owner_id uuid := auth.uid();
    saved_id uuid;
    exercise_record record;
    exercise_row_id uuid;
begin
    if owner_id is null then
        raise exception 'sign-in is required';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 0));
    select id into saved_id
    from public.routines where id = target_routine_id
    for update;

    if saved_id is null then
        insert into public.routines (id, name, position, auto_rest)
        select target_routine_id, btrim(routine_name), coalesce(max(position), 0) + 1, routine_auto_rest
        from public.routines
        where user_id = owner_id
        returning id into saved_id;
    else
        update public.routines
        set name = btrim(routine_name), auto_rest = routine_auto_rest
        where id = saved_id;
    end if;

    delete from public.routine_exercises where routine_id = saved_id;
    for exercise_record in
        select value, ordinality from jsonb_array_elements(plan) with ordinality
    loop
        insert into public.routine_exercises (routine_id, exercise_id, position, notes)
        values (
            saved_id,
            exercise_record.value->>'exercise_id',
            exercise_record.ordinality,
            nullif(btrim(coalesce(exercise_record.value->>'notes', '')), '')
        )
        returning id into exercise_row_id;

        insert into public.routine_sets (routine_exercise_id, position, target_reps, target_weight_kg, set_type)
        select exercise_row_id, ordinality, (value->>'reps')::smallint, (value->>'weight_kg')::numeric, value->>'type'
        from jsonb_array_elements(exercise_record.value->'sets') with ordinality;
    end loop;
    return saved_id;
end;
$$;
