# V35 report
## New
admin.html, admin.js, admin.css (owner's user directory, Persian/English) · supabase/migrations/002_admin_dashboard.sql (NOT RUN) ·
ADMIN_SETUP.md, DATABASE_MIGRATION.md, ROLLBACK_GUIDE.md, V35_REPORT.md
## Changed
- cloud.js: creates an empty profile row after sign-in; shows account linking only when SMS is enabled.
- phone.js: add-mobile / add-email linking. · sw.js: version v35. · AUTH_SETUP.md: rewritten.
- supabase/migrations/001 and rollback.sql: marked NOT RUN; rollback covers 002. · extras/version-lock.json.
Email sign-up, login and reset code is unchanged.

## Tested with mocks (desktop Chromium, a simulated Supabase): all passed
Number checks; SMS disabled sends nothing; simulated OTP flow; resend countdown; email sign-up, login and recovery requests;
confirmation and recovery link handling; cloud data and settings writes; profile request with own id; linking hidden;
admin page signed out / admin / non-admin / SQL missing; search and details; HTML in names stays text; 375 px and 1200 px.
## Also checked
Version lock; file references; no secret keys in app files (only the publishable key).
## NOT tested
Real Supabase, real emails, real SMS, the SQL and its security rules, the SMS function, account linking,
two-device sync, the V35 update over an installed V34, iPhone Safari, batamarkoz.ir.
