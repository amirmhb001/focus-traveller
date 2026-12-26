/* Focus Traveller - mountain journey screen. Same interface as journey.js (which stays in place but is no longer shown).
   Progress = (saved focus seconds + focused seconds of the running session) / project goal. No timer of its own counts time:
   the 500 ms tick only re-reads the app's session clock, which already excludes pauses. */
(function (g) {
  'use strict';
  const doc = g.document, api = g.FocusTraveller, I = g.FTI18n;
  const J = { onBack: null, onGo: null };
  // the winding path, traced on the artwork (artwork pixels); the last two points lead to the summit flag
  const PATH = 'M 510 1163 C 498 1158 465 1145 440 1134 C 415 1122 381 1109 358 1096 C 335 1082 312 1066 303 1055 C 294 1044 296 1035 303 1025 C 310 1015 324 1006 345 997 C 366 988 399 979 430 969 C 461 959 502 949 530 938 C 558 928 587 917 600 907 C 613 897 612 888 610 879 C 608 870 603 859 588 851 C 573 843 548 838 520 831 C 492 824 448 818 420 812 C 392 805 366 797 352 789 C 338 781 334 772 335 763 C 336 754 346 748 360 737 C 374 725 397 711 420 700 C 443 688 474 680 500 671 C 526 662 558 655 575 646 C 592 637 602 628 605 619 C 608 610 601 601 590 593 C 579 585 560 577 540 570 C 520 564 489 559 470 554 C 451 548 434 540 427 533 C 420 527 421 519 428 512 C 435 505 453 500 470 494 C 487 489 516 483 530 477 C 544 472 552 465 553 458 C 554 452 547 444 538 438 C 529 432 510 428 500 422 C 490 417 481 410 478 402 C 475 394 481 386 484 378 C 487 369 496 362 497 352 C 498 342 494 328 492 318 C 490 308 489 297 488 292';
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
  let gait = 0, frame = 0, lastPct = 0;
  function pose(i) { const s = $('#j-walker'); if (s) s.setAttribute('viewBox', `${(i % 8) * 320} ${Math.floor(i / 8) * 560} 320 560`); }
  function place(pct) {
    shown = lastPct = pct;
    const path = $('#j-trail'), len = path.getTotalLength(), at = len * pct / 100, pt = path.getPointAtLength(at);
    $('#j-done').style.strokeDasharray = `${at} ${len}`;
    $('#j-done').style.visibility = pct > 0 ? 'visible' : 'hidden';
    const ahead = path.getPointAtLength(Math.min(len, at + 12)).x - path.getPointAtLength(Math.max(0, at - 12)).x;
    const top = pct >= 100, x = top ? pt.x - 26 : pt.x;
    $('#j-trav').setAttribute('transform', `translate(${x} ${pt.y})`);
    $('#j-face').setAttribute('transform', `scale(${!top && ahead < 0 ? -1 : 1} 1)`);
    $('#j-bubble').setAttribute('transform', top ? 'translate(-125 -40)' : 'translate(0 -158)');
    $('#j-tag').textContent = pc(floor(pct));
  }
  function words(r) {
    const done = r.pct >= 100, F = fa();
    $('.mj').classList.toggle('done', done); $('.mj').classList.toggle('climbing', r.running);
    $('#j-head').textContent = done ? (F ? 'به قله رسیدی!' : 'You reached the summit!') : (F ? 'در مسیر قله هستی!' : 'You are on your way!');
    $('#j-pct').textContent = done ? (F ? 'تمام راه را با تمرکز خودت بالا آمدی. از منظره لذت ببر.' : 'You climbed all the way with your own focus. Enjoy the view.')
      : F ? `تا رسیدن به قله ${pc(Math.round((100 - floor(r.pct)) * 10) / 10)} راه باقی مانده. با تمرکزت، قدم به قدم می‌رسی.` : `${pc(Math.round((100 - floor(r.pct)) * 10) / 10)} left to the summit. One step at a time.`;
    $('#j-go').textContent = F ? 'ادامه' : 'Continue';
  }
  function build() {
    const r = read(), F = fa(), girl = (() => { try { return JSON.parse(g.localStorage.getItem('focusTravellerSettings')).traveller === 'girl'; } catch (e) { return false; } })();
    const bird = (x, y, s, d) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="fly" style="animation-delay:-${d}s"><path class="wing" style="animation-delay:-${d / 3}s" d="M-17-5Q-7-9 0 2Q7-9 17-5Q8-3 0 7Q-8-3-17-5Z"/></g></g>`;
    const cloud = (i, x, y, w, h) => `<image class="cloud c${i}" href="./assets/journey-cloud${i}.webp" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
    root = doc.getElementById('view-journey');
    root.innerHTML = `<div class="mj" dir="${F ? 'rtl' : 'ltr'}">
      <div class="art"><svg viewBox="0 0 941 1210" role="img" aria-label="${F ? 'مسیر صعود' : 'Climbing path'}"><image href="./assets/journey-mountain.webp" width="941" height="1210"/>
        ${cloud(0, 0, 190, 300, 172)}${cloud(1, 0, 462, 232, 100)}${cloud(2, 655, 262, 286, 216)}
        ${bird(195, 410, 1, 1)}${bird(238, 398, .75, 4)}${bird(278, 372, .9, 7)}${bird(745, 472, 1, 3)}${bird(797, 492, .8, 9)}
        <path id="j-trail" d="${PATH}"/><path id="j-done" d="${PATH}"/><path class="dots" d="${PATH}"/>
        <g class="burst">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path transform="translate(488 235) rotate(${a})" d="M95 0h34"/>`).join('')}</g>
        <g id="j-trav"><ellipse class="halo" rx="34" ry="11"/><g id="j-face"><svg id="j-walker" x="-40" y="-128" width="80" height="140" viewBox="0 0 320 560"><image href="./assets/${girl ? 'girl' : 'boy'}-walk.webp" width="2560" height="2800"/></svg></g>
          <g id="j-bubble"><rect x="-64" y="-30" width="128" height="56" rx="18"/><text id="j-tag" y="11"></text></g></g></svg>
        <header><button id="j-back" type="button" aria-label="${F ? 'بازگشت' : 'Back'}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><h2>${F ? 'مسیر سفر' : 'Journey'}</h2></header></div>
      <section><h3 id="j-head"></h3><p id="j-pct" aria-live="polite"></p></section>
      <button id="j-go" type="button"></button></div>`;
    g.clearInterval(gait);
    if (!g.matchMedia('(prefers-reduced-motion: reduce)').matches) gait = g.setInterval(() => {
      const moving = lastPct < 100 && (!!anim || $('.mj').classList.contains('climbing'));
      frame = moving ? (frame + 1) % 40 : 0; pose(frame);
    }, 50);
    $('#j-back').onclick = () => { if (J.onBack) J.onBack(); };
    $('#j-go').onclick = () => { if (read().mine) g.location.hash = 'focus'; else if (J.onBack) J.onBack(); };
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
  J.hide = function () { g.clearInterval(tick); g.cancelAnimationFrame(anim); g.clearInterval(gait); tick = anim = 0; };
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
