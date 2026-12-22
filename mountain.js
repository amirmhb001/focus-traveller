/* Focus Traveller - mountain journey screen. Same interface as journey.js (which stays in place but is no longer shown).
   Progress = (saved focus seconds + focused seconds of the running session) / project goal. No timer of its own counts time:
   the 500 ms tick only re-reads the app's session clock, which already excludes pauses. */
(function (g) {
  'use strict';
  const doc = g.document, api = g.FocusTraveller, I = g.FTI18n;
  const J = { onBack: null, onGo: null };
  // the winding path, traced on the artwork (artwork pixels); the last two points lead to the summit flag
  const PATH = 'M500 935C420 915 295 885 295 835S450 760 500 740S570 685 510 662S312 632 312 590S390 547 460 525S580 480 545 460S388 440 388 412S520 375 522 360S500 345 480 338S455 260 452 218';
  let root, pid, from = null, tick = 0, anim = 0, shown = 0;
  const $ = s => root.querySelector(s);
  const fa = () => I.lang() !== 'en';
  const num = n => n.toLocaleString(fa() ? 'fa-IR' : 'en-US', { maximumFractionDigits: 1 });
  const pc = n => num(n) + (fa() ? '٪' : '%');
  function read() {
    const p = api.getProject(pid), s = api.getActiveSession(), mine = !!s && s.projectId === pid;
    const secs = p.totalFocusSeconds + (mine ? api.getElapsedSeconds() : 0), pct = Math.min(100, secs / (p.targetHours * 3600) * 100);
    return { p, pct, mine, running: mine && s.status === 'running' };
  }
  const floor = v => v >= 100 ? 100 : Math.floor(v * 10) / 10;
  function place(pct) {
    shown = pct;
    const path = $('#j-trail'), len = path.getTotalLength(), pt = path.getPointAtLength(len * pct / 100);
    $('#j-done').style.strokeDasharray = `${len * pct / 100} ${len}`;
    $('#j-trav').setAttribute('transform', `translate(${pt.x} ${pt.y})`);
    $('#j-tag').textContent = pc(floor(pct));
  }
  function words(r) {
    const done = r.pct >= 100, F = fa();
    $('.mj').classList.toggle('done', done); $('.mj').classList.toggle('climbing', r.running);
    $('#j-head').textContent = done ? (F ? 'به قله رسیدی!' : 'You reached the summit!') : (F ? 'در مسیر قله هستی!' : 'You are on your way!');
    $('#j-pct').textContent = done ? (F ? 'تمام راه را با تمرکز خودت بالا آمدی. از منظره لذت ببر.' : 'You climbed all the way with your own focus. Enjoy the view.')
      : F ? `تا رسیدن به قله ${pc(Math.round((100 - floor(r.pct)) * 10) / 10)} راه باقی مانده. با تمرکزت، قدم به قدم می‌رسی.` : `${pc(Math.round((100 - floor(r.pct)) * 10) / 10)} left to the summit. One step at a time.`;
    $('#j-go').textContent = r.mine ? (F ? 'برگشت به تمرکز' : 'Back to focus') : from != null ? (F ? 'ادامه' : 'Continue') : (F ? 'شروع تمرکز' : 'Start focus');
  }
  function build() {
    const r = read(), F = fa(), girl = (() => { try { return JSON.parse(g.localStorage.getItem('focusTravellerSettings')).traveller === 'girl'; } catch (e) { return false; } })();
    root = doc.getElementById('view-journey');
    root.innerHTML = `<div class="mj" dir="${F ? 'rtl' : 'ltr'}">
      <header><button id="j-back" type="button" aria-label="${F ? 'بازگشت' : 'Back'}">${F ? '›' : '‹'}</button><h2>${F ? 'مسیر سفر' : 'Journey'}</h2></header>
      <p id="j-name" dir="auto"></p>
      <svg viewBox="0 0 852 930" role="img"><image href="./assets/journey-mountain.webp" width="852" height="930"/>
        <path id="j-trail" d="${PATH}"/><path id="j-done" d="${PATH}"/><path class="dots" d="${PATH}"/>
        <g id="j-trav"><ellipse class="halo" rx="38" ry="14"/><g class="body"><image href="./assets/${girl ? 'girl-idle' : 'idle'}.webp" x="-40" y="-104" width="80" height="110" preserveAspectRatio="xMidYMax meet"/></g>
          <rect x="-58" y="-166" width="116" height="52" rx="18"/><text id="j-tag" y="-129"></text></g>
        <g class="burst">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path transform="translate(452 160) rotate(${a})" d="M70 0h34"/>`).join('')}</g></svg>
      <section><h3 id="j-head"></h3><p id="j-pct" aria-live="polite"></p></section>
      <button id="j-go" type="button"></button></div>`;
    $('#j-name').textContent = r.p.name;
    $('#j-back').onclick = () => { if (J.onBack) J.onBack(); };
    $('#j-go').onclick = () => { if (from != null && !read().mine) { if (J.onBack) J.onBack(); } else if (J.onGo) J.onGo(pid); };
    words(r); return r;
  }
  function update() { const r = read(); if (!anim) place(r.pct); words(r); }
  J.show = function (project, opts) {
    J.hide();
    const s = api.getActiveSession(); pid = s ? s.projectId : project.id;
    from = opts && opts.from != null ? opts.from : null;
    const r = build(), start = from != null ? from : r.pct, t0 = performance.now();
    place(start);
    if (start < r.pct) { const step = now => { const k = Math.min(1, (now - t0) / 1800); place(start + (read().pct - start) * k); anim = k < 1 ? g.requestAnimationFrame(step) : 0; }; anim = g.requestAnimationFrame(step); }
    tick = g.setInterval(update, 500);
  };
  J.hide = function () { g.clearInterval(tick); g.cancelAnimationFrame(anim); tick = anim = 0; };
  J.relang = function () { if (tick) { build(); place(shown); } };
  g.FTJourney = J;

  // Focus screen: a small button with the live percentage that opens the mountain while the session keeps going.
  const chip = doc.createElement('button'); chip.id = 'f-map'; chip.type = 'button';
  chip.onclick = () => { g.location.hash = 'journey'; };
  doc.querySelector('#view-focus .hud.top').appendChild(chip);
  g.setInterval(() => {
    if (doc.getElementById('view-focus').hidden) return;
    const s = api.getActiveSession(); if (!s) return;
    pid = s.projectId; chip.textContent = '⛰ ' + pc(floor(read().pct));
  }, 500);
})(window);
