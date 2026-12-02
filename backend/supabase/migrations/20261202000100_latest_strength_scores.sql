-- Use the latest scored session, preserving stored scores and account ownership checks.
create or replace function public.strength_overall_as_of(as_of date, allow_experimental boolean)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
    with ranked as (
        select score.exercise_id, score.score, score.default_fields,
               row_number() over (partition by score.exercise_id order by score.local_date desc, score.computed_at desc) as recency
        from public.exercise_scores as score
        where score.user_id = (select auth.uid()) and score.local_date <= as_of
    ), current_scores as (
        select ranked.exercise_id,
               max(ranked.score) as score,
               bool_or(cardinality(ranked.default_fields) > 0) filter (where ranked.recency = 1) as used_defaults
        from ranked where ranked.recency = 1
        group by ranked.exercise_id
    ), eligible as (
        select bench.movement_candidate as movement, current_scores.score, current_scores.used_defaults,
               not bench.overall_eligible_now as experimental
        from current_scores
        join public.strength_benchmarks as bench
          on bench.exercise_id = current_scores.exercise_id
         and bench.benchmark_version = (select benchmark_version from public.strength_versions())
        where bench.movement_candidate in ('chest', 'back', 'shoulder_arms', 'legs')
          and bench.metric in ('kg_8rep_equivalent', 'system_kg_8rep_equivalent')
          and (bench.overall_eligible_now or allow_experimental)
    ), categories as (
        select movement, avg(score) as score from eligible group by movement
    )
    select jsonb_build_object(
        'score', case when (select count(*) from categories) = 4 then 2.5 * (select sum(score) from categories) end,
        'knownContribution', coalesce(2.5 * (select sum(score) from categories), 0),
        'coveragePct', (select count(*) from categories) * 25,
        'categoryScores', jsonb_build_object(
            'chest', (select score from categories where movement = 'chest'),
            'back', (select score from categories where movement = 'back'),
            'shoulder_arms', (select score from categories where movement = 'shoulder_arms'),
            'legs', (select score from categories where movement = 'legs')),
        'experimental', coalesce((select bool_or(experimental) from eligible), false),
        'provisional', (select count(*) from categories) < 4
            or coalesce((select bool_or(experimental) from eligible), false)
            or coalesce((select bool_or(used_defaults) from eligible), false)
    );
$$;

-- Everything the Progress needs in one request: overall score, current exercise scores, history and per-session scores.
create or replace function public.get_strength_overview(today_local_date date, allow_experimental boolean default true)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
    with mine as (
        select * from public.exercise_scores where user_id = (select auth.uid())
    ), per_exercise as (
        select mine.exercise_id,
               count(*) as sessions,
               max(mine.local_date) as last_date,
               (select max(recent.score)
                from (select score from mine as m2 where m2.exercise_id = mine.exercise_id and m2.local_date <= today_local_date
                      order by m2.local_date desc, m2.computed_at desc limit 1) as recent) as score
        from mine
        group by mine.exercise_id
    )
    select jsonb_build_object(
        'benchmarkVersion', (select benchmark_version from public.strength_versions()),
        'overall', public.strength_overall_as_of(today_local_date, allow_experimental),
        'exercises', coalesce((
            select jsonb_agg(jsonb_build_object(
                'exerciseId', per_exercise.exercise_id,
                'score', per_exercise.score,
                'sessions', per_exercise.sessions,
                'lastDate', per_exercise.last_date,
                'stale', today_local_date - per_exercise.last_date > 90,
                'group', coalesce(bench.movement_candidate, 'accessory'))
                order by per_exercise.last_date desc)
            from per_exercise
            left join public.strength_benchmarks as bench
              on bench.exercise_id = per_exercise.exercise_id
             and bench.benchmark_version = (select benchmark_version from public.strength_versions())
            where per_exercise.score is not null), '[]'::jsonb),
        'history', coalesce((
            select jsonb_agg(jsonb_build_object(
                'date', day.local_date,
                'score', overall -> 'score',
                'knownContribution', overall -> 'knownContribution',
                'coveragePct', overall -> 'coveragePct')
                order by day.local_date)
            from (select distinct local_date from mine where local_date <= today_local_date) as day
            cross join lateral (select public.strength_overall_as_of(day.local_date, allow_experimental) as overall) as calc), '[]'::jsonb),
        'sessionScores', coalesce((
            select jsonb_object_agg(per_session.session_id, per_session.scores)
            from (select session_id, jsonb_object_agg(exercise_id, score) as scores from mine group by session_id) as per_session), '{}'::jsonb)
    );
$$;

revoke execute on function public.strength_overall_as_of(date, boolean) from public, anon;
revoke execute on function public.get_strength_overview(date, boolean) from public, anon;
grant execute on function public.strength_overall_as_of(date, boolean) to authenticated;
grant execute on function public.get_strength_overview(date, boolean) to authenticated;

