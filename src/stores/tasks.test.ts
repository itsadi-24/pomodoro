import { describe, it, expect, beforeEach, vi } from 'vitest';
import { db } from '@/lib/db';
import { useTasks } from './tasks';
import { useTimer } from './timer';

const s = () => useTasks.getState();
const reload = async () => {
  useTasks.setState({ tasks: [], loaded: false });
  await s().load();
};

beforeEach(async () => {
  await db.tasks.clear();
  await db.sessions.clear();
  useTasks.setState({ tasks: [], loaded: false });
  useTimer.getState().hardReset();
});

describe('tasks store', () => {
  it('add trims, rejects empty titles and appends with order = max+1', async () => {
    const a = await s().add('  Write  ');
    const b = await s().add('Read', 3);
    expect(a.title).toBe('Write');
    expect(b.order).toBe(a.order + 1);
    expect(b.estimate).toBe(3);
    await expect(s().add('   ')).rejects.toThrow('Task title is required');
    await reload();
    expect(s().tasks.map((t) => t.title)).toEqual(['Write', 'Read']);
  });

  it('rename trims and persists', async () => {
    const a = await s().add('x');
    await s().rename(a.id, '  y ');
    await reload();
    expect(s().tasks[0].title).toBe('y');
  });

  it('setEstimate clamps to 1-12 or null', async () => {
    const a = await s().add('x');
    await s().setEstimate(a.id, 99);
    expect(s().tasks[0].estimate).toBe(12);
    await s().setEstimate(a.id, 0);
    expect(s().tasks[0].estimate).toBe(1);
    await reload();
    expect(s().tasks[0].estimate).toBe(1);
    await s().setEstimate(a.id, null);
    await reload();
    expect(s().tasks[0].estimate).toBeNull();
  });

  it('toggleDone sets and clears done/doneAt', async () => {
    const a = await s().add('x');
    await s().toggleDone(a.id, 5000);
    await reload();
    expect(s().tasks[0]).toMatchObject({ done: true, doneAt: 5000 });
    await s().toggleDone(a.id);
    await reload();
    expect(s().tasks[0]).toMatchObject({ done: false, doneAt: null });
  });

  it('move swaps with the neighbour and is a no-op at the ends', async () => {
    const a = await s().add('a');
    const b = await s().add('b');
    await s().move(a.id, -1);
    await s().move(b.id, 1);
    expect(s().tasks.map((t) => t.title)).toEqual(['a', 'b']);
    await s().move(a.id, 1);
    await reload();
    expect(s().tasks.map((t) => t.title)).toEqual(['b', 'a']);
  });

  it('remove deletes', async () => {
    const a = await s().add('a');
    await s().remove(a.id);
    await reload();
    expect(s().tasks).toEqual([]);
  });

  it('removingCurrentTaskClearsIt', async () => {
    const a = await s().add('a');
    useTimer.getState().setTask(a.id);
    useTimer.getState().start(1000);
    await s().remove(a.id);
    expect(useTimer.getState().currentTaskId).toBeNull();
    useTimer.getState().tick(1000 + 1500_000);
    await vi.waitFor(async () => expect(await db.sessions.count()).toBe(1));
    expect((await db.sessions.toArray())[0].taskId).toBeUndefined();
  });

  it('completing the current task clears it; other tasks leave it alone', async () => {
    const a = await s().add('a');
    const b = await s().add('b');
    useTimer.getState().setTask(a.id);
    await s().toggleDone(b.id);
    expect(useTimer.getState().currentTaskId).toBe(a.id);
    await s().toggleDone(a.id);
    expect(useTimer.getState().currentTaskId).toBeNull();
    await s().toggleDone(a.id);
    expect(useTimer.getState().currentTaskId).toBeNull();
  });

  it('load clears a current task that no longer exists or is done', async () => {
    await db.tasks.put({ id: 'live', title: 'live', estimate: null, done: false, doneAt: null, createdAt: 1, order: 0 });
    await db.tasks.put({ id: 'fin', title: 'fin', estimate: null, done: true, doneAt: 2, createdAt: 1, order: 1 });
    useTimer.getState().setTask('live');
    await reload();
    expect(useTimer.getState().currentTaskId).toBe('live');
    useTimer.getState().setTask('fin');
    await reload();
    expect(useTimer.getState().currentTaskId).toBeNull();
    useTimer.getState().setTask('ghost');
    await reload();
    expect(useTimer.getState().currentTaskId).toBeNull();
  });

  it('a failed load still marks the store loaded (so adding works) and rejects for the caller', async () => {
    const spy = vi.spyOn(db.tasks, 'toArray').mockRejectedValueOnce(new Error('boom'));
    useTimer.getState().setTask('kept');
    await expect(s().load()).rejects.toThrow('boom');
    expect(s()).toMatchObject({ tasks: [], loaded: true });
    // Unknown, not proven gone: leave the selection alone.
    expect(useTimer.getState().currentTaskId).toBe('kept');
    spy.mockRestore();
  });
});
