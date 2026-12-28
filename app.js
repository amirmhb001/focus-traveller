/* Focus Traveller - core. Sections: 1 Storage, 2 Core API. Neither touches the DOM.
   The screens live in ui.js, journey.js, scene.js and camp.js. */
(function (global) {
  'use strict';

  // ---------- 1. Storage ----------
  const KEY = 'focusTravellerData';
  const VERSION = 1;
  // Future upgrades: MIGRATIONS[1] = data => ({ ...data, version: 2 });
  const MIGRATIONS = {};
  const emptyData = () => ({ version: VERSION, projects: [], selectedProjectId: null, activeSession: null });

  // Always reads fresh, so a second tab can never write back stale state.
  // Throws instead of resetting when saved data is unreadable.
  function load() {
    const raw = global.localStorage.getItem(KEY);
    if (raw === null) return emptyData();
    let data;
    try { data = JSON.parse(raw); } catch (e) { throw new Error('Saved data is damaged. Nothing has been overwritten.'); }
    if (!data || !Array.isArray(data.projects)) throw new Error('Saved data has an unknown shape. Nothing has been overwritten.');
    if (data.version > VERSION) throw new Error('Data was saved by a newer version. Reload to update the app.');
    if (data.version < VERSION) {
      global.localStorage.setItem(KEY + '.backup.v' + data.version, raw);
      while (data.version < VERSION) {
        if (!MIGRATIONS[data.version]) throw new Error('No migration for data version ' + data.version);
        data = MIGRATIONS[data.version](data);
      }
      save(data);
    }
    return data;
  }
  function save(data) {
    try { global.localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { throw new Error('Could not save. Storage may be full or blocked.'); }
  }

  // ---------- 2. Core API ----------
  const listeners = new Set();
  const newId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  const copy = v => (v == null ? v : JSON.parse(JSON.stringify(v)));

  // One mutation = one atomic setItem.
  function mutate(fn) {
    const data = load();
    const result = fn(data);
    save(data);
    listeners.forEach(l => l());
    return copy(result);
  }
  function find(data, id) {
    const p = data.projects.find(x => x.id === id);
    if (!p) throw new Error('Project not found.');
    return p;
  }
  function cleanName(v) {
    const s = String(v == null ? '' : v).trim();
    if (!s) throw new Error('Enter a project name.');
    return s;
  }
  function cleanHours(v) {
    const n = Number(String(v).trim().replace(',', '.'));
    if (!Number.isFinite(n) || n <= 0) throw new Error('Target hours must be a positive number.');
    return n;
  }
  const setStatus = p => { p.status = p.totalFocusSeconds >= p.targetHours * 3600 ? 'completed' : 'active'; };

  function elapsedOf(s, now = Date.now()) {
    if (!s) return 0;
    const running = s.status === 'running' ? Math.max(0, now - s.segmentStartedAt) / 1000 : 0;
    return s.accumulatedSeconds + running;
  }

  // Task colours. A project without a valid colour is shown in neutral grey.
  const PALETTE = [['#a9c8f0','آبی','Blue'],['#b5dcae','سبز','Green'],['#c9b6ec','بنفش','Purple'],['#f4b8cf','صورتی','Pink'],['#f7df8f','زرد','Yellow'],['#f8c4a4','هلویی','Peach'],['#98d8d8','فیروزه‌ای','Turquoise'],['#c4ecd4','نعنایی','Mint'],['#ddd0f6','اسطوخودوسی','Lavender']];
  const isColor = c => PALETTE.some(x => x[0] === c);
  global.FTColors = Object.freeze({ list: PALETTE.slice(0, 7), of: p => (p && isColor(p.color) ? p.color : '#cfcac2') });

  const api = {
    getProjects: () => copy(load().projects),
    getProject: id => copy(load().projects.find(p => p.id === id) || null),
    getSelectedProject() {
      const d = load();
      return copy(d.projects.find(p => p.id === d.selectedProjectId) || null);
    },
    createProject({ name, description = '', targetHours, color }) {
      return mutate(d => {
        const p = {
          id: newId(), name: cleanName(name), description: String(description).trim(),
          targetHours: cleanHours(targetHours), totalFocusSeconds: 0, ...(isColor(color) ? { color } : {}),
          createdAt: new Date().toISOString(), sessions: [], status: 'active'
        };
        d.projects.push(p);
        d.selectedProjectId = p.id;
        return p;
      });
    },
    updateProject(id, changes) {
      return mutate(d => {
        const p = find(d, id);
        if ('name' in changes) p.name = cleanName(changes.name);
        if ('description' in changes) p.description = String(changes.description).trim();
        if ('targetHours' in changes) p.targetHours = cleanHours(changes.targetHours);
        if (isColor(changes.color)) p.color = changes.color;
        setStatus(p);
        return p;
      });
    },
    // The UI must confirm before calling this.
    deleteProject(id) {
      return mutate(d => {
        find(d, id);
        d.projects = d.projects.filter(p => p.id !== id);
        if (d.activeSession && d.activeSession.projectId === id) d.activeSession = null;
        if (d.selectedProjectId === id) d.selectedProjectId = d.projects.length ? d.projects[0].id : null;
        return true;
      });
    },
    // Journeys tab fields. Time, sessions and goal are never touched here.
    setMeta(id, meta) {
      return mutate(d => { const p = find(d, id); ['area', 'art', 'archived', 'areaArchived'].forEach(k => { if (k in meta) p[k] = meta[k]; }); return p; });
    },
    selectProject(id) {
      return mutate(d => { find(d, id); d.selectedProjectId = id; return id; });
    },
    startSession(projectId) {
      return mutate(d => {
        if (d.activeSession) throw new Error('Finish the current session first.');
        const p = find(d, projectId || d.selectedProjectId);
        const now = Date.now();
        d.activeSession = {
          id: newId(), projectId: p.id, startedAt: now,
          accumulatedSeconds: 0, segmentStartedAt: now, status: 'running'
        };
        return d.activeSession;
      });
    },
    pauseSession() {
      return mutate(d => {
        const s = d.activeSession;
        if (!s || s.status !== 'running') return s;
        (s.intervals = s.intervals || []).push([s.segmentStartedAt, Date.now()]);
        s.accumulatedSeconds = elapsedOf(s);
        s.segmentStartedAt = null;
        s.status = 'paused';
        return s;
      });
    },
    resumeSession() {
      return mutate(d => {
        const s = d.activeSession;
        if (!s || s.status !== 'paused') return s;
        s.segmentStartedAt = Date.now();
        s.status = 'running';
        return s;
      });
    },
    // options.sessionId guards against finishing a different session;
    // options.at is the moment the user tapped Finish.
    finishSession({ sessionId, at = Date.now() } = {}) {
      return mutate(d => {
        const s = d.activeSession;
        if (!s || (sessionId && s.id !== sessionId)) return null;
        const p = find(d, s.projectId);
        const seconds = Math.floor(elapsedOf(s, at));
        const record = { id: s.id, projectId: p.id, startedAt: s.startedAt, endedAt: at, durationSeconds: seconds };
        const iv = (s.intervals || []).concat(s.status === 'running' ? [[s.segmentStartedAt, at]] : []);
        // kept only when complete (a session paused before this update has gaps)
        if (Math.abs(iv.reduce((t, x) => t + x[1] - x[0], 0) / 1000 - seconds) < 2) record.intervals = iv;
        if (seconds > 0 && !p.sessions.some(x => x.id === s.id)) {
          p.sessions.push(record);
          p.totalFocusSeconds += seconds;
          setStatus(p);
        }
        d.activeSession = null;
        return record;
      });
    },
    getActiveSession: () => copy(load().activeSession),
    getTimerState() {
      const s = load().activeSession;
      return s ? s.status : 'idle';
    },
    getElapsedSeconds: () => Math.floor(elapsedOf(load().activeSession)),
    // Counts finished sessions only.
    getProjectProgress(id) {
      const p = find(load(), id);
      const targetSeconds = Math.round(p.targetHours * 3600);
      const completedSeconds = p.totalFocusSeconds;
      return {
        targetSeconds, completedSeconds,
        remainingSeconds: Math.max(0, targetSeconds - completedSeconds),
        percent: targetSeconds ? Math.min(100, completedSeconds / targetSeconds * 100) : 100,
        isComplete: completedSeconds >= targetSeconds
      };
    },
    getSessionHistory(id) {
      const d = load();
      const list = id ? find(d, id).sessions : d.projects.flatMap(p => p.sessions);
      return copy(list).sort((a, b) => b.endedAt - a.endedAt);
    },
    // id null = new manual record. The project total moves by the difference only.
    saveSession(projectId, id, { startedAt, durationSeconds, note = '' }) {
      return mutate(d => {
        const p = find(d, projectId), dur = Math.floor(durationSeconds);
        if (!Number.isFinite(startedAt) || !(dur > 0) || dur > 86400 || startedAt + dur * 1000 > Date.now()) throw new Error('invalid');
        let s = p.sessions.find(x => x.id === id);
        if (id && !s) throw new Error('Session not found.');
        const old = s ? s.durationSeconds : 0;
        if (!s) { s = { id: newId(), projectId: p.id, manual: true }; p.sessions.push(s); }
        if (s.startedAt !== startedAt || old !== dur) Object.assign(s, { startedAt, endedAt: startedAt + dur * 1000, durationSeconds: dur, intervals: [[startedAt, startedAt + dur * 1000]] });
        s.note = String(note).trim();
        p.totalFocusSeconds = Math.max(0, p.totalFocusSeconds + dur - old);
        setStatus(p); return s;
      });
    },
    deleteSession(projectId, id) {
      return mutate(d => {
        const p = find(d, projectId), s = p.sessions.find(x => x.id === id);
        if (!s) return false;
        p.sessions = p.sessions.filter(x => x !== s);
        p.totalFocusSeconds = Math.max(0, p.totalFocusSeconds - s.durationSeconds);
        setStatus(p); return true;
      });
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
  global.FocusTraveller = Object.freeze(api);

  // ---------- 3. Focus time per Tehran day (read-only; shared by History, Reports and the Camp report) ----------
  const DAY = 864e5;
  let tz = null;
  // Tehran wall-clock time of a moment, in ms (also right for the old daylight-saving dates)
  function wall(ms) {
    try {
      tz = tz || new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tehran', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
      const p = {}; tz.formatToParts(new Date(ms)).forEach(x => { p[x.type] = +x.value; });
      return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) + (ms % 1000 + 1000) % 1000;
    } catch (e) { return ms + 12600000; }
  }
  // Active stretches of one saved session, in wall-clock time. untimed = an old paused session whose pauses were never
  // recorded: its duration is kept on the start day and is not placed in any hour.
  function spans(s) {
    const dur = Math.floor(Number(s.durationSeconds)), end = Number(s.endedAt);
    let st = Number(s.startedAt);
    if (!st) st = end - dur * 1000;
    if (!(dur > 0) || !Number.isFinite(st)) return null;
    let iv = Array.isArray(s.intervals) && s.intervals.length
      // ignore intervals that no longer match the record (e.g. it was edited by an older version of the app)
      && s.intervals.every(x => x && x[1] >= x[0] && x[0] >= st - 2000 && !(x[1] > end + 2000))
      && Math.abs(s.intervals.reduce((t, x) => t + x[1] - x[0], 0) / 1000 - dur) < 2 ? s.intervals : null;
    if (!iv && Math.abs(end - st - dur * 1000) < 5000) iv = [[st, end]]; // never paused: start to end is exact
    return { dur, start: st, untimed: !iv, spans: (iv || [[st, st + dur * 1000]]).map(x => { const a = wall(x[0]); return [a, a + x[1] - x[0]]; }) };
  }
  // { dayNumber: whole seconds }. The parts always add up to the saved duration.
  function days(s) {
    const v = spans(s), out = {};
    if (!v) return out;
    const pieces = [];
    if (!v.untimed) v.spans.forEach(([a, b]) => {
      while (a < b) { const d = Math.floor(a / DAY), e = Math.min(b, (d + 1) * DAY); pieces.push([d, e - a]); a = e; }
    });
    const total = pieces.reduce((t, x) => t + x[1], 0);
    if (!total) { out[Math.floor(wall(v.start) / DAY)] = v.dur; return out; }
    let run = 0, given = 0;
    pieces.forEach(([d, ms]) => {
      run += ms;
      const sec = Math.floor(v.dur * run / total + 1e-6) - given;
      if (sec > 0) { out[d] = (out[d] || 0) + sec; given += sec; }
    });
    return out;
  }
  global.FTTime = Object.freeze({ wall, spans, days });
})(typeof window !== 'undefined' ? window : globalThis);
