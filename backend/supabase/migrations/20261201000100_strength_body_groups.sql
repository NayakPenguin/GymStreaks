-- Group by primary body region. Existing exercise scores and workout data are preserved.
update public.strength_benchmarks set movement_candidate = 'chest' where exercise_id in ('barbell-bench-press', 'incline-dumbbell-press', 'incline-barbell-bench-press', 'decline-barbell-bench-press', 'dumbbell-bench-press', 'decline-dumbbell-bench-press', 'machine-chest-press', 'smith-machine-bench-press', 'smith-machine-incline-bench-press', 'push-up', 'incline-push-up', 'decline-push-up', 'band-chest-press', 'dumbbell-fly', 'incline-dumbbell-fly', 'cable-crossover', 'pec-deck-fly', 'parallel-bar-dip', 'weighted-parallel-bar-dip');
update public.strength_benchmarks set movement_candidate = 'back' where exercise_id in ('lat-pulldown', 'barbell-row', 'chest-supported-row', 'pull-up', 'chin-up', 'neutral-grip-pull-up', 'weighted-pull-up', 'weighted-chin-up', 'close-grip-lat-pulldown', 'single-arm-lat-pulldown', 'straight-arm-cable-pulldown', 'band-lat-pulldown', 'one-arm-dumbbell-row', 'seated-cable-row', 'single-arm-cable-row', 'seated-machine-row', 't-bar-row', 'pendlay-row', 'inverted-row', 'ring-row', 'suspension-row', 'band-row', 'barbell-shrug', 'dumbbell-shrug', '45-degree-back-extension');
update public.strength_benchmarks set movement_candidate = 'shoulder_arms' where exercise_id in ('overhead-press', 'cable-lateral-raise', 'face-pull', 'barbell-curl', 'dumbbell-curl', 'close-grip-barbell-bench-press', 'diamond-push-up', 'seated-dumbbell-shoulder-press', 'arnold-press', 'machine-shoulder-press', 'seated-barbell-shoulder-press', 'barbell-push-press', 'single-arm-landmine-press', 'pike-push-up', 'dumbbell-lateral-raise', 'machine-lateral-raise', 'dumbbell-front-raise', 'rope-triceps-pushdown', 'straight-bar-triceps-pushdown', 'overhead-cable-triceps-extension', 'overhead-dumbbell-triceps-extension', 'ez-bar-skull-crusher', 'dumbbell-triceps-kickback', 'band-triceps-pushdown', 'reverse-pec-deck-fly', 'bent-over-dumbbell-reverse-fly', 'cable-reverse-fly', 'band-pull-apart', 'dumbbell-hammer-curl', 'incline-dumbbell-curl', 'dumbbell-preacher-curl', 'dumbbell-concentration-curl', 'ez-bar-curl', 'ez-bar-preacher-curl', 'cable-biceps-curl', 'band-biceps-curl', 'reverse-barbell-curl', 'dumbbell-wrist-curl');
update public.strength_benchmarks set movement_candidate = 'legs' where exercise_id in ('back-squat', 'romanian-deadlift', 'standing-calf-raise', 'conventional-deadlift', 'front-squat', 'pause-back-squat', 'dumbbell-goblet-squat', 'kettlebell-goblet-squat', 'bodyweight-squat', 'smith-machine-squat', 'hack-squat', 'belt-squat', 'leg-press', 'single-leg-press', 'barbell-split-squat', 'dumbbell-bulgarian-split-squat', 'bodyweight-bulgarian-split-squat', 'dumbbell-walking-lunge', 'dumbbell-reverse-lunge', 'bodyweight-reverse-lunge', 'dumbbell-step-up', 'bodyweight-step-up', 'pistol-squat', 'sumo-deadlift', 'trap-bar-deadlift', 'dumbbell-romanian-deadlift', 'single-leg-dumbbell-romanian-deadlift', 'barbell-good-morning', 'kettlebell-deadlift', 'kettlebell-swing', 'cable-pull-through', 'barbell-hip-thrust', 'machine-hip-thrust', 'glute-bridge', 'single-leg-glute-bridge', 'cable-glute-kickback', 'leg-extension', 'seated-leg-curl', 'lying-leg-curl', 'nordic-hamstring-curl', 'seated-calf-raise', 'single-leg-standing-calf-raise', 'leg-press-calf-raise', 'machine-hip-abduction', 'machine-hip-adduction', 'banded-lateral-walk');
update public.strength_benchmarks set movement_candidate = 'accessory' where exercise_id in ('hanging-leg-raise', 'crunch', 'reverse-crunch', 'sit-up', 'bicycle-crunch', 'dead-bug', 'bird-dog', 'hanging-knee-raise', 'captains-chair-knee-raise', 'cable-crunch', 'machine-ab-crunch', 'ab-wheel-rollout', 'cable-wood-chop', 'pallof-press', 'band-pallof-press');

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
               percentile_cont(0.5) within group (order by ranked.score) as score,
               bool_or(cardinality(ranked.default_fields) > 0) filter (where ranked.recency = 1) as used_defaults
        from ranked where ranked.recency <= 3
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
               (select percentile_cont(0.5) within group (order by recent.score)
                from (select score from mine as m2 where m2.exercise_id = mine.exercise_id and m2.local_date <= today_local_date
                      order by m2.local_date desc, m2.computed_at desc limit 3) as recent) as score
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

