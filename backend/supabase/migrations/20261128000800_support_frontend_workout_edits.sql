-- Applied to the hosted project before it was committed; recovered from supabase_migrations.schema_migrations.
alter table public.routines add column auto_rest boolean not null default false;

alter table public.routine_sets add column set_type text not null default 'normal'
    check (set_type in ('normal', 'warmup', 'drop'));

alter table public.workout_sets add column set_type text not null default 'normal'
    check (set_type in ('normal', 'warmup', 'drop'));

-- Save an ordered plan as one transaction. Routine IDs stay stable when a plan is edited.
create function public.save_routine_plan(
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
        insert into public.routine_exercises (routine_id, exercise_id, position)
        values (saved_id, exercise_record.value->>'exercise_id', exercise_record.ordinality)
        returning id into exercise_row_id;

        insert into public.routine_sets (routine_exercise_id, position, target_reps, target_weight_kg, set_type)
        select exercise_row_id, ordinality, (value->>'reps')::smallint, (value->>'weight_kg')::numeric, value->>'type'
        from jsonb_array_elements(exercise_record.value->'sets') with ordinality;
    end loop;
    return saved_id;
end;
$$;

-- Snapshot the saved plan, including set types. The client supplies an ID for safe retries.
create function public.start_workout_plan(target_routine_id uuid, workout_local_date date, target_session_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    owner_id uuid := auth.uid();
    plan_name text;
begin
    if owner_id is null then
        raise exception 'sign-in is required';
    end if;

    select name into plan_name
    from public.routines where id = target_routine_id and user_id = owner_id
    for share;
    if not found then
        raise exception 'routine not found';
    end if;

    insert into public.workout_sessions (id, user_id, routine_id, workout_name, started_at, local_date)
    values (target_session_id, owner_id, target_routine_id, plan_name, now(), workout_local_date)
    on conflict (id) do nothing;
    if not found then
        if exists (
            select 1 from public.workout_sessions
            where id = target_session_id and user_id = owner_id and routine_id = target_routine_id
        ) then
            return target_session_id;
        end if;
        raise exception 'workout identifier is already in use';
    end if;

    with copied as (
        insert into public.workout_session_exercises (session_id, exercise_id, position)
        select target_session_id, exercise_id, position from public.routine_exercises where routine_id = target_routine_id
        returning id, position
    )
    insert into public.workout_sets (session_exercise_id, position, reps, weight_kg, set_type)
    select copied.id, planned.position, planned.target_reps, planned.target_weight_kg, planned.set_type
    from copied
    join public.routine_exercises as exercise
      on exercise.routine_id = target_routine_id and exercise.position = copied.position
    join public.routine_sets as planned on planned.routine_exercise_id = exercise.id;

    return target_session_id;
end;
$$;

-- A draft snapshot is all-or-nothing. Completion belongs in the same transaction as the final edit.
create function public.save_workout_draft(target_session_id uuid, draft jsonb, complete boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    finished timestamptz;
    exercise_record record;
    exercise_row_id uuid;
begin
    select finished_at into finished from public.workout_sessions
    where id = target_session_id and user_id = auth.uid()
    for update;
    if not found then
        raise exception 'workout draft not found';
    end if;
    if finished is not null then
        if complete then return; end if;
        raise exception 'this workout is already finished';
    end if;

    delete from public.workout_session_exercises where session_id = target_session_id;
    for exercise_record in
        select value, ordinality from jsonb_array_elements(draft) with ordinality
    loop
        insert into public.workout_session_exercises (session_id, exercise_id, position)
        values (target_session_id, exercise_record.value->>'exercise_id', exercise_record.ordinality)
        returning id into exercise_row_id;

        insert into public.workout_sets (session_exercise_id, position, reps, weight_kg, set_type, is_completed)
        select exercise_row_id, ordinality, (value->>'reps')::smallint, (value->>'weight_kg')::numeric,
               value->>'type', (value->>'done')::boolean
        from jsonb_array_elements(exercise_record.value->'sets') with ordinality;
    end loop;
    if complete then
        perform public.finish_workout(target_session_id);
    end if;
end;
$$;

revoke execute on function public.save_routine_plan(uuid, text, boolean, jsonb) from public, anon;

revoke execute on function public.start_workout_plan(uuid, date, uuid) from public, anon;

revoke execute on function public.save_workout_draft(uuid, jsonb, boolean) from public, anon;

grant execute on function public.save_routine_plan(uuid, text, boolean, jsonb) to authenticated;

grant execute on function public.start_workout_plan(uuid, date, uuid) to authenticated;

grant execute on function public.save_workout_draft(uuid, jsonb, boolean) to authenticated;
