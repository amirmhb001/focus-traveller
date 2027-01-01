/* V44.6: install suggestion and guide */
(function (g) {
  const d = g.document, KEY = 'ftInstallTip', ua = g.navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && g.navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua), inApp = /Instagram|FBAN|FBAV|Telegram|Line\/|; wv\)/.test(ua);
  const fa = () => !g.FTSettings || g.FTSettings.get('lang') !== 'en';
  const installed = () => g.navigator.standalone || g.matchMedia('(display-mode: standalone)').matches;
  const seen = () => { try { return g.localStorage.getItem(KEY); } catch (e) { return mem; } };
  const done = () => { mem = '1'; try { g.localStorage.setItem(KEY, '1'); } catch (e) {} tip && tip.remove(); tip = null; };
  let mem = null, tip = null, prompt = null;
  g.addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
  const el = (tag, cls, html) => { const x = d.createElement(tag); x.className = cls; x.innerHTML = html || ''; return x; };
  /* watercolor-toned drawings of the control to press; not screenshots */
  const art = body => `<svg viewBox="0 0 260 74" aria-hidden="true"><rect x="2" y="4" width="256" height="66" rx="16" fill="#e4eef2" stroke="#9db8c9"/>${body}</svg>`;
  const row = (label, icon) => `<rect x="18" y="17" width="224" height="40" rx="11" fill="#fff"/><text x="32" y="42" font-size="15" fill="#243b53">${label}</text>${icon}`;
  const plus = '<path d="M212 27h20v20h-20zM222 31v12M216 37h12" fill="none" stroke="#3d6a93" stroke-width="2"/>';
  const pill = t => `<rect x="90" y="19" width="80" height="36" rx="18" fill="#3d6a93"/><text x="130" y="42" font-size="15" text-anchor="middle" fill="#fff">${t}</text>`;
  const IOS = [
    [art('<path d="M121 33h-6v24h30V33h-6M130 45V17m-8 8 8-8 8 8" fill="none" stroke="#3d6a93" stroke-width="3"/>'), 'دکمه اشتراک‌گذاری (Share) رو در Safari بزن.', 'Tap the Share button in Safari.', 'اگر Share رو نمی‌بینی، اول دکمه ••• رو بزن.', 'If you don’t see Share, tap ••• first.'],
    [art(row('Add to Home Screen', plus)), 'گزینه Add to Home Screen رو انتخاب کن.', 'Choose Add to Home Screen.', 'ممکنه لازم باشه فهرست رو پایین بکشی یا View More رو بزنی.', 'You may need to scroll or tap View More.'],
    [art(row('Open as Web App', '<rect x="188" y="25" width="44" height="24" rx="12" fill="#5f9e5a"/><circle cx="220" cy="37" r="10" fill="#fff"/>')), 'اگر گزینه Open as Web App رو دیدی، فعالش کن.', 'If you see Open as Web App, turn it on.', 'اگر این گزینه نبود، مشکلی نیست؛ ادامه بده.', 'If it isn’t there, just continue.'],
    [art(pill('Add')), 'روی Add بزن تا برنامه به صفحه اصلی اضافه بشه.', 'Tap Add to put the app on your Home Screen.']];
  const AND = [
    [art('<g fill="#3d6a93"><circle cx="130" cy="25" r="4"/><circle cx="130" cy="37" r="4"/><circle cx="130" cy="49" r="4"/></g>'), 'منوی مرورگر رو باز کن.', 'Open the browser menu.'],
    [art(row('Install app', plus)), 'گزینه Install app یا Add to Home screen رو انتخاب کن.', 'Choose Install app or Add to Home screen.', 'اسم و جای گزینه در مرورگرها فرق داره.', 'Names and places differ between browsers.'],
    [art(pill('Install')), 'نصب رو تأیید کن.', 'Confirm the installation.']];
  function open() {
    done();
    const f = fa(), t = (a, b) => f ? a : b;
    const steps = ios ? IOS : AND;
    const note = inApp ? t('مرورگر داخل برنامه‌ها معمولاً نصب رو پشتیبانی نمی‌کنه. این صفحه رو در ' + (ios ? 'Safari' : 'Chrome') + ' باز کن.', 'In-app browsers usually can’t install. Open this page in ' + (ios ? 'Safari' : 'Chrome') + '.')
      : !ios && !android ? t('برای نصب، این صفحه رو روی گوشی باز کن، یا از منوی مرورگرت گزینه Install رو بزن.', 'Open this page on your phone, or look for Install in your browser menu.')
      : android ? t('اگر چنین گزینه‌ای در منو نیست، مرورگرت نصب رو پشتیبانی نمی‌کنه؛ Chrome رو امتحان کن.', 'If the menu has no such option, your browser can’t install it. Try Chrome.') : '';
    const box = el('dialog', 'in-dlg', `<h2>${t('با تمرکز رو به صفحه اصلی گوشیت اضافه کن!', 'Add با تمرکز to your Home Screen')}</h2><p>${t('برای دسترسی سریع‌تر، با تمرکز رو مثل یک اپلیکیشن روی گوشی خودت نصب کن.', 'Install it like an app for quicker access.')}</p>
      ${note ? `<p><b>${note}</b></p>` : ''}${ios || android ? `<ol>${steps.map((s, i) => `<li>${s[0]}<b>${(i + 1).toLocaleString(f ? 'fa' : 'en')}.</b> ${t(s[1], s[2])}${s[3] ? `<small>${t(s[3], s[4])}</small>` : ''}</li>`).join('')}</ol>` : ''}
      ${prompt ? `<button type="button" class="in-go">${t('نصب برنامه', 'Install')}</button> ` : ''}<button type="button" class="in-close">${t('بستن', 'Close')}</button>`);
    box.dir = f ? 'rtl' : 'ltr';
    box.addEventListener('close', () => box.remove());
    box.querySelector('.in-close').onclick = () => box.close();
    const go = box.querySelector('.in-go');
    if (go) go.onclick = () => { prompt.prompt(); prompt = null; box.close(); };
    d.body.appendChild(box); box.showModal();
  }
  let entry;
  /* A normal Settings row inside the System card; Settings is re-rendered, so add it again when needed */
  function addEntry() {
    const cards = d.querySelectorAll('#s-body .s-section .s-card'), card = cards[cards.length - 1];
    if (!card) return;
    if (!entry || !card.contains(entry)) {
      entry = el('button', 's-item s-btn', '<div class="txt"><span class="t"></span></div>'); entry.type = 'button'; entry.id = 'in-entry'; entry.onclick = open;
      const chev = card.querySelector('.s-chev'); if (chev) entry.appendChild(chev.cloneNode(true));
      card.appendChild(entry);
    }
    const label = fa() ? 'راهنمای نصب برنامه' : 'Install App Guide', t = entry.querySelector('.t');
    if (t.textContent !== label) t.textContent = label;
  }
  const body = d.getElementById('s-body');
  if (body) new g.MutationObserver(addEntry).observe(body, { childList: true });
  function sync() {
    addEntry();
    const wl = d.getElementById('ft-welcome');
    const home = d.body.dataset.view === 'dashboard' && (!wl || wl.hidden) && !d.querySelector('.ob, dialog[open]');
    if (!home || installed() || seen()) { tip && tip.remove(); tip = null; return; }
    if (tip) return;
    tip = el('aside', 'in-tip', `<span>${fa() ? 'با تمرکز رو روی گوشیت نصب کن' : 'Install با تمرکز on your phone'}</span><button type="button">${fa() ? 'راهنما' : 'Guide'}</button><button type="button" class="in-x" aria-label="${fa() ? 'بستن' : 'Dismiss'}">✕</button>`);
    tip.dir = fa() ? 'rtl' : 'ltr';
    const [a, x] = tip.querySelectorAll('button'); a.onclick = open; x.onclick = done;
    d.body.appendChild(tip);
  }
  g.addEventListener('appinstalled', done);
  g.setInterval(sync, 700);
})(window);
