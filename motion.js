/* Focus Traveller - motion system. Visual only: never delays navigation, never touches data, timer or audio. */
(function (g) {
  'use strict';
  const d = g.document, mq = g.matchMedia('(prefers-reduced-motion: reduce)'), root = d.documentElement;
  const DEPTH = { dashboard: 0, history: 1, settings: 1, journeys: 1, 'new-journey': 1, journey: 2, breathe: 2, focus: 3, camp: 4 };
  const VEIL = { journey: 'enter', focus: 'immerse', camp: 'arrive' };
  let veil = null;
  let leaving = null, timer = 0;
  function settle() {
    g.clearTimeout(timer);
    if (!leaving) return;
    const el = leaving; leaving = null;
    el.classList.remove('ftm-leaving'); el.style.top = ''; el.removeAttribute('inert');
    if (el.id !== 'view-' + d.body.dataset.view) el.hidden = true;
  }
  // The old screen stays on top, untouchable, while it fades. Must run before the page scrolls.
  function exit(el) {
    if (!el) return;
    el.style.top = -g.scrollY + 'px'; el.classList.add('ftm-leaving'); el.setAttribute('inert', '');
    el.hidden = false; leaving = el; timer = g.setTimeout(settle, 260);
  }
  // History date picker: open and close.
  const folding = new WeakMap();
  function fold(el, closeOnly) {
    const running = folding.get(el);
    if (running) { if (!closeOnly) { folding.delete(el); running.cancel(); } return; }
    if (el.hidden) { if (!closeOnly) el.hidden = false; return; }
    if (mq.matches || !el.animate) { el.hidden = true; return; }
    const a = el.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 -8px' }], { duration: 160, easing: 'ease-in', fill: 'forwards' });
    folding.set(el, a);
    a.onfinish = () => { el.hidden = true; folding.delete(el); a.cancel(); };
  }
  const openPick = () => d.querySelector('dialog.hx-dlg[open] .hx-picks:not([hidden])');
  d.addEventListener('click', e => {
    const p = openPick();
    if (p && !(e.target.closest && e.target.closest('.hx-picks,.hx-date'))) fold(p, true);
  });
  d.addEventListener('keydown', e => {
    const p = e.key === 'Escape' && openPick();
    if (p) { e.preventDefault(); fold(p, true); }
  }, true);
  // History tabs: the content is redrawn by pages.js first (bubbling order), then eased in.
  d.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.hx-tabs button, .hx-mode button, #h-all');
    if (!b || mq.matches) return;
    const i = b.parentNode ? Array.prototype.indexOf.call(b.parentNode.children, b) : 0;
    const kind = b.closest('.hx-mode') ? 'mode' : 'period';
    const list = d.querySelectorAll(kind === 'mode' ? '.hx-charts > :not(h3):not(.hx-mode)' : '.hx-list > *');
    list.forEach(n => n.animate && n.animate([{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }], { duration: 280, easing: 'cubic-bezier(.22,.8,.3,1)' }));
    const on = d.querySelector((kind === 'mode' ? '.hx-mode' : '.hx-tabs') + ' [aria-pressed="true"]');
    if (on && i >= 0 && on.animate) on.animate([{ scale: .96 }, { scale: 1 }], { duration: 240, easing: 'ease-out' });
  });
  function clear() { settle(); if (veil) veil.remove(); veil = null; }
  function go(from, to) {
    clear();
    d.querySelectorAll('dialog.hx-dlg[open]').forEach(x => x.close()); // Back closes the History dialog
    if (!from || mq.matches) { delete d.body.dataset.motion; return; }
    const back = to !== 'camp' && DEPTH[to] < DEPTH[from];
    d.body.dataset.motion = back ? 'back' : 'forward';
    exit(d.getElementById('view-' + from));
    const kind = back ? (to === 'dashboard' ? 'home' : null) : (from === 'breathe' ? null : VEIL[to]);
    if (!kind) return;
    const v = veil = d.createElement('div');
    v.className = 'ftm-veil ftm-' + kind; v.setAttribute('aria-hidden', 'true');
    d.body.append(v);
    const done = () => { v.remove(); if (veil === v) veil = null; };
    v.addEventListener('animationend', done); g.setTimeout(done, 1200);
  }
  // Closing popups: the real one is removed at once; an inert copy fades away.
  function dismiss(node) {
    if (!node || mq.matches) return;
    const copy = node.cloneNode(true), a = node.querySelectorAll('input,textarea'), b = copy.querySelectorAll('input,textarea');
    a.forEach((x, i) => { if (x.type !== 'file') b[i].value = x.value; });
    copy.querySelectorAll('[id],[name]').forEach(x => { x.removeAttribute('id'); x.removeAttribute('name'); });
    const ghost = d.createElement('div');
    ghost.className = 'ftm-ghost'; ghost.setAttribute('aria-hidden', 'true'); ghost.setAttribute('inert', ''); ghost.append(copy);
    d.body.append(ghost); g.setTimeout(() => ghost.remove(), 240);
  }
  // Press and release, using the separate `scale` property so existing transforms stay intact.
  let held = null;
  function release() {
    if (!held) return;
    const { el, anim, s } = held; held = null; anim.cancel();
    el.animate([{ scale: s }, { scale: 1 }], { duration: 260, easing: 'cubic-bezier(.22,.8,.3,1)' });
  }
  d.addEventListener('pointerdown', e => {
    release();
    const el = e.target.closest && e.target.closest('button,[role="button"],summary');
    if (!el || el.disabled || mq.matches || !el.animate) return;
    const s = el.offsetWidth > 220 ? .985 : .955;
    held = { el, s, anim: el.animate([{ scale: 1 }, { scale: s }], { duration: 110, easing: 'ease-out', fill: 'forwards' }) };
  }, { passive: true });
  ['pointerup', 'pointercancel', 'dragstart', 'blur'].forEach(n => g.addEventListener(n, release, true));
  root.classList.add('ftm');
  g.FTMotion = Object.freeze({ go, dismiss, fold });
})(window);
