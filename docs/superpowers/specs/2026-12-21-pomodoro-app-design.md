# Pomodoro app — design

Date: 2026-12-21 · Status: awaiting approval

## Intent

A personal Pomodoro timer for one person's study sessions. It tracks every focus session and break, shows the history by week and month so the focus time visibly adds up, and keeps a streak going. Music (uploaded files or YouTube links) plays while working. Visual reference: the user's screenshots of a dark, glassy timer app (sidebar of icons, centered ring timer, bottom control bar, slide-out panels). We take the *layout idea* only. The art, names and branding are our own.

## Goals

- Custom Focus / Short Break / Long Break lengths, and a long break after every N focus sessions.
- A count, per day, of focus sessions, short breaks and long breaks, plus focus minutes.
- Stats: Today, 7 days, a Month calendar (with month picker), and 30 days.
- Music: a playlist mixing uploaded audio files and YouTube links.
- Looks: background scenes, your own photo, accent colour, ring or numbers-only timer, ambient effect.
- Streaks and a daily focus goal.
- Auto-start of the next session, and desktop notifications.

## Non-goals (first version)

- Accounts, a server, or syncing between devices.
- Tasks / to-do list (planned for round two).
- A native mobile app. The page should still be usable on a phone-sized screen.

## Anti-goals (it fails if…)

- The timer drifts or stops when the tab is in the background, or loses its place on reload.
- Data is lost without any warning or way to recover it.
- The screen gets cluttered. The timer is the hero, and everything else hides in panels.

## Constraints

- Browser-only (approach A). Everything is stored on this device in this browser.
- Next.js 16, App Router, TypeScript. The machine's default Node is 16, so the project is pinned to Node 22 with `.nvmrc`.
- A YouTube link can only play through YouTube's embedded player. Its audio can't be downloaded or saved.
- Only art that is drawn in code or that the user uploads. No images taken from other apps or sites.

## Approaches considered

- **A. Everything in the browser** — browser storage for data, IndexedDB for songs and photos, scenes drawn in code, free to host anywhere. Risk: clearing site data wipes everything, which export/import mitigates. **Chosen.**
- B. Same, but with real photo backgrounds. Rejected: needs licensed images, and the user's own photo already covers this.
- C. Local database file through a Next.js server. Rejected: only works while it runs on the laptop, and is harder to put online.

## The design

### Screen layout

```
┌──────────────────────────────────────────────────────────────┐
│ Pomodoro                                         ⛶ fullscreen │
│ ┌──┐            Focus 3   Short Break 2   Long Break 0         │
│ │🏆│ stats                                                     │
│ │🔥│ streak (count)         ╭──────────╮                       │
│ │🎨│ looks                  │  18:42   │  ← ring or numbers    │
│ │⚙ │ settings               ╰──────────╯                       │
│ │⇅ │ export/import          Session 3 of 4 · goal 75/120 min   │
│ └──┘                                                           │
│        [ ♪ Music ]   [ ↺ ]   [   Pause   ]   [ ⏭ ]             │
└──────────────────────────────────────────────────────────────┘
```

Sidebar icons open glass panels that slide out from the left. The Music panel slides up from the bottom bar. Only one panel is open at a time, and Esc closes it.

### Timer

- Defaults: 25 / 5 / 15 minutes, with a long break after every 4 focus sessions. Each is editable from 1 to 180 min. Long-break interval: 2–10.
- The timer stores the moment it will end (`endsAt`), not a ticking countdown. Remaining time = `endsAt − now`. That keeps it accurate in background tabs. The running state is saved, so a reload resumes it. If the end passed while the page was closed, the session is logged as completed at `endsAt`.
- Controls: start/pause, reset (back to the full length), skip (ends the current session early and moves to the next one). Clicking a mode tab switches mode, and asks to confirm if a session is in progress.
- After focus → short break, or a long break when the count of completed focus sessions is a multiple of N. After any break → focus.
- Auto-start breaks and auto-start focus are two separate toggles. Both default to off.
- Changing a duration while a session is running applies from the next session. When the timer is idle, the display updates at once.
- The counts beside the mode tabs are today's completed sessions of that mode. They reset at local midnight.
- The tab title shows `18:42 · Focus`.
- The end sound is a chime made in code (3 styles + off, with volume). Desktop notification toggle: permission is asked only when the toggle is turned on.
- Keyboard: Space = start/pause, S = skip, R = reset, F = fullscreen, M = music play/pause. Ignored while typing in an input.

### What gets recorded

Each session is saved when it ends (completed, skipped or reset after it was started):

```
{ id, mode: focus|short|long, startedAt, endedAt, plannedSec, focusedSec, completed }
```

