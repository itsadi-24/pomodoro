'use client';

import { useEffect } from 'react';
import { create } from 'zustand';
import type { User } from '@supabase/supabase-js';
import { getSupabase } from '@/lib/supabase';
import { db } from '@/lib/db';
import { pickPortableSettings, SyncError, syncTables, SYNC_TABLES, type SyncTable } from '@/lib/sync';
import { usePlayer } from '@/stores/player';
import { useSettings } from '@/stores/settings';
import { useTasks } from '@/stores/tasks';
import { useTimer } from '@/stores/timer';

interface AuthState {
  user: User | null;
  ready: boolean;
  syncing: boolean;
  lastSyncedAt: number | null;
  error: string | null;
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const OFFLINE_MESSAGE = "Can't reach your account. Changes are saved here and will sync when you're back online.";
/** Lets a burst of edits go up together. */
const EDIT_DELAY = 1200;
const RETRY_DELAY = 30_000;

/** To sync next, and to sync after a pause. */
const queued = new Set<SyncTable>();
const waiting = new Set<SyncTable>();
let running: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

const cancelTimer = () => {
  if (timer) clearTimeout(timer);
  timer = null;
};

/** Shows what a sync brought in: these stores keep their own copy of the database. */
async function refresh(changed: Set<SyncTable>): Promise<void> {
  if (changed.has('tasks')) await useTasks.getState().load();
  if (changed.has('tracks')) await usePlayer.getState().load();
  if (changed.has('sessions')) useTimer.getState().recountToday(await db.sessions.toArray());
}

async function drain(): Promise<void> {
  try {
    while (queued.size > 0) {
      const client = getSupabase();
      const user = useAuth.getState().user;
      if (!client || !user) {
        queued.clear();
        return;
      }
      const tables = [...queued];
      queued.clear();
      useAuth.setState({ syncing: true, error: null });
      try {
        await refresh(await syncTables(client, user.id, tables, () => useAuth.getState().user?.id === user.id));
        useAuth.setState({ lastSyncedAt: Date.now() });
      } catch (err) {
        if (err instanceof SyncError) await refresh(err.changed).catch(() => {});
        const message = err instanceof Error ? err.message : 'Sync failed';
        const offline = !navigator.onLine || /fetch|network|load failed/i.test(message);
        useAuth.setState({ error: offline ? OFFLINE_MESSAGE : message });
        // Nothing is lost by waiting: the next sync finds the same differences again.
        requestSync(tables, RETRY_DELAY);
        return;
      }
    }
  } finally {
    running = null;
    useAuth.setState({ syncing: false });
  }
}

/** Syncs now. One sync at a time: a call during one runs its tables right after it. */
function runSync(tables: readonly SyncTable[] = SYNC_TABLES): Promise<void> {
  if (!useAuth.getState().user) return Promise.resolve();
  if (!navigator.onLine) {
    // Don't spend seconds on retries; coming back online starts a full sync.
    useAuth.setState({ error: OFFLINE_MESSAGE });
    return Promise.resolve();
  }
  cancelTimer();
  [...tables, ...waiting].forEach((t) => queued.add(t));
  waiting.clear();
  running ??= drain();
  return running;
}

/** Syncs these tables after a pause; calls within it are combined, and any sync before then takes them along. */
function requestSync(tables: readonly SyncTable[], delay = EDIT_DELAY): void {
  if (!useAuth.getState().user) return;
  tables.forEach((t) => waiting.add(t));
  cancelTimer();
  timer = setTimeout(() => void runSync([]), delay);
}

export const useAuth = create<AuthState>()((set) => ({
  user: null,
  ready: false,
  syncing: false,
  lastSyncedAt: null,
  error: null,
  syncNow: () => runSync(),
  signOut: async () => {
    const client = getSupabase();
    if (!client) return;
    // Send what's waiting first; offline, it stays here and goes up after the next sign-in.
    await runSync();
    const { error } = await client.auth.signOut();
    if (error) set({ error: error.message });
    else set({ user: null, lastSyncedAt: null, error: null });
  },
}));

/** Mount once: tracks the signed-in user and keeps this device in step with their account. */
export function useCloudSync(): void {
  useEffect(() => {
    const client = getSupabase();
    if (!client) {
      useAuth.setState({ ready: true });
      return;
    }

    // Fires at once with the stored session. (getUser() would ask the server, so opening the app
    // offline would look like being signed out.)
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      const before = useAuth.getState().user;
      useAuth.setState({ user, ready: true });
      // Deferred: Supabase holds its auth lock during this callback, and a sync needs it.
      if (user && user.id !== before?.id) setTimeout(() => void runSync(), 0);
    });

    // Every local change shows up in one of these stores after it's been saved. A sync's own
    // changes do too; the short follow-up sync finds nothing to do.
    const off = [
      useTasks.subscribe((s, prev) => {
        if (s.tasks !== prev.tasks) requestSync(['tasks']);
      }),
      usePlayer.subscribe((s, prev) => {
        if (s.tracks !== prev.tracks) requestSync(['tracks']);
      }),
      useSettings.subscribe((s, prev) => {
        const [now, then] = [pickPortableSettings(s), pickPortableSettings(prev)];
        if (Object.keys(now).some((k) => now[k as keyof typeof now] !== then[k as keyof typeof then])) requestSync(['settings']);
      }),
    ];

    const onReturn = () => {
      if (document.visibilityState === 'visible') void runSync();
    };
    window.addEventListener('focus', onReturn);
    window.addEventListener('online', onReturn);
    document.addEventListener('visibilitychange', onReturn);

    return () => {
      sub.subscription.unsubscribe();
      off.forEach((f) => f());
      window.removeEventListener('focus', onReturn);
      window.removeEventListener('online', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
      cancelTimer();
    };
  }, []);
}
