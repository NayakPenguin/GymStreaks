# Backend maintenance

These instructions apply to `backend/`. For local setup, connection details, and API examples, see [README.md](README.md).

## Supabase and migrations

- Run local Supabase commands from `backend/` with the CLI version documented in the README. Keep `supabase/config.jsonc`, the migrations, and the seed usable with PostgreSQL 17.
- Add a new migration under `supabase/migrations/` for changes to an applied schema, required reference data, policies, or RPCs. Follow the existing timestamp and descriptive filename convention. Preserve existing user data when upgrading.
- Keep `supabase/seed.sql` for the starter exercise catalog used by fresh local databases. Keep existing exercise IDs stable. Retire catalog entries with `is_active` to preserve routine and workout references. When a catalog change must reach an existing database, add a data migration as well.
- Keep database credentials and privileged keys out of Git and the app. Target local Supabase by default. Confirm the target before running a reset or applying migrations to a hosted project.

## Access and workout behavior

- Enable row level security on tables exposed through the Data API and grant only the operations each role needs. Keep user data scoped to the signed-in owner, including child rows.
- Prefer invoker permissions for RPCs. When an RPC needs definer permissions, check the caller's identity and ownership explicitly, use an empty search path with qualified object names, and restrict execution to the intended roles.
- Keep routine targets separate from session sets. Preserve completed history when routines or schedules change. Keep workout completion transactional and safe to retry.
- For changes that affect migrations, access, or workout behavior, verify the relevant workflow locally. For ownership checks, use two signed-in accounts and the publishable key. Use a disposable database for a clean migration and seed replay when needed.
- Update the README when setup, local storage behavior, API inputs, or expected results change.
