/* Focus Traveller - service worker: offline support. Bump VERSION whenever you upload new files. */
const VERSION = 'v2';
const CACHE = 'focus-traveller-' + VERSION;
const CORE = ['./', './index.html', './style.css', './app.js', './scene.js', './camp.js', './journey.js', './ui.js', './manifest.webmanifest'];
const ART = ['sky', 'far', 'mid', 'trunks', 'front', 'ground', 'idle', 'avatar', 'bush-1', 'bush-2', 'bush-3',
  'tuft-1', 'tuft-2', 'tuft-3', 'tuft-4', 'tuft-5', 'tuft-6', 'tuft-7', 'rock-1', 'rock-2',
  'walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-5', 'walk-6', 'walk-7', 'walk-8'].map(n => './assets/' + n + '.webp')
  .concat(['./assets/icon-192.png', './assets/icon-512.png', './assets/icon-maskable-512.png', './assets/apple-touch-icon.png']);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.concat(ART).map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('focus-traveller-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Cached copy first (fast and offline), refreshed in the background for the next visit.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(cache => cache.match(req, { ignoreSearch: true }).then(hit => {
    const net = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return net.then(res => res || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error()));
  })));
});
