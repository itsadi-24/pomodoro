import { beforeEach, describe, expect, it } from 'vitest';
import { fakeSupabase } from '@/test/fakeSupabase';
import { db } from '@/lib/db';
import type { SessionRecord } from '@/lib/types';
import { DEFAULT_SETTINGS, useSettings } from '@/stores/settings';
import { usePlayer } from '@/stores/player';
import { useTasks } from '@/stores/tasks';
import { clearSyncBase, syncTables } from './sync';

let cloud: ReturnType<typeof fakeSupabase>;
const sync = (user = 'me') => {
  cloud.state.user = user;
  return syncTables(cloud.client, user);
};
const cloudTask = (id: string) => cloud.rows.tasks.find((t) => t.id === id);
const localTask = (id: string) => db.tasks.get(id);
const session = (id: string): SessionRecord => ({ id, mode: 'focus', startedAt: 1, endedAt: 2, plannedSec: 1500, focusedSec: 1500, completed: true });

beforeEach(async () => {
  cloud = fakeSupabase();
  await Promise.all([db.tasks.clear(), db.sessions.clear(), db.tracks.clear(), clearSyncBase()]);
  useSettings.getState().replaceAll(DEFAULT_SETTINGS);
  await useTasks.getState().load();
  await usePlayer.getState().load();
});

