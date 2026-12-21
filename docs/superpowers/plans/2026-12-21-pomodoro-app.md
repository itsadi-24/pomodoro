# Pomodoro App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser-only Next.js Pomodoro app with custom durations, per-day session tracking, week/month stats, streaks + daily goal, a mixed file/YouTube music playlist, and customisable looks.

**Architecture:** One client-rendered page. Pure logic (timer math, stats, streaks, backup merge) lives in `src/lib/` and is unit-tested. State lives in Zustand stores (`src/stores/`): settings persisted to localStorage, sessions/audio/photos in IndexedDB via Dexie. UI components in `src/components/` read stores.

**Tech Stack:** Next.js 16 (App Router, TS), Tailwind CSS v4, Zustand, Dexie, lucide-react, Vitest + fake-indexeddb + @testing-library/react (jsdom).

**Spec:** `docs/superpowers/specs/2026-12-21-pomodoro-app-design.md`

## Global Constraints

- Node 22 (`.nvmrc`); every npm command runs after `source ~/.nvm/nvm.sh && nvm use`.
- No server, no accounts; nothing leaves the browser except YouTube embeds.
- No third-party images/art; scenes drawn in code, chimes synthesized with Web Audio.
- Defaults: focus 25, short 5, long 15 min; long break every 4; durations 1–180 min; interval 2–10; daily goal 120 min; auto-starts off; accent violet.
- Sessions under 60 s of running time are not recorded; a session belongs to the local day it started.
- Streak day = ≥1 completed focus OR ≥15 focus minutes; today not counting doesn't break the streak.
- Week starts Monday.
- Repo is local only — never add a remote or push.

## Review Focus

1. Tab hidden / laptop asleep for the whole session → on return the session is logged as completed at `endsAt`, with `focusedSec = plannedSec` (Task 4 test `catchUp`).
2. Session spanning midnight → counted on the start day (Task 2 test `bucketsByStartDay`).
3. DST change week → day keys still consecutive, streak unbroken (Task 2 test `streakAcrossDst`).
4. Importing the same backup twice with Merge → no duplicate sessions (Task 3 test `mergeIsIdempotent`).
5. Corrupt / non-backup JSON chosen for import → clear error, nothing changed (Task 3 test `rejectsInvalidBackup`).

---

### Task 1: Scaffold

**Files:** Create the Next.js app in `/Users/adi/Desktop/Personal/pomodoro` (existing `docs/`, `.nvmrc` kept), `vitest.config.ts`, `src/test/setup.ts`.

- [ ] **Step 1:** Scaffold into a temp dir and move in: `npx create-next-app@latest app-tmp --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --no-turbopack --yes`, then move contents (incl. dotfiles, not `.git`) into the project root.
- [ ] **Step 2:** `npm i zustand dexie lucide-react` and `npm i -D vitest @vitejs/plugin-react jsdom fake-indexeddb @testing-library/react`.
- [ ] **Step 3:** `vitest.config.ts`: jsdom env, `@` alias → `src`, setup file imports `fake-indexeddb/auto`. Add `"test": "vitest run"` script.
- [ ] **Step 4:** Replace `src/app/page.tsx` with a placeholder "Pomodoro"; set `<title>Pomodoro</title>` in layout.
- [ ] **Step 5:** Verify: `npm run build` succeeds; `npm test` runs (0 tests OK with `--passWithNoTests`).
- [ ] **Step 6:** Commit "Scaffold Next.js app".

### Task 2: Core logic (timer, days, stats, streaks)

**Files:** Create `src/lib/types.ts`, `src/lib/timer.ts`, `src/lib/days.ts`, `src/lib/stats.ts`, `src/lib/streak.ts`; tests alongside as `*.test.ts`.

