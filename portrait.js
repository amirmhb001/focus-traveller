/* V25.14: three moving cloud layers and five drifting mist wisps (approved preview V2), on their own clock. Based on V25.13. */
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
  const names = ['mountains-soft', 'forest-soft', 'mist', 'tree', 'tree2', 'tree3', 'tree4', 'ground', 'lip', 'pine0', 'pine1', 'fence', 'cloud-24', 'cloud-27', 'cloud-31', 'cloud-45', 'cloud-47', 'cloud-51', 'cloud-54'];
  /* V25.14 sky and mist. Clouds: [art, x, y, width, height, mirrored, design units per second]. */
  const AMB = {"land":{"clouds":[[54,1335,316,735,213,0,6.14],[47,371,536,575,173,0,6.14],[27,2221,105,542,263,0,6.14],[45,-245,18,1423,517,0,10.75],[24,373,423,1671,644,0,10.75],[51,2415,110,1434,543,0,10.75],[31,1243,132,967,304,0,10.75]],"grad":[[202,"#266ce7"],[253,"#2b6eeb"],[304,"#3270ec"],[355,"#3b73eb"],[406,"#4176ec"],[457,"#4a78ed"],[509,"#517aed"],[560,"#5b7dec"],[611,"#6782ec"],[662,"#7284eb"],[713,"#7d87e7"],[765,"#8988e5"],[816,"#8989e6"],[839,"#8989e6"]],"wisps":[{"fx":0.1,"y":190,"ax":44,"ay":7,"T":41,"ph":0.3,"op":0.713,"d":0,"u":0.39073,"top":201.6,"cw":362,"ch":104,"f":[[0,0],[364,0],[728,0],[1092,0],[1456,0],[0,106],[364,106],[728,106],[1092,106],[1456,106]]},{"fx":0.29,"y":267,"ax":-58,"ay":10,"T":29,"ph":2.1,"op":0.805,"d":2,"u":0.39073,"top":201.6,"cw":406,"ch":164,"f":[[0,212],[408,212],[816,212],[1224,212],[1632,212],[0,378],[408,378],[816,378],[1224,378],[1632,378]]},{"fx":0.5,"y":222,"ax":36,"ay":-15,"T":47,"ph":4.0,"op":0.759,"d":1,"u":0.39073,"top":201.6,"cw":310,"ch":134,"f":[[0,544],[312,544],[624,544],[936,544],[1248,544],[1560,544],[0,680],[312,680],[624,680],[936,680]]},{"fx":0.7,"y":277,"ax":62,"ay":6,"T":35,"ph":1.2,"op":0.713,"d":2,"u":0.39073,"top":201.6,"cw":464,"ch":140,"f":[[1248,680],[0,822],[466,822],[932,822],[1398,822],[0,964],[466,964],[932,964],[1398,964],[0,1106]]},{"fx":0.9,"y":202,"ax":-40,"ay":13,"T":53,"ph":5.1,"op":0.782,"d":0,"u":0.39073,"top":201.6,"cw":332,"ch":158,"f":[[466,1106],[800,1106],[1134,1106],[1468,1106],[0,1266],[334,1266],[668,1266],[1002,1266],[1336,1266],[1670,1266]]}]},"port":{"clouds":[[47,-506,536,576,173,0,6.02],[45,-1115,12,1424,518,0,10.83],[24,-498,421,1672,645,0,10.83],[31,373,131,968,304,0,10.83]],"grad":[[-2,"#0e61e4"],[28,"#0f61e4"],[59,"#1263e4"],[89,"#1665e5"],[119,"#1a66e6"],[149,"#1e68e8"],[179,"#226ae9"],[209,"#246ce9"],[239,"#296de9"],[269,"#2f70ea"],[299,"#3370eb"],[329,"#3771eb"],[359,"#3d73ea"],[389,"#4074eb"],[420,"#4376ec"],[450,"#4878ee"],[480,"#4e79ed"],[510,"#547bed"],[540,"#5a7cec"],[570,"#5f7ce8"],[600,"#6881eb"],[630,"#6e83ea"],[660,"#7483e9"],[690,"#7d87e7"],[720,"#7d88e0"],[750,"#7c89df"],[781,"#7c89df"],[811,"#7c89df"],[839,"#7c89df"]],"wisps":[{"fx":0.17,"y":492,"ax":30,"ay":12,"T":41,"ph":0.3,"op":0.713,"d":0,"u":0.66476,"top":-1.7,"cw":389,"ch":152,"f":[[0,1426],[391,1426],[782,1426],[1173,1426],[1564,1426],[0,1580],[391,1580],[782,1580],[1173,1580],[1564,1580]]},{"fx":0.34,"y":712,"ax":-38,"ay":18,"T":29,"ph":2.1,"op":0.805,"d":2,"u":0.66476,"top":-1.7,"cw":477,"ch":266,"f":[[0,1734],[479,1734],[958,1734],[1437,1734],[0,2002],[479,2002],[958,2002],[1437,2002],[0,2270],[479,2270]]},{"fx":0.74,"y":566,"ax":26,"ay":-24,"T":47,"ph":4.0,"op":0.759,"d":1,"u":0.66476,"top":-1.7,"cw":362,"ch":200,"f":[[958,2270],[1322,2270],[1686,2270],[0,2538],[364,2538],[728,2538],[1092,2538],[1456,2538],[0,2740],[364,2740]]},{"fx":0.82,"y":742,"ax":42,"ay":10,"T":35,"ph":1.2,"op":0.69,"d":2,"u":0.66476,"top":-1.7,"cw":494,"ch":212,"f":[[728,2740],[1224,2740],[0,2954],[496,2954],[992,2954],[1488,2954],[0,3168],[496,3168],[992,3168],[1488,3168]]},{"fx":0.32,"y":626,"ax":-28,"ay":22,"T":53,"ph":5.1,"op":0.759,"d":1,"u":0.66476,"top":-1.7,"cw":380,"ch":224,"f":[[0,3382],[382,3382],[764,3382],[1146,3382],[1528,3382],[0,3608],[382,3608],[764,3608],[1146,3608],[1528,3608]]}]}};
  const still = !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const born = g.performance.now(), scratch = g.document.createElement('canvas');
  const seconds = () => (still ? 0 : (g.performance.now() - born) / 1000);   // independent of the focus timer
  const wrap = (x, span) => ((x % span) + span) % span;
  function clouds(c, vw, set, T, wide) {
    const gr = c.createLinearGradient(0, set.grad[0][0], 0, set.grad[set.grad.length - 1][0]), y0 = set.grad[0][0], dy = set.grad[set.grad.length - 1][0] - y0;
    set.grad.forEach(([y, col]) => gr.addColorStop((y - y0) / dy, col));
    c.fillStyle = gr; c.fillRect(0, -300, vw, 2200);
    const span = Math.max(vw, wide ? 3240 : 880) + Math.max.apply(null, set.clouds.map(q => q[3]));
    set.clouds.forEach(([id, x, y, w, h, flip, v]) => {
      const px = wrap(x + v * T + w, span) - w;
      if (px > vw || px + w < 0) return;
      const im = img['cloud-' + id];
      if (flip) { c.save(); c.translate(px + w, y); c.scale(-1, 1); c.drawImage(im, 0, 0, w, h); c.restore(); } else c.drawImage(im, px, y, w, h);
    });
  }
  const RIDGE = [110,107,106,103,102,100,97,93,91,88,85,82,79,73,69,65,63,59,56,53,50,45,40,36,33,35,38,41,44,47,49,51,53,56,59,62,64,66,69,71,74,76,78,80,84,87,90,93,97,100,104,107,109,111,112,115,118,120,124,125,131,135,138,138,137,135,132,129,128,127,127,122,117,115,112,110,107,105,103,100,97,95,92,89,87,83,80,77,74,71,69,72,75,78,81,83,85,87,89,91,93,96,99,100,101,103,106,108,110,112,115,117,120,126,129,131,133,131,129,128,125,122,121,118,118,118,114,108,106,104,101,99,97,95,93,90,86,84,82,80,77,74,71,68,65,62,60,57,53,50,49,52,55,58,61,63,65,68,70,71,74,76,78,81,83,85,86,88,91,93,96,98,99,102,104,106,107,108,109,110,113,115,119,122,125,127,130,134,138,141,145,148,149,151,154,157,159,161,163,163,161,158,156,155,152,151,151,147,144,141,139,137,134,128,125,122,118,114,110,111,115,118,123,127,130,133,136,138,138,138,139,141,145,149,155,160,164,166,168,166,164,162,159,155,151,146,146,147,150,152,154,154,156,159,159,159,160,162,163,165,166,165,161,156,154,153,148,144,142,137,132,127,123,122,120,114,106,98,93,87,80,76,81,87,94,98,102,105,109,115,121,126,131,133,133,130,126,127,130,134,137,140,144,144,143,147,151,151,152,155,158,161,163,166,164,162,160,156,154,153,150,147,144,141,140,136,133,129,125,121,118,119,122,126,130,133,135,136,139,142,145,149,152,154,157,159,156,153,151,147,144,142,138,135,132,130,131,134,136,139,139,141,143,143,140,137,135,133,131,128,125,123,119,115,113,109,106,102,98,94,94,97,101,104,107,110,113,116,119,122,124,125,128,132,135,137,137,135,135,132,130,130,132,135,137,138,141,143,145,145,142,139,136,134,131,130,128,125,122,119,116,113,112,113,116,119,121,123,124,127,128,126,129,131,134,136,134,131,129,127,125,121,121,120,115,113,111,109,107,104,99,93,88,86,77,73,70,68,63,59,53,47,46,52,60,64,69,73,77,81,83,82,81,80,82,84,87,89,92,94,97,100,102,102,105,107,108,110,113,115,118,119,116,116,117,115,113,112,114,116,119,120,121,123,126,128,127,125,127,129,131,134,135,136,134,131,129,127,125,124,122,120,118,115,112,110];   // mountain skyline every 8 px of the art: mist never shows against the sky
  function belowRidge(c, m, left, top, w, k, move) {
    c.beginPath();
    for (let x = wrap(left + off - move, w) - w; x < 8000; x += w) {
      c.moveTo(x, 1900); RIDGE.forEach((y, i) => c.lineTo(x + Math.min(i * 8, m.width - 1) * k, top + y * k)); c.lineTo(x + w + 1, 1900); c.closePath();
    }
    c.clip();
  }
  /* depth 0 = far (behind the lower forest), 1 = middle (partly behind it), 2 = near (in front of it); the pines and ground are always in front */
  function wisps(c, vw, set, T, s, front, skyline) {
    c.save(); skyline();
    set.wisps.forEach((q, i) => {
      const share = q.d === 0 ? 0.85 : q.d === 1 ? 0.6 : 0;
      const amount = front ? 1 - share : share;
      if (!amount) return;
      const w = 2 * Math.PI * T / q.T + q.ph;
      const sx = 1 + 0.17 * Math.sin(2 * Math.PI * T / (17 + 3 * i) + q.ph), sy = 1 + 0.2 * Math.sin(2 * Math.PI * T / (13 + 4 * i) + 2 * q.ph);
      const fade = q.op * (0.8 + 0.2 * Math.sin(2 * Math.PI * T / (19 + 5 * i) + q.ph * 3));
      const home = q.fx * vw + (q.ax * Math.sin(w) + q.ax * 0.25 * Math.sin(2.3 * w + i)) / q.u - s * LAYOUT.mountains.speed;
      const cx = wrap(home + 300, vw + 600) - 300, cy = (q.y + q.ay * Math.sin(0.77 * w + 1.7 * i)) / q.u + q.top;
      const dw = q.cw / q.u * sx, dh = q.ch / q.u * sy;
      if (cx - dw / 2 > vw || cx + dw / 2 < 0) return;
      // cross-fade between the ten key shapes so the wisp changes form smoothly
      const step = wrap(T / 6, 10), n = Math.floor(step), k = step - n, sw = Math.floor(q.cw / 2), sh = Math.floor(q.ch / 2);
      scratch.width = sw; scratch.height = sh;
      const b = scratch.getContext('2d');
      b.globalCompositeOperation = 'lighter';
      [[q.f[n], 1 - k], [q.f[(n + 1) % 10], k]].forEach(([[fx, fy], a]) => { b.globalAlpha = a; b.drawImage(img.mist, fx / 2, fy / 2, sw, sh, 0, 0, sw, sh); });
      c.save(); c.globalAlpha = Math.min(1, fade * amount);
      c.drawImage(scratch, cx - dw / 2, cy - dh / 2, dw, dh); c.restore();
    });
    c.restore();
  }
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
    const wide = W > H, set = AMB[wide ? 'land' : 'port'], amb = seconds();
    clouds(c, vw, set, amb, wide);
    const M = LAYOUT.mountains, m = img['mountains-soft'], k = M.width * 900 / 1300;
    const mk = 603 / 690, mw = m.width * mk, mh = m.height * mk, top = M.base * 1900 - mh;
    strip(c, vw, m, M.left * 900, top, mw, mh, s * M.speed);
    mist(c, vw, 930, 120, 0.3);
    const skyline = () => belowRidge(c, m, M.left * 900, top, mw, mk, s * M.speed);
    wisps(c, vw, set, amb, s, false, skyline);
    const fo = img['forest-soft'];
    strip(c, vw, fo, M.left * 900, M.base * 1900 - fo.height * k, fo.width * k, fo.height * k, s * LAYOUT.forest.speed);
    mist(c, vw, 1090, 90, 0.4 + 0.06 * Math.sin(now * 0.5));
    wisps(c, vw, set, amb, s, true, skyline);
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
