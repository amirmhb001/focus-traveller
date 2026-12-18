/* Focus Traveller - UI layer. Uses only the public API (window.FocusTraveller) of app.js.
   Flow: Dashboard -> Journey Map -> Focus Scene -> Camp -> Journey Map. Hash routes: #dashboard #journey #focus #camp. */
(function (global) {
  'use strict';
  const api = global.FocusTraveller, doc = global.document;
  if (!api) return;
  const $ = id => doc.getElementById(id);
  const KEY = 'focusTravellerData';
  const VIEWS = ['dashboard', 'journey', 'focus', 'camp', 'history', 'settings'];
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
  function projectSheet(p) {
    const err = el('p', { class: 'form-error', role: 'alert', hidden: true });
    const name = el('input', { id: 'pf-name', maxlength: '80', autocomplete: 'off', dir: 'auto', placeholder: t('p.namePh'), required: true });
    const desc = el('textarea', { id: 'pf-desc', rows: '2', maxlength: '300', dir: 'auto', placeholder: t('p.descPh') });
    const hours = el('input', { id: 'pf-hours', inputmode: 'decimal', autocomplete: 'off', placeholder: t('p.hoursPh') });
    if (p) { name.value = p.name; desc.value = p.description; hours.value = p.targetHours; }
    const form = el('form', { class: 'form', novalidate: true },
      el('h3', { text: p ? t('p.edit') : t('p.new') }),
      el('label', { for: 'pf-name', text: t('p.name') }), name,
      el('label', { for: 'pf-desc', text: t('p.desc') }), desc,
      el('label', { for: 'pf-hours', text: t('p.hours') }), hours, err,
      el('div', { class: 'row' },
        el('button', { class: 'btn ghost', type: 'button', text: t('common.cancel'), onclick: () => closeSheet && closeSheet() }),
        el('button', { class: 'btn primary', type: 'submit', text: p ? t('p.save') : t('p.create') })));
    form.addEventListener('submit', e => {
      e.preventDefault();
      try {
        const values = { name: name.value, description: desc.value, targetHours: normDigits(hours.value) };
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
    $('d-list').replaceChildren(...projects.map(p => {
      const g = api.getProjectProgress(p.id), isSel = selected && selected.id === p.id;
      return el('article', { class: 'card' + (isSel ? ' selected' : '') + (g.isComplete ? ' done' : ''), 'data-id': p.id },
        el('header', {}, el('h3', { text: p.name, dir: 'auto' }), g.isComplete ? el('span', { class: 'badge', text: t('card.summit') }) : null),
        p.description ? el('p', { class: 'desc', text: p.description, dir: 'auto' }) : null,
        el('div', { class: 'meter', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.floor(g.percent)), 'aria-label': t('card.progress') },
          el('i', { style: `width:${g.percent}%` })),
        el('div', { class: 'meta' }, el('span', { text: t('card.of', { done: human(g.completedSeconds), target: I.n(p.targetHours) }) }), el('b', { text: pct(g.percent) })),
        el('div', { class: 'actions' },
          el('button', { class: 'btn primary grow', type: 'button', text: t('card.start'), onclick: () => { try { api.selectProject(p.id); go('journey'); } catch (e) { toast(I.err(e)); } } }),
          el('button', { class: 'btn ghost', type: 'button', text: t('card.details'), onclick: () => detailsSheet(p.id) })));
    }));
  }
  // Deleting lives only inside a journey's details, and always asks first.
  function removeProject(p) {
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
      el('div', { class: 'meter' }, el('i', { style: `width:${g.percent}%` })),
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

  // ---------- Router ----------
  function go(name) { if (global.location.hash === '#' + name) route(); else global.location.hash = name; }
  function redirect(name) { if (global.location.hash === '#' + name) show(name); else global.location.replace('#' + name); }
  function stash(info) { try { global.sessionStorage.setItem('ftCamp', JSON.stringify(info)); } catch (e) { /* optional */ } }
  function unstash() { try { return JSON.parse(global.sessionStorage.getItem('ftCamp')); } catch (e) { return null; } }
  function route() {
    let name = (global.location.hash || '').replace('#', '');
    if (VIEWS.indexOf(name) < 0) name = 'dashboard';
    const sess = safe(() => api.getActiveSession(), null);
    if (sess && name !== 'focus') return redirect('focus');       // only one session, and it lives in the scene
    if (!sess && name === 'focus') return redirect('dashboard');
    if (name === 'camp' && !campInfo) campInfo = unstash();
    if (name === 'camp' && !campInfo) return redirect('dashboard');
    if (name === 'journey' && !safe(() => api.getSelectedProject(), null)) return redirect('dashboard');
    show(name);
  }
  function show(name) {
    if (closeSheet) closeSheet();
    if (current === name) { if (name === 'dashboard') renderDashboard(); else if (name === 'history') global.FTPages.showHistory(); else if (name === 'settings') global.FTPages.showSettings(); return; }
    if (current === 'journey') global.FTJourney.hide();
    if (current === 'focus') global.FTScene.leave();
    if (current === 'camp') global.FTCamp.hide();
    if (current === 'history' || current === 'settings') global.FTPages.hide();
    current = name;
    VIEWS.forEach(v => { $('view-' + v).hidden = v !== name; });
    doc.body.dataset.view = name;
    global.scrollTo(0, 0);
    if (name === 'dashboard') renderDashboard();
    else if (name === 'journey') { global.FTJourney.show(api.getSelectedProject(), { from: journeyFrom }); journeyFrom = null; }
    else if (name === 'focus') global.FTScene.enter();
    else if (name === 'camp') global.FTCamp.show(campInfo);
    else if (name === 'history') global.FTPages.showHistory();
    else if (name === 'settings') global.FTPages.showSettings();
  }

  // ---------- wiring ----------
  function init() {
    $('d-new').addEventListener('click', () => projectSheet(null));
    $('d-empty-new').addEventListener('click', () => projectSheet(null));
    I.apply(doc);
    $('d-settings').addEventListener('click', () => go('settings'));
    $('d-history').addEventListener('click', () => go('history'));
    global.FTPages.onBack = () => go('dashboard');
    global.FTPages.onBackup = backupSheet;
    I.onChange(() => { if (current === 'dashboard') renderDashboard(); });
    $('d-raw').addEventListener('click', () => { const raw = rawData(); if (raw === null) return;
      const f = new global.File([raw], 'focus-traveller-raw-data.json', { type: 'application/json' });
      if (global.navigator.canShare && global.navigator.canShare({ files: [f] })) global.navigator.share({ files: [f] }).catch(() => {});
      else { const url = global.URL.createObjectURL(f); const a = el('a', { href: url, download: f.name }); doc.body.append(a); a.click(); a.remove(); } });

    global.FTJourney.onBack = () => go('dashboard');
    global.FTJourney.onGo = id => { try { api.startSession(id); if (global.FTMusic) global.FTMusic.primeFromGesture(); go('focus'); } catch (e) { toast(I.err(e)); } };
    global.FTScene.onLeave = () => redirect('dashboard');
    global.FTScene.onFinish = rec => {
      if (!rec || rec.durationSeconds < 1) { toast(t('c.short')); return go('dashboard'); }
      const project = api.getProject(rec.projectId), progress = api.getProjectProgress(rec.projectId);
      const target = progress.targetSeconds || 1;
      const before = Math.max(0, Math.min(100, (progress.completedSeconds - rec.durationSeconds) / target * 100));
      campInfo = { record: rec, project, progress, before }; stash(campInfo);
      go('camp');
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
      global.navigator.serviceWorker.register('./sw.js').then(reg => {
        let last = Date.now();
        const check = () => { if (Date.now() - last > 60000) { last = Date.now(); reg.update().catch(() => {}); } };
        doc.addEventListener('visibilitychange', () => { if (!doc.hidden) check(); });
        global.addEventListener('pageshow', check);
      }).catch(() => {});
      global.navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (had && safe(() => api.getTimerState(), 'running') === 'idle' && current === 'dashboard') global.location.reload();
      });
    }
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(window);