**Interfaces (Produces):**
```ts
// types.ts
type Mode = 'focus' | 'short' | 'long';
interface SessionRecord { id: string; mode: Mode; startedAt: number; endedAt: number; plannedSec: number; focusedSec: number; completed: boolean }
interface Durations { focus: number; short: number; long: number } // minutes
// timer.ts
nextMode(current: Mode, completedFocusToday: number, longEvery: number): Mode
remainingSec(state: { status: 'idle'|'running'|'paused'; endsAt: number|null; remainingAtPause: number; plannedSec: number }, now: number): number
formatClock(sec: number): string            // 1502 -> "25:02", 3600 -> "60:00"
// days.ts
dayKey(ts: number): string                  // local "YYYY-MM-DD"
addDays(key: string, n: number): string
monthGrid(year: number, month0: number): string[][]   // weeks Mon..Sun, padded with neighbour-month keys
// stats.ts
interface DayStats { key: string; focusSec: number; stoppedFocusSec: number; focusSessions: number; shortBreaks: number; longBreaks: number }
statsByDay(sessions: SessionRecord[]): Map<string, DayStats>
summarize(byDay: Map<string, DayStats>, keys: string[]): DayStats & { days: number; avgFocusSec: number; bestDay: string|null }
// streak.ts
dayCounts(d: DayStats | undefined): boolean // ≥1 focusSessions || focusSec ≥ 900
currentStreak(byDay: Map<string, DayStats>, todayKey: string): number
bestStreak(byDay: Map<string, DayStats>): number
```

- [ ] **Step 1: Write failing tests**
  - `nextMode`: focus with completedFocusToday=4,longEvery=4 → 'long'; =3 → 'short'; 'short'/'long' → 'focus'.
  - `remainingSec`: running endsAt=now+90_000 → 90; paused remainingAtPause=42 → 42; idle plannedSec=1500 → 1500; running past endsAt → 0.
  - `formatClock`: 1502→"25:02", 59→"00:59", 0→"00:00".
  - `bucketsByStartDay`: focus session started 23:50 local, ended 00:15 next day → counted on start day key.
  - `statsByDay`: completed focus adds to focusSessions+focusSec; uncompleted focus adds to focusSec and stoppedFocusSec, not focusSessions; completed short/long increment breaks.
  - `monthGrid(2026, 11)` (Dec 2026): first row starts "2026-11-30", every row length 7, contains "2026-12-31".
  - `streak`: days today/yesterday/2-ago counting → 3; today empty, yesterday+2-ago counting → 2; gap → resets; day with 0 sessions but 900 s focus counts; 899 s doesn't. `bestStreak` finds longest run in history.
  - `streakAcrossDst`: consecutive day keys across 2026-03-29 (EU DST) / 2026-03-08 (US DST) → `addDays` gives consecutive keys; streak 3.
- [ ] **Step 2:** `npm test` → FAIL (modules missing).
- [ ] **Step 3:** Implement. `addDays` works on `Date(y,m,d+n)` (calendar arithmetic, not ms) so DST can't skip days. `remainingSec` rounds up (`Math.ceil`) so the display shows 25:00 at start.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit "Add timer, stats and streak logic".

### Task 3: Storage and backup

**Files:** Create `src/lib/db.ts`, `src/stores/settings.ts`, `src/lib/backup.ts`, `src/lib/backup.test.ts`.

**Interfaces (Produces):**
```ts
// db.ts (Dexie 'pomodoro')
interface Track { id: string; kind: 'file'|'youtube'; title: string; order: number; blob?: Blob; youtube?: { videoId?: string; playlistId?: string } }
interface Photo { id: string; name: string; blob: Blob; addedAt: number }
db.sessions: Table<SessionRecord, string>   // indexes: id, startedAt
db.tracks: Table<Track, string>             // indexes: id, order
db.photos: Table<Photo, string>
addSession(r: SessionRecord): Promise<void>
// settings.ts — zustand persist, key 'pomodoro-settings'
interface Settings {
  durations: Durations; longEvery: number; autoStartBreaks: boolean; autoStartFocus: boolean;
  chime: 'bell'|'soft'|'digital'|'off'; chimeVolume: number; notifications: boolean; dailyGoalMin: number;
  pauseMusicOnBreak: boolean; scene: 'night'|'sunset'|'rain'|'forest'|'aurora'|'photo'; photoId: string|null;
  accent: 'blue'|'violet'|'teal'|'lime'|'coral'|'amber'; timerStyle: 'ring'|'numbers'; ambient: 'off'|'motes'|'stars'; dim: number /*0–0.8*/
}
useSettings: store with Settings + set<K>(key: K, value: Settings[K]) + replaceAll(s: Settings) + DEFAULT_SETTINGS
// backup.ts
interface Backup { app: 'pomodoro'; version: 1; exportedAt: number; settings: Settings; sessions: SessionRecord[]; youtubeTracks: Omit<Track,'blob'>[] }
buildBackup(): Promise<Backup>
parseBackup(text: string): Backup            // throws Error('Not a Pomodoro backup file') on invalid
previewBackup(b: Backup): { sessions: number; from: string|null; to: string|null }
applyBackup(b: Backup, mode: 'merge'|'replace'): Promise<void>
```

