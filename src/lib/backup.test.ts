import { describe, it, expect, beforeEach } from 'vitest';
import { db, type Track } from '@/lib/db';
import { buildBackup, parseBackup, previewBackup, applyBackup } from '@/lib/backup';
import { useSettings, DEFAULT_SETTINGS } from '@/stores/settings';
import { dayKey } from '@/lib/days';
import type { SessionRecord, Task } from '@/lib/types';

const sess = (id: string, startedAt: number): SessionRecord => ({
  id,
  mode: 'focus',
  startedAt,
  endedAt: startedAt + 1500_000,
  plannedSec: 1500,
  focusedSec: 1500,
  completed: true,
});

const yt: Track = { id: 'y1', kind: 'youtube', title: 'Lofi', order: 0, youtube: { videoId: 'abc' } };
const file: Track = { id: 'f1', kind: 'file', title: 'Song', order: 1, blob: new Blob(['x']) };

beforeEach(async () => {
  await Promise.all([db.sessions.clear(), db.tracks.clear(), db.photos.clear(), db.tasks.clear()]);
  useSettings.getState().replaceAll(DEFAULT_SETTINGS);
});

describe('backup', () => {
  it('roundTrip', async () => {
    await db.sessions.bulkPut([sess('a', 1_700_000_000_000), sess('b', 1_700_100_000_000), sess('c', 1_700_200_000_000)]);
    await db.tracks.bulkPut([yt, file]);
    const b = await buildBackup();
    expect(b.app).toBe('pomodoro');
    expect(b.version).toBe(2);
    expect(b.tasks).toEqual([]);
    expect(b.sessions).toHaveLength(3);
    expect(b.youtubeTracks).toHaveLength(1);
    expect(JSON.stringify(b)).not.toContain('blob');
    const { drawerOpen: _o, drawerTab: _t, ...portable } = DEFAULT_SETTINGS;
    void _o;
    void _t;
    expect(b.settings).toEqual(portable);
  });

  it('mergeIsIdempotent', async () => {
    const b = await (async () => {
      await db.sessions.bulkPut([sess('a', 1_700_000_000_000), sess('b', 1_700_100_000_000)]);
      await db.tracks.put(yt);
      const x = await buildBackup();
      await Promise.all([db.sessions.clear(), db.tracks.clear()]);
      return x;
    })();
    await applyBackup(b, 'merge');
    await applyBackup(b, 'merge');
    expect(await db.sessions.count()).toBe(2);
    expect(await db.tracks.count()).toBe(1);
  });

  it('replaceClears', async () => {
    await db.sessions.put(sess('old', 1_600_000_000_000));
    await db.tracks.bulkPut([file, { ...yt, id: 'oldy' }]);
    const b = parseBackup(
      JSON.stringify({ app: 'pomodoro', version: 1, exportedAt: 1, settings: { dailyGoalMin: 30 }, sessions: [sess('new', 1_700_000_000_000)], youtubeTracks: [yt] }),
    );
    await applyBackup(b, 'replace');
    expect((await db.sessions.toArray()).map((s) => s.id)).toEqual(['new']);
    const ids = (await db.tracks.toArray()).map((t) => t.id).sort();
    expect(ids).toEqual(['f1', 'y1']);
    expect(useSettings.getState().dailyGoalMin).toBe(30);
    expect(useSettings.getState().durations).toEqual(DEFAULT_SETTINGS.durations);
  });

  it('deep-merges partial durations over the defaults', async () => {
    const b = parseBackup(
      JSON.stringify({ app: 'pomodoro', version: 1, exportedAt: 1, settings: { durations: { focus: 10 } }, sessions: [], youtubeTracks: [] }),
    );
    await applyBackup(b, 'merge');
    expect(useSettings.getState().durations).toEqual({ focus: 10, short: 5, long: 15 });
  });

  it('rejectsInvalidBackup', () => {
    const msg = 'Not a Pomodoro backup file';
    expect(() => parseBackup('{}')).toThrow(msg);
    expect(() => parseBackup('not json')).toThrow(msg);
    expect(() => parseBackup(JSON.stringify({ app: 'other', version: 1, settings: {}, sessions: [] }))).toThrow(msg);
  });

  it('previewBackup', () => {
    const a = 1_700_000_000_000;
    const c = 1_700_500_000_000;
    const b = { app: 'pomodoro' as const, version: 1 as const, exportedAt: 0, settings: DEFAULT_SETTINGS, sessions: [sess('a', a), sess('c', c)], youtubeTracks: [], tasks: [] };
    expect(previewBackup(b)).toEqual({ sessions: 2, from: dayKey(a), to: dayKey(c) });
    expect(previewBackup({ ...b, sessions: [] })).toEqual({ sessions: 0, from: null, to: null });
  });

  const task = (id: string, title = id): Task => ({ id, title, estimate: null, done: false, doneAt: null, createdAt: 1, order: 0 });
  const file2 = (v: number, extra: object = {}) =>
    JSON.stringify({ app: 'pomodoro', version: v, exportedAt: 1, settings: {}, sessions: [], youtubeTracks: [], ...extra });

  it('buildBackup includes tasks', async () => {
    await db.tasks.bulkPut([task('t1'), task('t2')]);
    const b = await buildBackup();
    expect(b.version).toBe(2);
    expect(b.tasks.map((t) => t.id).sort()).toEqual(['t1', 't2']);
  });

  it('parseBackup accepts v1 and v2, rejects v3', () => {
    expect(parseBackup(file2(1)).tasks).toEqual([]);
    expect(parseBackup(file2(2, { tasks: [task('a')] })).tasks).toHaveLength(1);
    expect(() => parseBackup(file2(3))).toThrow('Not a Pomodoro backup file');
  });

  it('merge upserts tasks by id, replace replaces them', async () => {
    await db.tasks.put(task('a', 'old'));
    await db.tasks.put(task('keep'));
    await applyBackup(parseBackup(file2(2, { tasks: [task('a', 'new'), task('b')] })), 'merge');
    expect((await db.tasks.get('a'))?.title).toBe('new');
    expect(await db.tasks.count()).toBe(3);
    await applyBackup(parseBackup(file2(2, { tasks: [task('z')] })), 'replace');
    expect((await db.tasks.toArray()).map((t) => t.id)).toEqual(['z']);
  });

  it('settings deep-merge covers sounds', async () => {
    await applyBackup(parseBackup(file2(2, { settings: { sounds: { channels: { rain: { on: true, vol: 0.3 } } } } })), 'merge');
    const s = useSettings.getState().sounds;
    expect(s.master).toBe(0.7);
    expect(s.channels.rain).toEqual({ on: true, vol: 0.3 });
    expect(s.channels.fire).toEqual({ on: false, vol: 0.5 });
  });

  it('backups leave the drawer state out and keep the current one on import', async () => {
    useSettings.getState().set('drawerOpen', true);
    useSettings.getState().set('drawerTab', 'stats');
    const b = await buildBackup();
    expect(b.settings).not.toHaveProperty('drawerOpen');
    expect(b.settings).not.toHaveProperty('drawerTab');
    useSettings.getState().set('drawerTab', 'looks');
    await applyBackup(parseBackup(file2(2, { settings: { dailyGoalMin: 45, drawerOpen: false, drawerTab: 'today' } })), 'replace');
    expect(useSettings.getState()).toMatchObject({ dailyGoalMin: 45, drawerOpen: true, drawerTab: 'looks' });
  });
});
