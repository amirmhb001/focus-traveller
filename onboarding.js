/* V40.2 first-run onboarding: welcome, notification permission, choose traveller. Music is left to music.js (one player, unlocked by the first tap). */
(function (g) {
  'use strict';
  const d = g.document, ls = g.localStorage, KEY = 'ftOnboarded';
  const supported = () => 'Notification' in g && 'serviceWorker' in g.navigator;
  const ios = /iP(hone|ad|od)/.test(g.navigator.userAgent);
  const fa = () => !g.FTSettings || g.FTSettings.get('lang') !== 'en';
  const T = (p, e) => (fa() ? p : e);
  const why = () => (ios ? T('در آیفون، برنامه را به صفحهٔ اصلی اضافه کنید و از همان‌جا باز کنید تا اعلان‌ها فعال شوند.', 'On iPhone, add the app to your Home Screen and open it from there to enable notifications.') : T('اعلان‌ها در این مرورگر در دسترس نیستند.', 'Notifications are not available in this browser.'));
  // Device-local state (a permission belongs to one device, so it is not synced).
  const NK = 'ftNotify';
  const state = () => { try { return JSON.parse(ls.getItem(NK)) || {}; } catch (e) { return {}; } };
  const save = o => { try { ls.setItem(NK, JSON.stringify(Object.assign(state(), o))); } catch (e) { /* optional */ } };
  const record = p => save({ permission: p, at: Date.now() });
  const send = body => g.navigator.serviceWorker.ready.then(r => r.showNotification('با تمرکز', { body, icon: './assets/icon-192.png', tag: 'ft-daily', lang: fa() ? 'fa' : 'en', dir: fa() ? 'rtl' : 'ltr' })).catch(() => {});
  // Daily reminder without a push server: it can only fire while the app is still running in the background.
  // `seen` = the app was on screen at or after reminder time today (no reminder needed). `sent` = today's reminder already went out.
  const HOUR = 19;
  function remind() {
    const now = new Date(), day = now.toDateString(), s = state();
    if (!supported() || g.Notification.permission !== 'granted' || !d.hidden || now.getHours() < HOUR || s.seen === day || s.sent === day) return;
    save({ sent: day });
    send(T('یک قدم کوچک امروز، تو را به هدفت نزدیک‌تر می‌کند.', 'One small step today brings you closer to your goal.'));
  }
  const seen = () => { const now = new Date(); if (now.getHours() >= HOUR) save({ seen: now.toDateString() }); };
  if (!d.hidden) seen();
  g.setInterval(remind, 60000);
  d.addEventListener('visibilitychange', seen);   // both directions: coming back, or leaving after reminder time
  // Asks only while the choice is still open, so a denial is never asked again.
  async function allow() {
    if (!supported()) return why();
    try {
      let p = g.Notification.permission;
      if (p === 'default') p = await g.Notification.requestPermission();
      record(p);
      if (p !== 'granted') return p === 'denied' ? T('اعلان‌ها مسدود شده‌اند. می‌توانید از تنظیمات دستگاه تغییرش دهید.', 'Notifications are blocked. You can change this in your device settings.') : T('اعلان‌ها فعال نشدند.', 'Notifications were not enabled.');
      g.navigator.serviceWorker.register('./sw.js').catch(() => {});
      record('granted');
      send(T('اعلان‌ها فعال شدند.', 'Notifications are on.'));
      return T('اعلان‌ها مجاز شدند.', 'Notifications are allowed.');
    } catch (e) { return T('فعال‌کردن اعلان‌ها ممکن نشد.', 'Notifications could not be enabled.'); }
  }
  // Settings row, so "Later" can be undone.
  let body = null;
  function row() {
    if (!body || !body.firstChild || body.querySelector('.ob-note')) return;
    const b = d.createElement('button'), fa = d.documentElement.lang === 'fa';
    b.type = 'button'; b.className = 'btn ghost wide ob-note';
    const on = supported() && g.Notification.permission === 'granted';
    b.textContent = on ? (fa ? 'اعلان‌ها مجاز هستند' : 'Notifications are allowed') : (fa ? 'فعال‌کردن اعلان‌ها' : 'Enable notifications');
    b.onclick = async () => { b.textContent = await allow(); };
    const n = d.createElement('p');
    n.className = 'ob-limit';
    n.textContent = fa ? 'یادآوری روزانه تضمینی نیست و فقط وقتی برنامه در پس‌زمینه باز مانده باشد ممکن است برسد.' : 'The daily reminder is not guaranteed. It can only arrive while the app is still open in the background.';
    body.append(b, n);
  }
  d.addEventListener('DOMContentLoaded', () => { body = d.getElementById('s-body'); if (body) { new g.MutationObserver(row).observe(body, { childList: true }); row(); } });

  try {
    if (ls.getItem(KEY) || ls.getItem('ftGuest') || ls.getItem('focusTravellerSettings') || Object.keys(ls).some(k => /^sb-.+-auth-token$|focus/i.test(k))) return;
  } catch (e) { /* storage blocked: show onboarding */ }

  const box = d.createElement('div');
  box.className = 'ob'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'با تمرکز');
  d.body.appendChild(box);
  // The first image loads with its screen; the next ones follow one at a time.
  const preload = names => names.reduce((p, n) => p.then(() => new Promise(done => {
    const i = new g.Image(); i.onload = i.onerror = done; i.src = './assets/' + n + '.webp';
  })), q('.ob-art').decode().catch(() => {}));
  const inert = on => ['app', 'sheet-host', 'ft-welcome'].forEach(id => { const e = d.getElementById(id); if (e) e.inert = on; });
  function show(n, art, head, html) {
    // V44.8: screen 3 uses no blurred copy. Persian: sharp mirrored copies of the artwork edges fill any leftover strip.
    const bg = n === 3 ? '' : `<img class="ob-bg" src="./assets/${art}.webp" alt="">`;
    const ext = n === 3 && fa() ? ['t', 'b', 'l', 'r'].map(side => `<img class="ob-ext ob-ext-${side}" src="./assets/${art}.webp" alt="">`).join('') : '';
    box.innerHTML = `${bg}<div class="ob-st ob-s${n}">${ext}<img class="ob-art" fetchpriority="high" src="./assets/${art}.webp" alt="">${html}</div><div class="ob-h ob-h${n}" dir="${fa() ? 'rtl' : 'ltr'}" lang="${fa() ? 'fa' : 'en'}">${head}</div><p class="ob-a" role="status" dir="auto"></p>`;
    box.scrollTop = 0; box.dir = 'ltr'; box.lang = fa() ? 'fa' : 'en'; inert(true);
    if (g.FTLoad) g.FTLoad.need('ob', [art]);
  }
  const q = s => box.querySelector(s);
  const hit = (id, text) => `<button type="button" id="${id}" dir="auto">${text}</button>`;
  const head = (title, ...p) => `<h1>${title}</h1>${p.map(x => `<p>${x}</p>`).join('')}`;
  // Fade out, short pause, fade in. The next screen is built only while the old one is invisible.
  let busy = false;
  const wait = ms => new Promise(r => g.setTimeout(r, ms));
  async function go(next) {
    if (busy) return;
    if (g.matchMedia('(prefers-reduced-motion: reduce)').matches) { next(); return; }
    busy = true; box.classList.add('ob-out');
    await wait(250);
    next();
    const img = q('.ob-art');
    await Promise.all([wait(60), Promise.race([img.decode().catch(() => {}), wait(1500)])]);
    void box.offsetWidth;
    box.classList.remove('ob-out');
    await wait(300);
    busy = false;
  }
  // Last step: fade the screen out, open Home behind the cover, then fade the cover away.
  async function enter() {
    const open = () => { g.location.hash = 'dashboard'; g.dispatchEvent(new g.Event('ft-auth')); };
    // The keyboard can leave the page behind scrolled (iOS): start Home at the top, again once the keyboard has closed.
    const top = () => g.scrollTo(0, 0);
    const close = () => { if (g.FTLoad) g.FTLoad.cancel('ob'); box.remove(); inert(false); g.dispatchEvent(new g.Event('ft-auth')); top(); g.setTimeout(top, 350); };
    if (d.activeElement) d.activeElement.blur();
    if (g.matchMedia('(prefers-reduced-motion: reduce)').matches) { open(); close(); return; }
    busy = true; box.classList.add('ob-out');
    await wait(250);
    open();
    await wait(60);
    box.classList.add('ob-gone');
    await wait(300);
    close();
  }
  // The Persian artwork already contains its text and button, so the HTML copies are for screen readers and taps only.
  function welcome() {
    const title = T('با قدم‌های کوچک، هر قله‌ای فتح می‌شود.', 'Every summit is conquered with one small step.');
    const sub = T('هر قدمی که امروز برمی‌داری، حتی یک قدم، تو را به رؤیاهایت نزدیک‌تر می‌کند.', 'Every step you take today, even one, brings you closer to your dreams.');
    show(1, fa() ? 'ob1-fa' : 'ob1', head(title, sub), hit('ob-start', T('شروع سفر', 'Start Journey')));
    q('#ob-start').onclick = () => go(notify);
  }
  function notify() {
    show(2, fa() ? 'ob2-fa' : 'ob2', head(T('یادت نره به مسیرت ادامه بدی!', 'Don’t forget to keep going!'), T('با روشن کردن اعلان‌ها، هر روز یه یادآوری<br>کوچیک می‌گیری تا از هدفت و قدم‌هایی<br>که برای رسیدن بهش برمی‌داری دور نشی.', 'Turn on notifications for a small daily reminder, so you stay close to your goal and the steps that take you there.')),
      hit('ob-allow', T('اجازه می‌دهم', 'Allow')) + hit('ob-later', T('بعداً', 'Later')));
    q('#ob-later').onclick = () => { save({ later: true }); go(choose); };
    q('#ob-allow').onclick = async () => {
      q('#ob-allow').disabled = q('#ob-later').disabled = true;
      const msg = await allow();
      q('.ob-a').textContent = msg;
      g.setTimeout(() => go(choose), supported() && g.Notification.permission === 'granted' ? 300 : 2800);
    };
  }
  function choose() {
    const card = (v, label) => `<button type="button" class="card" data-v="${v}" aria-pressed="false">${fa() ? '' : `<img src="./assets/ob-${v}.webp" alt="">`}<span dir="auto">${label}</span></button>`;
    const pen = '<svg class="ob-pen" viewBox="0 0 24 24" aria-hidden="true"><path fill="#1569b5" d="M3 17.3V21h3.700L17.8 9.900l-3.7-3.7zM20.7 7c.4-.4.4-1 0-1.400l-2.300-2.3c-.4-.4-1-.4-1.400 0l-1.8 1.800 3.700 3.7z"/></svg>';
    show(3, fa() ? 'ob3-fa' : 'ob3-tall', head(T('مسافر خودت را انتخاب کن', 'Choose Your Traveller'), T('هر زمان بخواهی می‌توانی تغییرش بدهی', 'You can change anytime')),
      card('boy', T('پسر', 'Boy')) + card('girl', T('دختر', 'Girl')) + `<label class="ob-l" for="ob-name" dir="auto">${T('برای مسافرت اسمی انتخاب کن', 'Choose a name for your traveller')}</label>` +
      `<input dir="${fa() ? 'rtl' : 'ltr'}" id="ob-name" maxlength="30" placeholder="${T('مسافر من', 'My Traveller')}" autocomplete="off">${pen}` + hit('ob-go', T('شروع سفر', 'Start Journey')));
    let pick = null;
    box.querySelectorAll('.card').forEach(c => { c.onclick = () => { pick = c.dataset.v; q('.ob-a').textContent = ''; box.querySelectorAll('.card').forEach(x => x.setAttribute('aria-pressed', String(x === c))); }; });
    q('#ob-go').onclick = () => {
      if (busy) return;
      const name = q('#ob-name').value.trim();
      if (!pick || !name) { q('.ob-a').textContent = pick ? T('برای همسفرت یک اسم بنویس.', 'Enter a name for your traveller.') : T('پسر یا دختر را انتخاب کن.', 'Choose Boy or Girl.'); return; }
      g.FTSettings.set({ traveller: pick, travellerName: name });
      // V44.3: the welcome screen (email, mobile or guest) comes next, so no guest mode is set here.
      try { ls.setItem(KEY, '1'); } catch (e) { /* optional */ }
      enter();
    };
  }
  welcome();
  preload(fa() ? ['ob2-fa', 'ob3-fa'] : ['ob2', 'ob3-tall', 'ob-boy', 'ob-girl']);
  d.addEventListener('DOMContentLoaded', () => { if (box.isConnected) inert(true); });
})(window);
