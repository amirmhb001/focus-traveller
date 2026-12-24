/* Pure three-way merge (no DOM, no network). Real conflicts are never decided here: they are listed for the user. */
(function (g) {
  'use strict';
  const EMPTY = { version: 1, projects: [], selectedProjectId: null, activeSession: null };
  const stable = v => String(JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, i) => (o[i] = x[i], o), {}) : x)));
  const same = (a, b) => stable(a) === stable(b);
  const map = a => new Map((a || []).map(x => [x.id, x]));
  const sum = p => (p.sessions || []).reduce((a, s) => a + s.durationSeconds, 0);
  const extra = p => (p ? p.totalFocusSeconds - sum(p) : undefined);   // time not backed by a session record
  const finishedIds = d => (d.projects || []).flatMap(p => p.sessions.map(s => s.id));

  function merge(base, local, remote, choices) {
    const b = base || EMPTY, conflicts = [];
    // Until answered, a conflict keeps the local value in the RESULT, but callers must not write anything.
    function pick(key, x, l, r, info) {
      if (same(l, r) || same(r, x)) return l;
      if (same(l, x)) return r;
      const id = key + '|' + stable(l) + '|' + stable(r), c = choices && choices[id];
      if (c) return c === 'remote' ? r : l;
      conflicts.push(Object.assign({ id, local: l, remote: r }, info));
      return l;
    }
    function fields(key, x, l, r, skip, name) {
      const out = {};
      new Set(Object.keys(l).concat(Object.keys(r))).forEach(k => {
        if (skip.indexOf(k) >= 0) return;
        const v = pick(key + '.' + k, x[k], l[k], r[k], { kind: 'field', name, field: k });
        if (v !== undefined) out[k] = v;
      });
      return out;
    }
    function list(x, l, r, both, one) {
      const X = map(x), L = map(l), R = map(r), out = [];
      new Set([...L.keys(), ...R.keys()]).forEach(id => {
        const a = X.get(id), y = L.get(id), z = R.get(id);
        const v = y && z ? both(a, y, z) : one(id, a, y, z);   // one side only: new item, deletion, or delete-vs-edit (asks)
        if (v) out.push(v);
      });
      return out;
    }
    function project(x, l, r) {
      const p = fields('p:' + l.id, x || {}, l, r, ['sessions', 'totalFocusSeconds', 'status', 'id'], l.name);
      p.id = l.id;
      const session = (a, y, z) => pick('s:' + (y || z).id, a, y, z, { kind: 'session', name: l.name });
      p.sessions = list(x && x.sessions, l.sessions, r.sessions, session, (id, a, y, z) => session(a, y, z));
      const e = pick('t:' + l.id, extra(x), extra(l), extra(r), { kind: 'field', name: l.name, field: 'totalFocusSeconds' });
      p.totalFocusSeconds = Math.max(0, e + sum(p));
      p.status = p.totalFocusSeconds >= p.targetHours * 3600 ? 'completed' : 'active';
      return p;
    }
    const d = { version: 1, projects: list(b.projects, local.projects, remote.projects, project,
      (id, a, y, z) => pick('p:' + id, a, y, z, { kind: 'project', name: (y || z).name })) };
    const has = id => d.projects.some(p => p.id === id);
    // Only a view pointer, not user content: no question asked.
    const sel = same(local.selectedProjectId, b.selectedProjectId) ? remote.selectedProjectId : local.selectedProjectId;
    d.selectedProjectId = has(sel) ? sel : (d.projects[0] ? d.projects[0].id : null);
    // A session saved to history on either side is over for good, even if another device still shows it running.
    const done = new Set(finishedIds(local).concat(finishedIds(remote)));
    const live = a => (a && !done.has(a.id) ? a : null);
    const a = pick('active', live(b.activeSession), live(local.activeSession), live(remote.activeSession), { kind: 'active', name: '' });
    d.activeSession = a && has(a.projectId) ? a : null;
    return { data: d, conflicts };
  }

  function mergeSettings(base, local, remote, choices) {
    const out = {}, conflicts = [], x = base || {};
    new Set(Object.keys(local).concat(Object.keys(remote))).forEach(k => {
      const l = local[k], r = remote[k];
      let v = l;
      if (l === undefined || same(l, x[k])) v = r === undefined ? l : r;
      else if (r !== undefined && !same(l, r) && !same(r, x[k])) {
        const id = 'set.' + k + '|' + stable(l) + '|' + stable(r), c = choices && choices[id];
        if (c) v = c === 'remote' ? r : l; else conflicts.push({ id, kind: 'setting', name: '', field: k, local: l, remote: r });
      }
      out[k] = v;
    });
    return { data: out, conflicts };
  }

  // Would replacing `old` by `next` lose anything? If so the caller takes a backup first.
  function lossy(old, next) {
    if (!old || !old.projects) return false;
    const P = map(next.projects), done = new Set(finishedIds(next));
    const a = old.activeSession, n = next.activeSession;
    if (a && !done.has(a.id) && !(n && n.id === a.id)) return true;
    return old.projects.some(p => {
      const q = P.get(p.id); if (!q) return true;
      const S = map(q.sessions);
      return ['name', 'description', 'targetHours', 'color'].some(k => !same(p[k], q[k])) || extra(p) !== extra(q) || p.sessions.some(s => !same(s, S.get(s.id)));
    });
  }
  g.FTMerge = { EMPTY, merge, mergeSettings, lossy, same, stable };
  if (typeof module !== 'undefined') module.exports = g.FTMerge;
})(typeof window !== 'undefined' ? window : globalThis);
