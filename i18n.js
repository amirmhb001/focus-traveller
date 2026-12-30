/* Focus Traveller - settings store, language (fa / en), number, duration and Jalali date formatting.
   Public: window.FTSettings, window.FTI18n, window.FTDate. Never touches the project data (focusTravellerData):
   preferences live under their own key, focusTravellerSettings. */
(function (global) {
  'use strict';
  const doc = global.document;

  // ---------- 1. Settings store ----------
  const SKEY = 'focusTravellerSettings';
  const LANGS = ['fa', 'en'];
  const TRAVELLERS = ['boy', 'girl']; // which character walks in the Focus scene (chosen in Settings; saved in focusTravellerSettings)
  const DEFAULTS = { lang: 'fa', musicOn: true, homeMusicOn: true, track: null, volume: 0.7, traveller: 'boy', travellerName: '', theme: 'light' };
  function clean(o) {
    o = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    const v = Number(o.volume);
    return {
      lang: LANGS.indexOf(o.lang) >= 0 ? o.lang : DEFAULTS.lang,
      musicOn: typeof o.musicOn === 'boolean' ? o.musicOn : DEFAULTS.musicOn,
      homeMusicOn: typeof o.homeMusicOn === 'boolean' ? o.homeMusicOn : DEFAULTS.homeMusicOn,
      track: typeof o.track === 'string' && o.track ? o.track : null,
      volume: Number.isFinite(v) && v >= 0 && v <= 1 ? v : DEFAULTS.volume,
      theme: ['light', 'dark', 'system'].indexOf(o.theme) >= 0 ? o.theme : DEFAULTS.theme,
      travellerName: typeof o.travellerName === 'string' ? o.travellerName.slice(0, 30) : '',
      calendar: o.calendar === 'gregorian' ? 'gregorian' : 'jalali',
      traveller: TRAVELLERS.indexOf(o.traveller) >= 0 ? o.traveller : DEFAULTS.traveller
    };
  }
  function read() {
    try { const raw = global.localStorage.getItem(SKEY); return raw ? JSON.parse(raw) : {}; } catch (e) { return {}; }
  }
  let state = clean(read());
  const subs = new Set();
  const FTSettings = {
    get: k => state[k],
    all: () => Object.assign({}, state),
    set(patch) {
      state = clean(Object.assign({}, state, patch));
      try { global.localStorage.setItem(SKEY, JSON.stringify(state)); } catch (e) { /* blocked storage: keep the choice for this visit */ }
      subs.forEach(f => { try { f(patch); } catch (e) { /* a listener must not break the others */ } });
    },
    subscribe(f) { subs.add(f); return () => subs.delete(f); }
  };
  global.addEventListener('storage', e => {
    if (e.key !== SKEY && e.key !== null) return;
    state = clean(read());
    subs.forEach(f => { try { f({}); } catch (x) { /* ignore */ } });
  });
  global.FTSettings = FTSettings;

  // ---------- 2. Dictionary ----------
  const DICT = {
    en: {
      'common.cancel': 'Cancel', 'common.close': 'Close',
      'app.tagline': 'Every focused hour is a step toward the summit.',
      'app.desc': 'A free focus timer that turns every focused hour into a step up the mountain.',
      'app.noscript': 'Focus Traveller needs JavaScript to run.',
      'd.settings': 'Settings', 'd.history': 'Focus History', 'd.rawData': 'Save a copy of the raw data', 'd.summary': 'Summary',
      'stat.focused': 'focused', 'stat.journeys': 'journeys', 'stat.sessions': 'sessions',
      'd.emptyTitle': 'Your first journey starts here',
      'd.emptyText': 'Pick something you want to spend focused hours on and set a goal. Each session moves the traveller up the mountain.',
      'd.create': 'Create a journey', 'd.new': '+ New journey',
      'card.summit': 'Summit reached', 'card.progress': 'Progress', 'card.of': '{done} of {target}h',
      'card.start': 'Start focus', 'card.details': 'Details',
      'j.title': 'Journey Map', 'j.back': 'Back to journeys', 'j.go': 'Go', 'j.keep': 'Keep climbing',
      'j.reached': 'summit reached', 'j.toGo': '{t} to go', 'j.hours': '{done} of {target}h  ·  {state}',
      'j.map': 'Mountain map with your trail', 'j.base': 'Base camp', 'j.summit': 'Summit',
      'f.walking': 'Walking…', 'f.resting': 'Resting — paused', 'f.pause': 'Pause', 'f.resume': 'Resume',
      'f.pauseAria': 'Pause session', 'f.resumeAria': 'Resume session', 'f.hold': 'Hold to finish journey', 'f.holdAria': 'Press and hold to finish the journey',
      'f.loading': 'Packing your gear…', 'f.retry': 'Try again', 'f.pct': '{pct}  ·  {done} of {target}h',
      'f.artFail': 'Could not load the artwork. Check your connection and try again.',
      'm.on': 'Music on. Tap to turn it off', 'm.off': 'Music off. Tap to turn it on', 'm.tap': 'Tap to start the music',
      'm.na': 'No music file has been added to the app yet', 'm.err': 'The music file could not be played',
      'c.eyebrow': 'Camp', 'c.continue': 'Continue', 'c.short': 'That session was too short to save.',
      'c.l0': 'A short pause by the fire. Even small steps bring the mountain closer.',
      'c.l10': 'The fire crackles and the wind passes by. You kept going when it counted.',
      'c.l25': 'Warm light, quiet snow. That was real focus, and the trail will remember it.',
      'c.l60': 'A long, steady climb. The stars are out and the summit feels nearer.',
      'c.l120': 'Hours of quiet effort. Few travellers get this far in a single push.',
      'c.text': 'You focused for {d}. {line}{end}',
      'c.endSummit': ' You have reached the summit of this journey. Take it in.',
      'c.endWay': ' "{name}" is {pct} of the way up.',
      'c.pct': '{pct}{gain}  ·  {done} of {target}h',
      'p.new': 'New journey', 'p.edit': 'Edit journey', 'p.name': 'Name', 'p.desc': 'Description (optional)', 'p.hours': 'Goal in focus hours',
      'p.namePh': 'e.g. Write my thesis', 'p.descPh': 'What is this journey about?', 'p.hoursPh': '100',
      'p.save': 'Save changes', 'p.create': 'Create journey',
      'del.title': 'Delete this journey?',
      'del.text': '"{name}" and its {n} will be removed for good. This cannot be undone. Tip: export a backup first.',
      'del.ok': 'Delete journey', 'del.btn': 'Delete this journey…',
      'del.zone': 'Danger zone: deleting removes this journey and all of its sessions.',
      'dt.title': 'Journey details', 'dt.history': 'Session history · Tehran time', 'dt.none': 'Finished sessions will appear here.',
      'dt.latest': 'Showing the latest 200 sessions.', 'dt.summary': '{done} of {target}h  ·  {n}', 'dt.edit': 'Edit journey',
      'b.title': 'Backup & info',
      'b.hint': 'Your journeys live only on this device. Export a backup now and then, especially before clearing Safari data.',
      'b.export': 'Export backup file', 'b.copy': 'Copy backup as text', 'b.import': 'Import from file…',
      'b.standalone': 'Running from the Home Screen. Safari and the Home Screen icon keep separate data, so use a backup to move between them.',
      'b.install': 'Install on iPhone: open this page in Safari, tap Share, then "Add to Home Screen". Safari and the Home Screen icon keep separate data, so pick one.',
      'b.copied': 'Backup copied. Paste it somewhere safe, such as Notes.', 'b.nothing': 'There is nothing to export yet.',
      'b.shareTitle': 'Focus Traveller backup', 'b.unreadable': 'That file could not be read as a backup.',
      'b.invalid': 'This is not a valid Focus Traveller backup ({why}).',
      'b.why1': 'no projects list', 'b.why2': 'unknown data version', 'b.why3': 'a project is damaged',
      'b.replaceTitle': 'Replace your data?',
      'b.replaceText': 'This backup has {n} journey(s). It will replace everything in the app now. A safety copy of the current data is kept on this device.',
      'b.replace': 'Replace', 'b.restored': 'Backup restored.',
      's.title': 'Settings', 's.back': 'Back', 's.language': 'Language', 's.music': 'Music', 's.system': 'System',
      's.langAria': 'Language', 's.traveller': 'Traveller', 's.travellerAria': 'Choose your traveller', 's.boy': 'Boy', 's.girl': 'Girl', 's.musicToggle': 'Focus music', 's.musicHint': 'Calm instrumental music while you focus.',
      's.musicNone': 'No music file has been added to the app yet, so there is nothing to play.',
      's.musicErr': 'The music file could not be loaded.', 's.track': 'Track',
      's.backup': 'Backup & restore', 's.backupSub': 'Export or import your journeys',
      'h.title': 'Focus History', 'h.back': 'Back', 'h.today': 'Today', 'h.week': 'This week', 'h.month': 'This month',
      'h.days': 'Days', 'h.weeks': 'Weeks', 'h.months': 'Months', 'h.total': 'Total focus', 'h.todayTag': 'Today',
      'h.empty': 'No finished sessions yet. Your focus days will appear here after your first session.',
      'h.note': 'Dates follow the Persian calendar and Tehran time. Weeks run Saturday to Friday. A session counts on the day it started.',
      'h.range': '{from} – {to}', 'h.tabs': 'View',
      'err.name': 'Enter a project name.', 'err.hours': 'Target hours must be a positive number.', 'err.notFound': 'Project not found.',
      'err.busy': 'Finish the current session first.', 'err.damaged': 'Saved data is damaged. Nothing has been overwritten.',
      'err.shape': 'Saved data has an unknown shape. Nothing has been overwritten.',
      'err.newer': 'Data was saved by a newer version. Reload to update the app.',
      'err.migration': 'This saved data needs a newer version of the app.', 'err.save': 'Could not save. Storage may be full or blocked.'
    },
    fa: {
      'common.cancel': 'انصراف', 'common.close': 'بستن',
      'app.tagline': 'هر ساعت تمرکز، یک قدم تا قله.',
      'app.desc': 'یک تایمر تمرکز رایگان که هر ساعت تمرکز را به یک قدم بالاتر در کوهستان تبدیل می‌کند.',
      'app.noscript': 'Focus Traveller برای اجرا به JavaScript نیاز دارد.',
      'd.settings': 'تنظیمات', 'd.history': 'تاریخچه تمرکز', 'd.rawData': 'ذخیره یک نسخه از داده‌های خام', 'd.summary': 'خلاصه',
      'stat.focused': 'تمرکز', 'stat.journeys': 'سفر', 'stat.sessions': 'جلسه',
      'd.emptyTitle': 'اولین سفرت از اینجا شروع می‌شود',
      'd.emptyText': 'چیزی را انتخاب کن که می‌خواهی ساعت‌های تمرکزت را صرفش کنی و برایش هدف بگذار. هر جلسه مسافر را کمی بالاتر می‌برد.',
      'd.create': 'ساخت سفر', 'd.new': '+ سفر جدید',
      'card.summit': 'قله فتح شد', 'card.progress': 'پیشرفت', 'card.of': '{done} از {target} ساعت',
      'card.start': 'شروع تمرکز', 'card.details': 'جزئیات',
      'j.title': 'نقشه سفر', 'j.back': 'بازگشت به سفرها', 'j.go': 'برو', 'j.keep': 'ادامه صعود',
      'j.reached': 'رسیدن به قله', 'j.toGo': '{t} مانده', 'j.hours': '{done} از {target} ساعت  ·  {state}',
      'j.map': 'نقشه کوهستان و مسیر تو', 'j.base': 'پایگاه', 'j.summit': 'قله',
      'f.walking': 'در حال راه رفتن…', 'f.resting': 'استراحت — متوقف', 'f.pause': 'توقف', 'f.resume': 'ادامه',
      'f.pauseAria': 'توقف جلسه', 'f.resumeAria': 'ادامه جلسه', 'f.hold': 'برای پایان سفر نگه دار', 'f.holdAria': 'برای پایان دادن به سفر نگه دار',
      'f.loading': 'در حال جمع‌کردن وسایل…', 'f.retry': 'تلاش دوباره', 'f.pct': '{pct}  ·  {done} از {target} ساعت',
      'f.artFail': 'بارگذاری تصاویر ممکن نشد. اتصال اینترنت را بررسی کن و دوباره تلاش کن.',
      'm.on': 'موسیقی روشن است. برای خاموش کردن بزن', 'm.off': 'موسیقی خاموش است. برای روشن کردن بزن', 'm.tap': 'برای شروع موسیقی بزن',
      'm.na': 'هنوز فایل موسیقی به برنامه اضافه نشده است', 'm.err': 'پخش فایل موسیقی ممکن نشد',
      'c.eyebrow': 'کمپ', 'c.continue': 'ادامه', 'c.short': 'این جلسه برای ثبت خیلی کوتاه بود.',
      'c.l0': 'کمی کنار آتش بنشین. قدم‌های کوچک هم قله را نزدیک‌تر می‌کنند.',
      'c.l10': 'آتش می‌سوزد و باد می‌گذرد. وقتی مهم بود ادامه دادی.',
      'c.l25': 'نور گرم و برف آرام. این تمرکز واقعی بود و مسیر آن را به یاد می‌سپارد.',
      'c.l60': 'صعودی طولانی و پیوسته. ستاره‌ها بیرون آمده‌اند و قله نزدیک‌تر است.',
      'c.l120': 'ساعت‌ها تلاش آرام. کمتر مسافری در یک نفس تا اینجا می‌آید.',
      'c.text': 'تو {d} تمرکز کردی. {line}{end}',
      'c.endSummit': ' به قله‌ی این سفر رسیدی. لحظه را حس کن.',
      'c.endWay': ' «{name}» به اندازه‌ی {pct} از مسیر قله را بالا رفته است.',
      'c.pct': '{pct}{gain}  ·  {done} از {target} ساعت',
      'p.new': 'سفر جدید', 'p.edit': 'ویرایش سفر', 'p.name': 'نام', 'p.desc': 'توضیحات (اختیاری)', 'p.hours': 'هدف به ساعت تمرکز',
      'p.namePh': 'مثلاً نوشتن پایان‌نامه', 'p.descPh': 'این سفر درباره‌ی چیست؟', 'p.hoursPh': '۱۰۰',
      'p.save': 'ذخیره تغییرات', 'p.create': 'ساخت سفر',
      'del.title': 'این سفر حذف شود؟',
      'del.text': '«{name}» و {n} آن برای همیشه حذف می‌شوند. این کار قابل بازگشت نیست. پیشنهاد: ابتدا یک نسخه پشتیبان بگیر.',
      'del.ok': 'حذف سفر', 'del.btn': 'حذف این سفر…',
      'del.zone': 'ناحیه خطر: حذف، این سفر و همه‌ی جلسه‌هایش را پاک می‌کند.',
      'dt.title': 'جزئیات سفر', 'dt.history': 'تاریخچه جلسات · به وقت تهران', 'dt.none': 'جلسه‌های تمام‌شده اینجا نمایش داده می‌شوند.',
      'dt.latest': '۲۰۰ جلسه‌ی آخر نمایش داده می‌شود.', 'dt.summary': '{done} از {target} ساعت  ·  {n}', 'dt.edit': 'ویرایش سفر',
      'b.title': 'پشتیبان‌گیری و اطلاعات',
      'b.hint': 'سفرهای تو فقط روی همین دستگاه ذخیره می‌شوند. هر از گاهی یک نسخه پشتیبان بگیر، به‌خصوص پیش از پاک کردن داده‌های Safari.',
      'b.export': 'خروجی فایل پشتیبان', 'b.copy': 'کپی پشتیبان به‌صورت متن', 'b.import': 'وارد کردن از فایل…',
      'b.standalone': 'برنامه از صفحه اصلی اجرا شده است. Safari و آیکون صفحه اصلی داده‌های جدا دارند؛ برای انتقال بین آن‌ها از پشتیبان استفاده کن.',
      'b.install': 'نصب روی iPhone: این صفحه را در Safari باز کن، دکمه Share را بزن و «Add to Home Screen» را انتخاب کن. Safari و آیکون صفحه اصلی داده‌های جدا دارند، پس یکی را انتخاب کن.',
      'b.copied': 'پشتیبان کپی شد. آن را جایی امن، مثلاً در Notes، بچسبان.', 'b.nothing': 'هنوز چیزی برای خروجی گرفتن وجود ندارد.',
      'b.shareTitle': 'پشتیبان Focus Traveller', 'b.unreadable': 'این فایل به‌عنوان پشتیبان قابل خواندن نبود.',
      'b.invalid': 'این یک فایل پشتیبان معتبر Focus Traveller نیست ({why}).',
      'b.why1': 'فهرست سفرها وجود ندارد', 'b.why2': 'نسخه‌ی داده نامشخص است', 'b.why3': 'یکی از سفرها آسیب دیده است',
      'b.replaceTitle': 'داده‌هایت جایگزین شوند؟',
      'b.replaceText': 'این پشتیبان {n} سفر دارد. همه‌ی چیزهای فعلی برنامه با آن جایگزین می‌شود. یک نسخه ایمنی از داده‌های فعلی روی این دستگاه نگه داشته می‌شود.',
      'b.replace': 'جایگزین کن', 'b.restored': 'پشتیبان بازیابی شد.',
      's.title': 'تنظیمات', 's.back': 'بازگشت', 's.language': 'زبان', 's.music': 'موسیقی', 's.system': 'سیستم',
      's.langAria': 'زبان', 's.traveller': 'مسافر', 's.travellerAria': 'مسافرت را انتخاب کن', 's.boy': 'پسر', 's.girl': 'دختر', 's.musicToggle': 'موسیقی تمرکز', 's.musicHint': 'موسیقی آرام و بی‌کلام در زمان تمرکز.',
      's.musicNone': 'هنوز فایل موسیقی به برنامه اضافه نشده، پس چیزی برای پخش نیست.',
      's.musicErr': 'بارگذاری فایل موسیقی ممکن نشد.', 's.track': 'آهنگ',
      's.backup': 'پشتیبان‌گیری و بازیابی', 's.backupSub': 'خروجی یا ورودی سفرهایت',
      'h.title': 'تاریخچه تمرکز', 'h.back': 'بازگشت', 'h.today': 'امروز', 'h.week': 'این هفته', 'h.month': 'این ماه',
      'h.days': 'روزها', 'h.weeks': 'هفته‌ها', 'h.months': 'ماه‌ها', 'h.total': 'مجموع تمرکز', 'h.todayTag': 'امروز',
      'h.empty': 'هنوز جلسه‌ای تمام نشده است. بعد از اولین جلسه، روزهای تمرکزت اینجا نمایش داده می‌شود.',
      'h.note': 'تاریخ‌ها بر اساس تقویم شمسی و ساعت تهران هستند. هفته از شنبه تا جمعه است. هر جلسه در روزی که شروع شده حساب می‌شود.',
      'h.range': '{from} تا {to}', 'h.tabs': 'نمایش',
      'err.name': 'نام سفر را وارد کن.', 'err.hours': 'هدف ساعت باید یک عدد مثبت باشد.', 'err.notFound': 'سفر پیدا نشد.',
      'err.busy': 'ابتدا جلسه‌ی فعلی را تمام کن.', 'err.damaged': 'داده‌های ذخیره‌شده آسیب دیده‌اند. چیزی بازنویسی نشده است.',
      'err.shape': 'ساختار داده‌های ذخیره‌شده ناشناخته است. چیزی بازنویسی نشده است.',
      'err.newer': 'داده‌ها با نسخه‌ی جدیدتری ذخیره شده‌اند. برای به‌روزرسانی برنامه را دوباره بارگذاری کن.',
      'err.migration': 'این داده‌های ذخیره‌شده به نسخه‌ی جدیدتر برنامه نیاز دارند.', 'err.save': 'ذخیره ممکن نشد. شاید حافظه پر یا مسدود باشد.'
    }
  };
  const ERRMAP = {
    'Enter a project name.': 'err.name', 'Target hours must be a positive number.': 'err.hours', 'Project not found.': 'err.notFound',
    'Finish the current session first.': 'err.busy', 'Saved data is damaged. Nothing has been overwritten.': 'err.damaged',
    'Saved data has an unknown shape. Nothing has been overwritten.': 'err.shape',
    'Data was saved by a newer version. Reload to update the app.': 'err.newer', 'Could not save. Storage may be full or blocked.': 'err.save'
  };

  // ---------- 3. Language ----------
  let lang = FTSettings.get('lang');
  const listeners = new Set();
  const faDigits = s => String(s).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  function t(key, params) {
    let s = DICT[lang][key];
    if (s == null) s = DICT.en[key];
    if (s == null) return key;
    if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] != null ? params[k] : m));
    return s;
  }
  // Numbers: Persian digits and the Persian decimal separator in fa; untouched in en.
  function n(v) {
    const s = String(v);
    return lang === 'fa' ? faDigits(s.replace(/(\d)\.(?=\d)/g, '$1٫')) : s;
  }
  const pad = v => String(v).padStart(2, '0');
  const clock = s => n(`${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}`);
  // Live session timer: MM:SS, minutes keep counting past 59. clock() stays HH:MM for history.
  const timer = s => n(`${pad(Math.floor(s / 60))}:${pad(Math.floor(s % 60))}`);
  const pctSym = () => (lang === 'fa' ? '٪' : '%');
  // Isolates "۱۲٫۳۴٪" as its own left-to-right run so the neighbouring Persian words cannot reorder it.
  const wrapPct = x => (lang === 'fa' ? '\u2066' + x + '\u2069' : x);
  const pct = p => wrapPct(n((Math.floor(p * 100) / 100).toFixed(2)) + pctSym()); // rounds down: 100% never shows early
  const pctInt = v => wrapPct(n(Math.round(v)) + pctSym());
  function faDur(s) {
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    if (h > 0 && m > 0) return `${n(h)} ساعت و ${n(m)} دقیقه`;
    if (h > 0) return `${n(h)} ساعت`;
    return `${n(m)} دقیقه`;
  }
  const human = s => (lang === 'fa' ? faDur(s) : `${Math.floor(s / 3600)}h ${pad(Math.floor(s / 60) % 60)}m`);
  const long = s => (lang === 'fa' ? faDur(s)
    : (s >= 3600 ? Math.floor(s / 3600) + ' h ' : '') + Math.floor(s / 60) % 60 + ' min');
  const count = c => (lang === 'fa' ? `${n(c)} جلسه` : `${c} session${c === 1 ? '' : 's'}`);
  function err(e) {
    const m = e && e.message != null ? String(e.message) : String(e);
    if (ERRMAP[m]) return t(ERRMAP[m]);
    if (/^No migration for data version/.test(m)) return t('err.migration');
    return m;
  }
  function applyDoc() {
    const root = doc.documentElement;
    root.lang = lang; root.dir = 'ltr'; // layout is always left-to-right; Persian text gets its own direction (section 5)
    const meta = doc.querySelector('meta[name="description"]'); if (meta) meta.setAttribute('content', t('app.desc'));
  }
  // Static markup: data-i18n (text), data-i18n-aria, data-i18n-ph (placeholder).
  function apply(root) {
    root = root || doc;
    root.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = t(e.getAttribute('data-i18n')); });
    root.querySelectorAll('[data-i18n-aria]').forEach(e => { e.setAttribute('aria-label', t(e.getAttribute('data-i18n-aria'))); });
    root.querySelectorAll('[data-i18n-ph]').forEach(e => { e.setAttribute('placeholder', t(e.getAttribute('data-i18n-ph'))); });
  }
  function setLang(l) {
    if (LANGS.indexOf(l) < 0 || l === lang) return;
    FTSettings.set({ lang: l }); // the subscription below does the rest, also for other tabs
  }
  FTSettings.subscribe(() => {
    const next = FTSettings.get('lang');
    if (next === lang) return;
    lang = next; applyDoc(); apply(doc);
    listeners.forEach(f => { try { f(lang); } catch (e) { /* ignore */ } });
  });
  global.FTI18n = {
    t, n, clock, timer, pct, pctInt, human, long, count, err, apply, setLang,
    lang: () => lang, dir: () => (lang === 'fa' ? 'rtl' : 'ltr'), langs: LANGS.slice(),
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    keys: () => ({ en: Object.keys(DICT.en), fa: Object.keys(DICT.fa) })
  };

  // ---------- 4. Jalali dates in Asia/Tehran (timestamps stay plain epoch milliseconds) ----------
  const FA_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  const EN_MONTHS = ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'];
  const WEEKDAYS = { // Saturday first, as in the Persian calendar
    fa: ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'],
    en: ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
  };
  function toJalali(gy, gm, gd) { // Gregorian -> Jalali
    const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    let jy = gy <= 1600 ? 0 : 979; gy -= gy <= 1600 ? 621 : 1600;
    const gy2 = gm > 2 ? gy + 1 : gy;
    let days = 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) - 80 + gd + gdm[gm - 1];
    jy += 33 * Math.floor(days / 12053); days %= 12053;
    jy += 4 * Math.floor(days / 1461); days %= 1461;
    if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
    return [jy, days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30), 1 + (days < 186 ? days % 31 : (days - 186) % 30)];
  }
  let tehranFmt = null;
  function tehranParts(ms) {
    try {
      tehranFmt = tehranFmt || new global.Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tehran', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
      const o = {}; tehranFmt.formatToParts(new Date(ms)).forEach(p => { o[p.type] = p.value; });
      return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute };
    } catch (e) { // no time-zone support: Iran has used a fixed UTC+03:30 since 2022
      const d = new Date(ms + 12600000);
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() };
    }
  }
  const greg = () => state.calendar === 'gregorian';
  const G_MONTHS = { fa: 'ژانویه فوریه مارس آوریل مه ژوئن ژوئیه اوت سپتامبر اکتبر نوامبر دسامبر'.split(' '), en: 'January February March April May June July August September October November December'.split(' ') };
  const monthName = (jm, l) => greg() ? G_MONTHS[l || lang][jm - 1] : ((l || lang) === 'fa' ? FA_MONTHS : EN_MONTHS)[jm - 1];
  // Everything about one moment as seen in Tehran: Jalali y/m/d, clock, day number and Saturday-based weekday.
  function parts(ms) {
    const g = tehranParts(ms), j = greg() ? [g.y, g.m, g.d] : toJalali(g.y, g.m, g.d);
    const dayNum = Math.floor(Date.UTC(g.y, g.m - 1, g.d) / 86400000);
    return { jy: j[0], jm: j[1], jd: j[2], h: g.h, mi: g.mi, dayNum, wd: ((dayNum + 5) % 7 + 7) % 7 };
  }
  function fromDayNum(dn) {
    const d = new Date(dn * 86400000), g = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()], j = greg() ? g : toJalali(...g);
    return { jy: j[0], jm: j[1], jd: j[2] };
  }
  const L = l => l || lang;
  const FTDate = {
    toJalali, parts, fromDayNum, monthName,
    weekday: (wd, l) => WEEKDAYS[L(l)][wd],
    // 27 آذر ۱۴۰۵ / 27 Azar 1405
    day(p, l) { l = L(l); const s = `${p.jd} ${monthName(p.jm, l)} ${p.jy}`; return l === 'fa' ? faDigits(s) : s; },
    month(jy, jm, l) { l = L(l); const s = `${monthName(jm, l)} ${jy}`; return l === 'fa' ? faDigits(s) : s; },
    time(ms, l) { const p = parts(ms), s = `${pad(p.h)}:${pad(p.mi)}`; return L(l) === 'fa' ? faDigits(s) : s; },
    format(ms, l) { // ۲۷ آذر ۱۴۰۵، ۰۳:۴۰  /  27 Azar 1405, 03:40
      l = L(l); const p = parts(ms);
      return `${FTDate.day(p, l)}${l === 'fa' ? '،' : ','} ${FTDate.time(ms, l)}`;
    }
  };
  global.FTDate = FTDate;

  // ---------- 5. Text direction ----------
  // The page itself is always ltr, so buttons, icons, arrows, progress bars, the map and the animations never move or mirror.
  // Only text is bidirectional: every element that directly holds text gets dir="auto", so Persian text becomes rtl and
  // right-aligned while English text (and the English brand name) stays ltr. Project names typed by the user work the same way.
  const XHTML = 'http://www.w3.org/1999/xhtml';
  const NO_DIR = /^(SCRIPT|STYLE|CANVAS|NOSCRIPT|TEXTAREA|INPUT|SELECT|OPTION|HTML|BODY|HEAD)$/;
  function tagEl(e) {
    if (!e || e.nodeType !== 1 || e.namespaceURI !== XHTML || NO_DIR.test(e.tagName) || e.hasAttribute('dir')) return;
    if (e.classList.contains('f-time') || e.classList.contains('c-time')) return; // clocks are always ltr digits
    for (let c = e.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3 && /\S/.test(c.nodeValue)) { e.setAttribute('dir', 'auto'); return; }
    }
  }
  function tagTree(n) {
    if (n.nodeType === 3) { tagEl(n.parentNode); return; }
    if (n.nodeType !== 1) return;
    tagEl(n); n.querySelectorAll('*').forEach(tagEl);
  }
  if (global.MutationObserver && doc.body) {
    new global.MutationObserver(rs => rs.forEach(r => { tagEl(r.target); r.addedNodes.forEach(tagTree); }))
      .observe(doc.body, { childList: true, subtree: true });
    tagTree(doc.body);
  }

  applyDoc();
})(window);
