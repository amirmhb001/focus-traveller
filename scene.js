/* Focus Traveller - Focus Scene.
   Illustrated forest parallax drawn on one canvas (blue night-teal sky, moon, layered mountains and misty pines, slim navy trunks, hanging branches, moss, ferns, cream snowy slope), the traveller walking with 8 separate frames, and a timer that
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

  // ---------- V12 forest: drawn in code (deterministic), heavy parts cached as small sprites ----------
  // Palette follows the approved Preview 3: blue night-teal sky, pale moon, layered blue mountains and pines, slim dark trunks,
  // hanging branches, dark canopy, moss + grass along the path, cream snow with sand tones, big teal ferns in the foreground.
  const mk = (w, h) => { const c = doc.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const vnoise = (x, seed) => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return lerp(hash(i * 374761 + seed) / 4294967296, hash((i + 1) * 374761 + seed) / 4294967296, s); };
  const ridged = (x, seed) => 1 - Math.abs(2 * (0.65 * vnoise(x, seed) + 0.35 * vnoise(x * 2.3, seed + 7)) - 1); // sharp peaks
  const wave = (x, p) => Math.sin(x * 0.045 + p) + 0.5 * Math.sin(x * 0.113 + p * 1.7);

  const PINES = [
    { seed: 3, f: 0.03, c: 0.07, p: 0.92, hMin: 0.14, hMax: 0.24, lift: 0.17, color: '#8fc0de', mist: 0.6 },
    { seed: 8, f: 0.07, c: 0.085, p: 0.9, hMin: 0.2, hMax: 0.33, lift: 0.09, color: '#5c9bc6', mist: 0.55 },
    { seed: 13, f: 0.15, c: 0.11, p: 0.88, hMin: 0.27, hMax: 0.45, lift: 0, color: '#285e90', mist: 0.4 }
  ];
  // Slim vertical trunks (the simple design of the first preview): straight, lightly textured, no knots.
  const TRUNKS = [
    { seed: 21, f: 0.34, c: 0.5, p: 0.8, wMin: 0.03, wMax: 0.044, color: '#1d4c70', grain: 0.16 },
    { seed: 34, f: 0.7, c: 1.1, p: 0.75, wMin: 0.055, wMax: 0.075, color: '#0b2a44', grain: 0.22 }
  ];
  function drawMountains(ctx, L, dist, f, amp, cw, seed, color, top) {
    const hh = L.ysc, off = dist * f, base = hh * 0.98, step = 14;
    ctx.beginPath(); ctx.moveTo(-step, base + 4);
    for (let x = -step; x <= L.W + step; x += step) ctx.lineTo(x, base - amp * hh * (0.12 + 0.88 * ridged((x + off) / (cw * hh), seed)));
    ctx.lineTo(L.W + step, base + 4); ctx.closePath();
    const g = ctx.createLinearGradient(0, base - amp * hh, 0, base);
    g.addColorStop(0, top); g.addColorStop(1, color); ctx.fillStyle = g; ctx.fill();
  }
  function mistBand(ctx, L, y, h, a) {
    const g = ctx.createLinearGradient(0, y - h, 0, y + h * 0.35);
    g.addColorStop(0, 'rgba(214,236,246,0)'); g.addColorStop(0.7, 'rgba(214,236,246,' + a + ')'); g.addColorStop(1, 'rgba(214,236,246,0)');
    ctx.fillStyle = g; ctx.fillRect(0, y - h, L.W, h * 1.35);
  }
  function drawPines(ctx, L, dist, b) {
    const hh = L.ysc, chunk = b.c * hh, off = dist * b.f;
    const base = b.lift ? hh * (1 - b.lift) : surfY(L, 0) + 12;
    const c0 = Math.floor((off - chunk * 3) / chunk), c1 = Math.ceil((off + L.W + chunk * 3) / chunk);
    ctx.beginPath(); ctx.rect(0, base, L.W, L.H - base + 2); // forest floor under the trees, so no sky shows between them
    for (let c = c0; c <= c1; c++) {
      const r = rng(c * 3571 + b.seed * 9973);
      if (r() > b.p) continue;
      const h = (b.hMin + r() * (b.hMax - b.hMin)) * hh, w = h * (0.34 + r() * 0.08), x = c * chunk + r() * chunk - off;
      if (x + w < 0 || x - w > L.W) continue;
      for (let k = 0; k < 4; k++) { // four stacked, slightly ragged tiers
        const yb = base - h * (0.08 + k * 0.215), yt = yb - h * 0.34, hw = w / 2 * (1 - k * 0.22);
        ctx.moveTo(x, yt); ctx.lineTo(x + hw * 0.55, yb - (yb - yt) * 0.42); ctx.lineTo(x + hw, yb); ctx.lineTo(x, yb - h * 0.03); ctx.lineTo(x - hw, yb); ctx.lineTo(x - hw * 0.55, yb - (yb - yt) * 0.42); ctx.closePath();
      }
    }
    ctx.fillStyle = b.color; ctx.fill();
    const mh = b.hMax * hh * 0.9, g = ctx.createLinearGradient(0, base - mh, 0, base + 4); // mist hugging the foot of the trees
    g.addColorStop(0, 'rgba(214,236,246,0)'); g.addColorStop(1, 'rgba(214,236,246,' + b.mist + ')');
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
      const j = w * 0.03, j2 = (r() - 0.5) * j * 2, j3 = (r() - 0.5) * j * 2;
      ctx.beginPath(); // slight flare at the root, then straight up past the top edge (tiny hand-painted wobble on the edges)
      ctx.moveTo(x - w * 0.62, 6); ctx.lineTo(x - w * 0.5 + j2, -fl); ctx.lineTo(x - w * 0.47 + j3, top * 0.5); ctx.lineTo(x - w * 0.46, top);
      ctx.lineTo(x + w * 0.46, top); ctx.lineTo(x + w * 0.47 - j2, top * 0.5); ctx.lineTo(x + w * 0.5 - j3, -fl); ctx.lineTo(x + w * 0.62, 6); ctx.closePath();
      ctx.fillStyle = b.color; ctx.fill();
      ctx.fillStyle = 'rgba(120,180,225,' + b.grain * 0.55 + ')'; ctx.fillRect(x - w * 0.32, top, w * 0.07, -fl - top); // cool rim light
      ctx.fillStyle = 'rgba(2,14,28,' + b.grain * 1.4 + ')'; ctx.fillRect(x + w * 0.22, top, w * 0.2, -fl - top);    // shade side
      ctx.lineWidth = Math.max(1, w * 0.018); ctx.strokeStyle = 'rgba(150,200,235,' + b.grain * 0.5 + ')'; ctx.beginPath(); // a few fine bark lines
      for (let i = 0; i < 4; i++) { const gx = x + (r() - 0.5) * w * 0.7; ctx.moveTo(gx, -fl - r() * hh * 0.05); ctx.lineTo(gx + (r() - 0.5) * 2, -fl - hh * (0.3 + r() * 0.5)); }
      ctx.stroke();
    }
    ctx.restore();
  }

  // ----- Cached sprites (built once per canvas size): hanging branches, canopy, mist puff, ferns and tufts -----
  const SPR = { key: '', branch: [], plant: [], tuft: [], canopy: null, puff: null };
  const LEAF = ['#123f57', '#18566d', '#1e6479', '#287386', '#0f364d'];
  function buildBranch(w, h, k, seed) {
    const cv = mk(w * k, h * k), c = cv.getContext('2d'), r = rng(seed); c.scale(k, k);
    const x0 = -8, y0 = h * (0.03 + r() * 0.05), x1 = w * (0.86 + r() * 0.12), y1 = h * (0.5 + r() * 0.25), cx = w * 0.46, cy = y0 + h * (r() * 0.08 - 0.04);
    const N = 26, pts = [];
    for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; pts.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1, t]); }
    const leaf = (x, y, ang, len, col) => { // angular, pointed leaf
      const wd = len * 0.3, ca = Math.cos(ang), sa = Math.sin(ang);
      const P = (d, s) => [x + ca * d - sa * s, y + sa * d + ca * s];
      const a = P(len * 0.38, wd), b = P(len, 0), d = P(len * 0.4, -wd * 0.85), e = P(len * 0.12, -wd * 0.3);
      c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.lineTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill();
    };
    for (let i = 2; i <= N; i++) {
      const [x, y, t] = pts[i], p0 = pts[i - 1], tan = Math.atan2(y - p0[1], x - p0[0]);
      const n = 3 + (r() < 0.5 ? 1 : 0);
      for (let j = 0; j < n; j++) {
        const side = j % 2 ? -1 : 1, ang = tan + side * (0.55 + r() * 0.85) + 0.5, len = h * (0.17 + r() * 0.16) * (1 - t * 0.3);
        leaf(x + (r() - 0.5) * 4, y + (r() - 0.5) * 4, ang, len, LEAF[Math.floor(r() * LEAF.length)]);
      }
    }
    c.fillStyle = '#081f31'; c.beginPath(); // dark tapering limb on top of the leaves
    for (let i = 0; i <= N; i++) { const p = pts[i], wd = (1 - p[2]) * h * 0.035 + 1.1; (i ? c.lineTo : c.moveTo).call(c, p[0], p[1] - wd); }
    for (let i = N; i >= 0; i--) { const p = pts[i], wd = (1 - p[2]) * h * 0.035 + 1.1; c.lineTo(p[0], p[1] + wd); }
    c.closePath(); c.fill();
    return cv;
  }
  function buildCanopy(w, h, k) {
    const cv = mk(w * k, h * k), c = cv.getContext('2d'), r = rng(77); c.scale(k, k);
    c.fillStyle = '#082a40'; c.fillRect(0, 0, w, h * 0.45);
    const cols = ['#0a3350', '#0d3f5c', '#082a42', '#0b3a56'];
    for (let i = 0; i < 46; i++) {
      const x = r() * w, y = r() * h * 0.7, rx = 22 + r() * 50, ry = rx * (0.35 + r() * 0.3);
      c.fillStyle = cols[i % cols.length]; c.globalAlpha = 0.5 + r() * 0.4;
      for (const dx of [-w, 0, w]) { c.beginPath(); c.ellipse(x + dx, y, rx, ry, 0, 0, 6.2832); c.fill(); } // wrapped copies: the strip tiles without a seam
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'destination-in';
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    return cv;
  }
  const PLANT_TEAL = ['#0c4a5c', '#126a74', '#0a3a50', '#1b8587', '#0f5766'];
  const PLANT_GREEN = ['#2c7455', '#3d9166', '#5aae78', '#22604b', '#4a9b6c'];
  // kind 0 = spiky fern, 1 = broad leaves, 2 = mixed. accent = add a couple of amber leaves (as in the preview).
  function buildPlant(w, h, k, seed, kind, cols, accent) {
    const cv = mk(w * k, h * k), c = cv.getContext('2d'), r = rng(seed); c.scale(k, k);
    const n = kind === 1 ? 6 : 9 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * 2.4 + (r() - 0.5) * 0.3, broad = kind === 1 || (kind === 2 && i % 3 === 1);
      const len = h * (0.55 + r() * 0.45) * (1 - Math.abs(a) * 0.1), bx = w / 2 + (r() - 0.5) * w * 0.14, by = h + 2;
      const tx = bx + Math.sin(a) * len, ty = by - Math.cos(a) * len, bend = (r() < 0.5 ? -1 : 1) * len * 0.2;
      const mx = (bx + tx) / 2 + Math.cos(a) * bend, my = (by + ty) / 2 + Math.sin(a) * bend;
      const bw = broad ? len * 0.2 : len * 0.06 + 1.2, px = Math.cos(a), py = Math.sin(a);
      const amber = accent && (i === 2 || i === n - 3);
      c.fillStyle = amber ? (i === 2 ? '#e49a3d' : '#c97b2e') : cols[Math.floor(r() * cols.length)];
      c.beginPath(); c.moveTo(bx - px * bw * 0.3, by - py * bw * 0.3);
      c.quadraticCurveTo(mx - px * bw, my - py * bw, tx, ty); c.quadraticCurveTo(mx + px * bw, my + py * bw, bx + px * bw * 0.3, by + py * bw * 0.3); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(190,235,225,.16)'; c.lineWidth = 1; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(mx, my, tx, ty); c.stroke();
    }
    return cv;
  }
  function sprites(L, k) {
    const key = Math.round(L.W) + 'x' + Math.round(L.H) + '@' + k;
    if (SPR.key === key) return SPR;
    const W = L.W, H = L.H;
    SPR.key = key;
    SPR.branch = [0, 1, 2].map(i => buildBranch(Math.round(W * 1.05), Math.round(H * 0.34), k, 101 + i * 17));
    SPR.canopy = buildCanopy(Math.round(W * 1.25), Math.round(H * 0.2), k);
    SPR.plant = [buildPlant(Math.round(H * 0.27), Math.round(H * 0.14), k, 5, 0, PLANT_TEAL, true), buildPlant(Math.round(H * 0.26), Math.round(H * 0.135), k, 9, 2, PLANT_TEAL, true),
      buildPlant(Math.round(H * 0.24), Math.round(H * 0.13), k, 14, 1, PLANT_TEAL, true)];
    SPR.tuft = [buildPlant(Math.round(H * 0.075), Math.round(H * 0.055), k, 21, 0, PLANT_GREEN, false), buildPlant(Math.round(H * 0.07), Math.round(H * 0.05), k, 26, 2, PLANT_TEAL, false),
      buildPlant(Math.round(H * 0.06), Math.round(H * 0.045), k, 31, 0, PLANT_GREEN, false)];
    const pc = mk(256 * k, 128 * k), p = pc.getContext('2d'); p.scale(k, k);
    const g = p.createRadialGradient(128, 64, 4, 128, 64, 128); g.addColorStop(0, 'rgba(226,243,250,.85)'); g.addColorStop(1, 'rgba(226,243,250,0)');
    p.save(); p.scale(1, 0.5); p.fillStyle = g; p.fillRect(0, 0, 256, 256); p.restore(); SPR.puff = pc;
    return SPR;
  }
  // Hanging branches (dark limb, angular teal leaves) and the soft dark canopy at the top. Parallax is deliberately small.
  function drawBranches(ctx, L, dist, S) {
    const W = L.W, H = L.H, bw = S.branch[0].width / (ctx.getTransform().a || 1), chunk = W * 0.55, off = dist * 0.45;
    const c0 = Math.floor((off - bw) / chunk), c1 = Math.ceil((off + W) / chunk);
    for (let c = c0; c <= c1; c++) {
      const r = rng(c * 4099 + 17);
      if (r() > 0.9) continue;
      const i = Math.floor(r() * 3), right = r() < 0.5, x = c * chunk + r() * chunk * 0.3 - off, y = H * (0.01 + r() * 0.05), s = S.branch[i];
      const k = ctx.getTransform().a || 1, w = s.width / k, h = s.height / k;
      if (right) { ctx.save(); ctx.translate(x + w, 0); ctx.scale(-1, 1); ctx.drawImage(s, 0, y, w, h); ctx.restore(); } // mirrored: grows from the right
      else ctx.drawImage(s, x, y, w, h);
    }
    const cw = S.canopy.width / (ctx.getTransform().a || 1), ch = S.canopy.height / (ctx.getTransform().a || 1), ox = -mod(dist * 0.12, cw);
    for (let x = ox; x < W; x += cw) ctx.drawImage(S.canopy, x, 0, cw, ch);
  }
  function drawMist(ctx, L, dist, S, y, n, a) {
    const k = ctx.getTransform().a || 1, pw = L.W * 0.8, ph = pw * 0.22;
    ctx.globalAlpha = a;
    for (let i = 0; i < n; i++) { const x = mod(i * L.W * 0.53 + dist * 0.05 * (1 + i * 0.25), L.W + pw) - pw; ctx.drawImage(S.puff, x, y - ph * 0.5 + (i % 2) * ph * 0.25, pw, ph); }
    ctx.globalAlpha = 1;
  }
  // ----- Path edge: dark green hedge, two moss layers, dry grass blades. Every layer is attached to the ORIGINAL surface line (surfY). -----
  function mossStrip(ctx, L, dist, up, down, ph, color) {
    const step = 10, x0 = -step, x1 = L.W + step;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += step) { const y = surfY(L, x) - up * (1 + 0.3 * wave((x + dist) / L.cs, ph)); x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    for (let x = x1; x >= x0; x -= step) ctx.lineTo(x, surfY(L, x) + down * (1 + 0.25 * wave((x + dist) / L.cs, ph + 2)));
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  function drawBlades(ctx, L, dist) {
    const cols = ['#c7c985', '#a9bc6a', '#6fae78'], cw = 64;
    for (let ci = 0; ci < 3; ci++) {
      ctx.beginPath();
      for (let c = Math.floor((dist - cw) / cw); c <= Math.ceil((dist + L.W + cw) / cw); c++) {
        const r = rng(c * 977 + 3);
        for (let i = 0; i < 9; i++) {
          const xw = c * cw + r() * cw, h = (7 + r() * 17) * L.gs, lean = (r() - 0.5) * 9 * L.gs;
          if (i % 3 !== ci) continue;
          const xs = xw - dist, yb = surfY(L, xs) - 11 * L.gs * (1 + 0.3 * wave(xw / L.cs, 3)) + 2 * L.gs;
          ctx.moveTo(xs - 1.5 * L.gs, yb); ctx.lineTo(xs + lean, yb - h); ctx.lineTo(xs + 1.5 * L.gs, yb);
        }
      }
      ctx.fillStyle = cols[ci]; ctx.fill();
    }
  }
  // Cream snow slope. Its top edge is exactly the old surface line (surfY), so the traveller and props keep their coordinates.
  function drawGround(ctx, L, dist) {
    const { W, H, gs } = L, y0 = surfY(L, 0), y1 = surfY(L, W);
    const g = ctx.createLinearGradient(0, Math.min(y0, y1), 0, H);
    g.addColorStop(0, '#f4ead2'); g.addColorStop(0.28, '#eee2c4'); g.addColorStop(0.62, '#e6d4ac'); g.addColorStop(1, '#d6a96f');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(W, y1); ctx.lineTo(W, H + 2); ctx.lineTo(0, H + 2); ctx.closePath(); ctx.fill();
    // snow texture: long soft streaks and drifts that scroll with the ground (deterministic), in the slope's own coordinates
    ctx.save();
    ctx.transform(1, -L.S, 0, 1, 0, L.ysc + L.S * L.xc);
    const chunk = L.ch * 1.1, c0 = Math.floor((dist - chunk * 3) / chunk), c1 = Math.ceil((dist + W + chunk * 3) / chunk);
    for (let pass = 0; pass < 3; pass++) {
      ctx.beginPath();
      for (let c = c0; c <= c1; c++) {
        const r = rng(c * 131 + 7);
        for (let i = 0; i < 9; i++) {
          const x = c * chunk + r() * chunk - dist, d = (14 + r() * 150) * gs, rw = (50 + r() * 190) * L.cs, rh = pass === 2 ? rw * 0.09 : Math.max(0.7, rw * 0.012 + r() * 1.2);
          if (i % 3 !== pass || x + rw < 0 || x - rw > W) continue;
          ctx.moveTo(x + rw, d); ctx.ellipse(x, d, rw, rh, 0, 0, 6.2832);
        }
      }
      ctx.fillStyle = pass === 0 ? 'rgba(255,255,255,.6)' : pass === 1 ? 'rgba(160,132,88,.28)' : 'rgba(255,255,255,.4)'; ctx.fill();
    }
    ctx.beginPath(); // warm sand patches low on the slope
    for (let c = c0; c <= c1; c++) { const r = rng(c * 53 + 11); if (r() < 0.45) continue; const x = c * chunk + r() * chunk - dist, d = (150 + r() * 90) * gs, rw = (120 + r() * 150) * L.cs; ctx.moveTo(x + rw, d); ctx.ellipse(x, d, rw, rw * 0.13, 0, 0, 6.2832); }
    ctx.fillStyle = 'rgba(214,150,82,.2)'; ctx.fill();
    ctx.restore();
    mossStrip(ctx, L, dist, 30 * gs, 3 * gs, 0.4, '#2a6a69');       // dark teal-green hedge behind the path edge
    mossStrip(ctx, L, dist, 16 * gs, 9 * gs, 2.1, '#2f7a62');       // moss
    mossStrip(ctx, L, dist, 7 * gs, 15 * gs, 4.3, '#4f9d72');       // light moss, falls onto the snow
    ctx.beginPath(); // thin pale edge where the moss meets the snow
    for (let x = -10; x <= W + 10; x += 10) { const y = surfY(L, x) + 13 * gs * (1 + 0.25 * wave((x + dist) / L.cs, 6.3)); x === -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.strokeStyle = 'rgba(255,252,240,.55)'; ctx.lineWidth = Math.max(1, 1.5 * gs); ctx.stroke();
    drawBlades(ctx, L, dist);
  }
  // Small undergrowth tufts that sit on the path edge (move exactly with the ground).
  function drawUndergrowth(ctx, L, dist, S) {
    const k = ctx.getTransform().a || 1, chunk = 330, c0 = Math.floor((dist - 200) / chunk) - 1, c1 = Math.ceil((dist + L.W + 200) / chunk) + 1;
    for (let c = c0; c <= c1; c++) {
      const r = rng(c * 6151 + 31);
      for (let i = 0; i < 2; i++) {
        const keep = r() < 0.65, s = S.tuft[Math.floor(r() * 3)], x = c * chunk + r() * chunk - dist, d = (8 + r() * 26) * L.gs, flip = r() < 0.5, sc = 0.75 + r() * 0.5;
        if (!keep) continue;
        const w = s.width / k * sc, h = s.height / k * sc;
        if (x + w < 0 || x - w > L.W) continue;
        const y = surfY(L, x) + d;
        if (flip) { ctx.save(); ctx.translate(x + w / 2, 0); ctx.scale(-1, 1); ctx.drawImage(s, 0, y - h, w, h); ctx.restore(); } else ctx.drawImage(s, x - w / 2, y - h, w, h);
      }
    }
  }
  function drawSky(ctx, L, dist) {
    const g = ctx.createLinearGradient(0, 0, 0, L.ysc);
    g.addColorStop(0, '#1f4c75'); g.addColorStop(0.35, '#3f7dac'); g.addColorStop(0.7, '#78b2d6'); g.addColorStop(1, '#bcdeee');
    ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, L.H);
    const sx = L.W * 0.6 + 5 * Math.sin(dist / 9000), sy = L.ysc * 0.36, sr = L.ysc * 0.047;
    const halo = ctx.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 3.6);
    halo.addColorStop(0, 'rgba(235,245,250,.32)'); halo.addColorStop(1, 'rgba(235,245,250,0)');
    ctx.fillStyle = halo; ctx.fillRect(sx - sr * 4, sy - sr * 4, sr * 8, sr * 8);
    ctx.fillStyle = '#e6eff2'; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 6.2832); ctx.fill();
    // thin streaky clouds, almost still
    const r = rng(41), cw = L.W + 400;
    ctx.fillStyle = 'rgba(228,242,250,.55)';
    for (let i = 0; i < 7; i++) {
      const y = L.ysc * (0.3 + r() * 0.3), w = L.W * (0.18 + r() * 0.3), x = mod(r() * cw - dist * 0.012, cw) - 200, hgt = Math.max(2, L.ysc * 0.006);
      ctx.beginPath(); ctx.ellipse(x + w / 2, y, w / 2, hgt, 0, 0, 6.2832); ctx.fill();
    }
  }
  // Everything behind the traveller. o.dusk = a cooler evening tint (used by the Camp so the fire reads).
  function drawWorld(ctx, L, dist, o) {
    o = o || {};
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const S = sprites(L, ctx.getTransform().a || 1), hh = L.ysc;
    drawSky(ctx, L, dist);
    drawMountains(ctx, L, dist, 0.012, 0.36, 1.3, 5, '#aed6ea', '#7fb4d8');
    mistBand(ctx, L, hh * 0.9, hh * 0.18, 0.5);
    drawMountains(ctx, L, dist, 0.025, 0.24, 0.9, 12, '#95c5e0', '#5f9bc7');
    drawPines(ctx, L, dist, PINES[0]);
    drawPines(ctx, L, dist, PINES[1]);
    drawMist(ctx, L, dist, S, hh * 0.86, 4, 0.55);
    if (!o.noTrees) drawTrunks(ctx, L, dist, TRUNKS[0]);
    drawPines(ctx, L, dist, PINES[2]);
    drawMist(ctx, L, dist, S, hh * 0.95, 3, 0.4);
    if (!o.noTrees) drawTrunks(ctx, L, dist, TRUNKS[1]);
    if (!o.noTrees) drawBranches(ctx, L, dist, S);
    drawGround(ctx, L, dist);
    drawUndergrowth(ctx, L, dist, S);
    if (o.dusk) { ctx.fillStyle = 'rgba(16,36,72,.36)'; ctx.fillRect(0, 0, L.W, L.H); }
  }
  // In front of the traveller: big teal ferns and leaves at the bottom edge, plus a little low mist. They stay below the feet.
  function drawFrontProps(ctx, L, dist) {
    const k = ctx.getTransform().a || 1, S = sprites(L, k), chunk = L.W * 0.5, off = dist * 1.35;
    const c0 = Math.floor((off - L.W * 0.5) / chunk) - 1, c1 = Math.ceil((off + L.W * 1.2) / chunk) + 1;
    for (let c = c0; c <= c1; c++) {
      const r = rng(c * 8123 + 59);
      if (r() > 0.88) continue;
      const s = S.plant[Math.floor(r() * 3)], flip = r() < 0.5, sc = 0.85 + r() * 0.22, x = c * chunk + r() * chunk - off, w = s.width / k * sc, h = s.height / k * sc;
      if (x + w < 0 || x - w > L.W) continue;
      const y = L.H + L.H * 0.012;
      if (flip) { ctx.save(); ctx.translate(x + w / 2, 0); ctx.scale(-1, 1); ctx.drawImage(s, 0, y - h, w, h); ctx.restore(); } else ctx.drawImage(s, x - w / 2, y - h, w, h);
    }
  }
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
