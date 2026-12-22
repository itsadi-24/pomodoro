import type { SupabaseClient } from '@supabase/supabase-js';
import type { Table } from 'dexie';
import { db, type Track } from '@/lib/db';
import type { SessionRecord, Task, TaskPriority, TaskStatus } from '@/lib/types';
import { DEFAULT_SETTINGS, mergeSettings, useSettings, type Settings } from '@/stores/settings';

const LOCAL_ONLY = ['drawerOpen', 'drawerTab'] as const;
type PortableSettings = Omit<Settings, (typeof LOCAL_ONLY)[number]>;

/*
 * Three-way sync. For every row, `db.syncBase` keeps the version this device and the account last
 * agreed on. Comparing both sides with it tells an edit from a stale copy, and "deleted" from
 * "never uploaded", without any bookkeeping where the changes are made: offline edits, deletes,
 * imports and resets all show up as differences. The base lives in the same database as the data,
 * so a browser that evicts one loses both, and a lost copy is never taken for a deletion.
 */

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

export function pickPortableSettings(s: Settings): PortableSettings {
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
  planned_sec: Math.round(r.plannedSec),
  focused_sec: Math.round(r.focusedSec),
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

type Row = Record<string, unknown>;

/** JSON with sorted keys, so rows compare equal whatever order Postgres returns their keys in. */
const stable = (v: unknown): string =>
  JSON.stringify(v ?? null, (_, x: unknown) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)))
      : x,
  );

const same = (a: Row, b: Row, ignore?: string) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => k === ignore || stable(a[k]) === stable(b[k]));

/** Fields that only make sense together: a change to one takes the whole group from that side. */
const GROUPS = [['status', 'done', 'done_at']];

/** Each field from the side that changed it; from this device if both did. */
function mergeFields(base: Row, local: Row, cloud: Row): Row {
  const out: Row = {};
  for (const k of new Set([...Object.keys(local), ...Object.keys(cloud)])) {
    const group = GROUPS.find((g) => g.includes(k)) ?? [k];
    const localChanged = group.some((f) => stable(local[f]) !== stable(base[f]));
    out[k] = localChanged ? local[k] : cloud[k];
  }
  return out;
}

interface Merge {
  putLocal: Row[];
  deleteLocal: string[];
  putCloud: Row[];
  deleteCloud: string[];
  /** Already equal on both sides once the local writes are done. */
  agreed: Row[];
  /** Gone from both sides. */
  forget: string[];
}

function mergeRows(base: Map<string, Row>, local: Map<string, Row>, cloud: Map<string, Row>): Merge {
  const m: Merge = { putLocal: [], deleteLocal: [], putCloud: [], deleteCloud: [], agreed: [], forget: [] };
  for (const id of new Set([...base.keys(), ...local.keys(), ...cloud.keys()])) {
    const b = base.get(id);
    const l = local.get(id);
    const c = cloud.get(id);
    if (l && c) {
      // Never synced here before: the account's version wins.
      const merged = b ? mergeFields(b, l, c) : { ...l, ...c };
      if (!same(merged, l)) m.putLocal.push(merged);
      if (!same(merged, c)) m.putCloud.push(merged);
      else if (!b || !same(merged, b)) m.agreed.push(merged);
    } else if (l) {
      // Not in the account. Deleted there, unless it's new or was edited here since. (Position
      // doesn't count as an edit: moving one item renumbers its neighbours.)
      if (b && same(b, l, 'sort_order')) m.deleteLocal.push(id);
      else m.putCloud.push(l);
    } else if (c) {
      if (b && same(b, c, 'sort_order')) m.deleteCloud.push(id);
      else {
        m.putLocal.push(c);
        m.agreed.push(c);
      }
    } else m.forget.push(id);
  }
  return m;
}

export const SYNC_TABLES = ['tasks', 'sessions', 'tracks', 'settings'] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];
type ListTable = Exclude<SyncTable, 'settings'>;

const COLUMNS: Record<ListTable, string> = {
  sessions: 'user_id,id,mode,started_at,ended_at,planned_sec,focused_sec,completed,task_id',
  tasks: 'user_id,id,title,estimate,done,done_at,created_at,sort_order,status,priority,due_date,labels',
  tracks: 'user_id,id,kind,title,sort_order,auto_title,youtube',
};