- [ ] **Step 1: Write failing tests** (fake-indexeddb, clear tables in `beforeEach`):
  - `roundTrip`: add 3 sessions + 1 YouTube track + 1 file track → `buildBackup` has 3 sessions, 1 youtubeTrack, no blobs.
  - `mergeIsIdempotent`: apply same backup with 'merge' twice → `db.sessions.count()` equals backup size.
  - `replaceClears`: existing session not in backup is gone after 'replace'; file tracks are kept on replace.
  - `rejectsInvalidBackup`: `parseBackup('{}')`, `parseBackup('not json')`, and an `app:'other'` object each throw "Not a Pomodoro backup file".
  - `previewBackup` gives count and from/to day keys.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Settings merge on import: `{...DEFAULT_SETTINGS, ...b.settings}` so older backups missing keys still load.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit "Add IndexedDB storage, settings store, backup".

### Task 4: Timer engine and main screen

**Files:** Create `src/stores/timer.ts`, `src/stores/timer.test.ts`, `src/lib/chime.ts`, `src/lib/notify.ts`, `src/components/TimerDisplay.tsx`, `src/components/ModeTabs.tsx`, `src/components/ControlBar.tsx`, `src/components/Sidebar.tsx`, `src/components/Panel.tsx`, `src/hooks/useTicker.ts`, `src/hooks/useShortcuts.ts`; modify `src/app/page.tsx`, `src/app/globals.css`.

**Interfaces:**
- Consumes: Task 2 (`nextMode`, `remainingSec`, `formatClock`, `dayKey`), Task 3 (`addSession`, `useSettings`).
- Produces:
```ts
// timer.ts — zustand persist key 'pomodoro-timer'
interface TimerState { mode: Mode; status: 'idle'|'running'|'paused'; plannedSec: number; endsAt: number|null; remainingAtPause: number; startedAt: number|null; focusedSecBeforePause: number; segmentStart: number|null; todayCounts: { day: string; focus: number; short: number; long: number } }
useTimer actions: start(now?), pause(now?), reset(now?), skip(now?), setMode(m, now?), tick(now?) /* completes if past endsAt */, catchUp(now?), onComplete?: (finished: Mode, next: Mode) => void
type PanelId = 'stats'|'looks'|'settings'|'data'|'music'|null
useUi: { panel: PanelId; open(p: PanelId): void; close(): void }   // in src/stores/ui.ts
playChime(kind: Settings['chime'], volume: number): void
notify(title: string, body: string): void
```

- [ ] **Step 1: Write failing tests** (`now` injected; mock `addSession`):
  - start→tick at endsAt → one completed focus record with `focusedSec = plannedSec`; mode becomes 'short'; status 'idle' (autoStart off) or 'running' (autoStartBreaks on).
  - pause 10 s mid-run then resume → record's `focusedSec` excludes the paused 10 s.
  - reset after 30 s running → nothing recorded; reset after 120 s → uncompleted record with focusedSec 120, mode unchanged, status idle.
  - skip after 120 s → uncompleted record and mode advances.
  - `catchUp`: persisted running state with endsAt 10 min in the past → records completion with `endedAt = endsAt`.
  - todayCounts resets when `dayKey(now)` differs from stored day.
  - Changing durations while running doesn't change `plannedSec`; while idle `setMode` re-reads durations.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement store. `useTicker` calls `tick()` every 250 ms and on `visibilitychange`; on mount calls `catchUp()`; sets `document.title` to `"18:42 · Focus"` while running/paused, "Pomodoro" when idle. `onComplete` (wired in page) plays chime and notifies when `settings.notifications` and permission granted. Mode tab switch while running asks `confirm('End the current session?')`.
