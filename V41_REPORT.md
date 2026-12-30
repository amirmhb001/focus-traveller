# Focus Traveller V41
Independent copy of V40.2. V40.2 was not modified. Nothing was published.

## Changes
- Three onboarding screens match the approved screenshots; Shabnam for Persian on these screens only (English and the rest of the app unchanged).
- Permission state stored per device in `ftNotify`; confirmation notification on Allow.
- Daily reminder: after 19:00, once a day, only while the app is still running in the background and was not opened that day.
- Changed: onboarding.js, onboarding.css, sw.js (v41), 3 new fonts in assets/fonts, extras/version-lock.json, this report.

## Limitations
- No reminder when the app is closed; on iPhone background apps are suspended, so it will rarely or never fire. Reliable reminders need Web Push plus a server (e.g. Supabase scheduled function).
- iPhone: notifications need iOS 16.4+ and the app added to the Home Screen.
- Existing users do not see onboarding again.

## Tested (desktop Chromium, simulated permission API)
390x844, 375x667, 430x932, 360x800, 320x568: controls inside the viewport, selection and name persist after reload, Later, Allow granted/denied.
Not tested: real iPhone, installed PWA, real notifications, the 19:00 reminder, update from installed V40.2, sync, music, timer.
