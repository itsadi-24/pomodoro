import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { db } from '@/lib/db';
import { useTasks } from '@/stores/tasks';
import { useTimer } from '@/stores/timer';
import { useUi } from '@/stores/ui';
import { useToasts } from '@/stores/toasts';
import { ConfirmDialog } from './ConfirmDialog';
import { TodayPanel } from './TodayPanel';

beforeEach(async () => {
  await db.tasks.clear();
  await db.sessions.clear();
  useTasks.setState({ tasks: [], loaded: false });
  useTimer.getState().setTask(null);
  await useTasks.getState().load();
  vi.restoreAllMocks();
});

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

describe('TodayPanel', () => {
  it('a fast double Enter while the add is in flight adds the task once', async () => {
    const realAdd = useTasks.getState().add;
    let finish: () => void = () => {};
    const add = vi.fn((title: string) => new Promise<Awaited<ReturnType<typeof realAdd>>>((r) => (finish = () => void realAdd(title).then(r))));
    useTasks.setState({ add });
    try {
      render(<TodayPanel />);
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
    render(<TodayPanel />);
    expect(screen.getByText('Plan your session — add a task above.')).toBeTruthy();
  });

  it('adds a task on Enter and clears the input; empty Enter does nothing', async () => {
    render(<TodayPanel />);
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
    render(<TodayPanel />);
    await addTask('Read');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Complete Read' }));
    await screen.findByText('Completed today (1)');
    const done = screen.getByRole('checkbox', { name: 'Mark Read not done' });
    expect(done.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(done);
    await waitFor(() => expect(screen.queryByText(/Completed today/)).toBeNull());
    expect(screen.getByRole('checkbox', { name: 'Complete Read' })).toBeTruthy();
  });

  it('puts earlier completions in a collapsed "Earlier (1)" group', async () => {
    const t = await useTasks.getState().add('Old one');
    await useTasks.getState().toggleDone(t.id, Date.now() - 3 * 86400000);
    render(<TodayPanel />);
    const toggle = screen.getByRole('button', { name: /Earlier \(1\)/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Old one')).toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByText('Old one')).toBeTruthy();
  });

  it('sets the estimate in the menu and shows progress from completed focus sessions', async () => {
    render(<TodayPanel />);
    await addTask('Write');
    const id = useTasks.getState().tasks[0].id;
    fireEvent.click(screen.getByRole('button', { name: 'More for Write' }));
    for (let i = 1; i <= 4; i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Increase estimate' }));
      await waitFor(() => expect(useTasks.getState().tasks[0].estimate).toBe(i));
    }
    await waitFor(() => expect(screen.getByText('0/4')).toBeTruthy());
    await db.sessions.bulkAdd([session('a', id), session('b', id)]);
    await screen.findByText('2/4');
  });

  it('inline edit saves on Enter, keeps the old title when blank, cancels on Esc', async () => {
    render(<TodayPanel />);
    await addTask('Draft');
    fireEvent.doubleClick(screen.getByText('Draft'));
    let edit = screen.getByRole('textbox', { name: 'Edit task' });
    fireEvent.change(edit, { target: { value: 'Final' } });
    fireEvent.keyDown(edit, { key: 'Enter' });
    await screen.findByText('Final');
    fireEvent.doubleClick(screen.getByText('Final'));
    edit = screen.getByRole('textbox', { name: 'Edit task' });
    fireEvent.change(edit, { target: { value: 'Nope' } });
    const ev = fireEvent.keyDown(edit, { key: 'Escape' });
    expect(ev).toBe(false); // preventDefault called
    expect(screen.queryByRole('textbox', { name: 'Edit task' })).toBeNull();
    expect(screen.getByText('Final')).toBeTruthy();
    fireEvent.doubleClick(screen.getByText('Final'));
    edit = screen.getByRole('textbox', { name: 'Edit task' });
    fireEvent.change(edit, { target: { value: '  ' } });
    fireEvent.blur(edit);
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Edit task' })).toBeNull());
    expect(useTasks.getState().tasks[0].title).toBe('Final');
  });

  it('Move down reorders; Delete asks to confirm and removes', async () => {
    render(
      <>
        <TodayPanel />
        <ConfirmDialog />
      </>,
    );
    await addTask('One');
    await addTask('Two');
    fireEvent.click(screen.getByRole('button', { name: 'More for One' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move down' }));
    await waitFor(() => expect(useTasks.getState().tasks.map((t) => t.title)).toEqual(['Two', 'One']));

    fireEvent.click(screen.getByRole('button', { name: 'More for Two' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(await screen.findByRole('alertdialog')).toBeTruthy();
    expect(screen.getByText('Delete "Two"?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(useTasks.getState().tasks).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'More for Two' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(useTasks.getState().tasks.map((t) => t.title)).toEqual(['One']));
  });

  it('reports its menu as open to the UI store and Esc closes only the menu', async () => {
    render(<TodayPanel />);
    await addTask('Menu');
    fireEvent.click(screen.getByRole('button', { name: 'More for Menu' }));
    expect(useUi.getState().menuOpen).toBe(1);
    const menu = screen.getByRole('menu');
    const ev = fireEvent.keyDown(within(menu).getByRole('menuitem', { name: 'Edit' }), { key: 'Escape' });
    expect(ev).toBe(false);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(useUi.getState().menuOpen).toBe(0);
  });

  it('Esc after a stepper reaches None or 12 closes only the menu, not the drawer', async () => {
    render(<TodayPanel />);
    await addTask('Edge');
    fireEvent.click(screen.getByRole('button', { name: 'More for Edge' }));
    const up = screen.getByRole('button', { name: 'Increase estimate' });
    fireEvent.click(up);
    await waitFor(() => expect(useTasks.getState().tasks[0].estimate).toBe(1));
    const down = screen.getByRole('button', { name: 'Decrease estimate' });
    down.focus();
    fireEvent.click(down);
    await waitFor(() => expect(useTasks.getState().tasks[0].estimate).toBeNull());
    // The focused button stays in the DOM and focusable, so Esc reaches the menu handler.
    expect(down.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(down);
    expect(fireEvent.keyDown(down, { key: 'Escape' })).toBe(false);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('a failed add keeps the typed text and shows a toast', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(db.tasks, 'add').mockRejectedValueOnce(new Error('boom'));
    useToasts.getState().dismiss();
    render(<TodayPanel />);
    const input = screen.getByRole('textbox', { name: 'Add a task' }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Keep me' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(useToasts.getState().current?.text).toBe("Couldn't save — try again."));
    expect(input.value).toBe('Keep me');
    expect(useTasks.getState().tasks).toHaveLength(0);
  });

  it('clicking an open task sets it as Working on, and clicking again clears it', async () => {
    render(<TodayPanel />);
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
});
