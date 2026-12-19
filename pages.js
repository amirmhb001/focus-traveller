/* Focus Traveller - Settings page and Focus History page. Uses only the public API (window.FocusTraveller),
   FTSettings / FTI18n / FTDate and FTMusic. Reads sessions, never writes them.
   Public: window.FTPages.showSettings() / showHistory() / hide(), plus onBack / onBackup hooks. */
(function (global) {
  'use strict';
  const api = global.FocusTraveller, doc = global.document, I = global.FTI18n, t = I.t, D = global.FTDate, S = global.FTSettings;
  if (!api) return;
  const $ = id => doc.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const FTPages = { onBack: null, onBackup: null };
  let active = null, tab = 'days';
  const open = new Set(); // expanded days (by day number), kept while the app is open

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
  function icon(d, cls) {
    const s = doc.createElementNS(NS, 'svg'), p = doc.createElementNS(NS, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', cls);
    p.setAttribute('d', d); s.append(p); return s;
  }
  const CHEV = 'M6 9l6 6 6-6', ARROW = 'M9 5l7 7-7 7';

  // ================= Focus History =================
  // Built only from the sessions saved in the app. A session counts on the day it started (Tehran time, Jalali calendar);
  // weeks run Saturday to Friday.
  function collect() {
    const days = new Map(), weeks = new Map(), months = new Map();
    let count = 0;
    api.getProjects().forEach(p => (p.sessions || []).forEach(s => {
      const dur = Math.floor(Number(s.durationSeconds));
      if (!(dur > 0)) return;
      let st = Number(s.startedAt);
      if (!Number.isFinite(st)) st = Number(s.endedAt) - dur * 1000;
      if (!Number.isFinite(st)) return;
      const pt = D.parts(st); count++;
      let d = days.get(pt.dayNum); if (!d) { d = { dayNum: pt.dayNum, pt, total: 0, sessions: [] }; days.set(pt.dayNum, d); }
      d.total += dur; d.sessions.push({ id: s.id, name: p.name, start: st, dur });
      const ws = pt.dayNum - pt.wd; let w = weeks.get(ws); if (!w) { w = { start: ws, total: 0, n: 0 }; weeks.set(ws, w); }
      w.total += dur; w.n++;
      const mk = pt.jy * 12 + pt.jm - 1; let m = months.get(mk); if (!m) { m = { key: mk, jy: pt.jy, jm: pt.jm, total: 0, n: 0 }; months.set(mk, m); }
      m.total += dur; m.n++;
    }));
    const desc = (a, b) => b - a;
    const dl = Array.from(days.values()).sort((a, b) => desc(a.dayNum, b.dayNum));
    dl.forEach(d => d.sessions.sort((a, b) => b.start - a.start)); // inside a day too: newest session first
    const now = D.parts(Date.now());
    return {
      count, days: dl,
      weeks: Array.from(weeks.values()).sort((a, b) => desc(a.start, b.start)),
      months: Array.from(months.values()).sort((a, b) => desc(a.key, b.key)),
      today: now.dayNum, thisWeek: now.dayNum - now.wd, thisMonth: now.jy * 12 + now.jm - 1,
      todayTotal: days.has(now.dayNum) ? days.get(now.dayNum).total : 0,
      weekTotal: weeks.has(now.dayNum - now.wd) ? weeks.get(now.dayNum - now.wd).total : 0,
      monthTotal: months.has(now.jy * 12 + now.jm - 1) ? months.get(now.jy * 12 + now.jm - 1).total : 0
    };
  }
  function dayItem(d, data) {
    const isOpen = open.has(d.dayNum), id = 'day-' + d.dayNum;
    const tag = [D.weekday(d.pt.wd), d.dayNum === data.today ? t('h.todayTag') : null].filter(Boolean).join(' · ');
    const list = el('ul', { class: 'day-list', id, hidden: !isOpen },
      ...d.sessions.map(s => el('li', {},
        el('span', { class: 'tm', text: D.time(s.start) }),
        el('span', { class: 'pn', dir: 'auto', text: s.name }),
        el('span', { class: 'du', text: I.long(s.dur) }))));
    const head = el('button', { class: 'day-head', type: 'button', 'aria-expanded': String(isOpen), 'aria-controls': id },
      el('span', { class: 'l' },
        el('span', { class: 'd1' }, D.day(d.pt), el('small', { text: tag })),
        el('span', { class: 'd2' }, t('h.total') + ': ', el('b', { text: I.long(d.total) })),
        el('span', { class: 'd3', text: I.count(d.sessions.length) })),
      icon(CHEV, 'chev'));
    head.addEventListener('click', () => {
      const now = !open.has(d.dayNum);
      if (now) open.add(d.dayNum); else open.delete(d.dayNum);
      head.setAttribute('aria-expanded', String(now)); list.hidden = !now;
    });
    return el('article', { class: 'day' }, head, list);
  }
  function aggItem(title, tag, total, n) {
    return el('div', { class: 'agg' },
      el('span', { class: 'l' }, el('span', { class: 'd1' }, title, tag ? el('small', { text: ' · ' + tag }) : null), el('span', { class: 'd3', text: I.count(n) })),
      el('span', { class: 'tot', text: I.long(total) }));
  }
  function renderHistory() {
    const body = $('h-body'); if (!body) return;
    let data;
    try { data = collect(); } catch (e) { body.replaceChildren(el('p', { class: 'form-error', role: 'alert', text: I.err(e) })); return; }
    if (!data.count) { body.replaceChildren(el('div', { class: 'glass empty' }, el('p', { text: t('h.empty') }))); return; }
    const sum = el('div', { class: 'stats h-sum' },
      el('div', {}, el('b', { text: I.long(data.todayTotal) }), el('span', { text: t('h.today') })),
      el('div', {}, el('b', { text: I.long(data.weekTotal) }), el('span', { text: t('h.week') })),
      el('div', {}, el('b', { text: I.long(data.monthTotal) }), el('span', { text: t('h.month') })));
    const tabs = el('div', { class: 'seg', role: 'tablist', 'aria-label': t('h.tabs') },
      ...[['days', 'h.days'], ['weeks', 'h.weeks'], ['months', 'h.months']].map(x => el('button', {
        type: 'button', role: 'tab', 'aria-selected': String(tab === x[0]), text: t(x[1]),
        onclick: () => { tab = x[0]; renderHistory(); }
      })));
    let rows;
    if (tab === 'weeks') {
      rows = data.weeks.map(w => aggItem(t('h.range', { from: D.day(D.fromDayNum(w.start)), to: D.day(D.fromDayNum(w.start + 6)) }),
        w.start === data.thisWeek ? t('h.week') : '', w.total, w.n));
    } else if (tab === 'months') {
      rows = data.months.map(m => aggItem(D.month(m.jy, m.jm), m.key === data.thisMonth ? t('h.month') : '', m.total, m.n));
    } else rows = data.days.map(d => dayItem(d, data));
    body.replaceChildren(sum, tabs, ...rows, el('p', { class: 'h-note', text: t('h.note') }));
  }

  // ================= Settings =================
  function renderSettings(refocus) {
    const body = $('s-body'); if (!body) return;
    const M = global.FTMusic, lang = I.lang();
    // Language
    const seg = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': t('s.langAria') },
      ...[['fa', 'فارسی', 'rtl'], ['en', 'English', 'ltr']].map(x => el('button', {
        type: 'button', role: 'radio', 'aria-checked': String(lang === x[0]), lang: x[0], dir: x[2], text: x[1],
        onclick: () => { if (I.lang() !== x[0]) I.setLang(x[0]); }
      })));
    // Traveller: boy or girl, saved in focusTravellerSettings (key 'traveller'), shown in the Focus scene, Camp, Journey and Home
    const cur = S.get('traveller');
    const pick = el('div', { class: 'seg trav-seg', role: 'radiogroup', 'aria-label': t('s.travellerAria') },
      ...[['boy', 's.boy', 'avatar'], ['girl', 's.girl', 'girl-avatar']].map(x => el('button', {
        type: 'button', role: 'radio', 'aria-checked': String(cur === x[0]),
        onclick: () => { if (S.get('traveller') !== x[0]) S.set({ traveller: x[0] }); }
      }, el('img', { src: './assets/' + x[2] + '.webp', alt: '', width: 36, height: 34 }), el('span', { text: t(x[1]) }))));
    // Music: the switch only says "on" when there is a real file to play
    const avail = !!M && M.available(), on = avail && S.get('musicOn');
    const hint = !avail ? t('s.musicNone') : (M.uiState() === 'err' ? t('s.musicErr') : t('s.musicHint'));
    const sw = el('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-label': t('s.musicToggle'), disabled: !avail,
      onclick: () => S.set({ musicOn: !S.get('musicOn') }) });
    const musicRows = [el('div', { class: 's-item' }, el('div', { class: 'txt' }, el('span', { class: 't', text: t('s.musicToggle') }), el('span', { class: 'sub', text: hint })), sw)];
    const list = M ? M.tracks() : [];
    if (avail && list.length > 1) {
      const cur = M.current();
      const sel = el('select', { class: 's-select', 'aria-label': t('s.track'), onchange: e => S.set({ track: e.target.value }) },
        ...list.map(x => el('option', { value: x.id, selected: cur && cur.id === x.id, text: x.name[lang] || x.name.en || x.id })));
      musicRows.push(el('div', { class: 's-item stack-item' }, el('span', { class: 't', text: t('s.track') }), sel));
    }
    // System
    const backup = el('button', { class: 's-item s-btn', type: 'button', onclick: () => { if (FTPages.onBackup) FTPages.onBackup(); } },
      el('div', { class: 'txt' }, el('span', { class: 't', text: t('s.backup') }), el('span', { class: 'sub', text: t('s.backupSub') })),
      icon(ARROW, 's-chev'));
    body.replaceChildren(
      el('section', { class: 's-section' }, el('h3', { text: t('s.language') }), el('div', { class: 's-card' }, seg)),
      el('section', { class: 's-section' }, el('h3', { text: t('s.traveller') }), el('div', { class: 's-card' }, pick)),
      el('section', { class: 's-section' }, el('h3', { text: t('s.music') }), el('div', { class: 's-card' }, ...musicRows)),
      el('section', { class: 's-section' }, el('h3', { text: t('s.system') }), el('div', { class: 's-card' }, backup)));
    if (refocus) { const f = body.querySelector('[aria-checked="true"]'); if (f && f.focus) f.focus({ preventScroll: true }); }
  }

  // ================= wiring =================
  function init() {
    $('h-back').addEventListener('click', () => { if (FTPages.onBack) FTPages.onBack(); });
    $('s-back').addEventListener('click', () => { if (FTPages.onBack) FTPages.onBack(); });
    I.onChange(() => { if (active === 'settings') renderSettings(true); else if (active === 'history') renderHistory(); });
    api.subscribe(() => { if (active === 'history') renderHistory(); });
    if (global.FTMusic) global.FTMusic.subscribe(() => { if (active === 'settings') renderSettings(); });
    S.subscribe(patch => { if (active === 'settings' && patch && patch.lang === undefined) renderSettings(patch && patch.traveller !== undefined); });
    // Home avatar and the little traveller on the new-journey picture follow the choice
    const applyTraveller = () => {
      const g = S.get('traveller') === 'girl', a = $('home-avatar'), n = $('nj-trav');
      if (a) a.src = './assets/' + (g ? 'girl-avatar' : 'avatar') + '.webp';
      if (n) n.setAttribute('href', './assets/' + (g ? 'girl-idle' : 'idle') + '.webp');
    };
    // If the chosen traveller's picture cannot load, show the other one instead of a broken image.
    const ha = $('home-avatar');
    if (ha) ha.addEventListener('error', () => { const f = './assets/' + (S.get('traveller') === 'girl' ? 'avatar' : 'girl-avatar') + '.webp'; if (!ha.src.endsWith(f.slice(1))) ha.src = f; });
    applyTraveller(); S.subscribe(applyTraveller);
    if (global.FTArt) global.FTArt.onCharacterReady(() => { const n = $('nj-trav'); if (n) n.setAttribute('href', './assets/' + global.FTArt.poseName() + '.webp'); });
  }
  Object.assign(FTPages, {
    showHistory() { active = 'history'; renderHistory(); },
    showSettings() { active = 'settings'; renderSettings(); },
    hide() { active = null; },
    _collect: collect
  });
  global.FTPages = FTPages;
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(window);
