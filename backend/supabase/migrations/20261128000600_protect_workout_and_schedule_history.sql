drop policy manage_own_workout_sessions on public.workout_sessions;

create policy read_own_workout_sessions
    on public.workout_sessions for select to authenticated
    using (user_id = (select auth.uid()));

create policy discard_own_workout_drafts
    on public.workout_sessions for delete to authenticated
    using (user_id = (select auth.uid()) and finished_at is null);

create or replace function public.lock_workout_draft_for_edit()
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

    -- A child write may already hold a row lock that finish_workout needs.
    -- Fail immediately if completion owns the session lock to avoid a deadlock.
    select finished_at into parent_finished_at
    from public.workout_sessions
    where id = parent_session_id and user_id = auth.uid()
    for key share nowait;

    -- Cascading deletes may run after the parent row has already been removed.
    if parent_finished_at is not null then
        raise exception 'completed workout sets and exercises cannot be edited';
    end if;
    return null;
end;
$$;

create or replace function public.record_routine_weekday_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    changed_user_id uuid;
    changed_weekday smallint;
    changed_routine_id uuid;
    change_date date;
begin
    if tg_op = 'DELETE' then
        changed_user_id := old.user_id;
        changed_weekday := old.weekday;
        changed_routine_id := null;
    else
        changed_user_id := new.user_id;
        changed_weekday := new.weekday;
        changed_routine_id := new.routine_id;
    end if;

    -- Account deletion also cascades to these rows. There is no history to keep.
    if not exists (select 1 from auth.users where id = changed_user_id) then
        return null;
    end if;

    change_date := coalesce(nullif(current_setting('app.gymstreak_local_date', true), '')::date, current_date);

    -- A cascade uses the server date. Keep it at or after the latest assignment
    -- when the caller's local date was already a day ahead of the server.
    if tg_op = 'DELETE' and nullif(current_setting('app.gymstreak_local_date', true), '') is null then
        select greatest(change_date, max(history.effective_date)) into change_date
        from public.routine_weekday_history as history
        where history.user_id = changed_user_id and history.weekday = changed_weekday;
    end if;

    insert into public.routine_weekday_history (user_id, weekday, effective_date, routine_id, was_scheduled)
    values (changed_user_id, changed_weekday, change_date, changed_routine_id, tg_op <> 'DELETE')
    on conflict (user_id, weekday, effective_date) do update
    set routine_id = excluded.routine_id,
        was_scheduled = excluded.was_scheduled;

    return null;
end;
$$;

create or replace function public.set_routine_weekday(
    target_weekday smallint,
    target_routine_id uuid,
    effective_local_date date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    current_user_id uuid := auth.uid();
begin
    if current_user_id is null then
        raise exception 'sign-in is required';
    end if;
    if target_weekday is null or target_weekday not between 1 and 7 or effective_local_date is null then
        raise exception 'weekday must be 1-7 and effective_local_date is required';
    end if;
    if target_routine_id is not null and not exists (
        select 1 from public.routines
        where id = target_routine_id and user_id = current_user_id
    ) then
        raise exception 'routine not found';
    end if;

    -- Allow the current local day in time zones a day ahead of the server.
    if not isfinite(effective_local_date) or effective_local_date > current_date + 1 then
        raise exception 'schedule changes cannot be set in the future';
    end if;

    -- Serialize changes even if there is no current weekday row to lock.
    perform pg_advisory_xact_lock(hashtext(current_user_id::text), target_weekday::integer);
    if exists (
        select 1 from public.routine_weekday_history as history
        where history.user_id = current_user_id
          and history.weekday = target_weekday
          and history.effective_date > effective_local_date
    ) then
        raise exception 'schedule change is older than the latest change for this weekday';
    end if;

    perform set_config('app.gymstreak_local_date', effective_local_date::text, true);

    if target_routine_id is null then
        delete from public.routine_weekdays
        where user_id = current_user_id and weekday = target_weekday;
    else
        insert into public.routine_weekdays (user_id, weekday, routine_id)
        values (current_user_id, target_weekday, target_routine_id)
        on conflict (user_id, weekday) do update
        set routine_id = excluded.routine_id;
    end if;
end;
$$;
