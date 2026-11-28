# GymStreaks
An open-source fitness app to plan workouts, track strength progression, build consistency, and document your fitness journey through a shareable photo journal.

## Project structure

| Folder | What it is | Who works on it |
|---|---|---|
| `frontend/` | The React Native (Expo) app: screens, UI and, later, the analytics views. | Front end + analytics |
| `backend/` | API and database. Not created yet. | Backend + DB |

Keep changes inside your own folder so the two sides don't collide. Today the front end runs on sample data (`frontend/src/data.ts`); it will switch to the backend's API once that exists.

## Run the front end

```bash
cd frontend
npm install
npx expo start
```

Scan the QR code with Expo Go (sign in to Expo on both your computer and phone), or press `w` to open it in the browser.

## Credits

Exercise photos in `frontend/assets/exercises/` come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) by yuhonas (public domain, Unlicense).
