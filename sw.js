/* Focus Traveller - service worker: offline support.
   Bump VERSION whenever you upload changed files (extras/tools/lock_version.py records it and the tests check it).
   - Install is all-or-nothing: every listed file must arrive fresh from the network (the browser HTTP cache is bypassed),
     otherwise this version is NOT installed and the last complete version keeps working.
   - One version = one cache. Cached files are never overwritten behind your back, so the app can never run on a mix of old and new files.
   - Activation deletes the caches of older versions. */
const VERSION = 'v41.1';
const CACHE = 'focus-traveller-' + VERSION;
const CORE = ['./', './onboarding.js', './onboarding.css', './assets/fonts/Shabnam.woff2', './assets/fonts/Shabnam-Medium.woff2', './assets/fonts/Shabnam-Bold.woff2', './assets/ob1.webp', './assets/ob2.webp', './assets/ob3-tall.webp', './assets/ob-boy.webp', './assets/ob-girl.webp', './phone.js', './palette.css', './journeys.js', './journeys.css', './headers.js', './headers.css', './assets/hd-boy.webp', './assets/hd-journeys.webp', './assets/hd-journeys-0.webp', './assets/hd-journeys-1.webp', './assets/hd-journeys-2.webp', './assets/hd-history.webp', './assets/hd-history-0.webp', './assets/hd-history-1.webp', './assets/hd-history-2.webp', './assets/jn-folder.png', './assets/jn-0.webp', './assets/jn-1.webp', './assets/jn-2.webp', './assets/jn-3.webp', './assets/jn-4.webp', './dark.css', './inputs.css', './theme.js', './index.html', './home-sky.css', './home-sky.js', './style.css', './report.css', './report.js', './reports.js', './reports.css', './assets/rp-hourglass.svg', './assets/rp-header.webp', './assets/hx-landscape.webp', './assets/rock-2.webp', './assets/seated-boy.webp', './assets/hx-paper.webp', './assets/journey-cloud0.webp', './assets/journey-cloud1.webp', './assets/journey-cloud2.webp',  './assets/report-foot.webp', './assets/fonts/PeydaWeb-Regular.woff2', './assets/fonts/PeydaWeb-Medium.woff2', './assets/fonts/PeydaWeb-SemiBold.woff2', './assets/fonts/PeydaWeb-Bold.woff2',  './mountain.css', './mountain.js', './quotes.js', './summit.js', './summit.css', './app.js', './i18n.js', './music.js', './scene.js', './camp.js', './journey.js', './pages.js', './ui.js', './breathe.js', './breathe.css', './motion.js', './motion.css', './sync-merge.js', './cloud.js', './cloud.css', './welcome.js', './welcome.css', './supabase.js', './supabase-config.js',
  './manifest.webmanifest', './assets/tracks.json', './assets/hx-trophy.webp', './assets/hx-peak.webp', './assets/hx-leaves.webp', './assets/hx-candle.webp', './assets/hx-landscape.webp', './assets/hx-trophy-laurel.webp', './assets/hx-paper.webp',
  './assets/v25-background.webp', './assets/v25-forest.png', './assets/v25-ground.png', './assets/v25-occluder.png', './portrait.js', './assets/portrait/sky.webp', './assets/portrait/mountains.webp', './assets/portrait/forest.webp', './assets/portrait/tree.webp', './assets/portrait/tree2.webp', './assets/portrait/tree3.webp', './assets/portrait/tree4.webp', './assets/portrait/ground.webp', './assets/portrait/lip.webp', './assets/portrait/pine0.webp', './assets/portrait/pine1.webp', './assets/portrait/fence.webp', './assets/portrait/mountains-soft.webp', './assets/portrait/forest-soft.webp', './assets/portrait/mist.webp', './assets/portrait/cloud-24.webp', './assets/portrait/cloud-27.webp', './assets/portrait/cloud-31.webp', './assets/portrait/cloud-45.webp', './assets/portrait/cloud-47.webp', './assets/portrait/cloud-51.webp', './assets/portrait/cloud-54.webp'];
