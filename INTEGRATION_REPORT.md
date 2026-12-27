# V25.23 Reports visual refinement (cache v25.23-reports-visual)

Baseline: v25.23-final plus the header-artwork step.

## Modified (against v25.23-final)
reports.css, reports.js (chart markup and hour labels only), sw.js (version, new image in cache), extras/version-lock.json, INTEGRATION_REPORT.md

## New asset
assets/rp-header.webp: 852x480, extracted from the supplied screenshot with status bar, titles and selector removed. Title and subtitle are live text.

## Charts
- One shared style for all periods: bar = 76% of its slot (max 66 design units), rounded top, project stacks unchanged.
- To make room: Daily is two rows (hours 0-11, 12-23), Monthly two rows (days 1-16, 17-end), Yearly two rows (6 + 6 months). Weekly is one row. Rows share one scale.
- Daily hour labels are every 2 hours (was 3).
- Project and goal bars: about 50% thicker, same columns, so they line up (project name column widened from 230 to 300 units).
- No change to calculations or data.

## Bar width at 390px (before -> after)
Daily 10.5 -> 18.8, Weekly 25.6 -> 30.2, Monthly 8.9 -> 14.1, Yearly 19.3 -> 30.2, horizontal height 10.5 -> 15.6 px.

## Tests
- Static: JavaScript syntax check; version-lock check on the packaged files.
- Automated, Chromium simulation with test data: 320/375/390/430 px, fa and en, four periods: bar values, stack colors, percentages and stat cards identical to before; no page overflow, overlapping or out-of-card bars or labels; a tooltip in each row stays on screen.
- Regression: 56 of 56 checks (date navigation, manual entry, History, Camp, Home-to-Journey flow, update and offline).
- Real iPhone / Safari: not tested.

## Known limitations
- Monthly is still the narrowest chart: up to 31 days.
- Daily, Monthly and Yearly chart cards are taller.
- The header source is 852px wide and may look slightly soft on 3x screens.
- Existing, unchanged: in English the total-time text overlaps the hourglass and tab icons touch their labels.

---

# V25.23 final (service worker VERSION v25.23-final)

## Fixes
1. Version lock: regenerated from the final files (it was still v20.8.6, listing 12 missing files). `extras/tools/lock_version.py` was referenced by sw.js but absent; it is new. The lock covers every file outside `extras/`. New cache name, so devices that tried the v25.23 candidate also update.
2. One day rule for History, Reports and the Camp report (`FTTime` in app.js). Stored records are not rewritten. History lists a midnight session on both days with that day's share; delete warns that the whole session goes.
3. Art: new `assets/rp-hourglass.svg` and drawn icons (no suitable original asset exists); V10 tab/section icons restored. The prototype's `art-temporary` files are screenshot crops and were not used.
4. Manual entry: tested through the real form from Reports; no code change was needed.

## Modified files (against the v25.23 candidate)
app.js, pages.js, report.js, reports.js, reports.css, sw.js, REPORTS_V25.23.md, INTEGRATION_REPORT.md, extras/version-lock.json

## New files
assets/rp-hourglass.svg, extras/tools/lock_version.py

## Testing
Static: diff against V25.22; lock hashes verified against the packaged files.
Automated browser simulation (Chromium via Playwright, test data): 56 of 56 checks passed. Covered: day allocation (midnight, pauses, old sessions), History = Reports daily totals, pause/resume and reload, manual entry fa/en, four periods, tooltip, goals, 320/375/390/430 px, UI flow Home to Camp to Journey (also run on V25.22), Camp after midnight, edit/delete of a split session, project edit, update V25.22 to final, cached files, offline Reports.
Real iPhone Safari: NOT performed.
The older extras/tests suite is not in the supplied ZIPs and was not run.

## Known limitations
- Manual entry asks for no start time; the app fills one in (as in V25.22), so the hourly chart places manual records at that estimated time.
- The daily chart shows 00-24 (the V10 mock-up shows a narrower window).
- Reports always uses the Jalali calendar; History follows the calendar setting.
- Old paused sessions that crossed midnight cannot be split.
- The journey's details list still shows each session once, at its end date, with its full duration.
- Account sign-in/sync, music, and device safe areas were not tested.

---

# V16.2: campfire during Pause

## Changes (service worker VERSION v16.1 -> v16.2)
- `focus-traveller/scene.js`: small code-drawn campfire (stones, logs, flames, sparks, soft glow) in front of the seated traveller, only while paused. The frame loop keeps running while paused (about 30 fps). With Reduce Motion the fire is static.
- `focus-traveller/sw.js`: VERSION only. `extras/version-lock.json`: regenerated. No asset changed.

