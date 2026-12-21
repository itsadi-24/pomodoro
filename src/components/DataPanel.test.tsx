import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { db } from '@/lib/db';
import { useSettings, DEFAULT_SETTINGS } from '@/stores/settings';
import { useTasks } from '@/stores/tasks';
import { useTimer } from '@/stores/timer';
import { dayKey } from '@/lib/days';
import { DataPanel } from './DataPanel';

const T = 1_700_000_000_000;
const backupText = JSON.stringify({
  app: 'pomodoro',
  version: 1,
  exportedAt: 1,
  settings: {},
  youtubeTracks: [],
  sessions: [1, 2].map((i) => ({ id: `s${i}`, mode: 'focus', startedAt: T + i * 86_400_000, endedAt: T + i * 86_400_000 + 1_500_000, plannedSec: 1500, focusedSec: 1500, completed: true })),
});

beforeEach(async () => {
  await Promise.all([db.sessions.clear(), db.tracks.clear(), db.photos.clear(), db.tasks.clear()]);
  useTasks.setState({ tasks: [], loaded: true });
  useTimer.getState().hardReset();
  useSettings.getState().replaceAll(DEFAULT_SETTINGS);
});

const choose = (text: string) =>
  fireEvent.change(screen.getByTestId('import-input'), { target: { files: [new File([text], 'b.json', { type: 'application/json' })] } });

describe('DataPanel', () => {
  it('shows an error for an invalid file', async () => {
    render(<DataPanel />);
    choose('{"nope":1}');
    expect((await screen.findByRole('alert')).textContent).toBe('Not a Pomodoro backup file');
  });

  it('previews a valid backup and merges it', async () => {
    render(<DataPanel />);
    choose(backupText);
    expect(await screen.findByText(`2 sessions, ${dayKey(T + 86_400_000)} → ${dayKey(T + 2 * 86_400_000)}`)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    await waitFor(async () => expect(await db.sessions.count()).toBe(2));
  });

  const task = (id: string) => ({ id, title: id, estimate: null, done: false, doneAt: null, createdAt: 1, order: 0 });

  it('replace with a v1 backup empties the tasks store and clears the current task', async () => {
    await useTasks.getState().add('old');
    useTimer.getState().setTask(useTasks.getState().tasks[0].id);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<DataPanel />);
    choose(backupText);
    fireEvent.click(await screen.findByRole('button', { name: 'Replace' }));
    await waitFor(() => expect(useTasks.getState().tasks).toEqual([]));
    expect(useTimer.getState().currentTaskId).toBeNull();
    vi.restoreAllMocks();
  });

  it('merging a backup with tasks puts them in the tasks store', async () => {
    render(<DataPanel />);
    choose(JSON.stringify({ ...JSON.parse(backupText), version: 2, tasks: [task('t1'), task('t2')] }));
    fireEvent.click(await screen.findByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(useTasks.getState().tasks.map((t) => t.id).sort()).toEqual(['t1', 't2']));
  });

  it('reset all empties the tasks store', async () => {
    await useTasks.getState().add('old');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<DataPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Reset all data' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Everything was reset'));
    expect(useTasks.getState().tasks).toEqual([]);
    vi.restoreAllMocks();
  });
});
