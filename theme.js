/* Light / Dark / System: sets html[data-theme] only. Artwork and scene code are not touched. */
(function () {
  const root = document.documentElement, mq = matchMedia('(prefers-color-scheme: dark)');
  const mode = () => { if (window.FTSettings) return FTSettings.get('theme'); try { return JSON.parse(localStorage.getItem('focusTravellerSettings')).theme; } catch (e) { return 'light'; } };
  const apply = () => { const m = mode(); root.dataset.theme = m === 'dark' || (m === 'system' && mq.matches) ? 'dark' : 'light'; };
  apply(); mq.addEventListener('change', apply); addEventListener('storage', apply);
  addEventListener('DOMContentLoaded', () => { if (window.FTSettings) FTSettings.subscribe(apply); apply(); });
})();
