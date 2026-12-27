/* Focus Traveller - daily report. Takes over the post-session screen (same FTCamp interface, so ui.js is unchanged).
   Read-only: every number comes from saved sessions. camp.js is left in place but is no longer shown. */
(function (g) {
  'use strict';
  const doc = g.document, api = g.FocusTraveller, I = g.FTI18n;
  const R = { onContinue: null };
  const icon = d => `<svg viewBox="0 0 48 48" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    clock: icon('<circle cx="24" cy="24" r="18"/><path d="M24 14v11h8"/>'),
    cup: icon('<path d="M10 22h24v6a12 12 0 0 1-24 0zM34 24h3a5 5 0 0 1 0 10h-4M8 43h29M18 6c-4 5 4 6 0 11M27 6c-4 5 4 6 0 11"/>'),
    flag: icon('<path d="M4 40l13-18 7 9 6-7 14 16zM24 31V7"/><path class="gold" d="M24 7l13 4-13 5z"/>'),
    check: icon('<rect x="8" y="8" width="32" height="32" rx="8"/><path class="tick" d="M15 24l7 7 15-17"/>')
  };
  const num = (n, fa) => n.toLocaleString(fa ? 'fa-IR' : 'en-US', { maximumFractionDigits: 1 });
  function duration(sec, fa) {
    if (sec > 0 && sec < 60) return fa ? 'کمتر از ۱ دقیقه' : 'under 1 min';
    const m = Math.floor(sec / 60), h = Math.floor(m / 60), r = m % 60;
    const mm = num(r, fa) + (fa ? ' دقیقه' : ' min'), hh = num(h, fa) + (fa ? ' ساعت' : ' h');
    return !h ? mm : !r ? hh : hh + (fa ? ' و ' : ' ') + mm;
  }
  // Same day rule as Focus History and Reports (FTTime): each Tehran day gets only its own share of a session.
  function totals(record) {
    const T = g.FTTime, DAY = 864e5;
    // the day of the last focused second of the session just finished
    const day = Math.max(...Object.keys(T.days(record)).map(Number));
    const out = { count: 0, focus: 0, rest: 0 };
    api.getSessionHistory().forEach(s => {
      const part = T.days(s)[day];
      if (!part) return;
      out.count++; out.focus += part;
      // break = time paused inside a session (wall time minus focused time), limited to this day
      const a = T.wall(s.startedAt), b = a + (s.endedAt - s.startedAt);
      const wallMs = T.spans(s).untimed ? b - a : Math.min(b, (day + 1) * DAY) - Math.max(a, day * DAY);
      out.rest += Math.max(0, Math.floor(wallMs / 1000) - part);
    });
    return out;
  }
  function message(d, progress, fa) {
    const one = d.count === 1;
    const a = fa ? (one ? 'امروز یک جلسه‌ی تمرکز را به پایان رساندی.' : `امروز ${num(d.count, fa)} جلسه‌ی تمرکز را پشت سر گذاشتی.`)
      : (one ? 'You completed one focus session today.' : `You completed ${num(d.count, fa)} focus sessions today.`);
    const b = progress.isComplete ? (fa ? 'به قله‌ی این سفر رسیدی؛ کنار آتش از منظره لذت ببر.' : 'You reached the summit of this journey. Enjoy the view by the fire.')
      : d.focus >= 3600 ? (fa ? 'راه خوبی آمده‌ای. حالا چادر گرم و استراحت حق توست.' : 'That was a good long walk. The warm tent is yours.')
      : (fa ? 'هر قدم حساب می‌شود و مسیرت امروز جلوتر رفت.' : 'Every step counts, and your trail moved forward today.');
    return a + ' ' + b;
  }
  R.show = function ({ record, progress }) {
    const fa = I.lang() !== 'en', d = totals(record), root = doc.getElementById('view-camp');
    // round down, so 100% only appears when the journey really is complete
    const pct = progress.isComplete ? 100 : Math.floor(progress.percent * 10) / 10;
    const stat = (i, label, value) => `<div class="rp-glass rp-stat">${ICONS[i]}<span>${label}</span><b>${value}</b></div>`;
    root.innerHTML = `<div class="rp" dir="${fa ? 'rtl' : 'ltr'}">
      <div class="rp-hero"><img src="./assets/report-camp.webp" width="852" height="806" alt="">
        <i class="rp-glow fire"></i><i class="rp-glow lamp"></i>
        <i class="rp-spark"></i><i class="rp-spark s2"></i><i class="rp-spark s3"></i></div>
      <div class="rp-glass rp-card">
        <div class="rp-glass rp-main">${ICONS.clock}<div><span>${fa ? 'زمان تمرکز' : 'Focus time'}</span><b>${duration(d.focus, fa)}</b></div></div>
        <div class="rp-row">
          ${stat('cup', fa ? 'زمان استراحت' : 'Break time', duration(d.rest, fa))}
          ${stat('flag', fa ? 'پیشرفت سفر' : 'Journey', num(pct, fa) + (fa ? '٪' : '%'))}
          ${stat('check', fa ? 'جلسه کامل' : 'Sessions', num(d.count, fa))}
        </div>
        <p>${message(d, progress, fa)}</p>
      </div>
      <button id="c-continue" type="button">${fa ? 'ادامه' : 'Continue'}</button></div>`;
    root.querySelector('#c-continue').onclick = () => { if (R.onContinue) R.onContinue(); };
    root.querySelector('.rp').insertAdjacentHTML('beforeend', '<img class="rp-foot" src="./assets/report-foot.webp" width="852" height="250" alt="">');
    root.scrollTop = 0;
  };
  R.hide = function () {};
  g.FTCamp = R;
})(window);
