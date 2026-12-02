# GymStreaks 🔥
 
**Show up. Get stronger. Keep going.**
 
GymStreaks is an open-source fitness app designed to help people log workouts, track strength progression, build consistency and document their fitness journey.
 
We are building a simple, beautiful and genuinely useful fitness app through open-source collaboration.
 
**Built by vibe coders, for everyone.**
 
## Features in Version 1
 
### 🏠 Home
 
- Cumulative days trained since starting your fitness journey.
- Total days, rest days and skipped days.
- Weekly activity overview.
- Quick access to today's workout.
- Rest days never reset your progress.
### 🏋️ Workouts
 
- Create and manage personalized workout plans.
- Add custom exercises to workout routines.
- Log sets, repetitions and weights.
- View previous exercise performance while logging.
- Record rest days.
### 📈 Progress
 
- Overall strength score on a nominal 1,000-point scale across Chest, Back, Shoulder & Arms, and Legs.
- All-time strength progression chart.
- A continuously scrollable, date-wise workout diary.
- Historical bodyweight and height records.
- Exercise-specific progression charts and performance history.
- Personal records and strength improvements.
- Shareable workout summaries.
### 👤 Profile
 
- Personal information and fitness start date.
- Height, weight, age and gender.
- Workout plan management.
- Measurement units and workout reminders.
- Light and dark appearance preferences.
- Public or private fitness profile, private by default.
- Share and export workout data.
- Feedback, support and account management.
## Roadmap
 
Version 1 focuses on making workout logging and progress tracking as simple as possible.
 
Future versions may introduce:
 
- Physique photo progress tracking.
- Fitness memories and progress galleries.
- Advanced strength analytics.
- Achievement milestones.
- Additional personalization features.
## Project Structure
 
| Folder | Description | Responsibility |
|---|---|---|
| `frontend/` | React Native application built with Expo | UI, UX and analytics visualization |
| [`website/`](website/README.md) | Static React product website | Downloads, releases, contribution guide, privacy and terms |
| [`backend/`](backend/README.md) | Supabase Auth, PostgreSQL migrations and exercise catalog | Backend and database development |
 
The frontend currently uses sample data from `frontend/src/data.ts`.
 
The Supabase backend supports accounts, exercise search, routines, workout logging and history. The frontend currently runs independently of these APIs.
 
## Getting Started
 
### Prerequisites
 
- Node.js
- npm
- Expo Go on your mobile device
### Run the frontend
 
Run the following commands from the project root:
 
```bash
cd frontend
npm install
npx expo start
```
 
Scan the QR code using Expo Go or press `w` to launch the web version.

To connect to Supabase, copy `frontend/.env.example` to `frontend/.env.local` and fill in the project URL and publishable key. Without it, the app runs as a demo with sample data. [BACKEND_NEEDS.md](BACKEND_NEEDS.md) lists which backend endpoints the app uses and what it still needs.

### Local demo people

In development mode, the offline demo opens a Person A–F picker instead of onboarding. Choose a person to open Progress; use **Switch person** to return to the picker. Switching resets in-memory edits.

| Person | Sample history | Expected graph |
|---|---|---|
| A | Brand new, no workouts | Empty history, no automatic plan |
| B | First workout yesterday | Partial score, next plan suggested |
| C | One chest day and one back day | Locked until Arms and Legs are recorded |
| D | Three months, all four groups | Steady growth |
| E | One year plus today completed | Varied sets, PR differs from heaviest |
| F | One year with recovery | Plateau, setback, recovery and varied sets |

On Progress, touch or drag across the strength graph to update the main strength score for the selected date. A compact row shows the selected date on the left and “Drag to inspect” on the right. Hidden markers remain selectable; all history stays visible.

Fixtures are generated relative to the local date by `frontend/src/demoPeople.ts`. Home counts, live-workout history and Progress use the selected person's sessions. Untrained past days are treated as rest days in these fixtures. The picker is gated by `__DEV__`; release builds and signed-in account onboarding keep their existing flow. No fixture data is sent to Supabase.

### Workout files and Progress reports

Workouts can export plans as Excel (`.xlsx`), PDF, or JSON. Excel includes a plan overview and every planned set. Only JSON can be imported: choose a file or paste JSON, review the validated plans, then add them as new workouts. Existing plans and completed history are preserved. Files must use `version: 1`, stable exercise IDs, numeric kilogram loads, integer reps, and set types `normal`, `warmup`, or `drop`. See `frontend/src/exports/workoutFormat.ts` for the schema and example; the app also includes import help and a downloadable example. Files over 2 MB and unsupported exercise IDs are rejected with a format explanation.

The download button on Progress saves a PDF with the strength overview, chart, exercise scores, and workout history. On web, files download directly; on Android/iOS, use the system save/share sheet. Exercise cards show all-time working-set PRs and support search and muscle filters. Daily changes compare the exercise’s session score with its previous scored session, in points, while the logged sets remain visible.

### Run the backend

Open Docker Desktop and run `npx --yes supabase@3.4.0 start` from `backend/`. The [backend README](backend/README.md) covers prerequisites, local endpoints and how to verify the seeded exercise catalog.
 
## Contributing
 
GymStreaks is an open-source project that welcomes vibe coders.
 
You don't need years of development experience to contribute. Whether you use Codex, Claude Code, Cursor or another AI-powered development tool, you are welcome to help improve the application.
 
You can contribute through:
 
- New features.
- UI/UX improvements.
- Bug fixes.
- Performance optimizations.
- Backend development.
- Analytics and strength calculation improvements.
- Documentation and testing.
Please read [CONTRIBUTORS.md](./CONTRIBUTORS.md) before contributing.
 
## Our Philosophy
 
- Simplicity over complexity.
- Consistency over perfection.
- Progress over comparison.
- Quality over quantity.
- Community over individual ownership.
## Credits
 
Exercise photos in `frontend/assets/exercises/` come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) by yuhonas (public domain, Unlicense).
 
---
 
**Let's build something people will actually use.**


### Product website

The read-only website lives in [`website/`](website/README.md), separately from the Expo app. It uses React, TypeScript, and Vite and generates static HTML for each route. No website backend or login is required.

```bash
cd website
npm ci
npm run dev
npm run build
npm test
```

See the website README for Firebase Hosting, Hostinger DNS, release updates, and legal-content maintenance. `website/src/content.ts` holds the public links and version information.

### Android build downloads

Every push to `main` that changes `frontend/**` or the Android workflow builds a fresh APK.
Download `GymStreaks.apk` from the `latest-apk` GitHub release or the successful
**Android APK** run's artifacts. Compatible installed builds also receive OTA updates.
Builds take longer than OTA-only publishing; a superseded in-progress run is cancelled.

For a Play Store bundle, open **Actions → Android APK → Run workflow**, select
`main`, and enable **Also build a production Android App Bundle**. Download
`GymStreaks.aab` from that run's artifacts. This only builds the bundle and does
not upload or submit it to Google Play. EAS production signing credentials must
already be configured. Increase the Android version code before each new Play release.

The equivalent Expo cloud build command, from `frontend/`, is:

```sh
npx eas-cli@28.0.0 build --platform android --profile production
```
