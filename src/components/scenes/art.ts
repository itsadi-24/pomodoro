/** Shared drawing helpers for the code-drawn scenes. All scenes use a 1600×1000 viewBox. */

export const W = 1600;
export const H = 1000;

/** Small seeded PRNG so the art is identical on every render. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Ridge {
  d: string;
  /** Approximate height of the ridge line at x. */
  yAt: (x: number) => number;
}

/**
 * A smooth ridge line across the full width, closed down to the bottom edge.
 * `amp` is the height variation; `steps` the number of control points.
 */
export function ridge(seed: number, baseY: number, amp: number, steps = 9): Ridge {
  const r = rng(seed);
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * (W + 200) - 100;
    pts.push([x, baseY - (r() - 0.35) * amp]);
  }
  let d = `M -100 ${H} L ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [x, y] = pts[i];
    const mx = (px + x) / 2;
    d += ` C ${mx} ${py} ${mx} ${y} ${x} ${y}`;
  }
  d += ` L ${W + 100} ${H} Z`;
  const yAt = (x: number) => {
    const i = Math.min(pts.length - 2, Math.max(0, pts.findIndex((p) => p[0] > x) - 1));
    const [px, py] = pts[i];
    const [nx, ny] = pts[i + 1];
    const u = Math.min(1, Math.max(0, (x - px) / (nx - px)));
    return py + (ny - py) * u * u * (3 - 2 * u);
  };
  return { d, yAt };
}

/**
 * A jagged mountain range (straight segments), closed to the bottom edge.
 * With `valley`, peaks shrink toward the centre so something can sit between them.
 */
export function peaks(seed: number, baseY: number, amp: number, steps = 14, valley = false): string {
  const r = rng(seed);
  let d = `M -50 ${H} L -50 ${baseY}`;
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * (W + 100) - 50;
    const a = valley ? amp * Math.min(1, 0.12 + Math.abs(x - W / 2) / 520) : amp;
    const y = baseY - (i % 2 === 0 ? r() * a * 0.45 : a * (0.55 + r() * 0.45));
    d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d} L ${W + 50} ${baseY} L ${W + 50} ${H} Z`;
}

/** One pine silhouette standing on (x, baseY), `h` tall. */
export function pine(x: number, baseY: number, h: number): string {
  const w = h * 0.38;
  const tiers = 4;
  let d = `M ${x - w * 0.06} ${baseY} L ${x - w * 0.06} ${baseY - h * 0.12} L ${x + w * 0.06} ${baseY - h * 0.12} L ${x + w * 0.06} ${baseY} Z`;
  for (let i = 0; i < tiers; i++) {
    const bottom = baseY - h * 0.1 - i * h * 0.2;
    const top = bottom - h * 0.36;
    const half = w * (1 - i * 0.2) * 0.5;
    d += ` M ${x - half} ${bottom} L ${x} ${top} L ${x + half} ${bottom} Z`;
  }
  return d;
}

/**
 * A row of pines standing on a ridge, with seeded spacing and heights.
 * `density` (0–1) thins the row out so hills keep some bare stretches.
 */
export function pineRow(seed: number, on: Ridge, minH: number, maxH: number, gap: number, density = 1): string {
  const r = rng(seed);
  let d = '';
  for (let x = -40; x < W + 40; x += gap * (0.5 + r())) {
    const h = minH + r() * (maxH - minH);
    if (r() > density) continue;
    d += pine(x, on.yAt(x) + 8, h) + ' ';
  }
  return d;
}

export interface Star {
  x: number;
  y: number;
  r: number;
  o: number;
  delay: number;
  dur: number;
}

/** Seeded star field in the top `maxY` pixels of the viewBox. */
export function starField(seed: number, n: number, maxY: number): Star[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({
    x: r() * W,
    y: Math.pow(r(), 1.3) * maxY,
    r: 0.6 + Math.pow(r(), 3) * 1.9,
    o: 0.35 + r() * 0.65,
    delay: r() * 6,
    dur: 3 + r() * 4,
  }));
}

export interface SceneProps {
  /** Small, static rendering for the Looks panel grid. */
  preview?: boolean;
}

/** Classes for the root of every scene: fill whatever box it is placed in. */
export const sceneRoot = 'scene absolute inset-0 overflow-hidden';
export const svgProps = {
  viewBox: `0 0 ${W} ${H}`,
  preserveAspectRatio: 'xMidYMax slice',
  className: 'absolute inset-0 size-full',
  'aria-hidden': true,
} as const;

/** useId() made safe for use inside url(#…) references. */
export function svgId(reactId: string): string {
  return 's' + reactId.replace(/[^a-zA-Z0-9]/g, '');
}
