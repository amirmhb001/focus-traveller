# Focus Traveller V44: performance

## Changes
- sw.js: install caches code, fonts, data, the first screen images and both music files (music starts first). Other images fill in afterwards, 3 at a time, without duplicate downloads; failures are skipped and retried on the next launch. A page request for a missing image is cached then. An update from an older version downloads everything before taking over, and old caches are removed only once V44 is complete. Audio Range handling is unchanged.
- index.html: early preload of Home music (only if Home music is on); removed the unused sky.webp preload; Google Fonts no longer blocks rendering; hidden welcome and new-journey images are lazy.
- onboarding.js: first image high priority; the next ones load one at a time.
- ui.js: asks the worker to finish caching 4 s after start and when back online.
- Cache version v43 > v44; version lock regenerated. No artwork, CSS or script order changed.

## Files
sw.js, index.html, onboarding.js, ui.js, extras/version-lock.json, V44_REPORT.md (new)

## Test results (headless Chromium, local server, no network throttling)
| | V43 | V44 |
|---|---|---|
| Cached before activation | 162 files, 29.9 MB | 61 files, 9.0 MB |
| Home music request (order among all requests) | 99th and 122nd (two runs) | 20th (two runs) |

- node --check passed for sw.js, onboarding.js, ui.js.
- One image forced to 404: V44 still installed (161/162); after the retry 162/162.
- Music: one Web Audio source after the first tap, as in V43's flow. Music and first image were each requested twice (page and worker); the second was a 304 with no body.
- Range request: 206, bytes 0-99/5297844.
- Offline reload after caching: app opened, sampled assets returned 200.
- Update from V43: only the V44 cache remained, 162 files.
- Onboarding to Home: Persian, and English forced in a test copy. No script errors.

## Not tested / limitations
- Real iPhone Safari, audible playback, loop, volume, mute and track controls by ear (music.js is unchanged), installed PWA, slow networks, real startup timing, the live hosts.
- Going offline within the first seconds of a first visit can leave some images missing until the next online launch.
- The Home track is a 5.3 MB WAV, the largest startup file. A compressed copy would help most, but changes the audio, so it was not done.
- The preload names the Home track file; update index.html if tracks.json changes.

## Deploy: GitHub Pages
1. Unzip and upload the contents (not the folder) to the branch and folder Pages serves, keeping your current supabase-config.js if it differs.
2. Commit, wait for the Pages build, open the site, then close and reopen it once.

## Deploy: cPanel
1. Back up the current site folder.
2. Upload the ZIP in File Manager to that folder and Extract, overwriting. index.html must sit at the folder root.
3. Check permissions: files 644, folders 755.
4. Open the site, then close and reopen it once.

Roll back by restoring the backup and raising VERSION in sw.js, so devices pick up the change.

## Carried over from V43
The notifications image still shows the backpack and logos, and both characters have a faint mouth line.
