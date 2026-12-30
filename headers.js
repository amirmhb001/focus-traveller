/* Animated watercolor headers. Birds reuse the Home sky classes from home-sky.css. */
(function (g) {
  'use strict';
  const d = g.document;
  const birds = [[30,6,4.2,14,31,9,1.5,3],[46,3,3,12,37,11,1.75,14],[55,10,3.6,-16,34,10,1.6,8]].map(([x, y, s, dx, t, u, f, dl]) =>
    `<span class="hs-p" style="left:${x}cqw;top:${y}cqw;width:${s}cqw;--dx:${dx}cqw;animation-duration:${t}s;animation-delay:-${dl}s"><span class="hs-a" style="animation-duration:${u}s;animation-delay:-${dl / 2}s"><svg viewBox="-20 -12 40 24" style="--f:${f}s;--d:-${dl / 7}s"><path class="l" d="M0 0Q-7-7-18-3Q-8-3 0 3Z"/><path class="r" d="M0 0Q7-7 18-3Q8-3 0 3Z"/></svg></span></span>`).join('');
  function scene(name) {
    const e = d.createElement('div'); e.className = 'hd ' + name; e.setAttribute('aria-hidden', 'true');
    e.innerHTML = `<div class="hd-stage" style="background-image:url(assets/hd-${name}.webp)">
      <i class="hd-cloud a"></i><i class="hd-cloud b"></i><i class="hd-mist a"></i><i class="hd-mist b"></i>
      ${[0, 1, 2].map(k => `<img class="hd-sway s${k}" src="assets/hd-${name}-${k}.webp" alt="">`).join('')}
      <i class="hd-fade"></i>
      <img class="hd-boy" src="assets/hd-boy.webp" alt=""><div class="hs-birds">${birds}</div></div>`;
    return e;
  }
  function init() {
    d.querySelector('.jn-hero').prepend(scene('journeys'));
    const head = d.querySelector('#view-reports .rp-head'), title = d.createElement('h2'), today = d.createElement('button');
    title.className = 'hd-title'; today.type = 'button'; today.className = 'hd-btn';
    today.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.5-5.8L4 8.5M4 4v4.5h4.5M12 8v4l3 2"/></svg>';
    today.addEventListener('click', () => g.FTReports.show());
    head.prepend(scene('history')); head.append(title, today);
    const label = () => { const fa = g.FTI18n.lang() === 'fa'; title.textContent = fa ? 'تاریخچه سفر' : 'Journey History'; today.setAttribute('aria-label', fa ? 'امروز' : 'Today'); };
    g.FTI18n.onChange(label); label();
  }
  g.FTHeaders = { init };
})(window);
