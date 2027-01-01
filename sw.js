/* Focus Traveller - service worker: offline support.
   Bump VERSION whenever you upload changed files (extras/tools/lock_version.py records it and the tests check it).
   - Install needs every critical file (code, fonts, first screens); images and music come afterwards, best effort.
   - One version = one cache. Cached files are never overwritten behind your back, so the app can never run on a mix of old and new files.
   - Caches of older versions are deleted once this version is complete. */
const VERSION = 'v44.12';
const CACHE = 'focus-traveller-' + VERSION;
const CORE = ['./', './assets/loading/landscape.webp', './assets/loading/bg.webp', './assets/loading/boy.webp', './assets/loading/girl.webp', './onboarding.js', './onboarding.css', './assets/fonts/Shabnam.woff2', './assets/fonts/Shabnam-Medium.woff2', './assets/fonts/Shabnam-Bold.woff2', './assets/ob1.webp', './assets/ob1-fa.webp', './assets/ob2-fa.webp', './assets/ob3-fa.webp', './assets/ob2.webp', './assets/ob3-tall.webp', './assets/ob-boy.webp', './assets/ob-girl.webp', './phone.js', './palette.css', './journeys.js', './journeys.css', './headers.js', './headers.css', './assets/hd-boy.webp', './assets/hd-journeys.webp', './assets/hd-journeys-0.webp', './assets/hd-journeys-1.webp', './assets/hd-journeys-2.webp', './assets/hd-history.webp', './assets/hd-history-0.webp', './assets/hd-history-1.webp', './assets/hd-history-2.webp', './assets/jn-folder.png', './assets/jn-0.webp', './assets/jn-1.webp', './assets/jn-2.webp', './assets/jn-3.webp', './assets/jn-4.webp', './dark.css', './inputs.css', './theme.js', './index.html', './home-sky.css', './home-sky.js', './style.css', './report.css', './report.js', './reports.js', './reports.css', './assets/rp-hourglass.svg', './assets/rp-header.webp', './assets/hx-landscape.webp', './assets/rock-2.webp', './assets/seated-boy.webp', './assets/hx-paper.webp', './assets/journey-cloud0.webp', './assets/journey-cloud1.webp', './assets/journey-cloud2.webp',  './assets/report-foot.webp', './assets/fonts/PeydaWeb-Regular.woff2', './assets/fonts/PeydaWeb-Medium.woff2', './assets/fonts/PeydaWeb-SemiBold.woff2', './assets/fonts/PeydaWeb-Bold.woff2',  './mountain.css', './mountain.js', './quotes.js', './summit.js', './summit.css', './app.js', './i18n.js', './music.js', './scene.js', './camp.js', './journey.js', './pages.js', './ui.js', './breathe.js', './breathe.css', './motion.js', './motion.css', './sync-merge.js', './cloud.js', './cloud.css', './welcome.js', './install.js', './welcome.css', './install.css', './supabase.js', './supabase-config.js',
  './manifest.webmanifest', './assets/tracks.json', './assets/hx-trophy.webp', './assets/hx-peak.webp', './assets/hx-leaves.webp', './assets/hx-candle.webp', './assets/hx-landscape.webp', './assets/hx-trophy-laurel.webp', './assets/hx-paper.webp',
  './assets/v25-background.webp', './assets/v25-forest.png', './assets/v25-ground.png', './assets/v25-occluder.png', './portrait.js', './assets/portrait/sky.webp', './assets/portrait/mountains.webp', './assets/portrait/forest.webp', './assets/portrait/tree.webp', './assets/portrait/tree2.webp', './assets/portrait/tree3.webp', './assets/portrait/tree4.webp', './assets/portrait/ground.webp', './assets/portrait/lip.webp', './assets/portrait/pine0.webp', './assets/portrait/pine1.webp', './assets/portrait/fence.webp', './assets/portrait/mountains-soft.webp', './assets/portrait/forest-soft.webp', './assets/portrait/mist.webp', './assets/portrait/cloud-24.webp', './assets/portrait/cloud-27.webp', './assets/portrait/cloud-31.webp', './assets/portrait/cloud-45.webp', './assets/portrait/cloud-47.webp', './assets/portrait/cloud-51.webp', './assets/portrait/cloud-54.webp'];