## Tested (Chromium via Playwright; NOT Safari, NOT a real iPhone)
- Campfire comparison with V16.1, Boy and Girl: 12 of 14 checks pass; the 2 others used a too-tight vertical bound (changes end at ground level, above the buttons). Running view is pixel-identical to V16.1.
- Ghost test (clock frozen while comparing): 54/54. `test_v16_pause.py`: 51/51.
- `run_v3.sh`: 100 pass, 4 fail, 4 crashes. The extra failure (M8, cross-tab music) passed on two separate reruns; the rest match V16.1.
- Older `run_legacy.py` tests were not rerun. Battery use on a phone was not measured.

# V16.1: Pause/Resume ghost fix

## Cause
The dissolve loop stopped when 700 ms had elapsed, not when the final state had been drawn. A slow or late frame left a half-faded standing figure on the canvas.

## Changes (service worker VERSION v16 -> v16.1)
- `focus-traveller/scene.js`: records the dissolve value actually painted and keeps requesting frames until it equals the target; the settled value is exact.
- `focus-traveller/sw.js`: VERSION only.
- `extras/version-lock.json`: regenerated.
No artwork, character, backpack placement or other feature changed. No campfire.

## Tested (Chromium via Playwright; NOT Safari, NOT a real iPhone)
- Ghost test (Boy and Girl; clock jumps, delayed frames, stalls, slow draws): 54/54 pass. The unfixed V16 failed it. This temporary test script is not included in the project.
- `test_v16_pause.py`: 51/51 pass.
- `run_v3.sh`: 101 pass, 3 fail, 4 crashes. Same totals and failure lines on V15 and unfixed V16.
- `test_dates_delete.py`: 10 pass. V15 same.
- `test_more.py`: 12 pass, then crashes. V15 same.
- `test_account3_flow.py`: 7 pass, then crashes. V15 same.
- `test_flow.py`: crashes before any check. V15 same.
The full regression suite is therefore NOT all green; checks after each crash did not run.
- Pause and Resume screenshots for Boy and Girl reviewed: no remnants.

# V16: Pause scene (seated traveller + set-down backpack, 0.7 s dissolve) (service worker v15 -> v16)

V16 is a separate copy of V15; V15 itself is untouched.

## Changed files
- `focus-traveller/scene.js`: new V16 block (REST constants per traveller, `loadRest`, `buildRest`, `restPlace`, `drawRest`, `restSet`), `draw()` blends standing/walking <-> seated, `status()` starts the dissolve, the frame loop also runs while the dissolve is busy, `resize()` pre-builds the sprite. Everything else is unchanged (walk, timer, HUD, hold-to-finish, Camp, music).
- `focus-traveller/style.css`: only the timer digits blink while paused (`@keyframes f-blink`); nothing else on screen blinks. Reduced motion shows the plain dimmed digits.
- `focus-traveller/sw.js`: VERSION v15 -> v16, the four new images added to the cache list.
- `focus-traveller/assets/`: `seated-boy.webp`, `seated-girl.webp`, `pack-boy.webp`, `pack-girl.webp` (LOSSLESS conversions of the approved 1086x1448 PNGs; pixel-identical).
- `extras/v16-source/` (approved PNGs + `rest-geometry.json`), `extras/tools/build_v16_rest.py`, `extras/tests/test_v16_pause.py`, `extras/version-lock.json` (re-locked for v16).
No other file differs from V15 (checked with `diff -r`).

