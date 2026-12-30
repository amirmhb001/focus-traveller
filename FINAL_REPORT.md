# Ba Tamarkoz - Final (from V41, sw version v41.1)
Original V41 ZIP untouched. Nothing deployed or published.

## Changes
- onboarding.js: reminder bug fixed. Opening the app earlier in the day no longer cancels that day's reminder; only being in the app at/after 19:00 does. Sent and seen are stored separately.
- onboarding.js / onboarding.css: honest limitation note under the notification button in Settings.
- sw.js: version v41.1 so installed copies update. extras/version-lock.json refreshed.
- Onboarding designs, fonts and artwork unchanged.

## Tested (desktop Chromium, mobile viewports)
PASS: three screens at 390x844, 375x667, 320x568; Shabnam 400/500/700 loaded; validation; boy/girl and name persist after reload; Later buttons; onboarding returns if reloaded before finishing.
PASS (SIMULATED permission): denied, dismissed, unsupported messages; reminder logic with a fake clock.
PASS: start, pause, resume, finish a focus session; backup export and import up to the confirm step; music files load; Journeys, Reports, Settings open; offline reload.

NOT TESTED: real permission grant and real notifications (the test browser always denies), any iPhone or Android device, installed PWA, audible music playback, completing a restore, accounts and sync, update from an installed V41.

## Notifications: what really works
- Permission request is real. A confirmation notification is sent on Allow (not verified on a device).
- Daily reminder (19:00, once a day) only fires while the app is still running in the background. Never when closed. Browsers may suspend it; on iPhone expect it rarely or never.
- iPhone: needs iOS 16.4+ and Add to Home Screen, then open from the icon. A plain Safari tab has no notifications.
- The approved screen text promises a daily reminder. This build cannot guarantee that.

## Needed for reliable reminders (not added; needs your approval)
Web Push: VAPID keys, a push handler in sw.js, stored subscriptions (e.g. a Supabase table) and a scheduled server function. Guests would need a way to store a subscription too.

## Note
No separate approved reference images were found in V41. Screens were checked against the approved text and V41's own layout.
