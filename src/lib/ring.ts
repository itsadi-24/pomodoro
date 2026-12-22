import type { Mode } from './types';

/** Degrees left empty between two session arcs. */
const GAP = 7;

/**
 * How full each arc of the timer ring is (0–1), one arc per focus session before the long break.
 * On breaks the finished arcs stay lit; a full cycle stays lit until the next focus session.
 */
export function ringFills(mode: Mode, focusCount: number, longEvery: number, progress: number): number[] {
  const done = focusCount % longEvery;
  const lit = mode !== 'focus' && done === 0 && focusCount > 0 ? longEvery : done;
  return Array.from({ length: longEvery }, (_, i) => (i < lit ? 1 : i === lit && mode === 'focus' ? progress : 0));
}

/** SVG path for arc `i` of `n` in a 200×200 box, clockwise from the top. */
export function arcPath(i: number, n: number, r: number): string {
  const span = 360 / n;
  const point = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return `${(100 + r * Math.cos(rad)).toFixed(3)} ${(100 + r * Math.sin(rad)).toFixed(3)}`;
  };
  return `M ${point(i * span + GAP / 2)} A ${r} ${r} 0 ${span - GAP > 180 ? 1 : 0} 1 ${point((i + 1) * span - GAP / 2)}`;
}
