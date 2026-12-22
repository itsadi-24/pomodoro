import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { fakeSupabase } from '@/test/fakeSupabase';
import { db } from '@/lib/db';
import { clearSyncBase } from '@/lib/sync';
import { DEFAULT_SETTINGS, useSettings } from '@/stores/settings';
import { useTasks } from '@/stores/tasks';
import { OFFLINE_MESSAGE, useAuth, useCloudSync } from './useCloudSync';

const holder = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@/lib/supabase', () => ({ getSupabase: () => holder.client, isSupabaseConfigured: () => true }));

let cloud: ReturnType<typeof fakeSupabase>;
let emit: (session: unknown) => void;
const me = { user: { id: 'me', email: 'a@b.c' } };

beforeEach(async () => {
  cloud = fakeSupabase();
  holder.client = cloud.client;
  vi.spyOn(cloud.client.auth, 'onAuthStateChange').mockImplementation(((cb: (e: string, s: unknown) => void) => {
    emit = (s) => cb('SIGNED_IN', s);
    return { data: { subscription: { unsubscribe: () => {} } } };
  }) as never);
  await Promise.all([db.tasks.clear(), db.sessions.clear(), db.tracks.clear(), clearSyncBase()]);
  useSettings.getState().replaceAll(DEFAULT_SETTINGS);
  await useTasks.getState().load();
  useAuth.setState({ user: null, ready: false, syncing: false, error: null, lastSyncedAt: null });
});
afterEach(() => useAuth.setState({ user: null }));

const signIn = async () => {
  const hook = renderHook(() => useCloudSync());
  act(() => emit(me));
  await waitFor(() => expect(useAuth.getState().lastSyncedAt).not.toBeNull());
  return hook;
};

describe('useCloudSync', () => {
  it("shows another device's tasks without a page refresh", async () => {
    const t = await useTasks.getState().add('Mine');
    const { unmount } = await signIn();
    cloud.rows.tasks.push({ ...cloud.rows.tasks.find((r) => r.id === t.id), id: 'theirs', title: 'Theirs' });
    window.dispatchEvent(new Event('focus'));
    await waitFor(() => expect(useTasks.getState().tasks.map((x) => x.title).sort()).toEqual(['Mine', 'Theirs']));
    unmount();
  });

  it('uploads an edit shortly after it is made', async () => {
    const { unmount } = await signIn();
    await useTasks.getState().add('New');
    await waitFor(() => expect(cloud.rows.tasks.map((r) => r.title)).toEqual(['New']), { timeout: 3000 });
    unmount();
  });

  it('says so when the account is out of reach, and catches up once back online', async () => {
    const { unmount } = await signIn();
    cloud.state.offline = true;
    await useTasks.getState().add('Offline');
    await useAuth.getState().syncNow();
    expect(useAuth.getState()).toMatchObject({ error: OFFLINE_MESSAGE, syncing: false });
    cloud.state.offline = false;
    window.dispatchEvent(new Event('online'));
    await waitFor(() => expect(cloud.rows.tasks.map((r) => r.title)).toEqual(['Offline']));
    await waitFor(() => expect(useAuth.getState().error).toBeNull());
    unmount();
  });

  it('opening a panel does not count as a settings change', async () => {
    const { unmount } = await signIn();
    await new Promise((r) => setTimeout(r, 1400));
    cloud.state.requests.length = 0;
    useSettings.getState().set('drawerOpen', true);
    await new Promise((r) => setTimeout(r, 1400));
    expect(cloud.state.requests).toEqual([]);
    unmount();
  });
});