`focusedSec` is the time actually spent running (pauses don't count).

- A *completed* session ran to zero. Only completed sessions count in "sessions" and "breaks".
- Focus minutes include partial (stopped) focus. The stats show it the way the reference does: "3 sessions · 4 min of stopped focus".
- A session belongs to the local calendar day it **started** on.
- Under 60 s of running time when stopped → not recorded (no noise from accidental clicks).

### Stats panel

- Tabs: **Today · 7 days · Month (picker, defaults to the current month) · 30 days**.
- Headline: total focus time, then "N sessions · X short breaks · Y long breaks · Z min stopped focus".
- 7 days and 30 days: a bar chart of focus minutes per day, with the goal line drawn across it. Tapping a bar shows that day's counts.
- Month: a calendar grid, Monday first. Each day shows its focus minutes, a small bar filled toward the goal, and today highlighted. Days in the future are dimmed.
- Footer: current streak, best streak, daily average, best day.

### Streak and daily goal

- Daily goal: focus minutes, default 120, editable. Today's progress appears under the timer and in the sidebar.
- A day **counts toward the streak** if it has ≥1 completed focus session or ≥15 focus minutes (lenient, as in the reference). The goal is separate from the streak.
- Current streak = consecutive counting days ending today. If today doesn't count yet, the streak ends yesterday, so it isn't broken until the day is over. The best streak is computed from history.
- The sidebar flame shows the current streak number.

### Music

- The playlist mixes two kinds of track:
  - **Uploaded files** (mp3/m4a/wav/ogg…), stored in IndexedDB and played with an `<audio>` element. Picked through a file picker or drag-and-drop. The title comes from the file name and can be renamed.
  - **YouTube**: paste a video or playlist URL. It plays through the YouTube IFrame player, which stays hidden (1 px offscreen) but has a small "show video" toggle. Title comes from the player once it loads.
- Controls: play/pause, previous, next, shuffle, repeat (all/one/off), volume, reorder, remove. A mini "now playing" label sits in the bottom bar.
- Option: "Pause music during breaks" (default off).
- If a YouTube video can't be embedded (the uploader disallows it), the track shows an error state and is skipped.

### Looks

- Scenes drawn in code (CSS gradients + SVG + canvas): **Night sky** (stars, moon, hills), **Sunset lake**, **Rain on window**, **Forest dusk**, **Aurora**. Plus **Your photo**: upload one or more images, stored in IndexedDB, and pick one.
- Accent colour: 6 presets (blue, violet — the default, teal, lime, coral, amber). The accent drives the ring, buttons and highlights.
- Timer style: **Ring** (progress ring) or **Numbers only**.
- Ambient effect: Off / Motes / Stars (canvas, about 60 particles, paused when the tab is hidden).
- Background dim slider, so text stays readable on bright photos.
- No quotes (dropped by choice).

### Settings and data

- Settings panel: durations, long-break interval, auto-starts, sound, notifications, daily goal, music-during-breaks, and "Reset all data" (confirmed twice).
- **Export**: downloads `pomodoro-backup-YYYY-MM-DD.json` with settings, all sessions and the YouTube links. Uploaded songs and photos are **not** included, because the file would get huge. The export screen says so.
- **Import**: pick a backup file. It shows a preview ("312 sessions, 2025-09-01 → 2026-12-20") and offers Merge (dedupe by session id) or Replace.
- On first run the app asks the browser for persistent storage (`navigator.storage.persist()`), so the browser is less likely to evict the data.

### Tech

- Next.js 16 (App Router, TypeScript); the whole app is one client page.
- Tailwind CSS for styling, with the glass panels done as translucent backgrounds plus backdrop-blur.
- Zustand for app state. Settings are saved to localStorage through Zustand's persist.
- Dexie (an IndexedDB wrapper) for sessions, audio files and photos.
- Charts and the calendar are hand-built with SVG/CSS (no chart library needed at this size).
- Icons: lucide-react.
- Vitest for the logic that must be right: timer math, the next-mode rule, day bucketing, stats aggregation, the streak rule, and import merging.
- Runs locally with `npm run dev`, and can be deployed to Vercel later.

## Builder's calls (decided while writing; the user can override)

- Sessions under 60 s aren't recorded. Skipped or reset focus counts toward minutes but not sessions.
- A session counts on the day it started (a 23:50 session counts for that day).
- Streak rule: 1 completed session or 15 min, and it isn't broken until the day ends.
- Default daily goal: 120 min.
- Scenes, chime sounds and keyboard shortcuts as listed above.
- Export leaves out the media files.
- Both auto-starts are off by default.

## Left to the builder

- The exact visual styling of the panels, the scene art, the animations, and the component structure.
