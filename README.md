# Focus Traveller

A mobile-first focus timer with long-term hour goals. Plain HTML, CSS and JavaScript; data stays in your browser.

## Publish from an iPhone
1. On github.com in Safari, create a public repository.
2. Choose **Add file > Upload files**, select the four files and commit. They must sit in the repository root.
3. Open **Settings > Pages**, choose "Deploy from a branch", then `main` and `/ (root)`. Save.
4. After a minute or two, open `https://USERNAME.github.io/REPOSITORY/`.

## Good to know
- The timer is calculated from timestamps. iOS may suspend the page; the correct time is computed when you return.
- A running session keeps counting until you pause or finish it.
- Changing the device clock during a session changes the measured time.
- Safari and a Home Screen icon keep **separate** data. Pick one and stay with it.
- Data can be lost if you clear website data, and Safari may remove it after long periods without a visit. There is no backup yet.
- Private Browsing data is discarded when the tabs close.

## Handoff

### Architecture (`app.js`)
1. Storage: load, validate, migrate, save.
2. Core API: projects, timer state machine, progress. No DOM access.
3. UI: rendering and events, using only the public API.

State machine: `idle -> running <-> paused -> idle` (finish works from running or paused). Only one session exists at a time.

`elapsed = accumulatedSeconds + (now - segmentStartedAt) / 1000` while running.

### LocalStorage key `focusTravellerData`
    {
      version: 1,
      selectedProjectId: string | null,
      projects: [{
        id, name, description, targetHours, totalFocusSeconds,
        createdAt, status: "active" | "completed",
        sessions: [{ id, projectId, startedAt, endedAt, durationSeconds }]
      }],
      activeSession: null | {
        id, projectId, startedAt, accumulatedSeconds,
        segmentStartedAt: number | null, status: "running" | "paused"
      }
    }

Times are epoch milliseconds, except `createdAt` (ISO string). To change the shape, raise `VERSION` and add `MIGRATIONS[oldVersion]`. The old data is backed up first. Unreadable data is never overwritten.

### Public API (`window.FocusTraveller`)
- `getProjects()`, `getProject(id)`, `getSelectedProject()`
- `createProject({ name, description, targetHours })`
- `updateProject(id, changes)`, `deleteProject(id)` (confirm first), `selectProject(id)`
- `startSession(projectId?)`, `pauseSession()`, `resumeSession()`
- `finishSession({ sessionId?, at? })`
- `getActiveSession()`, `getTimerState()`, `getElapsedSeconds()`
- `getProjectProgress(id)`: `{ targetSeconds, completedSeconds, remainingSeconds, percent, isComplete }`
- `getSessionHistory(id?)`: newest first
- `subscribe(fn)`: called after changes made in this tab; returns an unsubscribe function

### Preserve
Keep the storage and core sections of `app.js`, the key name and the data shape. `index.html` and `style.css` may be extended; keep the element IDs the UI section uses.

### Task 2
- Put the mountain SVG, traveller and checkpoints in a new `journey.js`, loaded after `app.js`.
- Drive it from `getProjectProgress()` and `subscribe()`; also refresh on `pageshow`, `visibilitychange` and `storage`.
- Add the summit animation, dashboard, statistics, manifest, icons and service worker (relative paths).
- Consider export/import for backups.
