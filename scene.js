/* Focus Traveller - Focus Scene.
   Night mountain parallax on one canvas, the traveller walking with 8 separate frames, and a timer that
   reads the real session timestamps from app.js (never counts ticks). Public: window.FTArt, window.FTScene. */
(function (global) {
  'use strict';
  const api = global.FocusTraveller;
  const doc = global.document;

  // ---------- Art loader (shared with the Camp) ----------
  const BASE = './assets/';
  const ART = {};
  const WALK = [1, 2, 3, 4, 5, 6, 7, 8].map(i => 'walk-' + i);
  const SCENE_ART = ['sky', 'far', 'mid', 'trunks', 'front', 'ground', 'idle', ...WALK,
    'bush-1', 'bush-2', 'bush-3', 'tuft-1', 'tuft-2', 'tuft-3', 'tuft-4', 'tuft-5', 'tuft-6', 'tuft-7', 'rock-1', 'rock-2'];
  function loadOne(name) {
    if (ART[name]) return ART[name].p;
    const img = new Image();
    img.decoding = 'async';
    const p = new Promise((resolve, reject) => {
      img.onload = () => resolve(img);
      img.onerror = () => { delete ART[name]; reject(new Error('Could not load artwork "' + name + '".')); };
    });
    ART[name] = { img, p };
    img.src = BASE + name + '.webp';
    return p;
  }
  const FTArt = {
    names: SCENE_ART,
    load: names => Promise.all((names || SCENE_ART).map(loadOne)),
    get: name => (ART[name] && ART[name].img.complete && ART[name].img.naturalWidth ? ART[name].img : null)
  };
  global.FTArt = FTArt;
  const img = FTArt.get;

  // ---------- Measured constants ----------
  // ground.webp is mirrored so the snow rises to the right. Surface line (source px): y = Y0 - S * x
  const GROUND = { w: 2172, h: 724, S: 0.11085, Y0: 634.75, FEATHER: 64 };
  const CELL = { w: 320, h: 560, base: 540, anchor: 160 }; // walk/idle frames share baseline and body anchor
  const FIG = 520;            // figure height inside a frame (source px)
  const T_CYCLE = 0.76;       // seconds for one full walk cycle (8 frames)
  const CYCLE_SRC = 310;      // source px the body travels per cycle (measured from the planted foot)
  const FEET_DEPTH = 40;      // feet stand this many ground-source px below the snow surface line
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mod = (n, m) => ((n % m) + m) % m;

  // ---------- Deterministic randomness: terrain never changes between frames ----------
  const hash = n => { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0; };
  function rng(seed) {
    let s = hash(seed | 0) || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  // ---------- Layout ----------
  function layout(W, H, o) {
    o = o || {};
    const ch = clamp(H * (o.chFrac || 0.27), 110, 360);
    const cs = ch / FIG;
    const gs = cs * 1.9;
    const xc = o.xc != null ? o.xc : W * (W > H * 1.15 ? 0.32 : 0.36);
    const yc = o.yc != null ? o.yc : H * 0.8;
    return {
      W, H, ch, cs, gs, xc, yc, S: GROUND.S,
      ysc: yc - FEET_DEPTH * gs,                 // surface line y under the traveller
      ms: (o.midFrac || 0.42) * H / 749,         // mid layer scale
      cycle: CYCLE_SRC * cs,                     // px per walk cycle
      speed: CYCLE_SRC * cs / T_CYCLE            // px per second
    };
  }
  const surfY = (L, x) => L.ysc - L.S * (x - L.xc);

  // ---------- Drawing helpers ----------
  function mirrorStrip(ctx, im, y, w, h, off, W, overlap) {
    const step = w - (overlap || 0);
    const i0 = Math.floor((off - w) / step) - 1, i1 = Math.ceil((off + W) / step) + 1;
    for (let i = i0; i <= i1; i++) {
      const x = i * step - off;
      if (mod(i, 2)) { ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, w, h); ctx.restore(); }
      else ctx.drawImage(im, x, y, w, h);
    }
  }
  // Draws an image standing on the snow line (sheared so its base follows the slope).
  function rooted(ctx, L, im, x, w, h, sink, flip) {
    ctx.save();
    ctx.transform(1, -L.S, 0, 1, 0, L.ysc + L.S * L.xc + sink);
    if (flip) { ctx.translate(x + w, 0); ctx.scale(-1, 1); ctx.drawImage(im, 0, -h, w, h); }
    else ctx.drawImage(im, x, -h, w, h);
    ctx.restore();
  }
  const TREE_BANDS = [
    { seed: 11, f: 0.30, chunk: 2300, p: 0.55, name: 'trunks', hFrac: 0.62, sink: 12 },
    { seed: 23, f: 0.62, chunk: 1500, p: 0.8, name: 'front', hFrac: 0.36, sink: 14 }
  ];
  function drawTrees(ctx, L, dist, band) {
    const im = img(band.name); if (!im) return;
    const h = band.hFrac * L.H, w = im.width * h / im.height;
    const chunk = Math.max(band.chunk * L.H / 844, w * 1.2), off = dist * band.f;
    const c0 = Math.floor((off - w) / chunk) - 1, c1 = Math.ceil((off + L.W) / chunk) + 1;
    for (let c = c0; c <= c1; c++) {
      const r = rng(c * 7919 + band.seed * 104729);
      const keep = r() < band.p, x = c * chunk + r() * (chunk - w) - off;
      if (keep && x < L.W && x + w > 0) rooted(ctx, L, im, x, w, h, band.sink, r() < 0.5);
    }
  }
  const PROPS = {
    back: { seed: 31, f: 0.97, chunk: 440, n: 2, p: 0.6, depth: 14, scale: 1.0, front: false,
      sprites: ['tuft-5', 'tuft-6', 'tuft-7', 'rock-1', 'rock-2', 'tuft-1', 'tuft-2', 'bush-1', 'bush-2', 'tuft-3'] },
    near: { seed: 47, f: 1.28, chunk: 560, n: 1, p: 0.6, depth: 72, scale: 1.3, front: true,
      sprites: ['tuft-5', 'tuft-6', 'rock-1', 'rock-2', 'tuft-7', 'tuft-4'] },
    close: { seed: 59, f: 1.75, chunk: 1000, n: 1, p: 0.55, depth: 132, scale: 1.9, front: true,
      sprites: ['tuft-5', 'tuft-6', 'tuft-7', 'rock-2'] }
  };
  function drawProps(ctx, L, dist, band) {
    const u = L.ch / 1180 * band.scale, off = dist * band.f;
    const c0 = Math.floor((off - 300) / band.chunk) - 1, c1 = Math.ceil((off + L.W + 300) / band.chunk) + 1;
    for (let c = c0; c <= c1; c++) {
      const r = rng(c * 6151 + band.seed * 7727);
      for (let i = 0; i < band.n; i++) {
        const keep = r() < band.p, name = band.sprites[Math.floor(r() * band.sprites.length)];
        const x = c * band.chunk + r() * band.chunk - off, jit = (r() - 0.5) * 16, flip = r() < 0.5;
        const im = keep && img(name);
        if (!im) continue;
        const w = im.width * u, h = im.height * u;
        if (x + w < 0 || x - w > L.W) continue;
        const y = surfY(L, x) + (band.depth + jit) * L.gs;
        if (flip) { ctx.save(); ctx.translate(x + w / 2, 0); ctx.scale(-1, 1); ctx.drawImage(im, -w / 2 + 0, y - h, w, h); ctx.restore(); }
        else ctx.drawImage(im, x - w / 2, y - h, w, h);
      }
    }
  }
  function drawGround(ctx, L, dist) {
    const { W, H, gs } = L;
    // Smooth snow under the textured band (night blue-grey, darker toward the bottom edge).
    const y0 = surfY(L, 0) + 8 * gs, y1 = surfY(L, W) + 8 * gs;
    const g = ctx.createLinearGradient(0, L.ysc + 20 * gs, 0, H);
    g.addColorStop(0, '#8e9db3'); g.addColorStop(0.45, '#5d6f8d'); g.addColorStop(1, '#27395c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(W, y1); ctx.lineTo(W, H + 2); ctx.lineTo(0, H + 2); ctx.closePath(); ctx.fill();
    const im = img('ground'); if (!im) return;
    const tw = GROUND.w * gs, th = GROUND.h * gs, step = (GROUND.w - GROUND.FEATHER) * gs;
    const k0 = Math.floor((dist - W) / step) - 1, k1 = Math.ceil((dist + W) / step) + 1;
    const C = L.ysc + L.S * L.xc - gs * GROUND.Y0;
    for (let k = k0; k <= k1; k++) {
      const x = k * step - dist + L.xc - 0.3 * step;
      if (x > W || x + tw < 0) continue;
      ctx.drawImage(im, x, C - L.S * x, tw, th);
    }
  }
  function drawSky(ctx, L, dist) {
    const im = img('sky');
    ctx.fillStyle = '#0a1a3a'; ctx.fillRect(0, 0, L.W, L.H);
    if (!im) return;
    const sh = L.H * 0.9, sw = Math.max(sh * 3, L.W * 1.3);
    const x = clamp(L.W * 0.72 - sw * 0.8 + 50 * Math.sin(dist / 6000), L.W - sw, 0);
    ctx.drawImage(im, x, 0, sw, sh);
    const g = ctx.createLinearGradient(0, sh * 0.8, 0, sh + 2); // blend the lower edge into the mountains
    g.addColorStop(0, 'rgba(10,26,58,0)'); g.addColorStop(1, '#0a1a3a');
    ctx.fillStyle = g; ctx.fillRect(0, sh * 0.8, L.W, L.H - sh * 0.8);
  }
  // Everything behind the traveller.
  function drawWorld(ctx, L, dist, o) {
    o = o || {};
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    drawSky(ctx, L, dist);
    const ms = L.ms, midBottom = L.ysc + 20, midY = midBottom - 730 * ms;
    const far = img('far'), mid = img('mid');
    if (far) {
      const fs = ms * 1.35, h = far.height * fs, w = far.width * fs, bottom = midY + 520 * ms;
      const haze = ctx.createLinearGradient(0, bottom - 200 * ms, 0, L.ysc + 20);
      haze.addColorStop(0, 'rgba(70,112,165,0)'); haze.addColorStop(0.3, '#46709f'); haze.addColorStop(1, '#27486f');
      ctx.fillStyle = haze; ctx.fillRect(0, bottom - 200 * ms, L.W, L.ysc + 40 - (bottom - 200 * ms));
      mirrorStrip(ctx, far, bottom - h, w, h, dist * 0.035, L.W, 0);
    }
    if (mid) { const w = mid.width * ms, h = mid.height * ms; mirrorStrip(ctx, mid, midY, w, h, dist * 0.1, L.W, 38 * ms); }
    if (!o.noTrees) TREE_BANDS.forEach(b => drawTrees(ctx, L, dist, b));
    drawGround(ctx, L, dist);
    drawProps(ctx, L, dist, PROPS.back);
  }
  function drawFrontProps(ctx, L, dist) { drawProps(ctx, L, dist, PROPS.near); drawProps(ctx, L, dist, PROPS.close); }
  function drawTraveller(ctx, L, frameName, x, y) {
    const im = img(frameName); if (!im) return;
    const s = L.cs, shade = ctx.createRadialGradient(x, y, 1, x, y, L.ch * 0.26);
    shade.addColorStop(0, 'rgba(6,12,28,.38)'); shade.addColorStop(1, 'rgba(6,12,28,0)');
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.16); ctx.translate(-x, -y);
    ctx.fillStyle = shade; ctx.fillRect(x - L.ch * 0.3, y - L.ch * 0.3, L.ch * 0.6, L.ch * 0.6); ctx.restore();
    ctx.drawImage(im, x - CELL.anchor * s, y - CELL.base * s, CELL.w * s, CELL.h * s);
  }
  const FLAKES = (() => { const r = rng(5), a = []; for (let i = 0; i < 70; i++) a.push({ x: r(), y: r(), r: 0.7 + r() * 1.7, v: 0.35 + r() * 0.8, p: r() * 6.28 }); return a; })();
  function drawSnow(ctx, L, t, dist) {
    ctx.fillStyle = 'rgba(240,246,255,.8)';
    for (const f of FLAKES) {
      const y = mod(f.y * L.H + t * f.v * 38, L.H), x = mod(f.x * L.W + Math.sin(t * 0.6 + f.p) * 14 - dist * 0.05 * f.r, L.W);
      ctx.globalAlpha = 0.35 + 0.1 * f.r; ctx.beginPath(); ctx.arc(x, y, f.r * L.cs * 1.6, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Focus Scene controller ----------
  const still = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HOLD_MS = 1200;
  let els = null, ctx = null, L = null, dpr = 1;
  let sess = null, project = null, raf = 0, last = 0, active = false, finishing = false, lastShown = -1, wake = null;
  let hold = null;
  const I = global.FTI18n, t = I.t;
  const clock = s => I.clock(s), human = s => I.human(s);
  const FTScene = { onFinish: null, onLeave: null };

  function runSeconds(now) {
    if (!sess) return 0;
    return sess.accumulatedSeconds + (sess.status === 'running' ? Math.max(0, (now || Date.now()) - sess.segmentStartedAt) / 1000 : 0);
  }
  function readSession() {
    sess = api.getActiveSession();
    project = sess ? api.getProject(sess.projectId) : null;
  }
  function wakeLock(on) {
    try {
      if (on && !wake && 'wakeLock' in global.navigator && !doc.hidden) {
        global.navigator.wakeLock.request('screen').then(w => { wake = w; w.addEventListener('release', () => { wake = null; }); }).catch(() => {});
      } else if (!on && wake) { wake.release().catch(() => {}); wake = null; }
    } catch (e) { /* optional feature */ }
  }
  function resize() {
    if (!els) return;
    const W = els.canvas.clientWidth, H = els.canvas.clientHeight;
    if (!W || !H) return;
    dpr = Math.min(global.devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (W * H)));
    els.canvas.width = Math.round(W * dpr); els.canvas.height = Math.round(H * dpr);
    ctx = els.canvas.getContext('2d');
    L = layout(W, H);
    draw();
  }
  function draw() {
    if (!ctx || !L) return;
    const now = Date.now(), t = runSeconds(now), dist = t * L.speed;
    const running = !!sess && sess.status === 'running' && !still;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWorld(ctx, L, dist);
    const frame = running ? WALK[Math.floor(mod(t / T_CYCLE, 1) * 8)] : 'idle';
    drawTraveller(ctx, L, frame, L.xc, L.yc);
    drawFrontProps(ctx, L, dist);
    drawSnow(ctx, L, t, dist);
    hud(t);
  }
  function hud(secs) { // note: not named t, that is the translation function
    const s = Math.floor(secs);
    if (s === lastShown && !hud.force) return;
    lastShown = s; hud.force = false;
    els.time.textContent = clock(s);
    if (project) {
      const target = Math.round(project.targetHours * 3600);
      const pct = target ? Math.min(100, (project.totalFocusSeconds + s) / target * 100) : 100;
      els.pct.textContent = t('f.pct', { pct: I.pct(pct), done: human(project.totalFocusSeconds + s), target: I.n(project.targetHours) });
    }
  }
  function status() {
    const running = sess && sess.status === 'running';
    els.view.dataset.state = sess ? sess.status : 'idle';
    els.status.textContent = running ? t('f.walking') : t('f.resting');
    els.toggle.textContent = running ? t('f.pause') : t('f.resume');
    els.toggle.setAttribute('aria-label', running ? t('f.pauseAria') : t('f.resumeAria'));
    els.project.textContent = project ? project.name : '';
    hud.force = true;
    wakeLock(!!running);
  }
  function frame(now) {
    raf = 0;
    if (!active || doc.hidden) return;
    if (now - last >= 14) { last = now; draw(); }
    if (sess && sess.status === 'running' && !still) raf = global.requestAnimationFrame(frame);
  }
  function kick() {
    if (!active) return;
    draw();
    if (!raf && sess && sess.status === 'running' && !still && !doc.hidden) raf = global.requestAnimationFrame(frame);
    if (still && sess && sess.status === 'running' && !kick.timer) kick.timer = global.setInterval(() => { if (active && !doc.hidden) draw(); }, 500);
  }
  function refresh() {
    if (!active) return;
    try {
      readSession();
      if (!sess) { leave(); if (FTScene.onLeave) FTScene.onLeave(); return; }
      status(); kick();
    } catch (e) { fail(e); }
  }
  function fail(e) { els.error.textContent = I.err(e); els.error.hidden = false; }

  // ---------- Music icon ----------
  const toastMsg = m => { if (global.FTToast) global.FTToast(m); };
  function musicIcon() {
    if (!els || !els.music) return;
    const M = global.FTMusic, st = M ? M.uiState() : 'na';
    els.music.dataset.state = st;
    els.music.setAttribute('aria-pressed', st === 'on' ? 'true' : 'false');
    els.music.setAttribute('aria-label', st === 'on' ? t('m.on') : st === 'off' ? t('m.off') : st === 'err' ? t('m.err') : st === 'na' ? t('m.na') : t('m.tap'));
    if (st === 'blocked' && active && !musicIcon.hinted) { musicIcon.hinted = true; toastMsg(t('m.tap')); }
  }

  // ---------- Controls ----------
  function toggle() {
    try { els.error.hidden = true; if (sess && sess.status === 'running') api.pauseSession(); else api.resumeSession(); } catch (e) { fail(e); }
  }
  function finish() {
    if (finishing || !sess) return;
    finishing = true;
    try {
      const rec = api.finishSession({ sessionId: sess.id, at: Date.now() });
      if (FTScene.onFinish) FTScene.onFinish(rec);
    } catch (e) { fail(e); } finally { finishing = false; }
  }
  function holdStart() {
    if (hold || finishing) return;
    hold = { t0: performance.now(), raf: 0 };
    els.end.classList.add('holding');
    const step = now => {
      if (!hold) return;
      const p = Math.min(1, (now - hold.t0) / HOLD_MS);
      els.ring.style.strokeDashoffset = String(119.4 * (1 - p));
      if (p >= 1) { holdCancel(); finish(); return; }
      hold.raf = global.requestAnimationFrame(step);
    };
    hold.raf = global.requestAnimationFrame(step);
  }
  function holdCancel() {
    if (hold) global.cancelAnimationFrame(hold.raf);
    hold = null; els.end.classList.remove('holding'); els.ring.style.strokeDashoffset = '119.4';
  }

  function init() {
    if (els) return;
    const $ = id => doc.getElementById(id);
    els = { view: $('view-focus'), canvas: $('scene-canvas'), time: $('f-time'), project: $('f-project'), pct: $('f-pct'),
      status: $('f-status'), toggle: $('f-toggle'), end: $('f-end'), ring: $('f-ring'), error: $('f-error'), loading: $('f-loading'), retry: $('f-retry'), music: $('f-music') };
    els.toggle.addEventListener('click', toggle);
    els.end.addEventListener('pointerdown', e => { e.preventDefault(); try { els.end.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } holdStart(); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => els.end.addEventListener(n, holdCancel));
    els.end.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); holdStart(); } });
    els.end.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') holdCancel(); });
    els.end.addEventListener('contextmenu', e => e.preventDefault());
    // No accidental scrolling, rubber-banding or pinch-zoom while focusing.
    els.view.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
    doc.addEventListener('gesturestart', e => { if (active) e.preventDefault(); });
    global.addEventListener('resize', () => { if (active) resize(); });
    global.addEventListener('orientationchange', () => global.setTimeout(() => { if (active) resize(); }, 250));
    const wake_ = () => { if (!active) return; if (!doc.hidden) { refresh(); resize(); } else wakeLock(false); };
    doc.addEventListener('visibilitychange', wake_);
    global.addEventListener('pageshow', () => { if (active) refresh(); });
    global.addEventListener('storage', () => { if (active) refresh(); });
    api.subscribe(refresh);
    els.retry.addEventListener('click', enter);
    // Music icon: only talks to FTMusic / FTSettings. It never calls the session API, so the timer and the walk keep going.
    els.music.addEventListener('click', () => {
      const M = global.FTMusic; if (!M) return;
      const before = M.uiState();
      if (before === 'na') { toastMsg(t('m.na')); return; }
      if (before === 'err') toastMsg(t('m.err')); // say why, then give the file one more try
      M.toggle();
    });
    if (global.FTMusic) global.FTMusic.subscribe(musicIcon);
    if (global.FTSettings) global.FTSettings.subscribe(() => { if (active) musicIcon(); });
  }

  function enter() {
    init();
    active = true; finishing = false; lastShown = -1;
    doc.documentElement.classList.add('focusing');
    els.error.hidden = true; els.retry.hidden = true;
    try { readSession(); } catch (e) { fail(e); return; }
    if (!sess) { active = false; doc.documentElement.classList.remove('focusing'); if (FTScene.onLeave) FTScene.onLeave(); return; }
    status(); musicIcon();
    if (global.FTMusic) global.FTMusic.attach();
    const ready = FTArt.load(SCENE_ART);
    els.loading.hidden = false;
    ready.then(() => { els.loading.hidden = true; if (active) { resize(); kick(); } })
      .catch(() => { els.loading.hidden = true; fail(new Error(t('f.artFail'))); els.retry.hidden = false; });
    // The timer must work even if artwork fails to load.
    resize(); kick();
  }
  function leave() {
    active = false; holdCancel(); wakeLock(false);
    if (global.FTMusic) global.FTMusic.detach();
    if (raf) global.cancelAnimationFrame(raf); raf = 0;
    if (kick.timer) { global.clearInterval(kick.timer); kick.timer = 0; }
    doc.documentElement.classList.remove('focusing');
  }
  // Language changed while the scene exists: rewrite texts only. Does not read or change the session.
  function relang() { if (!els) return; lastShown = -1; if (sess) status(); musicIcon(); if (active) draw(); }
  I.onChange(relang);
  Object.assign(FTScene, { enter, leave, relang, layout, drawWorld, drawFrontProps, drawTraveller, drawSnow, surfY, GROUND, CELL, rng });
  global.FTScene = FTScene;
})(window);
