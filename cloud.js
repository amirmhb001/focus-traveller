/* Accounts + cloud sync. Local-first: the app only ever reads localStorage; this file reconciles it with Supabase. */
(function (g) {
  'use strict';
  const DKEY = 'focusTravellerData', SKEY = 'focusTravellerSettings', MKEY = 'focusTravellerSync', BKEY = 'focusTravellerBackup';
  const doc = g.document, ls = g.localStorage, cfg = g.FT_SUPABASE || {};
  const M = g.FTMerge, { EMPTY, same, stable } = M;

  // ---- local storage ----
  const json = (k, d) => { const raw = ls.getItem(k); return raw === null ? d : JSON.parse(raw); };   // damaged data throws: never overwrite it
  function apply(key, value) {
    if (same(json(key, null), value)) return;
    ls.setItem(key, JSON.stringify(value));
    g.dispatchEvent(key === SKEY ? new StorageEvent('storage', { key }) : new Event('storage'));
  }

  // Account switch and restore change three keys. The intent is written first, so a closed app finishes it on the next start
  // and data can never be left under the wrong account or baseline.
  function commit(data, settings, meta) {
    ls.setItem(MKEY, JSON.stringify({ userId: meta.userId, journal: { data, settings, meta } }));
    if (data) apply(DKEY, data);
    if (settings) apply(SKEY, settings);
    ls.setItem(MKEY, JSON.stringify(meta));
  }
  const recover = () => { const j = json(MKEY, {}).journal; if (j) commit(j.data, j.settings, j.meta); };

  // ---- recovery store (IndexedDB). Nothing here is ever deleted automatically; logout and account switching keep it. ----
  let dbp;
  const open = () => dbp || (dbp = new Promise((ok, no) => {
    const q = g.indexedDB.open('focusTravellerRecovery', 1);
    q.onupgradeneeded = () => { q.result.createObjectStore('backups'); q.result.createObjectStore('stash'); };
    q.onsuccess = () => ok(q.result); q.onerror = () => { dbp = null; no(q.error); };
  }));
  const idb = async (store, mode, fn) => {
    const d = await open();
    return new Promise((ok, no) => {
      const tx = d.transaction(store, mode), q = fn(tx.objectStore(store));
      tx.oncomplete = () => ok(q.result); tx.onerror = tx.onabort = () => no(tx.error || new Error('Backup failed'));
    });
  };
  const hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 + c) >>> 0; } return a.toString(36) + b.toString(36) + s.length; };
  // Resolves only after the copy is durably stored. Identical content is stored once.
  async function backup(owner, reason, data, settings, source) {
    if (!data && !settings) return;
    const key = hash(stable([owner, source, data, settings]));
    if (await idb('backups', 'readonly', o => o.get(key))) return;
    await idb('backups', 'readwrite', o => o.put({ at: new Date().toISOString(), owner, reason, source, data, settings }, key));
  }
  // Copies imported from V20.8.12 never recorded an owner, so none is assumed (V20.8.13 had guessed one).
  const ownerOf = x => (x.reason === 'v12' ? null : x.owner);
  const allBackups = async () => (await idb('backups', 'readonly', o => o.getAll())).sort((a, b) => b.at.localeCompare(a.at));
  async function importOld() {   // V20.8.12 kept up to three copies in localStorage: keep them too (the old key stays)
    for (const x of json('focusTravellerBackup', [])) {
      if (x.local) await backup(null, 'v12', x.local, null, 'device');
      if (x.cloud) await backup(null, 'v12', x.cloud, null, 'cloud');
    }
  }
  // ---- UI text ----
  const T = {
    title: ['حساب و همگام‌سازی', 'Account & sync'], email: ['ایمیل', 'Email'], pass: ['رمز عبور (حداقل ۸ نویسه)', 'Password (min. 8 characters)'],
    login: ['ورود', 'Log in'], signup: ['ساخت حساب', 'Create account'], forgot: ['فراموشی رمز', 'Reset password'], logout: ['خروج', 'Log out'],
    newpass: ['ذخیره‌ی رمز جدید', 'Save new password'], close: ['بستن', 'Close'], wait: ['کمی صبر کنید…', 'Please wait…'],
    check: ['ایمیل خود را برای تأیید بررسی کنید.', 'Check your email to confirm.'], sent: ['لینک بازیابی فرستاده شد.', 'Reset link sent.'],
    changed: ['رمز تغییر کرد.', 'Password changed.'], syncing: ['در حال همگام‌سازی…', 'Syncing…'], synced: ['همگام شد.', 'Synced.'],
    offline: ['آفلاین؛ تغییرات روی دستگاه می‌مانند.', 'Offline; changes stay on this device.'], fail: ['خطا: ', 'Error: '],
    nokey: ['کلید Supabase هنوز تنظیم نشده است.', 'The Supabase key is not set yet.'], fill: ['ایمیل و رمز را وارد کنید.', 'Enter email and password.'],
    conflicts: ['دو نسخه‌ی متفاوت پیدا شد. تا انتخاب نکنید چیزی بازنویسی نمی‌شود.', 'Two different versions found. Nothing is overwritten until you choose.'],
    unowned: ['داده‌های این دستگاه به هیچ حسابی وصل نیست.', 'The data on this device is not linked to any account.'],
    other: ['داده‌های این دستگاه متعلق به حساب دیگری است و با این حساب ادغام نمی‌شود.', 'The data on this device belongs to another account and will not be merged into this one.'],
    merge: ['وصل و ادغام با این حساب', 'Link and merge into this account'], separate: ['جدا نگه دار (در پشتیبان‌ها می‌ماند)', 'Keep separate (stays in backups)'],
    switch: ['کنار بگذار و داده‌های این حساب را باز کن', 'Set it aside and open this account’s data'],
    local: ['این دستگاه', 'This device'], remote: ['ابر', 'Cloud'], resolve: ['اعمال انتخاب‌ها', 'Apply my choices'], deleted: ['حذف‌شده', 'Deleted'],
    active: ['تایمر فعال', 'Active timer'], session: ['جلسه', 'Session'], backups: ['پشتیبان‌ها', 'Backups'], back: ['بازگشت', 'Back'],
    restore: ['بازیابی', 'Restore'], download: ['دانلود همه', 'Download all'],
    keep: ['پشتیبان‌ها خودکار پاک نمی‌شوند و فقط روی همین مرورگر هستند. بازیابی چیزی را از ابر حذف نمی‌کند.', 'Backups are never removed automatically and exist only in this browser. Restoring deletes nothing from the cloud.'],
    badlogin: ['ورود ناموفق. ایمیل، رمز و تأیید ایمیل را بررسی کنید.', 'Could not log in. Check email, password and email confirmation.'],
    badlink: ['لینک نامعتبر یا منقضی است. لینک تازه بخواهید.', 'This link is invalid or expired. Request a new one.'],
    enter: ['ورود یا ثبت‌نام با ایمیل', 'Continue with Email'],
    short: ['رمز باید حداقل ۸ نویسه باشد.', 'Password must be at least 8 characters.'],
    generic: ['انجام نشد. اتصال را بررسی و کمی بعد دوباره تلاش کنید.', 'That did not work. Check your connection and try again shortly.'],
    confirmed: ['ایمیل تأیید شد.', 'Email confirmed.'],
    mine: ['حساب شما', 'Your account'], nobody: ['به هیچ حسابی وصل نیست', 'Not linked to any account'], lastacc: ['آخرین حساب این دستگاه', 'Last account on this device'],
    hidden: ['پشتیبان‌های پنهان متعلق به حساب‌های دیگر:', 'Hidden backups belonging to other accounts:'],
    notyours: ['این پشتیبان اینجا بازیابی نمی‌شود. با حساب صاحب داده‌ها وارد شوید.', 'This backup cannot be restored here. Sign in with the account that owns the data.'],
    needconfirm: ['ابتدا تأیید کنید.', 'Confirm first.'],
    confirmadd: ['تأیید: افزودن به حساب', 'Confirm: add to account']
  };
  const t = k => T[k][g.FTI18n.lang() === 'fa' ? 0 : 1];

  // ---- sync ----
  let client = null, user = null, busy = false, again = false, timer = 0, ask = '', conflicts = [], recovering = false, status = ['', ''], view = 'main', saved = [], mode = 'login', prompted = false;
  let choices = {};   // answers belong to one signed-in account; replaced whenever it changes
  const say = (key, detail) => { status = [key, detail || '']; const m = doc.querySelector('#ft-cloud .msg'); if (m) { m.textContent = key ? t(key) + status[1] : ''; m.className = 'msg' + (key === 'fail' || key === 'conflicts' ? ' err' : ''); } };
  const unwrap = r => { if (r.error) throw r.error; return r.data; };
  const row = async (table, uid) => unwrap(await client.from(table).select('*').eq('user_id', uid).maybeSingle());
  const moved = uid => !user || user.id !== uid;

  // Compare-and-swap on updated_at: a write by another device in between makes this return false, and we merge again.
  async function push(table, col, value, old, uid) {
    if (moved(uid)) throw new Error('Account changed');
    const body = { [col]: value, updated_at: new Date().toISOString() };
    if (!old) {
      const r = await client.from(table).insert(Object.assign({ user_id: uid }, body));
      if (r.error && r.error.code === '23505') return false;
      unwrap(r); return true;
    }
    return unwrap(await client.from(table).update(body).eq('user_id', uid).eq('updated_at', old.updated_at).select('user_id')).length === 1;
  }

  // First contact between this device's data and an account. Only runs after an explicit button press.
  async function link(uid, choice) {
    const meta = json(MKEY, {}), data = json(DKEY, EMPTY), prefs = json(SKEY, {});
    if (meta.userId === uid) return;
    if (choice === 'merge') {
      if (meta.userId) return;   // another account's data is never merged
      await backup(uid, 'link', data, prefs, 'device');
      ls.setItem(MKEY, JSON.stringify({ userId: uid }));
      return;
    }
    // 'separate' / 'switch': set the current data aside under its owner and load what this account left here before.
    const owner = meta.userId || null;
    await idb('stash', 'readwrite', o => o.put({ data, settings: prefs, meta }, owner || 'none'));
    await backup(owner, 'switch', data, prefs, 'device');
    const mine = await idb('stash', 'readonly', o => o.get(uid));
    if (moved(uid) || !same(json(DKEY, EMPTY), data)) throw new Error('Data changed, try again');
    commit(mine ? mine.data : EMPTY, mine ? mine.settings : { lang: g.FTI18n.lang() }, mine ? mine.meta : { userId: uid, adopt: true });
  }

  async function syncOnce(choice) {
    const uid = user.id;
    recover();
    if (choice) await link(uid, choice);
    for (let i = 0; i < 4; i++) {
      const D = await row('user_data', uid), S = await row('user_settings', uid);
      if (moved(uid)) return;
      let meta = json(MKEY, {});
      const local = json(DKEY, EMPTY), prefs = json(SKEY, {});
      const hasLocal = local.projects.length > 0 || !!local.activeSession;
      if (meta.userId !== uid) {
        if (meta.userId || hasLocal) { ask = meta.userId ? 'other' : 'unowned'; say(''); render(); attention(); return; }
        meta = { userId: uid, adopt: true };
      }
      ask = '';
      const raw = D && D.data;
      if (raw && Object.keys(raw).length && (!Array.isArray(raw.projects) || raw.version > 1)) throw new Error('Unsupported cloud data; nothing was changed');
      const remote = raw && raw.projects ? raw : null, cloudPrefs = (S && S.settings) || null;
      // If our own earlier write reached the server but we never confirmed it, the true common ancestor is what we had then.
      const P = meta.pending || {};
      const base = !remote ? null : (P.data && same(remote, P.data) ? P.local : meta.data);   // a missing row is never read as "everything deleted"
      const baseSet = !cloudPrefs ? null : (P.settings && same(cloudPrefs, P.settings) ? P.prefs : meta.settings);
      const m = M.merge(base, local, remote || EMPTY, choices);
      const st = meta.adopt ? { data: Object.assign({}, prefs, cloudPrefs), conflicts: [] } : M.mergeSettings(baseSet, prefs, cloudPrefs || {}, choices);
      conflicts = m.conflicts.concat(st.conflicts);
      if (conflicts.length) {   // keep both versions, write NOTHING, ask
        await backup(uid, 'conflict', local, prefs, 'device');
        await backup(uid, 'conflict', remote, cloudPrefs, 'cloud');
        if (moved(uid)) return;
        say('conflicts'); render(); attention(); return;
      }
      const data = m.data, settings = st.data;
      // Recoverable copies first; if storing them fails we stop here.
      if (remote && M.lossy(remote, data)) await backup(uid, 'overwrite', remote, cloudPrefs, 'cloud');
      if (M.lossy(local, data) || !same(prefs, settings)) await backup(uid, 'overwrite', local, prefs, 'device');
      if (cloudPrefs && !same(cloudPrefs, settings)) await backup(uid, 'overwrite', null, cloudPrefs, 'cloud');
      ls.setItem(MKEY, JSON.stringify(Object.assign({}, meta, { pending: { data, settings, local, prefs } })));
      if ((!remote || !same(data, remote)) && !await push('user_data', 'data', data, D, uid)) continue;
      if (!same(settings, cloudPrefs) && !await push('user_settings', 'settings', settings, S, uid)) continue;
      if (moved(uid)) return;
      // The user changed something while we were writing: leave it untouched and merge again from the pending snapshot.
      if (!same(json(DKEY, EMPTY), local) || !same(json(SKEY, {}), prefs)) continue;
      apply(DKEY, data); apply(SKEY, settings);
      ls.setItem(MKEY, JSON.stringify({ userId: uid, data, settings }));
      say('synced'); render(); return;
    }
    throw new Error('Data keeps changing; will retry');
  }
  const show = () => { view = 'main'; render(); if (!dlg.open) dlg.showModal(); };
  // A choice only the person can make is brought to them once, but never over a focus session.
  const attention = () => { if (!prompted && !/^#(focus|breathe)$/.test(g.location.hash)) { prompted = true; show(); } };
  // Best effort: an empty profile row for this user. Harmless if the V35 SQL has not been run.
  const ensureProfile = () => { if (user) client.from('profiles').upsert({ id: user.id }, { onConflict: 'id', ignoreDuplicates: true }).then(() => {}, () => {}); };
  const announce = () => g.dispatchEvent(new Event('ft-auth'));
  async function sync(choice) {
    if (!client || !user || recovering || g.location.hash === '#breathe') return;
    if (!g.navigator.onLine) return say('offline');
    if (busy) { again = true; return; }
    busy = true; say('syncing');
    try {
      const run = () => syncOnce(typeof choice === 'string' ? choice : '');
      await (g.navigator.locks ? g.navigator.locks.request('ft-sync', run) : run());   // one tab at a time
    } catch (e) { say('fail', e.message); soonLater(); }
    busy = false;
    if (again) { again = false; soon(); }
  }
  const soon = () => { g.clearTimeout(timer); timer = g.setTimeout(sync, 800); };
  const soonLater = () => { g.clearTimeout(timer); timer = g.setTimeout(sync, 15000); };

  // Restore never deletes: the current state is backed up, and the next sync joins (and asks about differences).
  // A backup of another account is refused. An unlinked one joins an account only after an explicit confirmation.
  async function restore(x, confirmed) {
    const run = async () => {
      recover();
      const live = json(MKEY, {}).userId || null, me = user ? user.id : null, own = ownerOf(x);
      if (me && live && me !== live) throw new Error(t('notyours'));
      const target = live || (own && own === me ? me : null);
      if (own !== null && own !== target) throw new Error(t('notyours'));
      if (own === null && target && !confirmed) throw new Error(t('needconfirm'));
      await backup(live, 'restore', json(DKEY, EMPTY), json(SKEY, {}), 'device');
      if ((user ? user.id : null) !== me || (json(MKEY, {}).userId || null) !== live) throw new Error(t('notyours'));
      commit(x.data, x.settings, target ? { userId: target } : {});
    };
    return g.navigator.locks ? g.navigator.locks.request('ft-sync', run) : run();
  }

  // ---- panel ----
  let dlg;
  // Phone-only users have no email; Supabase stores their number without the plus sign.
  const label = u => (u ? u.email || (u.phone ? '\u2066+' + u.phone + '\u2069' : '') : '');
  const el = (tag, text, cls) => { const e = doc.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const button = (label, fn, cls) => { const b = el('button', label, 'btn ' + (cls || 'ghost')); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const num = v => g.FTI18n.n(v);
  const when = ms => new Date(ms).toLocaleString(g.FTI18n.lang() === 'fa' ? 'fa-IR' : 'en-GB');
  // Text only (textContent): project names are user input.
  function describe(v) {
    if (v === undefined || v === null) return t('deleted');
    if (typeof v !== 'object') return String(v);
    if (v.sessions) return `${v.name} · ${num(v.targetHours)}h · ${num(v.sessions.length)} ${t('session')} · ${num(Math.round(v.totalFocusSeconds / 60))} min`;
    if (v.status) return `${t('active')}: ${v.status} · ${when(v.startedAt)} · ${num(Math.floor(v.accumulatedSeconds / 60))} min`;
    return `${when(v.startedAt)} · ${num(Math.round(v.durationSeconds / 60))} min${v.note ? ' · ' + v.note : ''}`;
  }
  function conflictList() {
    const box = el('div');
    conflicts.forEach(c => {
      const set = el('fieldset');
      set.appendChild(el('legend', c.kind === 'active' ? t('active') : [c.name, c.field, c.kind === 'session' ? t('session') : ''].filter(Boolean).join(' · ')));
      ['local', 'remote'].forEach(side => {
        const label = el('label'), r = el('input'); r.type = 'radio'; r.name = c.id; r.checked = choices[c.id] === side;
        r.addEventListener('change', () => { choices[c.id] = side; });
        label.append(r, el('span', t(side) + ': ' + describe(c[side]))); set.appendChild(label);
      });
      box.appendChild(set);
    });
    box.appendChild(button(t('resolve'), () => { if (conflicts.every(c => choices[c.id])) sync(); }, 'primary'));
    return box;
  }
  function backupList() {
    const box = el('div'); box.appendChild(el('p', t('keep')));
    if (hidden) box.appendChild(el('p', `${t('hidden')} ${num(hidden)}`));
    saved.forEach(x => {
      const d = el('details');
      d.appendChild(el('summary', `${when(x.at)} · ${t(x.source === 'cloud' ? 'remote' : 'local')} · ${x.reason} · ${ownerLabel(ownerOf(x))}`));
      ((x.data && x.data.projects) || []).forEach(p => d.appendChild(el('p', describe(p))));
      if (x.data && x.data.activeSession) d.appendChild(el('p', describe(x.data.activeSession)));
      if (x.settings) d.appendChild(el('p', Object.entries(x.settings).map(e => e.join('=')).join(', ')));
      let confirmed = false;
      const b = button(t('restore'), async () => {
        const into = json(MKEY, {}).userId || null;
        if (ownerOf(x) === null && into && !confirmed) { confirmed = true; b.textContent = `${t('confirmadd')} ${user ? label(user) : into.slice(0, 8)}`; return; }
        try { await restore(x, confirmed); view = 'main'; render(); soon(); } catch (e) { say('fail', e.message); }
      });
      d.appendChild(b);
      box.appendChild(d);
    });
    box.appendChild(button(t('download'), () => {
      const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(saved, null, 2)], { type: 'application/json' })); a.download = 'focus-traveller-backups.json'; a.click();
    }));
    return box;
  }
  let hidden = 0;
  const viewer = () => (user && user.id) || json(MKEY, {}).userId || null;
  async function showBackups() {
    try {
      const who = viewer(), all = await allBackups();
      if (who !== viewer()) return;   // the account changed while loading
      saved = all.filter(x => ownerOf(x) === null || ownerOf(x) === who); hidden = all.length - saved.length;
      view = 'backups'; render();
    } catch (e) { say('fail', e.message); }
  }
  const ownerLabel = own => (own === null ? t('nobody') : user && own === user.id ? `${t('mine')}: ${label(user)}` : `${t('lastacc')}: ${own.slice(0, 8)}`);
  function render() {
    if (!dlg) return;
    // Keep what the person is typing when a background sync repaints the panel.
    const typed = [...dlg.querySelectorAll('input[id]')].map(i => [i.id, i.value]);
    dlg.textContent = ''; dlg.dir = g.FTI18n.lang() === 'fa' ? 'rtl' : 'ltr';
    const add = (...n) => dlg.append(...n), B = (k, cls) => button(t(k), () => act(k), cls);
    const field = (id, type, ph, auto) => { const i = el('input'); Object.assign(i, { id, type, placeholder: ph, autocomplete: auto }); i.setAttribute('aria-label', ph); return i; };
    add(el('h2', view === 'phone' && !user ? (g.FTI18n.lang() === 'fa' ? 'ورود با شماره موبایل' : 'Continue with Mobile Number') : t(user || recovering || view === 'backups' ? 'title' : 'enter')));
    if (view === 'backups') add(backupList(), button(t('back'), () => { view = 'main'; render(); }));
    else if (view === 'phone' && !user && !recovering) {
      const box = el('div', null, 'ft-phone'); add(box); g.FTPhone.render(box, client);
      add(button(t('back'), () => { view = 'main'; render(); }));
    } else {
      if (!client) add(el('p', t('nokey')));
      else if (recovering) add(field('ft-pass', 'password', t('pass'), 'new-password'), B('newpass', 'primary'));
      else if (user) {
        add(el('p', label(user)));
        if (ask) add(el('p', t(ask)), ...(ask === 'other' ? [B('switch', 'primary')] : [B('merge', 'primary'), B('separate')]));
        else if (conflicts.length) add(conflictList());
        if ((g.FT_SUPABASE || {}).phoneAuth && !(user.email && user.phone)) { const box = el('div', null, 'ft-phone'); add(box); g.FTPhone.renderLink(box, client, user); }
        add(B('logout'));
      } else {
        const tabs = el('div', null, 'ft-tabs');
        ['login', 'signup'].forEach(k => { const b = button(t(k), () => { mode = k; status = ['', '']; render(); }, ''); b.className = 'ft-tab'; b.dataset.mode = k; b.setAttribute('aria-pressed', String(mode === k)); tabs.append(b); });
        const email = field('ft-email', 'email', t('email'), 'email'), pass = field('ft-pass', 'password', t('pass'), mode === 'signup' ? 'new-password' : 'current-password');
        [email, pass].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); act(mode); } }));
        const go = B(mode, 'primary'); go.id = 'ft-submit';
        add(tabs, email, pass, go);
        if (mode === 'login') { const forgot = B('forgot', 'ghost ft-link'); add(forgot); }
        add(button(g.FTI18n.lang() === 'fa' ? 'ادامه با شماره موبایل' : 'Continue with Mobile Number', () => { view = 'phone'; status = ['', '']; render(); }));
      }
      add(button(t('backups'), showBackups));
    }
    add(el('p', '', 'msg'), B('close'));
    typed.forEach(([id, v]) => { const i = doc.getElementById(id); if (i) i.value = v; });
    say(status[0], status[1]);
  }
  async function act(name) {
    if (name === 'close') return dlg.close();
    if (name === 'merge' || name === 'separate' || name === 'switch') return sync(name);
    const val = id => { const e = doc.getElementById(id); return e ? e.value : ''; };
    const email = val('ft-email').trim(), password = val('ft-pass'), to = cfg.redirectUrl;
    if ((name === 'login' || name === 'signup') && !(email && password)) return say('fill');
    if ((name === 'signup' || name === 'newpass') && password.length < 8) return say('short');
    say('wait');
    dlg.querySelectorAll('button').forEach(x => { x.disabled = true; });
    let done = '';
    try {
      if (name === 'login') { const r = await client.auth.signInWithPassword({ email, password }); if (r.error) done = r.error.status >= 400 && r.error.status < 429 ? 'badlogin' : 'generic'; }
      // Same answer whether or not the address already has an account.
      if (name === 'signup') { const r = await client.auth.signUp({ email, password, options: { emailRedirectTo: to } }); if (r.error && r.error.code !== 'user_already_exists') done = 'generic'; else if (!(r.data && r.data.session)) done = 'check'; }
      if (name === 'forgot') { if (!email) done = 'fill'; else { const r = await client.auth.resetPasswordForEmail(email, { redirectTo: to }); done = r.error ? 'generic' : 'sent'; } }
      if (name === 'newpass') { unwrap(await client.auth.updateUser({ password })); recovering = false; g.sessionStorage.removeItem('ftRecovery'); done = 'changed'; soon(); }
      if (name === 'logout') { unwrap(await client.auth.signOut({ scope: 'local' })); recovering = false; g.sessionStorage.removeItem('ftRecovery'); }   // local data and backups stay
    } catch (e) { done = 'generic'; }
    status = [done, ''];
    render();
  }

  // Read the email-link tokens now, before the app router can rewrite the #hash.
  const mail = new URLSearchParams(g.location.hash.slice(1) || g.location.search.slice(1));
  if (mail.get('access_token') || mail.get('error_description')) g.history.replaceState(null, '', g.location.pathname);

  function init() {
    dlg = doc.createElement('dialog'); dlg.id = 'ft-cloud'; doc.body.appendChild(dlg);
    try { recover(); } catch (e) { status = ['generic', '']; }
    importOld().catch(() => {});
    g.FTI18n.onChange(render);
    // A request that never answers must not block syncing forever.
    const timed = (u, o) => { const c = new AbortController(), id = g.setTimeout(() => c.abort(), 20000); return g.fetch(u, Object.assign({}, o, { signal: c.signal })).finally(() => g.clearTimeout(id)); };
    if (cfg.publishableKey && !/PASTE|sb_secret/.test(cfg.publishableKey) && g.supabase) {
      client = g.supabase.createClient(cfg.url, cfg.publishableKey, { auth: { detectSessionInUrl: false, flowType: 'implicit' }, global: { fetch: timed } });
      client.auth.onAuthStateChange((event, session) => {
        const next = session ? session.user : null, changed = (next && next.id) !== (user && user.id);
        user = next;
        announce();
        if (changed) { prompted = false; if (dlg.open && !recovering) dlg.close(); }
        if (changed) { choices = {}; ask = ''; conflicts = []; saved = []; hidden = 0; view = 'main'; status = ['', '']; render(); if (user) g.setTimeout(sync, 0); if (user) g.setTimeout(ensureProfile, 0); }   // never await inside this callback
      });
      recovering = g.sessionStorage.getItem('ftRecovery') === '1';
      if (mail.get('access_token')) {
        const type = mail.get('type');
        recovering = type === 'recovery';
        if (recovering) g.sessionStorage.setItem('ftRecovery', '1');
        client.auth.setSession({ access_token: mail.get('access_token'), refresh_token: mail.get('refresh_token') })
          .then(r => { if (r.error) { recovering = false; g.sessionStorage.removeItem('ftRecovery'); status = ['badlink', '']; } else if (type === 'signup') status = ['confirmed', '']; show(); });
      }
    }
    render();
    if (mail.get('error_description')) { status = ['badlink', '']; show(); }
    g.FocusTraveller.subscribe(soon); g.FTSettings.subscribe(soon);
    g.addEventListener('online', soon);
    doc.addEventListener('visibilitychange', soon);
    g.setInterval(() => { if (!doc.hidden) sync(); }, 30000);   // picks up other devices; not used for timing
  }
  g.FTCloud = {
    sync,
    email: () => label(user),   // the account's email, or its mobile number
    needsChoice: () => !!(ask || conflicts.length),
    open: m => { if (!dlg) return; if (view === 'phone') view = 'main'; if (m) mode = m; status = ['', '']; show(); },
    openPhone: () => { if (!dlg) return; view = user ? 'main' : 'phone'; status = ['', '']; render(); if (!dlg.open) dlg.showModal(); },
    logout: async () => { if (!client) return; try { unwrap(await client.auth.signOut({ scope: 'local' })); recovering = false; g.sessionStorage.removeItem('ftRecovery'); } catch (e) { status = ['generic', '']; show(); } }
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})(window);
