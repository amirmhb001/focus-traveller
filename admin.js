/* Owner's user directory. This page holds NO secrets and grants nothing: every read is a database function that
   checks private.admins on the server. User-supplied text is only ever inserted as text. */
(function () {
  'use strict';
  const cfg = window.FT_SUPABASE, app = document.getElementById('app');
  let lang = 'fa', state = 'loading', msg = '', stats = null, users = [], query = '', more = false, seq = 0;
  try { lang = JSON.parse(localStorage.getItem('focusTravellerSettings')).lang === 'en' ? 'en' : 'fa'; } catch (e) { /* default */ }
  const T = {
    title: ['مدیریت کاربران', 'User admin'], email: ['ایمیل', 'Email'], pass: ['رمز عبور', 'Password'], login: ['ورود', 'Log in'], logout: ['خروج', 'Log out'],
    loading: ['کمی صبر کنید…', 'Please wait…'], denied: ['این حساب دسترسی مدیر ندارد.', 'This account is not an administrator.'],
    setup: ['بخش مدیریت هنوز در پایگاه داده راه‌اندازی نشده است (ADMIN_SETUP.md).', 'The admin database setup has not been done yet (ADMIN_SETUP.md).'],
    fail: ['انجام نشد. دوباره تلاش کنید.', 'That did not work. Try again.'], badlogin: ['ایمیل یا رمز نادرست است.', 'Wrong email or password.'],
    total: ['کل کاربران', 'All users'], byemail: ['ثبت‌نام با ایمیل', 'Email sign-ups'], byphone: ['ثبت‌نام با موبایل', 'Phone sign-ups'],
    search: ['جستجوی ایمیل یا موبایل', 'Search email or mobile'], go: ['جستجو', 'Search'], none: ['کاربری پیدا نشد.', 'No users found.'], more: ['بیشتر', 'Load more'],
    phone: ['موبایل', 'Mobile'], method: ['روش ثبت‌نام', 'Method'], created: ['تاریخ ثبت‌نام', 'Registered'], last: ['آخرین ورود', 'Last sign-in'],
    status: ['وضعیت', 'Status'], id: ['شناسه', 'User ID'], name: ['نام', 'Name'],
    active: ['فعال', 'Active'], unverified: ['تأیید نشده', 'Unverified'], blocked: ['مسدود', 'Blocked']
  };
  const t = k => (T[k] ? T[k][lang === 'fa' ? 0 : 1] : k);
  const when = v => (v ? new Date(v).toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-GB') : '—');
  const num = v => Number(v).toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-GB');
  const client = window.supabase.createClient(cfg.url, cfg.publishableKey, { auth: { detectSessionInUrl: false, flowType: 'implicit' } });
  const el = (tag, text, props) => { const e = Object.assign(document.createElement(tag), props); if (text != null) e.textContent = text; return e; };
  const button = (label, fn) => el('button', label, { type: 'button', onclick: fn });
  const rpc = async (name, args) => { const r = await client.rpc(name, args); if (r.error) throw r.error; return r.data; };
  const clear = () => { stats = null; users = []; query = ''; more = false; };
  const problem = e => (e.code === 'PGRST202' ? 'setup' : e.code === '42501' ? 'denied' : 'fail');

  async function list(add) {
    const n = ++seq, rows = await rpc('admin_list_users', { search: query, page_size: 50, page_offset: add ? users.length : 0 });
    if (n !== seq) return;
    users = add ? users.concat(rows) : rows; more = rows.length === 50;
  }
  async function load() {
    state = 'loading'; msg = ''; render();
    try {
      const s = (await client.auth.getSession()).data.session;
      if (!s) { clear(); state = 'login'; }
      else if ((await rpc('am_i_admin')) !== true) { clear(); state = 'denied'; }
      else { stats = (await rpc('admin_user_stats'))[0]; await list(); state = 'ready'; }
    } catch (e) { clear(); state = problem(e); }
    render();
  }
  const logout = async () => { await client.auth.signOut({ scope: 'local' }); clear(); load(); };
  const act = async fn => { msg = ''; try { await fn(); } catch (e) { msg = problem(e); if (msg !== 'fail') { clear(); state = msg; } } render(); };

  function render() {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    const head = el('header');
    head.append(el('h1', t('title')), button(lang === 'fa' ? 'English' : 'فارسی', () => { lang = lang === 'fa' ? 'en' : 'fa'; render(); }));
    if (state !== 'login' && state !== 'loading') head.append(button(t('logout'), logout));
    app.replaceChildren(head);
    if (state === 'login') {
      const f = el('form'), email = el('input', null, { type: 'email', id: 'email', placeholder: t('email'), required: true, autocomplete: 'email', dir: 'ltr' });
      const pass = el('input', null, { type: 'password', id: 'pass', placeholder: t('pass'), required: true, autocomplete: 'current-password', dir: 'ltr' });
      f.append(email, pass, el('button', t('login')));
      f.onsubmit = async e => {
        e.preventDefault();
        const r = await client.auth.signInWithPassword({ email: email.value.trim(), password: pass.value });
        if (r.error) { msg = 'badlogin'; render(); } else load();
      };
      app.append(f);
    } else if (state !== 'ready') app.append(el('p', t(state), { className: 'card' }));
    else {
      const box = el('div', null, { className: 'stats' });
      [['total', stats.total], ['byemail', stats.email_users], ['byphone', stats.phone_users]].forEach(([k, v]) => {
        const c = el('div', t(k), { className: 'card' }); c.prepend(el('b', num(v))); box.append(c);
      });
      const f = el('form'), q = el('input', null, { type: 'search', id: 'q', value: query, placeholder: t('search'), dir: 'auto' });
      f.append(q, el('button', t('go')));
      f.onsubmit = e => { e.preventDefault(); query = q.value.trim(); act(() => list()); };
      app.append(box, f);
      users.forEach(u => {
        const d = el('details'), dl = el('dl'), ltr = v => (v ? '\u2066' + v + '\u2069' : '—'), phone = u.phone ? ltr('+' + u.phone) : '—';
        d.append(el('summary', u.email ? ltr(u.email) : phone));
        [['email', ltr(u.email)], ['phone', phone], ['method', t(u.method === 'phone' ? 'phone' : 'email')], ['created', when(u.created_at)],
          ['last', when(u.last_sign_in_at)], ['status', t(u.status)], ['name', u.display_name || '—'], ['id', ltr(u.user_id)]]
          .forEach(([k, v]) => dl.append(el('dt', t(k)), el('dd', v)));
        d.append(dl); app.append(d);
      });
      if (!users.length) app.append(el('p', t('none')));
      if (more) app.append(button(t('more'), () => act(() => list(true))));
    }
    if (msg) app.append(el('p', t(msg), { className: 'err' }));
  }
  client.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT' && state !== 'login') { clear(); state = 'login'; render(); } });
  load();
})();
