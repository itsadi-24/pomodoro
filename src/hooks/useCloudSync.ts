'use client';

import { useEffect } from 'react';
import { create } from 'zustand';
import type { User } from '@supabase/supabase-js';
import { getSupabase } from '@/lib/supabase';
import { deleteCloudTask, pushSettings, pushTask, syncLightweightData } from '@/lib/sync';
import { useSettings } from '@/stores/settings';
import { setTaskSyncHooks } from '@/stores/tasks';

interface AuthState {
  user: User | null;
  ready: boolean;
  syncing: boolean;
  lastSyncedAt: number | null;
  error: string | null;
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
}

let applyingRemoteSettings = false;
let syncTimer: ReturnType<typeof setTimeout> | null = null;

async function runSync(preferCloudSettings: boolean) {
  const client = getSupabase();
  const user = useAuth.getState().user;
  if (!client || !user) return;
  useAuth.setState({ syncing: true, error: null });
  try {
    await syncLightweightData(client, user.id, {
      preferCloudSettings,
      onApplySettings: (fn) => {
        applyingRemoteSettings = true;
        try {
          fn();
        } finally {
          applyingRemoteSettings = false;
        }
      },
    });
    useAuth.setState({ lastSyncedAt: Date.now(), syncing: false });
  } catch (err) {
    useAuth.setState({
      error: err instanceof Error ? err.message : 'Sync failed',
      syncing: false,
    });
  }
}

export const useAuth = create<AuthState>()((set) => ({
  user: null,
  ready: false,
  syncing: false,
  lastSyncedAt: null,
  error: null,
  syncNow: async () => {
    await runSync(false);
  },
  signOut: async () => {
    const client = getSupabase();
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) set({ error: error.message });
    else set({ user: null, lastSyncedAt: null, error: null });
  },
}));

/** Mount once: tracks Supabase auth state and keeps lightweight user data synced in the background. */
export function useCloudSync(): void {
  useEffect(() => {
    const client = getSupabase();
    if (!client) {
      useAuth.setState({ ready: true });
      return;
    }

    let mounted = true;
    void client.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      useAuth.setState({ user: data.user ?? null, ready: true });
      if (data.user) void runSync(true);
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      const prevUser = useAuth.getState().user;
      useAuth.setState({ user: nextUser, ready: true, error: null });
      if (nextUser && nextUser.id !== prevUser?.id) {
        void runSync(true);
      }
    });

    // Debounce pushing settings whenever the user edits preferences while signed in.
    const offSettings = useSettings.subscribe((s, prev) => {
      if (applyingRemoteSettings || s === prev) return;
      const user = useAuth.getState().user;
      if (!user) return;
      if (syncTimer) clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        void pushSettings(client, user.id).then(
          () => useAuth.setState({ lastSyncedAt: Date.now() }),
          (err) => useAuth.setState({ error: err instanceof Error ? err.message : 'Sync failed' }),
        );
      }, 1500);
    });

    const onFocus = () => {
      if (useAuth.getState().user) void runSync(false);
    };
    window.addEventListener('focus', onFocus);

    setTaskSyncHooks({
      upsert: (task) => {
        const user = useAuth.getState().user;
        if (!user) return;
        void pushTask(client, user.id, task).then(
          () => useAuth.setState({ lastSyncedAt: Date.now() }),
          (err) => useAuth.setState({ error: err instanceof Error ? err.message : 'Sync failed' }),
        );
      },
      remove: (id) => {
        const user = useAuth.getState().user;
        if (!user) return;
        void deleteCloudTask(client, user.id, id).then(
          () => useAuth.setState({ lastSyncedAt: Date.now() }),
          (err) => useAuth.setState({ error: err instanceof Error ? err.message : 'Sync failed' }),
        );
      },
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
      offSettings();
      setTaskSyncHooks(null);
      window.removeEventListener('focus', onFocus);
      if (syncTimer) {
        clearTimeout(syncTimer);
        syncTimer = null;
      }
    };
  }, []);
}
