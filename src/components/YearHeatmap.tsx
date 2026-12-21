'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { heatLevel, type YearCell } from '@/lib/insights';

interface Props {
  cols: YearCell[][];
  minutesByKey: Record<string, number>;
  goalMin: number;
  selected: string | null;
  onSelect: (key: string) => void;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const OPACITY = [0.08, 0.25, 0.45, 0.7, 1];

/** "21 Dec 2026" for a "YYYY-MM-DD" key. */
export function longDate(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** 53 weeks × 7 days, Monday first; scrolls inside its box and starts at today (the right edge). */
export function YearHeatmap({ cols, minutesByKey, goalMin, selected, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const todayKey = useMemo(() => cols.flat().filter((c) => !c.future).at(-1)?.key ?? '', [cols]);
  const [focusKey, setFocusKey] = useState(todayKey);
  const flat = useMemo(() => cols.flat(), [cols]);
  const info = useMemo(() => new Map(flat.map((c, i) => [c.key, { i, future: c.future }])), [flat]);

  // Start scrolled to today; if the panel is hidden (zero width) wait until it gets a size.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let done = false;
    const go = () => {
      if (done || el.scrollWidth === 0) return;
      el.scrollLeft = el.scrollWidth;
      done = true;
      ro?.disconnect();
    };
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(go);
    ro?.observe(el);
    go();
    return () => ro?.disconnect();
  }, []);

  const move = (e: KeyboardEvent<HTMLDivElement>, key: string) => {
    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const cur = info.get(key);
    if (!cur) return;
    const target = flat[cur.i + step];
    // Vertical moves stay inside the week column.
    if (!target || target.future || (Math.abs(step) === 1 && Math.floor((cur.i + step) / 7) !== Math.floor(cur.i / 7))) return;
    setFocusKey(target.key);
    box.current?.querySelector<HTMLElement>(`[data-key="${target.key}"]`)?.focus();
  };

  return (
    <div ref={box} className="overflow-x-auto pb-1">
      <div role="grid" aria-label="Focus by day, past year" className="flex w-max flex-col gap-[2px]">
        {Array.from({ length: 7 }, (_, r) => (
          <div key={r} role="row" className="flex gap-[2px]">
            {cols.map((col) => {
              const c = col[r];
              if (c.future) return <div key={c.key} role="gridcell" aria-disabled="true" data-heat-cell className="size-[10px] rounded-[2px] border border-white/[0.04]" />;
              const min = Math.floor(minutesByKey[c.key] ?? 0);
              const level = heatLevel(min, goalMin);
              const label = `${longDate(c.key)}: ${min} min`;
              return (
                <div
                  key={c.key}
                  role="gridcell"
                  data-heat-cell
                  data-key={c.key}
                  data-level={level}
                  title={label}
                  aria-label={label}
                  aria-selected={selected === c.key}
                  tabIndex={focusKey === c.key ? 0 : -1}
                  onFocus={() => setFocusKey(c.key)}
                  onClick={() => {
                    setFocusKey(c.key);
                    onSelect(c.key);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(c.key);
                    } else move(e, c.key);
                  }}
                  className={`ring-focus size-[10px] cursor-pointer rounded-[2px] bg-[var(--accent)] ${selected === c.key ? 'outline outline-1 outline-white' : ''}`}
                  style={{ opacity: OPACITY[level] }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
