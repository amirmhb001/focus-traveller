/* Home quotes. All are paraphrased ideas, not verbatim quotations. */
(function () {
  const Q = [
    ['James Clear','جیمز کلیر','Atomic Habits','Your systems, more than your goals, shape where you end up.','بیشتر از هدف‌ها، روش‌های روزانه‌ات مقصدت را می‌سازند.'],
    ['BJ Fogg','بی‌جی فاگ','Tiny Habits','Make the first step tiny, then let it grow.','قدم اول را خیلی کوچک کن و بگذار رشد کند.'],
    ['Stephen Guise','استیون گایز','Mini Habits','Choose a step so small that it is hard to say no.','قدمی آن‌قدر کوچک بردار که نه گفتن به آن سخت باشد.'],
    ['Malcolm Gladwell','مالکوم گلدول','Outliers','Mastery grows from long practice and the chance to do it.','مهارت از تمرین طولانی و فرصتِ تمرین کردن رشد می‌کند.'],
    ['James Clear','جیمز کلیر','Atomic Habits','Each small action is a vote for who you want to become.','هر کار کوچک، رأیی است به کسی که می‌خواهی بشوی.'],
    ['BJ Fogg','بی‌جی فاگ','Tiny Habits','Celebrate a small win right away; good feelings help habits stick.','پیروزی کوچک را همان لحظه جشن بگیر؛ حس خوب عادت را ماندگار می‌کند.']
  ];
  const box = document.getElementById('home-quote'), still = matchMedia('(prefers-reduced-motion: reduce)');
  let i = Math.floor(Math.random() * Q.length);
  function draw() {
    const q = Q[i];
    box.innerHTML = [['en', q[3], 'An idea from ' + q[0] + ', ' + q[2]], ['fa', q[4], 'برداشتی از ایده‌ی ' + q[1]]]
      .map(x => `<span data-l="${x[0]}" lang="${x[0]}" dir="${x[0] === 'fa' ? 'rtl' : 'ltr'}">${x[1]}<small>${x[2]}</small></span>`).join('');
  }
  let busy = false, timer = 0;
  // A tap restarts the 9 second countdown, so a chosen quote is never replaced a moment later.
  function arm() { clearInterval(timer); timer = setInterval(() => { if (!document.hidden && !still.matches && box.offsetParent) next(); }, 9000); }
  function next() {
    if (busy) return;
    busy = true; box.classList.add('out');
    setTimeout(() => { i = (i + 1) % Q.length; draw(); box.classList.remove('out'); busy = false; }, still.matches ? 0 : 450);
  }
  draw(); arm(); box.addEventListener('click', () => { arm(); next(); });
})();
