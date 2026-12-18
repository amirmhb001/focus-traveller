/* Focus Traveller - Camp. Night camp after a session: shared mountain art, a drawn tent and campfire,
   the session summary and a typewriter message. Public: window.FTCamp.show(info) / hide(). */
(function (global) {
  'use strict';
  const doc = global.document, S = global.FTScene, FTArt = global.FTArt;
  const still = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = n => String(n).padStart(2, '0');
  const clock = s => `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  const human = s => s < 60 ? s + ' sec' : (s >= 3600 ? Math.floor(s / 3600) + ' h ' : '') + Math.floor(s / 60) % 60 + ' min';
  const pct2 = p => (Math.floor(p * 100) / 100).toFixed(2);
  const LINES = [
    [0, 'A short pause by the fire. Even small steps bring the mountain closer.'],
    [10, 'The fire crackles and the wind passes by. You kept going when it counted.'],
    [25, 'Warm light, quiet snow. That was real focus, and the trail will remember it.'],
    [60, 'A long, steady climb. The stars are out and the summit feels nearer.'],
    [120, 'Hours of quiet effort. Few travellers get this far in a single push.']
  ];

  let els = null, ctx = null, L = null, dpr = 1, raf = 0, last = 0, active = false, info = null, typer = 0, seed = 1;
  const FTCamp = { onContinue: null };

  // ---- drawn props (no tent or fire art was delivered, so they are vector shapes in the same palette) ----
  function onSlope(c, l, sink, fn) {
    c.save(); c.transform(1, -l.S, 0, 1, 0, l.ysc + l.S * l.xc + sink); fn(); c.restore();
  }
  function tent(c, l, x, w, h) {
    onSlope(c, l, 10, () => {
      c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = '#08111f'; c.lineWidth = Math.max(2, w * 0.022);
      const sideW = w * 0.46;
      // roof panel in shadow (right side)
      c.beginPath(); c.moveTo(x, -h); c.lineTo(x + w / 2, 0); c.lineTo(x + w / 2 + sideW, -h * 0.08); c.lineTo(x + sideW * 0.9, -h * 0.86); c.closePath();
      let g = c.createLinearGradient(x, -h, x + w, 0); g.addColorStop(0, '#1d5f86'); g.addColorStop(1, '#10304f'); c.fillStyle = g; c.fill(); c.stroke();
      // front face
      c.beginPath(); c.moveTo(x - w / 2, 0); c.lineTo(x, -h); c.lineTo(x + w / 2, 0); c.closePath();
      g = c.createLinearGradient(x - w / 2, -h, x + w / 2, 0); g.addColorStop(0, '#3a9bd0'); g.addColorStop(1, '#1f6797'); c.fillStyle = g; c.fill(); c.stroke();
      // door, lit by the fire
      c.beginPath(); c.moveTo(x - w * 0.13, 0); c.lineTo(x, -h * 0.64); c.lineTo(x + w * 0.13, 0); c.closePath();
      g = c.createLinearGradient(0, -h * 0.64, 0, 0); g.addColorStop(0, '#2a1a12'); g.addColorStop(1, '#a8571f'); c.fillStyle = g; c.fill(); c.stroke();
      // orange hem and snow on the ridge
      c.fillStyle = '#e8913a'; c.beginPath(); c.moveTo(x - w / 2, 0); c.lineTo(x - w * 0.46, -h * 0.1); c.lineTo(x + w * 0.46, -h * 0.1); c.lineTo(x + w / 2, 0); c.closePath(); c.fill();
      c.strokeStyle = '#eef5ff'; c.lineWidth = Math.max(3, w * 0.035); c.beginPath(); c.moveTo(x - w * 0.16, -h * 0.84); c.lineTo(x, -h); c.lineTo(x + w * 0.16, -h * 0.84); c.stroke();
      // guy lines
      c.strokeStyle = 'rgba(220,230,245,.55)'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x, -h); c.lineTo(x - w * 0.8, 0); c.moveTo(x + sideW * 0.9, -h * 0.86); c.lineTo(x + w * 1.25, 2); c.stroke();
    });
  }
  function flame(c, x, y, w, h, sway, color) {
    c.beginPath(); c.moveTo(x - w / 2, y);
    c.bezierCurveTo(x - w * 0.62, y - h * 0.4, x - w * 0.12 + sway, y - h * 0.62, x + sway * 1.6, y - h);
    c.bezierCurveTo(x + w * 0.12 + sway, y - h * 0.62, x + w * 0.62, y - h * 0.4, x + w / 2, y);
    c.closePath(); c.fillStyle = color; c.fill();
  }
  function fire(c, l, x, y, u, t) {
    // logs
    c.save(); c.lineCap = 'round';
    c.strokeStyle = '#08111f'; c.lineWidth = u * 0.42; c.beginPath(); c.moveTo(x - u * 1.5, y + u * 0.05); c.lineTo(x + u * 1.4, y - u * 0.35); c.moveTo(x + u * 1.5, y + u * 0.05); c.lineTo(x - u * 1.4, y - u * 0.35); c.stroke();
    c.strokeStyle = '#6b3d22'; c.lineWidth = u * 0.3; c.stroke(); c.restore();
    const f = a => Math.sin(t * a) * u * 0.12;
    flame(c, x, y - u * 0.1, u * 1.9, u * 2.7 + f(9) * 3, f(7), '#ff6a1c');
    flame(c, x + u * 0.1, y - u * 0.1, u * 1.35, u * 2.1 + f(11) * 3, f(8) + 1, '#ffa629');
    flame(c, x - u * 0.05, y - u * 0.1, u * 0.8, u * 1.4 + f(13) * 2, f(10), '#ffe7a0');
    // sparks
    for (let i = 0; i < 9; i++) {
      const p = ((t * (0.35 + i * 0.045) + i * 0.37) % 1), sx = x + Math.sin(i * 12.9 + t * 1.3) * u * (0.4 + p * 1.1);
      c.fillStyle = `rgba(255,${190 - p * 90 | 0},90,${(1 - p) * 0.9})`; c.beginPath(); c.arc(sx, y - u * (1.2 + p * 3.8), u * 0.07 * (1 - p * 0.6), 0, 6.3); c.fill();
    }
  }
  function glow(c, l, x, y, u, t) {
    const k = 0.9 + 0.1 * Math.sin(t * 9) * Math.sin(t * 5.3), r = u * 9 * k;
    const g = c.createRadialGradient(x, y - u, 0, x, y - u, r);
    g.addColorStop(0, 'rgba(255,170,80,.55)'); g.addColorStop(0.35, 'rgba(255,120,40,.2)'); g.addColorStop(1, 'rgba(255,100,30,0)');
    c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(0, 0, l.W, l.H); c.restore();
  }

  function paint(now) {
    if (!ctx || !L) return;
    const t = now / 1000, W = L.W, u = L.ch * 0.15;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dist = 3200 + (seed % 7) * 900;
    S.drawWorld(ctx, L, dist, {});
    tent(ctx, L, W * 0.2, W * 0.34, W * 0.3);
    S.drawTraveller(ctx, L, 'idle', L.xc, L.yc);
    // fire ring of the delivered rock sprites + flames
    const fx = W * 0.82, fy = S.surfY(L, fx) + 62 * L.gs;
    const rock = FTArt.get('rock-2');
    if (rock) { const w = rock.width * L.ch / 900, h = rock.height * L.ch / 900;
      [-1.9, -0.9, 1.0, 2.0].forEach((d, i) => ctx.drawImage(rock, fx + d * u - w / 2, fy + (i % 2 ? 4 : 8) - h * (i % 2 ? 0.9 : 1), w, h)); }
    fire(ctx, L, fx, fy, u, t);
    S.drawSnow(ctx, L, t * 0.8, 0);
    glow(ctx, L, fx, fy, u, t);
  }
  function loop(now) {
    raf = 0; if (!active || doc.hidden) return;
    if (now - last > 30) { last = now; paint(now); }
    raf = global.requestAnimationFrame(loop);
  }
  function resize() {
    const W = els.canvas.clientWidth, H = els.canvas.clientHeight; if (!W || !H) return;
    dpr = Math.min(global.devicePixelRatio || 1, 2, Math.sqrt(4e6 / (W * H)));
    els.canvas.width = Math.round(W * dpr); els.canvas.height = Math.round(H * dpr); ctx = els.canvas.getContext('2d');
    L = S.layout(W, H, { yc: H * 0.44, chFrac: 0.24, xc: W * 0.53, midFrac: 0.27 });
    paint(performance.now());
  }

  function typeText(text) {
    global.clearInterval(typer);
    if (still) { els.text.textContent = text; return; }
    let i = 0; els.text.textContent = '';
    typer = global.setInterval(() => { i++; els.text.textContent = text.slice(0, i); if (i >= text.length) global.clearInterval(typer); }, 26);
    els.text.dataset.full = text;
  }
  function init() {
    if (els) return;
    const $ = id => doc.getElementById(id);
    els = { canvas: $('camp-canvas'), time: $('c-time'), project: $('c-project'), bar: $('c-bar'), pct: $('c-pct'), text: $('c-text'), cont: $('c-continue'), card: $('c-card') };
    els.cont.addEventListener('click', () => { if (FTCamp.onContinue) FTCamp.onContinue(); });
    els.text.addEventListener('click', () => { global.clearInterval(typer); if (els.text.dataset.full) els.text.textContent = els.text.dataset.full; });
    global.addEventListener('resize', () => { if (active) resize(); });
    doc.addEventListener('visibilitychange', () => { if (active && !doc.hidden && !raf) raf = global.requestAnimationFrame(loop); });
  }
  function show(data) {
    init(); info = data; active = true;
    const { record, project, progress, before } = data;
    seed = (record.id || 'x').split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);
    els.time.textContent = clock(record.durationSeconds);
    els.project.textContent = project.name;
    els.bar.style.width = progress.percent + '%';
    const gained = progress.percent - (before == null ? progress.percent : before);
    els.pct.textContent = `${pct2(progress.percent)}%` + (gained > 0.004 ? `  (+${pct2(gained)}%)` : '') + `  ·  ${human(progress.completedSeconds)} of ${project.targetHours}h`;
    const mins = record.durationSeconds / 60, line = LINES.filter(l => mins >= l[0]).pop()[1];
    const end = progress.isComplete ? ' You have reached the summit of this journey. Take it in.'
      : ` "${project.name}" is ${pct2(progress.percent)}% of the way up.`;
    typeText(`You focused for ${human(record.durationSeconds)}. ${line}${end}`);
    FTArt.load().then(() => { if (active) { resize(); if (!still && !raf) raf = global.requestAnimationFrame(loop); } }).catch(() => {});
    resize();
    if (!still && !raf) raf = global.requestAnimationFrame(loop);
  }
  function hide() { active = false; global.clearInterval(typer); if (raf) global.cancelAnimationFrame(raf); raf = 0; }
  Object.assign(FTCamp, { show, hide });
  global.FTCamp = FTCamp;
})(window);
