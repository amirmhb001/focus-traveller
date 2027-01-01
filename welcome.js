/* Welcome screen and guest mode. No authentication here: cloud.js owns it and announces changes with 'ft-auth'. */
(function (g) {
  'use strict';
  const doc = g.document, GUEST = 'ftGuest', box = doc.getElementById('ft-welcome');
  // The stored Supabase session counts even before the client has loaded, and offline: a signed-in person is never locked out.
  const signedIn = () => { try { return !!(g.FTCloud && g.FTCloud.email()) || Object.keys(g.localStorage).some(k => /^sb-.+-auth-token$/.test(k)); } catch (e) { return false; } };
  const guest = () => { try { return g.localStorage.getItem(GUEST) === '1'; } catch (e) { return box.dataset.guest === '1'; } };
  const setGuest = on => { box.dataset.guest = on ? '1' : ''; try { on ? g.localStorage.setItem(GUEST, '1') : g.localStorage.removeItem(GUEST); } catch (e) { /* optional */ } };
  let was = signedIn();
  function update() {
    const now = signedIn();
    if (now) setGuest(false);
    if (was && !now) { setGuest(false); g.location.hash = 'dashboard'; }   // signed out: back to the first screen
    was = now;
    box.hidden = now || guest();
    if (g.FTLoad) { if (box.hidden) g.FTLoad.cancel('welcome'); else g.FTLoad.need('welcome', ['welcome-bg', 'welcome-boy', 'welcome-girl']); }
    ['app', 'sheet-host'].forEach(id => { const e = doc.getElementById(id); if (e) e.inert = !box.hidden; });
  }
  const open = m => { if (g.FTCloud) g.FTCloud.open(m); };

  // Optional guest mode: confirm once, then nothing asks for an account again. Guest data stays in this browser only.
  function confirmGuest() {
    let d = doc.getElementById('ft-need');
    if (!d) { d = doc.createElement('dialog'); d.id = 'ft-need'; doc.body.appendChild(d); }
    const fa = doc.documentElement.lang === 'fa', el = (tag, text, cls) => { const e = doc.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
    d.dir = fa ? 'rtl' : 'ltr';
    const yes = el('button', fa ? 'ادامه به‌عنوان مهمان' : 'Continue as guest', 'btn primary wide'), no = el('button', fa ? 'ساخت حساب کاربری' : 'Create an account', 'btn ghost wide');
    yes.id = 'ft-guest-yes'; no.id = 'ft-guest-signup'; yes.type = no.type = 'button';
    yes.onclick = () => { d.close(); setGuest(true); if (g.location.hash !== '#dashboard') g.location.replace('#dashboard'); update(); g.scrollTo(0, 0); };   // a new guest always starts on Home
    no.onclick = () => { d.close(); open('signup'); };
    d.replaceChildren(el('h2', fa ? 'بدون ساخت حساب ادامه می‌دهید؟' : 'Continue without an account?'),
      el('p', fa ? 'می‌توانید بدون ساخت حساب از امکانات تمرکز استفاده کنید. فقط توجه داشته باشید که اطلاعات، سوابق جلسات و پیشرفت شما به حساب کاربری متصل نمی‌شود و ممکن است با پاک شدن اطلاعات مرورگر یا تغییر دستگاه از دست برود.'
        : 'You can use the focus features without creating an account. Your data, session history and progress will not be linked to an account, and may be lost if browser data is cleared or you change devices.'), yes, no);
    if (!d.open) d.showModal();
  }
  // Existing callers ask before saving data: guests and signed-in people both pass.
  function need() {
    if (signedIn() || guest()) return false;
    confirmGuest(); return true;
  }
  g.FTGate = { need, signedIn };
  doc.getElementById('wl-email').addEventListener('click', () => open());
  doc.getElementById('wl-phone').addEventListener('click', () => { if (g.FTCloud) g.FTCloud.openPhone(); });
  doc.getElementById('wl-guest').addEventListener('click', () => { if (guest()) update(); else confirmGuest(); });
  g.addEventListener('ft-auth', update);
  doc.addEventListener('DOMContentLoaded', update);
  update();
})(window);