const ART = ['home-scene', 'home-boy', 'home-clouds', 'sky', 'far', 'mid', 'idle', 'boy-walk', 'girl-walk', 'girl-idle', 'avatar', 'girl-avatar', 'bush-1', 'bush-2', 'bush-3',
  'tuft-1', 'tuft-2', 'tuft-3', 'tuft-4', 'tuft-5', 'tuft-6', 'tuft-7', 'rock-1', 'rock-2', 'seated-boy', 'seated-girl', 'pack-boy', 'pack-girl', 'report-camp', 'journey-mountain', 'nj-scene-boy', 'nj-scene-girl', 'br-boy', 'br-girl', 'welcome-bg', 'welcome-boy', 'welcome-girl'].map(n => './assets/' + n + '.webp')
  .concat(['./assets/icon-192.png', './assets/icon-512.png', './assets/icon-maskable-512.png', './assets/apple-touch-icon.png', './assets/favicon-32.png', './assets/favicon-48.png', './assets/favicon.ico']);

// Code is always re-downloaded. Images and audio are revalidated, so a copy the page just fetched is not downloaded twice.
const isMedia = u => /\.(webp|png|svg|ico|jpe?g|mp3|wav|m4a|ogg|aac)$/i.test(u);
const fresh = u => fetch(new Request(u, { cache: isMedia(u) ? 'no-cache' : 'reload' }));

// Needed for the first screen: code, fonts, data, and these images. Every other image is fetched later.
const START = ['loading/landscape.webp', 'loading/bg.webp', 'loading/boy.webp', 'loading/girl.webp', 'ob1-fa.webp', 'home-scene.webp', 'home-boy.webp', 'home-clouds.webp', 'icon-192.png'].map(n => './assets/' + n);
const ALL = Array.from(new Set(CORE.concat(ART)));
const CRITICAL = ALL.filter(u => !isMedia(u) || START.includes(u));
// Background order: first-run screens, Home, characters, headers, then everything else.
const TIERS = [/\/(ob\d|ob-|welcome-)/, /\/(home-|sky|far|mid|bush-|tuft-|rock-|journey-)/, /\/(boy-|girl-|idle|avatar|seated-|pack-|nj-scene|br-)/, /\/(hd-|rp-|report-|hx-|jn-)/];
const rank = u => { const i = TIERS.findIndex(r => r.test(u)); return i < 0 ? TIERS.length : i; };
const LATER = ALL.filter(u => !CRITICAL.includes(u)).sort((a, b) => rank(a) - rank(b));
const PARALLEL = 3;

const inflight = new Map();   // one download per file, shared by install, background fill and page requests
function store(u) {
  const key = new URL(u, self.location).href;
  if (!inflight.has(key)) inflight.set(key, (async () => {
    const cache = await caches.open(CACHE);
    if (await cache.match(key)) return;
    const res = await fresh(key);
    if (!res.ok || res.status !== 200) throw new Error(u + ' -> ' + res.status);
    await cache.put(key, res);
  })().finally(() => inflight.delete(key)));
  return inflight.get(key);
}

// Music never delays install or activation: the page asks for it afterwards and passes the Home music setting
// (the worker cannot read localStorage). Returns true when every wanted track is cached.
async function music(home) {
  try {
    await store('./assets/tracks.json');
    const list = await (await (await caches.open(CACHE)).match('./assets/tracks.json')).json();
    const wanted = (home ? [list.home] : []).concat(list.tracks || []).filter(t => t && /^[\w.-]+$/.test(t.file || ''));
    const done = await Promise.all(wanted.map(t => store('./assets/' + t.file).then(() => true, () => false)));
    return done.every(Boolean);
  } catch (e) { return false; }
}

