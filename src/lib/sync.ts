import type { SupabaseClient } from '@supabase/supabase-js';
import { db, type Track } from '@/lib/db';
import type { SessionRecord, Task, TaskPriority, TaskStatus } from '@/lib/types';
import { DEFAULT_SETTINGS, mergeSettings, useSettings, type Settings } from '@/stores/settings';
import { useTimer } from '@/stores/timer';

const LOCAL_ONLY = ['drawerOpen', 'drawerTab'] as const;
type PortableSettings = Omit<Settings, (typeof LOCAL_ONLY)[number]>;

interface SessionRow {
  user_id: string;
  id: string;
  mode: SessionRecord['mode'];
  started_at: number;
  ended_at: number;
  planned_sec: number;
  focused_sec: number;
  completed: boolean;
  task_id: string | null;
}

interface TaskRow {
  user_id: string;
  id: string;
  title: string;
  estimate: number | null;
  done: boolean;
  done_at: number | null;
  created_at: number;
  sort_order: number;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  labels: string[];
}

interface TrackRow {
  user_id: string;
  id: string;
  kind: 'youtube';
  title: string;
  sort_order: number;
  auto_title: boolean | null;
  youtube: Track['youtube'] | null;
}

function pickPortableSettings(s: Settings): PortableSettings {
  const out = {} as Record<string, unknown>;
  for (const k of Object.keys(DEFAULT_SETTINGS)) {
    if (!(LOCAL_ONLY as readonly string[]).includes(k)) out[k] = s[k as keyof Settings];
  }
  return out as unknown as PortableSettings;
}

const sessionToRow = (userId: string, r: SessionRecord): SessionRow => ({
  user_id: userId,
  id: r.id,
  mode: r.mode,
  started_at: r.startedAt,
  ended_at: r.endedAt,
  planned_sec: r.plannedSec,
  focused_sec: r.focusedSec,
  completed: r.completed,
  task_id: r.taskId ?? null,
});

const rowToSession = (r: SessionRow): SessionRecord => ({
  id: r.id,
  mode: r.mode,
  startedAt: Number(r.started_at),
  endedAt: Number(r.ended_at),
  plannedSec: r.planned_sec,
  focusedSec: r.focused_sec,
  completed: r.completed,
  ...(r.task_id ? { taskId: r.task_id } : {}),
});

const taskToRow = (userId: string, t: Task): TaskRow => ({
  user_id: userId,
  id: t.id,
  title: t.title,
  estimate: t.estimate,
  done: t.done,
  done_at: t.doneAt,
  created_at: t.createdAt,
  sort_order: t.order,
  status: t.status ?? (t.done ? 'done' : 'todo'),
  priority: t.priority ?? 'none',
  due_date: t.dueDate ?? null,
  labels: t.labels ?? [],
});

const rowToTask = (r: TaskRow): Task => ({
  id: r.id,
  title: r.title,
  estimate: r.estimate,
  done: r.done,
  doneAt: r.done_at === null ? null : Number(r.done_at),
  createdAt: Number(r.created_at),
  order: r.sort_order,
  status: r.status ?? (r.done ? 'done' : 'todo'),
  priority: r.priority ?? 'none',
  dueDate: r.due_date ?? null,
  labels: Array.isArray(r.labels) ? r.labels : [],
});

/** Pushes a single task change to Supabase. */
export async function pushTask(client: SupabaseClient, userId: string, task: Task): Promise<void> {
  const { error } = await client
    .from('tasks')
    .upsert({ ...taskToRow(userId, task), updated_at: new Date().toISOString() }, { onConflict: 'user_id,id' });
  if (error) throw new Error(error.message);
}

/** Deletes a single task from Supabase. */
export async function deleteCloudTask(client: SupabaseClient, userId: string, id: string): Promise<void> {
  const { error } = await client.from('tasks').delete().eq('user_id', userId).eq('id', id);
  if (error) throw new Error(error.message);
}

const trackToRow = (userId: string, t: Track): TrackRow => ({
  user_id: userId,
  id: t.id,
  kind: 'youtube',
  title: t.title,
  sort_order: t.order,
  auto_title: t.autoTitle ?? null,
  youtube: t.youtube ?? null,
});

const rowToTrack = (r: TrackRow): Track => ({
  id: r.id,
  kind: 'youtube',
  title: r.title,
  order: r.sort_order,
  ...(r.auto_title !== null ? { autoTitle: r.auto_title } : {}),
  ...(r.youtube ? { youtube: r.youtube } : {}),
});

