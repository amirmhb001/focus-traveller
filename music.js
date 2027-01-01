/* Focus Traveller - music. Two looping tracks listed in assets/tracks.json: "home" (menu screens) and "tracks" (the Journey:
   breathing + Focus Scene). Playback uses Web Audio: ONE AudioContext and at most ONE playing source, so the two tracks can never
   overlap, and the loop is sample-accurate (a looping <audio> element leaves a gap on many phones).
   Preferences are separate and saved in focusTravellerSettings: homeMusicOn (Home) and musicOn (Journey).
   Browsers only allow sound after a tap, so the first tap anywhere starts whatever should be playing.
   It never touches the timer or the session data.   Public: window.FTMusic. */
(function (global) {
  'use strict';
  const S = global.FTSettings, doc = global.document;
  const BASE = './assets/';
  const AC = global.AudioContext || global.webkitAudioContext;
  const FADE = 0.06;                       // seconds; avoids a click when a track stops
  const HOME_SCREENS = ['dashboard', 'journeys', 'new-journey', 'journey', 'history', 'settings'];   // 'journey' is the Journey MAP
  let tracks = [], homeTrack = null, loaded = false;
  let ctx = null, voice = null;            // voice = the only playing source: { src, gain, ch, id, at, offset, start, len }
  let freeAt = 0;                          // audio-clock time at which the last stopped source is really silent
  let context = null;                      // 'home' | 'journey' | null (camp: silent)
  const buffers = {}, loading = {}, failedFile = {}, offsets = { home: 0, journey: 0 };
  const subs = new Set();
  const emit = () => subs.forEach(f => { try { f(); } catch (e) { /* ignore */ } });

  const okFile = x => x && typeof x.file === 'string' && /^[\w.-]+$/.test(x.file);
  function load() {
    return global.fetch(BASE + 'tracks.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null).then(d => {
      tracks = (d && Array.isArray(d.tracks) ? d.tracks : []).filter(x => okFile(x) && typeof x.id === 'string' && x.id)
        .map(x => ({ id: x.id, file: x.file, seconds: Number(x.seconds) || 0, name: x.name && typeof x.name === 'object' ? x.name : {} }));
      homeTrack = d && okFile(d.home) ? { id: 'home', file: d.home.file, seconds: Number(d.home.seconds) || 0 } : null;
      loaded = true; reconcile();
    });
  }
  const current = () => tracks.find(x => x.id === S.get('track')) || tracks[0] || null;   // the Journey track
  const trackFor = ch => (ch === 'home' ? homeTrack : current());
  const prefOn = ch => S.get(ch === 'home' ? 'homeMusicOn' : 'musicOn');
  const has = ch => loaded && !!AC && !!trackFor(ch);
  const failed = ch => { const t = trackFor(ch); return !!t && !!failedFile[t.file]; };
  const running = () => !!ctx && ctx.state === 'running';
  const hiddenHome = () => context === 'home' && doc.hidden;        // menu music does not keep playing behind other apps
  const wanted = () => (context && has(context) && prefOn(context) && !failed(context) && !hiddenHome() ? trackFor(context) : null);

  function ensureCtx() {
    if (!ctx && AC) {
      try {
        // iOS 17+: play like a media element (not silenced by the ring/silent switch).
        if (global.navigator.audioSession) global.navigator.audioSession.type = 'playback';
      } catch (e) { /* optional */ }
      try { ctx = new AC(); ctx.onstatechange = () => reconcile(); } catch (e) { ctx = null; }
    }
    return ctx;
  }
  function fetchBuffer(tr) {
    if (buffers[tr.file] || loading[tr.file] || failedFile[tr.file] || !ensureCtx()) return;
    if (tr === homeTrack && global.ftFirstScreen && !global.ftShown) return;   // Home music waits for the first screen
    loading[tr.file] = global.fetch(BASE + tr.file)
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
      .then(data => new Promise((res, rej) => ctx.decodeAudioData(data, res, rej)))
      .then(b => { buffers[tr.file] = b; }, () => { failedFile[tr.file] = true; })
      .then(() => { delete loading[tr.file]; reconcile(); });
  }
  function stopVoice() {
    if (!voice) return;
    const v = voice, now = ctx.currentTime; voice = null;
    offsets[v.ch] = (v.offset + Math.max(0, now - v.at)) % v.len;       // Home resumes where it left off
    let end = now;
    try {
      if (running()) { v.gain.gain.setValueAtTime(v.gain.gain.value, now); v.gain.gain.linearRampToValueAtTime(0, now + FADE); end = now + FADE; }
      v.src.stop(end);
    } catch (e) { /* already stopped */ }
    freeAt = end;
  }
  function startVoice(ch, tr) {
    const buffer = buffers[tr.file], src = ctx.createBufferSource(), gain = ctx.createGain();
    // Some browsers keep the MP3 encoder padding when decoding: then loop only the real 30 seconds.
    const extra = tr.seconds ? buffer.duration - tr.seconds : 0;
    const start = extra > 0.005 ? Math.min(1105 / 44100, extra) : 0, len = extra > 0.005 ? tr.seconds : buffer.duration;
    src.buffer = buffer; src.loop = true; src.loopStart = start; src.loopEnd = start + len;
    const at = Math.max(ctx.currentTime, freeAt), offset = offsets[ch] % len;
    gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(S.get('volume'), at + FADE);
    src.connect(gain); gain.connect(ctx.destination); src.start(at, start + offset);
    voice = { src, gain, ch, file: tr.file, at, offset, start, len };
  }
  // The single place that starts or stops sound: brings it in line with the screen and the saved preferences.
  function reconcile() {
    const tr = wanted();
    if (voice && (!tr || voice.ch !== context || voice.file !== tr.file)) stopVoice();
    if (tr) {
      if (!buffers[tr.file]) fetchBuffer(tr);
      else if (!voice && running()) startVoice(context, tr);           // never before the previous source has ended
      else if (voice) voice.gain.gain.setTargetAtTime(S.get('volume'), Math.max(ctx.currentTime, voice.at + FADE), 0.05);
    }
    emit();
  }
  // Call inside a tap: allows sound (autoplay rules, iOS interruptions).
  function unlock() {
    if (!wanted() || !ensureCtx()) return;
    if (ctx.state !== 'running') { const p = ctx.resume(); if (p && p.then) p.then(reconcile, () => {}); }
    reconcile();
  }
  function setContext(c) {
    if (c !== context && context === 'journey') offsets.journey = 0;
    const leavingJourney = context === 'journey' && c !== 'journey';
    context = c; reconcile();
    if (leavingJourney) offsets.journey = 0;                           // every new journey starts from the beginning
  }
  function state(ch) {
    if (!has(ch)) return 'na';
    if (!prefOn(ch)) return 'off';
    if (failed(ch)) return 'err';
    if (voice && voice.ch === ch && running()) return 'on';
    return ctx && !running() ? 'blocked' : 'wait';
  }
  function retry(ch) { const t = trackFor(ch); if (t) delete failedFile[t.file]; }
  // Tap on a music button: flips that screen's saved preference; if it is on but silent (blocked / failed), tries again.
  function toggleChannel(ch) {
    if (!has(ch)) return state(ch);
    const key = ch === 'home' ? 'homeMusicOn' : 'musicOn';
    if (prefOn(ch) && state(ch) !== 'on') { retry(ch); unlock(); reconcile(); return state(ch); }
    if (prefOn(ch)) { S.set({ [key]: false }); return 'off'; }
    retry(ch); S.set({ [key]: true }); unlock(); return 'on';
  }
  const FTMusic = {
    ready: () => loaded, tracks: () => tracks.slice(), current,
    available: () => has('journey'), failed: () => failed('journey'),
    uiState: () => state('journey'),                 // Focus Scene button and Settings
    homeState: () => state('home'),                  // Home button
    toggle: () => toggleChannel('journey'),
    toggleHome: () => toggleChannel('home'),
    screen(name) { setContext(HOME_SCREENS.indexOf(name) >= 0 ? 'home' : (name === 'breathe' || name === 'focus' ? 'journey' : null)); },
    // Call straight from the tap on "Go": the Journey starts inside the gesture so iOS allows it.
    primeFromGesture() { setContext('journey'); unlock(); },
    attach() { retry('journey'); setContext('journey'); },
    detach() { setContext(null); },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    _debug: () => ({ context, ctx: ctx ? ctx.state : 'none', playing: voice ? voice.ch : null, file: voice ? voice.file : null,
      loopStart: voice ? voice.src.loopStart : null, loopEnd: voice ? voice.src.loopEnd : null }),
    _ctx: () => ctx
  };
  // First tap anywhere unlocks sound. The music buttons are left out: their own click handler does it.
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(n => doc.addEventListener(n, e => {
    if (e.target && e.target.closest && e.target.closest('#f-music, #home-music')) return;
    if (!running()) unlock();
  }, true));
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden && ctx && !running()) { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } reconcile(); });
  S.subscribe(reconcile);
  load();
  if (global.ftFirstScreen) global.ftFirstScreen.then(reconcile);
  global.FTMusic = FTMusic;
})(window);
