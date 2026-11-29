# Backend needs from the frontend

How the Expo app (`frontend/`) uses the Supabase backend (`backend/`), what was added for it, and what's still open. Endpoint details are in `backend/README.md`.

## How to connect the app

Create `frontend/.env.local` (git-ignored; see `frontend/.env.example`):

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co   # or http://127.0.0.1:54321 for local
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Without these values the app runs as a demo with sample data.

## What the app uses

| App feature | Backend |
| --- | --- |
| Create account (email + password, then a 6-digit code), sign in, forgot password (code + new password), sign out | Supabase Auth: `signUp`, `verifyOtp`, `resend`, `signInWithPassword`, `resetPasswordForEmail`, `updateUser`, `signOut` |
| Continue with Google (shown only when Google is switched on) | `signInWithOAuth` (PKCE) + `exchangeCodeForSession` |
| Onboarding and Profile: name, gender, date of birth, height, weight, kg/lb and cm/ft, experience, rest time | `account_preferences`, `body_measurements` |
| Exercise library | `exercises` (now includes `plank` and `sled-push`) |
| Workouts: create, edit, reorder, set types, auto rest, delete | `save_routine_plan`, `routines` |
| Live workout, saved as you go and resumed after the app closes | `start_workout_plan`, `save_workout_draft` |
| Finish workout (one per day) | `save_workout_draft(…, complete => true)` |
| Undo today (workout or rest day) | `delete_workout`, `rest_days` |
| Home and Profile numbers | `get_profile_stats` (all time), `get_workout_calendar` (this week, skipped days) |
| Journal and history | `workout_sessions` with nested exercises and sets (set types included); bodyweight per day from `body_measurements` |
| Delete account | `delete_account` |

## Done in this round

- **Recovered hosted-only migrations.** `20261128000800`–`20261128001000` had been applied to the hosted project but were never committed. They're now in `backend/supabase/migrations/`, copied from the hosted migration history.
- **New migration `20261128001100_add_profile_stats_and_account_tools`**, applied to local and hosted:
  - profile columns
  - `body_measurements`
  - set durations
  - one completed workout per day (enforced by a trigger, so older duplicate days stay)
  - `delete_workout`, `get_profile_stats`, `delete_account`
  - plank and sled push
- **Hosted Auth settings:**
  - 6-digit email codes, valid for 10 minutes
  - minimum password length 8 (matches the app)
  - redirect URLs `gymstreaks://**`, `exp://**`, `http://localhost:8081/**`
- **Local config:** code-based email templates, redirect URLs and a 30-second resend interval in `backend/supabase/config.jsonc`.

Tested locally with two accounts:
- sign-up codes, wrong codes, duplicate sign-up
- profile, plans with set types
- draft save, resume and finish
- second finish on the same day blocked
- undo, stats, ownership between accounts, password reset, account deletion

## Still needed

### Live on hosted now

- **Email via Resend SMTP.**
  - Domain `gymstreaks.com` verified in Resend (DKIM, SPF and DMARC records on Hostinger); sender `no-reply@gymstreaks.com`, sending-only API key.
  - Codes reach any address (tested with a non-Resend address).
  - Email limit 100 per hour; resend allowed every 30 seconds per user.
- **Code-based templates.** "Confirm sign up" and "Reset password" now send a 6-digit code. Tested: a reset email was delivered.
- **Google sign-in.**
  - Google Cloud project `gymstreaks-516118`, Web OAuth client, enabled in Supabase.
  - Tested on web: signed in and landed on onboarding.

### Open

1. **Publish the Google consent screen.** It's in Testing mode, so only test users can sign in (Google Auth Platform → Audience → Test users, up to 100). Publishing needs a homepage, privacy policy and terms URLs on the Branding page, which needs the website. Google's screen also shows the Supabase project address rather than "GymStreaks"; a custom auth domain fixes that.
2. **Google sign-in in Expo Go.** Supabase refuses redirects to IP addresses, and Expo Go on Wi-Fi uses one (`exp://192.168.x.x:8081`).
   - **iOS:** the app sends `exp://localhost:…` instead, because the sign-in sheet returns on any `exp://` address.
   - **Android Expo Go:** start Expo with `npx expo start --tunnel`, so the address has a hostname.
   - **App builds:** use `gymstreaks://`, which is allowed, so they aren't affected.

### Nice to have next

3. **Today's plan.** The planned workout for today is kept on the phone. `routine_weekdays` / `set_routine_weekday` could back a weekly schedule once that screen exists.
4. **Exercise media.** The catalog has no images or how-to steps. The app bundles photos and steps for its 44 exercises only. Optional `image_url` and `instructions` columns would cover the rest.
5. **Lift weights in pounds.** Bodyweight and height follow the kg/lb and cm/ft setting. Weights on sets are still entered in kg.
6. **Later:** profile visibility and sharing (public profile pages) and workout reminders (push notifications).