describe('syncTables', () => {
  it('uploads what only this device has and downloads what only the cloud has', async () => {
    const mine = await useTasks.getState().add('Mine', 3, { labels: ['a'], dueDate: '2026-12-30' });
    await sync();
    expect(cloudTask(mine.id)).toMatchObject({ user_id: 'me', title: 'Mine', estimate: 3, labels: ['a'], due_date: '2026-12-30' });
    cloud.rows.tasks.push({ ...cloudTask(mine.id), id: 'theirs', title: 'Theirs' });
    expect([...(await sync())]).toEqual(['tasks']);
    expect((await localTask('theirs'))?.title).toBe('Theirs');
  });

  it('does nothing when nothing changed', async () => {
    await useTasks.getState().add('Same');
    await db.sessions.put(session('s'));
    await sync();
    cloud.state.requests.length = 0;
    expect((await sync()).size).toBe(0);
    expect(cloud.state.requests.every((r) => r.startsWith('GET'))).toBe(true);
  });

  it('an edit made offline survives and is uploaded later', async () => {
    const t = await useTasks.getState().add('Before');
    await sync();
    cloud.state.offline = true;
    await useTasks.getState().rename(t.id, 'After');
    await expect(sync()).rejects.toThrow();
    cloud.state.offline = false;
    await sync();
    expect((await localTask(t.id))?.title).toBe('After');
    expect(cloudTask(t.id)?.title).toBe('After');
  });

  it('merges edits to different parts of a task from two devices', async () => {
    const t = await useTasks.getState().add('Task');
    await sync();
    await useTasks.getState().setPriority(t.id, 'high');
    cloudTask(t.id)!.title = 'Renamed elsewhere';
    await sync();
    expect(await localTask(t.id)).toMatchObject({ title: 'Renamed elsewhere', priority: 'high' });
    expect(cloudTask(t.id)).toMatchObject({ title: 'Renamed elsewhere', priority: 'high' });
  });

  it('keeps done and status in step when both devices changed them', async () => {
    const t = await useTasks.getState().add('Task');
    await sync();
    await useTasks.getState().toggleDone(t.id, 123);
    cloudTask(t.id)!.status = 'in_progress';
    await sync();
    expect(cloudTask(t.id)).toMatchObject({ status: 'done', done: true, done_at: 123 });
  });

  it('a task deleted here, even offline, stays deleted', async () => {
    const t = await useTasks.getState().add('Gone');
    await sync();
    cloud.state.offline = true;
    await useTasks.getState().remove(t.id);
    await expect(sync()).rejects.toThrow();
    cloud.state.offline = false;
    await sync();
    await sync();
    expect(cloud.rows.tasks).toEqual([]);
    expect(await db.tasks.count()).toBe(0);
  });

  it('a task deleted on another device is removed here, not uploaded again', async () => {
    await useTasks.getState().add('Gone');
    await sync();
    cloud.rows.tasks = [];
    await sync();
    expect(await db.tasks.count()).toBe(0);
    expect(cloud.rows.tasks).toEqual([]);
  });

  it('an edit beats a delete on the other side, but mere reordering does not', async () => {
    const [a, b, c, d] = [await useTasks.getState().add('A'), await useTasks.getState().add('B'), await useTasks.getState().add('C'), await useTasks.getState().add('D')];
    await sync();
    await useTasks.getState().rename(a.id, 'A edited');
    cloud.rows.tasks = cloud.rows.tasks.filter((t) => t.id !== a.id);
    await useTasks.getState().remove(b.id);
    cloudTask(b.id)!.title = 'B edited';
    await useTasks.getState().remove(c.id);
    cloudTask(c.id)!.sort_order = 99;
    await sync();
    const titles = ['A edited', 'B edited', 'D'];
    expect(cloud.rows.tasks.map((t) => t.title).sort()).toEqual(titles);
    expect((await db.tasks.toArray()).map((t) => t.title).sort()).toEqual(titles);
    expect(d.title).toBe('D');
  });

  it('YouTube tracks: a removed one stays removed, a rename is kept, and uploads never leave', async () => {
    const p = usePlayer.getState();
    await p.addYouTube('https://www.youtube.com/watch?v=aaaaaaaaaaa');
    await p.addYouTube('https://www.youtube.com/watch?v=bbbbbbbbbbb');
    await db.tracks.put({ id: 'file', kind: 'file', title: 'song', order: 9, blob: new Blob(['x']) });
    await sync();
    const [one, two] = usePlayer.getState().tracks;
    await p.remove(one.id);
    await p.rename(two.id, 'Lofi');
    await sync();
    await sync();
    expect(cloud.rows.tracks.map((t) => t.title)).toEqual(['Lofi']);
    expect((await db.tracks.toArray()).map((t) => t.title).sort()).toEqual(['Lofi', 'song']);
  });

  it('downloads every session past the 1,000-row limit, and never mistakes a missing page for deletions', async () => {
    cloud = fakeSupabase(1000);
    cloud.rows.sessions = Array.from({ length: 2345 }, (_, i) => ({
      user_id: 'me', id: `s${String(i).padStart(5, '0')}`, mode: 'focus', started_at: i, ended_at: i + 1, planned_sec: 1, focused_sec: 1, completed: true, task_id: null,
    }));
    await sync();
    expect(await db.sessions.count()).toBe(2345);
    await sync();
    expect(await db.sessions.count()).toBe(2345);
    expect(cloud.rows.sessions).toHaveLength(2345);
  });

  it('clearing everything while signed in clears the account too, in batches', async () => {
    await db.sessions.bulkPut(Array.from({ length: 250 }, (_, i) => session(`s${i}`)));
    await useTasks.getState().add('Task');
    await sync();
    expect(cloud.rows.sessions).toHaveLength(250);
    await Promise.all([db.sessions.clear(), db.tasks.clear()]);
    await sync();
    expect([cloud.rows.sessions, cloud.rows.tasks]).toEqual([[], []]);
  });

  it('clearing while signed out forgets the last sync, so signing in brings the account back', async () => {
    await useTasks.getState().add('Task');
    await sync();
    await Promise.all([db.tasks.clear(), clearSyncBase()]);
    await sync();
    expect(await db.tasks.count()).toBe(1);
  });

  it('another account on this browser never causes deletions in the first', async () => {
    await useTasks.getState().add('Mine');
    await sync('me');
    await db.tasks.clear();
    await sync('someone-else');
    await sync('me');
    expect(cloud.rows.tasks.filter((t) => t.user_id === 'me').map((t) => t.title)).toEqual(['Mine']);
  });

  it('an edit made while a sync is uploading goes up with the next one', async () => {
    const t = await useTasks.getState().add('One');
    cloud.state.beforeWrite = async () => {
      cloud.state.beforeWrite = undefined;
      await useTasks.getState().rename(t.id, 'Two');
    };
    await sync();
    expect((await localTask(t.id))?.title).toBe('Two');
    await sync();
    expect(cloudTask(t.id)?.title).toBe('Two');
  });

  it('settings: the account wins on first sign-in, then each side keeps its own changes', async () => {
    cloud.rows.settings.push({ user_id: 'me', data: { accent: 'teal', dailyGoalMin: 90 } });
    useSettings.getState().set('accent', 'lime');
    await sync();
    expect(useSettings.getState()).toMatchObject({ accent: 'teal', dailyGoalMin: 90 });
    useSettings.getState().set('dailyGoalMin', 60);
    (cloud.rows.settings[0].data as Record<string, unknown>).accent = 'coral';
    await sync();
    expect(useSettings.getState()).toMatchObject({ accent: 'coral', dailyGoalMin: 60 });
    expect(cloud.rows.settings[0].data).toMatchObject({ accent: 'coral', dailyGoalMin: 60 });
    expect(cloud.rows.settings[0].data).not.toHaveProperty('drawerTab');
  });

  it('an expired or missing sign-in is an error, never "everything was deleted"', async () => {
    await useTasks.getState().add('Precious');
    await sync();
    cloud.state.tokenExpired = true;
    await expect(sync()).rejects.toThrow('JWT expired');
    cloud.state.tokenExpired = false;
    cloud.state.user = null;
    await expect(syncTables(cloud.client, 'me')).rejects.toThrow();
    cloud.state.user = 'someone-else';
    await expect(syncTables(cloud.client, 'me')).rejects.toThrow();
    expect(await db.tasks.count()).toBe(1);
    expect(cloud.rows.tasks).toHaveLength(1);
  });

  it('an account that was wiped outright is filled again from this device', async () => {
    await useTasks.getState().add('Precious');
    await sync();
    for (const t of Object.keys(cloud.rows)) cloud.rows[t] = [];
    await sync();
    expect(await db.tasks.count()).toBe(1);
    expect(cloud.rows.tasks.map((t) => t.title)).toEqual(['Precious']);
  });

  it('stops without touching anything if the user signed out meanwhile', async () => {
    cloud.rows.tasks.push({ user_id: 'me', id: 'x', title: 'X', estimate: null, done: false, done_at: null, created_at: 1, sort_order: 0, status: 'todo', priority: 'none', due_date: null, labels: [] });
    await syncTables(cloud.client, 'me', undefined, () => false);
    expect(await db.tasks.count()).toBe(0);
  });
});