/** This device's side of a table, as cloud rows. Uploaded audio files are never part of it. */
const LOCAL: Record<ListTable, { table: () => Table; read: (userId: string) => Promise<Row[]>; toLocal: (r: Row) => unknown }> = {
  sessions: {
    table: () => db.sessions,
    read: async (u) => (await db.sessions.toArray()).map((r) => ({ ...sessionToRow(u, r) })),
    toLocal: (r) => rowToSession(r as unknown as SessionRow),
  },
  tasks: {
    table: () => db.tasks,
    read: async (u) => (await db.tasks.toArray()).map((t) => ({ ...taskToRow(u, t) })),
    toLocal: (r) => rowToTask(r as unknown as TaskRow),
  },
  tracks: {
    table: () => db.tracks,
    read: async (u) => (await db.tracks.toArray()).filter((t) => t.kind === 'youtube').map((t) => ({ ...trackToRow(u, t) })),
    toLocal: (r) => rowToTrack(r as unknown as TrackRow),
  },
};

const PAGE = 1000;
const chunks = <T,>(list: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
const byId = (rows: Row[]) => new Map(rows.map((r) => [String(r.id), r]));

/**
 * Every row of a table, page by page: the API returns at most 1,000 at a time. Pages continue after
 * the last id, not at an offset, so a row deleted meanwhile can't make another one be skipped (and
 * then be taken for deleted).
 */
async function fetchAll(client: SupabaseClient, table: ListTable, userId: string, auth: string): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    let q = client.from(table).select(COLUMNS[table], { count: 'exact' }).eq('user_id', userId).order('id').limit(PAGE).setHeader('Authorization', auth);
    if (rows.length > 0) q = q.gt('id', rows[rows.length - 1].id as string);
    const { data, error, count } = await q;
    if (error) throw new Error(error.message);
    const page = data as unknown as Row[];
    rows.push(...page);
    if (count === null) throw new Error('Sync failed: the server did not say how many rows there are.');
    if (page.length >= count) return rows;
    if (page.length === 0) throw new Error('Sync failed: the server returned an incomplete list.');
  }
}

const readBase = async (table: SyncTable) => new Map((await db.syncBase.where('table').equals(table).toArray()).map((b) => [b.id, b.row]));
const saveBase = (table: SyncTable, rows: Row[]) => db.syncBase.bulkPut(rows.map((row) => ({ table, id: String(row.id), row })));
const dropBase = (table: SyncTable, ids: string[]) => db.syncBase.bulkDelete(ids.map((id): [string, string] => [table, id]));

/** Forgets the last sync. The next one joins both sides and deletes nothing. */
export async function clearSyncBase(): Promise<void> {
  await db.syncBase.clear();
}

/**
 * The user's own token, sent with every request. Left to itself, the client falls back to an
 * anonymous request when a session has run out, and those succeed with no rows, which would look like
 * everything had been deleted. An expired token of the user's is refused instead.
 */
async function bearer(client: SupabaseClient, userId: string): Promise<string> {
  const { data, error } = await client.auth.getSession();
  if (error) throw new Error(error.message);
  if (data.session?.user.id !== userId) throw new Error('Your sign-in has expired. Sign in again to sync.');
  return `Bearer ${data.session.access_token}`;
}

/**
 * The settings row is there from the first sync on, and a reset keeps it. If it's gone, the account
 * was emptied from outside: join both sides again rather than delete this device's copy to match.
 */
async function checkAccount(client: SupabaseClient, userId: string, auth: string): Promise<void> {
  if (!(await db.syncBase.get(['settings', 'settings']))) return;
  const { data, error } = await client.from('settings').select('user_id').eq('user_id', userId).setHeader('Authorization', auth).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) {
    await clearSyncBase();
    await claimBase(userId);
  }
}

/** The base describes one account; for another one, start over. */
async function claimBase(userId: string): Promise<void> {
  await db.transaction('rw', db.syncBase, async () => {
    const owner = await db.syncBase.get(['owner', 'owner']);
    if (owner?.row.userId === userId) return;
    await db.syncBase.clear();
    await db.syncBase.put({ table: 'owner', id: 'owner', row: { userId } });
  });
}

