/* Welcome screen and guest mode. No authentication here: cloud.js owns it and announces changes with 'ft-auth'. */
(function (g) {
  'use strict';
  const doc = g.document, GUEST = 'ftGuest', box = doc.getElementById('ft-welcome');
  // The stored Supabase session counts even before the client has loaded, and offline: a signed-in person is never locked out.
  const signedIn = () => { try { return !!(g.FTCloud && g.FTCloud.email()) || Object.keys(g.localStorage).some(k => /^sb-.+-auth-token$/.test(k)); } catch (e) { return false; } };
  const guest = () => { try { return g.sessionStorage.getItem(GUEST) === '1'; } catch (e) { return box.dataset.guest === '1'; } };
  const setGuest = on => { box.dataset.guest = on ? '1' : ''; try { on ? g.sessionStorage.setItem(GUEST, '1') : g.sessionStorage.removeItem(GUEST); } catch (e) { /* optional */ } };
  let was = signedIn();
  function update() {
    const now = signedIn();
    if (now) setGuest(false);
    if (was && !now) { setGuest(false); g.location.hash = 'dashboard'; }   // signed out: back to the first screen
    was = now;
    box.hidden = now || guest();
    ['app', 'sheet-host'].forEach(id => { const e = doc.getElementById(id); if (e) e.inert = !box.hidden; });
  }
  const open = () => { if (g.FTCloud) g.FTCloud.open(); };

  // Returns true (and explains) when a guest tries something that saves data. Nothing is created, changed or removed.
  function need() {
    if (signedIn()) return false;
    let d = doc.getElementById('ft-need');
    if (!d) { d = doc.createElement('dialog'); d.id = 'ft-need'; doc.body.appendChild(d); }
    const fa = doc.documentElement.lang === 'fa', el = (tag, text, cls) => { const e = doc.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
    d.dir = fa ? 'rtl' : 'ltr';
    const yes = el('button', fa ? 'ورود یا ثبت‌نام با ایمیل' : 'Continue with Email', 'btn primary wide'), no = el('button', fa ? 'فعلاً نگاه می‌کنم' : 'Keep looking', 'btn ghost wide');
    yes.type = no.type = 'button';
    yes.onclick = () => { d.close(); open(); };
    no.onclick = () => d.close();
    d.replaceChildren(el('h2', fa ? 'برای شروع سفر، یک حساب بساز' : 'Create an account to start your journey'),
      el('p', fa ? 'ساختن سفر و ذخیره‌ی پیشرفت به حساب نیاز دارد. داده‌هایی که روی این دستگاه داری دست‌نخورده می‌مانند.' : 'Creating journeys and saving progress needs an account. Data already on this device stays untouched.'), yes, no);
    if (!d.open) d.showModal();
    return true;
  }
  g.FTGate = { need, signedIn };
  doc.getElementById('wl-email').addEventListener('click', open);
  doc.getElementById('wl-guest').addEventListener('click', () => { setGuest(true); update(); });
  g.addEventListener('ft-auth', update);
  doc.addEventListener('DOMContentLoaded', update);
  update();
})(window);