const oldCaches = async () => (await caches.keys()).filter(k => k.startsWith('focus-traveller-') && k !== CACHE);
let warming = null;
// Background fill, a few at a time. A failed file is skipped and tried again on the next launch.
function warm() {
  if (!warming) warming = (async () => {
    const queue = LATER.slice(); let failed = 0;
    await Promise.all(Array.from({ length: PARALLEL }, async () => {
      while (queue.length) await store(queue.shift()).catch(() => { failed++; });
    }));
    return failed;
  })().finally(() => { warming = null; });
  return warming;
}
// Older caches are deleted only once this version holds every file and every wanted track.
async function cleanUp() {
  const cache = await caches.open(CACHE);
  for (const u of ALL) if (!(await cache.match(u))) return;
  await Promise.all((await oldCaches()).map(k => caches.delete(k)));
}

// Offline readiness is read from the cache itself, never remembered: every listed file (music excluded) must be there.
async function report() {
  const have = new Set((await (await caches.open(CACHE)).keys()).map(r => r.url));
  const n = ALL.filter(u => have.has(new URL(u, self.location).href)).length;
  const state = { type: 'ft-offline', version: VERSION, have: n, total: ALL.length, ready: n === ALL.length };
  (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).forEach(c => c.postMessage(state));
}

async function precache() {
  const existed = await caches.has(CACHE), updating = (await oldCaches()).length > 0;
  try {
    const queue = CRITICAL.slice();
    await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await store(queue.shift()); }));
  } catch (err) {
    if (!existed) await caches.delete(CACHE);
    throw err;            // install fails: the previous version stays in charge
  }
  if (updating) await warm();   // the old version keeps serving while an update's images download
}
self.addEventListener('install', e => { e.waitUntil(precache().then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
self.addEventListener('message', e => {
  const m = e.data || {}, home = m.homeMusic !== false;
  if (m.type === 'ft-music') e.waitUntil(music(home));
  if (m.type === 'ft-status') e.waitUntil(report());
  // Visuals first (readiness never waits for music), then the tracks.
  if (m.type === 'ft-warm') e.waitUntil(warm().then(report).then(() => music(home)).then(songs => (songs ? cleanUp() : null)));
});

// Safari asks for audio in byte ranges (Range header) and refuses a plain full answer, so cached files are sliced into 206 replies.
async function rangeFromCache(req, anyVersion) {
  const cache = await caches.open(CACHE), hit = (await cache.match(req.url, { ignoreSearch: true })) || (anyVersion && await caches.match(req.url, { ignoreSearch: true }));
  if (!hit) return null;
  const buf = await hit.arrayBuffer(), size = buf.byteLength, type = hit.headers.get('Content-Type') || 'application/octet-stream';
  const m = /^bytes=(\d*)-(\d*)$/.exec((req.headers.get('range') || '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return new Response(buf, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes' } });
  let start, end;
  if (m[1] === '') { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
  return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}
// A music file that was not cached at install time is fetched once in the background while it plays online.
const fillLater = url => store(url).catch(() => {});

// Files of this version come from this version's cache (fast, offline, consistent). Anything else goes to the network untouched.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.headers.has('range')) { // media: answer from the cache when we have the file, otherwise go to the network and fill the cache for next time
    e.respondWith(rangeFromCache(req).then(r => {
      if (r) return r;
      if (/\.(mp3|m4a|ogg|aac|wav)$/i.test(url.pathname)) e.waitUntil(fillLater(url.origin + url.pathname));
      return fetch(req);
    }).catch(async () => (await rangeFromCache(req, true)) || Response.error()));   // offline: an older cache's copy
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const bare = url.origin + url.pathname;
    try {
      // A track the page plays is also kept for offline use, with a single download.
      if (/\.(mp3|m4a|ogg|aac|wav)$/i.test(url.pathname) || ALL.some(u => new URL(u, self.location).href === bare)) {
        await store(bare).catch(() => {});
        const now = await cache.match(bare);
        if (now) return now;
      }
      return await fetch(req);
    } catch (err) {
      if (req.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
      return (isMedia(bare) && await caches.match(bare)) || Response.error();   // older cache, images and audio only
    }
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => (l[0] ? l[0].focus() : self.clients.openWindow('./'))));
});
