# Admin panel
## One-time setup (later, when you are ready)
1. Create your own account in the app with your email and confirm it. Use a long, unique password.
2. Supabase > SQL Editor: run `supabase/migrations/001_profiles_admin.sql`, then `002_admin_dashboard.sql` (once each).
3. In the SQL Editor run, with your email:
   `insert into private.admins (user_id) select id from auth.users where email = 'YOU@example.com' and email_confirmed_at is not null;`
4. It must report 1 row. Check the list: `select u.email from private.admins a join auth.users u on u.id = a.user_id;`
To remove an admin: `delete from private.admins where user_id = (select id from auth.users where email = 'THEM@example.com');`

## Using it
1. Open `https://batamarkoz.ir/admin.html` (bookmark it; the app has no button for it).
2. Log in with your admin email. On the same browser you are usually already logged in.
3. You see totals. Search by part of an email or a mobile number (0912..., +98912...). Tap a user for details.
4. Log out on shared devices. Logging out here also logs out the app in that browser.

## Security model
- The page itself holds no secret and anyone may open it; without admin rights it shows nothing.
- The database checks the admin list on every request. Hiding a button is not what protects the data.
- The admin list is in a private schema that the website cannot read or write, so users cannot make themselves admin.
- The panel only reads. To block a user, use Supabase > Authentication > Users.
- Not included yet: two-step login for the admin. Protect your Supabase and email accounts with it.
