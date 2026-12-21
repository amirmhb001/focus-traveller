/* Focus Traveller - Focus Scene.
   Illustrated forest parallax drawn on one canvas (turquoise sky, soft sun, misty pines, big navy trunks, cream snowy slope), the traveller walking with 8 separate frames, and a timer that
   reads the real session timestamps from app.js (never counts ticks). Public: window.FTArt, window.FTScene. */
(function (global) {
  'use strict';
  const api = global.FocusTraveller;
  const doc = global.document;

  // ---------- Art loader (shared with the Camp) ----------
  const BASE = './assets/';
  const ART = {};
  // The forest itself is drawn with canvas paths; only the traveller and the small props are image files.
  // Two selectable travellers share ONE art contract: a 320x560 cell with the same baseline (y 540) and body anchor (x 160).
  // Each approved design is ONE finished pose (assets/idle.webp = boy, assets/girl-idle.webp = girl). The 8 walk slots point at that same
  // pose, so the existing walk system (cross-fade, lean, rise, world speed) runs unchanged; real walk frames can replace the slots later.
  const same8 = n => [1, 2, 3, 4, 5, 6, 7, 8].map(() => n);
  const CHARACTERS = {
    // boy walk = the approved V3 animation: one atlas of 40 unmodified 320x560 frames (8 columns, 30 fps).
    // cycleSrc = cell px travelled per cycle (matches the planted foot), ax/base = ground contact point inside a cell.
    boy: { idle: 'idle', sheet: { name: 'boy-walk', cols: 8, frames: 40, seconds: 40 / 30, cycleSrc: 230, ax: 147, base: 539 } },
    // girl walk = the approved V6 animation: same atlas contract as the boy (40 unmodified 320x560 frames, 8 columns, 30 fps), measured from check.json.
    girl: { idle: 'girl-idle', sheet: { name: 'girl-walk', cols: 8, frames: 40, seconds: 40 / 30, cycleSrc: 230.6, ax: 150, base: 539 } }
  };
  const charNames = c => Array.from(new Set([c.idle, ...(c.sheet ? [c.sheet.name] : c.walk)]));
  const ALL_CHAR_ART = Array.from(new Set(Object.keys(CHARACTERS).reduce((a, k) => a.concat(charNames(CHARACTERS[k])), [])));
  const charKey = () => (global.FTSettings && CHARACTERS[global.FTSettings.get('traveller')] ? global.FTSettings.get('traveller') : 'boy');
  const wantedChar = () => CHARACTERS[charKey()];
  const SCENE_ART = [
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
  // Every character file is loaded on its own: one failed file never rejects the others (and never rejects the caller).
  const settle = names => Promise.all(names.map(n => loadOne(n).then(() => true, () => false)));
  const ready = c => (c.sheet ? [c.idle] : charNames(c)).every(n => FTArt.get(n)); // a missing atlas never swaps in the other traveller
  const changeFns = [];
  const FTArt = {
    names: SCENE_ART,
    characterNames: ALL_CHAR_ART,
    load: names => Promise.all((names || SCENE_ART).map(loadOne)),
    // The selected traveller first, then every other traveller in the background, so switching Boy/Girl (Home, Journey, Camp, Focus)
    // never waits on or depends on a scene that happened to load only one of them. Never rejects.
    loadTraveller: () => {
      const first = wantedChar(), notify = () => changeFns.forEach(f => { try { f(); } catch (e) { /* ignore */ } });
      const p = settle(charNames(first));
      p.then(notify).then(() => settle(ALL_CHAR_ART)).then(notify);                       // the rest keeps loading in the background
      return p.then(ok => (ok.every(Boolean) ? activeChar() : settle(ALL_CHAR_ART).then(activeChar))); // selected one failed: wait for a fallback
    },
    loadCharacters: () => settle(ALL_CHAR_ART),
    onCharacterReady: fn => { changeFns.push(fn); },
    get: name => (ART[name] && ART[name].img.complete && ART[name].img.naturalWidth ? ART[name].img : null),
    // File name (without extension) of the pose to show for the selected traveller; falls back to any traveller that did load.
    poseName: () => { const c = activeChar(); return c ? c.idle : wantedChar().idle; }
  };
  global.FTArt = FTArt;
  const img = FTArt.get;
  // The selected traveller when its art is ready, else any other traveller that is ready (boy first), so a failed or still-loading
  // file never leaves the scene without a character. Before anything has loaded it returns the selected one (nothing is drawn yet).
  function activeChar() {
    const w = wantedChar();
    if (ready(w)) return w;
    const k = Object.keys(CHARACTERS).find(n => ready(CHARACTERS[n]));
    return k ? CHARACTERS[k] : w;
  }
  // Start loading both travellers at page start, and load the newly chosen one whenever the selection changes.
  if (global.FTSettings) {
    FTArt.loadCharacters().then(() => changeFns.forEach(f => { try { f(); } catch (e) { /* ignore */ } }));
    let lastKey = charKey();
    global.FTSettings.subscribe(() => {
      const k = charKey(); if (k === lastKey) return; lastKey = k;
      FTArt.loadTraveller();
    });
  }

  // ---------- Measured constants ----------
  // ground.webp is mirrored so the snow rises to the right. Surface line (source px): y = Y0 - S * x
  const GROUND = { w: 2172, h: 724, S: 0.11085, Y0: 634.75, FEATHER: 64 };
  const CELL = { w: 320, h: 560, base: 540, anchor: 160 }; // walk/idle frames share baseline and body anchor
  const FIG = 520;            // figure height inside a frame (source px)
  const T_CYCLE = 1.4;        // seconds for one full walk cycle (8 frames): a calm hiking pace. World speed follows it, so the feet never slide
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

  // ---------- Drawing helpers: the forest is drawn, not loaded ----------
  // Pine layers, far to near. c = spacing (fraction of the horizon height), f = parallax, lift = how far above the slope the layer stands.
  const PINES = [
    { seed: 3, f: 0.03, c: 0.07, p: 0.92, hMin: 0.14, hMax: 0.24, lift: 0.17, color: '#a9ddd4', mist: 0.55 },
    { seed: 8, f: 0.07, c: 0.085, p: 0.9, hMin: 0.2, hMax: 0.33, lift: 0.09, color: '#76c6bb', mist: 0.5 },
    { seed: 13, f: 0.15, c: 0.11, p: 0.88, hMin: 0.27, hMax: 0.45, lift: 0, color: '#3a9690', mist: 0.38 }
  ];
  // Big dark navy trunks that rise out of the top of the screen. Thin and lighter far away, wide and dark in front.
  const TRUNKS = [
    { seed: 21, f: 0.34, c: 0.5, p: 0.8, wMin: 0.032, wMax: 0.048, color: '#1d3659', rim: 0.1 },
    { seed: 34, f: 0.7, c: 1.1, p: 0.75, wMin: 0.07, wMax: 0.1, color: '#0e1b36', rim: 0.16 }
  ];
  function drawPines(ctx, L, dist, b) {
    const hh = L.ysc, chunk = b.c * hh, off = dist * b.f;
    const base = b.lift ? hh * (1 - b.lift) : surfY(L, 0) + 12;
    const c0 = Math.floor((off - chunk * 3) / chunk), c1 = Math.ceil((off + L.W + chunk * 3) / chunk);
    ctx.beginPath(); ctx.rect(0, base, L.W, L.H - base + 2); // forest floor under the trees, so no sky shows between them
    for (let c = c0; c <= c1; c++) {
      const r = rng(c * 3571 + b.seed * 9973);
      if (r() > b.p) continue;
      const h = (b.hMin + r() * (b.hMax - b.hMin)) * hh, w = h * (0.36 + r() * 0.08), x = c * chunk + r() * chunk - off;
      if (x + w < 0 || x - w > L.W) continue;
      for (let k = 0; k < 3; k++) { // three stacked tiers
        const yb = base - h * (0.12 + k * 0.27), yt = yb - h * 0.42, hw = w / 2 * (1 - k * 0.28);
        ctx.moveTo(x, yt); ctx.lineTo(x + hw, yb); ctx.lineTo(x - hw, yb); ctx.closePath();
      }
    }
    ctx.fillStyle = b.color; ctx.fill();
    const mh = b.hMax * hh * 0.85, g = ctx.createLinearGradient(0, base - mh, 0, base + 4); // mist hugging the foot of the trees
    g.addColorStop(0, 'rgba(226,247,240,0)'); g.addColorStop(1, 'rgba(226,247,240,' + b.mist + ')');
    ctx.fillStyle = g; ctx.fillRect(0, base - mh, L.W, mh + 4);
  }
  function drawTrunks(ctx, L, dist, b) {
    const hh = L.ysc, chunk = b.c * hh, off = dist * b.f, top = -(L.ysc + L.S * L.xc + L.H * 0.2);
    const c0 = Math.floor((off - chunk * 2) / chunk), c1 = Math.ceil((off + L.W + chunk * 2) / chunk);
    ctx.save();
    ctx.transform(1, -L.S, 0, 1, 0, L.ysc + L.S * L.xc + 6); // trunks stand on the slope line (local y = 0 is the snow surface)
    for (let c = c0; c <= c1; c++) {
      const r = rng(c * 7919 + b.seed * 104729);
      if (r() > b.p) continue;
      const w = (b.wMin + r() * (b.wMax - b.wMin)) * hh, x = c * chunk + r() * (chunk - w) - off + w / 2, fl = hh * 0.07;
      if (x + w < 0 || x - w > L.W) continue;
      ctx.beginPath(); // slight flare at the root, then straight up past the top edge
      ctx.moveTo(x - w * 0.64, 6); ctx.lineTo(x - w * 0.5, -fl); ctx.lineTo(x - w * 0.46, top); ctx.lineTo(x + w * 0.46, top); ctx.lineTo(x + w * 0.5, -fl); ctx.lineTo(x + w * 0.64, 6); ctx.closePath();
      ctx.fillStyle = b.color; ctx.fill();
      ctx.fillStyle = 'rgba(150,190,235,' + b.rim + ')'; ctx.fillRect(x - w * 0.3, top, w * 0.1, -fl - top); // soft bark highlight
    }
    ctx.restore();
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
  // Cream snowy slope. Its top edge is exactly the old surface line (surfY), so the traveller and props keep their coordinates.
  function drawGround(ctx, L, dist) {
    const { W, H, gs } = L, y0 = surfY(L, 0), y1 = surfY(L, W);
    const g = ctx.createLinearGradient(0, Math.min(y0, y1), 0, H);
    g.addColorStop(0, '#fdf8e8'); g.addColorStop(0.3, '#f4ebd2'); g.addColorStop(0.72, '#cfd7ca'); g.addColorStop(1, '#8fa8ac');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(W, y1); ctx.lineTo(W, H + 2); ctx.lineTo(0, H + 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = Math.max(2, 3 * gs); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(W, y1); ctx.stroke();
    // soft drifts that scroll with the ground (deterministic)
    ctx.save();
    ctx.transform(1, -L.S, 0, 1, 0, L.ysc + L.S * L.xc);
    const chunk = L.ch * 1.1, c0 = Math.floor((dist - chunk * 2) / chunk), c1 = Math.ceil((dist + W + chunk * 2) / chunk);
    for (let c = c0; c <= c1; c++) {
      const r = rng(c * 131 + 7);
      for (let i = 0; i < 2; i++) {
        const x = c * chunk + r() * chunk - dist, d = (16 + r() * 92) * gs, rw = (60 + r() * 120) * L.cs, rh = rw * 0.11;
        if (x + rw < 0 || x - rw > W) continue;
        ctx.fillStyle = 'rgba(140,165,175,.2)'; ctx.beginPath(); ctx.ellipse(x + rw * 0.08, d + rh * 0.9, rw, rh, 0, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(x, d, rw, rh, 0, 0, 6.2832); ctx.fill();
      }
    }
    ctx.restore();
  }
  function drawSky(ctx, L, dist) {
    const g = ctx.createLinearGradient(0, 0, 0, L.ysc);
    g.addColorStop(0, '#25a9ae'); g.addColorStop(0.5, '#6fd0c8'); g.addColorStop(1, '#cdeee3');
    ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, L.H);
    const sx = L.W * 0.74 + 6 * Math.sin(dist / 9000), sy = L.ysc * 0.3, sr = L.ysc * 0.07;
    const halo = ctx.createRadialGradient(sx, sy, sr * 0.4, sx, sy, sr * 5);
    halo.addColorStop(0, 'rgba(255,250,225,.9)'); halo.addColorStop(0.3, 'rgba(255,246,208,.45)'); halo.addColorStop(1, 'rgba(255,246,208,0)');
    ctx.fillStyle = halo; ctx.fillRect(sx - sr * 5, sy - sr * 5, sr * 10, sr * 10);
    ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 6.2832); ctx.fill();
  }
  // Everything behind the traveller. o.dusk = a cooler evening tint (used by the Camp so the fire reads).
  function drawWorld(ctx, L, dist, o) {
    o = o || {};
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    drawSky(ctx, L, dist);
    drawPines(ctx, L, dist, PINES[0]);
    drawPines(ctx, L, dist, PINES[1]);
    if (!o.noTrees) drawTrunks(ctx, L, dist, TRUNKS[0]);
    drawPines(ctx, L, dist, PINES[2]);
    if (!o.noTrees) drawTrunks(ctx, L, dist, TRUNKS[1]);
    drawGround(ctx, L, dist);
    drawProps(ctx, L, dist, PROPS.back);
    if (o.dusk) { ctx.fillStyle = 'rgba(16,36,72,.36)'; ctx.fillRect(0, 0, L.W, L.H); }
  }
  function drawFrontProps(ctx, L, dist) { drawProps(ctx, L, dist, PROPS.near); drawProps(ctx, L, dist, PROPS.close); }
  function drawShadow(ctx, L, x, y) {
    const shade = ctx.createRadialGradient(x, y, 1, x, y, L.ch * 0.26);
    shade.addColorStop(0, 'rgba(6,12,28,.38)'); shade.addColorStop(1, 'rgba(6,12,28,0)');
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.16); ctx.translate(-x, -y);
    ctx.fillStyle = shade; ctx.fillRect(x - L.ch * 0.3, y - L.ch * 0.3, L.ch * 0.6, L.ch * 0.6); ctx.restore();
  }
  function drawTraveller(ctx, L, frameName, x, y) {
    const im = img(frameName); if (!im) return;
    const s = L.cs;
    drawShadow(ctx, L, x, y);
    ctx.drawImage(im, x - CELL.anchor * s, y - CELL.base * s, CELL.w * s, CELL.h * s);
  }
  // Walk period (s) and distance per cycle (source px) of the traveller on screen: the world scrolls at the feet's speed.
  const gait = () => { const g = activeChar().sheet; return g || { seconds: T_CYCLE, cycleSrc: CYCLE_SRC }; };
  // Frame animation: the frames are shown exactly as delivered (no cross-fade, lean or bob; the motion is in the artwork).
  function drawSheet(ctx, L, g, im, ph, x, y) {
    const i = Math.floor(mod(ph, 1) * g.frames + 1e-6) % g.frames, s = L.cs;
    drawShadow(ctx, L, x, y);
    ctx.drawImage(im, (i % g.cols) * CELL.w, Math.floor(i / g.cols) * CELL.h, CELL.w, CELL.h, x - g.ax * s, y - g.base * s, CELL.w * s, CELL.h * s);
  }
  // Smooth walk for travellers without a frame animation (the girl). The 8 slot frames are cross-faded (never swapped), and a soft, continuous sway is added on top:
  // the upper body and the backpack lean and lag a little behind the legs, and the body rises and settles twice per cycle.
  // Everything is a function of the cycle phase, so pausing and resuming continues exactly where it stopped.
  let cell = null;
  const smooth = v => v * v * (3 - 2 * v);
  function drawWalker(ctx, L, ph, x, y) {
    const c = activeChar();
    if (c.sheet) { const sheet = img(c.sheet.name); if (sheet) drawSheet(ctx, L, c.sheet, sheet, ph, x, y); else drawTraveller(ctx, L, c.idle, x, y); return; }
    const p = mod(ph, 1) * 8, i = Math.floor(p) % 8, f = p - Math.floor(p);
    const a = img(c.walk[i]), b = img(c.walk[(i + 1) % 8]);
    if (!a || !b) { drawTraveller(ctx, L, c.walk[i], x, y); return; }
    if (!cell) { cell = doc.createElement('canvas'); cell.width = CELL.w; cell.height = CELL.h; }
    const k = cell.getContext('2d');
    k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'source-over'; k.globalAlpha = 1; k.clearRect(0, 0, CELL.w, CELL.h);
    if (a === b) k.drawImage(a, 0, 0);       // one pose in every slot: nothing to cross-fade
    else {
      k.globalCompositeOperation = 'lighter';   // adds premultiplied pixels: (1-f)*A + f*B, opaque body stays opaque
      k.globalAlpha = 1 - f; k.drawImage(a, 0, 0); k.globalAlpha = f; k.drawImage(b, 0, 0); k.globalAlpha = 1;
    }
    const s = L.cs, two = ph * 6.2832;
    drawShadow(ctx, L, x, y);
    const lean = Math.sin(two) * 6.5, lag = Math.sin(two - 0.9) * 3.2;   // source px at the top of the figure / of the backpack
    const rise = 1 + 0.007 * Math.sin(two * 2 + 0.6);                     // body rises and settles with each step; feet stay planted
    ctx.save(); ctx.translate(x, y); ctx.scale(1, rise);
    const SH = 14;
    for (let sy = 0; sy < CELL.h; sy += SH) {
      const hh = Math.min(SH + 1, CELL.h - sy), yc = sy + SH / 2;
      const up = Math.max(0, Math.min(1, (CELL.base - yc) / (CELL.base - 20)));
      const dx = lean * smooth(up) + lag * Math.exp(-(((yc - 190) / 110) ** 2));
      ctx.drawImage(cell, 0, sy, CELL.w, hh, (dx - CELL.anchor) * s, (sy - CELL.base) * s, CELL.w * s, hh * s);
    }
    ctx.restore();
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
    const now = Date.now(), t = runSeconds(now), g = gait(), dist = t * (g.cycleSrc * L.cs / g.seconds);
    const running = !!sess && sess.status === 'running' && !still;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWorld(ctx, L, dist);
    if (running) drawWalker(ctx, L, t / g.seconds, L.xc, L.yc); else drawTraveller(ctx, L, activeChar().idle, L.xc, L.yc);
    drawFrontProps(ctx, L, dist);
    drawSnow(ctx, L, t, dist);
    hud(t);
  }
  function status() {
    const running = sess && sess.status === 'running';
    els.view.dataset.state = sess ? sess.status : 'idle';
    els.toggle.textContent = running ? t('f.pause') : t('f.resume');
    els.toggle.setAttribute('aria-label', running ? t('f.pauseAria') : t('f.resumeAria'));
    hud.force = true;
    wakeLock(!!running);
  }
  function hud(secs) { // only the timer is shown; progress itself still lives in app.js (note: not named t, that is the translation function)
    const s = Math.floor(secs);
    if (s === lastShown && !hud.force) return;
    lastShown = s; hud.force = false;
    els.time.textContent = clock(s);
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
    els = { view: $('view-focus'), canvas: $('scene-canvas'), time: $('f-time'),
      toggle: $('f-toggle'), end: $('f-end'), ring: $('f-ring'), error: $('f-error'), loading: $('f-loading'), retry: $('f-retry'), music: $('f-music') };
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
    FTArt.onCharacterReady(() => { if (active && els) draw(); }); // the traveller's art arrived (or the choice changed): repaint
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
    const ready = Promise.all([FTArt.load(SCENE_ART), FTArt.loadTraveller()]);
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
  Object.assign(FTScene, { enter, leave, relang, layout, drawWorld, drawFrontProps, drawTraveller, drawWalker, character: activeChar, drawSnow, surfY, GROUND, CELL, rng });
  global.FTScene = FTScene;
})(window);
