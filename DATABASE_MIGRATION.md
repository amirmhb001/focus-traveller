# Database changes
**None of these scripts has been run or tested against a database.**

| File | Status | What it does |
|---|---|---|
| supabase/migrations/001_profiles_admin.sql | NOT RUN | `public.profiles` (own-row security), `private.admins`, `admin_list_users()` |
| supabase/migrations/002_admin_dashboard.sql | NOT RUN | row security on `private.admins`, `am_i_admin()`, `admin_user_stats()` |
| supabase/rollback.sql | NOT RUN | removes only the above |

- `profiles`: user id, optional display name, created date. A user can read and write only their own row.
  The app creates the row after sign-in and ignores the error if the table does not exist.
- Email, phone, registration method and date, last sign-in and status are read live from Supabase Auth, not copied.
- No sign-up trigger. `user_data` and `user_settings` are not touched.
- Before running: take a backup. After running, test as a NON-admin account that the admin page shows "not an administrator".
- `user_data` / `user_settings` security is not defined in this project. Check read only:
  `select tablename, policyname, qual from pg_policies where schemaname = 'public';` (each should be limited to `auth.uid()`).