/** Pushes only portable settings to Supabase. */
export async function pushSettings(client: SupabaseClient, userId: string): Promise<void> {
  const data = pickPortableSettings(useSettings.getState());
  const { error } = await client
    .from('settings')
    .upsert({ user_id: userId, data, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
}

/**
 * Bidirectional sync of lightweight user data (sessions, tasks, YouTube tracks, and portable
 * settings). Local uploaded audio/photo blobs are never sent to the cloud.
 */
export async function syncLightweightData(
  client: SupabaseClient,
  userId: string,
  opts: { onApplySettings?: (fn: () => void) => void; preferCloudSettings?: boolean } = {},
): Promise<void> {
  const [cloudSessionsRes, cloudTasksRes, cloudTracksRes, cloudSettingsRes] = await Promise.all([
    client.from('sessions').select('user_id,id,mode,started_at,ended_at,planned_sec,focused_sec,completed,task_id'),
    client.from('tasks').select('user_id,id,title,estimate,done,done_at,created_at,sort_order,status,priority,due_date,labels'),
    client.from('tracks').select('user_id,id,kind,title,sort_order,auto_title,youtube'),
    client.from('settings').select('data').eq('user_id', userId).maybeSingle(),
  ]);

  if (cloudSessionsRes.error) throw new Error(cloudSessionsRes.error.message);
  if (cloudTasksRes.error) throw new Error(cloudTasksRes.error.message);
  if (cloudTracksRes.error) throw new Error(cloudTracksRes.error.message);
  if (cloudSettingsRes.error) throw new Error(cloudSettingsRes.error.message);

  const [localSessions, localTasks, localTracks] = await Promise.all([
    db.sessions.toArray(),
    db.tasks.toArray(),
    db.tracks.orderBy('order').toArray(),
  ]);
  const localYoutube = localTracks.filter((t) => t.kind === 'youtube');

  const cloudSessions = ((cloudSessionsRes.data ?? []) as SessionRow[]).map(rowToSession);
  const cloudTasks = ((cloudTasksRes.data ?? []) as TaskRow[]).map(rowToTask);
  const cloudTracks = ((cloudTracksRes.data ?? []) as TrackRow[]).map(rowToTrack);

  // Push local rows that aren't in the cloud yet (or updated locally).
  const cloudSessionIds = new Set(cloudSessions.map((r) => r.id));
  const sessionsToPush = localSessions.filter((r) => !cloudSessionIds.has(r.id)).map((r) => sessionToRow(userId, r));
  if (sessionsToPush.length > 0) {
    const { error } = await client.from('sessions').upsert(sessionsToPush, { onConflict: 'user_id,id' });
    if (error) throw new Error(error.message);
  }

  const cloudTaskIds = new Set(cloudTasks.map((t) => t.id));
  const tasksToPush = localTasks.filter((t) => !cloudTaskIds.has(t.id)).map((t) => taskToRow(userId, t));
  if (tasksToPush.length > 0) {
    const { error } = await client.from('tasks').upsert(tasksToPush, { onConflict: 'user_id,id' });
    if (error) throw new Error(error.message);
  }

  const cloudTrackIds = new Set(cloudTracks.map((t) => t.id));
  const tracksToPush = localYoutube.filter((t) => !cloudTrackIds.has(t.id)).map((t) => trackToRow(userId, t));
  if (tracksToPush.length > 0) {
    const { error } = await client.from('tracks').upsert(tracksToPush, { onConflict: 'user_id,id' });
    if (error) throw new Error(error.message);
  }

  // Merge cloud rows into local IndexedDB without touching local file blobs.
  await db.transaction('rw', db.sessions, db.tasks, db.tracks, async () => {
    if (cloudSessions.length > 0) await db.sessions.bulkPut(cloudSessions);
    if (cloudTasks.length > 0) await db.tasks.bulkPut(cloudTasks);
    if (cloudTracks.length > 0) await db.tracks.bulkPut(cloudTracks);
  });

  // Recount today's focus/break totals after merging cloud sessions.
  useTimer.getState().recountToday(await db.sessions.toArray());

  // Settings: prefer cloud row on sign-in when present; otherwise push local settings up.
  const cloudSettings = cloudSettingsRes.data?.data as Partial<Settings> | undefined;
  if (cloudSettings && Object.keys(cloudSettings).length > 0 && opts.preferCloudSettings !== false) {
    const apply = () => {
      const { drawerOpen, drawerTab } = useSettings.getState();
      useSettings.getState().replaceAll({ ...mergeSettings(cloudSettings), drawerOpen, drawerTab });
    };
    if (opts.onApplySettings) opts.onApplySettings(apply);
    else apply();
  } else {
    await pushSettings(client, userId);
  }
}
