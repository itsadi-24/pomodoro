# Pomodoro

A browser-only Pomodoro timer built with Next.js, in a dark "Night glass" look: a calm scene behind frosted-glass panels. Focus / short break / long break timer, tasks, background sounds and music, stats, and ten drawn scenes.

## Run

```bash
nvm use && npm i && npm run dev
```

Then open http://localhost:3000.

## Layout

- **Top bar:** wordmark, today's progress against your goal, streak, shortcuts and the drawer button.
- **Centre:** Focus / Short / Long tabs (each shows today's completed sessions), the timer, "Working on" and the session count.
- **Bottom bar:** Music and sounds, Reset, Start/Pause, Skip and, in Chrome/Edge, the Mini timer.
- **Drawer (right):** tabs Today, Stats, Sounds, Looks and Settings; it remembers whether it was open and the last tab. At 1100 px and wider it sits beside the timer; below that it overlays (a bottom sheet on phones).
- **Focus mode:** while a session is running and you have not touched the pointer or keyboard for 4 seconds, the bars and tabs fade out. Any movement brings them back, and it stays off while an overlay drawer, the shortcut sheet or a menu is open (the drawer docked beside the timer on wide screens doesn't stop it, and never fades itself). Turn it off in Settings › Timer.

## Tasks and "Working on"

Add tasks in the Today tab, then pick one under the timer ("Working on"). A completed focus session is credited to that task, and the Today tab shows each task's session count. Completing or deleting the selected task clears "Working on". When a session ends, a toast summarises it and can mark the task done.

## Sounds and music

- **Sounds tab:** six background sounds made in the browser (rain, waves, wind, fire, brown noise, white noise) with a volume each and a master volume. They mix with music.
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
| D     | Open / close the drawer                     |
| T     | Today tab and focus the "Add a task" input  |
| P     | Mini timer (Chrome/Edge)                    |
| ?     | Shortcut sheet                              |
| Esc   | Close                                       |

Keys are ignored while you are typing in a text field, and only ? works while the shortcut sheet is open. Space presses a button or switch you reached with the keyboard; after a mouse click it goes back to start/pause.

## Your data

Everything lives in this browser only: there is no server and no account. Clearing site data erases it, so use Export in Settings > Data regularly. Backups (version 2) hold your settings (but not whether the drawer is open, or its tab), sessions, tasks and YouTube links; version 1 backups still import. Import can merge or replace. Uploaded songs and photos are not included in the backup file.

## Tests

```bash
npm test
npm run lint
npm run build
```