/** Syncs one table; resolves to whether this device's copy changed. */
async function syncList(client: SupabaseClient, userId: string, auth: string, table: ListTable, isCurrent: () => boolean): Promise<boolean> {
  const cloud = byId(await fetchAll(client, table, userId, auth));
  if (!isCurrent()) return false;
  const local = LOCAL[table];
  // Read, compare and write in one transaction, so an edit made meanwhile can't be overwritten.
  const merge = await db.transaction('rw', local.table(), db.syncBase, async () => {
    const m = mergeRows(await readBase(table), byId(await local.read(userId)), cloud);
    await local.table().bulkPut(m.putLocal.map(local.toLocal));
    await local.table().bulkDelete(m.deleteLocal);
    await saveBase(table, m.agreed);
    await dropBase(table, [...m.deleteLocal, ...m.forget]);
    return m;
  });
  // The base moves on only once the account has a change, so a failed upload is found again next time.
  const updated_at = new Date().toISOString();
  for (const rows of chunks(merge.putCloud, 500)) {
    if (!isCurrent()) break;
    const { error } = await client.from(table).upsert(rows.map((r) => ({ ...r, updated_at })), { onConflict: 'user_id,id' }).setHeader('Authorization', auth);
    if (error) throw new Error(error.message);
    await saveBase(table, rows);
  }
  for (const ids of chunks(merge.deleteCloud, 100)) {
    if (!isCurrent()) break;
    const { error } = await client.from(table).delete().eq('user_id', userId).in('id', ids).setHeader('Authorization', auth);
    if (error) throw new Error(error.message);
    await dropBase(table, ids);
  }
  return merge.putLocal.length > 0 || merge.deleteLocal.length > 0;
}

/** Settings are one row, merged setting by setting. */
async function syncSettings(client: SupabaseClient, userId: string, auth: string, isCurrent: () => boolean): Promise<boolean> {
  const { data, error } = await client.from('settings').select('data').eq('user_id', userId).setHeader('Authorization', auth).maybeSingle();
  if (error) throw new Error(error.message);
  const base = (await readBase('settings')).get('settings');
  if (!isCurrent()) return false;
  const cloud = data?.data as Row | undefined;
  const current = useSettings.getState();
  const local: Row = { ...pickPortableSettings(current) };
  const merged = !cloud ? local : base ? mergeFields(base, local, cloud) : { ...local, ...cloud };
  const changed = !same(merged, local);
  if (changed) {
    const { drawerOpen, drawerTab } = current;
    current.replaceAll({ ...mergeSettings(merged as Partial<Settings>), drawerOpen, drawerTab });
  }
  if (!cloud || !same(merged, cloud)) {
    const { error: pushError } = await client
      .from('settings')
      .upsert({ user_id: userId, data: merged, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
      .setHeader('Authorization', auth);
    if (pushError) throw new Error(pushError.message);
  }
  await saveBase('settings', [{ ...merged, id: 'settings' }]);
  return changed;
}

/**
 * Brings this device and the account in step, for all tables or just some. Resolves to the tables
 * whose local copy changed. One table failing doesn't stop the others; the first error is thrown at
 * the end. `isCurrent` turning false (signed out meanwhile) stops it from writing anything more.
 */
export async function syncTables(
  client: SupabaseClient,
  userId: string,
  tables: readonly SyncTable[] = SYNC_TABLES,
  isCurrent: () => boolean = () => true,
): Promise<Set<SyncTable>> {
  const auth = await bearer(client, userId);
  await claimBase(userId);
  await checkAccount(client, userId, auth);
  const changed = new Set<SyncTable>();
  const results = await Promise.allSettled(
    tables.map(async (t) => {
      const did = t === 'settings' ? await syncSettings(client, userId, auth, isCurrent) : await syncList(client, userId, auth, t, isCurrent);
      if (did) changed.add(t);
    }),
  );
  const failed = results.find((r) => r.status === 'rejected');
  if (failed) throw new SyncError(failed.reason instanceof Error ? failed.reason.message : 'Sync failed', changed);
  return changed;
}

/** A sync that failed part-way; `changed` lists the tables that did change locally. */
export class SyncError extends Error {
  constructor(
    message: string,
    readonly changed: Set<SyncTable>,
  ) {
    super(message);
  }
}
