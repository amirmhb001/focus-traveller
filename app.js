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

  const api = {
    getProjects: () => copy(load().projects),
    getProject: id => copy(load().projects.find(p => p.id === id) || null),
    getSelectedProject() {
      const d = load();
      return copy(d.projects.find(p => p.id === d.selectedProjectId) || null);
    },
    createProject({ name, description = '', targetHours }) {
      return mutate(d => {
        const p = {
          id: newId(), name: cleanName(name), description: String(description).trim(),
          targetHours: cleanHours(targetHours), totalFocusSeconds: 0,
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
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
  global.FocusTraveller = Object.freeze(api);
})(typeof window !== 'undefined' ? window : globalThis);
