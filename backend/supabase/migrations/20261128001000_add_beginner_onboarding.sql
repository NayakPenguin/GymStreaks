-- Applied to the hosted project before it was committed; recovered from supabase_migrations.schema_migrations.
alter table public.account_preferences
    add column onboarding_completed boolean not null default false;

-- Accounts that already log workouts or maintain plans can open the guide from Workouts.
insert into public.account_preferences (user_id, onboarding_completed)
select user_id, true
from (
    select user_id from public.routines
    union
    select user_id from public.workout_sessions
) as active_accounts
on conflict (user_id) do update set onboarding_completed = true;

-- Install a starter routine and mark onboarding complete in the same transaction.
-- A stable ID keeps retries and visits from other devices from duplicating or overwriting a plan.
create function public.complete_onboarding(
    starter_key text default null,
    starter_name text default null,
    starter_plan jsonb default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
    owner_id uuid := auth.uid();
    saved_id uuid;
begin
    if owner_id is null then
        raise exception 'sign-in is required';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 0));
    if starter_key is not null then
        if starter_key not in ('home-basics', 'gym-basics') or starter_name is null
            or starter_plan is null or jsonb_typeof(starter_plan) <> 'array'
            or jsonb_array_length(starter_plan) = 0 then
            raise exception 'invalid starter workout';
        end if;
        saved_id := pg_catalog.md5(owner_id::text || ':starter:' || starter_key)::uuid;
        if not exists (select 1 from public.routines where id = saved_id and user_id = owner_id) then
            perform public.save_routine_plan(saved_id, starter_name, false, starter_plan);
        end if;
    end if;

    insert into public.account_preferences (user_id, onboarding_completed)
    values (owner_id, true)
    on conflict (user_id) do update set onboarding_completed = true;
    return saved_id;
end;
$$;

revoke execute on function public.complete_onboarding(text, text, jsonb) from public, anon;

grant execute on function public.complete_onboarding(text, text, jsonb) to authenticated;
