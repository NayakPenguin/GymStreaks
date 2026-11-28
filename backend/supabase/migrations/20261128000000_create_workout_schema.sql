create table public.exercises (
    id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    name text not null check (btrim(name) <> ''),
    equipment text not null check (btrim(equipment) <> ''),
    muscle_groups text[] not null check (cardinality(muscle_groups) > 0),
    aliases text[] not null default '{}',
    tags text[] not null default '{}',
    is_active boolean not null default true
);

create table public.routines (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    name text not null check (btrim(name) <> ''),
    position smallint not null check (position > 0),
    created_at timestamptz not null default now(),
    unique (user_id, id),
    unique (user_id, position) deferrable initially immediate
);

create table public.routine_exercises (
    id uuid primary key default gen_random_uuid(),
    routine_id uuid not null references public.routines (id) on delete cascade,
    exercise_id text not null references public.exercises (id),
    position smallint not null check (position > 0),
    unique (routine_id, position) deferrable initially immediate
);

create table public.routine_sets (
    routine_exercise_id uuid not null references public.routine_exercises (id) on delete cascade,
    position smallint not null check (position > 0),
    target_reps smallint not null check (target_reps > 0),
    target_weight_kg numeric(7, 3) check (target_weight_kg between 0 and 9999.999),
    primary key (routine_exercise_id, position)
);

create table public.workout_sessions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade,
    routine_id uuid,
    workout_name text not null check (btrim(workout_name) <> ''),
    started_at timestamptz not null,
    finished_at timestamptz not null check (finished_at >= started_at),
    local_date date not null,
    foreign key (user_id, routine_id) references public.routines (user_id, id)
        on delete set null (routine_id)
);

create table public.workout_session_exercises (
    id uuid primary key default gen_random_uuid(),
    session_id uuid not null references public.workout_sessions (id) on delete cascade,
    exercise_id text not null references public.exercises (id),
    position smallint not null check (position > 0),
    unique (session_id, position)
);

create table public.workout_sets (
    session_exercise_id uuid not null references public.workout_session_exercises (id) on delete cascade,
    position smallint not null check (position > 0),
    reps smallint not null check (reps > 0),
    weight_kg numeric(7, 3) check (weight_kg between 0 and 9999.999),
    primary key (session_exercise_id, position)
);

create table public.rest_days (
    user_id uuid not null references auth.users (id) on delete cascade,
    local_date date not null,
    created_at timestamptz not null default now(),
    primary key (user_id, local_date)
);

create index workout_sessions_user_date_idx
    on public.workout_sessions (user_id, local_date desc, finished_at desc);

create index workout_sessions_routine_idx
    on public.workout_sessions (user_id, routine_id) where routine_id is not null;

create index workout_session_exercises_exercise_idx
    on public.workout_session_exercises (exercise_id, session_id);

-- Task 2 grants API access and adds ownership policies. Until then use Studio or SQL for inspection.
alter table public.exercises enable row level security;
alter table public.routines enable row level security;
alter table public.routine_exercises enable row level security;
alter table public.routine_sets enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_session_exercises enable row level security;
alter table public.workout_sets enable row level security;
alter table public.rest_days enable row level security;

revoke all on table
    public.exercises,
    public.routines,
    public.routine_exercises,
    public.routine_sets,
    public.workout_sessions,
    public.workout_session_exercises,
    public.workout_sets,
    public.rest_days
from public, anon, authenticated;
