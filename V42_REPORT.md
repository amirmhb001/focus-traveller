# Ba-Tamarkoz V42

## Changes
- First screen: approved artwork (assets/ob1-fa.webp, WebP quality 95, 852x1846). The real "شروع سفر" button is transparent and sits over the painted one. The HTML headline is for screen readers only. Title and "Later" removed.
- On short screens more sky than path is cropped; on wide screens the whole image shows over a blurred copy.
- English fallback: previous artwork with English HTML text and button.
- Fade: 250 ms out, 60 ms gap, 300 ms in (welcome > notifications > traveller). Off with reduced motion. Entering the app is unchanged.
- Cache version v41.1 > v42 (so installed copies update).

## Modified files
onboarding.js, onboarding.css, sw.js, assets/ob1-fa.webp (new), extras/version-lock.json, V42_REPORT.md (new)

## Tests run (headless Chromium)
- Persian 390x844, 375x667, 320x568, 430x620 and English (forced in a test copy) 390x844, 375x667, 320x568: full flow to #dashboard, traveller and name saved, one welcome button, triple click gave one transition, screenshots checked.
- Fade timing: next screen built at about 252 ms, fade in starts about 313 ms.
- Simulated Notification API: permission asked once, result saved; reduced motion switches immediately.
- Console: one failed external resource per run (no internet in the sandbox); no script errors.

## Not tested
Real iPhone Safari, real notifications, installed-app update from v41.1, screen reader. No deployment.

## Known limitations
- The artwork's last line appears misspelled around "رؤیاهایت" (an extra dot). Image left as supplied. It also shows "قدم های" without the half-space.
- First-run onboarding starts before language settings load, so a new visitor always sees Persian (existing behaviour, unchanged).
