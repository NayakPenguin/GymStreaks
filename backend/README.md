# Gym Streaks backend

The V1 backend uses Supabase and PostgreSQL 17. The first migration creates the exercise catalog, routine targets, completed workouts, and rest days. The seed file loads the starter exercise catalog.

## Start locally

Use Node.js 20 or newer and a running Docker-compatible container engine. From the repo root, run:

```sh
cd backend
npx --yes supabase@3.4.0 start
```

The first start downloads the local services, applies the SQL migrations in `supabase/migrations/`, and loads `supabase/seed.sql`. A hosted Supabase project or account is unnecessary for this workflow.

Open Supabase Studio at `http://localhost:54323`. In its SQL Editor, confirm that the catalog is present:

```sql
select id, name, equipment
from public.exercises
order by name;
```

Expect entries such as Barbell Bench Press, Dumbbell Curl, and Romanian Deadlift.

Run these commands from `backend/` to manage the local stack:

| Command | Purpose |
| --- | --- |
| `npx --yes supabase@3.4.0 status` | Show the local URLs and keys. |
| `npx --yes supabase@3.4.0 migration up` | Apply pending migrations to the running local database. |
| `npx --yes supabase@3.4.0 db reset` | Recreate the local database and replay migrations and seed data. This deletes local data. |
| `npx --yes supabase@3.4.0 stop` | Stop the stack and keep the local data. |

## Expo connection settings

When the frontend is wired to Supabase, put the following in `frontend/.env.local`:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=replace-with-local-publishable-key
```

Copy the **Publishable** key from `supabase status`. For web or the iOS simulator on the same machine, use the URL above. For a physical device, use the computer's LAN address and connect both devices to the same network. Expo exposes `EXPO_PUBLIC_*` values to the app. Keep service-role keys, secret keys, and database credentials server-side.

## Accounts and access

Local Auth supports email and password. Sign-up requires email confirmation and passwords must be at least eight characters. Open Mailpit at `http://localhost:54324` to find local confirmation and password recovery emails. Supabase routes these test messages to Mailpit on your machine.

When wiring the app, use Supabase Auth's `signUp`, `signInWithPassword`, and `signOut`. For recovery, request a link with `resetPasswordForEmail`, establish the recovery session from the link, and call `updateUser` with the new password. The local configuration allows a web recovery callback at `http://localhost:8081/reset-password`; configure the actual app URL or deep link when integrating the corresponding screen.

The Data API grants signed-in users read access to the catalog. Maintainers update it through Studio or SQL. Users can manage their own routines, workout history, and rest-day entries. Child records follow the access rules of their parent. Inserts into routines, workout sessions, and rest days can omit `user_id` because PostgreSQL defaults it to the signed-in user's ID.

To check access locally, create and confirm two accounts. Using each account's session, check that both can read the catalog and that the second account cannot read, edit, delete, or attach records to the first account's data. Use the publishable key for these checks so the policies apply.

Before sending email to real users, configure the hosted project's production redirect URLs and a custom SMTP provider in the Supabase dashboard.

## Search exercises

Use the signed-in Supabase client to call `search_exercises`. Use the returned `id` when adding an exercise to a routine or workout.

```ts
const { data, error } = await supabase.rpc('search_exercises', {
  search_query: 'DB curl',
  muscle_group: 'biceps',
  equipment_filter: 'dumbbell',
  result_limit: 30,
  result_offset: 0,
})
```

All arguments are optional. A blank search lists active exercises by name. A query ranks exact names, exact aliases, name or alias prefixes, keyword matches, and typo matches in that order. Keyword search includes names, aliases, muscles, equipment, and tags. Filters use the catalog's full muscle and equipment labels, ignore case, and combine when both are set. A search without matches returns an empty array.

The default page size is 30. The function clamps it to 1–100 and treats negative offsets as zero. Keep the same query and filters between pages to preserve the ordering.

## How the data is organized

- `exercises` holds the project-managed catalog. Exercise IDs are stable slugs. Retire an exercise with `is_active` to preserve existing references.
- `routines`, `routine_exercises`, and `routine_sets` hold the plan, with ordered exercises and a reps and weight target for each set.
- `workout_sessions`, `workout_session_exercises`, and `workout_sets` hold completed work separately. Each session keeps its workout name and local date. Removing a routine clears its link from the session and preserves the completed sets.
- `rest_days` records explicit rest days by user and local date.

Weights are stored in kilograms. A missing weight represents a bodyweight set or an unset routine target. A logged workout stores the local date separately from its timestamps so calendar queries can use the date recorded at the time.
