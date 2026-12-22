import Dexie, { type Table } from 'dexie';
import type { SessionRecord, Task } from '@/lib/types';

export interface Track {
  id: string;
  kind: 'file' | 'youtube';
  title: string;
  order: number;
  /** True while the title is a placeholder the player may replace. */
  autoTitle?: boolean;
  blob?: Blob;
  youtube?: { videoId?: string; playlistId?: string };
}

export interface Photo {
  id: string;
  name: string;
  blob: Blob;
  addedAt: number;
}

/** A cloud row as this device and the account last agreed on it; see lib/sync.ts. */
export interface SyncBaseRow {
  table: string;
  id: string;
  row: Record<string, unknown>;
}

class PomodoroDB extends Dexie {
  sessions!: Table<SessionRecord, string>;
  tracks!: Table<Track, string>;
  photos!: Table<Photo, string>;
  tasks!: Table<Task, string>;
  syncBase!: Table<SyncBaseRow, [string, string]>;

  constructor() {
    super('pomodoro');
    this.version(1).stores({
      sessions: 'id, startedAt',
      tracks: 'id, order',
      photos: 'id',
    });
    this.version(2).stores({
      sessions: 'id, startedAt, taskId',
      tasks: 'id, order, done',
    });
    this.version(3).stores({
      tasks: 'id, order, done, status',
    });
    this.version(4).stores({
      syncBase: '[table+id], table',
    });
  }
}

export const db = new PomodoroDB();

export async function addSession(r: SessionRecord): Promise<void> {
  await db.sessions.put(r);
}
