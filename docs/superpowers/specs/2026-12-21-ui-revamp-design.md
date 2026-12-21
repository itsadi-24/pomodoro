# UI revamp ("Night glass") + new features — design

Date: 2026-12-21 · Branch: `ui-revamp` · Status: awaiting approval
Builds on: `docs/superpowers/specs/2026-12-21-pomodoro-app-design.md` (all of its rules still apply unless changed here).

## Intent

The app works, but its look felt generic. The user wants it **simple, dark and elegant**. They picked the **Night glass** direction from three mockups: a calm, dark scene behind frosted-glass panels, a softly glowing ring and a touch of serif. They liked the proposed layout (top bar, timer centred, "Working on" under it, a side drawer, controls at the bottom). They want **more calming scenes**, and a **visible count of today's sessions on the Focus / Short / Long tabs**. On top of that, I may add features I judge worthwhile. I proposed the following and the user didn't object: tasks with "Working on", focus mode, background sounds, a mini timer, better stats, a shortcut sheet and end-of-session summaries.

The work goes on a separate branch. The user decides whether to merge it.

## Goals

1. Restyle the whole app to Night glass, keeping the working, tested logic: the timer store, session recording, stats maths, the player and backup.
2. A new layout: top bar, centred timer, right-hand drawer with tabs, and a bottom control bar.
3. Ten calm, dark scenes drawn in code (the 5 existing ones retoned, plus 5 new).
4. Today's completed-session counts on the mode tabs, clearly visible.
5. Focus mode: the interface fades away while a session runs.
6. Tasks, plus "Working on" for each session, with focus time recorded per task.
7. Background sounds, generated in the browser, that can be mixed with music.
8. A mini always-on-top timer where the browser supports it.
9. Better stats: a year heatmap, the time of day you focus, and focus time per task.
10. Polish: a shortcut sheet, an end-of-session summary, and empty states.

## Non-goals

