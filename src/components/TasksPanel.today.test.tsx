import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { db } from '@/lib/db';
import { useTasks } from '@/stores/tasks';
import { useTimer } from '@/stores/timer';
import { useToasts } from '@/stores/toasts';
import { ConfirmDialog } from './ConfirmDialog';
import { TasksPanel } from './TasksPanel';

beforeEach(async () => {
  await db.tasks.clear();
  await db.sessions.clear();
  useTasks.setState({ tasks: [], loaded: false });
  useTimer.getState().setTask(null);
  await useTasks.getState().load();
  vi.restoreAllMocks();
});

const details = (title: string) => fireEvent.click(screen.getByRole('button', { name: `Edit details for ${title}` }));
const showAll = () => fireEvent.click(screen.getByRole('tab', { name: 'All' }));

const addTask = async (title: string) => {
  const input = screen.getByRole('textbox', { name: 'Add a task' });
  fireEvent.change(input, { target: { value: title } });
  fireEvent.keyDown(input, { key: 'Enter' });
  await screen.findByText(title);
};

const session = (id: string, taskId: string) => ({
  id,
  mode: 'focus' as const,
  startedAt: 1,
  endedAt: 2,
  plannedSec: 1500,
  focusedSec: 1500,
  completed: true,
  taskId,
});

