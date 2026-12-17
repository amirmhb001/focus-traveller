/* Focus Traveller - mountain journey. Reads the public API only.
   Position is derived from focus time, so it is exact after any absence. */
(function () {
  'use strict';
  const api = window.FocusTraveller;
  const canvas = document.getElementById('journey');
  if (!api || !canvas) return;
  const ctx = canvas.getContext('2d');
  const PACE = 8; // trail pixels per focused second
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let state = null, frame = 0, last = 0, W = 0, H = 0;

  // Stable pseudo-random value and smooth noise, so terrain never changes.
  const rand = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  const noise = x => {
    const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f);
    return rand(i) * (1 - t) + rand(i + 1) * t;
  };

  function read() {
    const p = api.getSelectedProject();
    const s = api.getActiveSession();
    state = { p, s: p && s && s.projectId === p.id ? s : null };
  }
  function seconds() {
    const { p, s } = state;
    if (!p) return 0;
    let t = p.totalFocusSeconds;
    if (s) t += s.accumulatedSeconds + (s.status === 'running' ? Math.max(0, Date.now() - s.segmentStartedAt) / 1000 : 0);
    return t;
  }

  function shape(points, fill) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function gradient(y0, y1, a, b) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, a); g.addColorStop(1, b);
    return g;
  }
  // A parallax mountain layer with jagged ridges.
  function ridge(cam, depth, base, height, scale, top, bottom) {
    const pts = [[0, H]];
    for (let x = 0; x <= W + 6; x += 6) {
      const u = (x + cam * depth) / scale;
      pts.push([x, base - noise(u) * height - noise(u * 3.7) * height * 0.28 - noise(u * 13) * height * 0.07]);
    }
    pts.push([W + 6, H]);
    shape(pts, gradient(base - height, base + 40, top, bottom));
  }
  function mist(y, h, alpha) {
    ctx.fillStyle = gradient(y - h, y, 'rgba(205,196,196,0)', `rgba(205,196,196,${alpha})`);
    ctx.fillRect(0, y - h, W, h);
  }
  function pine(x, y, h) {
    for (let i = 0; i < 3; i++) {
      const top = y - h + i * h * 0.24;
      shape([[x, top], [x + h * (0.13 + i * 0.05), top + h * 0.45], [x - h * (0.13 + i * 0.05), top + h * 0.45]], '#17262a');
    }
  }
  function line(a, b) { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }

  // Tiny hiker: backpack, walking pole, natural gait.
  function hiker(x, y, step) {
    const a = Math.sin(step) * 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#141a1d'; ctx.lineWidth = 2.6;
    line([x, y - 10], [x - a, y]); line([x, y - 10], [x + a, y]);
    ctx.lineWidth = 5; line([x, y - 11], [x + 2, y - 19]);
    ctx.fillStyle = '#8a4b32'; ctx.fillRect(x - 6, y - 20, 5, 9);
    ctx.fillStyle = '#141a1d'; ctx.beginPath(); ctx.arc(x + 3, y - 24, 3.2, 0, 7); ctx.fill();
    ctx.lineWidth = 1.2; line([x + 2, y - 17], [x + 8 + a / 2, y]);
    ctx.strokeStyle = 'rgba(255,205,150,.8)'; line([x + 5, y - 20], [x + 4, y - 12]); // rim light
  }
  function cairn(x, y) {
    [[0, 6], [5, 4.5], [9, 3]].forEach(([dy, r]) => {
      ctx.fillStyle = '#8b8783'; ctx.beginPath(); ctx.ellipse(x, y - dy - 2, r, r * 0.55, 0, 0, 7); ctx.fill();
    });
  }

  // Whole-mountain inset: true share of the target reached.
  function overview(f) {
    const w = 104, h = 70, x = W - w - 10, y = 10;
    ctx.fillStyle = 'rgba(12,20,28,.62)'; ctx.fillRect(x, y, w, h);
    shape([[x + 6, y + 56], [x + 40, y + 26], [x + 62, y + 10], [x + 98, y + 56]], '#465663');
    shape([[x + 52, y + 17], [x + 62, y + 10], [x + 71, y + 21], [x + 62, y + 18]], '#e6e3df');
    const path = [[14, 56], [52, 44], [38, 33], [66, 26], [62, 10]];
    const lengths = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
    let left = f * lengths.reduce((a, b) => a + b, 0), i = 0;
    while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
    const t = Math.min(1, left / lengths[i]);
    ctx.strokeStyle = '#d8c3a0'; ctx.lineWidth = 1;
    ctx.beginPath(); path.forEach((p, k) => ctx[k ? 'lineTo' : 'moveTo'](x + p[0], y + p[1])); ctx.stroke();
    ctx.fillStyle = '#ffb06b'; ctx.beginPath();
    ctx.arc(x + path[i][0] + (path[i + 1][0] - path[i][0]) * t, y + path[i][1] + (path[i + 1][1] - path[i][1]) * t, 3, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#eee'; ctx.font = '11px -apple-system, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${(Math.floor(f * 10000) / 100).toFixed(2)}% climbed`, x + w / 2, y + 66);
  }

  function draw() {
    const total = state.p ? Math.round(state.p.targetHours * 3600) : 0;
    const t = total ? Math.min(seconds(), total) : 0;
    const pos = t * PACE, end = total * PACE;
    const me = W * 0.38, cam = pos - me;

    ctx.fillStyle = gradient(0, H * 0.75, '#22344f', '#d9a98a'); ctx.fillRect(0, 0, W, H);
    const sun = ctx.createRadialGradient(W * 0.7, H * 0.42, 2, W * 0.7, H * 0.42, W * 0.5);
    sun.addColorStop(0, 'rgba(255,224,180,.95)'); sun.addColorStop(0.06, 'rgba(255,205,150,.55)'); sun.addColorStop(1, 'rgba(255,190,140,0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
    ridge(cam, 0.03, H * 0.66, H * 0.36, 90, '#8b8ba3', '#a798a0');
    mist(H * 0.66, 70, 0.55);
    ridge(cam, 0.1, H * 0.76, H * 0.28, 110, '#56657a', '#7d7b88');
    mist(H * 0.77, 60, 0.4);
    ridge(cam, 0.3, H * 0.9, H * 0.22, 150, '#2c3d47', '#3d4b50');
    for (let i = Math.floor(cam * 0.5 / 34) - 1; i * 34 < cam * 0.5 + W + 34; i++) {
      if (rand(i + 9) > 0.45) pine(i * 34 - cam * 0.5, H * 0.82 + rand(i) * 22, 20 + rand(i + 3) * 28);
    }

    // Trail: always climbs to the right, with natural bumps.
    const ground = x => H * 0.78 - (x - me) * 0.2 + (noise((x + cam) / 70) - noise(pos / 70)) * 22;
    const top = [];
    for (let x = -10; x <= W + 10; x += 5) top.push([x, ground(x)]);
    shape([[-10, H], ...top, [W + 10, H]], gradient(H * 0.6, H, '#4b4440', '#161718'));
    ctx.beginPath(); top.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y + 3));
    ctx.strokeStyle = '#a38b72'; ctx.lineWidth = 6; ctx.stroke();
    for (let i = Math.floor(cam / 17) - 1; i * 17 < cam + W + 17; i++) {
      const x = i * 17 - cam, r = 1 + rand(i) * 4;
      ctx.fillStyle = rand(i + 1) > 0.5 ? '#6d625a' : '#2b2a29';
      ctx.beginPath(); ctx.ellipse(x, ground(x) + 8 + rand(i + 2) * 45, r * 1.6, r, -0.2, 0, 7); ctx.fill();
    }

    // Trailhead, a cairn every 5 focused minutes, and the summit flag.
    const gap = 300 * PACE;
    for (let k = Math.max(0, Math.floor(cam / gap)); k * gap <= cam + W; k++) {
      const x = k * gap - cam;
      if (k * gap < end) cairn(x - 14, ground(x - 14));
    }
    if (total && end - cam < W + 20) {
      const x = end - cam + 12, y = ground(x);
      ctx.strokeStyle = '#eee'; ctx.lineWidth = 2; line([x, y], [x, y - 44]);
      shape([[x, y - 44], [x + 22, y - 38], [x, y - 31]], '#a9452f');
    }
    const walking = !still && state.s && state.s.status === 'running' && t < total;
    hiker(me, ground(me) + 2, walking ? pos * 0.9 : 0.5);
    if (total) overview(t / total);
  }

  function loop(now) {
    frame = 0;
    if (now - last > 33) { last = now; draw(); }
    schedule();
  }
  function schedule() {
    if (!frame && !document.hidden && state.s && state.s.status === 'running') frame = requestAnimationFrame(loop);
  }
  function refresh() {
    try { read(); } catch (e) { return; } // app.js reports storage errors
    const dpr = window.devicePixelRatio || 1;
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W) return;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
    schedule();
  }

  api.subscribe(refresh);
  ['pageshow', 'resize', 'storage'].forEach(n => window.addEventListener(n, refresh));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  refresh();
})();
