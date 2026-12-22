'use client';

import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import { taskPriority, taskStatus, useTasks } from '@/stores/tasks';
import { DatePicker } from '@/components/ui/DatePicker';
import { Select } from '@/components/ui/Select';
import { addDays, dayKey } from '@/lib/days';
import type { Task, TaskPriority, TaskStatus } from '@/lib/types';
import { attempt, priorityOptions, statusOptions } from './meta';

const DATE_FILTER_OPTIONS = [
  { value: 'all', label: 'Any time' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'This month' },
  { value: 'overdue', label: 'Overdue', tone: 'text-rose-300' },
  { value: 'custom', label: 'Custom range' },
] as const;

type DateFilterMode = (typeof DATE_FILTER_OPTIONS)[number]['value'];

/** Search and filter state for the All view, and the tasks that match. */
export function useTaskFilters(tasks: Task[], today: string) {
  const [query, setQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<TaskStatus | 'all'>('all');
  const [filterPriority, setFilterPriority] = useState<TaskPriority | 'all'>('all');
  const [filterLabel, setFilterLabel] = useState<string | null>(null);
  const [filterDateMode, setFilterDateMode] = useState<DateFilterMode>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const allLabels = useMemo(() => {
    const set = new Set<string>();
    for (const t of tasks) for (const l of t.labels ?? []) set.add(l);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [tasks]);

  const dateFilterActive = filterDateMode !== 'all' || Boolean(dateFrom) || Boolean(dateTo);
  const activeFilterCount =
    (filterStatus !== 'all' ? 1 : 0) + (filterPriority !== 'all' ? 1 : 0) + (filterLabel ? 1 : 0) + (dateFilterActive ? 1 : 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const weekStart = addDays(today, -6);
    const monthStart = `${today.slice(0, 7)}-01`;
    const rangeFrom =
      filterDateMode === 'today'
        ? today
        : filterDateMode === 'week'
          ? weekStart
          : filterDateMode === 'month'
            ? monthStart
            : filterDateMode === 'custom'
              ? dateFrom
              : '';
    const rangeTo =
      filterDateMode === 'today' || filterDateMode === 'week' || filterDateMode === 'month'
        ? today
        : filterDateMode === 'custom'
          ? dateTo
          : '';

    return tasks.filter((t) => {
      const s = taskStatus(t);
      const p = taskPriority(t);
      if (filterStatus !== 'all' && s !== filterStatus) return false;
      if (filterPriority !== 'all' && p !== filterPriority) return false;
      if (filterLabel && !(t.labels ?? []).includes(filterLabel)) return false;
      if (filterDateMode === 'overdue') {
        if (s === 'done' || s === 'canceled' || !t.dueDate || t.dueDate >= today) return false;
      } else if (rangeFrom || rangeTo) {
        const dates = [
          t.dueDate ?? null,
          t.doneAt !== null ? dayKey(t.doneAt) : null,
          dayKey(t.createdAt),
        ].filter((d): d is string => Boolean(d));
        const inRange = dates.some((d) => (!rangeFrom || d >= rangeFrom) && (!rangeTo || d <= rangeTo));
        if (!inRange) return false;
      }
      if (q && !t.title.toLowerCase().includes(q) && !(t.labels ?? []).some((l) => l.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [tasks, query, filterStatus, filterPriority, filterLabel, filterDateMode, dateFrom, dateTo, today]);

  const clear = () => {
    setFilterStatus('all');
    setFilterPriority('all');
    setFilterLabel(null);
    setFilterDateMode('all');
    setDateFrom('');
    setDateTo('');
  };

  return {
    query, setQuery, filterStatus, setFilterStatus, filterPriority, setFilterPriority, filterLabel, setFilterLabel,
    filterDateMode, setFilterDateMode, dateFrom, setDateFrom, dateTo, setDateTo,
    allLabels, activeFilterCount, filtered, clear,
    /** A search or filter is hiding something. */
    narrowing: activeFilterCount > 0 || query.trim() !== '',
  };
}

/** The All view's search field, filters and label manager. */
export function TaskFilters({ filters, today }: { filters: ReturnType<typeof useTaskFilters>; today: string }) {
  const {
    query, setQuery, filterStatus, setFilterStatus, filterPriority, setFilterPriority, filterLabel, setFilterLabel,
    filterDateMode, setFilterDateMode, dateFrom, setDateFrom, dateTo, setDateTo, allLabels, activeFilterCount, clear,
  } = filters;
  const { renameLabel, deleteLabel } = useTasks.getState();
  const [showFilters, setShowFilters] = useState(false);
  const [showManageLabels, setShowManageLabels] = useState(false);
  const [editingLabel, setEditingLabel] = useState<string | null>(null);
  const [labelRenameDraft, setLabelRenameDraft] = useState('');

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 px-1">
        <Search className="size-4 shrink-0 text-faint" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tasks or labels…"
          aria-label="Search tasks"
          className="min-w-0 flex-1 bg-transparent text-sm text-text placeholder:text-faint outline-none"
        />
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          aria-label="Filter tasks"
          className={`ring-focus inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition ${
            showFilters || activeFilterCount > 0
              ? 'border-[color-mix(in_oklab,var(--accent)_50%,transparent)] bg-white/[0.08] text-text'
              : 'border-hairline bg-white/[0.03] text-muted hover:text-text'
          }`}
        >
          <SlidersHorizontal className="size-3.5" aria-hidden />
          Filters
          {activeFilterCount > 0 && <span className="tabular-nums text-[var(--accent)]">({activeFilterCount})</span>}
        </button>
      </div>

      {showFilters && (
        <div className="flex flex-col gap-2.5 animate-rise rounded-2xl bg-white/[0.04] p-3">
          <div className="grid grid-cols-2 gap-2">
            <Select
              ariaLabel="Filter by status"
              prefix="Status:"
              value={filterStatus}
              onChange={setFilterStatus}
              options={[
                { value: 'all', label: 'All' },
                ...statusOptions,
              ]}
            />
            <Select
              ariaLabel="Filter by priority"
              prefix="Priority:"
              align="right"
              value={filterPriority}
              onChange={setFilterPriority}
              options={[
                { value: 'all', label: 'All' },
                ...priorityOptions.filter((p) => p.value !== 'none'),
              ]}
            />
            <Select
              ariaLabel="Filter by date"
              prefix="Date:"
              value={filterDateMode}
              onChange={(val) => {
                setFilterDateMode(val);
                if (val !== 'custom') {
                  setDateFrom('');
                  setDateTo('');
                }
              }}
              options={[...DATE_FILTER_OPTIONS]}
            />
            <Select
              ariaLabel="Filter by label"
              prefix="Label:"
              align="right"
              value={filterLabel ?? '__all__'}
              onChange={(val) => setFilterLabel(val === '__all__' ? null : val)}
              options={[
                { value: '__all__', label: 'All' },
                ...allLabels.map((l) => ({ value: l, label: `#${l}` })),
              ]}
            />
          </div>
          {filterDateMode === 'custom' && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <DatePicker
                value={dateFrom}
                max={dateTo && dateTo < today ? dateTo : today}
                placeholder="From"
                ariaLabel="Filter from date"
                onChange={(val) => {
                  const clampedFrom = val && val > today ? today : val;
                  setDateFrom(clampedFrom);
                  if (clampedFrom && dateTo && clampedFrom > dateTo) setDateTo(clampedFrom);
                }}
              />
              <span className="text-xs text-faint">to</span>
              <DatePicker
                value={dateTo}
                min={dateFrom || undefined}
                max={today}
                placeholder="To"
                align="right"
                ariaLabel="Filter to date"
                onChange={(val) => {
                  const clampedTo = val && val > today ? today : val;
                  setDateTo(clampedTo);
                  if (clampedTo && dateFrom && clampedTo < dateFrom) setDateFrom(clampedTo);
                }}
              />
            </div>
          )}
          <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
            {allLabels.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setShowManageLabels((v) => !v);
                  setEditingLabel(null);
                }}
                className="text-faint transition hover:text-text"
              >
                {showManageLabels ? 'Hide labels' : 'Manage labels'}
              </button>
            ) : (
              <span />
            )}
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clear}
                className="text-faint underline underline-offset-2 hover:text-text"
              >
                Clear filters
              </button>
            )}
          </div>
          {showManageLabels && allLabels.length > 0 && (
            <ul className="flex flex-col gap-1 border-t border-hairline pt-2 text-xs">
              {allLabels.map((l) => (
                <li key={l} className="flex items-center gap-1.5">
                  {editingLabel === l ? (
                    <input
                      type="text"
                      autoFocus
                      value={labelRenameDraft}
                      maxLength={24}
                      aria-label={`Rename label ${l}`}
                      onChange={(e) => setLabelRenameDraft(e.target.value)}
                      onBlur={() => {
                        const clean = labelRenameDraft.trim();
                        if (clean && clean !== l) {
                          void attempt(renameLabel(l, clean));
                          if (filterLabel === l) setFilterLabel(clean);
                        }
                        setEditingLabel(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          setEditingLabel(null);
                        }
                      }}
                      className="min-w-0 flex-1 rounded border border-[color-mix(in_oklab,var(--accent)_50%,transparent)] bg-white/[0.06] px-1.5 py-0.5 text-text outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLabel(l);
                        setLabelRenameDraft(l);
                      }}
                      title="Click to rename across all tasks"
                      className="min-w-0 flex-1 truncate rounded px-1 py-0.5 text-left text-muted hover:bg-white/[0.06] hover:text-text"
                    >
                      #{l}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      void attempt(deleteLabel(l));
                      if (filterLabel === l) setFilterLabel(null);
                    }}
                    aria-label={`Delete label ${l}`}
                    className="ring-focus rounded px-1 py-0.5 text-faint hover:bg-rose-500/15 hover:text-rose-200"
                  >
                    <Trash2 className="size-3" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
