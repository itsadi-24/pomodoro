'use client';

import { memo, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  Circle,
  CircleDashed,
  CircleDot,
  Plus,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { taskPriority, taskStatus, useTasks } from '@/stores/tasks';
import { useAuth } from '@/hooks/useCloudSync';
import { isSupabaseConfigured } from '@/lib/supabase';
import { DatePicker } from '@/components/ui/DatePicker';
import { Select } from '@/components/ui/Select';
import { getDeadlineSummary } from '@/lib/reminders';
import { useTimer } from '@/stores/timer';
import { useSessions } from '@/hooks/useSessions';
import { taskSessionCounts } from '@/lib/insights';
import { addDays, dayKey } from '@/lib/days';
import type { Task, TaskPriority, TaskStatus } from '@/lib/types';

const STATUS_META: { id: TaskStatus; label: string; dot: string; Icon: typeof Circle }[] = [
  { id: 'in_progress', label: 'In Progress', dot: 'text-amber-300', Icon: CircleDot },
  { id: 'todo', label: 'Todo', dot: 'text-muted', Icon: Circle },
  { id: 'backlog', label: 'Backlog', dot: 'text-faint', Icon: CircleDashed },
  { id: 'done', label: 'Done', dot: 'text-emerald-400', Icon: CheckCircle2 },
  { id: 'canceled', label: 'Canceled', dot: 'text-rose-300/70', Icon: XCircle },
];

const PRIORITY_META: { id: TaskPriority; label: string; tone: string }[] = [
  { id: 'none', label: 'None', tone: 'text-faint' },
  { id: 'low', label: 'Low', tone: 'text-sky-300' },
  { id: 'medium', label: 'Medium', tone: 'text-amber-300' },
  { id: 'high', label: 'High', tone: 'text-orange-300' },
  { id: 'urgent', label: 'Urgent', tone: 'text-rose-300' },
];

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  backlog: 'todo',
  todo: 'in_progress',
  in_progress: 'done',
  done: 'todo',
  canceled: 'todo',
};

const statusInfo = (s: TaskStatus) => STATUS_META.find((m) => m.id === s) ?? STATUS_META[1];
const priorityInfo = (p: TaskPriority) => PRIORITY_META.find((m) => m.id === p) ?? PRIORITY_META[0];

const DATE_FILTER_OPTIONS = [
  { value: 'all', label: 'Any time' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'This month' },
  { value: 'overdue', label: 'Overdue', tone: 'text-rose-300' },
  { value: 'custom', label: 'Custom range' },
] as const;

type DateFilterMode = (typeof DATE_FILTER_OPTIONS)[number]['value'];

