create function public.get_workout_calendar(
    range_start date,
    range_end date,
    today_local_date date
)
returns table (
    local_date date,
    workout_count bigint,
    is_rest_day boolean,
    scheduled_routine_id uuid,
    day_status text
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
    if range_start is null or range_end is null or today_local_date is null
        or range_end < range_start or range_end - range_start > 365 then
        raise exception 'provide a valid date range of at most 366 days and today_local_date';
    end if;

    return query
    with days as (
        select range_start + generated.day_offset as local_date
        from generate_series(0, range_end - range_start) as generated(day_offset)
    ), session_counts as (
        select session.local_date, count(*) as workout_count
        from public.workout_sessions as session
        where session.finished_at is not null
          and session.local_date between range_start and range_end
        group by session.local_date
    ), assignments as (
        select days.local_date, history.routine_id, history.was_scheduled
        from days
        left join lateral (
            select change.routine_id, change.was_scheduled
            from public.routine_weekday_history as change
            where change.weekday = extract(isodow from days.local_date)::smallint
              and change.effective_date <= days.local_date
            order by change.effective_date desc
            limit 1
        ) as history on true
    )
    select
        days.local_date,
        coalesce(session_counts.workout_count, 0),
        rest_day.local_date is not null,
        assignment.routine_id,
        case
            when coalesce(session_counts.workout_count, 0) > 0 then 'trained'
            when rest_day.local_date is not null then 'rest'
            when assignment.was_scheduled and days.local_date < today_local_date then 'skipped'
            when assignment.was_scheduled then 'scheduled'
            else 'none'
        end
    from days
    left join session_counts on session_counts.local_date = days.local_date
    left join public.rest_days as rest_day on rest_day.local_date = days.local_date
    left join assignments as assignment on assignment.local_date = days.local_date
    order by days.local_date;
end;
$$;

create function public.get_previous_exercise_sets(target_exercise_id text)
returns table (
    session_id uuid,
    local_date date,
    workout_name text,
    set_position smallint,
    reps smallint,
    weight_kg numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
    with previous_session as (
        select session.id, session.local_date, session.workout_name, session.finished_at
        from public.workout_sessions as session
        join public.workout_session_exercises as session_exercise on session_exercise.session_id = session.id
        where session_exercise.exercise_id = target_exercise_id
          and session.finished_at is not null
        order by session.finished_at desc, session.id desc
        limit 1
    )
    select previous_session.id,
           previous_session.local_date,
           previous_session.workout_name,
           workout_set.position,
           workout_set.reps,
           workout_set.weight_kg
    from previous_session
    join public.workout_session_exercises as session_exercise on session_exercise.session_id = previous_session.id
    join public.workout_sets as workout_set on workout_set.session_exercise_id = session_exercise.id
    where session_exercise.exercise_id = target_exercise_id
    order by workout_set.position;
$$;

create function public.get_exercise_progress(
    target_exercise_id text,
    range_start date default null,
    range_end date default null
)
returns table (
    local_date date,
    highest_weight_kg numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
    select session.local_date, max(workout_set.weight_kg) as highest_weight_kg
    from public.workout_sessions as session
    join public.workout_session_exercises as session_exercise on session_exercise.session_id = session.id
    join public.workout_sets as workout_set on workout_set.session_exercise_id = session_exercise.id
    where session.finished_at is not null
      and session_exercise.exercise_id = target_exercise_id
      and workout_set.weight_kg is not null
      and (range_start is null or session.local_date >= range_start)
      and (range_end is null or session.local_date <= range_end)
    group by session.local_date
    order by session.local_date;
$$;

revoke execute on function public.get_workout_calendar(date, date, date) from public, anon;
revoke execute on function public.get_previous_exercise_sets(text) from public, anon;
revoke execute on function public.get_exercise_progress(text, date, date) from public, anon;
grant execute on function public.get_workout_calendar(date, date, date) to authenticated;
grant execute on function public.get_previous_exercise_sets(text) to authenticated;
grant execute on function public.get_exercise_progress(text, date, date) to authenticated;
