import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { db } from '@/lib/db';
import { useTasks } from '@/stores/tasks';
import { useTimer } from '@/stores/timer';
import { TasksPanel } from './TasksPanel';

beforeEach(async () => {
  await db.tasks.clear();
  await db.sessions.clear();
  useTasks.setState({ tasks: [], loaded: false });
  useTimer.getState().setTask(null);
  await useTasks.getState().load();
});

const showAll = () => fireEvent.click(screen.getByRole('tab', { name: 'All' }));

describe('TasksPanel', () => {
  it('adds a task with status, priority, due date, and labels, persisted to IndexedDB', async () => {
    render(<TasksPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Task options' }));
    fireEvent.click(screen.getByRole('button', { name: 'New task status' }));
    fireEvent.click(screen.getByRole('option', { name: 'In Progress' }));
    fireEvent.click(screen.getByRole('button', { name: 'New task priority' }));
    fireEvent.click(screen.getByRole('option', { name: 'High' }));
    fireEvent.click(screen.getByRole('button', { name: 'Due date' }));
    fireEvent.click(screen.getByRole('button', { name: '2026-12-30' }));
    fireEvent.change(screen.getByLabelText('New task label'), { target: { value: 'study' } });
    fireEvent.change(screen.getByLabelText('Add a task'), { target: { value: 'Finish essay' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add task' }));

    expect(await screen.findByText('Finish essay')).toBeTruthy();
    showAll();
    expect(screen.getByText('#study')).toBeTruthy();
    expect(screen.getAllByText('High').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTitle('2026-12-30')).toBeTruthy();

    const stored = await db.tasks.toArray();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      title: 'Finish essay',
      status: 'in_progress',
      priority: 'high',
      dueDate: '2026-12-30',
      labels: ['study'],
    });
  });

  it('filters tasks by search query and status', async () => {
    await useTasks.getState().add('Alpha task', null, { status: 'todo', labels: ['work'] });
    await useTasks.getState().add('Beta task', null, { status: 'backlog', labels: ['home'] });
    render(<TasksPanel />);
    showAll();

    fireEvent.change(screen.getByLabelText('Search tasks'), { target: { value: 'alpha' } });
    expect(screen.getByText('Alpha task')).toBeTruthy();
    expect(screen.queryByText('Beta task')).toBeNull();

    fireEvent.change(screen.getByLabelText('Search tasks'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filter tasks' }));
    fireEvent.click(screen.getByRole('button', { name: 'Filter by status' }));
    fireEvent.click(screen.getByRole('option', { name: 'Backlog' }));
    expect(screen.queryByText('Alpha task')).toBeNull();
    expect(screen.getByText('Beta task')).toBeTruthy();
  });

  it('changes status and priority in the details', async () => {
    await useTasks.getState().add('Read chapter');
    render(<TasksPanel />);
    showAll();
    fireEvent.click(screen.getByRole('button', { name: 'Edit details for Read chapter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Status for Read chapter' }));
    fireEvent.click(screen.getByRole('option', { name: 'In Progress' }));
    await waitFor(() => expect(useTasks.getState().tasks[0].status).toBe('in_progress'));

    fireEvent.click(screen.getByRole('button', { name: 'Priority for Read chapter' }));
    fireEvent.click(screen.getByRole('option', { name: 'Urgent' }));
    await waitFor(() => expect(useTasks.getState().tasks[0].priority).toBe('urgent'));
  });

  it('filters tasks by date range and overdue preset', async () => {
    await db.tasks.bulkAdd([
      {
        id: 't1',
        title: 'Old overdue task',
        estimate: null,
        done: false,
        doneAt: null,
        createdAt: new Date(2026, 11, 1, 9).getTime(),
        order: 0,
        status: 'todo',
        dueDate: '2026-12-05',
      },
      {
        id: 't2',
        title: 'Future task',
        estimate: null,
        done: false,
        doneAt: null,
        createdAt: new Date(2026, 11, 20, 9).getTime(),
        order: 1,
        status: 'todo',
        dueDate: '2026-12-28',
      },
    ]);
    await useTasks.getState().load();
    render(<TasksPanel />);
    showAll();

    fireEvent.click(screen.getByRole('button', { name: 'Filter tasks' }));
    fireEvent.click(screen.getByRole('button', { name: 'Filter by date' }));
    fireEvent.click(screen.getByRole('option', { name: 'Custom range' }));
    fireEvent.click(screen.getByRole('button', { name: 'Filter from date' }));
    fireEvent.click(screen.getByRole('button', { name: '2026-12-01' }));
    fireEvent.click(screen.getByRole('button', { name: 'Filter to date' }));
    // Dates before From (2026-12-01) and after Today (2026-12-22) must be disabled.
    expect((screen.getByRole('button', { name: '2026-11-30' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: '2026-12-25' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '2026-12-10' }));
    expect(screen.getByText('Old overdue task')).toBeTruthy();
    expect(screen.queryByText('Future task')).toBeNull();

    // Selecting From after To must disable dates past To (2026-12-10).
    fireEvent.click(screen.getByRole('button', { name: 'Filter from date' }));
    expect((screen.getByRole('button', { name: '2026-12-15' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });

    fireEvent.click(screen.getByRole('button', { name: 'Filter by date' }));
    fireEvent.click(screen.getByRole('option', { name: 'Overdue' }));
    expect(screen.getByText('Old overdue task')).toBeTruthy();
    expect(screen.queryByText('Future task')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('Future task')).toBeTruthy();
  });

  it('renames and deletes a label globally across all tasks', async () => {
    await useTasks.getState().add('One', null, { labels: ['study', 'math'] });
    await useTasks.getState().add('Two', null, { labels: ['study'] });
    render(<TasksPanel />);
    showAll();

    fireEvent.click(screen.getByRole('button', { name: 'Filter tasks' }));
    fireEvent.click(screen.getByRole('button', { name: 'Manage labels' }));
    fireEvent.click(screen.getByRole('button', { name: '#study' }));
    const input = screen.getByLabelText('Rename label study');
    fireEvent.change(input, { target: { value: 'exam' } });
    fireEvent.blur(input);
    await waitFor(() => expect(useTasks.getState().tasks[0].labels).toEqual(['exam', 'math']));
    expect(useTasks.getState().tasks[1].labels).toEqual(['exam']);

    fireEvent.click(screen.getByRole('button', { name: 'Delete label exam' }));
    await waitFor(() => expect(useTasks.getState().tasks[0].labels).toEqual(['math']));
    expect(useTasks.getState().tasks[1].labels).toEqual([]);
  });
});
