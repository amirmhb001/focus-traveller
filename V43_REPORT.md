# Ba-Tamarkoz V43

## Open issues in the supplied artwork (images not edited for these)
- Notifications image still has the backpack and "M" logos, which the brief says were removed. It looks like the wrong file. Replace assets/ob2-fa.webp before publishing.
- Both characters in the selection image have a faint mouth line, against the "no mouth" requirement.

## Changes
- assets/ob2-fa.webp (new, 852x1846): notifications artwork with real Allow / Later hit areas.
- assets/ob3-fa.webp (new, 1080x1920): selection artwork, never cropped or stretched (blurred fill around it). One edit: the painted girl "selected" border and check were removed so the real selection is shown.
- English keeps the V42 artwork and HTML layout, so it still shows the old images.
- Transitions: welcome > notifications > selection as in V42 (250 ms out, 60 ms gap, 300 ms in), now ease-in-out. Selection > Home is new: 250 ms out, Home opens behind a soft sky colour, 300 ms reveal. Data is saved on tap. Reduced motion switches instantly.
- Cache version v42 > v43; new images precached; version lock regenerated.

## Files
Modified: onboarding.js, onboarding.css, sw.js, extras/version-lock.json. Added: assets/ob2-fa.webp, assets/ob3-fa.webp, V43_REPORT.md. Removed: none.

## Tests (headless Chromium, simulated Notification API)
Persian 390x844, 430x932, 320x568, 390x664 and English (forced in a test copy) 390x844: welcome > notifications > Allow or Later > selection > Home. Boy/girl switching, name entry, double tap on Start, saved traveller and name: passed. No script errors. Screenshots checked, including one mid-fade into Home.

## Not tested
Real iPhone Safari (including the keyboard), real notifications, update of an installed V42 app, screen reader, timer and other app areas (their files are unchanged). No frame-by-frame flash check. Not deployed.