const ART = ['home-scene', 'home-boy', 'home-clouds', 'sky', 'far', 'mid', 'idle', 'boy-walk', 'girl-walk', 'girl-idle', 'avatar', 'girl-avatar', 'bush-1', 'bush-2', 'bush-3',
  'tuft-1', 'tuft-2', 'tuft-3', 'tuft-4', 'tuft-5', 'tuft-6', 'tuft-7', 'rock-1', 'rock-2', 'seated-boy', 'seated-girl', 'pack-boy', 'pack-girl', 'report-camp', 'journey-mountain', 'nj-scene-boy', 'nj-scene-girl', 'br-boy', 'br-girl', 'welcome-bg', 'welcome-boy', 'welcome-girl'].map(n => './assets/' + n + '.webp')
  .concat(['./assets/icon-192.png', './assets/icon-512.png', './assets/icon-maskable-512.png', './assets/apple-touch-icon.png', './assets/favicon-32.png', './assets/favicon-48.png', './assets/favicon.ico']);

const fresh = u => fetch(new Request(u, { cache: 'reload' }));   // bypass the HTTP cache (GitHub Pages keeps files for ~10 minutes)

async function precache() {
  const existed = await caches.has(CACHE), cache = await caches.open(CACHE);
  try {
    await Promise.all(CORE.concat(ART).map(async u => {
      const res = await fresh(u);
      if (!res.ok) throw new Error(u + ' -> ' + res.status);
      await cache.put(u, res);
    }));
  } catch (err) {
    if (!existed) await caches.delete(CACHE);   // never leave a half-filled cache behind
    throw err;                                   // install fails: the previous version stays in charge
  }
  // Music files listed in assets/tracks.json are cached too, so the music also works offline.
  // Best effort: a missing music file must not block the app itself (the player reports it honestly).
  try {
    const list = await (await cache.match('./assets/tracks.json')).json();
    await Promise.all(((list && list.tracks) || []).concat((list && list.home) || []).filter(t => t && /^[\w.-]+$/.test(t.file || '')).map(async t => {
      try { const r = await fresh('./assets/' + t.file); if (r.ok && r.status === 200) await cache.put('./assets/' + t.file, r); } catch (e) { /* played from the network instead */ }
    }));
  } catch (e) { /* no music list */ }
}
self.addEventListener('install', e => { e.waitUntil(precache().then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('focus-traveller-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Safari asks for audio in byte ranges (Range header) and refuses a plain full answer, so cached files are sliced into 206 replies.
async function rangeFromCache(req) {
  const cache = await caches.open(CACHE), hit = await cache.match(req.url, { ignoreSearch: true });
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
// A music file that was not cached at install time (e.g. the connection dropped then) is fetched once in the background while it plays online.
const filling = new Set();
function fillLater(url) {
  if (filling.has(url)) return; filling.add(url);
  return fresh(url).then(r => (r.ok && r.status === 200 ? caches.open(CACHE).then(c => c.put(url, r)) : null)).catch(() => {}).then(() => filling.delete(url));
}

// Files of this version come from this version's cache (fast, offline, consistent). Anything else goes to the network untouched.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.headers.has('range')) { // media: answer from the cache when we have the file, otherwise go to the network and fill the cache for next time
    e.respondWith(rangeFromCache(req).then(r => {
      if (r) return r;
      if (/\.(mp3|m4a|ogg|aac|wav)$/i.test(url.pathname)) e.waitUntil(fillLater(url.origin + url.pathname));
      return fetch(req);
    }).catch(() => fetch(req)));
    return;
  }
  e.respondWith(caches.open(CACHE).then(cache => cache.match(req, { ignoreSearch: true })).then(hit => {
    if (hit) return hit;
    return fetch(req).catch(() => (req.mode === 'navigate' ? caches.open(CACHE).then(c => c.match('./index.html')) : Response.error()));
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => (l[0] ? l[0].focus() : self.clients.openWindow('./'))));
});
