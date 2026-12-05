-- Live workouts pause 15 minutes after the app is left, so a workout's duration is its active time, not the
-- time until "Finish" was tapped. And a workout left open past its day is saved with the sets that were done.

-- save_workout_draft gains active_seconds: when finishing, the workout ends that many seconds after it started
-- (never later than now). Without it, it ends now, as before. Older app versions keep calling it with 3 arguments.
drop function public.save_workout_draft(uuid, jsonb, boolean);

create function public.save_workout_draft(target_session_id uuid, draft jsonb, complete boolean default false, active_seconds integer default null)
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

        insert into public.workout_sets (session_exercise_id, position, reps, weight_kg, set_type, is_completed, duration_seconds)
        select exercise_row_id, ordinality, (value->>'reps')::smallint, (value->>'weight_kg')::numeric,
               coalesce(value->>'type', 'normal'), coalesce((value->>'done')::boolean, false),
               nullif(value->>'duration_seconds', '')::integer
        from jsonb_array_elements(exercise_record.value->'sets') with ordinality;
    end loop;
    if complete then
        perform public.finish_workout(target_session_id);
        if active_seconds is not null then
            update public.workout_sessions
            set finished_at = least(finished_at, started_at + make_interval(secs => greatest(active_seconds, 60)))
            where id = target_session_id;
        end if;
    end if;
end;
$$;

revoke execute on function public.save_workout_draft(uuid, jsonb, boolean, integer) from public, anon;
grant execute on function public.save_workout_draft(uuid, jsonb, boolean, integer) to authenticated;

-- A workout left open past its day: keep the sets that were done as that day's workout ('saved'), or remove it
-- if nothing was done or the day already has a finished workout ('discarded'). active_seconds is the time the
-- app measured; without it the workout is counted as an hour long (never past now).
create function public.close_stale_workout(target_session_id uuid, active_seconds integer default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
    session_row public.workout_sessions;
begin
    select * into session_row from public.workout_sessions
    where id = target_session_id and user_id = auth.uid()
    for update;
    if not found or session_row.finished_at is not null then
        return 'gone';
    end if;

    if not exists (
        select 1
        from public.workout_session_exercises as session_exercise
        join public.workout_sets as workout_set on workout_set.session_exercise_id = session_exercise.id
        where session_exercise.session_id = target_session_id
          and workout_set.is_completed and workout_set.reps > 0
          and (workout_set.weight_kg is null or workout_set.weight_kg between 0 and 9999.999)
    ) then
        delete from public.workout_sessions where id = target_session_id;
        return 'discarded';
    end if;

    begin
        perform public.finish_workout(target_session_id);
    exception when unique_violation then
        delete from public.workout_sessions where id = target_session_id and finished_at is null;
        return 'discarded';
    end;
    update public.workout_sessions
    set finished_at = least(finished_at, started_at + make_interval(secs => greatest(coalesce(active_seconds, 3600), 60)))
    where id = target_session_id;
    return 'saved';
end;
$$;

revoke execute on function public.close_stale_workout(uuid, integer) from public, anon;
grant execute on function public.close_stale_workout(uuid, integer) to authenticated;
