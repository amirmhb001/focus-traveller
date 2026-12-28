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
  // Built only from the sessions saved in the app. Each Tehran day gets the focus time that really belongs to it
  // (FTTime.days, shared with Reports), so a session over midnight is listed on both days but stays one session.
  // Weeks run Saturday to Friday.
  function collect() {
    const days = new Map(), weeks = new Map(), months = new Map();
    let count = 0;
    api.getProjects().forEach(p => (p.sessions || []).forEach(s => {
      const dur = Math.floor(Number(s.durationSeconds));
      if (!(dur > 0)) return;
      let st = Number(s.startedAt);
      if (!Number.isFinite(st)) st = Number(s.endedAt) - dur * 1000;
      if (!Number.isFinite(st)) return;
      count++;
      const split = global.FTTime.days(s), seenW = new Set(), seenM = new Set();
      Object.keys(split).forEach(key => {
        const dayNum = +key, part = split[key], pt = Object.assign(D.fromDayNum(dayNum), { dayNum, wd: ((dayNum + 5) % 7 + 7) % 7 });
        let d = days.get(dayNum); if (!d) { d = { dayNum, pt, total: 0, sessions: [] }; days.set(dayNum, d); }
        d.total += part; d.sessions.push({ id: s.id, name: p.name, pid: p.id, note: s.note || '', start: st, dur, part });
        const ws = dayNum - pt.wd; let w = weeks.get(ws); if (!w) { w = { start: ws, total: 0, n: 0 }; weeks.set(ws, w); }
        w.total += part; if (!seenW.has(ws)) { w.n++; seenW.add(ws); }
        const mk = pt.jy * 12 + pt.jm - 1; let m = months.get(mk); if (!m) { m = { key: mk, jy: pt.jy, jm: pt.jm, total: 0, n: 0 }; months.set(mk, m); }
        m.total += part; if (!seenM.has(mk)) { m.n++; seenM.add(mk); }
      });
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
  const L = (fa, en) => (I.lang() === 'fa' ? fa : en);
  let period = 'today';
  const num = v => +String(v).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776);
  function dayNumOf(y, m, d) {
    const base = S.get('calendar') === 'gregorian' ? Date.UTC(y, m - 1, d) : Date.UTC(y + 621, 2, 21) + ((m - 1) * 30.4 + d - 1) * 86400000;
    for (let n = Math.floor(base / 86400000) - 5, end = n + 11; n < end; n++) { const p = D.fromDayNum(n); if (p.jy === y && p.jm === m && p.jd === d) return n; }
    return null;
  }
  const date = p => I.n ? `${I.n(p.jy).replace(/[,٬]/g, '')}/${I.n(p.jm)}/${I.n(p.jd)}` : '';
  function dialog(children, okText, onOk, cls) {
    const err = el('p', { class: 'form-error', role: 'alert' });
    const dlg = el('dialog', { class: 'hx-dlg' + (cls ? ' ' + cls : ''), dir: I.dir() }, ...children, err, el('div', { class: 'hx-row hx-actions' },
      el('button', { type: 'button', text: t('common.cancel'), onclick: () => dlg.close() }),
      el('button', { type: 'button', class: 'ok', text: okText, onclick: () => {
        try { onOk(); dlg.close(); } catch (e) { err.textContent = L('تاریخ، ساعت یا مدت معتبر نیست.', 'Check the date, time and duration.'); }
      } })));
    dlg.addEventListener('close', () => dlg.remove()); doc.body.append(dlg); dlg.showModal();
  }
  function edit(s) {
    if (global.FTGate && global.FTGate.need()) return;
    const projects = api.getProjects();
    if (!projects.length) return dialog([el('p', { text: L('اول یک سفر بسازید.', 'Create a journey first.') })], 'OK', () => {});
    const st = s ? s.start : Date.now() - 3600000, p = D.parts(st);
    const sel = (from, to, v, label) => { const e = el('select', { 'aria-label': label }); for (let i = from; i <= to; i++) e.append(el('option', { value: i, text: label === 'month' ? D.monthName(i) : String(i), selected: i === v })); return e; };
    const y = sel(p.jy - 5, D.parts(Date.now()).jy, p.jy, 'year'), m = sel(1, 12, p.jm, 'month'), d = sel(1, 31, p.jd, 'day');
    const tm = el('input', { type: 'time', value: `${String(p.h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}` });
    const dur = s ? s.dur : 1500;
    const [h, mi, sec] = [Math.floor(dur / 3600), Math.floor(dur / 60) % 60, dur % 60].map(v => el('input', { type: 'number', min: 0, inputmode: 'numeric', value: v }));
    const proj = el('select', {}, ...projects.map(x => el('option', { value: x.id, text: x.name })));
    const note = el('textarea', { rows: 2 }); note.value = s ? s.note : '';
    const row = (label, ...c) => el('label', {}, label, el('span', { class: 'hx-row' }, ...c));
    // Manual entry has its own compact layout; the start time is not asked there.
    const pick = el('div', { class: 'hx-row hx-picks', hidden: true }, y, m, d);
    const dateText = el('span'), showDate = () => { dateText.textContent = ymd({ jy: +y.value, jm: +m.value, jd: +d.value }); };
    [y, m, d].forEach(e => e.addEventListener('change', showDate)); showDate();
    const field = (label, ...c) => el('div', { class: 'hx-field' }, el('span', { class: 'hx-label', text: label }), ...c);
    const boxes = () => [[h, L('ساعت', 'Hours')], [mi, L('دقیقه', 'Minutes')]].map(([e, name]) => {
      e.type = 'text'; e.value = fa(e.value); e.setAttribute('aria-label', name);
      return el('div', { class: 'hx-box' }, el('span', { text: name }), el('div', { class: 'hx-num' }, e)); });
    const picks = () => { pick.replaceChildren(...[[y, L('سال', 'Year')], [m, L('ماه', 'Month')], [d, L('روز', 'Day')]].map(([e, name]) => el('label', {}, el('span', { text: name }), e))); return pick; };
    const addLayout = () => { note.rows = 1; note.placeholder = L('توضیحات کوتاه…', 'Short note…');
      note.addEventListener('input', () => { note.style.height = 'auto'; note.style.height = Math.min(110, note.scrollHeight + 2) + 'px'; });
      return [el('div', { class: 'hx-head' }, el('h3', { text: L('افزودن دستی', 'Add Manual Entry') }),
          el('button', { type: 'button', class: 'hx-close', 'aria-label': t('common.cancel'), onclick: e => e.currentTarget.closest('dialog').close() }, ic('x'))),
        el('div', { class: 'hx-body' },
          field(L('تسک', 'Task'), el('div', { class: 'hx-wrap hx-task' }, proj, ic('down'))),
          field(L('تاریخ', 'Date'), el('button', { type: 'button', class: 'hx-date', onclick: () => { if (global.FTMotion) global.FTMotion.fold(pick); else pick.hidden = !pick.hidden; } }, dateText, ic('cal')), picks()),
          field(L('مدت', 'Duration'), el('div', { class: 'hx-boxes' }, ...boxes())),
          field(L('یادداشت (اختیاری)', 'Notes (optional)'), el('div', { class: 'hx-wrap hx-note' }, note)))]; };
    dialog(!s ? addLayout() : [s ? null : row(L('سفر', 'Journey'), proj), row(L('تاریخ (سال، ماه، روز)', 'Date (year, month, day)'), y, m, d), row(L('ساعت شروع', 'Start time'), tm),
      row(L('مدت: ساعت، دقیقه', 'Duration: h, m'), h, mi), row(L('یادداشت', 'Notes'), note)].filter(Boolean), L('ذخیره', 'Save'), () => {
      const n = dayNumOf(+y.value, +m.value, +d.value), v = [h, mi, sec].map(e => num(e.value || 0));
      // New record: end it around the current clock time, never before midnight of the chosen date.
      if (!s) { const c = D.parts(Date.now()), start = Math.max(0, c.h * 60 + c.mi - Math.ceil((v[0] * 3600 + v[1] * 60 + v[2]) / 60)); tm.value = `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`; }
      const [a, b] = tm.value.split(':').map(Number);
      if (n === null || !tm.value || v.some(x => !(x >= 0)) || v[1] > 59 || v[2] > 59) throw new Error('invalid');
      let at = n * 86400000 + (a * 60 + b) * 60000 - 12600000;
      const q = D.parts(at); at += ((n - q.dayNum) * 1440 + (a - q.h) * 60 + b - q.mi) * 60000; // old DST dates
      const same = s && q.dayNum === D.parts(s.start).dayNum && tm.value === `${String(p.h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}` && n === p.dayNum;
      api.saveSession(s ? s.pid : proj.value, s && s.id, { startedAt: same ? s.start : at, durationSeconds: v[0] * 3600 + v[1] * 60 + v[2], note: note.value });
    }, s ? '' : 'hx-manual');
  }
  const PATHS = { x: 'M6 6l12 12M18 6L6 18', folder: 'M3 6h6l2 3h10v10H3z', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', cal: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5h4', bars: 'M6 20v-7M12 20V4M18 20V9', pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5' };
  const ic = n => icon(PATHS[n], 'hx-ic');
  const fa = v => I.lang() === 'fa' ? String(v).replace(/\d/g, c => '۰۱۲۳۴۵۶۷۸۹'[c]) : String(v);
  
  const ymd = p => fa(`${p.jy}/${String(p.jm).padStart(2, '0')}/${String(p.jd).padStart(2, '0')}`);
  // Display only: hours and minutes. Stored values keep their seconds.
  function exact(v) {
    const parts = [[Math.floor(v / 3600), 'ساعت', 'h'], [Math.floor(v / 60) % 60, 'دقیقه', 'm']].filter(x => x[0]);
    if (!parts.length) parts.push([0, 'دقیقه', 'm']);
    return parts.map(x => fa(x[0]) + ' ' + L(x[1], x[2])).join(L(' و ', ' '));
  }
  let mode = 'day', sel = null; // chart view and the day it is looking at
  function chart(data, tasks, color) {
    if (sel === null) sel = data.today;
    const byDay = new Map(data.days.map(d => [d.dayNum, d]));
    const perTask = n => { const m = new Map(); ((byDay.get(n) || {}).sessions || []).forEach(s => m.set(s.pid, (m.get(s.pid) || 0) + s.part)); return tasks.filter(p => m.has(p.id)).map(p => ({ id: p.id, name: p.name, v: m.get(p.id) })); };
    const sameMonth = (x, y) => { const a = D.fromDayNum(x), b = D.fromDayNum(y); return a.jy === b.jy && a.jm === b.jm; };
    const monthDays = () => { let n = sel; while (sameMonth(n - 1, sel)) n--; const out = []; while (sameMonth(n, sel)) out.push(n++); return out; };
    const weekStart = sel - D.parts(sel * 86400000 + 43200000).wd;
    const span = mode === 'day' ? [sel] : mode === 'week' ? [0, 1, 2, 3, 4, 5, 6].map(i => weekStart + i) : monthDays();
    const step = k => { if (mode === 'month') { const m = monthDays(); sel = k < 0 ? m[0] - 1 : m[m.length - 1] + 1; } else sel += k * (mode === 'week' ? 7 : 1); renderHistory(); };
    const sp = D.fromDayNum(sel);
    const title = mode === 'month' ? D.month(sp.jy, sp.jm) : mode === 'week' ? ymd(D.fromDayNum(span[0])) + ' – ' + ymd(D.fromDayNum(span[6])) : ymd(sp);
    const names = () => perTask(sel);
    const lines = (list, bars) => { const max = Math.max(1, ...list.map(x => x.v)); return list.length ? list.map(x => el('div', { class: 'hx-line', dir: I.dir() },
      el('em', { style: 'background:' + color(x.id) }), el('bdi', { text: x.name }), el('b', { text: exact(x.v) }),
      // the dot above marks the task even when its bar is too short to see; the bar width stays exact
      bars ? el('span', {}, el('i', { style: `width:${x.v / max * 100}%;background:${color(x.id)}` })) : null)) : [el('p', { class: 'hx-empty', text: L('هنوز جلسه‌ای تمام نشده است.', 'No finished sessions yet.') })]; };
    const max = Math.max(1, ...span.map(n => (byDay.get(n) || {}).total || 0));
    const columns = () => el('div', { class: 'hx-cols ' + mode, dir: 'ltr' }, ...span.map(n => {
      const list = perTask(n), total = (byDay.get(n) || {}).total || 0, p = D.fromDayNum(n);
      return el('button', { type: 'button', 'aria-pressed': String(n === sel), 'aria-label': ymd(p) + ' ' + exact(total), onclick: () => { sel = n; renderHistory(); } },
        el('span', { class: 'stack' }, ...list.map(x => el('u', { style: `height:${x.v / max * 90}px;background:${color(x.id)}` }))),
        el('span', { class: 'marks' }, ...list.map(x => el('em', { style: 'background:' + color(x.id) }))),
        el('small', { text: mode === 'week' ? D.weekday((n - weekStart)).slice(0, I.lang() === 'fa' ? 1 : 2) : (p.jd === 1 || p.jd % 5 === 0 ? fa(p.jd) : '') }));
    }));
    const inSpan = new Set(span.flatMap(n => perTask(n).map(x => x.id)));
    const total = span.reduce((a, n) => a + ((byDay.get(n) || {}).total || 0), 0);
    return el('div', { class: 'hx-card hx-charts', dir: I.dir() },
      el('h3', {}, ic('bars'), L('نمای کلی', 'Overview')),
      el('div', { class: 'hx-mode' }, ...[['day', 'روزانه', 'Daily'], ['week', 'هفتگی', 'Weekly'], ['month', 'ماهانه', 'Monthly']].map(x => el('button', { type: 'button', 'aria-pressed': String(mode === x[0]), text: L(x[1], x[2]), onclick: () => { mode = x[0]; renderHistory(); } }))),
      el('div', { class: 'hx-nav', dir: 'ltr' }, el('button', { type: 'button', text: '‹', 'aria-label': L('قبلی', 'Previous'), onclick: () => step(-1) }), el('b', { dir: I.dir(), text: title }), el('button', { type: 'button', text: '›', 'aria-label': L('بعدی', 'Next'), onclick: () => step(1) })),
      el('p', { class: 'hx-sumline', text: L('مجموع: ', 'Total: ') + exact(total) }),
      ...(mode === 'day' ? lines(names(), true) : [columns(),
        el('ul', { class: 'hx-legend' }, ...tasks.filter(p => inSpan.has(p.id)).map(p => el('li', {}, el('em', { style: 'background:' + color(p.id) }), el('bdi', { text: p.name })))),
        el('div', { class: 'hx-detail', 'aria-live': 'polite' }, el('b', { text: ymd(sp) + ' · ' + exact((byDay.get(sel) || {}).total || 0) }), ...lines(names(), false))]));
  }
  // Saved sessions with edit / delete. Used by History and, per period, by Reports.
  function sessionRows(days, tasks, color, redraw, flat) {
    const row = (d, sub, mid, onEdit, onDel) => el('div', { class: 'hx-item' },
      el('i', { class: 'dot', style: 'background:' + color(sub[1]), title: (tasks.find(p => p.id === sub[1]) || {}).name }), ic('cal'),
      el('div', { class: 'when' }, el('b', { text: ymd(d.pt) }), el('small', { text: sub[0] })),
      el('div', { class: 'mid' }, ...mid),
      el('button', { type: 'button', 'aria-label': L('ویرایش', 'Edit'), onclick: onEdit }, ic('pen')),
      el('button', { type: 'button', class: 'del', 'aria-label': L('حذف', 'Delete'), onclick: onDel }, ic('trash')));
    const confirm = (text, list) => (global.FTGate && global.FTGate.need()) || dialog([el('p', { text })], L('حذف', 'Delete'), () => list.forEach(s => api.deleteSession(s.pid, s.id)));
    // A session over midnight shows this day's share; edit and delete still act on the whole (single) session.
    const one = (d, s) => {
      const split = s.part !== s.dur, later = D.parts(s.start).dayNum !== d.dayNum;
      return row(d, [(later ? L('ادامه از روز قبل', 'Continued from earlier') : D.time(s.start)) + (s.note ? ' · ' + s.note : ''), s.pid],
        [el('strong', { text: exact(s.part) }), split ? el('small', { text: L('از جلسه‌ی ', 'of ') + exact(s.dur) }) : null].filter(Boolean), () => edit(s),
        () => confirm(split ? L('این جلسه از نیمه‌شب گذشته است. کل جلسه از همه‌ی روزها حذف شود؟', 'This session crosses midnight. Delete the whole session from every day?') : L('این جلسه حذف شود؟', 'Delete this session?'), [s]));
    };
    // A day with several sessions is one summary row; the pencil opens its sessions.
    // Each date: a read-only summary with one arrow; its sessions (with edit / delete) open underneath.
    const rows = days.flatMap(d => {
      const isOpen = flat || open.has(d.dayNum);
      const head = el('button', { type: 'button', class: 'hx-item hx-day', 'aria-expanded': String(isOpen), onclick: () => { if (!open.delete(d.dayNum)) open.add(d.dayNum); redraw(); } },
        el('span', { class: 'when' }, el('b', { text: ymd(d.pt) }), el('small', { text: I.count(d.sessions.length) })),
        el('span', { class: 'mid' }, el('small', { text: L('مجموع تمرکز:', 'Total focus:') }), el('strong', { text: exact(d.total) })),
        icon(CHEV, 'hx-ic chev'));
      return (flat ? [] : [head]).concat(isOpen ? d.sessions.map(s => one(d, s)) : []);
    });
    return rows;
  }
  function renderHistory() {
    const body = $('h-body'); if (!body) return;
    let data;
    try { data = collect(); } catch (e) { body.replaceChildren(el('p', { class: 'form-error', role: 'alert', text: I.err(e) })); return; }
    const names = { today: L('امروز', 'Today'), week: L('هفتگی', 'Weekly'), month: L('ماهانه', 'Monthly'), all: L('همه', 'All') };
    const totals = { today: data.todayTotal, week: data.weekTotal, month: data.monthTotal, all: data.days.reduce((x, d) => x + d.total, 0) };
    const cal = $('h-all'); cal.setAttribute('aria-pressed', String(period === 'all')); cal.setAttribute('aria-label', L('همه سابقه', 'All history'));
    cal.replaceChildren(ic('cal')); cal.onclick = () => { period = period === 'all' ? 'week' : 'all'; renderHistory(); };
    const tabs = el('div', { class: 'hx-tabs', dir: I.dir() }, ...[['today', 'clock'], ['week', 'cal'], ['month', 'bars']].map(x => el('button', { type: 'button', 'aria-pressed': String(period === x[0]), onclick: () => { period = x[0]; renderHistory(); } },
      el('span', {}, ic(x[1]), names[x[0]]))));
    const days = data.days.filter(d => period === 'today' ? d.dayNum === data.today : period === 'week' ? d.dayNum - d.pt.wd === data.thisWeek : period === 'all' || d.pt.jy * 12 + d.pt.jm - 1 === data.thisMonth);
    const tasks = api.getProjects(), color = id => global.FTColors.of(tasks.find(p => p.id === id));
    const rows = sessionRows(days, tasks, color, renderHistory);
    const add = el('button', { type: 'button', class: 'hx-card hx-add', dir: I.dir(), onclick: () => edit(null) }, el('em', { text: '+', 'aria-hidden': 'true' }), L('افزودن دستی', 'Add manually'));
    const sum = el('div', { class: 'hx-card hx-sum' }, el('img', { src: './assets/hx-trophy-laurel.webp', alt: '' }),
      el('div', { dir: I.dir() }, el('span', { text: L('مجموع تمرکز شما:', 'Your total focus:') }), el('b', { text: exact(totals[period]) })));
    // Saved sessions keep their edit / delete list, below the overview; nothing is shown when there are none.
    const list = rows.length ? el('div', { class: 'hx-card hx-list', dir: I.dir() }, ...rows) : null;
    body.replaceChildren(...[tabs, sum, add, chart(data, tasks, color), list].filter(Boolean));
  }

  // ================= Settings =================
  let musicSig = '';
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
    const calSeg = el('div', { class: 'seg', role: 'radiogroup' }, ...[['jalali', lang === 'fa' ? 'شمسی' : 'Jalali'], ['gregorian', lang === 'fa' ? 'میلادی' : 'Gregorian']].map(x => el('button', { type: 'button', role: 'radio', 'aria-checked': String(S.get('calendar') === x[0]), text: x[1], onclick: () => { S.set({ calendar: x[0] }); renderSettings(); } })));
    // Account (cloud.js owns authentication; this is only its entry point)
    const C = global.FTCloud, fa = lang === 'fa', mail = C ? C.email() : '', signed = !!(global.FTGate && global.FTGate.signedIn());
    const row = (text, sub, fn, id) => el('button', { id, class: 's-item s-btn', type: 'button', onclick: fn }, el('div', { class: 'txt' }, el('span', { class: 't', text }), sub ? el('span', { class: 'sub', text: sub, dir: 'auto' }) : null), icon(ARROW, 's-chev'));
    const account = !C ? [] : signed
      ? [row((fa ? 'حساب و همگام‌سازی' : 'Account & sync') + (C.needsChoice() ? ' ⚠️' : ''), mail, () => C.open(), 's-account'), row(fa ? 'خروج از حساب' : 'Sign out', '', () => C.logout(), 's-logout')]
      : [row(fa ? 'ورود یا ثبت‌نام با ایمیل' : 'Continue with Email', fa ? 'حالت مهمان' : 'Guest mode', () => C.open(), 's-account')];
    const themeSeg = el('div', { class: 'seg', role: 'radiogroup' }, ...[['light', 'روشن', 'Light'], ['dark', 'تیره', 'Dark'], ['system', 'سیستم', 'System']].map(x => el('button', { type: 'button', role: 'radio', 'aria-checked': String(S.get('theme') === x[0]), text: fa ? x[1] : x[2], onclick: () => { S.set({ theme: x[0] }); renderSettings(); } })));
    body.replaceChildren(
      el('section', { class: 's-section' }, el('h3', { text: fa ? 'ظاهر برنامه' : 'Appearance' }), el('div', { class: 's-card' }, themeSeg)),
      el('section', { class: 's-section' }, el('h3', { text: fa ? 'حساب' : 'Account' }), el('div', { class: 's-card' }, ...account)),
      el('section', { class: 's-section' }, el('h3', { text: lang === 'fa' ? 'تقویم' : 'Calendar' }), el('div', { class: 's-card' }, calSeg)),
      el('section', { class: 's-section' }, el('h3', { text: t('s.language') }), el('div', { class: 's-card' }, seg)),
      el('section', { class: 's-section' }, el('h3', { text: t('s.traveller') }), el('div', { class: 's-card' }, pick)),
      el('section', { class: 's-section' }, el('h3', { text: t('s.music') }), el('div', { class: 's-card' }, ...musicRows)),
      el('section', { class: 's-section' }, el('h3', { text: t('s.system') }), el('div', { class: 's-card' }, backup)));
    if (refocus) { const f = body.querySelector('[aria-checked="true"]'); if (f && f.focus) f.focus({ preventScroll: true }); }
  }

  // ================= wiring =================
  function init() {
    global.addEventListener('ft-auth', () => { if (active === 'settings') renderSettings(); });
    $('h-back').addEventListener('click', () => { if (FTPages.onBack) FTPages.onBack(); });
    $('s-back').addEventListener('click', () => { if (FTPages.onBack) FTPages.onBack(); });
    I.onChange(() => { if (active === 'settings') renderSettings(true); else if (active === 'history') renderHistory(); });
    api.subscribe(() => { if (active === 'history') renderHistory(); });
    // Re-render only when something the screen shows has changed: a repaint between press and release swallows the tap.
    if (global.FTMusic) global.FTMusic.subscribe(() => { const M = global.FTMusic, sig = [M.available(), M.uiState() === 'err', (M.current() || {}).id, M.tracks().length].join(); if (sig !== musicSig) { const first = !musicSig; musicSig = sig; if (!first && active === 'settings') renderSettings(); } });
    S.subscribe(patch => { if (active === 'settings' && patch && patch.lang === undefined) renderSettings(patch && patch.traveller !== undefined); });
    // Home avatar and the little traveller on the new-journey picture follow the choice
    const applyTraveller = () => {
      const g = S.get('traveller') === 'girl', a = $('home-avatar'), n = $('nj-scene');
      if (a) a.src = './assets/' + (g ? 'girl-avatar' : 'home-boy') + '.webp';
      if (n) n.setAttribute('src', './assets/nj-scene-' + (g ? 'girl' : 'boy') + '.webp');
    };
    // If the chosen traveller's picture cannot load, show the other one instead of a broken image.
    const ha = $('home-avatar');
    if (ha) ha.addEventListener('error', () => { const f = './assets/' + (S.get('traveller') === 'girl' ? 'home-boy' : 'girl-avatar') + '.webp'; if (!ha.src.endsWith(f.slice(1))) ha.src = f; });
    applyTraveller(); S.subscribe(applyTraveller);
  }
  Object.assign(FTPages, {
    showHistory() { active = 'history'; mode = 'day'; sel = null; renderHistory(); },
    showSettings() { active = 'settings'; const M = global.FTMusic; if (M) musicSig = [M.available(), M.uiState() === 'err', (M.current() || {}).id, M.tracks().length].join(); renderSettings(); },
    hide() { active = null; },
    _collect: collect,
    addEntry: () => edit(),
    sessionList(from, to, redraw) {
      const days = collect().days.filter(d => d.dayNum >= from && d.dayNum < to), tasks = api.getProjects();
      return sessionRows(days, tasks, id => global.FTColors.of(tasks.find(p => p.id === id)), redraw, to - from === 1);
    }
  });
  global.FTPages = FTPages;
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(window);
