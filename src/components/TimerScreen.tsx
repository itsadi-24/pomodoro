'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { ACCENT_HEX } from '@/lib/accents';
import { useTicker, MODE_LABEL } from '@/hooks/useTicker';
import { useShortcuts } from '@/hooks/useShortcuts';
import { useSessions } from '@/hooks/useSessions';
import { useFocusMode } from '@/hooks/useFocusMode';
import { usePauseMusicOnBreak } from '@/hooks/usePauseMusicOnBreak';
import { useSoundEngine, useSounds } from '@/hooks/useSoundEngine';
import { useAuth, useCloudSync } from '@/hooks/useCloudSync';
import { useTimer } from '@/stores/timer';
import { useSettings } from '@/stores/settings';
import { useTasks } from '@/stores/tasks';
import { useUi } from '@/stores/ui';
import { usePlayer } from '@/stores/player';
import { useToasts, sessionToast } from '@/stores/toasts';
import { remainingSec } from '@/lib/timer';
import { dayKey } from '@/lib/days';
import { statsByDay } from '@/lib/stats';
import { currentStreak } from '@/lib/streak';
import { taskSessionCounts } from '@/lib/insights';
import { db } from '@/lib/db';
import { playChime, unlockAudio } from '@/lib/chime';
import { soundsLabel } from '@/lib/sounds';
import { notify } from '@/lib/notify';
import type { Mode, SessionRecord } from '@/lib/types';
import { TopBar } from '@/components/TopBar';
import { ModeTabs } from '@/components/ModeTabs';
import { Quote } from '@/components/Quote';
import { TimerDisplay } from '@/components/TimerDisplay';
import { WorkingOn } from '@/components/WorkingOn';
import { BottomBar } from '@/components/BottomBar';
import { QuickCalendar } from '@/components/QuickCalendar';
import { Toasts } from '@/components/Toasts';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ShortcutSheet } from '@/components/ShortcutSheet';
import { confirmDialog } from '@/stores/confirm';
import { Drawer, closeDrawer, isDockedViewport, openDrawer, openTodayAndFocusInput, toggleDrawer, useDocked } from '@/components/Drawer';
import { TodayPanel } from '@/components/TodayPanel';
import { TasksPanel } from '@/components/TasksPanel';
import { StatsPanel } from '@/components/StatsPanel';
import { MusicPanel } from '@/components/MusicPanel';
import { SoundsPanel } from '@/components/SoundsPanel';
import { LooksPanel } from '@/components/LooksPanel';
import { SettingsPanel } from '@/components/SettingsPanel';
import { AccountPanel } from '@/components/AccountPanel';
import { DataPanel } from '@/components/DataPanel';
import { AudioEngine } from '@/components/AudioEngine';
import { useMiniTimer } from '@/components/MiniTimer';

const DONE_TEXT: Record<Mode, (next: Mode) => [string, string]> = {
  focus: (next) => ['Focus session done', `Time for a ${next === 'long' ? 'long' : 'short'} break.`],
  short: () => ['Break over', 'Back to focus.'],
  long: () => ['Long break over', 'Back to focus.'],
};

/** Shows the end-of-session toast. Reads sessions after the just-finished one has been written. */
async function showSessionToast(finished: Mode, next: Mode) {
  // The session is credited to the task selected when it was recorded, i.e. right now.
  const taskId = finished === 'focus' ? useTimer.getState().currentTaskId : null;
  let sessions: SessionRecord[] = [];
  try {
    // IndexedDB runs this read after the session write queued just before it.
    sessions = await db.sessions.toArray();
  } catch {
    // storage unavailable; fall back to the settings duration and no count
  }
  const last = sessions
    .filter((r) => r.mode === finished && r.completed)
    .reduce<SessionRecord | null>((a, r) => (!a || r.endedAt > a.endedAt ? r : a), null);
  const minutes = Math.round((last?.plannedSec ?? useSettings.getState().durations[finished] * 60) / 60);
  const task = taskId ? (useTasks.getState().tasks.find((t) => t.id === taskId) ?? null) : null;
  const taskCount = taskId ? (taskSessionCounts(sessions).get(taskId) ?? 0) : 0;
  useToasts.getState().show(sessionToast(finished, next, { minutes, task, taskCount }));
}

