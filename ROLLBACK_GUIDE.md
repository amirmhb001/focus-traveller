# Return to V34
1. Keep your `focus-traveller-v34.zip`; V35 did not change it.
2. Unzip it, and in `sw.js` change `const VERSION = 'v34'` to `'v36'` so phones drop the V35 files.
3. Upload all V34 files over V35, then delete `admin.html`, `admin.js` and `admin.css` from the server.
4. Close and reopen the app (twice if needed). Accounts and synced data are unaffected.
5. Database: nothing to undo if the SQL was never run. Otherwise `supabase/rollback.sql` removes the new objects
   (profile names and the admin list are lost; accounts and sync data stay). Leaving them in place also does not hurt V34.
