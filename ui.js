/* Focus Traveller - UI layer. Uses only the public API (window.FocusTraveller) of app.js.
   Flow: Home -> New Journey (select/create) -> Breathing -> Focus Scene -> Camp -> Journey Map (-> Breathing -> Focus ...).
   Hash routes: #dashboard #new-journey #breathe #journey #focus #camp #history #settings. */
(function (global) {
  'use strict';
  const api = global.FocusTraveller, doc = global.document;
  if (!api) return;
  const $ = id => doc.getElementById(id);
  const KEY = 'focusTravellerData';
  const VIEWS = ['dashboard', 'new-journey', 'breathe', 'journey', 'focus', 'camp', 'history', 'settings', 'reports', 'journeys'];
  let current = null, campInfo = null, journeyFrom = null, closeSheet = null;

  // Dates, numbers and texts come from i18n.js (Jalali calendar, Asia/Tehran, fa / en).
  const I = global.FTI18n, t = I.t, FTDate = global.FTDate;

  // ---------- helpers ----------
  function el(tag, attrs) {
    const e = doc.createElement(tag);
    for (const k in (attrs || {})) {
      const v = attrs[k];
      if (k === 'text') e.textContent = v;
      else if (k === 'class') e.className = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    Array.prototype.slice.call(arguments, 2).forEach(c => { if (c != null) e.append(c); });
    return e;
  }
  const clock = s => I.clock(s);
  const human = s => I.human(s);
  const pct = p => I.pct(p); // rounds down: 100% never shows early
  // Persian / Arabic-Indic digits and separators typed on a phone keyboard -> plain numbers.
  const normDigits = v => String(v).replace(/[\u06F0-\u06F9]/g, c => c.charCodeAt(0) - 0x06F0).replace(/[\u0660-\u0669]/g, c => c.charCodeAt(0) - 0x0660)
    .replace(/\u066B/g, '.').replace(/\u066C/g, '').replace(/\s/g, '');
  let toastTimer = 0;
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.hidden = false; t.classList.add('on');
    global.clearTimeout(toastTimer);
    toastTimer = global.setTimeout(() => { t.classList.remove('on'); global.setTimeout(() => { t.hidden = true; }, 250); }, 4200);
  }
  const safe = (fn, fallback) => { try { return fn(); } catch (e) { return fallback; } };
  global.FTToast = toast;

  // ---------- sheets & dialogs ----------
  function openSheet(node, label) {
    if (closeSheet) closeSheet();
    const host = $('sheet-host'), sheet = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': label }, node);
    const back = el('div', { class: 'sheet-back' }, sheet);
    const onKey = e => { if (e.key === 'Escape') close(); };
    const opener = doc.activeElement;
    function close() {
      if (global.FTMotion) safe(() => global.FTMotion.dismiss(back));
      host.hidden = true; host.replaceChildren(); doc.documentElement.classList.remove('sheet-open');
      doc.removeEventListener('keydown', onKey); closeSheet = null; if (opener && opener.focus) opener.focus();
    }
    back.addEventListener('pointerdown', e => { if (e.target === back) close(); });
    doc.addEventListener('keydown', onKey);
    host.replaceChildren(back); host.hidden = false; doc.documentElement.classList.add('sheet-open');
    closeSheet = close;
    const first = sheet.querySelector('input,textarea,button'); if (first) global.setTimeout(() => first.focus({ preventScroll: true }), 60);
    return close;
  }
  function confirmDialog(title, text, okLabel, danger) {
    return new Promise(resolve => {
      let done = false;
      const fin = v => { if (!done) { done = true; close(); resolve(v); } };
      const node = el('div', { class: 'dialog' },
        el('h3', { text: title }), el('p', { text, dir: 'auto' }),
        el('div', { class: 'row' },
          el('button', { class: 'btn ghost', type: 'button', text: t('common.cancel'), onclick: () => fin(false) }),
          el('button', { class: 'btn ' + (danger ? 'danger-solid' : 'primary'), type: 'button', text: okLabel, onclick: () => fin(true) })));
      const close = openSheet(node, title);
      const prev = closeSheet; closeSheet = () => { prev(); fin(false); };
    });
  }

  // ---------- project form ----------
  const blocked = () => !!(global.FTGate && global.FTGate.need());
  function projectSheet(p) {
    if (blocked()) return;
    const err = el('p', { class: 'form-error', role: 'alert', hidden: true });
    const name = el('input', { id: 'pf-name', maxlength: '80', autocomplete: 'off', dir: 'auto', placeholder: t('p.namePh'), required: true });
    const desc = el('textarea', { id: 'pf-desc', rows: '2', maxlength: '300', dir: 'auto', placeholder: t('p.descPh') });
    const hours = el('input', { id: 'pf-hours', inputmode: 'decimal', autocomplete: 'off', placeholder: t('p.hoursPh') });
    const colors = colorPicker(p ? p.color : global.FTColors.list[0][0]);
    if (p) { name.value = p.name; desc.value = p.description; hours.value = p.targetHours; }
    const form = el('form', { class: 'form', novalidate: true },
      el('h3', { text: p ? t('p.edit') : t('p.new') }),
      el('label', { for: 'pf-name', text: t('p.name') }), name,
      el('label', { for: 'pf-desc', text: t('p.desc') }), desc,
      el('label', { for: 'pf-hours', text: t('p.hours') }), hours, colors.node, err,
      el('div', { class: 'row' },
        el('button', { class: 'btn ghost', type: 'button', text: t('common.cancel'), onclick: () => closeSheet && closeSheet() }),
        el('button', { class: 'btn primary', type: 'submit', text: p ? t('p.save') : t('p.create') })));
    form.addEventListener('submit', e => {
      e.preventDefault();
      try {
        const values = { name: name.value, description: desc.value, targetHours: normDigits(hours.value), color: colors.value() };
        if (p) api.updateProject(p.id, values); else api.createProject(values);
        closeSheet();
        if (global.navigator.storage && global.navigator.storage.persist) global.navigator.storage.persist().catch(() => {});
      } catch (x) { err.textContent = I.err(x); err.hidden = false; }
    });
    openSheet(form, p ? t('p.edit') : t('p.new'));
  }

  // ---------- Dashboard ----------
  function renderDashboard() {
    let projects = [], selected = null;
    try { projects = api.getProjects(); selected = api.getSelectedProject(); $('d-alert').hidden = true; }
    catch (e) {
      $('d-alert-text').textContent = I.err(e); $('d-alert').hidden = false;
    }
    const total = projects.reduce((a, p) => a + p.totalFocusSeconds, 0);
    $('d-total').textContent = human(total);
    $('d-count').textContent = I.n(projects.length);
    $('d-sessions').textContent = I.n(projects.reduce((a, p) => a + p.sessions.length, 0));
    $('d-empty').hidden = projects.length > 0;
    $('d-list').replaceChildren(...projects.filter(p => !p.archived && !p.areaArchived).map(p => {
      const g = api.getProjectProgress(p.id), isSel = selected && selected.id === p.id;
      return el('article', { class: 'card' + (isSel ? ' selected' : '') + (g.isComplete ? ' done' : ''), 'data-id': p.id },
        el('header', {}, el('em', { class: 'tc-dot', style: 'background:' + global.FTColors.of(p) }), el('h3', { text: p.name, dir: 'auto' }), g.isComplete ? el('span', { class: 'badge', text: t('card.summit') }) : null),
        p.description ? el('p', { class: 'desc', text: p.description, dir: 'auto' }) : null,
        el('div', { class: 'meter', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.floor(g.percent)), 'aria-label': t('card.progress') },
          el('i', { style: `width:${g.percent}%` + tint(p) })),
        el('div', { class: 'meta' }, el('span', { text: t('card.of', { done: human(g.completedSeconds), target: I.n(p.targetHours) }) }), el('b', { text: pct(g.percent) })),
        el('div', { class: 'actions' },
          el('button', { class: 'btn primary grow', type: 'button', text: t('card.start'), onclick: () => { try { api.selectProject(p.id); go('journey'); } catch (e) { toast(I.err(e)); } } }),
          el('button', { class: 'btn ghost', type: 'button', text: t('card.details'), onclick: () => detailsSheet(p.id) })));
    }));
  }
  // Deleting lives only inside a journey's details, and always asks first.
  function removeProject(p) {
    if (blocked()) return;
    confirmDialog(t('del.title'), t('del.text', { name: p.name, n: I.count(p.sessions.length) }), t('del.ok'), true)
      .then(ok => {
        if (!ok) { detailsSheet(p.id); return; }
        try { api.deleteProject(p.id); } catch (e) { toast(I.err(e)); }
      });
  }
  function detailsSheet(id) {
    let p, g, hist;
    try { p = api.getProject(id); g = api.getProjectProgress(id); hist = api.getSessionHistory(id); } catch (e) { toast(I.err(e)); return; }
    if (!p) return;
    const rows = hist.length
      ? hist.slice(0, 200).map(s => el('li', {}, el('span', { class: 'hd', dir: I.dir(), text: FTDate.format(s.endedAt) }), el('strong', { text: clock(s.durationSeconds) })))
      : [el('li', { class: 'none', text: t('dt.none') })];
    openSheet(el('div', { class: 'form' },
      el('h3', { text: p.name, dir: 'auto' }),
      p.description ? el('p', { class: 'hint', text: p.description, dir: 'auto' }) : null,
      el('div', { class: 'j-row' }, el('b', { text: pct(g.percent) }), el('span', { text: t('dt.summary', { done: human(g.completedSeconds), target: I.n(p.targetHours), n: I.count(p.sessions.length) }) })),
      el('div', { class: 'meter' }, el('i', { style: `width:${g.percent}%` + tint(p) })),
      el('h4', { text: t('dt.history') }),
      el('ul', { class: 'hist' }, ...rows),
      hist.length > 200 ? el('p', { class: 'hint', text: t('dt.latest') }) : null,
      el('div', { class: 'row' },
        el('button', { class: 'btn ghost', type: 'button', text: t('dt.edit'), onclick: () => projectSheet(p) }),
        el('button', { class: 'btn primary', type: 'button', text: t('common.close'), onclick: () => closeSheet && closeSheet() })),
      el('div', { class: 'danger-zone' },
        el('p', { class: 'hint', text: t('del.zone') }),
        el('button', { class: 'btn ghost danger', type: 'button', text: t('del.btn'), onclick: () => removeProject(p) }))), t('dt.title'));
  }

  // ---------- Backup ----------
  const rawData = () => global.localStorage.getItem(KEY);
  function backupText() {
    const raw = rawData(); if (raw === null) throw new Error(t('b.nothing'));
    let data; try { data = JSON.parse(raw); } catch (e) { return raw; }
    return JSON.stringify({ format: 'focus-traveller-backup', exportedAt: new Date().toISOString(), data }, null, 2);
  }
  async function exportFile() {
    try {
      const text = backupText(), name = `focus-traveller-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const file = new global.File([text], name, { type: 'application/json' });
      if (global.navigator.canShare && global.navigator.canShare({ files: [file] })) {
        try { await global.navigator.share({ files: [file], title: t('b.shareTitle') }); return; }
        catch (e) { if (e.name === 'AbortError') return; }
      }
      const url = global.URL.createObjectURL(new global.Blob([text], { type: 'application/json' }));
      const a = el('a', { href: url, download: name }); doc.body.append(a); a.click(); a.remove();
      global.setTimeout(() => global.URL.revokeObjectURL(url), 5000);
    } catch (e) { toast(I.err(e)); }
  }
  async function copyBackup() {
    try {
      const text = backupText();
      if (global.navigator.clipboard && global.navigator.clipboard.writeText) await global.navigator.clipboard.writeText(text);
      else { const t = el('textarea', { readonly: true }); t.value = text; doc.body.append(t); t.select(); doc.execCommand('copy'); t.remove(); }
      toast(t('b.copied'));
    } catch (e) { toast(I.err(e)); }
  }
  function validate(d) {
    const bad = m => { throw new Error(t('b.invalid', { why: m })); };
    if (!d || typeof d !== 'object' || !Array.isArray(d.projects)) bad(t('b.why1'));
    if (!Number.isInteger(d.version) || d.version < 1) bad(t('b.why2'));
    d.projects.forEach(p => {
      if (!p || typeof p.id !== 'string' || typeof p.name !== 'string' || !(Number(p.targetHours) > 0) || !Array.isArray(p.sessions) || !Number.isFinite(p.totalFocusSeconds)) bad(t('b.why3'));
    });
  }
  async function importText(text) {
    if (blocked()) return;
    let parsed; try { parsed = JSON.parse(text); } catch (e) { throw new Error(t('b.unreadable')); }
    const data = parsed && parsed.format === 'focus-traveller-backup' ? parsed.data : parsed;
    validate(data);
    const ok = await confirmDialog(t('b.replaceTitle'), t('b.replaceText', { n: I.n(data.projects.length) }), t('b.replace'), true);
    if (!ok) return;
    data.activeSession = null; // never restore a half-finished session from another device
    if (!data.projects.some(p => p.id === data.selectedProjectId)) data.selectedProjectId = data.projects.length ? data.projects[0].id : null;
    const old = rawData();
    if (old !== null) global.localStorage.setItem(KEY + '.backup.beforeImport', old);
    global.localStorage.setItem(KEY, JSON.stringify(data));
    try { api.getProjects(); } catch (e) { // app.js could not use it (for example a newer version): put things back
      if (old !== null) global.localStorage.setItem(KEY, old); else global.localStorage.removeItem(KEY);
      throw e;
    }
    toast(t('b.restored')); if (closeSheet) closeSheet(); renderDashboard();
  }
  function backupSheet() {
    const file = el('input', { type: 'file', accept: 'application/json,.json', hidden: true });
    file.addEventListener('change', () => {
      const f = file.files && file.files[0]; if (!f) return;
      f.text().then(importText).catch(e => toast(I.err(e))).finally(() => { file.value = ''; });
    });
    const standalone = global.navigator.standalone || (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches);
    openSheet(el('div', { class: 'form' },
      el('h3', { text: t('b.title') }),
      el('p', { class: 'hint', text: t('b.hint') }),
      el('div', { class: 'stack' },
        el('button', { class: 'btn primary', type: 'button', text: t('b.export'), onclick: exportFile }),
        el('button', { class: 'btn ghost', type: 'button', text: t('b.copy'), onclick: copyBackup }),
        el('button', { class: 'btn ghost', type: 'button', text: t('b.import'), onclick: () => file.click() }), file),
      el('p', { class: 'hint', text: standalone ? t('b.standalone') : t('b.install') }),
      el('div', { class: 'row' }, el('button', { class: 'btn ghost', type: 'button', text: t('common.close'), onclick: () => closeSheet && closeSheet() }))), t('b.title'));
  }


  // ---------- New Journey (select / create) + Breathing (preparation) ----------
  // The real session (and its timer) starts only ONCE, when the breathing ends or is skipped: api.startSession is guarded by
  // `starting` and by a check of api.getActiveSession(), so no second session can ever be created from this screen.
  const PREP_KEY = 'ftPrep';              // sessionStorage only: which journey the breathing screen is preparing (never the data schema)
  const BREATH_IN = 4000, BREATH_HOLD = 2000, BREATH_OUT = 4000, VEIL = 900;
  const calm = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let prep = null, starting = false, prepFor = null;
  // Compact colour choice; an uncoloured task keeps the default bar until a colour is picked.
  const tint = p => (p.color ? ';background:' + global.FTColors.of(p) : '');
  function colorPicker(current) {
    let value = current;
    const fa = I.lang() === 'fa', title = fa ? 'رنگ تسک' : 'Task colour';
    const hint = el('p', { class: 'tc-name', 'aria-live': 'polite' });
    const name = () => { const c = global.FTColors.list.find(x => x[0] === value); hint.textContent = title + ': ' + (c ? (fa ? c[1] + ' پاستلی' : 'Pastel ' + c[2]) : (fa ? 'رنگ قبلی' : 'current colour')); };
    name();
    const node = el('div', { class: 'tc-pick', role: 'radiogroup', 'aria-label': title }, ...global.FTColors.list.map(c => el('button', {
      type: 'button', role: 'radio', title: c[fa ? 1 : 2], 'aria-label': c[fa ? 1 : 2], 'aria-checked': String(c[0] === value), style: 'background:' + c[0],
      onclick: e => { value = c[0]; node.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b === e.currentTarget))); name(); } })));
    return { node: el('div', {}, node, hint), value: () => value };
  }
  let njColor = null;
  const njEls = () => ({ form: $('nj-form'), topic: $('nj-topic'), hours: $('nj-hours'), err: $('nj-error'), go: $('nj-go'), recent: $('nj-recent'), list: $('nj-recent-list') });

  function renderNewJourney() {
    const e = njEls(); e.err.hidden = true; e.go.disabled = false;
    let projects = [], selected = null;
    try { projects = api.getProjects(); selected = api.getSelectedProject(); } catch (x) { e.err.textContent = I.err(x); e.err.hidden = false; }
    const rank = p => (selected && p.id === selected.id ? 0 : 1);
    const list = projects.filter(p => !p.archived && !p.areaArchived).sort((a, b) => rank(a) - rank(b)).slice(0, 12);
    e.recent.hidden = list.length === 0;
    e.list.replaceChildren(...list.map(p => {
      const g = safe(() => api.getProjectProgress(p.id), null);
      return el('button', { type: 'button', dir: 'auto', 'data-id': p.id, text: p.name + (g ? '  ·  ' + pct(g.percent) : ''),
        onclick: () => { try { api.selectProject(p.id); } catch (x) { return toast(I.err(x)); } beginPrep(p.id); } });
    }));
  }
  function submitNewJourney(ev) {
    ev.preventDefault();
    const e = njEls(); if (starting || prep || blocked()) return;
    e.err.hidden = true;
    let project;
    try {
      const hoursText = normDigits(e.hours.value);
      // Blank hours use the value shown as the placeholder (100), so a topic alone is enough to set off.
      project = api.createProject({ color: njColor && njColor.value(), name: e.topic.value, targetHours: hoursText === '' ? normDigits(t('p.hoursPh')) : hoursText });
    } catch (x) { e.err.textContent = I.err(x); e.err.hidden = false; return; }
    e.topic.value = ''; e.hours.value = '';
    if (global.navigator.storage && global.navigator.storage.persist) global.navigator.storage.persist().catch(() => {});
    beginPrep(project.id);
  }
  // Called from a tap (Go, a continue-chip, or the map's Go), so audio can be unlocked on iOS right here.
  function beginPrep(projectId) {
    if (starting) return;
    if (safe(() => api.getActiveSession(), null)) return go('focus');     // a session already runs: never start another
    if (blocked()) return;
    if (global.FTMusic) safe(() => global.FTMusic.primeFromGesture());
    try { global.sessionStorage.setItem(PREP_KEY, projectId); } catch (x) { /* optional */ }
    prepFor = projectId; go('breathe');
  }
  function readPrep() { if (prepFor) return prepFor; try { return global.sessionStorage.getItem(PREP_KEY); } catch (x) { return null; } }
  function clearPrep() { try { global.sessionStorage.removeItem(PREP_KEY); } catch (x) { /* ok */ } prepFor = null; }

  function startBreathing(projectId) {
    stopBreathing();
    const view = $('view-breathe'), holdL = $('br-hold'), inL = $('br-in'), outL = $('br-out'), txt = $('br-text'), phase = $('br-phase'), begin = $('br-begin');
    const p = safe(() => api.getProject(projectId), null);
    if (!p) { clearPrep(); return redirect('dashboard'); }
    $('br-project').textContent = p.name;
    safe(() => api.selectProject(projectId));
    txt.hidden = false; phase.hidden = false; begin.hidden = true; inL.hidden = false; outL.hidden = true;
    holdL.hidden = true; view.dataset.state = 'breathing';
    const timers = [];
    const at = (ms, fn) => timers.push(global.setTimeout(fn, ms));
    const inMs = BREATH_IN, holdMs = BREATH_HOLD, outMs = BREATH_OUT;
    global.FTBreathe.start(global.FTSettings.get('traveller'), inMs, holdMs, outMs);
    at(inMs, () => { inL.hidden = true; holdL.hidden = false; });
    at(inMs + holdMs, () => { holdL.hidden = true; outL.hidden = false; });
    at(inMs + holdMs + outMs, () => {
      view.dataset.state = 'done'; txt.hidden = true; phase.hidden = true; begin.hidden = false;
      at(calm ? 300 : VEIL, () => commitStart(projectId));
    });
    prep = { projectId, timers };
  }
  function stopBreathing() {
    if (prep) prep.timers.forEach(global.clearTimeout);
    prep = null;
    if (global.FTBreathe) global.FTBreathe.stop();
    const v = $('view-breathe'); if (v) v.dataset.state = 'idle';
  }
  // The only place a session is created from the preparation flow.
  function commitStart(projectId) {
    if (starting || !prep || prep.projectId !== projectId) return;
    starting = true;
    try {
      if (!safe(() => api.getActiveSession(), null)) api.startSession(projectId);
    } catch (x) { starting = false; stopBreathing(); clearPrep(); toast(I.err(x)); return redirect('dashboard'); }
    // Keep the screen colour continuous (breathing veil -> focus) instead of flashing the cream page behind the fade.
    const bg = '#18405f', rs = doc.documentElement.style, bs = doc.body.style;
    rs.background = bg; bs.background = bg;
    global.setTimeout(() => { rs.background = ''; bs.background = ''; }, 900);
    prep = null; clearPrep(); starting = false;
    redirect('focus');                                  // replaces #breathe in history: Back from the scene never returns to the preparation
  }
  function skipBreathing() { if (prep) commitStart(prep.projectId); }

  // ---------- Router ----------
  function go(name) { if (global.location.hash === '#' + name) route(); else global.location.hash = name; }
  function redirect(name) { if (global.location.hash === '#' + name) show(name); else global.location.replace('#' + name); }
  function stash(info) { try { global.sessionStorage.setItem('ftCamp', JSON.stringify(info)); } catch (e) { /* optional */ } }
  function unstash() { try { return JSON.parse(global.sessionStorage.getItem('ftCamp')); } catch (e) { return null; } }
  function route() {
    let name = (global.location.hash || '').replace('#', '');
    if (VIEWS.indexOf(name) < 0) name = 'dashboard';
    const sess = safe(() => api.getActiveSession(), null);
    if (sess && name !== 'focus' && name !== 'journey') return redirect('focus'); // the session lives in the scene; the mountain may be viewed
    if (!sess && name === 'focus') return redirect('dashboard');
    if (name === 'camp' && !campInfo) campInfo = unstash();
    if (name === 'camp' && !campInfo) return redirect('dashboard');
    if (name === 'journey' && !safe(() => api.getSelectedProject(), null)) return redirect('dashboard');
    if (name === 'breathe' && !readPrep()) return redirect('dashboard'); // nothing to prepare (e.g. link opened directly)
    show(name);
  }
  // V44.9: the pictures each screen needs before it is usable.
  function load(name, done) {
    if (!global.FTLoad) { if (done) done(); return; }
    const girl = safe(() => global.FTSettings.get('traveller'), 'boy') === 'girl', who = girl ? 'girl' : 'boy', idle = girl ? 'girl-idle' : 'idle';
    const set = (p, a) => a.map(x => p + x);
    const props = [...set('bush-', [1, 2, 3]), 'rock-1', 'rock-2'], tufts = set('tuft-', [1, 2, 3, 4, 5, 6, 7]);
    const walk = [who + '-walk', idle];
    const focus = [...set('portrait/', ['mountains-soft', 'forest-soft', 'mist', 'tree', 'tree2', 'tree3', 'tree4', 'ground', 'lip', 'pine0', 'pine1', 'fence',
      ...set('cloud-', [24, 27, 31, 45, 47, 51, 54])]), ...walk];
    const extra = ['v25-background', 'v25-forest.png', 'v25-ground.png', 'v25-occluder.png', 'seated-' + who, 'pack-' + who];
    const head = n => ['hd-' + n, ...set('hd-' + n + '-', [0, 1, 2]), 'hd-boy'];
    const need = {
      dashboard: ['home-scene', 'home-boy', 'home-clouds'],
      'new-journey': ['nj-scene-' + who],
      breathe: ['br-' + who, ...focus],
      focus,
      journey: ['sky', 'far', 'mid', idle, 'journey-mountain'],
      camp: [...props, ...tufts, ...walk],
      journeys: [...head('journeys'), ...set('jn-', [0, 1, 2, 3, 4]), 'jn-folder.png'],
      reports: [...head('history'), 'rp-header', 'report-foot', 'hx-paper', 'hx-landscape']
    }[name];
    if (!need) { global.FTLoad.cancel('view'); if (done) done(); return; }
    global.FTLoad.need('view', need, {
      optional: name === 'focus' || name === 'breathe' ? extra : [],
      env: name === 'breathe' || name === 'focus' || name === 'journey' || name === 'camp',
      // A running session is never left; Back is offered only where nothing is being timed.
      back: name !== 'dashboard' && !safe(() => api.getActiveSession(), null) ? () => go('dashboard') : null,
      done,
      // The Focus scene must be able to draw before the screen opens (and before breathing starts the session).
      after: name === 'focus' || name === 'breathe' ? () => global.FTScene.prepare() : null
    });
  }
  function show(name) {
    if (name === 'history') { name = 'reports'; safe(() => global.history.replaceState(global.history.state, '', '#reports')); } // Reports replaced the History page
    if (closeSheet) closeSheet();
    if (current === name) { if (name === 'dashboard') renderDashboard(); else if (name === 'new-journey') renderNewJourney(); else if (name === 'history') global.FTPages.showHistory(); else if (name === 'settings') global.FTPages.showSettings(); return; }
    if (current === 'journey') global.FTJourney.hide();
    if (current === 'focus') global.FTScene.leave();
    if (current === 'camp') global.FTCamp.hide();
    if (current === 'breathe' && name !== 'breathe') { if (name !== 'focus') clearPrep(); stopBreathing(); }
    if (current === 'history' || current === 'settings') global.FTPages.hide();
    const prev = current;
    current = name;
    VIEWS.forEach(v => { $('view-' + v).hidden = v !== name; });
    doc.body.dataset.view = name;
    const tab = { dashboard: '[data-ft-nav="dashboard"]', journeys: '#d-journeys-tab', reports: '#d-history', settings: '#d-settings' }[name];
    doc.querySelectorAll('#home-nav .nav-item').forEach(b => { if (tab && b.matches(tab)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (global.FTMotion) safe(() => global.FTMotion.go(prev, name));
    global.scrollTo(0, 0);
    if (name === 'dashboard') renderDashboard();
    else if (name === 'journey') { global.FTJourney.show(api.getSelectedProject(), { from: journeyFrom }); journeyFrom = null; }
    else if (name === 'new-journey') renderNewJourney();
    else if (name === 'breathe') { /* starts once its art is ready, see load() below */ }
    else if (name === 'focus') global.FTScene.enter();
    else if (name === 'camp') global.FTCamp.show(campInfo);
    else if (name === 'history') global.FTPages.showHistory();
    else if (name === 'settings') global.FTPages.showSettings();
    else if (name === 'reports') global.FTReports.show();
    else if (name === 'journeys') global.FTJourneys.render();
    // Breathing, and with it the session timer, waits for the Focus art.
    load(name, name === 'breathe' ? () => { if (current === 'breathe' && !prep) startBreathing(readPrep()); } : null);
    if (global.FTMusic) safe(() => global.FTMusic.screen(name === 'reports' ? 'history' : name));   // Home music, Journey music or silence
  }

  // ---------- Home music button ----------
  function homeMusicIcon() {
    const b = $('home-music'), M = global.FTMusic; if (!b || !M) return;
    const st = M.homeState();
    b.dataset.state = st;
    b.setAttribute('aria-pressed', st === 'on' ? 'true' : 'false');
    b.setAttribute('aria-label', I.t(st === 'on' ? 'm.on' : st === 'off' ? 'm.off' : st === 'err' ? 'm.err' : st === 'na' ? 'm.na' : 'm.tap'));
  }

  // ---------- wiring ----------
  function init() {
    $('d-new').addEventListener('click', () => projectSheet(null));
    $('d-empty-new').addEventListener('click', () => projectSheet(null));
    I.apply(doc);
    global.FTStart = beginPrep; global.FTJourneys.init(); global.FTHeaders.init();
    // Language buttons ([data-ft-lang]): switch language and keep aria-pressed in step (this replaces the old inline glue script).
    const syncLang = () => { const l = I.lang(); doc.querySelectorAll('[data-ft-lang]').forEach(b => b.setAttribute('aria-pressed', b.getAttribute('data-ft-lang') === l ? 'true' : 'false')); };
    doc.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ft-lang]'); if (b) I.setLang(b.getAttribute('data-ft-lang')); });
    I.onChange(syncLang); syncLang();
    if (global.FTMusic) {
      $('home-music').addEventListener('click', () => {
        const M = global.FTMusic, before = M.homeState();
        if (before === 'na' || before === 'err') toast(I.t(before === 'na' ? 'm.na' : 'm.err'));
        M.toggleHome(); homeMusicIcon();
      });
      global.FTMusic.subscribe(homeMusicIcon); I.onChange(homeMusicIcon); homeMusicIcon();
    }
    $('d-settings').addEventListener('click', () => go('settings'));
    $('d-history').addEventListener('click', () => go('reports'));
    $('h-reports').addEventListener('click', () => go('reports'));
    $('rp-back').addEventListener('click', () => go('dashboard'));
    global.FTPages.onBack = () => go('dashboard');
    global.FTPages.onBackup = backupSheet;
    I.onChange(() => { if (current === 'dashboard') renderDashboard(); });
    $('d-raw').addEventListener('click', () => { const raw = rawData(); if (raw === null) return;
      const f = new global.File([raw], 'focus-traveller-raw-data.json', { type: 'application/json' });
      if (global.navigator.canShare && global.navigator.canShare({ files: [f] })) global.navigator.share({ files: [f] }).catch(() => {});
      else { const url = global.URL.createObjectURL(f); const a = el('a', { href: url, download: f.name }); doc.body.append(a); a.click(); a.remove(); } });

    // Home "Focus" button -> New Journey screen (a capture listener on document, so it runs before the button's own handlers).
    doc.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-ft-action="open-new-journey"]');
      if (!b) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      go('new-journey');
    }, true);
    const slot = el('div'), mount = () => { njColor = colorPicker(njColor ? njColor.value() : global.FTColors.list[0][0]); slot.replaceChildren(njColor.node); };
    $('nj-error').before(slot); mount(); I.onChange(mount);
    $('nj-form').addEventListener('submit', submitNewJourney);
    $('nj-back').addEventListener('click', () => go('dashboard'));
    $('br-skip').addEventListener('click', skipBreathing);
    I.onChange(() => { if (current === 'new-journey') { $('nj-error').hidden = true; renderNewJourney(); } });

    global.FTJourney.onBack = () => go('dashboard');
    global.FTJourney.onGo = id => beginPrep(id);        // Journey Map "Go" -> Breathing -> Focus (same path as a new journey)
    global.FTScene.onLeave = () => redirect('dashboard');
    global.FTScene.onFinish = rec => {
      if (!rec || rec.durationSeconds < 1) { toast(t('c.short')); return go('dashboard'); }
      const project = api.getProject(rec.projectId), progress = api.getProjectProgress(rec.projectId);
      const target = progress.targetSeconds || 1;
      const before = Math.max(0, Math.min(100, (progress.completedSeconds - rec.durationSeconds) / target * 100));
      campInfo = { record: rec, project, progress, before }; stash(campInfo);
      go('camp');
      // Only the session that crosses the target celebrates.
      if (progress.isComplete && progress.completedSeconds - rec.durationSeconds < progress.targetSeconds) global.FTSummit.show(project.name);
    };
    global.FTCamp.onContinue = () => {
      const id = campInfo && campInfo.project.id; journeyFrom = campInfo ? campInfo.before : null;
      if (id) safe(() => api.selectProject(id));
      campInfo = null; try { global.sessionStorage.removeItem('ftCamp'); } catch (e) { /* ok */ }
      go('journey');
    };

    api.subscribe(() => { if (current === 'dashboard') renderDashboard(); });
    const again = () => { route(); };
    global.addEventListener('hashchange', route);
    global.addEventListener('pageshow', again);
    global.addEventListener('storage', again);
    doc.addEventListener('visibilitychange', () => { if (!doc.hidden) again(); });
    route();

    // Offline + installable.
    if ('serviceWorker' in global.navigator && (global.location.protocol === 'https:' || global.location.hostname === 'localhost')) {
      const had = !!global.navigator.serviceWorker.controller;
      // An installed app can stay open in the background for days: look for a new version whenever it comes back to the foreground.
      const sw = global.navigator.serviceWorker, shown = global.ftFirstScreen || Promise.resolve();
      let hooked = false, offline = null;
      // An installed app can stay open in the background for days: look for a new version whenever it comes back to the foreground.
      const register = () => sw.register('./sw.js').then(reg => {
        if (hooked) return;
        hooked = true;
        let last = Date.now();
        const check = () => { if (Date.now() - last > 60000) { last = Date.now(); reg.update().catch(() => {}); } };
        doc.addEventListener('visibilitychange', () => { if (!doc.hidden) check(); });
        global.addEventListener('pageshow', check);
      }).catch(() => {});
      const tell = type => sw.ready.then(r => r.active && r.active.postMessage({ type, homeMusic: safe(() => global.FTSettings.get('homeMusicOn'), true) !== false })).catch(() => {});
      // Caching starts once the first screen is visible. A failed install or download is retried on reconnect and every 30 s.
      const fill = () => { register(); tell('ft-warm'); };
      // Settings line: shows "ready" only when the worker has found every file in the cache.
      const body = doc.getElementById('s-body');
      const paint = () => {
        if (!body || !body.firstChild || !offline) return;
        let p = body.querySelector('.ft-off');
        if (!p) { p = doc.createElement('p'); p.className = 'ob-limit ft-off'; p.setAttribute('role', 'status'); p.dir = 'auto'; body.append(p); }
        const fa = doc.documentElement.lang === 'fa', n = v => v.toLocaleString(fa ? 'fa-IR' : 'en-US');
        p.textContent = offline.ready ? (fa ? 'آمادهٔ استفادهٔ آفلاین' : 'Ready for offline use')
          : fa ? `هنوز آمادهٔ استفادهٔ آفلاین نیست: ${n(offline.have)} از ${n(offline.total)} فایل` : `Not ready for offline use yet: ${n(offline.have)} of ${n(offline.total)} files`;
      };
      if (body) new global.MutationObserver(paint).observe(body, { childList: true });
      sw.addEventListener('message', e => { if (e.data && e.data.type === 'ft-offline') { offline = e.data; paint(); } });
      sw.startMessages();
      global.FTOffline = () => offline;
      global.addEventListener('hashchange', () => { if (current === 'settings') tell('ft-status'); });
      global.addEventListener('online', () => shown.then(fill));
      shown.then(() => {
        fill();
        tell('ft-status');
        global.setInterval(() => { if (global.navigator.onLine && !(offline && offline.ready)) fill(); }, 30000);
      });
      global.navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (had && safe(() => api.getTimerState(), 'running') === 'idle' && current === 'dashboard') global.location.reload();
      });
    }
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(window);
