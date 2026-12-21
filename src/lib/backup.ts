import { db, type Track } from '@/lib/db';
import { dayKey } from '@/lib/days';
import type { SessionRecord, Task } from '@/lib/types';
import { useSettings, DEFAULT_SETTINGS, mergeSettings, type Settings } from '@/stores/settings';

/** UI state that belongs to this browser, not to the backup. */
const LOCAL_ONLY = ['drawerOpen', 'drawerTab'] as const;
type LocalOnly = (typeof LOCAL_ONLY)[number];
export type PortableSettings = Omit<Settings, LocalOnly>;

export interface Backup {
  app: 'pomodoro';
  version: 1 | 2;
  exportedAt: number;
  settings: PortableSettings;
  sessions: SessionRecord[];
  youtubeTracks: Omit<Track, 'blob'>[];
  tasks: Task[];
}

const INVALID = 'Not a Pomodoro backup file';

function pickSettings(): PortableSettings {
  const s = useSettings.getState();
  const out = {} as Record<string, unknown>;
  for (const k of Object.keys(DEFAULT_SETTINGS)) {
    if (!(LOCAL_ONLY as readonly string[]).includes(k)) out[k] = s[k as keyof Settings];
  }
  return out as unknown as PortableSettings;
}

export async function buildBackup(): Promise<Backup> {
  const [sessions, tracks, tasks] = await Promise.all([
    db.sessions.toArray(),
    db.tracks.orderBy('order').toArray(),
    db.tasks.orderBy('order').toArray(),
  ]);
  return {
    app: 'pomodoro',
    version: 2,
    exportedAt: Date.now(),
    settings: pickSettings(),
    sessions,
    youtubeTracks: tracks.filter((t) => t.kind === 'youtube').map(({ blob: _blob, ...rest }) => (void _blob, rest)),
    tasks,
  };
}

export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(INVALID);
  }
  const b = data as Partial<Backup> | null;
  if (
    !b ||
    typeof b !== 'object' ||
    b.app !== 'pomodoro' ||
    (b.version !== 1 && b.version !== 2) ||
    !Array.isArray(b.sessions) ||
    !b.settings ||
    typeof b.settings !== 'object' ||
    Array.isArray(b.settings)
  ) {
    throw new Error(INVALID);
  }
  return {
    ...(b as Backup),
    youtubeTracks: Array.isArray(b.youtubeTracks) ? b.youtubeTracks : [],
    tasks: Array.isArray(b.tasks) ? b.tasks : [],
  };
}

export function previewBackup(b: Backup): { sessions: number; from: string | null; to: string | null } {
  if (b.sessions.length === 0) return { sessions: 0, from: null, to: null };
  let min = Infinity;
  let max = -Infinity;
  for (const s of b.sessions) {
    if (s.startedAt < min) min = s.startedAt;
    if (s.startedAt > max) max = s.startedAt;
  }
  return { sessions: b.sessions.length, from: dayKey(min), to: dayKey(max) };
}

export async function applyBackup(b: Backup, mode: 'merge' | 'replace'): Promise<void> {
  await db.transaction('rw', db.sessions, db.tracks, db.tasks, async () => {
    if (mode === 'replace') {
      await db.sessions.clear();
      await db.tracks.where('id').anyOf((await db.tracks.toArray()).filter((t) => t.kind === 'youtube').map((t) => t.id)).delete();
      await db.sessions.bulkPut(b.sessions);
      await db.tracks.bulkPut(b.youtubeTracks);
      await db.tasks.clear();
      await db.tasks.bulkPut(b.tasks);
    } else {
      await db.sessions.bulkPut(b.sessions);
      const existing = new Set(await db.tracks.toCollection().primaryKeys());
      await db.tracks.bulkPut(b.youtubeTracks.filter((t) => !existing.has(t.id)));
      await db.tasks.bulkPut(b.tasks);
    }
  });
  const { drawerOpen, drawerTab } = useSettings.getState();
  useSettings.getState().replaceAll({ ...mergeSettings(b.settings), drawerOpen, drawerTab });
}
