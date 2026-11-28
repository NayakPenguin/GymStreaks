-- Applied to the hosted project before it was committed; recovered from supabase_migrations.schema_migrations.
create table public.account_preferences (
    user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
    display_name text check (display_name is null or (char_length(display_name) <= 80 and btrim(display_name) <> '')),
    weekly_goal smallint check (weekly_goal between 1 and 7),
    weight_kg numeric(5, 2) check (weight_kg > 0 and weight_kg <= 300),
    height_cm smallint check (height_cm between 1 and 250),
    age_years smallint check (age_years between 1 and 120),
    gender text check (gender in ('Male', 'Female', 'Other'))
);

alter table public.account_preferences enable row level security;

revoke all on table public.account_preferences from public, anon, authenticated;

grant select, insert, update on table public.account_preferences to authenticated;

create policy manage_own_account_preferences
    on public.account_preferences for all to authenticated
    using (user_id = (select auth.uid()))
    with check (user_id = (select auth.uid()));
