create table public.routine_weekdays (
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    weekday smallint not null check (weekday between 1 and 7),
    routine_id uuid not null,
    primary key (user_id, weekday),
    foreign key (user_id, routine_id) references public.routines (user_id, id) on delete cascade
);

alter table public.routine_weekdays enable row level security;

revoke all on table public.routine_weekdays from public, anon, authenticated;
grant select on table public.routine_weekdays to authenticated;

create policy read_own_routine_weekdays
    on public.routine_weekdays for select to authenticated
    using (user_id = (select auth.uid()));

create table public.routine_weekday_history (
    user_id uuid not null references auth.users (id) on delete cascade,
    weekday smallint not null check (weekday between 1 and 7),
    effective_date date not null,
    routine_id uuid,
    was_scheduled boolean not null,
    primary key (user_id, weekday, effective_date)
);

alter table public.routine_weekday_history enable row level security;
revoke all on table public.routine_weekday_history from public, anon, authenticated;
grant select on table public.routine_weekday_history to authenticated;

create policy read_own_routine_weekday_history
    on public.routine_weekday_history for select to authenticated
    using (user_id = (select auth.uid()));

create function public.record_routine_weekday_change()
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

    insert into public.routine_weekday_history (user_id, weekday, effective_date, routine_id, was_scheduled)
    values (changed_user_id, changed_weekday, change_date, changed_routine_id, tg_op <> 'DELETE')
    on conflict (user_id, weekday, effective_date) do update
    set routine_id = excluded.routine_id,
        was_scheduled = excluded.was_scheduled;

    return null;
end;
$$;

create trigger record_routine_weekday_change
    after insert or update or delete on public.routine_weekdays
    for each row execute function public.record_routine_weekday_change();

create function public.set_routine_weekday(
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

create function public.reorder_routines(ordered_routine_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
    routine_count integer;
begin
    select count(*) into routine_count from public.routines;

    if routine_count > 32767
        or coalesce(cardinality(ordered_routine_ids), 0) <> routine_count
        or (select count(distinct routine_id) from unnest(ordered_routine_ids) as item(routine_id)) <> routine_count
        or exists (
            select 1
            from unnest(ordered_routine_ids) as item(routine_id)
            where not exists (select 1 from public.routines as routine where routine.id = item.routine_id)
        ) then
        raise exception 'ordered_routine_ids must contain every one of your routine IDs exactly once';
    end if;

    set constraints all deferred;

    update public.routines as routine
    set position = item.position::smallint
    from unnest(ordered_routine_ids) with ordinality as item(routine_id, position)
    where routine.id = item.routine_id;

    set constraints all immediate;
end;
$$;

create function public.reorder_routine_exercises(target_routine_id uuid, ordered_exercise_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
    exercise_count integer;
begin
    if not exists (select 1 from public.routines where id = target_routine_id) then
        raise exception 'routine not found';
    end if;

    select count(*) into exercise_count
    from public.routine_exercises
    where routine_id = target_routine_id;

    if exercise_count > 32767
        or coalesce(cardinality(ordered_exercise_ids), 0) <> exercise_count
        or (select count(distinct exercise_id) from unnest(ordered_exercise_ids) as item(exercise_id)) <> exercise_count
        or exists (
            select 1
            from unnest(ordered_exercise_ids) as item(exercise_id)
            where not exists (
                select 1 from public.routine_exercises as planned
                where planned.id = item.exercise_id and planned.routine_id = target_routine_id
            )
        ) then
        raise exception 'ordered_exercise_ids must contain every exercise ID in this routine exactly once';
    end if;

    set constraints all deferred;

    update public.routine_exercises as planned
    set position = item.position::smallint
    from unnest(ordered_exercise_ids) with ordinality as item(exercise_id, position)
    where planned.id = item.exercise_id and planned.routine_id = target_routine_id;

    set constraints all immediate;
end;
$$;

revoke execute on function public.reorder_routines(uuid[]) from public, anon;
revoke execute on function public.reorder_routine_exercises(uuid, uuid[]) from public, anon;
revoke execute on function public.record_routine_weekday_change() from public, anon, authenticated;
revoke execute on function public.set_routine_weekday(smallint, uuid, date) from public, anon;
grant execute on function public.reorder_routines(uuid[]) to authenticated;
grant execute on function public.reorder_routine_exercises(uuid, uuid[]) to authenticated;
grant execute on function public.set_routine_weekday(smallint, uuid, date) to authenticated;
