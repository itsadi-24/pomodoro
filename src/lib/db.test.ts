import { describe, it, expect } from 'vitest';
import Dexie from 'dexie';
import { db } from '@/lib/db';

describe('db upgrade', () => {
  it('upgradeKeepsRows', async () => {
    db.close();
    await Dexie.delete('pomodoro');
    const old = new Dexie('pomodoro');
    old.version(1).stores({ sessions: 'id, startedAt', tracks: 'id, order', photos: 'id' });
    await old.open();
    await old.table('sessions').bulkAdd([
      { id: 's1', mode: 'focus', startedAt: 1, endedAt: 2, plannedSec: 1, focusedSec: 1, completed: true },
      { id: 's2', mode: 'focus', startedAt: 3, endedAt: 4, plannedSec: 1, focusedSec: 1, completed: true },
    ]);
    await old.table('tracks').add({ id: 't1', kind: 'youtube', title: 'x', order: 0 });
    await old.table('photos').add({ id: 'p1', name: 'p', blob: new Blob(['x']), addedAt: 1 });
    old.close();

    await db.open();
    expect(await db.sessions.count()).toBe(2);
    expect(await db.tracks.count()).toBe(1);
    expect(await db.photos.count()).toBe(1);
    expect(await db.tasks.count()).toBe(0);
  });
});