- [ ] **Step 4:** UI: full-screen layout per spec sketch — title top-left, fullscreen button top-right, left icon sidebar (Trophy=stats, Flame+streak count, Palette=looks, Settings, ArrowDownUp=data), ModeTabs with counts, TimerDisplay (SVG ring with accent stroke + tabular-nums clock; numbers-only variant), line "Session n of N · goal x/y min", ControlBar (Music, Reset, big Start/Pause, Skip). `Panel` = glass slide-out (`bg-white/5 backdrop-blur-xl border-white/10`), Esc closes. Accent via CSS var `--accent` set on `<html>` from settings. `useShortcuts`: Space/S/R/F/M, ignored in inputs. Responsive: sidebar becomes bottom-left row under 640 px.
- [ ] **Step 5:** `npm test` → PASS; `npm run build` OK; run dev server and check in browser: start, pause, skip, title updates.
- [ ] **Step 6:** Commit "Add timer engine and main screen".

### Task 5: Stats panel, streak and goal

**Files:** Create `src/hooks/useSessions.ts` (live Dexie query via `liveQuery` → `SessionRecord[]`), `src/components/StatsPanel.tsx`, `src/components/BarChart.tsx`, `src/components/MonthCalendar.tsx`; modify `Sidebar.tsx` (streak count), `page.tsx` (goal line).

**Interfaces:** Consumes `statsByDay`, `summarize`, `currentStreak`, `bestStreak`, `monthGrid`, `useSettings().dailyGoalMin`.