/** Full Tasks view with status groups, priority, due date, labels, search, and filters — all synced to DB. */
export const TasksPanel = memo(function TasksPanel() {
  const tasks = useTasks((s) => s.tasks);
  const { add, rename, setStatus, setPriority, setDueDate, setLabels, renameLabel, deleteLabel, remove } = useTasks.getState();
  const user = useAuth((s) => s.user);
  const syncing = useAuth((s) => s.syncing);
  const currentTaskId = useTimer((s) => s.currentTaskId);
  const setTask = useTimer((s) => s.setTask);
  const sessions = useSessions();
  const counts = useMemo(() => taskSessionCounts(sessions), [sessions]);
  const [today] = useState(() => dayKey(Date.now()));

  // Search & filter state
  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filterStatus, setFilterStatus] = useState<TaskStatus | 'all'>('all');
  const [filterPriority, setFilterPriority] = useState<TaskPriority | 'all'>('all');
  const [filterLabel, setFilterLabel] = useState<string | null>(null);
  const [filterDateMode, setFilterDateMode] = useState<DateFilterMode>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Composer state
  const [draft, setDraft] = useState('');
  const [showComposerMeta, setShowComposerMeta] = useState(false);
  const [newStatus, setNewStatus] = useState<TaskStatus>('todo');
  const [newPriority, setNewPriority] = useState<TaskPriority>('none');
  const [newDue, setNewDue] = useState('');
  const [newLabels, setNewLabels] = useState<string[]>([]);
  const [labelDraft, setLabelDraft] = useState('');

  // Inline row editor state
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rowLabelDraft, setRowLabelDraft] = useState('');
  const [showManageLabels, setShowManageLabels] = useState(false);
  const [editingLabel, setEditingLabel] = useState<string | null>(null);
  const [labelRenameDraft, setLabelRenameDraft] = useState('');
  const [closedGroups, setClosedGroups] = useState<Partial<Record<TaskStatus, boolean>>>({ done: false, canceled: true });

  const allLabels = useMemo(() => {
    const set = new Set<string>();
    for (const t of tasks) for (const l of t.labels ?? []) set.add(l);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [tasks]);

  const deadlines = useMemo(() => getDeadlineSummary(tasks, today), [tasks, today]);

  const dateFilterActive = filterDateMode !== 'all' || Boolean(dateFrom) || Boolean(dateTo);
  const activeFilterCount =
    (filterStatus !== 'all' ? 1 : 0) +
    (filterPriority !== 'all' ? 1 : 0) +
    (filterLabel ? 1 : 0) +
    (dateFilterActive ? 1 : 0);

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

  const grouped = useMemo(() => {
    const map: Record<TaskStatus, Task[]> = {
      in_progress: [],
      todo: [],
      backlog: [],
      done: [],
      canceled: [],
    };
    for (const t of filtered) map[taskStatus(t)].push(t);
    return map;
  }, [filtered]);

  const addDraftLabel = () => {
    const clean = labelDraft.trim().slice(0, 24);
    if (!clean) return;
    if (!newLabels.some((l) => l.toLowerCase() === clean.toLowerCase())) {
      setNewLabels([...newLabels, clean]);
    }
    setLabelDraft('');
  };

  const handleAdd = async () => {
    const clean = draft.trim();
    if (!clean) return;
    const labelsToSave = labelDraft.trim() ? [...newLabels, labelDraft.trim()] : newLabels;
    await add(clean, null, {
      status: newStatus,
      priority: newPriority,
      dueDate: newDue || null,
      labels: labelsToSave,
    });
    setDraft('');
    setNewLabels([]);
    setLabelDraft('');
    setNewDue('');
    setNewPriority('none');
    setNewStatus('todo');
  };

  const addRowLabel = (task: Task) => {
    const clean = rowLabelDraft.trim().slice(0, 24);
    if (!clean) return;
    const cur = task.labels ?? [];
    if (!cur.some((l) => l.toLowerCase() === clean.toLowerCase())) {
      void setLabels(task.id, [...cur, clean]);
    }
    setRowLabelDraft('');
  };

  const toggleGroup = (s: TaskStatus) => setClosedGroups((g) => ({ ...g, [s]: !g[s] }));

  return (
    <div className="flex flex-col gap-4 text-sm">
      {/* Slim search bar + filter toggle */}
      <div className="flex items-center gap-2 border-b border-hairline pb-2">
        <Search className="size-4 shrink-0 text-faint" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tasks or labels…"
          aria-label="Search tasks"
          className="min-w-0 flex-1 bg-transparent text-xs text-text placeholder:text-faint outline-none"
        />
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          aria-expanded={showFilters}
          aria-label="Filter tasks"
          className={`ring-focus inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition ${
            showFilters || activeFilterCount > 0
              ? 'border-[color-mix(in_oklab,var(--accent)_50%,transparent)] bg-white/[0.08] text-text'
              : 'border-hairline bg-white/[0.03] text-muted hover:text-text'
          }`}
        >
          <SlidersHorizontal className="size-3" aria-hidden />
          Filters
          {activeFilterCount > 0 && <span className="tabular-nums text-[var(--accent)]">({activeFilterCount})</span>}
        </button>
      </div>

      {/* Clean 2x2 dropdown filter strip */}
      {showFilters && (
        <div className="flex flex-col gap-2.5 rounded-xl border border-hairline bg-white/[0.03] p-3">
          <div className="grid grid-cols-2 gap-2">
            <Select
              ariaLabel="Filter by status"
              prefix="Status:"
              value={filterStatus}
              onChange={setFilterStatus}
              options={[
                { value: 'all', label: 'All' },
                ...STATUS_META.map((m) => ({ value: m.id, label: m.label, tone: m.dot })),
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
                ...PRIORITY_META.filter((p) => p.id !== 'none').map((p) => ({ value: p.id, label: p.label, tone: p.tone })),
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
              <span className="text-faint">→</span>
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
          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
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
                onClick={() => {
                  setFilterStatus('all');
                  setFilterPriority('all');
                  setFilterLabel(null);
                  setFilterDateMode('all');
                  setDateFrom('');
                  setDateTo('');
                }}
                className="text-faint underline underline-offset-2 hover:text-text"
              >
                Clear filters
              </button>
            )}
          </div>
          {showManageLabels && allLabels.length > 0 && (
            <ul className="flex flex-col gap-1 border-t border-hairline pt-2 text-[11px]">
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
                          void renameLabel(l, clean);
                          if (filterLabel === l) setFilterLabel(clean);
                        }
                        setEditingLabel(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                        if (e.key === 'Escape') setEditingLabel(null);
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
                      void deleteLabel(l);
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

      {/* Compact quick-create bar with expandable inline details */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 rounded-full border border-hairline bg-white/[0.04] pl-3.5 pr-1.5 py-1">
          <input
            type="text"
            value={draft}
            maxLength={200}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleAdd();
              }
            }}
            placeholder="Add a task…"
            aria-label="New task title"
            className="min-w-0 flex-1 bg-transparent text-sm text-text placeholder:text-faint outline-none"
          />
          <button
            type="button"
            onClick={() => setShowComposerMeta((v) => !v)}
            aria-expanded={showComposerMeta}
            aria-label="Task options"
            title="Status, priority, due date & labels"
            className={`ring-focus rounded-full px-2 py-1 text-[11px] transition ${
              showComposerMeta ? 'bg-white/[0.1] text-text' : 'text-faint hover:text-text'
            }`}
          >
            Options
          </button>
          <button
            type="button"
            onClick={() => void handleAdd()}
            aria-label="Add task"
            disabled={!draft.trim()}
            className="ring-focus grid size-7 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[#120e26] transition hover:brightness-110 disabled:opacity-40"
          >
            <Plus className="size-4" strokeWidth={2.5} aria-hidden />
          </button>
        </div>

        {showComposerMeta && (
          <div className="flex flex-col gap-2 rounded-xl border border-hairline bg-white/[0.025] p-3">
            <div className="grid grid-cols-2 gap-2">
              <Select
                ariaLabel="New task status"
                prefix="Status:"
                value={newStatus}
                onChange={setNewStatus}
                options={STATUS_META.map((m) => ({ value: m.id, label: m.label, tone: m.dot }))}
              />
              <Select
                ariaLabel="New task priority"
                prefix="Priority:"
                align="right"
                value={newPriority}
                onChange={setNewPriority}
                options={PRIORITY_META.map((p) => ({ value: p.id, label: p.label, tone: p.tone }))}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <DatePicker value={newDue} onChange={setNewDue} ariaLabel="Due date" placeholder="Due date" />
              <div className="flex min-w-0 flex-1 items-center gap-1 rounded-lg border border-hairline bg-white/[0.04] px-2.5 py-1">
                <Tag className="size-3 shrink-0 text-faint" aria-hidden />
                <input
                  type="text"
                  value={labelDraft}
                  onChange={(e) => setLabelDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addDraftLabel();
                    }
                  }}
                  placeholder="Add label + Enter"
                  aria-label="New task label"
                  className="min-w-0 flex-1 bg-transparent text-[11px] text-text placeholder:text-faint outline-none"
                />
              </div>
            </div>
            {newLabels.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {newLabels.map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setNewLabels(newLabels.filter((x) => x !== l))}
                    className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] text-text hover:bg-white/[0.14]"
                  >
                    #{l}
                    <X className="size-2.5 text-faint" aria-hidden />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Upcoming deadline banner */}
      {(deadlines.overdue.length > 0 || deadlines.dueToday.length > 0 || deadlines.dueTomorrow.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-hairline bg-white/[0.03] px-3 py-2 text-[11px]">
          {deadlines.overdue.length > 0 && (
            <span className="text-rose-300">{deadlines.overdue.length} overdue</span>
          )}
          {deadlines.dueToday.length > 0 && (
            <span className="text-amber-300">{deadlines.dueToday.length} due today</span>
          )}
          {deadlines.dueTomorrow.length > 0 && (
            <span className="text-sky-300">{deadlines.dueTomorrow.length} due tomorrow</span>
          )}
        </div>
      )}

      {/* Status-grouped task list */}
      {filtered.length === 0 ? (
        <p className="rounded-xl border border-hairline bg-white/[0.025] px-4 py-8 text-center text-xs text-faint">
          {tasks.length === 0 ? 'No tasks yet — add one above to plan your focus.' : 'No tasks match your search or filters.'}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {STATUS_META.map((group) => {
            const list = grouped[group.id];
            if (list.length === 0) return null;
            const collapsed = Boolean(closedGroups[group.id]);
            return (
              <section key={group.id}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={!collapsed}
                  className="ring-focus mb-1 flex w-full items-center gap-1.5 rounded-md px-1 py-1 text-[11px] uppercase tracking-wider text-faint transition hover:text-muted"
                >
                  <ChevronDown className={`size-3.5 transition-transform ${collapsed ? '-rotate-90' : ''}`} aria-hidden />
                  <group.Icon className={`size-3.5 ${group.dot}`} aria-hidden />
                  <span>{group.label}</span>
                  <span className="tabular-nums text-faint/80">({list.length})</span>
                </button>
                {!collapsed && (
                  <ul className="divide-y divide-hairline overflow-hidden rounded-xl border border-hairline bg-white/[0.02]">
                    {list.map((t) => {
                      const s = taskStatus(t);
                      const p = taskPriority(t);
                      const sMeta = statusInfo(s);
                      const pMeta = priorityInfo(p);
                      const open = s !== 'done' && s !== 'canceled';
                      const active = open && currentTaskId === t.id;
                      const overdue = Boolean(open && t.dueDate && t.dueDate < today);
                      const expanded = expandedId === t.id;
                      const doneCount = counts.get(t.id) ?? 0;

                      return (
                        <li key={t.id} className={active ? 'bg-[color-mix(in_oklab,var(--accent)_9%,transparent)]' : ''}>
                          <div className="flex items-start gap-2.5 px-2.5 py-2.5">
                            <button
                              type="button"
                              onClick={() => void setStatus(t.id, NEXT_STATUS[s])}
                              aria-label={`Change status for ${t.title} (${sMeta.label})`}
                              title={`Status: ${sMeta.label} — click to advance`}
                              className="ring-focus mt-0.5 shrink-0 rounded-full"
                            >
                              <sMeta.Icon className={`size-4 ${sMeta.dot}`} strokeWidth={2} aria-hidden />
                            </button>
                            <div className="min-w-0 flex-1">
                              {open ? (
                                <button
                                  type="button"
                                  onClick={() => setTask(active ? null : t.id)}
                                  aria-pressed={active}
                                  className="ring-focus block w-full truncate rounded text-left text-sm text-text"
                                >
                                  {t.title}
                                </button>
                              ) : (
                                <span className={`block truncate text-sm ${s === 'done' ? 'text-faint line-through' : 'text-faint'}`}>
                                  {t.title}
                                </span>
                              )}
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                                {p !== 'none' && <span className={pMeta.tone}>{pMeta.label}</span>}
                                {t.dueDate && (
                                  <span className={`inline-flex items-center gap-0.5 tabular-nums ${overdue ? 'text-rose-300' : 'text-faint'}`}>
                                    <Calendar className="size-2.5" aria-hidden />
                                    {t.dueDate}
                                  </span>
                                )}
                                {doneCount > 0 && <span className="tabular-nums text-faint">{doneCount} focus</span>}
                                {(t.labels ?? []).map((l) => (
                                  <span key={l} className="rounded-full bg-white/[0.06] px-1.5 py-px text-muted">
                                    #{l}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedId(expanded ? null : t.id);
                                setRowLabelDraft('');
                              }}
                              aria-expanded={expanded}
                              aria-label={`Edit details for ${t.title}`}
                              className="ring-focus shrink-0 rounded-full p-1 text-faint transition hover:bg-white/[0.06] hover:text-text"
                            >
                              <ChevronDown className={`size-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden />
                            </button>
                          </div>

                          {expanded && (
                            <div className="flex flex-col gap-2.5 border-t border-hairline bg-white/[0.025] px-3 py-2.5 text-xs">
                              <input
                                type="text"
                                defaultValue={t.title}
                                maxLength={200}
                                aria-label="Rename task"
                                onBlur={(e) => {
                                  if (e.target.value.trim() && e.target.value.trim() !== t.title) {
                                    void rename(t.id, e.target.value);
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                                }}
                                className="w-full rounded-md border border-hairline bg-white/[0.04] px-2 py-1 text-xs text-text outline-none"
                              />
                              <div className="grid grid-cols-2 gap-2">
                                <Select
                                  ariaLabel={`Status for ${t.title}`}
                                  prefix="Status:"
                                  value={s}
                                  onChange={(val) => void setStatus(t.id, val)}
                                  options={STATUS_META.map((m) => ({ value: m.id, label: m.label, tone: m.dot }))}
                                />
                                <Select
                                  ariaLabel={`Priority for ${t.title}`}
                                  prefix="Priority:"
                                  align="right"
                                  value={p}
                                  onChange={(val) => void setPriority(t.id, val)}
                                  options={PRIORITY_META.map((pm) => ({ value: pm.id, label: pm.label, tone: pm.tone }))}
                                />
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <DatePicker
                                  value={t.dueDate ?? ''}
                                  onChange={(val) => void setDueDate(t.id, val || null)}
                                  ariaLabel={`Due date for ${t.title}`}
                                  placeholder="Due date"
                                />
                                <input
                                  type="text"
                                  value={rowLabelDraft}
                                  onChange={(e) => setRowLabelDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      addRowLabel(t);
                                    }
                                  }}
                                  placeholder="+ label"
                                  aria-label={`Add label to ${t.title}`}
                                  className="w-24 rounded-md border border-hairline bg-white/[0.04] px-2 py-0.5 text-[11px] text-text placeholder:text-faint outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => void remove(t.id)}
                                  aria-label={`Delete ${t.title}`}
                                  className="ring-focus ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-rose-300/80 transition hover:bg-rose-500/15 hover:text-rose-200"
                                >
                                  <Trash2 className="size-3" aria-hidden />
                                  Delete
                                </button>
                              </div>
                              {(t.labels ?? []).length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {(t.labels ?? []).map((l) => (
                                    <button
                                      key={l}
                                      type="button"
                                      onClick={() => void setLabels(t.id, (t.labels ?? []).filter((x) => x !== l))}
                                      className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] text-text hover:bg-white/[0.14]"
                                    >
                                      #{l}
                                      <X className="size-2.5 text-faint" aria-hidden />
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Subtle sync status footer */}
      <p className="pt-1 text-center text-[11px] text-faint">
        {user
          ? syncing
            ? 'Syncing to cloud…'
            : `Synced as ${user.email}`
          : isSupabaseConfigured()
            ? 'Local only · sign in under Settings → Account to sync'
            : 'Saved locally in this browser'}
      </p>
    </div>
  );
});
