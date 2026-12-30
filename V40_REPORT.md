# V40 report
Changed: index.html, i18n.js (travellerName), sw.js (v40, new files, notification tap), README.md, extras/version-lock.json.
Added: onboarding.js, onboarding.css, assets/ob1-3.webp, ob-boy.webp, ob-girl.webp (cropped/resized from assets/characters).
Screens: approved artwork with live controls on top. Phone status bar and the "Later" under Start were painted out. Text is English only.
Music: existing music.js, one player; starts at once if the browser allows, otherwise on first tap.
Notifications: real permission request and service worker check; also a button in Settings. No push server or scheduled rest reminders exist.
Finishing onboarding without an account uses the existing guest mode. Returning users skip onboarding.
Tested (headless Chromium, 390x844): both paths, validation, saved choice after reload, music context, offline load, main screens open, JS syntax.
Not tested: real iPhone/Safari/Home Screen app, Android, desktop sizes, denied/unsupported states, audible sound, account sign-in.
