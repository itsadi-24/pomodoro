import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { db } from '@/lib/db';
import { useTasks } from '@/stores/tasks';
import { useSettings, DEFAULT_SETTINGS } from '@/stores/settings';
import { QuickCalendar } from './QuickCalendar';

beforeEach(async () => {
  await db.sessions.clear();
  useSettings.getState().replaceAll({ ...DEFAULT_SETTINGS, drawerOpen: false, drawerTab: 'tasks' });
  useTasks.setState({
    tasks: [{ id: 't1', title: 'Physics ch.2', estimate: null, done: false, doneAt: null, createdAt: 0, order: 0 }],
  });
});

describe('QuickCalendar', () => {
  it('opens the popover, shows streaks/missed days, and lets you inspect a day', async () => {
    const start = new Date(2026, 11, 20, 9).getTime();
    await db.sessions.put({
      id: 's1',
      mode: 'focus',
      startedAt: start,
      endedAt: start + 25 * 60_000,
      plannedSec: 1500,
      focusedSec: 1500,
      completed: true,
      taskId: 't1',
    });

    render(<QuickCalendar todayKey="2026-12-22" todayMin={25} />);
    fireEvent.click(screen.getByRole('button', { name: 'Study calendar' }));

    expect(await screen.findByRole('dialog', { name: 'Study calendar' })).toBeTruthy();
    const dec20 = await screen.findByRole('gridcell', { name: 'Dec 20: 25 min, studied' });
    expect(dec20.textContent).toContain('25m');
    fireEvent.click(dec20);
    expect(screen.getByText('Dec 20: 25 min · 1 session')).toBeTruthy();
    expect(screen.getByText('Physics ch.2')).toBeTruthy();
    // Only Dec 21 is missed (Dec 1–19 are before first activity on Dec 20).
    expect(screen.getByRole('gridcell', { name: 'Dec 19: 0 min' })).toBeTruthy();
    expect(screen.getByText('Missed', { selector: 'dt' }).nextElementSibling?.textContent).toBe('1');
  });

  it('opens full stats drawer from the button and closes on Escape', async () => {
    render(<QuickCalendar todayKey="2026-12-22" todayMin={25} />);
    fireEvent.click(screen.getByRole('button', { name: 'Study calendar' }));
    expect(screen.getByRole('dialog', { name: 'Study calendar' })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Study calendar' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Study calendar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open full stats' }));
    expect(useSettings.getState().drawerOpen).toBe(true);
    expect(useSettings.getState().drawerTab).toBe('stats');
  });

  it('shows completed and left-out tasks for the selected day and omits Calendar text', async () => {
    const dec20 = new Date(2026, 11, 20, 10).getTime();
    useTasks.setState({
      tasks: [
        { id: 't1', title: 'Read ch.1', estimate: null, done: true, doneAt: dec20, createdAt: dec20, order: 0 },
        { id: 't2', title: 'Practice quiz', estimate: null, done: false, doneAt: null, createdAt: dec20, order: 1 },
      ],
    });
    render(<QuickCalendar todayKey="2026-12-22" todayMin={25} />);
    const trigger = screen.getByRole('button', { name: 'Study calendar' });
    expect(trigger.textContent).not.toContain('Calendar');

    fireEvent.click(trigger);
    fireEvent.click(await screen.findByRole('gridcell', { name: 'Dec 20: 0 min, missed' }));
    expect(screen.getByText('1 done')).toBeTruthy();
    expect(screen.getByText('1 left')).toBeTruthy();
    expect(screen.getByText('Read ch.1')).toBeTruthy();
    expect(screen.getByText('Practice quiz')).toBeTruthy();
  });
});