export function useFullscreen() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const sync = () => setOn(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);
  return [on, toggle] as const;
}

/**
 * Focus mode is on while running and enabled, and no overlay drawer, sheet or menu is open.
 * A docked drawer (≥ 1100 px) doesn't suppress it; the drawer itself never fades. Returns hidden.
 */
function useChromeHidden(): boolean {
  const running = useTimer((s) => s.status === 'running');
  const enabled = useSettings((s) => s.focusMode);
  const drawerOpen = useSettings((s) => s.drawerOpen);
  const docked = useDocked();
  const overlayOpen = drawerOpen && !docked;
  const sheetOpen = useUi((s) => s.sheet !== null);
  const menuOpen = useUi((s) => s.menuOpen > 0);
  return useFocusMode(running && enabled && !overlayOpen && !sheetOpen && !menuOpen);
}

export function TimerScreen() {
  const now = useTicker();
  const timer = useTimer();
  const accent = useSettings((s) => s.accent);
  const timerStyle = useSettings((s) => s.timerStyle);
  const longEvery = useSettings((s) => s.longEvery);
  const dailyGoalMin = useSettings((s) => s.dailyGoalMin);
  const drawerOpen = useSettings((s) => s.drawerOpen);
  const sessions = useSessions();
  const [fullscreen, toggleFullscreen] = useFullscreen();
  const track = usePlayer((s) => (s.playing ? (s.tracks.find((t) => t.id === s.currentId)?.title ?? null) : null));
  const mix = useSettings((s) => s.sounds);
  const soundsPlaying = useSounds((s) => s.started && !s.paused);
  // "Lofi · Rain + Waves": the track and/or the background sounds that are playing.
  const nowPlaying = [track, soundsPlaying ? soundsLabel(mix) : null].filter(Boolean).join(' · ') || null;
  const hidden = useChromeHidden();
  usePauseMusicOnBreak();
  useSoundEngine();
  useCloudSync();

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', ACCENT_HEX[accent]);
  }, [accent]);

  // A persisted open drawer reopens only where it docks; an overlay would cover the timer on load.
  // Layout effect: closes it before the first paint, so it never flashes open.
  useLayoutEffect(() => {
    if (useSettings.getState().drawerOpen && !isDockedViewport()) closeDrawer();
  }, []);

  useEffect(() => {
    useTimer.setState({
      onComplete: (finished, next) => {
        const s = useSettings.getState();
        playChime(s.chime, s.chimeVolume);
        if (s.notifications) notify(...DONE_TEXT[finished](next));
        void showSessionToast(finished, next);
        if (useAuth.getState().user) void useAuth.getState().syncNow();
      },
    });
    return () => {
      useTimer.setState({ onComplete: undefined });
    };
  }, []);

  const toggle = () => {
    unlockAudio();
    const s = useTimer.getState();
    if (s.status === 'running') s.pause();
    else s.start();
  };
  const mini = useMiniTimer(toggle);
  const skip = () => {
    unlockAudio();
    useTimer.getState().skip();
  };
  const selectMode = async (m: Mode) => {
    const s = useTimer.getState();
    if (m === s.mode) return;
    if (
      s.status !== 'idle' &&
      !(await confirmDialog({
        title: 'End the current session?',
        message: 'Progress of 1 minute or more will be saved to your history.',
        confirmLabel: 'End session',
      }))
    ) {
      return;
    }
    unlockAudio();
    useTimer.getState().setMode(m);
  };
  const openMusic = () => {
    const { drawerOpen: open, drawerTab: tab } = useSettings.getState();
    if (open && tab === 'sounds') closeDrawer();
    else openDrawer('sounds');
  };
  const openTasks = () => {
    const { drawerOpen: open, drawerTab: tab } = useSettings.getState();
    if (open && tab === 'tasks') closeDrawer();
    else openDrawer('tasks');
  };
  const toggleSheet = () => {
    const ui = useUi.getState();
    if (ui.sheet) ui.closeSheet();
    else ui.openSheet('shortcuts');
  };

  useShortcuts({
    toggle,
    skip,
    reset: () => timer.reset(),
    fullscreen: toggleFullscreen,
    music: () => usePlayer.getState().toggle(),
    drawer: toggleDrawer,
    today: openTodayAndFocusInput,
    miniTimer: mini.onKey,
    sheet: toggleSheet,
  });

  const remaining = remainingSec(timer, now);
  const done = timer.todayCounts.focus % longEvery;
  const sessionN = timer.mode === 'focus' ? done + 1 : done === 0 && timer.todayCounts.focus > 0 ? longEvery : Math.max(1, done);
  const byDay = useMemo(() => statsByDay(sessions), [sessions]);
  const todayKey = dayKey(now);
  const todayMin = Math.floor((byDay.get(todayKey)?.focusSec ?? 0) / 60);
  const streak = currentStreak(byDay, todayKey);
  // Built once a day, not per tick: the panels are memoised and get the same elements while the clock runs.
  const slots = useMemo(
    () => ({
      today: <TodayPanel />,
      tasks: <TasksPanel />,
      stats: <StatsPanel day={todayKey} />,
      sounds: (
        <>
          <MusicPanel />
          <div className="mt-10 border-t border-hairline pt-6">
            <SoundsPanel />
          </div>
        </>
      ),
      looks: <LooksPanel />,
      settings: (
        <>
          <SettingsPanel />
          <section className="mt-10 border-t border-hairline pt-6">
            <h2 className="mb-5 font-serif text-2xl font-medium leading-none text-text">Account</h2>
            <AccountPanel />
          </section>
          <section className="mt-10 border-t border-hairline pt-6">
            <h2 className="mb-5 font-serif text-2xl font-medium leading-none text-text">Data</h2>
            <DataPanel />
          </section>
        </>
      ),
    }),
    [todayKey],
  );

  return (
    <>
      <div
        className={`relative flex min-h-dvh flex-1 flex-col transition-[padding] duration-[240ms] ease-out motion-reduce:transition-none sm:h-dvh sm:overflow-hidden ${
          drawerOpen ? 'dock:pr-[calc(var(--drawer-w)+1rem)]' : ''
        } ${hidden ? 'cursor-none' : ''}`}
      >
        <TopBar
          todayMin={todayMin}
          goalMin={dailyGoalMin}
          streak={streak}
          drawerOpen={drawerOpen}
          onToggleDrawer={toggleDrawer}
          fullscreen={fullscreen}
          onToggleFullscreen={toggleFullscreen}
          onShortcuts={toggleSheet}
          faded={hidden}
        />

        <div data-faded={hidden} className="chrome flex shrink-0 justify-center pt-1 sm:-mt-1">
          <Quote now={now} />
        </div>

        <main className="flex min-h-0 flex-1 flex-col">
          <section className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-4 py-2 sm:gap-[clamp(0.75rem,2dvh,1.5rem)]">
            <div data-faded={hidden} className="chrome">
              <ModeTabs mode={timer.mode} counts={timer.todayCounts} onSelect={(m) => void selectMode(m)} />
            </div>
            <TimerDisplay remaining={remaining} planned={timer.plannedSec} variant={timerStyle} label={MODE_LABEL[timer.mode]} />
            <div className="flex flex-col items-center gap-1">
              <WorkingOn />
              <p data-faded={hidden} className="chrome text-xs tabular-nums tracking-wide text-faint">
                Session {sessionN} of {longEvery}
              </p>
            </div>
          </section>

          <BottomBar
            status={timer.status}
            onToggle={toggle}
            onReset={() => useTimer.getState().reset()}
            onSkip={skip}
            onMusic={openMusic}
            onTasks={openTasks}
            nowPlaying={nowPlaying}
            miniTimer={mini.button}
            faded={hidden}
          />
          <QuickCalendar todayKey={todayKey} faded={hidden} />
        </main>
        <Toasts />
      </div>

      <Drawer {...slots} />
      <ShortcutSheet fullscreen={fullscreen} onFullscreen={toggleFullscreen} />
      <ConfirmDialog />
      <AudioEngine />
      {mini.portal}
    </>
  );
}
