# Backend needs from the frontend

This lists how the Expo app (`frontend/`) uses the Supabase backend today, and what it still needs. Nothing in `backend/` was changed. The newest items are at the top of each list.

## How to connect the app

Create `frontend/.env.local` (git-ignored; see `frontend/.env.example`):

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co   # or http://127.0.0.1:54321 for local
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Without these values the app runs as a demo with sample data. With them, the app shows **Create account / Sign in → onboarding → the app**, and every screen below reads and writes the backend.

## What the app already uses

All of these are documented in `backend/README.md`. The code is in `frontend/src/lib/api.ts`.

| App feature | Backend endpoint |
| --- | --- |
| Sign up, sign in, sign out, forgot password | Supabase Auth `signUp`, `signInWithPassword`, `signOut`, `resetPasswordForEmail` |
| Exercise library (all 143 catalog exercises; 42 of them use the app's bundled photos) | `exercises` table (select) |
| Workouts tab: list, create, rename, edit exercises and sets, reorder exercises | `routines`, `routine_exercises`, `routine_sets` (insert / update / delete) |
| Delete a workout (trash button on the card or in the editor) | `routines` delete. Finished sessions stay in the Journal because `workout_sessions.routine_id` is `on delete set null` |
| Edit workout during a live workout | Same routine saves as above (the edit changes the saved plan) |
| Finish a workout | `start_workout` → replace draft rows in `workout_session_exercises` / `workout_sets` → `finish_workout` (draft is deleted if anything fails) |
| Journal, "Last time" numbers, Strength Score, exercise progress | `workout_sessions` history query with nested exercises and sets |
| Home: days trained, rest days, skipped days, this-week strip, today's status | `get_workout_calendar` (last 365 days) |
| Mark rest day / undo rest day | `rest_days` insert / delete |

`get_previous_exercise_sets` and `get_exercise_progress` aren't called yet. The app works out the same numbers from the history it already loads, so it needs one request instead of one per exercise.

### App exercise IDs → catalog IDs

The app keeps short IDs for the 44 exercises it has photos for and maps them to catalog IDs in `frontend/src/lib/catalog.ts` (e.g. `bench` → `barbell-bench-press`). Catalog-only exercises use the catalog ID directly.

## Found on the hosted project but not in the repo

The hosted project (`GymStreaks`) has objects that aren't in `backend/supabase/migrations`, so the app doesn't use them yet:

- `account_preferences` table (`display_name`, `weekly_goal`, `weight_kg`, `height_cm`, `age_years`, `gender`, `onboarding_completed`). Its Data API access is **disabled**.
- RPCs: `complete_onboarding(starter_key, starter_name, starter_plan jsonb)`, `save_routine_plan(target_routine_id, routine_name, routine_auto_rest, plan jsonb)`, `save_workout_draft(target_session_id, draft jsonb, complete)`, `start_workout_plan(target_routine_id, workout_local_date, target_session_id)`.

**Ask:** commit their migrations, document the JSON shapes in the README, and enable API access for `account_preferences`. These match what the app needs below, so the app can switch to them.

## What the app still needs

### Needed now (the app works around these)

1. **Resume a workout in progress.** A live workout (logged sets, kg/reps changes, timers) only lives in the phone's memory until Finish. If the app is closed or crashes mid-workout, it's lost. The hosted `start_workout_plan` + `save_workout_draft(target_session_id, draft jsonb, complete)` look like they cover this: start a draft when the workout starts, save it after each set, and load any open draft on launch. Please commit them and document the `draft` JSON shape. The live workout can also be edited mid-way now ("Edit workout"), so the draft must allow exercises and sets to be added, removed and reordered.
2. **Profile storage.** Onboarding asks for name, gender, age, height, weight, goal, experience and days per week. Today these are saved in the Auth user's `user_metadata` (`display_name`, `gender`, `age_years`, `height_cm`, `weight_kg`, `goal`, `experience`, `weekly_goal`, `onboarding_completed`). Please expose `account_preferences` (add `goal` and `experience` columns) or a `complete_onboarding` RPC, and the app will move over.
3. **Set types.** The app has Normal, Warm-up (W) and Drop (D) sets. `routine_sets` and `workout_sets` have no type, so warm-up and drop sets come back as normal sets after a reload. Add `set_type text check (set_type in ('normal','warmup','drop')) default 'normal'` to both, and exclude warm-ups from volume and progress.
4. **Undo a finished workout.** "Undo today" can't remove a finished workout because only drafts can be deleted. Add an RPC like `delete_workout(session_id)` (owner-only, for today's or recent sessions). This matters more now: the app allows **one workout per day**, and to start a different workout you first undo today's. Until this exists, a signed-in user who finished a workout can't switch to another one that day. Ideally the backend also enforces one completed session per `local_date` (for example a unique index on `(user_id, local_date)` where `status = 'completed'`).
5. **Routine settings.** Each workout has an optional "Auto rest timer" switch, and there's one shared rest time (default 90 s). Add `routines.auto_rest boolean default false`, plus a per-user `rest_seconds` (for example in `account_preferences`). `save_routine_plan(…, routine_auto_rest, …)` on the hosted project looks like it covers the first part.
6. **Missing catalog exercises.** `plank` (time-based, seconds) and `sled push`. The app hides them from search while signed in.
7. **All-time stats and current streak.** `get_workout_calendar` is limited to 366 days, so "days trained since you started" is capped at one year. Add an endpoint such as `get_profile_stats()` returning all-time training days, rest days, skipped days and the current streak.

### Nice to have next

8. **Bodyweight history.** A `body_measurements (local_date, weight_kg, height_cm)` table, so the Journal can show bodyweight per day and the Strength Score can use the weight at the time.
9. **Set durations.** The set timer records how long each set took. Add an optional `workout_sets.duration_seconds`. This also covers time-based exercises like plank.
10. **Today's plan.** The planned workout for today is kept on the phone. `routine_weekdays` / `set_routine_weekday` could back a weekly schedule. The frontend will wire this up when the schedule screen exists.
11. **Account deletion.** "Delete Account" needs an RPC or Edge Function, since clients can't delete Auth users themselves.
12. **Exercise media.** The catalog has no images or how-to steps. The app bundles public-domain photos and steps for its 44 exercises only. Optional `image_url` and `instructions` columns would cover the rest.

### Hosted project settings (dashboard, not migrations)

13. **Auth redirect URLs.** Add the app's deep link or URL for email confirmation and password reset (Auth → URL Configuration). Until then, confirmation links open the default Site URL.
14. **Email sending.** The built-in email service is heavily rate-limited (sign-up returned "email rate limit exceeded" during testing). Configure custom SMTP before inviting real users.
15. **Later:** profile visibility and sharing (public profile pages) and workout reminders (push notifications).

## How this was tested

Against the local stack (`npx supabase@3.4.0 start` in `backend/`) with a local test account:

- sign in
- onboarding saves the profile and creates 5 starter routines
- editing a routine saves within a second
- finishing a workout creates a completed session
- Home and Journal refresh from `get_workout_calendar` and the history query

The hosted project wasn't written to during testing.
