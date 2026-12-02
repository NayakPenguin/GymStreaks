-- Missing past training-journey days are rest days. Today stays open until explicitly logged.
create or replace function public.get_workout_calendar(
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
    with journey as (
        select min(activity.local_date) as first_date from (
          select ws.local_date from public.workout_sessions ws where ws.user_id = (select auth.uid()) and ws.finished_at is not null and ws.local_date <= today_local_date
          union all select rd.local_date from public.rest_days rd where rd.user_id = (select auth.uid()) and rd.local_date <= today_local_date
        ) activity
    ), days as (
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
        coalesce(session_counts.workout_count, 0) = 0 and (rest_day.local_date is not null or (days.local_date >= (select first_date from journey) and days.local_date < today_local_date)),
        assignment.routine_id,
        case
            when coalesce(session_counts.workout_count, 0) > 0 then 'trained'
            when rest_day.local_date is not null then 'rest'
            when days.local_date >= (select first_date from journey) and days.local_date < today_local_date then 'rest'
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


create or replace function public.get_profile_stats(today_local_date date)
returns table (
    training_days bigint,
    rest_days bigint,
    current_streak integer,
    best_streak integer,
    first_local_date date
)
language sql
stable
security invoker
set search_path = ''
as $$
    with recorded as (
        select session.local_date from public.workout_sessions as session
        where session.finished_at is not null and session.local_date <= today_local_date
        union
        select rest_day.local_date from public.rest_days as rest_day
        where rest_day.local_date <= today_local_date
    ), journey as (select min(local_date) as first_date from recorded),
    active as (
      select recorded.local_date from recorded
      union
      select journey.first_date + offsets.n from journey
      cross join lateral generate_series(0, today_local_date - journey.first_date - 1) offsets(n)
    ), runs as (
        select active.local_date,
               active.local_date - (row_number() over (order by active.local_date))::integer as run_key
        from active
    ), streaks as (
        select max(runs.local_date) as run_end, count(*)::integer as run_length
        from runs
        group by runs.run_key
    )
    select
        (select count(distinct session.local_date) from public.workout_sessions as session
         where session.finished_at is not null and session.local_date <= today_local_date),
        (select count(*) from active where not exists (
          select 1 from public.workout_sessions ws where ws.user_id = (select auth.uid()) and ws.finished_at is not null and ws.local_date = active.local_date)),
        coalesce((select streaks.run_length from streaks
                  where streaks.run_end >= today_local_date - 1
                  order by streaks.run_end desc limit 1), 0),
        coalesce((select max(streaks.run_length) from streaks), 0),
        (select min(active.local_date) from active);
$$;

