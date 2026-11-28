alter table public.workout_sessions
    alter column finished_at drop not null;

alter table public.workout_sets
    add column is_completed boolean not null default false;

-- Before drafts existed, every stored set belonged to a completed session.
update public.workout_sets set is_completed = true;

create index workout_sessions_drafts_idx
    on public.workout_sessions (user_id, started_at desc)
    where finished_at is null;

create index workout_sessions_completed_user_date_idx
    on public.workout_sessions (user_id, local_date desc, finished_at desc)
    where finished_at is not null;

-- Drafts are changed through their child rows. Only finish_workout may mark a session complete.
revoke insert, update on table public.workout_sessions from authenticated;

create policy read_own_session_exercises
    on public.workout_session_exercises for select to authenticated
    using (exists (
        select 1 from public.workout_sessions as session
        where session.id = workout_session_exercises.session_id
    ));

drop policy manage_own_workout_session_exercises on public.workout_session_exercises;
create policy manage_own_draft_session_exercises
    on public.workout_session_exercises for all to authenticated
    using (exists (
        select 1 from public.workout_sessions as session
        where session.id = workout_session_exercises.session_id
          and session.finished_at is null
    ))
    with check (exists (
        select 1 from public.workout_sessions as session
        where session.id = workout_session_exercises.session_id
          and session.finished_at is null
    ));

drop policy manage_own_workout_sets on public.workout_sets;
create policy read_own_workout_sets
    on public.workout_sets for select to authenticated
    using (exists (
        select 1
        from public.workout_session_exercises as session_exercise
        join public.workout_sessions as session on session.id = session_exercise.session_id
        where session_exercise.id = workout_sets.session_exercise_id
    ));

create policy manage_own_draft_workout_sets
    on public.workout_sets for all to authenticated
    using (exists (
        select 1
        from public.workout_session_exercises as session_exercise
        join public.workout_sessions as session on session.id = session_exercise.session_id
        where session_exercise.id = workout_sets.session_exercise_id
          and session.finished_at is null
    ))
    with check (exists (
        select 1
        from public.workout_session_exercises as session_exercise
        join public.workout_sessions as session on session.id = session_exercise.session_id
        where session_exercise.id = workout_sets.session_exercise_id
          and session.finished_at is null
    ));

-- Serialize draft edits with completion, including requests from another device.
create function public.lock_workout_draft_for_edit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    parent_session_id uuid;
    parent_finished_at timestamptz;
begin
    if current_setting('role', true) <> 'authenticated' then
        return null;
    end if;

    if tg_table_name = 'workout_session_exercises' then
        parent_session_id := case when tg_op = 'DELETE' then old.session_id else new.session_id end;
        if tg_op = 'UPDATE' and old.session_id <> new.session_id then
            raise exception 'cannot move a workout exercise to another session';
        end if;
    else
        if tg_op = 'UPDATE' and old.session_exercise_id <> new.session_exercise_id then
            raise exception 'cannot move a set to another workout exercise';
        end if;
        select session_id into parent_session_id
        from public.workout_session_exercises
        where id = case when tg_op = 'DELETE' then old.session_exercise_id else new.session_exercise_id end;
    end if;

    -- KEY SHARE conflicts with the FOR UPDATE lock in finish_workout.
    select finished_at into parent_finished_at
    from public.workout_sessions
    where id = parent_session_id and user_id = auth.uid()
    for key share;

    -- Cascading deletes may run after the parent row has already been removed.
    if parent_finished_at is not null then
        raise exception 'completed workout sets and exercises cannot be edited';
    end if;
    return null;
end;
$$;

-- A trigger function cannot be called as an RPC.
revoke execute on function public.lock_workout_draft_for_edit() from public, anon, authenticated;

create trigger lock_draft_for_exercise_edit
    after insert or update or delete on public.workout_session_exercises
    for each row execute function public.lock_workout_draft_for_edit();

create trigger lock_draft_for_set_edit
    after insert or update or delete on public.workout_sets
    for each row execute function public.lock_workout_draft_for_edit();

create function public.start_workout(target_routine_id uuid, workout_local_date date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    current_user_id uuid := auth.uid();
    new_session_id uuid := gen_random_uuid();
    routine_name text;
begin
    if current_user_id is null then
        raise exception 'sign-in is required';
    end if;
    if workout_local_date is null then
        raise exception 'workout_local_date is required';
    end if;

    select name into routine_name
    from public.routines
    where id = target_routine_id and user_id = current_user_id;

    if not found then
        raise exception 'routine not found';
    end if;

    insert into public.workout_sessions (id, user_id, routine_id, workout_name, started_at, local_date)
    values (new_session_id, current_user_id, target_routine_id, routine_name, now(), workout_local_date);

    with copied_exercises as (
        insert into public.workout_session_exercises (session_id, exercise_id, position)
        select new_session_id, planned.exercise_id, planned.position
        from public.routine_exercises as planned
        where planned.routine_id = target_routine_id
        returning id, position
    )
    insert into public.workout_sets (session_exercise_id, position, reps, weight_kg, is_completed)
    select copied.id, target.position, target.target_reps, target.target_weight_kg, false
    from copied_exercises as copied
    join public.routine_exercises as planned
      on planned.routine_id = target_routine_id and planned.position = copied.position
    join public.routine_sets as target on target.routine_exercise_id = planned.id;

    return new_session_id;
end;
$$;

create function public.finish_workout(target_session_id uuid)
returns public.workout_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
    current_user_id uuid := auth.uid();
    session_row public.workout_sessions;
begin
    if current_user_id is null then
        raise exception 'sign-in is required';
    end if;

    select * into session_row
    from public.workout_sessions
    where id = target_session_id and user_id = current_user_id
    for update;

    if not found then
        raise exception 'workout draft not found';
    end if;

    -- A retry after a successful finish returns the original result without changing it.
    if session_row.finished_at is not null then
        return session_row;
    end if;

    if not exists (
        select 1
        from public.workout_session_exercises as session_exercise
        join public.workout_sets as workout_set on workout_set.session_exercise_id = session_exercise.id
        where session_exercise.session_id = target_session_id
          and workout_set.is_completed
          and workout_set.reps > 0
          and (workout_set.weight_kg is null or workout_set.weight_kg between 0 and 9999.999)
    ) then
        raise exception 'complete at least one valid set before finishing the workout';
    end if;

    delete from public.workout_sets as workout_set
    using public.workout_session_exercises as session_exercise
    where workout_set.session_exercise_id = session_exercise.id
      and session_exercise.session_id = target_session_id
      and not workout_set.is_completed;

    delete from public.workout_session_exercises as session_exercise
    where session_exercise.session_id = target_session_id
      and not exists (
          select 1 from public.workout_sets as workout_set
          where workout_set.session_exercise_id = session_exercise.id
      );

    update public.workout_sessions
    set finished_at = clock_timestamp()
    where id = target_session_id
    returning * into session_row;

    return session_row;
end;
$$;

revoke execute on function public.start_workout(uuid, date) from public, anon;
revoke execute on function public.finish_workout(uuid) from public, anon;
grant execute on function public.start_workout(uuid, date) to authenticated;
grant execute on function public.finish_workout(uuid) to authenticated;