- Accounts, sync, a server, or a mobile app (unchanged).
- Task priorities, labels, due dates, projects or subtasks. Tasks stay deliberately simple.
- Real recorded audio files for background sounds (we can't ship third-party recordings, see Constraints).
- A light theme.

## Anti-goals (it fails if…)

- Any existing data is lost or hidden on upgrade (sessions, tracks, photos, settings).
- The timer, recording or music regress. The existing 90 tests must keep passing (tests may be updated only where markup changes, never to weaken behaviour checks).
- The screen gets busier. Night glass must read as *calmer* than today.
- Scenes or sounds keep the laptop busy (the GPU-cheap rules from the first build still apply).

## Constraints

- Same stack: Next.js 16, TypeScript, Tailwind v4, Zustand, Dexie, lucide-react, Vitest. Node 22.
- Browser-only, and nothing leaves the browser except YouTube embeds. Fonts come through `next/font`, so they are bundled at build time.
- No third-party art or audio. Scenes are drawn in code; background sounds are synthesised with Web Audio.
- Scene animation runs only on compositor layers (transform and opacity of HTML layers). No animated SVG children, no live filters on animated content. Canvases pause while the tab is hidden and respect `prefers-reduced-motion`.
- The database must upgrade in place: Dexie `version(2)` adds tables and indexes, and existing rows survive.

## Approaches considered

- **A. Restyle on top of the existing logic (chosen by the user).** Keep the stores, `src/lib` and their tests. Rebuild the visible components and add the new features as separate pieces. Lowest risk to what already works.
- B. The same, plus a UI kit (Radix/shadcn) for the drawer, tabs and menus. Rejected: more dependencies and restyling for little gain in a one-person app.
- C. Rewrite the interface from scratch. Rejected: it throws away tested work and risks old bugs returning.

## The design

### Visual language (Night glass)

- **Colour tokens** (CSS variables in `globals.css`):
  - `--ink-0 #070816` (deepest)
  - `--ink-1 #0c0e1c`
  - text `#eef0ff`, muted `#a9acd0`, faint `#7c7fa6`
  - hairline `rgba(255,255,255,.08)`
  - glass fill `rgba(14,15,34,.55)` with `backdrop-filter: blur(14px) saturate(120%)`
  - the accent from settings (default violet `#a78bfa`; the 6 presets stay)
- **Type:**
  - UI: Geist Sans.
  - Brand word "Pomodoro" and panel headings: an italic display serif (Instrument Serif via `next/font/google`).
  - Timer numerals: Geist at weight 300, tabular figures, about 9rem on desktop.
- **Ring:** a thin track at 10% white and a 1.6px accent arc with a soft glow (drop-shadow in the accent colour). Numbers-only stays available.
- **Glass surfaces:** drawer, bottom bar, mode tabs, toasts, sheets and menus share one `Glass` style (fill, hairline border, blur, radius 16, subtle inner highlight on top).
- **Motion:**
  - Drawer slides in over 240 ms (ease-out). Panels and toasts fade and rise by 6 px.
  - Focus-mode fade lasts 600 ms.
  - Everything respects reduced motion.
- **Scenes stay dark:** every scene is tuned so white text at dim 0 is readable over the timer area. The scene's centre behind the timer is darkest, using a soft radial vignette built into each scene.

### Layout

```
┌────────────────────────────────────────────────────────────────────────┐
│ Pomodoro          1h 40m today  ◔ 83%   🔥 4    ?   ☰ (drawer)          │
│                                                     ┌────────────────┐ │
│            ( Focus 3 · Short 2 · Long 0 )          │ Today Stats ♪   │ │
│                                                     │ Looks Settings  │ │
│                  ╭───────────╮                      │ ○ Ch.4 notes 2/4│ │
│                  │   18:42   │                      │ ○ Revise DSA 0/3│ │
│                  ╰───────────╯                      │ + Add task      │ │
│              Working on  Ch.4 notes ▾               │                 │ │
│              Session 3 of 4                         │ ♪ Lofi · rain   │ │
│                                                     └────────────────┘ │
│        ( ♪   ↺   [  Pause  ]   ⏭   ⧉ )                                  │
└────────────────────────────────────────────────────────────────────────┘
```

- **Top bar:**
  - Left: the "Pomodoro" serif wordmark.
  - Right: today's focus time, a mini goal ring with its %, the streak flame and count, `?` (shortcut sheet), and the drawer toggle.
  - The old left icon sidebar is removed.
- **Mode tabs:** a glass segmented control. Each tab shows its label plus a small count chip with **today's completed sessions of that mode** (as today, via `todayCounts`). The count is always shown, including 0, in tabular figures. The active tab uses an accent-tinted fill.
- **Centre:** the timer, then "Working on ▾" (the task picker, see Tasks), then "Session n of N" in faint text.
- **Bottom bar:** one glass pill holding Music (opens the drawer at Sounds), Reset, Start/Pause (accent filled, the largest), Skip, and Mini timer (shown only where supported). Fullscreen moves to the shortcut sheet and the F key.
- **Drawer (right):**
  - Tabs: **Today · Stats · Sounds · Looks · Settings**. Export/import/reset becomes a "Data" section at the bottom of Settings.
  - Width 380 px on desktop. Opening it remembers the last tab.
  - At ≥ 1100 px wide the drawer sits beside the timer, and the timer column re-centres in the remaining space.
  - Below 1100 px it overlays as a sheet: from the right on tablets, full-width from the bottom on phones.
  - Esc or ☰ closes it. Open/closed state and the last tab persist.
- **Mobile (< 640 px):** the top bar shows only the wordmark, streak and ☰. The timer is about 6rem. The bottom bar stays, and the Mini timer button is hidden.

### Focus mode

- **When it hides:** while a session is **running** and there has been no pointer movement or key press for 4 s, the top bar, bottom bar, mode tabs and "Session n of N" fade to opacity 0.
  - Hidden elements stay keyboard-reachable; focusing one reveals everything.
  - The timer and "Working on" stay visible.
- **When it doesn't hide:**
  - An open drawer does not fade.
  - Focus mode is suppressed while any drawer, sheet or menu is open.
- **Waking up:** any pointer move, touch or key brings everything back.
- **Setting:** "Focus mode" toggle in Settings › Timer, default on.

### Scenes (10, all dark and calm)

- **Retoned** (same art, darker and less saturated, with a centre vignette):
  - Night sky
  - Aurora
  - Rain on window
  - Forest dusk
  - Sunset lake (renamed **Dusk lake**, with the sun below the horizon so it is less bright)
- **New:**
  1. **Moonlit sea:** moon path on gentle waves. Two wave layers drift slowly, and the moon glint twinkles.
  2. **Snowfall:** pine hills under soft falling snow (canvas, about 80 flakes).
  3. **Firefly meadow:** a dark field under a deep-blue sky with about 25 slow, glowing fireflies (canvas).
  4. **Misty peaks:** layered blue mountain ridges with two drifting mist layers.
  5. **Desert stars:** dunes under a dense starfield with an occasional slow shooting star (one CSS layer every ~25 s).
- "Your photo" stays.
- In the Looks tab, scenes appear as a 2-column grid of static previews with names. Default scene: Night sky.

### Tasks

- **Data:** new Dexie table `tasks`:
  - `{ id, title, estimate: number|null (sessions, 1–12), done: boolean, doneAt: number|null, createdAt, order }`
  - Indexes: `id, order, done`.
- **Today tab:**
  - An input "Add a task…" (Enter adds it, to the bottom).
  - The list of not-done tasks. Each row has:
    - a round checkbox (complete)
    - the title (double-click or the ✎ menu item to edit inline)
    - progress "n/est" (or "n" without an estimate), where n = completed focus sessions linked to the task, all-time
    - a ⋯ menu: Edit, Set estimate (stepper 1–12, or none), Move up, Move down, Delete (with confirm)
  - Below the list: "Completed today (k)" (expanded) and "Earlier (m)" (collapsed). Unchecking a done task restores it.
  - Empty state: "Plan your session — add a task above."
- **Working on:**
  - The picker under the timer lists not-done tasks plus "No task" and "+ New task…". The choice persists as `currentTaskId` in the timer store.
  - Each recorded **focus** session stores `taskId` (optional field on `SessionRecord`, undefined for "No task" and for old data).
  - The session is credited to the task selected **when it is recorded** (when it ends, is skipped or is reset). Switching "Working on" mid-session therefore corrects the label for the running session, with no extra state.
- If the current task is completed or deleted, `currentTaskId` resets to null.
- **Summary nudge:** when a completed focus session brings a task to its estimate, the end-of-session toast offers **"Mark '<title>' done"**.

### Background sounds (Sounds tab, below the music playlist)

- **Six channels** synthesised with Web Audio:

  | Sound | How it's made |
  |---|---|
  | Rain | filtered noise + random droplet ticks |
  | Waves | noise with slow amplitude swell |
  | Wind | band-passed noise with slow filter sweep |
  | Fire | brown noise + random crackles |
  | Brown noise | |
  | White noise | |

- **Controls:** each channel has an on/off toggle and a volume slider. There is a master volume and a "Pause all" button.
- **Saving the mix:** the mix (on/off and volumes) persists in settings.
- **Behaviour:**
  - Sounds start only after a user gesture.
  - They are independent of music and keep playing across sessions.
  - "Pause music on breaks" now also applies to background sounds; the label becomes "Pause sound on breaks".
  - The M key still toggles music only.
- **Honest labelling:** the tab notes "Sounds are generated in your browser".
- **Bottom bar:** the Music button's label shows what's playing (track and/or "Rain + Waves").

### Mini timer

- Uses the Document Picture-in-Picture API (Chrome/Edge 116+). The button is hidden where it's unsupported.
- Opens a 260×150 always-on-top window showing mode, time, progress line and Start/Pause, in Night glass style with the scene colour as background.
- It renders React into the PiP window via a portal, with copied styles. Closing the PiP window or the tab cleans up.

### Stats (Stats tab)

- **Range tabs:** Today · 7 days · Month · 30 days · **Year**.
- **Headline and counts:** as now, restyled.
- **Kept:** the bar chart and month calendar, restyled.
- **New sections:**
  - **Year** range: a GitHub-style heatmap of 53 weeks × 7 days, Monday first, ending today. Cell shade is in 5 steps by focus minutes relative to the daily goal (0, <25%, <50%, <100%, ≥100%), and hovering or tapping a cell shows the date and minutes. Below it: total hours, active days, and the best streak in the year.
  - **"When you focus"** (all ranges except Today): 24 bars of focus minutes by hour of day across the range. Each session is attributed to its start hour; a session crossing an hour boundary is split proportionally.
  - **"By task"** (all ranges): the top 5 tasks by focus time in the range, as horizontal bars with minutes and session counts. "No task" is shown as its own row when it is greater than 0.
- **Empty state:** with no sessions in the range, the tab shows a short line ("No focus sessions yet — start one and it'll show up here.") instead of empty charts.

### Shortcut sheet and keys

- `?` opens a glass sheet listing the shortcuts:

  | Key | Action |
  |---|---|
  | Space | start/pause |
  | S | skip |
  | R | reset |
  | F | fullscreen |
  | M | music |
  | D | drawer |
  | T | Today tab + focus the "Add a task" input |
  | P | mini timer |
  | Esc | close |

- Keys are still ignored while typing.

### End-of-session summary

- A glass toast at the bottom centre for 6 s:
  - after focus: "Nice work — 25 min on Ch.4 notes. Short break next." (or "…25 min of focus…" with no task)
  - after a break: "Break's over — ready when you are."
- It offers "Mark done" (see Tasks) when relevant. One toast at a time; the newest replaces the oldest.

### Data and upgrade

- **Database:** Dexie `version(2)`:
  - adds `tasks: 'id, order, done'`
  - adds a `taskId` index to `sessions` (`'id, startedAt, taskId'`)
  - no data migration needed
- **Backup format version 2:**
  - Adds `tasks`. `parseBackup` accepts version 1 (no tasks) and version 2.
  - Merge upserts tasks by id. Replace replaces tasks.
  - Reset clears tasks too.
- **New settings** (deep-merged over the defaults, so old saved settings load):
  - `focusMode: true`
  - `sounds: { master: 0.7, channels: { rain: {on:false, vol:0.5}, … } }`
  - `drawerOpen: false`
  - `drawerTab: 'today'`
- **Scene ids:**
  - existing: `night`, `aurora`, `rain`, `forest`, `sunset` (shown as "Dusk lake")
  - new: `sea`, `snow`, `fireflies`, `peaks`, `desert`
  - plus `photo`

### Testing

- **Unit tests:**
  - task store: add/edit/complete/uncomplete/reorder/delete, and reset of `currentTaskId`
  - per-task session counts
  - hour-of-day aggregation, including the split across hours
  - year heatmap grid (53 columns, Monday first, ends today) and shade steps
  - backup v1 and v2 parse/merge/replace with tasks
  - Dexie v1 → v2 upgrade keeps rows (open a v1 DB in fake-indexeddb, then open v2)
  - focus-mode idle hook (fake timers)
  - sound mix settings merge
  - toast logic (estimate reached → offers Mark done)
- **Component tests:** drawer tabs switch and persist; task picker sets `currentTaskId`; mode tab chips show counts; Stats empty state.
- **Existing suite:** the 90 tests keep passing. Tests tied to removed markup (e.g. the old Sidebar) are moved to the new components, keeping the same behaviour checks.
- **Browser check:** every scene, drawer behaviour at the three widths, focus mode, PiP in Chrome, and a sound channel audibly playing (a manual note if it can't be verified).

## Builder's calls (decided while writing; the user can override)

- Fullscreen leaves the bottom bar and is reachable by key and from the shortcut sheet.
- Export/import/reset moves into Settings › Data.
- Task progress counts all-time completed focus sessions linked to the task.
- A session belongs to the task selected when it's recorded, not when it started.
- Focus mode hides after 4 s idle, defaults to on, and never hides an open drawer.
- "Pause music on breaks" also pauses background sounds (renamed "Pause sound on breaks").
- The six synthesised sound channels as listed (no "café", because it can't be synthesised convincingly).
- Sunset lake retoned and renamed "Dusk lake".
- Year heatmap shades are relative to the daily goal.
- The mini timer is supported in Chrome and Edge only.

## Left to the builder

- Exact component structure, the scene art details and animation timings within the rules above, the icon choices, and the precise spacing scale.
