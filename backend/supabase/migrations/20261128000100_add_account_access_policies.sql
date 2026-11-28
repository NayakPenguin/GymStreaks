alter table public.routines alter column user_id set default auth.uid();
alter table public.workout_sessions alter column user_id set default auth.uid();
alter table public.rest_days alter column user_id set default auth.uid();

grant select on public.exercises to authenticated;
grant select, insert, update, delete on table
    public.routines,
    public.routine_exercises,
    public.routine_sets,
    public.workout_sessions,
    public.workout_session_exercises,
    public.workout_sets,
    public.rest_days
to authenticated;

create policy read_exercise_catalog
    on public.exercises for select to authenticated
    using (true);

-- For ALL policies, PostgreSQL uses USING as WITH CHECK when WITH CHECK is omitted.
-- Child rows are accessible when the parent is visible through its own policy.
create policy manage_own_routines
    on public.routines for all to authenticated
    using (user_id = (select auth.uid()));

create policy manage_own_workout_sessions
    on public.workout_sessions for all to authenticated
    using (user_id = (select auth.uid()));

create policy manage_own_rest_days
    on public.rest_days for all to authenticated
    using (user_id = (select auth.uid()));

create policy manage_own_routine_exercises
    on public.routine_exercises for all to authenticated
    using (exists (select 1 from public.routines where id = routine_exercises.routine_id));

create policy manage_own_routine_sets
    on public.routine_sets for all to authenticated
    using (exists (select 1 from public.routine_exercises where id = routine_sets.routine_exercise_id));

create policy manage_own_workout_session_exercises
    on public.workout_session_exercises for all to authenticated
    using (exists (select 1 from public.workout_sessions where id = workout_session_exercises.session_id));

create policy manage_own_workout_sets
    on public.workout_sets for all to authenticated
    using (exists (select 1 from public.workout_session_exercises where id = workout_sets.session_exercise_id));
