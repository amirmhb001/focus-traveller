/* Focus Traveller - Journey Map. A tall, scrollable mountain with a winding white trail.
   The traveller stands where the project's real progress is (getProjectProgress), so it is exact after
   any absence. Public: window.FTJourney.show(project, { from }) / hide(), plus onBack / onGo hooks. */
(function (global) {
  'use strict';
  const api = global.FocusTraveller, doc = global.document;
  const still = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VB_W = 400, VB_H = 1500;
  const PTS = [[96, 1400], [304, 1290], [86, 1170], [314, 1040], [92, 910], [300, 790], [116, 670], [286, 560], [148, 460], [264, 362], [196, 274], [238, 196]];
  const NS = 'http://www.w3.org/2000/svg';
  const I = global.FTI18n, t = I.t;
  const human = s => I.human(s);

  let els = null, trail = null, total = 0, active = false, pid = null, shown = 0, anim = 0, animating = false, walkImgs = null;
  const FTJourney = { onBack: null, onGo: null };

  function smooth(p) { // Catmull-Rom through the waypoints, as cubic Beziers
    let d = `M${p[0][0]},${p[0][1]}`;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
      d += ` C${b[0] + (c[0] - a[0]) / 6},${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6},${c[1] - (e[1] - b[1]) / 6} ${c[0]},${c[1]}`;
    }
    return d;
  }
  function trees() {
    let s = 7, out = '';
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 34; i++) {
      const y = 760 + r() * 650, side = i % 2, x = side ? 330 + r() * 62 : 8 + r() * 62, k = 0.7 + r() * 0.8;
      out += `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${k.toFixed(2)})"><path d="M0,-34 L11,-14 L5,-14 L14,4 L-14,4 L-5,-14 L-11,-14Z" fill="#0f3b3d"/><path d="M0,-34 L6,-22 L0,-24 L-6,-22Z" fill="#dbe8f5"/><rect x="-2" y="4" width="4" height="6" fill="#2b1d17"/></g>`;
    }
    return out;
  }
  // Cypresses lining the trail (deterministic, so the map never changes between visits) and a small village with a turquoise dome.
  function cypresses() {
    let s = 19, out = '';
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 16; i++) {
      const y = 820 + r() * 560, left = i % 2 === 0, x = left ? 14 + r() * 46 : 340 + r() * 46, k = 0.8 + r() * 0.9;
      out += `<use href="#ftx-cypress" transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${k.toFixed(2)})"/>`;
    }
    return out;
  }
  function village() {
    return `<g transform="translate(300,1396)"><rect x="0" y="10" width="20" height="15" fill="#d8b07a"/><rect x="-1" y="8" width="22" height="3.2" fill="#c99a63"/><rect x="8" y="16" width="5" height="9" fill="#8f633a"/>
      <rect x="23" y="12" width="26" height="13" fill="#e3c18c"/><path d="M26,12 A10,10 0 0 1 46,12Z" fill="#2fb5aa"/><path d="M26,12 A10,10 0 0 1 36,2 L36,12Z" fill="#5fd0c5" opacity=".6"/><line x1="36" y1="2" x2="36" y2="-3" stroke="#f2b233" stroke-width="1.6" stroke-linecap="round"/><path d="M32,25 L32,18 A4,4 0 0 1 40,18 L40,25Z" fill="#8f633a"/></g>`;
  }
  // The pose of the selected traveller; if that file did not load, any traveller that did load (never a broken image).
  const poseFile = () => (global.FTArt ? global.FTArt.poseName() : (global.FTSettings && global.FTSettings.get('traveller') === 'girl' ? 'girl-idle' : 'idle'));
  function warm() { // load both traveller images (shared loader, each file on its own) so swapping them never flickers
    if (walkImgs) return;
    walkImgs = true;
    if (global.FTArt) { global.FTArt.loadCharacters().then(() => { if (els && els.pose) pose(); }); global.FTArt.onCharacterReady(() => { if (els && els.pose) pose(); }); }
  }
  function build() {
    const d = smooth(PTS);
    els.map.innerHTML = `
<svg id="j-svg" viewBox="0 0 ${VB_W} ${VB_H}" role="img" aria-label="${t('j.map')}">
  <defs>
    <linearGradient id="jg-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b2252"/><stop offset=".3" stop-color="#0b1a38"/><stop offset="1" stop-color="#07101f"/></linearGradient>
    <linearGradient id="jg-fade" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
    <linearGradient id="jg-fade2" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="jm-sky"><rect y="-10" width="${VB_W}" height="400" fill="url(#jg-fade)"/></mask><mask id="jm-far"><rect y="330" width="${VB_W}" height="193" fill="url(#jg-fade2)"/></mask>
    <linearGradient id="jg-mtn" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b5f9c"/><stop offset=".5" stop-color="#1c4378"/><stop offset="1" stop-color="#0f2a52"/></linearGradient>
    <linearGradient id="jg-mtn2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#173968" stop-opacity="0"/><stop offset="1" stop-color="#06111f" stop-opacity=".85"/></linearGradient>
    <linearGradient id="jg-snow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#a9c4e6"/></linearGradient>
    <radialGradient id="jg-mist"><stop offset="0" stop-color="#cfe0f7" stop-opacity=".22"/><stop offset="1" stop-color="#cfe0f7" stop-opacity="0"/></radialGradient>
    <radialGradient id="jg-glow"><stop offset="0" stop-color="#ffb868" stop-opacity=".9"/><stop offset="1" stop-color="#ffb868" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${VB_W}" height="${VB_H}" fill="url(#jg-bg)"/>
  <image href="./assets/sky.webp" x="-650" y="-10" width="1200" height="400" preserveAspectRatio="none" mask="url(#jm-sky)"/>
  <image href="./assets/far.webp" x="-70" y="330" width="540" height="193" opacity=".55" preserveAspectRatio="none" mask="url(#jm-far)"/>
  <path d="M-20,1500 L-20,960 C40,880 80,760 118,640 C150,520 190,350 238,176 C282,330 306,440 344,570 C380,690 410,800 420,950 L420,1500Z" fill="url(#jg-mtn)"/>
  <path d="M-20,1500 L-20,960 C40,880 80,760 118,640 C150,520 190,350 238,176 C282,330 306,440 344,570 C380,690 410,800 420,950 L420,1500Z" fill="url(#jg-mtn2)"/>
  <path d="M238,176 C282,330 306,440 344,570 C380,690 410,800 420,950 L420,1500 L262,1500 C272,1100 262,640 238,176Z" fill="#050d1c" opacity=".38"/>
  <path d="M238,176 C226,222 216,262 196,300 L214,288 L206,326 L232,296 L240,334 L256,300 L274,330 L268,296 C262,262 252,222 238,176Z" fill="url(#jg-snow)"/>
  <path d="M238,176 C210,260 176,400 150,520 M238,176 C270,270 298,400 330,520 M200,620 C170,700 130,800 100,900 M290,640 C320,740 350,830 392,930" stroke="#7fa5d6" stroke-opacity=".25" stroke-width="2" fill="none"/>
  <ellipse cx="200" cy="520" rx="230" ry="46" fill="url(#jg-mist)"/><ellipse cx="210" cy="880" rx="250" ry="56" fill="url(#jg-mist)"/><ellipse cx="190" cy="1180" rx="250" ry="60" fill="url(#jg-mist)"/>
  ${trees()}
  ${cypresses()}
  <image href="./assets/mid.webp" x="-40" y="1326" width="480" height="171" preserveAspectRatio="none"/>
  ${village()}
  <path d="${d}" fill="none" stroke="#06101e" stroke-opacity=".55" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
  <path id="j-trail" d="${d}" fill="none" stroke="#e8f1ff" stroke-opacity=".5" stroke-width="5" stroke-dasharray="1 11" stroke-linecap="round"/>
  <path id="j-done" d="${d}" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0 99999"/>
  <g id="j-marks"></g>
  <g id="j-base" transform="translate(-36,4)"><path d="M62,1412 L86,1370 L110,1412Z" fill="#e8913a" stroke="#08111f" stroke-width="2.5" stroke-linejoin="round"/><path d="M80,1412 L86,1394 L92,1412Z" fill="#2a1a12"/><text x="86" y="1436" text-anchor="middle" class="j-label">${t('j.base')}</text></g>
  <g id="j-summit" transform="translate(238,176)"><line x1="0" y1="0" x2="0" y2="-46" stroke="#f4f8ff" stroke-width="3" stroke-linecap="round"/><path d="M1,-46 L30,-38 L1,-28Z" fill="#e8913a" stroke="#08111f" stroke-width="2" stroke-linejoin="round"/><text x="0" y="-56" text-anchor="middle" class="j-label">${t('j.summit')}</text></g>
  <g id="j-trav"><ellipse id="j-halo" cx="0" cy="-2" rx="30" ry="9" fill="url(#jg-glow)"/><g id="j-face"><image id="j-pose" href="./assets/idle.webp" x="-26" y="-85" width="52" height="91"/></g></g>
</svg>`;
    trail = doc.getElementById('j-trail'); total = trail.getTotalLength();
    els.done = doc.getElementById('j-done'); els.trav = doc.getElementById('j-trav'); els.face = doc.getElementById('j-face');
    els.marks = doc.getElementById('j-marks'); els.svg = doc.getElementById('j-svg'); els.pose = doc.getElementById('j-pose');
    [0.25, 0.5, 0.75].forEach(f => {
      const p = trail.getPointAtLength(total * f), right = p.x < 200;
      const g = doc.createElementNS(NS, 'g'); g.setAttribute('transform', `translate(${p.x},${p.y})`); g.dataset.at = f;
      g.innerHTML = `<circle r="9" class="j-mark"/><text x="${right ? 16 : -16}" y="4" text-anchor="${right ? 'start' : 'end'}" class="j-label">${I.pctInt(f * 100)}</text>`;
      els.marks.appendChild(g);
    });
  }

  function place(frac) { pose();
    shown = frac;
    const len = total * frac, p = trail.getPointAtLength(len), q = trail.getPointAtLength(Math.min(total, len + 4)), o = trail.getPointAtLength(Math.max(0, len - 4));
    els.done.setAttribute('stroke-dasharray', `${len} 99999`);
    els.trav.setAttribute('transform', `translate(${p.x},${p.y})`);
    els.face.setAttribute('transform', (q.x - o.x) < 0 ? 'scale(-1,1)' : '');
    Array.prototype.forEach.call(els.marks.children, g => g.classList.toggle('reached', frac >= Number(g.dataset.at) - 1e-9));
    els.svg.classList.toggle('summit', frac >= 1);
  }
  function scrollToTraveller(smoothly) {
    const p = trail.getPointAtLength(total * shown), k = els.svg.getBoundingClientRect().width / VB_W;
    const top = Math.max(0, p.y * k - els.scroll.clientHeight * 0.58);
    if (smoothly && els.scroll.scrollTo) els.scroll.scrollTo({ top, behavior: 'smooth' }); else els.scroll.scrollTop = top;
  }
  function panel(p, g) {
    els.name.textContent = p.name;
    els.desc.textContent = p.description || '';
    els.desc.hidden = !p.description;
    els.pct.textContent = I.pct(g.percent);
    els.bar.style.width = g.percent + '%';
    els.hours.textContent = t('j.hours', { done: human(g.completedSeconds), target: I.n(p.targetHours), state: g.isComplete ? t('j.reached') : t('j.toGo', { t: human(g.remainingSeconds) }) });
    els.go.textContent = g.isComplete ? t('j.keep') : t('j.go');
  }
  const pose = () => { if (els && els.pose) els.pose.setAttribute('href', './assets/' + poseFile() + '.webp'); }; // one pose for standing and walking
  function animate(from, to) {
    global.cancelAnimationFrame(anim);
    if (still || Math.abs(to - from) < 0.0005) { animating = false; pose('idle'); place(to); return; }
    warm(); animating = true;
    const t0 = performance.now(), ms = 1500 + Math.min(2500, Math.abs(to - from) * 6000); // longer walks take a little longer
    const step = now => {
      const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      place(from + (to - from) * e);
      pose();
      if (k < 1 && active) anim = global.requestAnimationFrame(step);
      else { animating = false; pose('idle'); place(to); scrollToTraveller(false); }
    };
    place(from); anim = global.requestAnimationFrame(step);
  }

  function refresh() {
    if (!active || !pid) return;
    try {
      const p = api.getProject(pid); if (!p) { return; }
      const g = api.getProjectProgress(pid);
      panel(p, g); if (!animating) place(g.percent / 100);
    } catch (e) { /* app.js reports storage errors */ }
  }
  function show(project, opts) {
    if (!els) {
      const $ = id => doc.getElementById(id);
      els = { scroll: $('j-scroll'), map: $('j-map'), name: $('j-name'), desc: $('j-desc'), pct: $('j-pct'), bar: $('j-bar'), hours: $('j-hours'), go: $('j-go'), back: $('j-back') };
      build();
      els.back.addEventListener('click', () => { if (FTJourney.onBack) FTJourney.onBack(); });
      els.go.addEventListener('click', () => { if (FTJourney.onGo && pid) FTJourney.onGo(pid); });
      global.addEventListener('resize', () => { if (active) scrollToTraveller(false); });
      global.addEventListener('pageshow', refresh); global.addEventListener('storage', refresh);
      doc.addEventListener('visibilitychange', () => { if (!doc.hidden) refresh(); });
      api.subscribe(refresh);
    }
    active = true; pid = project.id;
    const g = api.getProjectProgress(pid), to = g.percent / 100;
    panel(project, g);
    const from = opts && opts.from != null ? Math.min(to, Math.max(0, opts.from / 100)) : to;
    place(from); scrollToTraveller(false);
    if (from !== to) global.setTimeout(() => active && animate(from, to), 450); // let the view finish fading in
  }
  function hide() { active = false; animating = false; global.cancelAnimationFrame(anim); pose('idle'); }
  // Language changed: redraw the map labels from the same progress (nothing is read or written in the data).
  function relang() {
    if (!els) return;
    els.back.setAttribute('aria-label', t('j.back'));
    const keep = shown; build(); place(keep);
    if (active) { refresh(); scrollToTraveller(false); }
  }
  I.onChange(relang);
  Object.assign(FTJourney, { show, hide, relang });
  global.FTJourney = FTJourney;
})(window);