## Behaviour
- Pause: the walking traveller dissolves (0.7 s) into the approved seated composition; the timer stops completely and only the digits blink softly.
- Resume: dissolves back (0.7 s) into the same walking state; the timer continues from the exact paused second (accumulated seconds are untouched).
- Composition = approved IMG_7626 placement: pack scaled 0.615 (boy) / 0.587 (girl), same ground row as the figure, nearest pixels 36.5 / 36.0 art-px apart, pack behind and to the left. Both are centred on the traveller's screen position, ground row = the walker's baseline.
- Opening a session that is already paused shows the seated pose at once. Reduced motion: instant switch, no blink. If the seated art fails to load, Pause falls back to the V15 standing pose.
- Small soft ground shadows under the figure and the pack are drawn in code (like the V15 walker's shadow); none is baked into the art.

## Not included
- No campfire (not requested for this step). The art is not changed or regenerated.

## Tested (Chromium via Playwright, 390x844; NOT Safari, NOT a real iPhone)
- `extras/tests/test_v16_pause.py`: 51 of 51 passed (Boy and Girl: dissolve length, frozen timer, digit-only blink, exact-second resume, quick Pause/Resume reversal, pixel-exact figure, gap, ground row, screen fit; reload while paused, reduced motion, missing-art fallback, no page errors).
- Project suite `extras/tests/run_v3.sh`: V16 = 101 pass / 3 fail / 4 crashes, identical to untouched V15 run in the same environment (same outdated tests; only the cache name differs: focus-traveller-v16).
## Not tested
Safari, real iPhone (frame rate, memory of the four large images), installed-app update on a device, landscape/other sizes.

# V12: new forest and mountain environment (service worker v11 -> v12)

## Changed files
- `focus-traveller/scene.js`: only the environment drawing was replaced (sky, moon, clouds, mountains, pines, mist, slim trunks, hanging branches, canopy, snow texture, moss/grass path edge, undergrowth, foreground ferns) plus the one-line file header comment. Everything before the environment block and everything from `drawShadow` to the end is byte-identical to V11 (layout, `GROUND`/`surfY` slope, `CHARACTERS`, `drawTraveller`, `drawSheet`, `drawWalker`, HUD code, controller).
- `focus-traveller/sw.js`: `VERSION` v11 -> v12 (no new assets, so the cache list is unchanged).
- `focus-traveller/README.md`: V12 section, scene.js description, version hint.
- `extras/version-lock.json`: re-locked for v12 with `extras/tools/lock_version.py`.
- `INTEGRATION_REPORT.md`: this report (the V11 report follows below).
No other file differs from V11 (hash-checked): no HTML/CSS/other JS, no character or other asset files, no data/migration code.

## Notes
- The environment is code-drawn; the heavy parts (branches, canopy, mist puff, ferns) are cached offscreen sprites built once per canvas size.
- The Camp shares `drawWorld`, so it shows the new environment (evening tint on top).
- The old bush/tuft/rock WebPs are still loaded and cached but no longer drawn.

## Tested (Chromium via Playwright, 390x844; NOT Safari, NOT a real iPhone)
- Project suite `extras/tests/run_v3.sh`: V11 baseline 101 pass / 3 fail / 4 crashes; V12 100 pass / 4 fail in the full run. The 3 baseline failures are the same outdated tests as in V11 (Settings section count, an ltr check, cache test listing unused folders). The extra failure (M8, cross-tab music) passed when `test_v4_music_pwa.py` was re-run on V12, so it looks like timing flakiness, not a regression.
- Scripted run, Boy and Girl: Settings selection saved, Focus Scene draws `boy-walk` / `girl-walk` atlas, hold-to-finish reaches Camp, one session saved, service-worker cache `focus-traveller-v12` created, no page errors, no failed local requests. Screenshots reviewed for Focus Scene and Camp.

## Not tested
Safari, real iPhone (performance and frame rate), installed-app offline/update behaviour on a device, landscape and other screen sizes, Persian/English screens other than those the suite covers.

# Task 5: Girl V6 walk + character selection check + new brand icon (V11)

## Changes (service worker VERSION v10 -> v11)
- `assets/girl-walk.webp` (new): the approved Girl V6 atlas, copied byte-for-byte (40 frames, 8x5, 320x560 cells, 30 fps).
- `scene.js`: only `CHARACTERS.girl` changed, now `sheet: { name: 'girl-walk', cols: 8, frames: 40, seconds: 40/30, cycleSrc: 230.6, ax: 150, base: 539 }` (values from V6 `check.json`). Same code path as the boy. The boy entry and all boy files are untouched (hash-checked).
- Character selection: already existed in Settings (Boy/Girl radio buttons with avatar previews, saved as `traveller` in `focusTravellerSettings`). No new system was added.
- Icons (`extras/tools/build_icons.py`): `icon-192`, `icon-512`, `icon-maskable-512`, `apple-touch-icon` (180, opaque), `favicon-32`, `favicon-48`, `favicon.ico`. `index.html` icon links and the `sw.js` cache list updated; `manifest.webmanifest` paths unchanged. `build_assets.py` now calls the new icon script instead of rebuilding the old figure icon.
- `sw.js` (v11, caches girl-walk and favicons), `README.md`, `extras/version-lock.json`.

## Tested (Chromium via Playwright, 390x844; not Safari, not a real iPhone)
Switch Boy->Girl in Settings, selected state shown, saved to `focusTravellerSettings`, survives reload and a fresh tab; projects data byte-identical after switching; girl scene draws only `girl-walk` and steps through all 40 cells; Persian keeps `dir=ltr` and she keeps walking right; no page errors, no failed local requests; all icon files exist with expected sizes.
Project suite `extras/tests/run_v3.sh`: 101 pass, 3 fail, 4 crashes, identical to untouched V10 (failures are outdated tests: Settings now has 4 sections, an ltr check, and the cache check listing unused folders).

## Limitations
- No Safari/iPhone test; installed-app offline/update behaviour not checked on a device.
- iPhones cache home-screen icons: remove and re-add the app to see the new one.
- Girl V6 was drawn for 6 degrees (matches the scene slope).
- With iOS Reduce Motion on, both characters stand still (existing behaviour).
