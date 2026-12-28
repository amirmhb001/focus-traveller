/* Journeys tab: Areas (folders) and Journeys (the existing projects). Time always comes from project.totalFocusSeconds. */
(function (g) {
  'use strict';
  const d = g.document, api = g.FocusTraveller, KEY = 'focusTravellerAreas', $ = id => d.getElementById(id);
  const fa = () => g.FTI18n.lang() === 'fa', L = (a, b) => fa() ? a : b, num = n => g.FTI18n.n(Math.round(n * 10) / 10);
  const el = (tag, at, ...kids) => { const e = d.createElement(tag); for (const k in at) { if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), at[k]); else if (k === 'class') e.className = at[k]; else if (at[k] !== false) e.setAttribute(k, at[k]); } e.append(...kids.filter(x => x != null && x !== false)); return e; };
  let showArchived = false;
  // Folder names also live on each journey (p.area), so backup and cloud sync carry them. This list only keeps empty folders and open/closed state.
  const stored = () => { try { return JSON.parse(g.localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const store = v => { try { g.localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* view state only */ } };
  function areas() {
    const s = stored();
    api.getProjects().forEach(p => { if (p.area) s[p.area] = s[p.area] || {}; });
    Object.keys(s).forEach(n => { const m = members(n); if (m.length) s[n].archived = m.every(p => p.areaArchived); });
    return s;
  }
  const members = n => api.getProjects().filter(p => p.area === n);
  const setArea = (n, ch) => { const s = areas(); s[n] = Object.assign(s[n] || {}, ch); store(s); };
  const dropArea = n => { const s = areas(); delete s[n]; store(s); };

  function sheet(title, body) {
    const host = $('sheet-host'), close = () => { host.hidden = true; host.replaceChildren(); d.documentElement.classList.remove('sheet-open'); };
    const back = el('div', { class: 'sheet-back', onpointerdown: e => { if (e.target === back) close(); } },
      el('div', { class: 'sheet', role: 'dialog', 'aria-label': title }, el('div', { class: 'form' }, el('h3', {}, title), ...body(close),
        el('button', { class: 'btn ghost', type: 'button', onclick: close }, L('بستن', 'Close')))));
    host.replaceChildren(back); host.hidden = false; d.documentElement.classList.add('sheet-open');
  }
  const btn = (text, fn, cls) => el('button', { class: 'btn ' + (cls || 'ghost') + ' wide', type: 'button', onclick: fn }, text);
  const run = fn => { try { fn(); render(); } catch (e) { g.FTToast(g.FTI18n.err(e)); } };
  const confirmDel = (title, text, fn) => sheet(title, close => [el('p', {}, text), btn(L('حذف', 'Delete'), () => { close(); run(fn); }, 'danger-solid')]);

  function journeyForm(p) {
    if (g.FTGate && g.FTGate.need()) return;
    sheet(p ? L('ویرایش سفر', 'Edit journey') : L('سفر جدید', 'New journey'), close => {
      const name = el('input', { maxlength: 80, dir: 'auto', 'aria-label': 'name', placeholder: L('نام سفر', 'Journey name') });
      const hours = el('input', { inputmode: 'decimal', 'aria-label': 'hours', placeholder: L('هدف (ساعت)', 'Goal (hours)') });
      const area = el('select', { 'aria-label': 'area' }, el('option', { value: '' }, L('مستقل (بدون پوشه)', 'Independent (no area)')), ...Object.keys(areas()).filter(n => !areas()[n].archived).map(n => el('option', { value: n }, n)));
      const art = el('select', { 'aria-label': 'art' }, ...[['کوه بلند', 'High peak'], ['قله برفی', 'Snowy peak'], ['جنگل', 'Forest'], ['کلبه', 'Cabin'], ['دریاچه', 'Lake']].map((a, i) => el('option', { value: i }, L(...a))));
      const preview = el('img', { class: 'jn-pick', alt: '' }), pick = () => { preview.src = './assets/jn-' + art.value + '.webp'; };
      art.addEventListener('change', pick);
      if (p) { name.value = p.name; hours.value = p.targetHours; area.value = p.area || ''; art.value = p.art || 0; }
      pick();
      return [name, hours, area, art, preview, btn(L('ذخیره', 'Save'), () => {
        const h = hours.value.replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace('٫', '.');
        try {
          const v = { name: name.value, targetHours: h };
          const q = p ? api.updateProject(p.id, v) : api.createProject(v);
          if (p && p.area) setArea(p.area, {}); // keep the old folder even if it becomes empty
          api.setMeta(q.id, { area: area.value, art: Number(art.value), areaArchived: false });
          close(); render();
        } catch (e) { g.FTToast(g.FTI18n.err(e)); }
      }, 'primary')];
    });
  }
  function areaForm(old, joining) {
    sheet(old ? L('تغییر نام پوشه', 'Rename area') : L('پوشه جدید', 'New area'), close => {
      const name = el('input', { maxlength: 60, dir: 'auto', 'aria-label': 'area name', placeholder: L('نام پوشه', 'Area name') });
      name.value = old || '';
      return [name, btn(L('ذخیره', 'Save'), () => {
        const n = name.value.trim();
        if (!n || (n !== old && areas()[n])) return g.FTToast(L('یک نام تازه بنویسید.', 'Enter a new, unused name.'));
        close();
        run(() => { if (old) { const prev = areas()[old]; members(old).forEach(p => api.setMeta(p.id, { area: n })); dropArea(old); setArea(n, prev); } else { setArea(n, { open: true }); if (joining) move(joining, n); } });
      }, 'primary')];
    });
  }
  const archive = (p, on) => {
    const a = api.getActiveSession();
    if (on && a && a.projectId === p.id) throw new Error(L('اول جلسه فعال را تمام کنید.', 'Finish the active session first.'));
    api.setMeta(p.id, { archived: on });
  };
  const move = (p, n) => { if (p.area) setArea(p.area, {}); api.setMeta(p.id, { area: n, areaArchived: false }); };
  const moveMenu = p => sheet(L('انتقال به پوشه', 'Move to area'), close => [
    ...Object.keys(areas()).filter(n => !areas()[n].archived && n !== p.area).map(n => btn(n, () => { close(); run(() => move(p, n)); })),
    p.area && btn(L('مستقل (خارج از پوشه)', 'Make independent'), () => { close(); run(() => move(p, '')); }),
    btn(L('+ پوشه جدید', '+ New area'), () => areaForm('', p), 'primary')]);
  const addMenu = n => sheet(n, close => {
    const list = api.getProjects().filter(p => p.area !== n && !p.archived && !p.areaArchived);
    return list.length ? list.map(p => btn(p.name + (p.area ? ' — ' + p.area : ''), () => { close(); run(() => move(p, n)); })) : [el('p', {}, L('سفر دیگری برای افزودن نیست.', 'No other journeys to add.'))];
  });
  const journeyMenu = p => sheet(p.name, close => {
    const act = (text, fn, cls) => btn(text, () => { close(); run(fn); }, cls);
    const off = p.archived || p.areaArchived;
    return [!off && act(L('شروع تمرکز', 'Start focus'), () => { api.selectProject(p.id); g.FTStart(p.id); }, 'primary'),
      !off && act(L('نقشه سفر', 'Journey map'), () => { api.selectProject(p.id); g.location.hash = 'journey'; }),
      !off && btn(L('انتقال به پوشه', 'Move to area'), () => moveMenu(p)),
      btn(L('ویرایش، هدف، تصویر و پوشه', 'Edit goal, artwork and area'), () => journeyForm(p)),
      !p.areaArchived && act(p.archived ? L('بازیابی', 'Restore') : L('بایگانی', 'Archive'), () => archive(p, !p.archived)),
      btn(L('حذف', 'Delete'), () => confirmDel(p.name, L('سفر و همه جلسه‌های ثبت‌شده‌اش برای همیشه حذف می‌شود.', 'This journey and all its recorded sessions will be permanently deleted.'), () => api.deleteProject(p.id)), 'danger-solid')];
  });
  const areaMenu = n => sheet(n, close => {
    const off = areas()[n].archived;
    return [!off && btn(L('افزودن سفرهای موجود', 'Add existing journeys'), () => addMenu(n), 'primary'),
      btn(L('تغییر نام', 'Rename'), () => areaForm(n)),
      btn(off ? L('بازیابی', 'Restore') : L('بایگانی', 'Archive'), () => { close(); run(() => {
        const a = api.getActiveSession();
        if (!off && a && members(n).some(p => p.id === a.projectId)) throw new Error(L('اول جلسه فعال را تمام کنید.', 'Finish the active session first.'));
        members(n).forEach(p => api.setMeta(p.id, { areaArchived: !off })); setArea(n, { archived: !off }); }); }),
      btn(L('حذف پوشه', 'Delete area'), () => confirmDel(n, L('فقط پوشه حذف می‌شود. سفرها و زمان‌ها می‌مانند و مستقل می‌شوند.', 'Only the folder is deleted. Its journeys and time are kept and become independent.'), () => { members(n).forEach(p => api.setMeta(p.id, { area: '', areaArchived: false })); dropArea(n); }), 'danger-solid')];
  });

  const percent = (s, h) => h ? Math.min(100, s / (h * 36)) : 0;
  const pctText = (s, h) => g.FTI18n.n(Math.floor(percent(s, h) * 10) / 10) + L('٪', '%');
  const bar = v => el('span', { class: 'jn-bar' }, el('i', { style: 'width:' + v + '%' }));
  function row(p, solo) {
    const v = percent(p.totalFocusSeconds, p.targetHours), done = v >= 100;
    return el('button', { class: 'jn-row' + (solo ? ' solo' : ''), type: 'button', onclick: () => journeyMenu(p) },
      el('img', { src: './assets/jn-' + (p.art || 0) + '.webp', alt: '' }),
      el('span', { class: 'jn-info' }, el('b', { dir: 'auto' }, p.name),
        el('small', {}, L(num(p.targetHours) + ' ساعت هدف • ' + g.FTI18n.human(p.totalFocusSeconds), num(p.targetHours) + 'h goal • ' + g.FTI18n.human(p.totalFocusSeconds) + ' logged')),
        (done || solo) && el('em', {}, done ? L('✓ تکمیل شد', '✓ Completed') : L('★ سفر مستقل', '★ Independent')), bar(v)),
      el('span', { class: 'jn-pct' }, pctText(p.totalFocusSeconds, p.targetHours)));
  }
  function folder(n, meta, list) {
    const h = list.reduce((a, p) => a + p.targetHours, 0), s = list.reduce((a, p) => a + p.totalFocusSeconds, 0), open = meta.open !== false;
    return el('section', { class: 'jn-area' },
      el('div', { class: 'jn-head' },
        el('button', { class: 'jn-toggle', type: 'button', 'aria-expanded': String(open), onclick: () => { setArea(n, { open: !open }); render(); } },
          el('img', { src: './assets/jn-folder.png', alt: '' }),
          el('span', { class: 'jn-info' }, el('b', { dir: 'auto' }, n), el('small', {}, L(num(list.length) + ' سفر • ' + num(h) + ' ساعت', list.length + ' journeys • ' + num(h) + 'h total'))),
          el('span', { class: 'jn-sum' }, el('b', {}, pctText(s, h)), bar(percent(s, h)), el('small', {}, num(s / 3600) + ' / ' + num(h) + L(' ساعت', 'h'))),
          el('span', { class: 'jn-chev' }, open ? '⌃' : '⌄')),
        el('button', { class: 'jn-more', type: 'button', 'aria-label': L('گزینه‌های پوشه', 'Area options'), onclick: () => areaMenu(n) }, '⋮')),
      open && el('div', { class: 'jn-list' }, ...list.map(p => row(p))));
  }
  function render() {
    const box = $('jn-body'); if (!box || $('view-journeys').hidden) return;
    const all = api.getProjects(), s = areas(), off = p => !!(p.archived || p.areaArchived);
    const visible = all.filter(p => off(p) === showArchived);
    const nodes = Object.keys(s).filter(n => showArchived ? s[n].archived || visible.some(p => p.area === n) : !s[n].archived).map(n => folder(n, s[n], visible.filter(p => p.area === n)));
    nodes.push(...visible.filter(p => !p.area).map(p => row(p, true)));
    if (!nodes.length) nodes.push(el('p', { class: 'jn-empty' }, showArchived ? L('چیزی در بایگانی نیست.', 'Nothing archived.') : L('با دکمه + اولین سفر یا پوشه را بسازید.', 'Tap + to create your first journey or area.')));
    nodes.push(btn(showArchived ? L('بازگشت به سفرها', 'Back to journeys') : L('بایگانی', 'Archived'), () => { showArchived = !showArchived; render(); }));
    box.replaceChildren(...nodes);
    $('jn-title').textContent = L('سفرها', 'Journeys'); 
  }
  function init() {
    d.body.append($('home-nav'));
    $('home-nav').querySelector('[data-ft-nav="dashboard"]').addEventListener('click', () => { g.location.hash = 'dashboard'; });
    $('d-journeys-tab').addEventListener('click', () => { g.location.hash = 'journeys'; });
    $('jn-add').addEventListener('click', () => sheet(L('افزودن', 'Add'), () => [btn(L('سفر جدید', 'New journey'), () => journeyForm(), 'primary'), btn(L('پوشه جدید', 'New area'), () => areaForm())]));
    g.FTI18n.onChange(render); api.subscribe(render);
  }
  g.FTJourneys = { render, init };
})(window);
