/* Summit celebration: shown only when a finished session takes a journey across its target. */
(function (g) {
  function show(name) {
    if (document.querySelector('.summit-win')) return;
    const fa = document.documentElement.lang === 'fa', back = document.activeElement;
    const w = document.createElement('div');
    w.className = 'summit-win'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'sw-title');
    const bits = Array.from({ length: 36 }, (_, n) => `<i style="left:${(n * 37) % 100}%;animation-delay:${(n % 12) * .4}s;animation-duration:${4 + n % 5}s"></i>`).join('');
    w.innerHTML = `<div class="sw-rays"></div><div class="sw-bits" aria-hidden="true">${bits}</div>
      <div class="sw-card" dir="${fa ? 'rtl' : 'ltr'}">
      <div class="sw-art"><img src="./assets/journey-mountain.webp" alt=""></div>
      <h2 id="sw-title">${fa ? 'مبارک! قله را فتح کردی' : 'You reached the summit!'}</h2>
      <p class="sw-name"></p>
      <p>${fa ? 'هر قدمی که برداشتی تو را به اینجا رساند. به خودت افتخار کن.' : 'Every step you took brought you here. Be proud of yourself.'}</p>
      <button type="button">${fa ? 'رفتن به کمپ' : 'Continue to camp'}</button></div>`;
    w.querySelector('.sw-name').textContent = name;
    const close = () => { w.remove(); removeEventListener('keydown', key); removeEventListener('hashchange', close); if (back && back.focus) back.focus(); };
    const key = e => { if (e.key === 'Escape') close(); if (e.key === 'Tab') { e.preventDefault(); w.querySelector('button').focus(); } };
    w.querySelector('button').onclick = close;
    addEventListener('keydown', key);
    document.body.append(w); w.querySelector('button').focus();
    setTimeout(() => addEventListener('hashchange', close), 500);
  }
  g.FTSummit = { show };
})(window);
