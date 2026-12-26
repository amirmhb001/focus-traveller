/* V25.13: repeating large trees. Based on V25.12: one shared world for Portrait and Landscape; only the camera {u, top, off} differs. */
/* V25.9 (painted ground): Portrait art direction. LAYOUT holds every position, normalised 0..1:
   x = centre / design width (900), base = bottom edge / 1900, h = height / 1900. Array order = draw order. */
(function (g) {
  'use strict';
  /* Ground anchors: sink = share of the sprite hidden below the contact line, blades = grass drawn over the foot,
     rot = largest tilt in radians, shadow = contact shadow strength. */
  const A = {
    rock: { sink: 0.16, blades: 26, rot: 0.04, shadow: 0.55 }, fern: { sink: 0.07, blades: 14, rot: 0.07, shadow: 0.45 },
    bush: { sink: 0.2, blades: 40, rot: 0.04, shadow: 0.45 }, flower: { sink: 0.14, blades: 24, rot: 0.08, shadow: 0.3 },
    det: { sink: 0.2, blades: 38, rot: 0.03, shadow: 0.45 }, pine: { sink: 0.06, blades: 0, rot: 0.015, shadow: 0.5 }, fence: { sink: 0.04, blades: 0, rot: 0, shadow: 0 }
  };
  const LAYOUT = {
    sky: { top: -0.22, speed: 0.025 }, mountains: { left: -0.045, width: 1.39, base: 0.655, speed: 0.06 }, forest: { speed: 0.22 },
    pines: { speed: 0.5, chunk: 430 },
    tree: { left: 0, base: 0.67, h: 0.67 },   // large trees: opening Tree 1, then repeats 40-50 s apart (same base and height)
    // opening composition: x in design widths, base and height in 1900ths
    opening: [['fence', 0.95, 0.664, 0.092]]
  };
  const names = ['sky', 'mountains', 'forest', 'tree', 'tree2', 'tree3', 'tree4', 'ground', 'lip', 'pine0', 'pine1', 'fence'];
  const img = {};
  const P = { ready: false, feet: 0.715, follow: 0.49, charH: 0.245, layout: LAYOUT };
  P.load = () => Promise.all(names.map(n => new Promise((res, rej) => {
    const im = new Image(); im.onload = () => { img[n] = im; res(); }; im.onerror = rej; im.src = './assets/portrait/' + n + '.webp';
  }))).then(() => { P.ready = true; }, () => { P.ready = false; });

  const REF = 390 * 1900 / 844; let off = 0, now = 0;   // seconds of walking; sway stops when the traveller pauses
  // deterministic variation: the same world position always gets the same objects
  function rnd(seed) {
    let a = seed * 2654435761 >>> 0;
    return () => { a = a + 0x6D2B79F5 >>> 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function blades(c, x, y, w, n, r) {
    for (let i = 0; i < n; i++) {
      const bx = x + (r() - 0.5) * w, h = (7 + r() * 20) * Math.max(1, w / 150);
      c.fillStyle = ['#6c8434', '#86903c', '#4e682e', '#9c9446'][i % 4];
      c.beginPath(); c.moveTo(bx - 2.6, y + 5); c.lineTo(bx + 2.6, y + 5); c.lineTo(bx + (r() - 0.5) * 16, y - h); c.fill();
    }
  }
  // o = {n, x (screen), y (contact line), h, flip, rot, seed}
  function put(c, o) {
    const im = img[o.n], a = A[o.n.replace(/\d+$/, '')], h = o.h, w = h * (o.n === 'fence' ? 1300 / 651 : im.width / im.height);
    if (a.shadow) {
      c.save(); c.translate(o.x, o.y - 2); c.scale(1, 0.17);
      const gr = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.55);
      gr.addColorStop(0, 'rgba(18,26,14,' + a.shadow + ')'); gr.addColorStop(1, 'rgba(18,26,14,0)');
      c.fillStyle = gr; c.fillRect(-w, -w, 2 * w, 2 * w); c.restore();
    }
    c.save(); c.translate(o.x, o.y);
    if (o.n[0] !== 'r' && o.n !== 'fence') c.transform(1, 0, 0.014 * Math.sin(now * 1.7 + o.seed), 1, 0, 0);
    c.rotate(o.rot || 0); if (o.flip) c.scale(-1, 1);
    const hh = o.n === 'fence' ? w * im.height / im.width : h;
    c.drawImage(im, -w / 2, -h * (1 - a.sink), w, hh); c.restore();
    blades(c, o.x, o.y, w * 0.8, a.blades, rnd(o.seed + 7));
  }

  function objects(vw, s) {
    const out = [], chunk = 330;
    for (let i = Math.max(0, Math.floor((s - 500 - off) / chunk)); i <= (s + vw + 500 - off) / chunk; i++) {
      const r = rnd(i * 2 + 2002), start = i * chunk;
      if (start < REF + 60) continue;
      const cx = start + r() * chunk;
      /* one fence per view: opening fence, then every 13th chunk (gap >= 3960 units, wider than a phone Landscape view) */
      if (i >= 17 && (i - 17) % 13 === 0) out.push({ n: 'fence', x: cx + 120, y: 1262, h: 175, seed: i });
    }
    LAYOUT.opening.forEach(([n, x, base, h]) => out.push({ n, x: x * REF, y: base * 1900, h: h * 1900, seed: 3 }));
    return out.filter(o => o.n !== 'fence' || !besideTree(o.x)).map(o => Object.assign(o, { x: o.x - s + off })).filter(o => o.x > -500 && o.x < vw + 500);
  }

  /* Repeating large trees: same base line, height and draw layer as Tree 1. V = walk speed in design units per second. */
  const BOTTOM = { tree: 1249, tree2: 1238, tree3: 1240, tree4: 1241 }, V = 154, WALKER = 430, PATCH = { tree2: [151, 1048], tree3: [104, 1041], tree4: [176, 1109], tree: [11, 1000] };
  const fenceX = m => { const i = 17 + 13 * m; return i * 330 + rnd(i * 2 + 2002)() * 330 + 120; };
  const made = [];
  /* 40-50 s apart. A fence (half width 175) may never touch a tree's root patch (half width about 485). */
  const clear = x => { for (let m = Math.max(0, Math.floor((x - fenceX(0)) / 4290) - 1), e = m + 3; m <= e; m++) if (Math.abs(x - fenceX(m)) < 660) return false; return true; };
  function landmark(n) {
    while (made.length < n) {
      const k = made.length, prev = k ? made[k - 1].x : 212;   // 212 = centre of the opening Tree 1
      const want = prev + [45, 43, 47][k % 3] * V, lo = prev + 40 * V, hi = prev + 50 * V;
      let x = null;
      for (let d = 0; x === null && d <= 10 * V; d += 20) for (const q of [want + d, want - d]) if (q >= lo && q <= hi && clear(q)) { x = q; break; }
      made.push({ name: ['tree2', 'tree3', 'tree4', 'tree'][k % 4], x: x === null ? want : x });
    }
    return made[n - 1];
  }
  P.landmarks = count => Array.from({ length: count }, (_, i) => landmark(i + 1));
  function repeats(c, vw, s, by, th) {
    for (let n = 1; ; n++) {
      const L = landmark(n), im = img[L.name], tw = th * im.width / im.height, k = th / im.height, tx = L.x - tw / 2 - s + off;
      if (tx > vw + 100) return;
      if (tx + tw < -100) continue;
      const dy = (1249 - BOTTOM[L.name]) * k, pa = PATCH[L.name];
      c.save(); c.translate(tx, by); c.transform(1, 0, 0.0035 * Math.sin(now * 1.1), 1, 0, 0); c.drawImage(im, 0, -th + dy, tw, th); c.restore();
      const lw = img.lip.width * 1.8;
      c.save(); c.beginPath(); c.rect(tx + pa[0] * k - 20, by - 90, (pa[1] - pa[0]) * k + 40, 200); c.clip();
      for (let x = (((off - s) % lw) + lw) % lw - lw; x < vw; x += lw) c.drawImage(img.lip, x, by - 52, lw + 1, img.lip.height * 1.8);
      c.restore();
    }
  }

  /* A fence piece is left out when it overlaps a large tree or stands right beside it (less than 100 units from its crown).
     Tree half width 630 + fence half width 175 + 100. All other fence pieces keep their places. */
  const BESIDE = 905;
  function besideTree(x) {
    if (Math.abs(x - 212) < BESIDE) return true;   // the opening Tree 1
    for (let n = 1; ; n++) { const t = landmark(n).x; if (Math.abs(x - t) < BESIDE) return true; if (t > x + BESIDE) return false; }
  }

  // pine feet sit behind the painted grass edge of the ground strip
  function pines(c, vw, s) {
    const m = s * LAYOUT.pines.speed, ch = LAYOUT.pines.chunk, list = [['pine0', 0.875 * REF, 330], ['pine1', 0.135 * REF, 250], ['pine0', 0.66 * REF, 165]];
    for (let i = Math.floor((m - 300 - off) / ch); i <= (m + vw + 300 - off) / ch; i++) {
      const r = rnd(i + 5005);
      if ((i >= 0 && i * ch < REF) || r() < 0.12) continue;
      for (let k = 0, n = 1 + Math.floor(r() * 3); k < n; k++) { const q = [r() < 0.5 ? 'pine0' : 'pine1', i * ch + r() * ch, 200 + r() * r() * 330, r() < 0.5]; if (i >= 0 || q[1] < -200) list.push(q); }
    }
    list.sort((a, b) => a[2] - b[2]).forEach(([n, x, h, flip]) => {
      const px = x - m + off, im = img[n], w = h * im.width / im.height;
      if (px < -w || px > vw + w) return;
      c.save(); c.translate(px, 1232 + h * 0.07); c.transform(1, 0, 0.003 * Math.sin(now * 1.3 + x), 1, 0, 0); if (flip) c.scale(-1, 1);
      c.drawImage(im, -w / 2, -h, w, h); c.restore();
    });
  }
  // the painted ground strip is seamless: top edge at 1168, 1.8 design units per source px
  function ground(c, vw, s) {
    const im = img.ground, k = 1.8, w = im.width * k;
    for (let x = (((off - s) % w) + w) % w - w; x < vw; x += w) c.drawImage(im, x, 1150, w + 1, im.height * k);
  }
  function strip(c, vw, im, left, y, w, h, move) {
    for (let x = (((left + off - move) % w) + w) % w - w; x < vw; x += w) c.drawImage(im, x, y, w + 1, h);
  }
  function mist(c, vw, y, h, a) {
    const gr = c.createLinearGradient(0, y - h, 0, y + h);
    gr.addColorStop(0, 'rgba(206,196,232,0)'); gr.addColorStop(0.5, 'rgba(206,196,232,' + a + ')'); gr.addColorStop(1, 'rgba(206,196,232,0)');
    c.fillStyle = gr; c.fillRect(0, y - h, vw, 2 * h);
  }
  function begin(c, H) { c.save(); c.scale(H / 1900, H / 1900); }
  P.back = (c, W, H, s, cam) => {
    const u = cam.u, vw = W / u; off = cam.off;
    now = s / 213;
    c.save(); c.scale(u, u); c.translate(0, -cam.top);
    const sky = img.sky, sw = 900;
    const room = 200, move = room * (1 - Math.cos(s * LAYOUT.sky.speed / 100)) / 2;
    { const th = (sw + room) * 1822 / 863, tw = th * sky.width / sky.height, x0 = off - (tw - sw - room) / 2 - move; for (let n = Math.floor(-x0 / tw), x = x0 + n * tw; x < vw; n++, x += tw) { c.save(); if (n % 2) { c.translate(x + tw, 0); c.scale(-1, 1); c.drawImage(sky, 0, LAYOUT.sky.top * 1900, tw + 1, th); } else c.drawImage(sky, x, LAYOUT.sky.top * 1900, tw + 1, th); c.restore(); } }
    const M = LAYOUT.mountains, m = img.mountains, k = M.width * 900 / 1300;
    const mk = 603 / 690, mw = m.width * mk, mh = m.height * mk, top = M.base * 1900 - mh;
    strip(c, vw, m, M.left * 900, top, mw, mh, s * M.speed);
    mist(c, vw, 930, 120, 0.3);
    const fo = img.forest;
    strip(c, vw, fo, M.left * 900, M.base * 1900 - fo.height * k, fo.width * k, fo.height * k, s * LAYOUT.forest.speed);
    mist(c, vw, 1090, 90, 0.4 + 0.06 * Math.sin(now * 0.5));
    c.fillStyle = '#35566a'; c.fillRect(0, M.base * 1900 - 6, vw, 80);
    pines(c, vw, s);
    ground(c, vw, s);
    const T = LAYOUT.tree, th = T.h * 1900, tw = th * img.tree.width / img.tree.height, tx = T.left * 900 - (tw - th * 1024 / 1536) - s + off;
    if (tx + tw > 0) {
      const by = T.base * 1900;
      c.save(); c.translate(tx, by); c.transform(1, 0, 0.0035 * Math.sin(now * 1.1), 1, 0, 0);
      c.drawImage(img.tree, 0, -th, tw, th); c.restore();
      const lw = img.lip.width * 1.8;   // painted grass over the roots, moving with the ground
      c.save(); c.beginPath(); c.rect(tx - 20, by - 90, tw * 0.8, 200); c.clip();
      for (let x = (((off - s) % lw) + lw) % lw - lw; x < vw; x += lw) c.drawImage(img.lip, x, by - 52, lw + 1, img.lip.height * 1.8);
      c.restore();
    }
    repeats(c, vw, s, T.base * 1900, th);
    objects(vw, s).forEach(o => put(c, o));
    const glow = c.createRadialGradient(vw, 850, 0, vw, 850, 800);
    glow.addColorStop(0, 'rgba(255,170,110,.16)'); glow.addColorStop(1, 'rgba(255,170,110,0)');
    c.fillStyle = glow; c.fillRect(0, 0, vw, 1900);
    c.restore();
  };
  P.front = (c, W, H, cam) => {
    const u = cam.u, vw = W / u;
    c.save(); c.scale(u, u); c.translate(0, -cam.top);
    const gr = c.createLinearGradient(0, 1580, 0, 1900);
    gr.addColorStop(0, 'rgba(14,22,40,0)'); gr.addColorStop(1, 'rgba(14,22,40,.2)');
    c.fillStyle = gr; c.fillRect(0, 1580, vw, 320);
    c.restore();
  };
  g.FTPortrait = P;
})(window);
