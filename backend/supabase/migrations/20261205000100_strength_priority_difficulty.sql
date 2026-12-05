-- Scoring lab columns (gymstreaks_benchmarks.csv → scripts/generate-strength-benchmarks.mjs):
--   category   one tag per exercise: chest, back, arms, legs, core, cardio (core and cardio don't count in the overall)
--   priority   1–5, how much an exercise counts inside its group (weighted average; default 3 = as before)
--   difficulty = how hard the exercise is; the 15/50/85 anchor weights are divided by it
--   (default 1 = as before; 1.1 = more points for the same lift, 0.9 = fewer)
-- With the defaults every score stays exactly the same.
alter table public.strength_benchmarks
    add column category text,
    add column priority smallint not null default 3 check (priority between 1 and 5),
    add column difficulty numeric not null default 1 check (difficulty between 0.5 and 2);

update public.strength_benchmarks set category = case movement_candidate
    when 'chest' then 'chest' when 'back' then 'back' when 'shoulder_arms' then 'arms' when 'legs' then 'legs' else 'core' end;
update public.strength_benchmarks set category = 'cardio', movement_candidate = 'accessory' where exercise_id = 'kettlebell-swing';
alter table public.strength_benchmarks
    alter column category set not null,
    add constraint strength_benchmarks_category_check check (category in ('chest', 'back', 'arms', 'legs', 'core', 'cardio'));

-- Same as before, with the anchors divided by difficulty.
create or replace function public.score_session(target_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    session_row public.workout_sessions;
    prefs public.account_preferences;
    versions record;
    sex_value text;
    bodyweight numeric;
    age_value integer;
    defaults text[] := '{}';
    exercise_record record;
    bench public.strength_benchmarks;
    l numeric; m numeric; u numeric;
    ref_bw numeric;
    x numeric;
    best numeric;
    qualifying integer;
    multiplier numeric;
    base numeric;
begin
    select * into session_row from public.workout_sessions where id = target_session_id;
    if not found or session_row.finished_at is null then
        return;
    end if;
    select * into versions from public.strength_versions();
    select * into prefs from public.account_preferences where user_id = session_row.user_id;

    delete from public.exercise_scores where session_id = target_session_id;

    sex_value := case prefs.gender when 'Male' then 'male' when 'Female' then 'female' end;
    if sex_value is null then
        sex_value := 'male';
        defaults := array_append(defaults, 'sex');
    end if;

    select weight_kg into bodyweight from public.body_measurements
    where user_id = session_row.user_id and local_date <= session_row.local_date and weight_kg is not null
    order by local_date desc limit 1;
    bodyweight := coalesce(bodyweight, prefs.weight_kg);
    if bodyweight is null then
        defaults := array_append(defaults, 'bodyweightKg');
    end if;

    if prefs.date_of_birth is not null then
        age_value := extract(year from age(session_row.local_date, prefs.date_of_birth))::integer;
    else
        age_value := prefs.age_years;
    end if;
    if age_value is null then
        defaults := array_append(defaults, 'age');
    elsif age_value < 18 then
        return; -- V1 uses adult benchmarks only
    end if;
    if prefs.height_cm is null then
        defaults := array_append(defaults, 'heightCm');
    end if;

    for exercise_record in
        select session_exercise.id, session_exercise.exercise_id
        from public.workout_session_exercises as session_exercise
        where session_exercise.session_id = target_session_id
    loop
        select * into bench from public.strength_benchmarks
        where benchmark_version = versions.benchmark_version and exercise_id = exercise_record.exercise_id;
        if not found or bench.metric = 'unrated' then
            continue;
        end if;

        if sex_value = 'male' then
            l := bench.male_15; m := bench.male_50; u := bench.male_85; ref_bw := bench.reference_male_kg;
        else
            l := bench.female_15; m := bench.female_50; u := bench.female_85; ref_bw := bench.reference_female_kg;
        end if;
        -- Difficulty (scoring lab) = how hard the exercise is: 1.1 = more points for the same lift.
        l := l / bench.difficulty; m := m / bench.difficulty; u := u / bench.difficulty;
        if l is null or m is null or u is null or not (0 < l and l < m and m < u) or coalesce(ref_bw, 0) <= 0 then
            continue;
        end if;

        if bench.metric = 'strict_reps' then
            select max(reps) into x from public.workout_sets
            where session_exercise_id = exercise_record.id and is_completed and set_type <> 'warmup'
              and reps >= 1 and coalesce(weight_kg, 0) = 0;
            if x is null then
                continue;
            end if;
            best := null; qualifying := 1; multiplier := 1;
        else
            if bench.reference_reps is distinct from 8 or bench.reference_sets is distinct from 3
               or bench.bodyweight_exponent is null or bench.bodyweight_exponent < 0 then
                continue;
            end if;
            with estimates as (
                select (coalesce(weight_kg, 0)
                        + case when bench.metric = 'system_kg_8rep_equivalent' then coalesce(bodyweight, ref_bw) else 0 end)
                       * case when reps = 1 then 1 else 1 + reps / 30.0 end as e
                from public.workout_sets
                where session_exercise_id = exercise_record.id and is_completed and set_type <> 'warmup'
                  and reps between 1 and 10 and coalesce(weight_kg, 0) >= 0
            )
            select max(e), count(*) filter (where e >= 0.85 * (select max(e) from estimates where e > 0))
            into best, qualifying
            from estimates where e > 0;
            if best is null then
                continue;
            end if;
            multiplier := (array[0.94, 0.97, 1, 1.02, 1.03, 1.04])[least(qualifying, 6)];
            x := best / (1 + 8 / 30.0) * power(ref_bw / coalesce(bodyweight, ref_bw), bench.bodyweight_exponent);
        end if;

        base := public.strength_interpolate(x, l, m, u);
        insert into public.exercise_scores (
            session_id, user_id, exercise_id, local_date, score, base_score, estimated_1rm, normalized_performance,
            qualifying_sets, set_multiplier, metric, bodyweight_kg, sex, age_years, default_fields,
            benchmark_version, formula_version
        ) values (
            target_session_id, session_row.user_id, exercise_record.exercise_id, session_row.local_date,
            base * multiplier, base, best, x, qualifying, multiplier, bench.metric, coalesce(bodyweight, ref_bw),
            sex_value, age_value, defaults, versions.benchmark_version, versions.formula_version
        );
    end loop;
end;
$$;


-- Same as before, with groups as priority-weighted averages.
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
        select bench.movement_candidate as movement, current_scores.score, current_scores.used_defaults, bench.priority,
               not bench.overall_eligible_now as experimental
        from current_scores
        join public.strength_benchmarks as bench
          on bench.exercise_id = current_scores.exercise_id
         and bench.benchmark_version = (select benchmark_version from public.strength_versions())
        where bench.movement_candidate in ('chest', 'back', 'shoulder_arms', 'legs')
          and bench.metric in ('kg_8rep_equivalent', 'system_kg_8rep_equivalent')
          and (bench.overall_eligible_now or allow_experimental)
    ), categories as (
        -- Priority-weighted average per group (priority 1–5; all 3 = a plain average).
        select movement, sum(score * priority) / sum(priority) as score from eligible group by movement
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


-- Re-score every finished workout of every account (after a benchmark update from the scoring lab).
-- Not callable from the app: run it from the SQL editor / service role.
create or replace function public.recompute_all_strength_scores()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
    target uuid;
    total integer := 0;
begin
    for target in select id from public.workout_sessions where finished_at is not null loop
        perform public.score_session(target);
        total := total + 1;
    end loop;
    return total;
end;
$$;

revoke execute on function public.recompute_all_strength_scores() from public, anon, authenticated;
