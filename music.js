/* Focus Traveller - focus music. Tracks are listed in assets/tracks.json (empty until a licensed file is added),
   so the app never points at a file that does not exist. Playback is ONE looping <audio> element that is only started
   from a user gesture (iOS Safari / autoplay rules); changing the track just changes its src, so the gesture permission
   is kept. The state shown in the UI always comes from what the audio element really does. It never touches the timer
   or the session data.   Public: window.FTMusic. */
(function (global) {
  'use strict';
  const S = global.FTSettings;
  const BASE = './assets/';
  let tracks = [], loaded = false, audio = null;
  let status = 'idle';          // idle | playing | blocked  (what the audio element is really doing)
  let failedId = null;          // id of the track whose file could not be played; cleared on a new try or another track
  let attached = false;         // true while the Focus Scene is on screen
  const subs = new Set();
  const emit = () => subs.forEach(f => { try { f(); } catch (e) { /* ignore */ } });

  function cleanList(data) {
    const list = data && Array.isArray(data.tracks) ? data.tracks : [];
    return list.filter(x => x && typeof x.id === 'string' && x.id && typeof x.file === 'string' && /^[\w.-]+$/.test(x.file))
      .map(x => ({ id: x.id, file: x.file, name: x.name && typeof x.name === 'object' ? x.name : {} }));
  }
  function load() {
    return global.fetch(BASE + 'tracks.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null)
      .then(d => { tracks = cleanList(d); }).then(() => { loaded = true; emit(); });
  }
  // The saved track, or the first one when nothing (or a track that no longer exists) is saved.
  const current = () => tracks.find(x => x.id === S.get('track')) || tracks[0] || null;
  const available = () => loaded && !!current();                 // there is a real file entry to play
  const failed = () => { const c = current(); return !!c && failedId === c.id; };
  const wantsMusic = () => S.get('musicOn') && available();

  // One element for the whole life of the page. A new track only changes its src.
  function ensureAudio() {
    const tr = current(); if (!tr) return null;
    if (!audio) {
      const a = new global.Audio();
      a.loop = true; a.preload = 'auto'; a.setAttribute('playsinline', '');
      a.addEventListener('playing', () => { status = 'playing'; emit(); });
      a.addEventListener('pause', () => { if (status === 'playing') { status = 'idle'; emit(); } });
      a.addEventListener('error', () => { failedId = a.dataset.id || null; status = 'idle'; emit(); });
      audio = a;
    }
    if (audio.dataset.id !== tr.id) {
      try { audio.pause(); } catch (e) { /* ignore */ }
      audio.dataset.id = tr.id; audio.src = BASE + tr.file; status = 'idle';
    }
    audio.volume = S.get('volume'); // iOS ignores this and plays at system volume
    return audio;
  }
  // Gives a file that failed one more try. A changed query string skips a "not found" the browser remembered for a few minutes
  // (the service worker ignores the query, so offline playback is not affected).
  function retry() {
    const tr = current(); if (!tr || failedId !== tr.id) return;
    failedId = null;
    if (audio && audio.dataset.id === tr.id) audio.src = BASE + tr.file + '?r=' + Date.now();
  }
  // Must be called from a tap/click handler the first time (or it ends up as status "blocked").
  function play() {
    if (!wantsMusic() || failed()) return Promise.resolve(false);
    const a = ensureAudio(); if (!a) return Promise.resolve(false);
    const id = a.dataset.id;
    let p; try { p = a.play(); } catch (e) { p = Promise.reject(e); }
    return Promise.resolve(p).then(() => true, e => {
      if (!audio || audio.dataset.id !== id) return false;   // the track changed meanwhile: not this one's business
      if (e && e.name === 'AbortError') return false;
      if (e && e.name === 'NotAllowedError') status = 'blocked'; else failedId = id;
      emit(); return false;
    });
  }
  function stop() {
    if (audio) { try { audio.pause(); } catch (e) { /* ignore */ } if (status === 'playing') status = 'idle'; }
    emit();
  }
  // What the Focus Scene icon should show. "on" only when sound is really playing.
  function uiState() {
    if (!available()) return 'na';
    if (!S.get('musicOn')) return 'off';
    if (failed()) return 'err';
    return status === 'playing' ? 'on' : (status === 'blocked' ? 'blocked' : 'wait');
  }
  // Brings the audio in line with the saved settings. Settings can change in another tab, so it never relies on "what changed".
  function reconcile() {
    if (!S.get('musicOn')) stop();
    else if (attached && wantsMusic() && !failed()) {
      const tr = current(), changed = audio && tr && audio.dataset.id !== tr.id;
      if (changed || status !== 'playing') play();
    }
    if (audio) audio.volume = S.get('volume');
    emit();
  }
  const FTMusic = {
    ready: () => loaded, tracks: () => tracks.slice(), current, available, failed, uiState,
    // Call straight from the tap on "Go": starts the music inside the gesture so iOS allows it.
    primeFromGesture() { if (wantsMusic()) play(); },
    // Entering the Focus Scene always gives the file a fresh try, also after an earlier error.
    attach() { attached = true; retry(); if (wantsMusic() && status !== 'playing') play(); else emit(); },
    detach() { attached = false; stop(); },
    // Tap on the icon (a gesture): flips the saved preference; never touches the session.
    toggle() {
      if (!available()) return uiState();
      if (S.get('musicOn') && status !== 'playing') { retry(); play(); emit(); return 'on'; }   // not playing yet / blocked / failed: try again
      if (S.get('musicOn')) { S.set({ musicOn: false }); stop(); return 'off'; }
      retry(); S.set({ musicOn: true }); play(); return 'on';
    },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    _audio: () => audio
  };
  S.subscribe(reconcile);
  load();
  global.FTMusic = FTMusic;
})(window);
