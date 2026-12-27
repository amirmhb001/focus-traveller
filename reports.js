/* Focus Traveller - Reports dashboard (v25.23). Separate from report.js (Camp summary). Read-only over app data. */
(function (global) {
  'use strict';
  const doc = global.document, $ = id => doc.getElementById(id), I = global.FTI18n, api = global.FocusTraveller, D = 864e5;
  const L = (fa, en) => (I.lang() === 'fa' ? fa : en), nf = n => Math.round(n).toLocaleString(I.lang() === 'fa' ? 'fa-IR' : 'en-US', { useGrouping: false });
  const esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
  const fmt = (o, l) => new Intl.DateTimeFormat(l || (I.lang() === 'fa' ? 'fa-IR-u-ca-persian' : 'en-US-u-ca-persian'), Object.assign({ timeZone: 'UTC' }, o));
  const T = global.FTTime, wall = T.wall; // shared day / Tehran-time rules (app.js)
  const pf = fmt({ year: 'numeric', month: 'numeric', day: 'numeric' }, 'en-US-u-ca-persian');
  const J = n => Object.fromEntries(pf.formatToParts(n * D).map(p => [p.type, parseInt(p.value)]));
  const monthStart = n => n - J(n).day + 1, nextMonth = s => monthStart(s + 32);
  const yearStart = n => { let s = monthStart(n); while (J(s).month > 1) s = monthStart(s - 1); return s; };
  let mode = 'day', off = 0, R = null, items = [];

  function load() {
    const seen = new Set(); items = [];
    api.getProjects().forEach(p => (p.sessions || []).forEach(s => {
      const v = T.spans(s);
      if (!v || seen.has(s.id)) return; seen.add(s.id);
      items.push({ id: s.id, pid: p.id, days: T.days(s), spans: v.spans, untimed: v.untimed });
    }));
  }
  // Whole days use the same per-day seconds as History; the hourly chart uses the recorded stretches.
  function clip(a, b, hourly) {
    const sec = {}, ids = new Set(); let total = 0;
    items.forEach(x => {
      let v = 0;
      if (!hourly) { for (const d in x.days) if (d * D >= a && d * D < b) v += x.days[d]; }
      else if (!x.untimed) x.spans.forEach(([p, q]) => { v += Math.max(0, Math.min(q, b) - Math.max(p, a)) / 1000; });
      if (v > 0) { sec[x.pid] = (sec[x.pid] || 0) + v; total += v; ids.add(x.id); }
    });
    return { sec, total, count: ids.size };
  }
  function period(k) {
    const T = Math.floor(wall(Date.now()) / D); let a, b;
    if (mode === 'day') { a = T - k; b = a + 1; }
    else if (mode === 'week') { a = T - (new Date(T * D).getUTCDay() + 1) % 7 - 7 * k; b = a + 7; }
    else if (mode === 'month') { a = monthStart(T); for (let i = 0; i < k; i++) a = monthStart(a - 1); b = nextMonth(a); }
    else { a = yearStart(T); for (let i = 0; i < k; i++) a = yearStart(a - 1); b = yearStart(a + 370); }
    return { a, b };
  }
  const span = (a, b) => clip(a * D, b * D);
  function build() {
    const { a, b } = period(off), prev = period(off + 1), day = n => fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(n * D), mName = n => fmt({ month: 'long' }).format(n * D);
    const col = [], add = (q, label, title) => col.push(Object.assign(q, { label, title }));
    const hh = h => (I.lang() === 'fa' ? h.toLocaleString('fa-IR', { minimumIntegerDigits: 2 }) + ':۰۰' : String(h).padStart(2, '0') + ':00');
    if (mode === 'day') for (let h = 0; h < 24; h++) add(clip(a * D + h * 36e5, a * D + (h + 1) * 36e5, true), h % 2 ? '' : nf(h), hh(h) + ' – ' + hh(h + 1));
    else if (mode === 'year') for (let s = a; s < b; s = nextMonth(s)) add(span(s, nextMonth(s)), mName(s).slice(0, 3), mName(s) + ' ' + nf(J(s).year));
    else for (let n = a; n < b; n++) { const i = n - a; add(span(n, n + 1), mode === 'week' ? (I.lang() === 'fa' ? 'شیدسچپج'[i] : ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'][i]) : !i || (i + 1) % 5 === 0 ? nf(i + 1) : '', day(n)); }
    const label = mode === 'day' ? day(a) : mode === 'week' ? fmt({ day: 'numeric', month: 'long' }).format(a * D) + ' – ' + fmt({ day: 'numeric', month: 'long' }).format((b - 1) * D) : mode === 'month' ? mName(a) + ' ' + nf(J(a).year) : nf(J(a).year);
    return Object.assign(span(a, b), { days: b - a, prev: span(prev.a, prev.b).total, col, label, untimed: mode === 'day' && items.some(x => x.untimed && x.days[a]) });
  }
  const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const CAL = svg('<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 15l2 2 4-4"/>'), TREND = svg('<path d="M3 17l6-6 4 3 8-8M15 6h6v6"/>');
  const FOLDER = svg('<path d="M3 6h6l2 2h10v11H3z"/>'), FLAG = svg('<path d="M6 21V4M6 5h12l-3 4 3 4H6"/>');
  const PLAY = svg('<path d="M9 6.5l9 5.5-9 5.5z" fill="currentColor"/>');
  const TARGET = svg('<g stroke="none"><circle cx="11" cy="13" r="10" fill="#b9573f"/><circle cx="11" cy="13" r="7.4" fill="#f6e8cc"/><circle cx="11" cy="13" r="4.8" fill="#c56b4e"/><circle cx="11" cy="13" r="2.2" fill="#f6e8cc"/></g><path d="M11 13l10-10M18 3v3h3" stroke="#4d5d6b" stroke-width="1.6"/>');
  function draw() {
    const view = $('view-reports'); if (view.hidden) return;
    load(); R = build(); view.dir = I.dir();
    const projects = api.getProjects(), color = p => global.FTColors.of(p), M = ['day', 'week', 'month', 'year'];
    const names = { day: L('روزانه', 'Daily'), week: L('هفتگی', 'Weekly'), month: L('ماهانه', 'Monthly'), year: L('سالانه', 'Yearly') };
    const now = { day: L('امروز', 'today'), week: L('این هفته', 'this week'), month: L('این ماه', 'this month'), year: L('امسال', 'this year') }[mode];
    const c = R.prev ? (R.total - R.prev) / R.prev * 100 : 0;
    const trend = !R.prev ? (R.total ? L('شروع مسیر', 'A new start') : L('بدون تغییر', 'No change')) : !Math.round(c) ? L('بدون تغییر', 'No change') : `<span class="${c > 0 ? 'up' : 'down'}">${c > 0 ? '↑' : '↓'} ${nf(Math.abs(c))}${I.lang() === 'fa' ? '٪' : '%'} ${c > 0 ? L('بیشتر', 'more') : L('کمتر', 'less')} ${L('از دورهٔ قبل', 'than before')}</span>`;
    const max = Math.max(...R.col.map(x => x.total)), step = [1200, 2400, 3600, 7200, 14400, 28800, 57600, 108000, 216000].find(s => s * 3 >= max) || Math.ceil(max / 3);
    const unit = t => (step < 3600 ? nf(t / 60) + 'm' : nf(t / 3600) + 'h'), pct = v => nf(v) + (I.lang() === 'fa' ? '٪' : '%');
    const line = (p, v, text) => `<div class="line"><b><bdi>${text}</bdi></b><div class="bar"><u style="width:${Math.min(100, v)}%;background:${color(p)}"></u></div><span>${pct(v)}</span></div>`;
    // One continuous row per period; only the plot scrolls sideways when the bars don't fit (reports.css sets the widths).
    const chart = () => {
      const column = (x, k) => `<div class="col" data-i="${k}" role="button" aria-label="${x.title}، ${I.human(x.total)}"><i style="height:${x.total / step / 3 * 100}%">${projects.map(p => x.sec[p.id] ? `<s style="flex:${x.sec[p.id]};background:${color(p)}"></s>` : '').join('')}</i><span>${x.label}</span></div>`;
      return `<div class="chart"><div class="ax">${[3, 2, 1, 0].map(i => `<span>${unit(i * step)}</span>`).join('')}</div><div class="scroll"><div class="bars m-${mode}">${R.col.map(column).join('')}</div></div></div>`;
    };
    $('rp-title').textContent = L('گزارش تمرکز', 'Focus report'); $('rp-sub').textContent = L('مسیر رشد شما در یک نگاه', 'Your growth at a glance');
    $('rp-back').setAttribute('aria-label', L('بازگشت', 'Back'));
    $('rp-tabs').innerHTML = M.map(m => `<button type="button" data-m="${m}" aria-selected="${m === mode}">${CAL}${names[m]}</button>`).join('');
    $('rp-range').textContent = R.label; $('rp-prev').textContent = I.dir() === 'rtl' ? '›' : '‹'; $('rp-next').textContent = I.dir() === 'rtl' ? '‹' : '›'; $('rp-next').disabled = !off; $('manual').textContent = '＋ ' + L('ثبت دستی', 'Add manually');
    const mine = projects.filter(p => R.sec[p.id]).sort((x, y) => R.sec[y.id] - R.sec[x.id]), goals = projects.filter(p => p.targetHours > 0);
    const key = mode + off, old = view.querySelector('.scroll'), x0 = old && old.dataset.key === key ? old.scrollLeft : 0;
    $('body-rp').innerHTML = `<section class="card total"><p>${L('کل زمان تمرکز ' + now, 'Focus time ' + now)}</p><b>${I.human(R.total)}</b><p>${trend}</p></section>
<div class="two"><section class="card"><i class="ico">${PLAY}</i><p>${L('تعداد جلسات', 'Sessions')}<b>${nf(R.count)}</b></p></section><section class="card"><i class="ico t">${TARGET}</i><p>${L('میانگین روزانه', 'Daily average')}<b>${I.human(R.total / R.days)}</b></p></section></div>
${!R.total ? `<section class="card"><p>${L('در این دوره تمرکزی ثبت نشده است.', 'No focus recorded in this period.')}</p></section>` : `<section class="card trend"><h2>${TREND}${L('روند تمرکز', 'Focus trend')}</h2>${chart()}${R.untimed ? `<small>${L('ساعت دقیق برخی جلسه‌های قدیمی ثبت نشده است.', 'Some older sessions have no exact hours.')}</small>` : ''}</section>
<section class="card proj"><h2>${FOLDER}${L('پروژه‌ها', 'Projects')}</h2>${mine.map(p => line(p, R.sec[p.id] / R.total * 100, esc(p.name))).join('')}</section>`}
${goals.length ? `<section class="card goals"><h2>${FLAG}${L('پیشرفت هدف‌ها', 'Goal progress')}</h2>${goals.map(p => line(p, p.totalFocusSeconds / p.targetHours / 36, esc(p.name) + ' · ' + L('هدف ', 'goal ') + nf(p.targetHours) + L(' ساعت', ' h'))).join('')}</section>` : ''}`;
    const { a, b } = period(off), rows = global.FTPages.sessionList(a, b, draw);
    if (rows.length) {
      $('body-rp').insertAdjacentHTML('beforeend', `<section class="card rp-list"><h2>${L('جلسه‌ها', 'Sessions')}</h2></section>`);
      $('body-rp').lastElementChild.append(...rows);
    }
    const sc = view.querySelector('.scroll'); if (sc) { sc.dataset.key = key; sc.scrollLeft = x0; }
  }
  function tip(e) {
    const view = $('view-reports'), old = view.querySelector('.tip'); if (old) old.remove();
    const bars = e.target.closest('.bars'); if (!bars) return;
    const dist = x => { const r = x.getBoundingClientRect(); return Math.abs(e.clientX - r.left - r.width / 2); };
    const col = e.target.closest('.col') || [...bars.children].sort((x, y) => dist(x) - dist(y))[0], x = R.col[+col.dataset.i], card = bars.closest('.card');
    card.insertAdjacentHTML('beforeend', `<div class="tip" role="status" dir="${I.dir()}"><b>${x.title}</b><span>${I.human(x.total)}</span><span>${I.count(x.count)}</span>${api.getProjects().filter(p => x.sec[p.id]).map(p => `<span class="pj"><em style="background:${global.FTColors.of(p)}"></em><bdi>${esc(p.name)}</bdi>: ${I.human(x.sec[p.id])}</span>`).join('')}</div>`);
    const t = card.querySelector('.tip'), C = card.getBoundingClientRect(), B = col.querySelector('i').getBoundingClientRect(), mid = B.left + B.width / 2 - C.left;
    const left = Math.max(6, Math.min(C.width - t.offsetWidth - 6, mid - t.offsetWidth / 2));
    t.style.left = left + 'px'; t.style.top = (B.top - C.top - t.offsetHeight - 8) + 'px'; t.style.setProperty('--ax', (mid - left - 5) + 'px');
  }
  $('view-reports').addEventListener('click', e => {
    const m = e.target.closest('[data-m]');
    if (m) { mode = m.dataset.m; off = 0; draw(); }
    else if (e.target.closest('#rp-prev')) { off++; draw(); }
    else if (e.target.closest('#rp-next')) { if (off) { off--; draw(); } }
    else if (e.target.closest('#manual')) global.FTPages.addEntry();
    else tip(e);
  });
  I.onChange(() => { $('h-reports').textContent = L('گزارش تمرکز', 'Focus report'); draw(); });
  $('h-reports').textContent = L('گزارش تمرکز', 'Focus report');
  // A tooltip would drift away from its bar while the plot scrolls, so close it.
  $('view-reports').addEventListener('scroll', () => { const t = $('view-reports').querySelector('.tip'); if (t) t.remove(); }, true);
  api.subscribe(draw);
  global.FTReports = { show() { mode = 'day'; off = 0; draw(); } };
})(window);
