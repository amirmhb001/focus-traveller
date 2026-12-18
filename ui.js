/* Focus Traveller - UI layer. Uses only the public API (window.FocusTraveller) of app.js.
   Flow: Dashboard -> Journey Map -> Focus Scene -> Camp -> Journey Map. Hash routes: #dashboard #journey #focus #camp. */
(function (global) {
  'use strict';
  const api = global.FocusTraveller, doc = global.document;
  if (!api) return;
  const $ = id => doc.getElementById(id);
  const KEY = 'focusTravellerData';
  const VIEWS = ['dashboard', 'journey', 'focus', 'camp'];
  let current = null, campInfo = null, journeyFrom = null, closeSheet = null;

  // ---------- Jalali dates in Asia/Tehran ----------
  const FA_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  const fa = v => String(v).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  function toJalali(gy, gm, gd) { // Gregorian -> Jalali
    const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    let jy = gy <= 1600 ? 0 : 979; gy -= gy <= 1600 ? 621 : 1600;
    const gy2 = gm > 2 ? gy + 1 : gy;
    let days = 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) - 80 + gd + gdm[gm - 1];
    jy += 33 * Math.floor(days / 12053); days %= 12053;
    jy += 4 * Math.floor(days / 1461); days %= 1461;
    if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
    return [jy, days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30), 1 + (days < 186 ? days % 31 : (days - 186) % 30)];
  }
  let tehranFmt = null;
  function tehranParts(ms) {
    try {
      tehranFmt = tehranFmt || new global.Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tehran', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
      const o = {}; tehranFmt.formatToParts(new Date(ms)).forEach(p => { o[p.type] = p.value; });
      return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute };
    } catch (e) { // no time-zone support: Iran has used a fixed UTC+03:30 since 2022
      const t = new Date(ms + 12600000);
      return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes() };
    }
  }
  const FTDate = {
    toJalali,
    format(ms) { // e.g. ۲۷ آذر ۱۴۰۵، ۰۳:۴۰
      const t = tehranParts(ms), j = toJalali(t.y, t.m, t.d);
      return `${fa(j[2])} ${FA_MONTHS[j[1] - 1]} ${fa(j[0])}، ${fa(String(t.h).padStart(2, '0'))}:${fa(String(t.mi).padStart(2, '0'))}`;
    }
  };
  global.FTDate = FTDate;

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
  const clock = s => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const human = s => `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}m`;
  const pct2 = p => (Math.floor(p * 100) / 100).toFixed(2); // round down: 100% never shows early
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
          el('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: () => fin(false) }),
          el('button', { class: 'btn ' + (danger ? 'danger-solid' : 'primary'), type: 'button', text: okLabel, onclick: () => fin(true) })));
      const close = openSheet(node, title);
      const prev = closeSheet; closeSheet = () => { prev(); fin(false); };
    });
  }

  // ---------- project form ----------
  function projectSheet(p) {
    const err = el('p', { class: 'form-error', role: 'alert', hidden: true });
    const name = el('input', { id: 'pf-name', maxlength: '80', autocomplete: 'off', dir: 'auto', placeholder: 'e.g. Write my thesis', required: true });
    const desc = el('textarea', { id: 'pf-desc', rows: '2', maxlength: '300', dir: 'auto', placeholder: 'What is this journey about?' });
    const hours = el('input', { id: 'pf-hours', inputmode: 'decimal', autocomplete: 'off', placeholder: '100' });
    if (p) { name.value = p.name; desc.value = p.description; hours.value = p.targetHours; }
    const form = el('form', { class: 'form', novalidate: true },
      el('h3', { text: p ? 'Edit journey' : 'New journey' }),
      el('label', { for: 'pf-name', text: 'Name' }), name,
      el('label', { for: 'pf-desc', text: 'Description (optional)' }), desc,
      el('label', { for: 'pf-hours', text: 'Goal in focus hours' }), hours, err,
      el('div', { class: 'row' },
        el('button', { class: 'btn ghost', type: 'button', text: 'Cancel', onclick: () => closeSheet && closeSheet() }),
        el('button', { class: 'btn primary', type: 'submit', text: p ? 'Save changes' : 'Create journey' })));
    form.addEventListener('submit', e => {
      e.preventDefault();
      try {
        const values = { name: name.value, description: desc.value, targetHours: normDigits(hours.value) };
        if (p) api.updateProject(p.id, values); else api.createProject(values);
        closeSheet();
        if (global.navigator.storage && global.navigator.storage.persist) global.navigator.storage.persist().catch(() => {});
      } catch (x) { err.textContent = x.message; err.hidden = false; }
    });
    openSheet(form, p ? 'Edit journey' : 'New journey');
  }

  // ---------- Dashboard ----------
  function renderDashboard() {
    let projects = [], selected = null;
    try { projects = api.getProjects(); selected = api.getSelectedProject(); $('d-alert').hidden = true; }
    catch (e) {
      $('d-alert-text').textContent = e.message; $('d-alert').hidden = false;
    }
    const total = projects.reduce((a, p) => a + p.totalFocusSeconds, 0);
    $('d-total').textContent = human(total);
    $('d-count').textContent = projects.length;
    $('d-sessions').textContent = projects.reduce((a, p) => a + p.sessions.length, 0);
    $('d-empty').hidden = projects.length > 0;
    $('d-list').replaceChildren(...projects.map(p => {
      const g = api.getProjectProgress(p.id), isSel = selected && selected.id === p.id;
      return el('article', { class: 'card' + (isSel ? ' selected' : '') + (g.isComplete ? ' done' : ''), 'data-id': p.id },
        el('header', {}, el('h3', { text: p.name, dir: 'auto' }), g.isComplete ? el('span', { class: 'badge', text: 'Summit reached' }) : null),
        p.description ? el('p', { class: 'desc', text: p.description, dir: 'auto' }) : null,
        el('div', { class: 'meter', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.floor(g.percent)), 'aria-label': 'Progress' },
          el('i', { style: `width:${g.percent}%` })),
        el('div', { class: 'meta' }, el('span', { text: `${human(g.completedSeconds)} of ${p.targetHours}h` }), el('b', { text: pct2(g.percent) + '%' })),
        el('div', { class: 'actions' },
          el('button', { class: 'btn primary grow', type: 'button', text: 'Start focus', onclick: () => { try { api.selectProject(p.id); go('journey'); } catch (e) { toast(e.message); } } }),
          el('button', { class: 'btn ghost', type: 'button', text: 'Details', onclick: () => detailsSheet(p.id) })));
    }));
  }
  // Deleting lives only inside a journey's details, and always asks first.
  function removeProject(p) {
    confirmDialog('Delete this journey?', `"${p.name}" and its ${p.sessions.length} saved session(s) will be removed for good. This cannot be undone. Tip: export a backup first.`, 'Delete journey', true)
      .then(ok => {
        if (!ok) { detailsSheet(p.id); return; }
        try { api.deleteProject(p.id); } catch (e) { toast(e.message); }
      });
  }
  function detailsSheet(id) {
    let p, g, hist;
    try { p = api.getProject(id); g = api.getProjectProgress(id); hist = api.getSessionHistory(id); } catch (e) { toast(e.message); return; }
    if (!p) return;
    const rows = hist.length
      ? hist.slice(0, 200).map(s => el('li', {}, el('span', { class: 'hd', dir: 'rtl', text: FTDate.format(s.endedAt) }), el('strong', { text: clock(s.durationSeconds) })))
      : [el('li', { class: 'none', text: 'Finished sessions will appear here.' })];
    openSheet(el('div', { class: 'form' },
      el('h3', { text: p.name, dir: 'auto' }),
      p.description ? el('p', { class: 'hint', text: p.description, dir: 'auto' }) : null,
      el('div', { class: 'j-row' }, el('b', { text: pct2(g.percent) + '%' }), el('span', { text: `${human(g.completedSeconds)} of ${p.targetHours}h  ·  ${p.sessions.length} session(s)` })),
      el('div', { class: 'meter' }, el('i', { style: `width:${g.percent}%` })),
      el('h4', { text: 'Session history · Tehran time' }),
      el('ul', { class: 'hist' }, ...rows),
      hist.length > 200 ? el('p', { class: 'hint', text: 'Showing the latest 200 sessions.' }) : null,
      el('div', { class: 'row' },
        el('button', { class: 'btn ghost', type: 'button', text: 'Edit journey', onclick: () => projectSheet(p) }),
        el('button', { class: 'btn primary', type: 'button', text: 'Close', onclick: () => closeSheet && closeSheet() })),
      el('div', { class: 'danger-zone' },
        el('p', { class: 'hint', text: 'Danger zone: deleting removes this journey and all of its sessions.' }),
        el('button', { class: 'btn ghost danger', type: 'button', text: 'Delete this journey…', onclick: () => removeProject(p) }))), 'Journey details');
  }

  // ---------- Backup ----------
  const rawData = () => global.localStorage.getItem(KEY);
  function backupText() {
    const raw = rawData(); if (raw === null) throw new Error('There is nothing to export yet.');
    let data; try { data = JSON.parse(raw); } catch (e) { return raw; }
    return JSON.stringify({ format: 'focus-traveller-backup', exportedAt: new Date().toISOString(), data }, null, 2);
  }
  async function exportFile() {
    try {
      const text = backupText(), name = `focus-traveller-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const file = new global.File([text], name, { type: 'application/json' });
      if (global.navigator.canShare && global.navigator.canShare({ files: [file] })) {
        try { await global.navigator.share({ files: [file], title: 'Focus Traveller backup' }); return; }
        catch (e) { if (e.name === 'AbortError') return; }
      }
      const url = global.URL.createObjectURL(new global.Blob([text], { type: 'application/json' }));
      const a = el('a', { href: url, download: name }); doc.body.append(a); a.click(); a.remove();
      global.setTimeout(() => global.URL.revokeObjectURL(url), 5000);
    } catch (e) { toast(e.message); }
  }
  async function copyBackup() {
    try {
      const text = backupText();
      if (global.navigator.clipboard && global.navigator.clipboard.writeText) await global.navigator.clipboard.writeText(text);
      else { const t = el('textarea', { readonly: true }); t.value = text; doc.body.append(t); t.select(); doc.execCommand('copy'); t.remove(); }
      toast('Backup copied. Paste it somewhere safe, such as Notes.');
    } catch (e) { toast(e.message); }
  }
  function validate(d) {
    const bad = m => { throw new Error('This is not a valid Focus Traveller backup (' + m + ').'); };
    if (!d || typeof d !== 'object' || !Array.isArray(d.projects)) bad('no projects list');
    if (!Number.isInteger(d.version) || d.version < 1) bad('unknown data version');
    d.projects.forEach(p => {
      if (!p || typeof p.id !== 'string' || typeof p.name !== 'string' || !(Number(p.targetHours) > 0) || !Array.isArray(p.sessions) || !Number.isFinite(p.totalFocusSeconds)) bad('a project is damaged');
    });
  }
  async function importText(text) {
    let parsed; try { parsed = JSON.parse(text); } catch (e) { throw new Error('That file could not be read as a backup.'); }
    const data = parsed && parsed.format === 'focus-traveller-backup' ? parsed.data : parsed;
    validate(data);
    const ok = await confirmDialog('Replace your data?', `This backup has ${data.projects.length} journey(s). It will replace everything in the app now. A safety copy of the current data is kept on this device.`, 'Replace', true);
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
    toast('Backup restored.'); if (closeSheet) closeSheet(); renderDashboard();
  }
  function backupSheet() {
    const file = el('input', { type: 'file', accept: 'application/json,.json', hidden: true });
    file.addEventListener('change', () => {
      const f = file.files && file.files[0]; if (!f) return;
      f.text().then(importText).catch(e => toast(e.message)).finally(() => { file.value = ''; });
    });
    const standalone = global.navigator.standalone || (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches);
    openSheet(el('div', { class: 'form' },
      el('h3', { text: 'Backup & info' }),
      el('p', { class: 'hint', text: 'Your journeys live only on this device. Export a backup now and then, especially before clearing Safari data.' }),
      el('div', { class: 'stack' },
        el('button', { class: 'btn primary', type: 'button', text: 'Export backup file', onclick: exportFile }),
        el('button', { class: 'btn ghost', type: 'button', text: 'Copy backup as text', onclick: copyBackup }),
        el('button', { class: 'btn ghost', type: 'button', text: 'Import from file…', onclick: () => file.click() }), file),
      el('p', { class: 'hint', text: standalone ? 'Running from the Home Screen. Safari and the Home Screen icon keep separate data, so use a backup to move between them.'
        : 'Install on iPhone: open this page in Safari, tap Share, then "Add to Home Screen". Safari and the Home Screen icon keep separate data, so pick one.' }),
      el('div', { class: 'row' }, el('button', { class: 'btn ghost', type: 'button', text: 'Close', onclick: () => closeSheet && closeSheet() }))), 'Backup and info');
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
    if (current === name) { if (name === 'dashboard') renderDashboard(); return; }
    if (current === 'journey') global.FTJourney.hide();
    if (current === 'focus') global.FTScene.leave();
    if (current === 'camp') global.FTCamp.hide();
    current = name;
    VIEWS.forEach(v => { $('view-' + v).hidden = v !== name; });
    doc.body.dataset.view = name;
    global.scrollTo(0, 0);
    if (name === 'dashboard') renderDashboard();
    else if (name === 'journey') { global.FTJourney.show(api.getSelectedProject(), { from: journeyFrom }); journeyFrom = null; }
    else if (name === 'focus') global.FTScene.enter();
    else if (name === 'camp') global.FTCamp.show(campInfo);
  }

  // ---------- wiring ----------
  function init() {
    $('d-new').addEventListener('click', () => projectSheet(null));
    $('d-empty-new').addEventListener('click', () => projectSheet(null));
    $('d-backup').addEventListener('click', backupSheet);
    $('d-raw').addEventListener('click', () => { const raw = rawData(); if (raw === null) return;
      const f = new global.File([raw], 'focus-traveller-raw-data.json', { type: 'application/json' });
      if (global.navigator.canShare && global.navigator.canShare({ files: [f] })) global.navigator.share({ files: [f] }).catch(() => {});
      else { const url = global.URL.createObjectURL(f); const a = el('a', { href: url, download: f.name }); doc.body.append(a); a.click(); a.remove(); } });

    global.FTJourney.onBack = () => go('dashboard');
    global.FTJourney.onGo = id => { try { api.startSession(id); go('focus'); } catch (e) { toast(e.message); } };
    global.FTScene.onLeave = () => redirect('dashboard');
    global.FTScene.onFinish = rec => {
      if (!rec || rec.durationSeconds < 1) { toast('That session was too short to save.'); return go('dashboard'); }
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
      global.navigator.serviceWorker.register('./sw.js').catch(() => {});
      global.navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (had && safe(() => api.getTimerState(), 'running') === 'idle' && current === 'dashboard') global.location.reload();
      });
    }
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(window);