describe('TasksPanel, Today view', () => {
  it('a fast double Enter while the add is in flight adds the task once', async () => {
    const realAdd = useTasks.getState().add;
    let finish: () => void = () => {};
    const add = vi.fn((title: string) => new Promise<Awaited<ReturnType<typeof realAdd>>>((r) => (finish = () => void realAdd(title).then(r))));
    useTasks.setState({ add });
    try {
      render(<TasksPanel />);
      const input = screen.getByRole('textbox', { name: 'Add a task' }) as HTMLInputElement;
      fireEvent.change(input, { target: { value: 'Once' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(add).toHaveBeenCalledTimes(1);
      finish();
      await waitFor(() => expect(input.value).toBe(''));
      // Free again once the first add has finished.
      fireEvent.change(input, { target: { value: 'Twice' } });
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(add).toHaveBeenCalledTimes(2);
      finish();
      await screen.findByText('Twice');
      expect(useTasks.getState().tasks.map((t) => t.title)).toEqual(['Once', 'Twice']);
    } finally {
      useTasks.setState({ add: realAdd });
    }
  });

  it('shows the empty state', () => {
    render(<TasksPanel />);
    expect(screen.getByText('Plan your session — add a task above.')).toBeTruthy();
  });

  it('adds a task on Enter and clears the input; empty Enter does nothing', async () => {
    render(<TasksPanel />);
    const input = screen.getByRole('textbox', { name: 'Add a task' }) as HTMLInputElement;
    expect(input.id).toBe('add-task-input');
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(useTasks.getState().tasks).toHaveLength(0);
    fireEvent.change(input, { target: { value: 'Ch.4 notes' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await screen.findByText('Ch.4 notes');
    expect(input.value).toBe('');
    expect(useTasks.getState().tasks.map((t) => t.title)).toEqual(['Ch.4 notes']);
    expect(screen.queryByText('Plan your session — add a task above.')).toBeNull();
  });

  it('completing a task moves it under "Completed today (1)"; unchecking restores it', async () => {
    render(<TasksPanel />);
    await addTask('Read');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Complete Read' }));
    await screen.findByText('Completed today (1)');
    const done = screen.getByRole('checkbox', { name: 'Mark Read not done' });
    expect(done.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(done);
    await waitFor(() => expect(screen.queryByText(/Completed today/)).toBeNull());
    expect(screen.getByRole('checkbox', { name: 'Complete Read' })).toBeTruthy();
  });

  it('keeps earlier completions out of Today, in a collapsed "Done (1)" group under All', async () => {
    const t = await useTasks.getState().add('Old one');
    await useTasks.getState().toggleDone(t.id, Date.now() - 3 * 86400000);
    render(<TasksPanel />);
    expect(screen.queryByText('Old one')).toBeNull();
    showAll();
    const toggle = screen.getByRole('button', { name: 'Done (1)' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Old one')).toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByText('Old one')).toBeTruthy();
  });

  it('sets the estimate in the details and shows progress from completed focus sessions', async () => {
    render(<TasksPanel />);
    await addTask('Write');
    const id = useTasks.getState().tasks[0].id;
    details('Write');
    for (let i = 1; i <= 4; i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Increase estimate' }));
      await waitFor(() => expect(useTasks.getState().tasks[0].estimate).toBe(i));
    }
    await waitFor(() => expect(screen.getByText('0 of 4 sessions')).toBeTruthy());
    await db.sessions.bulkAdd([session('a', id), session('b', id)]);
    await screen.findByText('2 of 4 sessions');
  });

  it('rename saves on Enter, keeps the old title when blank, and Esc undoes it', async () => {
    render(<TasksPanel />);
    await addTask('Draft');
    details('Draft');
    const edit = screen.getByRole('textbox', { name: 'Rename task' }) as HTMLInputElement;
    edit.focus();
    fireEvent.change(edit, { target: { value: 'Final' } });
    fireEvent.keyDown(edit, { key: 'Enter' });
    await screen.findByText('Final');
    edit.focus();
    fireEvent.change(edit, { target: { value: 'Nope' } });
    expect(fireEvent.keyDown(edit, { key: 'Escape' })).toBe(false); // preventDefault called
    expect(edit.value).toBe('Final');
    edit.focus();
    fireEvent.change(edit, { target: { value: '  ' } });
    fireEvent.blur(edit);
    expect(edit.value).toBe('Final');
    expect(useTasks.getState().tasks[0].title).toBe('Final');
  });

  it('Move down reorders; Delete asks to confirm and removes', async () => {
    render(
      <>
        <TasksPanel />
        <ConfirmDialog />
      </>,
    );
    await addTask('One');
    await addTask('Two');
    details('One');
    fireEvent.click(screen.getByRole('button', { name: 'Move down' }));
    await waitFor(() => expect(useTasks.getState().tasks.map((t) => t.title)).toEqual(['Two', 'One']));

    details('Two');
    fireEvent.click(screen.getByRole('button', { name: 'Delete Two' }));
    expect(await screen.findByRole('alertdialog')).toBeTruthy();
    expect(screen.getByText('Delete "Two"?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(useTasks.getState().tasks).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Delete Two' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(useTasks.getState().tasks.map((t) => t.title)).toEqual(['One']));
  });

  it('Esc closes an open dropdown, then the details, and never reaches the drawer', async () => {
    render(<TasksPanel />);
    await addTask('Edge');
    details('Edge');
    const toggle = screen.getByRole('button', { name: 'Edit details for Edge' });
    const status = screen.getByRole('button', { name: 'Status for Edge' });
    fireEvent.click(status);
    expect(fireEvent.keyDown(status, { key: 'Escape' })).toBe(false);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(fireEvent.keyDown(status, { key: 'Escape' })).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
  });

  it('a stepper at None or 12 stays focusable, so Esc still closes only the details', async () => {
    render(<TasksPanel />);
    await addTask('Edge');
    details('Edge');
    fireEvent.click(screen.getByRole('button', { name: 'Increase estimate' }));
    await waitFor(() => expect(useTasks.getState().tasks[0].estimate).toBe(1));
    const down = screen.getByRole('button', { name: 'Decrease estimate' });
    down.focus();
    fireEvent.click(down);
    await waitFor(() => expect(useTasks.getState().tasks[0].estimate).toBeNull());
    expect(down.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(down);
    expect(fireEvent.keyDown(down, { key: 'Escape' })).toBe(false);
    expect(screen.queryByRole('button', { name: 'Decrease estimate' })).toBeNull();
  });

  it('a failed add keeps the typed text and shows a toast', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(db.tasks, 'add').mockRejectedValueOnce(new Error('boom'));
    useToasts.getState().dismiss();
    render(<TasksPanel />);
    const input = screen.getByRole('textbox', { name: 'Add a task' }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Keep me' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(useToasts.getState().current?.text).toBe("Couldn't save — try again."));
    expect(input.value).toBe('Keep me');
    expect(useTasks.getState().tasks).toHaveLength(0);
  });

  it('clicking an open task sets it as Working on, and clicking again clears it', async () => {
    render(<TasksPanel />);
    await addTask('Study math');
    const id = useTasks.getState().tasks[0].id;
    const btn = screen.getByRole('button', { name: 'Study math' });
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(btn);
    expect(useTimer.getState().currentTaskId).toBe(id);
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(btn);
    expect(useTimer.getState().currentTaskId).toBeNull();
    expect(btn.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows what is due by now or in progress, and leaves the rest for later', async () => {
    const { add } = useTasks.getState();
    await add('Late', null, { status: 'backlog', dueDate: '2026-12-20' });
    await add('Now', null, { dueDate: '2026-12-22' });
    await add('Soon', null, { dueDate: '2026-12-23' });
    await add('Started', null, { status: 'in_progress', dueDate: '2026-12-30' });
    await add('Someday', null, { status: 'backlog' });
    await add('Whenever');
    await add('Dropped', null, { status: 'canceled' });
    render(<TasksPanel day="2026-12-22" />);
    const shown = () => screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-label')!.replace('Complete ', ''));
    expect(shown()).toEqual(['Late', 'Now', 'Started', 'Whenever']);
    fireEvent.click(screen.getByRole('button', { name: '2 more for later, 1 due tomorrow' }));
    expect(shown()).toEqual(['Started', 'Now', 'Soon', 'Whenever', 'Late', 'Someday']);
    expect(screen.getByText('Tomorrow')).toBeTruthy();
  });

  it('a task added for later opens All, so it does not vanish', async () => {
    render(<TasksPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Task options' }));
    fireEvent.click(screen.getByRole('button', { name: 'New task status' }));
    fireEvent.click(screen.getByRole('option', { name: 'Backlog' }));
    await addTask('Someday');
    expect(screen.getByRole('tab', { name: 'All' }).getAttribute('aria-selected')).toBe('true');
  });

  it('moving a task steps over tasks the view does not show', async () => {
    const { add } = useTasks.getState();
    await add('A');
    await add('Hidden', null, { status: 'backlog' });
    await add('B');
    render(<TasksPanel />);
    details('A');
    fireEvent.click(screen.getByRole('button', { name: 'Move down' }));
    await waitFor(() => expect(useTasks.getState().tasks.map((t) => t.title)).toEqual(['Hidden', 'B', 'A']));
  });
});
