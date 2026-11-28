-- Profile details collected during onboarding and edited on the Profile screen.
-- Weight and height are always stored in kg and cm; the unit columns only control how the app shows them.
alter table public.account_preferences
    add column date_of_birth date check (date_of_birth >= date '1900-01-01'),
    add column experience text check (experience in ('Beginner', 'Intermediate', 'Advanced')),
    add column weight_unit text not null default 'kg' check (weight_unit in ('kg', 'lb')),
    add column height_unit text not null default 'cm' check (height_unit in ('cm', 'ft')),
    add column rest_seconds smallint not null default 90 check (rest_seconds between 0 and 900);

-- Bodyweight over time, so history and strength scores can use the weight on the day.
create table public.body_measurements (
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    local_date date not null,
    weight_kg numeric(5, 2) check (weight_kg > 0 and weight_kg <= 300),
    height_cm smallint check (height_cm between 50 and 250),
    created_at timestamptz not null default now(),
    primary key (user_id, local_date),
    check (weight_kg is not null or height_cm is not null)
);

alter table public.body_measurements enable row level security;
revoke all on table public.body_measurements from public, anon, authenticated;
grant select, insert, update, delete on table public.body_measurements to authenticated;

create policy manage_own_body_measurements
    on public.body_measurements for all to authenticated
    using (user_id = (select auth.uid()))
    with check (user_id = (select auth.uid()));

-- How long each set took (the app's Start / Done set timer). Also covers time-based exercises.
alter table public.workout_sets
    add column duration_seconds integer check (duration_seconds between 1 and 86400);

-- Same as before, plus duration_seconds from each set in the draft.
create or replace function public.save_workout_draft(target_session_id uuid, draft jsonb, complete boolean default false)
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
    end if;
end;
$$;

-- One completed workout per day. Drafts don't count. Checked when a workout is finished, so days that
-- already have more than one workout (from before this rule) are kept as they are.
create function public.enforce_one_workout_per_day()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.finished_at is not null and old.finished_at is null then
        -- Serialize finishes for the same user so two devices can't both pass the check.
        perform pg_advisory_xact_lock(hashtext(new.user_id::text), 1);
        if exists (
            select 1 from public.workout_sessions
            where user_id = new.user_id and local_date = new.local_date
              and finished_at is not null and id <> new.id
        ) then
            raise exception 'only one workout per day can be completed'
                using errcode = 'unique_violation';
        end if;
    end if;
    return new;
end;
$$;

revoke execute on function public.enforce_one_workout_per_day() from public, anon, authenticated;

create trigger one_completed_workout_per_day
    before update of finished_at on public.workout_sessions
    for each row execute function public.enforce_one_workout_per_day();

-- Undo a finished workout ("Undo today"). Completed sessions can't be deleted through the table policies.
create function public.delete_workout(target_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if auth.uid() is null then
        raise exception 'sign-in is required';
    end if;
    delete from public.workout_sessions
    where id = target_session_id and user_id = auth.uid();
    if not found then
        raise exception 'workout not found';
    end if;
end;
$$;

-- All-time numbers for Home and Profile. A streak counts consecutive days with a workout or a rest day;
-- it is still current if the last active day was today or yesterday.
create function public.get_profile_stats(today_local_date date)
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
    with active as (
        select session.local_date from public.workout_sessions as session
        where session.finished_at is not null and session.local_date <= today_local_date
        union
        select rest_day.local_date from public.rest_days as rest_day
        where rest_day.local_date <= today_local_date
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
        (select count(*) from public.rest_days as rest_day where rest_day.local_date <= today_local_date),
        coalesce((select streaks.run_length from streaks
                  where streaks.run_end >= today_local_date - 1
                  order by streaks.run_end desc limit 1), 0),
        coalesce((select max(streaks.run_length) from streaks), 0),
        (select min(active.local_date) from active);
$$;

-- Lets a signed-in user delete their own account. Their data is removed by the existing cascades.
create function public.delete_account()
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
    delete from auth.users where id = current_user_id;
end;
$$;

revoke execute on function public.delete_workout(uuid) from public, anon;
revoke execute on function public.get_profile_stats(date) from public, anon;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_workout(uuid) to authenticated;
grant execute on function public.get_profile_stats(date) to authenticated;
grant execute on function public.delete_account() to authenticated;

-- Exercises the app's starter plans use that were missing from the catalog. Plank reps are seconds held.
insert into public.exercises (id, name, equipment, muscle_groups, aliases, tags) values
    ('plank', 'Plank', 'bodyweight',
        array['core'], array['front plank', 'forearm plank'], array['abs', 'bodyweight', 'timed']),
    ('sled-push', 'Sled Push', 'sled',
        array['quads', 'glutes', 'calves'], array['prowler push'], array['conditioning'])
on conflict (id) do nothing;
