create extension if not exists pg_trgm with schema extensions;

create function public.search_exercises(
    search_query text default null,
    muscle_group text default null,
    equipment_filter text default null,
    result_limit integer default 30,
    result_offset integer default 0
)
returns setof public.exercises
language sql
stable
security invoker
set search_path = ''
as $$
    with search_input as (
        select
            btrim(regexp_replace(lower(coalesce(search_query, '')), '[^[:alnum:]]+', ' ', 'g')) as term,
            nullif(lower(btrim(muscle_group)), '') as muscle,
            nullif(lower(btrim(equipment_filter)), '') as equipment
    )
    select exercise.*
    from public.exercises as exercise
    cross join search_input as input
    left join lateral (
        select
            min(case
                when value.text = input.term and value.source = 'name' then 0
                when value.text = input.term and value.source = 'alias' then 1
                when value.source in ('name', 'alias') and starts_with(value.text, input.term) then 2
            end) as name_rank,
            string_agg(value.text, ' ') as keywords,
            max(extensions.strict_word_similarity(input.term, value.text))
                filter (where length(input.term) >= 4) as similarity
        from (
            select
                btrim(regexp_replace(lower(field.text), '[^[:alnum:]]+', ' ', 'g')) as text,
                field.source
            from (
                select exercise.name as text, 'name' as source
                union all
                select alias, 'alias' from unnest(exercise.aliases) as names(alias)
                union all
                select detail, 'detail'
                from unnest(array[exercise.equipment] || exercise.muscle_groups || exercise.tags) as details(detail)
            ) as field
        ) as value
    ) as matches on input.term <> ''
    cross join lateral (
        select case
            when input.term = '' then 0
            when matches.name_rank is not null then matches.name_rank
            when not exists (
                select 1
                from unnest(string_to_array(input.term, ' ')) as words(word)
                where strpos(' ' || matches.keywords, ' ' || words.word) = 0
            ) then 3
            when matches.similarity >= 0.45 then 4
        end as rank
    ) as relevance
    where exercise.is_active
        and (input.muscle is null or input.muscle = any(exercise.muscle_groups))
        and (input.equipment is null or input.equipment = exercise.equipment)
        and relevance.rank is not null
    order by
        relevance.rank,
        case when relevance.rank = 4 then matches.similarity end desc,
        lower(exercise.name),
        exercise.id
    limit least(greatest(coalesce(result_limit, 30), 1), 100)
    offset greatest(coalesce(result_offset, 0), 0);
$$;

revoke execute on function public.search_exercises(text, text, text, integer, integer)
from public, anon;

grant execute on function public.search_exercises(text, text, text, integer, integer)
to authenticated;
