# Gym Streaks backend

The V1 backend uses Supabase and PostgreSQL 17. The repo contains the database migrations, the starter exercise catalog, and the configuration needed to run the backend locally.

## Start locally

Install Node.js 20 or newer (with npm) and a Docker-compatible container engine. On macOS, open Docker Desktop and wait for the engine to start. From the `GymStreaks` repo root, run:

```sh
cd backend
node --version
docker info
npx --yes supabase@3.4.0 start
```

Run all Supabase commands in this guide from `backend/`. If `docker info` reports that Docker is missing, install Docker Desktop or check that its CLI is on your PATH. If it reports that it cannot connect to the Docker daemon, start Docker Desktop and try again.

On the first start, the CLI reads [the local config](supabase/config.jsonc), Docker downloads the service images, and Supabase applies [the migrations](supabase/migrations/) in order, including the required exercise catalog. Supabase then runs [`seed.sql`](supabase/seed.sql), which is reserved for optional local fixtures. Hosted databases also get the catalog when the migrations are applied. The first download can take several minutes. Local setup works without a hosted project or Supabase account.

| Local service | Address | What to use it for |
| --- | --- | --- |
| Studio | http://localhost:54323 | Browse tables, run SQL, and manage local test users. |
| Supabase API | http://127.0.0.1:54321 | Connect the app to Auth, the Data API, and Storage. |
| PostgreSQL | `127.0.0.1:54322` | Connect directly using the database URL from `status`. |
| Mailpit | http://localhost:54324 | Read local sign-up and password recovery emails. |

### Verify the database and catalog

Open Studio and select **Table Editor → public → exercises**. A fresh setup should show **143 exercises**, including Barbell Bench Press, Dumbbell Curl, and Romanian Deadlift. Routines and sessions start empty until you create them.

In **SQL Editor**, run:

```sql
select 'exercises' as table_name, count(*) as row_count from public.exercises
union all
select 'routines', count(*) from public.routines
union all
select 'workout_sessions', count(*) from public.workout_sessions;

select current_database() as database_name,
       current_user as sql_editor_role,
       current_setting('server_version') as postgres_version;
```

