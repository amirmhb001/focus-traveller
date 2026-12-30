/* Iranian mobile sign-in with Supabase Phone OTP. Supabase creates and checks every code; nothing is verified here.
   Disabled until FT_SUPABASE.phoneAuth === true (after an SMS provider is configured). Email sign-in is untouched. */
(function (g) {
  'use strict';
  const COOL = 'ftOtpUntil';
  const digits = c => { const n = c.charCodeAt(0); return String(n >= 0x6f0 ? n - 0x6f0 : n - 0x660); };
  const en = s => String(s || '').replace(/[۰-۹٠-٩]/g, digits);
  function normalize(input) {
    const m = /^(?:\+98|0098|98|0)?(9\d{9})$/.exec(en(input).replace(/[\s\-()\u200e\u200f]/g, ''));
    return m ? '+98' + m[1] : null;
  }
  const T = {
    phone: ['شماره موبایل', 'Mobile number'], send: ['ارسال کد تأیید', 'Send code'], code: ['کد تأیید', 'Verification code'],
    verify: ['تأیید و ورود', 'Verify and sign in'], again: ['ارسال دوباره', 'Resend code'], change: ['تغییر شماره', 'Change number'],
    wait: ['کمی صبر کنید…', 'Please wait…'], sent: ['اگر شماره درست باشد، کد پیامک می‌شود.', 'If the number is correct, a code is on its way.'],
    badphone: ['شماره موبایل معتبر ایرانی وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).', 'Enter a valid Iranian mobile number (e.g. 09123456789).'],
    badcode: ['کد نادرست یا منقضی است.', 'The code is wrong or has expired.'],
    rate: ['درخواست‌ها زیاد شده است. کمی بعد دوباره تلاش کنید.', 'Too many requests. Try again a little later.'],
    fail: ['انجام نشد. اتصال را بررسی و دوباره تلاش کنید.', 'That did not work. Check your connection and try again.'],
    off: ['ورود با پیامک هنوز فعال نشده است. فعلاً با ایمیل وارد شوید.', 'SMS sign-in is not available yet. Please use email for now.'],
    note: ['حساب موبایل از حساب ایمیل جداست.', 'A mobile account is separate from an email account.']
  };
  const t = k => T[k][g.FTI18n.lang() === 'fa' ? 0 : 1];
  let number = '', step = 'phone', msg = '', busy = false, tick = 0, typed = { phone: '', code: '' };

  const left = () => { try { return Math.max(0, Math.ceil((Number(g.localStorage.getItem(COOL)) - Date.now()) / 1000)) || 0; } catch (e) { return 0; } };
  const cool = () => { try { g.localStorage.setItem(COOL, String(Date.now() + 60000)); } catch (e) { /* server limits still apply */ } };
  const reason = e => (e.status === 429 || /rate_limit/.test(e.code || '') ? 'rate' : /otp_expired|invalid/.test((e.code || '') + (step === 'code' ? e.message : '')) && step === 'code' ? 'badcode' : /phone_provider_disabled|otp_disabled/.test(e.code || '') ? 'off' : 'fail');

  function render(box, client) {
    const enabled = !!(g.FT_SUPABASE || {}).phoneAuth && !!client, doc = box.ownerDocument;
    const el = (tag, props) => Object.assign(doc.createElement(tag), props);
    const redraw = () => { if (box.isConnected) render(box, client); };
    g.clearInterval(tick);
    const run = async fn => {
      if (busy) return;
      busy = true; msg = 'wait'; redraw();
      try { await fn(); } catch (e) { msg = reason(e); if (msg === 'rate') cool(); }
      busy = false; redraw(); if (!box.isConnected) { const live = doc.querySelector('#ft-cloud .ft-phone'); if (live) render(live, client); }
    };
    const send = () => {
      const n = step === 'phone' ? normalize(typed.phone) : number;
      if (!n) { msg = 'badphone'; return redraw(); }
      if (!enabled || left()) return;
      run(async () => {
        const r = await client.auth.signInWithOtp({ phone: n, options: { channel: 'sms', shouldCreateUser: true } });
        if (r.error) throw r.error;
        number = n; step = 'code'; typed.code = ''; msg = 'sent'; cool();
      });
    };
    const verify = () => {
      const token = en(typed.code).replace(/\s/g, '');
      if (!/^\d{6,8}$/.test(token)) { msg = 'badcode'; return redraw(); }
      run(async () => {
        const r = await client.auth.verifyOtp({ phone: number, token, type: 'sms' });
        if (r.error) throw r.error;
        if (!r.data || !r.data.session) throw new Error('No session');
        step = 'phone'; msg = ''; typed = { phone: '', code: '' };   // cloud.js takes over from onAuthStateChange
      });
    };
    const input = (key, props, submit) => {
      const i = el('input', Object.assign({ id: 'ft-' + key, value: typed[key], dir: 'ltr', inputMode: 'numeric', placeholder: t(key) }, props));
      i.setAttribute('aria-label', t(key));
      i.addEventListener('input', () => { typed[key] = i.value; });
      i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
      return i;
    };
    const button = (label, fn, cls, off) => { const b = el('button', { type: 'button', textContent: label, className: 'btn ' + cls, disabled: !!off || busy }); b.addEventListener('click', fn); return b; };
    box.textContent = '';
    if (step === 'phone') {
      box.append(input('phone', { type: 'tel', autocomplete: 'tel' }, send), button(t('send'), send, 'primary', !enabled || left()), el('p', { textContent: t(enabled ? 'note' : 'off') }));
    } else {
      const again = button('', send, 'ghost ft-link'), label = () => { const s = left(); again.textContent = t('again') + (s ? ` (${g.FTI18n.n(s)})` : ''); again.disabled = busy || !!s; };
      label(); tick = g.setInterval(label, 1000);
      box.append(el('p', { textContent: '\u2066' + number + '\u2069' }), input('code', { type: 'text', autocomplete: 'one-time-code', maxLength: 8 }, verify),
        button(t('verify'), verify, 'primary'), again, button(t('change'), () => { step = 'phone'; msg = ''; redraw(); }, 'ghost ft-link'));
    }
    const p = el('p', { className: 'msg' + (/bad|rate|fail|off/.test(msg) ? ' err' : ''), textContent: msg ? t(msg) : '' });
    p.setAttribute('role', 'status'); box.append(p);
  }
  // Adds the missing identity to the SIGNED-IN account (same user id, same data). Supabase makes the person prove
  // ownership first, and refuses an email or number that already belongs to another account. Nothing is ever merged.
  let pending = { uid: '', phone: '', note: '' };
  function renderLink(box, client, user) {
    if (pending.uid !== user.id) pending = { uid: user.id, phone: '', note: '' };
    const doc = box.ownerDocument, fa = g.FTI18n.lang() === 'fa', say = (a, b) => (fa ? a : b);
    const el = (tag, props) => Object.assign(doc.createElement(tag), props);
    const addPhone = !user.phone, field = el('input', { id: 'ft-link', dir: 'ltr' });
    field.placeholder = !addPhone ? say('ایمیل', 'Email') : pending.phone ? t('code') : t('phone');
    field.setAttribute('aria-label', field.placeholder);
    const b = el('button', { type: 'button', className: 'btn ghost', textContent: !addPhone ? say('افزودن ایمیل', 'Add email') : pending.phone ? say('تأیید شماره', 'Confirm number') : say('افزودن موبایل', 'Add mobile number') });
    const note = el('p', { className: 'msg', textContent: pending.note });
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        if (!addPhone) {
          const email = field.value.trim();
          if (!/^\S+@\S+\.\S+$/.test(email)) throw 0;
          const r = await client.auth.updateUser({ email }, { emailRedirectTo: g.FT_SUPABASE.redirectUrl }); if (r.error) throw r.error;
          pending.note = say('ایمیل خود را برای تأیید بررسی کنید.', 'Check your email to confirm.');
        } else if (!pending.phone) {
          const phone = normalize(field.value); if (!phone || left()) throw 0;
          const r = await client.auth.updateUser({ phone }); if (r.error) throw r.error;
          cool(); pending.phone = phone; pending.note = t('sent');
        } else {
          const r = await client.auth.verifyOtp({ phone: pending.phone, token: en(field.value).trim(), type: 'phone_change' }); if (r.error) throw r.error;
          pending.phone = ''; pending.note = say('شماره اضافه شد.', 'Number added.');
        }
      } catch (e) { pending.note = t('fail'); }
      b.disabled = false;
      if (box.isConnected) { box.textContent = ''; renderLink(box, client, user); }
    });
    box.append(field, b, note);
  }
  g.FTPhone = { normalize, render, renderLink };
})(typeof window !== 'undefined' ? window : globalThis);
