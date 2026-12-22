# Pomodoro

A Pomodoro timer built with Next.js, in a dark "Night glass" look: a calm scene behind frosted-glass panels. Focus / short break / long break timer, tasks, background sounds and music, stats, and ten drawn scenes.

## Run

```bash
nvm use && npm i && npm run dev
```

Then open http://localhost:3000.

## Layout

- **Top bar:** wordmark, today's focus time against your goal with your streak (press it for the calendar), and buttons for the mini timer (Chrome/Edge), fullscreen and shortcuts.
- **Quote:** a short quote under the top bar, changing every 25 minutes.
- **Centre:** Focus / Short / Long tabs (each shows today's completed sessions), the timer, "Working on" (the current task), and Reset, Start/Pause and Skip.
- **Ring:** one arc per focus session before the long break. Finished arcs stay lit and the current one fills. On a break, a thin inner line counts the break.
- **Navigation:** Tasks, Sounds, Stats, Looks and Settings along the bottom (a tab bar on phones). Press one to open its panel and again to close it. The app remembers the last panel. At 1100 px and wider it sits beside the timer; below that it overlays (a bottom sheet on phones).
- **Focus mode:** while a session is running and you have not touched the pointer or keyboard for 4 seconds, the controls fade out. Any movement brings them back, and it stays off while an overlay panel, the shortcut sheet or a menu is open (the panel docked beside the timer on wide screens doesn't stop it, and never fades itself). Turn it off in Settings › Flow.

## Tasks and "Working on"

Add tasks in the Tasks panel, then click one there, or pick it under the timer, to work on it. A completed focus session is credited to that task, and the list shows each task's session count. **Today** lists what is in progress, due by today, or undated on your to-do list; **All** groups everything by status, with search and filters. Open a task for its status, priority, due date, labels, estimate and order. Completing or deleting the task you're working on clears it. When a session ends, a toast summarises it and can mark the task done.

## Sounds and music

- **Background sounds:** fourteen sounds as tiles. Tap one to play it and set its volume on the tile; a master volume covers them all. They mix with music.
- **Music:** upload audio files or add YouTube links. Music and sounds can pause on breaks.

## Stats

Today, 7 days, Month, 30 days and Year ranges, with a year heatmap, the hours of the day you focus, and focus time By task.

## Looks

Ten scenes (Night sky, Moonlit sea, Snowfall, Firefly meadow, Misty peaks, Desert stars, Aurora, Forest dusk, Rain on window, Dusk lake) or your own photo, plus accent colour, timer style, ambient particles and background dim.

## Mini timer

In Chrome or Edge 116+, the Mini timer button (or P) opens a small always-on-top window with the mode, time, a progress line and Start/Pause. It uses the Document Picture-in-Picture API; the button and the P shortcut are hidden or inactive in browsers without it. Closing the window or the tab closes it.

## Keyboard shortcuts

| Key   | Action                                      |
| ----- | ------------------------------------------- |
| Space | Start / pause                               |
| S     | Skip                                        |
| R     | Reset                                       |
| F     | Fullscreen                                  |
| M     | Play / pause music                          |
| D     | Open / close the panel                     |
| T     | Open Tasks, ready to add a task             |
| P     | Mini timer (Chrome/Edge)                    |
| ?     | Shortcut sheet                              |
| Esc   | Close                                       |

Keys are ignored while you are typing in a text field, and only ? works while the shortcut sheet is open. Space presses a button or switch you reached with the keyboard; after a mouse click it goes back to start/pause.

## Your data

Everything is saved in this browser first and works without an account. Sign in under Settings > Account to sync sessions, tasks, YouTube links and settings between devices through Supabase (uploaded songs and photos never leave the browser). Edits made offline sync when you're back; if two devices change the same thing, separate changes are combined. Resetting or replacing data while signed in also changes your account; signed out, it changes only this browser. Without an account, clearing site data erases everything, so use Export in Settings > Data regularly. Backups (version 2) hold your settings (but not whether a panel is open, or which one), sessions, tasks and YouTube links; version 1 backups still import. Import can merge or replace. Uploaded songs and photos are not included in the backup file.

## Tests

```bash
npm test
npm run lint
npm run build
```