Studio uses a database role that can inspect the tables. To verify ownership rules, use signed-in API requests as described under [Accounts and access](#accounts-and-access).

### Connect directly to PostgreSQL

Run `npx --yes supabase@3.4.0 status` and copy the **Database URL** into your database client. The CLI configures the local credentials when it creates the stack. The URL typically has this shape:

```text
postgresql://postgres:<local-password>@127.0.0.1:54322/postgres
```

The first `postgres` is the database user and the last is the database name. Use the values printed by your own stack. An app user signs in through Supabase Auth and uses the API URL and publishable key. Keep the database URL and privileged keys out of the app and Git.

### Where local data lives

- **Docker images** contain the service software. Docker can reuse downloaded images on later starts.
- **Database data** such as test accounts, routines, and workouts lives in persistent Docker storage on your machine. The repo contains the SQL that creates and seeds the database. Docker Desktop on Mac keeps its managed data in a virtual disk.
- **File uploads** to local Supabase Storage use Docker-managed file storage. PostgreSQL keeps the bucket and object metadata, including the file path. GymStreaks currently has no upload flow or configured bucket.
- **Hosted data** lives in a separate Supabase project. Local Docker uses your own disk space and consumes no hosted Free or Pro quota. Local test records and uploads do not sync to a hosted project.

### Restart, migrate, or reset

| Command | Purpose |
| --- | --- |
| `npx --yes supabase@3.4.0 status` | Show the local URLs, keys, and database connection details. |
| `npx --yes supabase@3.4.0 stop` | Stop the stack and keep local data for the next start. |
| `npx --yes supabase@3.4.0 migration up` | Apply pending migrations to the running local database. Use this after pulling new migrations if you want to keep your test data. |
| `npx --yes supabase@3.4.0 db reset` | Recreate the local database, replay migrations, and rerun the seed. **Deletes local database data**, including test accounts and workouts. |

Restarting an existing stack keeps its database. Edits to `seed.sql` are loaded when you initialize a fresh database or reset it. Use a migration for data changes that must reach existing databases.

## Expo connection settings

When the frontend is wired to Supabase, put the following in `frontend/.env.local`:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=replace-with-local-publishable-key
```

Copy the **Publishable** key from `supabase status`. For web or the iOS simulator on the same machine, use the URL above. For a physical device, use the computer's LAN address and connect both devices to the same network. Expo exposes `EXPO_PUBLIC_*` values to the app. Keep service-role keys, secret keys, and database credentials server-side.

## Accounts and access

Local Auth supports email and password. Sign-up requires email confirmation and passwords must be at least eight characters. Confirmation and password-reset emails contain a **6-digit code** (templates in `supabase/templates/`), valid for 10 minutes, and can be resent after 30 seconds. Open Mailpit at `http://localhost:54324` to find local emails. Supabase routes these test messages to Mailpit on your machine.

The app uses Supabase Auth like this:

- Sign up: `signUp({ email, password })`, then `verifyOtp({ email, token, type: 'signup' })` with the code from the email. `resend({ type: 'signup', email })` sends a new code.
- Sign in: `signInWithPassword`. An unconfirmed email returns "Email not confirmed"; the app sends a new code and shows the code screen.
- Forgot password: `resetPasswordForEmail(email)`, then `verifyOtp({ email, token, type: 'recovery' })` and `updateUser({ password })`.
- Google: `signInWithOAuth({ provider: 'google' })` with PKCE. Redirects go to `exp://…` (Expo Go), `gymstreaks://auth/callback` (builds) or the web origin; all are in `additional_redirect_urls`. Google is configured only on the hosted project (Client ID and secret in the dashboard).

The hosted project must use the same code-based templates (Authentication → Emails), which Supabase only allows after custom SMTP is set up.

The Data API grants signed-in users read access to the catalog. Maintainers update it through Studio or SQL. Users can manage their own routines, workout history, and rest-day entries. Child records follow the access rules of their parent. Inserts into routines and rest days can omit `user_id` because PostgreSQL defaults it to the signed-in user's ID. Create sessions through `start_workout`, which sets the owner from the caller's identity.

### Smoke test with a signed-in user

1. In Studio, open **Authentication → Users** and add a local user with an email and password. Confirm the account when creating it, or use the link in Mailpit when testing sign-up through the app.
2. In an app or script with `@supabase/supabase-js`, sign in with the local API URL, publishable key from `status`, and your test credentials. Use this signed-in client for the API calls below.

   ```ts
   import { createClient } from '@supabase/supabase-js'

   const supabase = createClient('http://127.0.0.1:54321', '<local-publishable-key>')
   const { error: signInError } = await supabase.auth.signInWithPassword({
     email: '<local-test-email>',
     password: '<local-test-password>',
   })
   if (signInError) throw signInError
   ```

3. Search for `DB curl` and confirm the catalog returns Dumbbell Curl. Create a routine with that exercise and two planned sets, then call `start_workout`.
4. Set `is_completed` to `true` for one draft set and call `finish_workout`. History should show one completed set, while the routine still has two planned sets. Calling `finish_workout` again should return the same session and finish time.
5. Sign in as a second local user. Confirm that the catalog is available and that the first user's routine and session are hidden. Requests to edit, delete, or add child rows to the first user's records should leave those records unchanged.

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

## Personal routines

Create a row in `routines` with its name and a positive `position`; `user_id` defaults to the signed-in user. Add rows to `routine_exercises` with the routine ID, a catalog `exercise_id`, and a positive position. Add the planned sets to `routine_sets` with a positive position and `target_reps`. Set `target_weight_kg` to `null` for bodyweight exercises. These tables support normal authenticated Data API create, read, update, and delete operations, protected by row-level security.

To reorder all of a user's routines, call `reorder_routines` with their routine IDs in the desired order. To reorder the exercises in one routine, call `reorder_routine_exercises` with the routine ID and its exercise-row IDs in the desired order. Each call validates that the supplied IDs are exactly the rows the user owns in that list and updates their positions atomically.

`routine_weekdays` optionally assigns one routine per weekday. Weekday numbers follow ISO numbering: Monday is 1 and Sunday is 7. Use `set_routine_weekday` to assign, change, or clear a day; pass the user's local date so calendar history records when the change took effect. Pass `null` for `target_routine_id` to clear that weekday. `routine_weekday_history` preserves earlier assignments so changing a schedule does not relabel past dates. A routine can be started on any date whether or not it is assigned to that weekday. Deleting a routine removes its planned exercises, sets, and current weekday assignments. Completed sessions keep their saved name and exercise/set snapshots, while their `routine_id` is set to `null`.

If a weekday change is older than the last recorded change for that weekday, the API rejects it. Refresh the current assignment before submitting again.

## Workout drafts and completion

Start a saved routine as a draft with the signed-in client:

```ts
const { data: sessionId, error } = await supabase.rpc('start_workout', {
  target_routine_id: routineId,
  workout_local_date: '2026-11-28', // user's local calendar date
})
```

This creates a draft session and copies the routine's name, exercise order, and target sets into the workout. It does not change the routine. Save the returned ID and fetch unfinished sessions (`finished_at IS NULL`) on app launch to offer resume or discard. The client can edit draft session exercises and sets through the Data API, including replacing an exercise with another catalog ID, changing reps or weight, toggling `is_completed`, and adding or deleting rows. A `null` weight represents bodyweight. Session child rows remain readable after completion but become read-only through the Data API.

Finish a draft by calling `finish_workout` with its session ID. It requires at least one checked set, removes unchecked sets and empty exercises from the saved history, and sets `finished_at`. The operation is transactional. Repeating it for an already finished session returns the existing session without changing its completion time. Discard an unfinished draft by deleting its `workout_sessions` row; its draft exercises and sets cascade-delete with it.

The discard request can only delete unfinished sessions. Request the deleted ID in the response and refresh the workout if no row was deleted. If a draft edit returns PostgreSQL error `55P03`, refresh the session before retrying so the client can detect whether the workout already finished.

To show the most recent completed sets for an exercise, call `get_previous_exercise_sets` with its stable catalog ID. It returns the last completed session's date, workout name, and sets, in set order.

## Workout history and progress

Fetch paginated completed sessions and their set snapshots with the Data API. `range` is zero-based and inclusive:

```ts
const { data, error } = await supabase
  .from('workout_sessions')
  .select('id, workout_name, routine_id, started_at, finished_at, local_date, workout_session_exercises(id, exercise_id, position, workout_sets(position, reps, weight_kg))')
  .not('finished_at', 'is', null)
  .order('local_date', { ascending: false })
  .order('finished_at', { ascending: false })
  .range(0, 19)
```

Call `get_workout_calendar` with inclusive start/end dates and the user's current local date. It returns one row per date with the completed session count, rest-day flag, assigned routine ID, and a status: `trained`, `rest`, `scheduled`, `skipped`, or `none`. Multiple sessions on one date count as one training day for streak/calendar activity. After migration `20261202000200_infer_past_rest_days.sql`, past dates from the first recorded workout/rest day with no completed workout are inferred as `rest`, including previously skipped scheduled days. Today stays open unless explicitly logged. Completed workouts take priority over rest.

Mark a rest day by inserting its local date into `rest_days`; undo it by deleting that user's date. The composite primary key prevents duplicate rest-day entries. Call `get_exercise_progress` with a catalog ID and optional inclusive date bounds to get the highest logged weight per local date. Bodyweight sets have no weight and do not create a weight progress point.

## Profile, stats and account

- `account_preferences` (one row per user, upsert it): `display_name`, `gender`, `date_of_birth`, `height_cm`, `weight_kg`, `weight_unit` (`kg`/`lb`), `height_unit` (`cm`/`ft`), `experience`, `rest_seconds`, `onboarding_completed`. Weight and height are stored in kg and cm; the unit columns only control display.
- `body_measurements (local_date, weight_kg, height_cm)`: bodyweight history, one row per user and day.
- `get_profile_stats(today_local_date)`: all-time `training_days`, `rest_days`, `current_streak`, `best_streak` and `first_local_date`. A streak counts consecutive days with a workout or rest day and is current if the last one was today or yesterday.
- `delete_workout(target_session_id)`: deletes one of the caller's sessions, including completed ones ("Undo today").
- `delete_account()`: deletes the caller's Auth user; their data cascades.

## Plans and live workouts used by the app

- `save_routine_plan(target_routine_id, routine_name, routine_auto_rest, plan)` creates or replaces a routine in one transaction. Pass a client-generated UUID so retries can't duplicate it. `plan` is `[{ exercise_id, sets: [{ reps, weight_kg, type }] }]` where `type` is `normal`, `warmup` or `drop`.
- `start_workout_plan(target_routine_id, workout_local_date, target_session_id)` starts a draft from the plan (including set types) with a client-generated session ID; repeating the call returns the same draft.
- `save_workout_draft(target_session_id, draft, complete)` replaces the draft's exercises and sets with `[{ exercise_id, sets: [{ reps, weight_kg, type, done, duration_seconds }] }]`. The app calls it while you train so a workout survives the app closing, and with `complete = true` to finish (it calls `finish_workout`).
- Only one workout can be **completed** per user and local date. Finishing a second one fails with "only one workout per day can be completed". Days that already had several workouts before this rule are left as they are.
- `plank` (reps are seconds held) and `sled-push` are in the catalog.

## Strength Engine (scores)

Formula and benchmarks: `/STRENGTH_ENGINE.md` and `/gymstreaks_benchmarks.csv`. After editing the CSV, run `node scripts/generate-strength-benchmarks.mjs <new-version>`, add a migration that inserts the generated `supabase/seed-data/strength_benchmarks.sql`, and bump `strength_versions()`.

- `strength_benchmarks (benchmark_version, exercise_id, …)`: the CSV, versioned. Read-only for users.
- `exercise_scores (session_id, exercise_id, …)`: one row per exercise per finished workout. It holds the score, its parts (estimated 1RM, normalized performance, qualifying sets, multiplier), a profile snapshot (bodyweight on the day, sex, age, which fields used defaults), and the benchmark and formula versions. Users can read their own rows; only the database writes them.
- Scores are written by a trigger when a workout is finished (the same transaction as `finish_workout`) and deleted with the workout. Warm-ups and unfinished sets are ignored, and unrated exercises get no row.
- `get_strength_overview(today_local_date, allow_experimental default true)` returns everything the Progress shows in one call:
  - the overall score (1,000 scale), category scores and coverage
  - each exercise's current score (median of its last up-to-three sessions)
  - the overall score as of every training date
  - per-session scores

  The app passes `allow_experimental = true` and labels the result **Preview**, because no benchmark row is approved for the overall score yet.
- `recompute_strength_scores()` re-scores the caller's workouts. The app calls it when sex or date of birth changes.

### Tuning scores: the scoring lab

`node scripts/scoring-lab.mjs` opens a local page (http://localhost:4400) listing every benchmark exercise with three tunable columns from the CSV:

- **Tag** (`category`): chest, back, arms, legs, core or cardio. Chest/Back/Arms/Legs make up the overall score; core and cardio are tags only. The scoring group (`movement_candidate`) is derived from the tag.
- **Priority** (1–5, default 3): each group score is a priority-weighted average, so a priority-5 exercise counts five times as much as a priority-1 one.
- **Difficulty** (0.5–2, default 1): how hard the exercise is. The 15/50/85 anchor weights are divided by it, so a higher value gives more points for the same lift (1.10 ≈ 10% less weight needed; 0.90 needs more).

The page shows the lift that earns 15/50/85 points for a test profile and scores test lifts live with the app's own engine. **Save** writes the CSV and regenerates `frontend/src/strength/benchmarks.json` and `supabase/seed-data/strength_benchmarks.sql`. To ship a change: commit and push (the app picks it up as an over-the-air update), then run `supabase/seed-data/strength_benchmarks.sql` on the hosted database. It upserts the benchmarks and calls `recompute_all_strength_scores()` (service role only), which re-scores every finished workout.

Test lifts and the test profile are kept in `scripts/scoring-lab/.lab-state.json`, which is git-ignored so personal numbers stay out of the repo.

**Hosted copy:** the lab is also published to GitHub Pages (https://nayakpenguin.github.io/GymStreaks/) by `.github/workflows/scoring-lab-pages.yml` whenever the CSV, the engine or the lab changes. It works the same way, except that edits and test lifts stay in that browser, and **Download CSV** gives the updated `gymstreaks_benchmarks.csv`. To ship it, replace the CSV in the repo root, run `node scripts/generate-strength-benchmarks.mjs v1`, and follow the steps above. To build it locally, run `node scripts/build-scoring-lab.mjs` (output in `dist/scoring-lab`).

## How the data is organized

- `exercises` holds the project-managed catalog. Exercise IDs are stable slugs. Retire an exercise with `is_active` to preserve existing references.
- `routines`, `routine_exercises`, and `routine_sets` hold the plan, with ordered exercises and a reps and weight target for each set.
- `routine_weekdays` and `routine_weekday_history` hold current and historical weekday assignments.
- `workout_sessions`, `workout_session_exercises`, and `workout_sets` hold drafts and completed workouts separately from routine targets. Each session keeps its workout name and local date. Removing a routine clears its link from the session and preserves the completed sets.
- `rest_days` records explicit rest days by user and local date. Historical missing days are inferred as rest when reading calendar/stats; no synthetic rows or cron job are needed.
- `account_preferences` and `body_measurements` hold the profile and bodyweight history.

Weights are stored in kilograms. A missing weight represents a bodyweight set or an unset routine target. A logged workout stores the local date separately from its timestamps so calendar queries can use the date recorded at the time.

### Strength body groups (December 2026)

Apply pending local migrations with `npx --yes supabase@3.4.0 migration up` from `backend/`. Migration `20261201000100_strength_body_groups.sql` updates primary-group assignments and both strength overview RPCs while preserving workout data and individual exercise scores. Overall strength equally weights Chest, Back, Shoulder & Arms, and Legs. The score and graph require at least one eligible scored exercise in all four groups; historical incomplete scores stay null. The benchmark CSV and generated seed use the same groups. Existing experimental eligibility settings remain in effect.