- [ ] **Step 1: Write failing test** `StatsPanel.test.tsx`: seeded with 2 completed focus (25 min each) + 1 short break today and 1 stopped focus of 4 min → Today tab shows "54 min", "2 sessions", "1 short break", "4 min of stopped focus".
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement tabs Today / 7 days / Month (select of months that have data + current, default current) / 30 days. Headline + count line; BarChart (SVG bars of focus min per day, dashed goal line, click bar shows that day's counts); MonthCalendar (Mon-first grid, minutes, mini goal bar, today highlighted with accent, future dimmed, other-month days faded). Footer: current streak, best streak, daily average, best day, and the line "One session, or 15 focused minutes, keeps your streak alive."
- [ ] **Step 4:** `npm test` → PASS; check panel in browser with a few seeded sessions.
- [ ] **Step 5:** Commit "Add stats panel, streaks and daily goal".

### Task 6: Music

**Files:** Create `src/lib/youtube.ts` (+ test), `src/stores/player.ts`, `src/components/MusicPanel.tsx`, `src/components/AudioEngine.tsx` (renders `<audio>` + hidden YouTube player), `src/hooks/useYouTubeApi.ts`; modify `ControlBar.tsx` (now-playing label), `page.tsx` (pause-on-break hook).

**Interfaces:**
```ts
parseYouTubeUrl(url: string): { videoId?: string; playlistId?: string } | null
// player.ts (not persisted except volume/shuffle/repeat → 'pomodoro-player')
usePlayer: { tracks: Track[]; currentId: string|null; playing: boolean; volume: number; shuffle: boolean; repeat: 'all'|'one'|'off'; showVideo: boolean; errorIds: string[];
  load(), addFiles(files: File[]), addYouTube(url: string): Promise<boolean>, remove(id), move(id, dir: -1|1), rename(id, title),
  play(id?), pause(), toggle(), next(), prev(), setVolume(v), markError(id) }
```

- [ ] **Step 1: Write failing tests** for `parseYouTubeUrl`: `https://www.youtube.com/watch?v=jfKfPfyJRdk` → videoId; `https://youtu.be/jfKfPfyJRdk?t=3` → videoId; `https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG` → playlistId; `watch?v=X&list=Y` → both; `https://music.youtube.com/watch?v=jfKfPfyJRdk` → videoId; `https://example.com` and `hello` → null. Player store: `next()` with repeat 'off' at last track stops; repeat 'all' wraps; errored track is skipped.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Files: object URL per play, revoked on change. YouTube: load `https://www.youtube.com/iframe_api` once; player in a 1×1 offscreen div unless `showVideo`; `onError` → `markError` + `next()`; `ENDED` → `next()`; titles via `getVideoData().title`, saved back to db. Accept drag-and-drop + `<input type=file accept="audio/*" multiple>`. Invalid URL → inline "That doesn't look like a YouTube link". When `pauseMusicOnBreak` and a break starts → pause; focus starts → resume if it was playing.
- [ ] **Step 4:** `npm test` → PASS; in browser: upload an mp3, add a YouTube link, play/next/volume work.
- [ ] **Step 5:** Commit "Add music playlist with files and YouTube".

### Task 7: Looks

**Files:** Create `src/components/scenes/{Night,Sunset,Rain,Forest,Aurora,PhotoScene}.tsx`, `src/components/Scene.tsx`, `src/components/Ambient.tsx`, `src/components/LooksPanel.tsx`; modify `page.tsx`.

- [ ] **Step 1:** Scenes: full-viewport layered CSS gradients + inline SVG silhouettes (hills, trees, window frame, lake), light CSS animation (twinkle, rain streaks on canvas, aurora gradient drift). Each also exports a small preview used in LooksPanel. PhotoScene: object URL from `db.photos` with `object-cover`.
- [ ] **Step 2:** Ambient canvas: ~60 particles, motes drift up, stars twinkle; `requestAnimationFrame` stopped while `document.hidden`; respects `prefers-reduced-motion` (renders static).
- [ ] **Step 3:** LooksPanel: timer style cards (Ring / Numbers only), scene grid with check mark, "Your photos" (upload, pick, delete), accent swatches (blue `#5b9cf6`, violet `#a78bfa`, teal `#2dd4bf`, lime `#a3e635`, coral `#fb7185`, amber `#fbbf24`), ambient Off/Motes/Stars, dim slider. Dim = black overlay with `opacity: dim`.
- [ ] **Step 4:** Check each scene, accent and style in browser; `npm run build` OK.
- [ ] **Step 5:** Commit "Add scenes, photos, accents and ambient effects".

### Task 8: Settings and data panels

**Files:** Create `src/components/SettingsPanel.tsx`, `src/components/DataPanel.tsx`; modify `page.tsx` (persist request on first run).

- [ ] **Step 1:** SettingsPanel: number inputs for 3 durations (clamped 1–180), long-break interval (2–10), daily goal (10–720), toggles auto-start breaks/focus, chime select + volume + "Test" button, notifications toggle (requests permission; if denied, toggle stays off with note "Blocked in browser settings"), pause music on breaks.
- [ ] **Step 2:** DataPanel: Export button (downloads `pomodoro-backup-YYYY-MM-DD.json` via Blob link) with note "Songs and photos you uploaded aren't included"; Import (file input → `parseBackup` → preview "312 sessions, 2025-09-01 → 2026-12-20" → Merge / Replace buttons; errors shown inline); "Reset all data" with two confirms (clears tables + settings, keeps nothing). Storage status line from `navigator.storage.persisted()`.
- [ ] **Step 3:** On first load call `navigator.storage.persist?.()` once (flag in localStorage).
- [ ] **Step 4:** In browser: change duration → idle timer updates; export, then import same file with Merge → session count unchanged; invalid file shows error.
- [ ] **Step 5:** Commit "Add settings and backup panels".

### Task 9: Final check

- [ ] **Step 1:** `npm test`, `npm run lint`, `npm run build` all pass.
- [ ] **Step 2:** Browser run-through with short durations (1 min focus): full cycle to long break, reload mid-session resumes, stats show the sessions, streak shows 1, music keeps playing across sessions, phone-width layout usable.
- [ ] **Step 3:** Add `README.md` (how to run: `nvm use && npm i && npm run dev`; data lives in the browser; export regularly). Commit "Add README".
