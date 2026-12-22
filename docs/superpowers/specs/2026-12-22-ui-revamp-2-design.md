# UI revamp 2 — design

Date: 2026-12-22 · Status: approved in conversation
Builds on: `2026-12-21-ui-revamp-design.md` (Night glass). Its rules still apply unless changed here.

## Intent

Make the app look and feel noticeably better while staying itself: dark night scenes, frosted glass, accent glow, serif headings. The timer is the one bold element; everything else gets quieter.

## Goals

- **Ring:** one arc per focus session in the cycle (`longEvery`). Finished arcs glow, the current one fills. On breaks the finished arcs stay lit and the break's progress is shown separately. Numbers-only style stays.
- **Navigation:** one labelled row at the bottom (Tasks, Sounds, Stats, Looks, Settings) opens every panel, replacing the scattered buttons and the panel's own tabs. A tab bar on phones.
- **Tasks:** Today and Tasks merge into one list with Today and All views. Relative dates ("Yesterday", "Tomorrow"). Details stay hidden until a task is opened.
- **Sounds:** a grid of tiles to tap on; volume only for active sounds.
- **Stats and Settings:** larger text, fewer boxes, clearer grouping.
- **Quote:** always shown, under the top bar (first built as breaks only; changed at the user's request).

## Non-goals and anti-goals

- No new libraries, scenes, accents or features. No light theme.
- It fails if any feature, shortcut or saved data is lost, or if the screen gets busier.
- Tests change only where markup or navigation changed, never to weaken behaviour checks.

## Constraints

- Existing stack, stores and database schema. Scene/GPU rules, focus mode, keyboard access and reduced motion as before.
- A saved `drawerTab: 'today'` must still load, landing on Tasks.

## Approaches

- **A. Reshape the existing components (chosen).** Keeps the tested logic; lowest risk.
- B. Restyle only, same layout. Safer, but leaves the duplicate task lists and scattered navigation.
- C. Full-page views per section. More room, but hides the timer, which is the point of the app.

## Builder's calls

- Reordering, estimates and rename from the old Today list carry over to the merged list.
- Today view: in progress, due today or overdue, the task being worked on, tasks with neither a due date nor backlog status, and tasks completed today. All view: everything, grouped by status, with search and filters.
- The streak calendar stays, opened from the today total in the top bar.
