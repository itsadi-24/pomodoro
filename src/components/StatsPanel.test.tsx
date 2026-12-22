import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { db } from '@/lib/db';
import type { SessionRecord } from '@/lib/types';
import { useTasks } from '@/stores/tasks';
import { dayKey } from '@/lib/days';
import { StatsPanel } from './StatsPanel';

const midnight = new Date();
midnight.setHours(0, 0, 0, 0);
const at = (h: number, m = 0) => midnight.getTime() + (h * 60 + m) * 60_000;

const rec = (id: string, mode: SessionRecord['mode'], startH: number, minutes: number, completed: boolean): SessionRecord => ({
  id,
  mode,
  startedAt: at(startH),
  endedAt: at(startH, minutes),
  plannedSec: minutes * 60,
  focusedSec: minutes * 60,
  completed,
});

beforeEach(async () => {
  await db.sessions.clear();
});

describe('StatsPanel', () => {
  it('summarises today', async () => {
    await db.sessions.bulkPut([
      rec('a', 'focus', 1, 25, true),
      rec('b', 'focus', 2, 25, true),
      rec('c', 'short', 3, 5, true),
      rec('d', 'focus', 4, 4, false),
    ]);
    render(<StatsPanel />);
    expect(await screen.findByText('54 min')).toBeTruthy();
    expect(screen.getByText(/^2 sessions · /)).toBeTruthy();
    expect(screen.getByText(/1 short break\b/)).toBeTruthy();
    expect(screen.getByText(/4 min of stopped focus/)).toBeTruthy();
  });

  describe('windows', () => {
    const NOW = new Date(2026, 11, 15, 12).getTime();
    const day = (offset: number, id: string, mode: SessionRecord['mode'], minutes: number, completed = true): SessionRecord => {
      const start = new Date(2026, 11, 15 + offset, 9).getTime();
      return { id, mode, startedAt: start, endedAt: start + minutes * 60_000, plannedSec: minutes * 60, focusedSec: minutes * 60, completed };
    };
    const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));

    it('yesterday is excluded from Today but in 7 days', async () => {
      await db.sessions.bulkPut([day(-1, 'y', 'focus', 25), day(0, 't', 'focus', 10)]);
      render(<StatsPanel day={dayKey(NOW)} />);
      expect(await screen.findByText('10 min')).toBeTruthy();
      tab('7 days');
      expect(await screen.findByText('35 min')).toBeTruthy();
    });

    it('8 days ago is excluded from 7 days but in 30 days', async () => {
      await db.sessions.bulkPut([day(-8, 'o', 'focus', 25), day(0, 't', 'focus', 10)]);
      render(<StatsPanel day={dayKey(NOW)} />);
      await screen.findByText('10 min');
      tab('7 days');
      expect(screen.getByText('10 min')).toBeTruthy();
      tab('30 days');
      expect(await screen.findByText('35 min')).toBeTruthy();
    });

    it('month average divides only by elapsed days', async () => {
      await db.sessions.bulkPut([day(-5, 'm', 'focus', 60)]);
      render(<StatsPanel day={dayKey(NOW)} />);
      tab('Month');
      // 60 min over 15 elapsed days = 4 min (31 days would give 1 min).
      expect(await screen.findByText('4 min')).toBeTruthy();
      expect(screen.getByRole('combobox', { name: 'Month' })).toBeTruthy();
    });

    it('tapping a bar shows that day', async () => {
      await db.sessions.bulkPut([day(-1, 'y', 'focus', 25)]);
      render(<StatsPanel day={dayKey(NOW)} />);
      tab('7 days');
      await screen.findByText('25 min');
      fireEvent.click(screen.getByRole('button', { name: 'Dec 14: 25 min' }));
      expect(screen.getByText(/Dec 14: 25 min · 1 session$/)).toBeTruthy();
    });

    it('pluralizes counts', async () => {
      await db.sessions.bulkPut([day(0, 'f', 'focus', 25), day(0, 's1', 'short', 5), day(0, 's2', 'short', 5)]);
      render(<StatsPanel day={dayKey(NOW)} />);
      expect(await screen.findByText('1 session · 2 short breaks')).toBeTruthy();
    });
  });

  describe('revamp sections', () => {
    const NOW = new Date(2026, 11, 21, 12).getTime();
    const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));
    const focus = (id: string, h: number, minutes: number, taskId?: string, dayOffset = 0): SessionRecord => {
      const start = new Date(2026, 11, 21 + dayOffset, h).getTime();
      return { id, mode: 'focus', startedAt: start, endedAt: start + minutes * 60_000, plannedSec: minutes * 60, focusedSec: minutes * 60, completed: true, taskId };
    };

    beforeEach(() => {
      useTasks.setState({
        tasks: [{ id: 't1', title: 'Ch.4 notes', estimate: null, done: false, doneAt: null, createdAt: 0, order: 0 }],
      });
    });

    it('Year tab renders 371 heat cells with a titled day', async () => {
      await db.sessions.bulkPut([focus('a', 9, 25, 't1'), focus('b', 10, 25, 't1')]);
      const { container } = render(<StatsPanel day={dayKey(NOW)} />);
      tab('Year');
      expect(await screen.findByTitle('21 Dec 2026: 50 min')).toBeTruthy();
      expect(container.querySelectorAll('[data-heat-cell]').length).toBe(371);
      expect(screen.getByText('0.8 h')).toBeTruthy();
    });

    it('When you focus shows 24 bars with the 9:00 label', async () => {
      await db.sessions.bulkPut([focus('a', 9, 25, 't1')]);
      render(<StatsPanel day={dayKey(NOW)} />);
      tab('7 days');
      expect(await screen.findByRole('img', { name: '9:00 — 25 min' })).toBeTruthy();
      expect(screen.getAllByRole('img', { name: /^\d+:00 — \d+ min$/ }).length).toBe(24);
    });

    it('is not shown on the Today tab', async () => {
      await db.sessions.bulkPut([focus('a', 9, 25, 't1')]);
      render(<StatsPanel day={dayKey(NOW)} />);
      await screen.findByText('By task');
      expect(screen.queryByText('When you focus')).toBeNull();
    });

    it('By task lists the task with minutes and sessions', async () => {
      await db.sessions.bulkPut([focus('a', 9, 25, 't1')]);
      render(<StatsPanel day={dayKey(NOW)} />);
      expect(await screen.findByText('Ch.4 notes')).toBeTruthy();
      expect(screen.getByText('25 min · 1 session')).toBeTruthy();
    });

    it('shows the empty state when the range has no focus', async () => {
      await db.sessions.bulkPut([focus('a', 9, 25, 't1', -3)]);
      render(<StatsPanel day={dayKey(NOW)} />);
      expect(await screen.findByText("No focus sessions yet — start one and it'll show up here.")).toBeTruthy();
      expect(screen.queryByText('By task')).toBeNull();
      tab('7 days');
      expect(await screen.findByText('By task')).toBeTruthy();
    });

    it('heatmap: arrows move focus, Enter picks, aria-selected set', async () => {
      await db.sessions.bulkPut([focus('a', 9, 25, 't1'), focus('b', 9, 30, 't1', -7)]);
      render(<StatsPanel day={dayKey(NOW)} />);
      tab('Year');
      const today = await screen.findByTitle('21 Dec 2026: 25 min');
      expect(today.getAttribute('tabindex')).toBe('0');
      today.focus();
      fireEvent.keyDown(today, { key: 'ArrowLeft' });
      const yest = screen.getByTitle('14 Dec 2026: 30 min');
      expect(document.activeElement).toBe(yest);
      fireEvent.keyDown(yest, { key: 'Enter' });
      expect(screen.getByText('14 Dec 2026: 30 min')).toBeTruthy();
      expect(yest.getAttribute('aria-selected')).toBe('true');
      fireEvent.keyDown(yest, { key: 'ArrowDown' });
      expect(document.activeElement).toBe(screen.getByTitle('15 Dec 2026: 0 min'));
    });

    it('a row with 0 completed sessions drops the session count', async () => {
      const s = { ...focus('a', 9, 5, 't1'), completed: false };
      await db.sessions.bulkPut([s]);
      render(<StatsPanel day={dayKey(NOW)} />);
      expect((await screen.findAllByText('5 min')).length).toBe(2);
      expect(screen.queryByText("5 min · 0 sessions")).toBeNull();
    });

    it('Month tab shows studied/missed markers only from first activity day', async () => {
      await db.sessions.bulkPut([focus('a', 9, 25, 't1', -2), focus('b', 10, 30, 't1', 0)]);
      render(<StatsPanel day={dayKey(NOW)} />);
      tab('Month');
      // First activity is Dec 19: Dec 19 & Dec 21 studied, Dec 20 missed, Dec 18 has no missed marker.
      const studiedCell = await screen.findByRole('gridcell', { name: 'Dec 19: 25 min, studied' });
      expect(studiedCell).toBeTruthy();
      expect(screen.getByRole('gridcell', { name: 'Dec 20: 0 min, missed' })).toBeTruthy();
      expect(screen.getByRole('gridcell', { name: 'Dec 18: 0 min' })).toBeTruthy();
      expect(screen.getByText('Consistency').nextElementSibling?.textContent).toBe('67%');
      expect(screen.getByText('Missed days').nextElementSibling?.textContent).toBe('1');

      // Tap Dec 19 to see its task breakdown.
      fireEvent.click(studiedCell);
      expect(screen.getByText('Dec 19: 25 min · 1 session')).toBeTruthy();
      expect(screen.getAllByText('Ch.4 notes').length).toBeGreaterThanOrEqual(2);
    });
  });
});
