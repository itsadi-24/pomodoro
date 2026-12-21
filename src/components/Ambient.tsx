'use client';

import { useRef } from 'react';
import { useSettings } from '@/stores/settings';
import { useCanvasLoop, type CanvasPainter } from '@/hooks/useCanvasLoop';

const COUNT = 60;

/** Glowing dust motes drifting slowly upward with a little sway. */
function motesPainter(): CanvasPainter {
  interface Mote { x: number; y: number; r: number; v: number; phase: number; sway: number; a: number }
  let motes: Mote[] = [];
  let t = 0;
  const make = (w: number, h: number, anywhere: boolean): Mote => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : h + 10,
    r: 0.8 + Math.random() * 2.2,
    v: 8 + Math.random() * 22,
    phase: Math.random() * Math.PI * 2,
    sway: 6 + Math.random() * 18,
    a: 0.25 + Math.random() * 0.5,
  });
  return {
    resize(w, h) {
      motes = Array.from({ length: COUNT }, () => make(w, h, true));
    },
    draw(ctx, w, h, dt) {
      t += dt;
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.y -= m.v * dt;
        if (m.y < -10) Object.assign(m, make(w, h, false));
        const x = m.x + Math.sin(t * 0.6 + m.phase) * m.sway;
        // Fade in from the bottom and out near the top.
        const edge = Math.min(1, m.y / (h * 0.15), (h - m.y) / (h * 0.15));
        const g = ctx.createRadialGradient(x, m.y, 0, x, m.y, m.r * 4);
        g.addColorStop(0, `rgba(255, 244, 220, ${m.a * Math.max(0, edge)})`);
        g.addColorStop(1, 'rgba(255, 244, 220, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, m.y, m.r * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  };
}

/** Small stars that twinkle in place, mostly in the upper part of the screen. */
function starsPainter(): CanvasPainter {
  interface Twinkle { x: number; y: number; r: number; speed: number; phase: number }
  let stars: Twinkle[] = [];
  let t = 0;
  return {
    resize(w, h) {
      stars = Array.from({ length: COUNT }, () => ({
        x: Math.random() * w,
        y: Math.pow(Math.random(), 1.6) * h * 0.75,
        r: 0.6 + Math.random() * 1.4,
        speed: 0.6 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
      }));
    },
    draw(ctx, w, h, dt) {
      t += dt;
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        if (s.r > 1.6) {
          // A faint cross-glint on the brightest.
          ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.25})`;
          ctx.fillRect(s.x - s.r * 3, s.y - 0.4, s.r * 6, 0.8);
          ctx.fillRect(s.x - 0.4, s.y - s.r * 3, 0.8, s.r * 6);
        }
      }
    },
  };
}

/** Soft diagonal rain streaks with light depth variation. */
function rainPainter(): CanvasPainter {
  interface Drop { x: number; y: number; len: number; v: number; a: number; w: number }
  let drops: Drop[] = [];
  const make = (w: number, h: number, anywhere: boolean): Drop => {
    const depth = Math.random();
    return {
      x: Math.random() * (w + 160) - 80,
      y: anywhere ? Math.random() * h : -40 - Math.random() * 80,
      len: 14 + depth * 22,
      v: 520 + depth * 420,
      a: 0.1 + depth * 0.22,
      w: 0.6 + depth * 0.8,
    };
  };
  return {
    resize(w, h) {
      drops = Array.from({ length: 90 }, () => make(w, h, true));
    },
    draw(ctx, w, h, dt) {
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'round';
      for (const d of drops) {
        d.x -= d.v * 0.14 * dt;
        d.y += d.v * dt;
        if (d.y > h + 40) Object.assign(d, make(w, h, false));
        ctx.strokeStyle = `rgba(210, 228, 255, ${d.a})`;
        ctx.lineWidth = d.w;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * 0.14, d.y + d.len);
        ctx.stroke();
      }
    },
  };
}

/** Gentle drifting snow flurries swaying softly downward. */
function snowPainter(): CanvasPainter {
  interface Flake { x: number; y: number; r: number; v: number; sway: number; phase: number; a: number }
  let flakes: Flake[] = [];
  let t = 0;
  const make = (w: number, h: number, anywhere: boolean): Flake => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -12,
    r: 0.9 + Math.random() * 2.4,
    v: 18 + Math.random() * 34,
    sway: 10 + Math.random() * 24,
    phase: Math.random() * Math.PI * 2,
    a: 0.28 + Math.random() * 0.55,
  });
  return {
    resize(w, h) {
      flakes = Array.from({ length: 72 }, () => make(w, h, true));
    },
    draw(ctx, w, h, dt) {
      t += dt;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.v * dt;
        if (f.y > h + 14) Object.assign(f, make(w, h, false));
        const x = f.x + Math.sin(t * 0.55 + f.phase) * f.sway;
        ctx.fillStyle = `rgba(240, 246, 255, ${f.a})`;
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  };
}

/** Soft rose-pink blossom petals drifting downward with a gentle tumble. */
function petalsPainter(): CanvasPainter {
  interface Petal { x: number; y: number; rx: number; ry: number; vx: number; vy: number; rot: number; vr: number; phase: number; a: number }
  let petals: Petal[] = [];
  let t = 0;
  const make = (w: number, h: number, anywhere: boolean): Petal => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -18,
    rx: 2.8 + Math.random() * 3.8,
    ry: 1.6 + Math.random() * 2.1,
    vx: 10 + Math.random() * 22,
    vy: 16 + Math.random() * 24,
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 1.6,
    phase: Math.random() * Math.PI * 2,
    a: 0.3 + Math.random() * 0.45,
  });
  return {
    resize(w, h) {
      petals = Array.from({ length: 38 }, () => make(w, h, true));
    },
    draw(ctx, w, h, dt) {
      t += dt;
      ctx.clearRect(0, 0, w, h);
      for (const p of petals) {
        p.x += (p.vx + Math.sin(t * 0.75 + p.phase) * 18) * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.y > h + 20 || p.x > w + 30) Object.assign(p, make(w, h, false));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = `rgba(248, 198, 214, ${p.a})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
  };
}

/** Warm amber embers rising softly from the bottom edge. */
function embersPainter(): CanvasPainter {
  interface Ember { x: number; y: number; r: number; v: number; sway: number; phase: number; a: number }
  let embers: Ember[] = [];
  let t = 0;
  const make = (w: number, h: number, anywhere: boolean): Ember => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : h + 10,
    r: 0.8 + Math.random() * 1.8,
    v: 22 + Math.random() * 44,
    sway: 10 + Math.random() * 26,
    phase: Math.random() * Math.PI * 2,
    a: 0.35 + Math.random() * 0.55,
  });
  return {
    resize(w, h) {
      embers = Array.from({ length: 46 }, () => make(w, h, true));
    },
    draw(ctx, w, h, dt) {
      t += dt;
      ctx.clearRect(0, 0, w, h);
      for (const e of embers) {
        e.y -= e.v * dt;
        if (e.y < -12) Object.assign(e, make(w, h, false));
        const x = e.x + Math.sin(t * 1.1 + e.phase) * e.sway;
        const fade = Math.min(1, Math.max(0, e.y / (h * 0.45)));
        const flicker = 0.7 + 0.3 * Math.sin(t * 6 + e.phase * 4);
        const g = ctx.createRadialGradient(x, e.y, 0, x, e.y, e.r * 4.5);
        g.addColorStop(0, `rgba(255, 210, 130, ${e.a * fade * flicker})`);
        g.addColorStop(0.35, `rgba(255, 130, 56, ${e.a * fade * flicker * 0.45})`);
        g.addColorStop(1, 'rgba(255, 100, 30, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, e.y, e.r * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  };
}

const PAINTERS = {
  motes: motesPainter,
  stars: starsPainter,
  rain: rainPainter,
  snow: snowPainter,
  petals: petalsPainter,
  embers: embersPainter,
} as const;

/** Full-viewport particle layer over the scene: Off / Motes / Stars / Rain / Snow / Petals / Embers. */
export function Ambient() {
  const ambient = useSettings((s) => s.ambient);
  const ref = useRef<HTMLCanvasElement>(null);
  useCanvasLoop(ref, ambient === 'off' ? null : PAINTERS[ambient]);
  if (ambient === 'off') return null;
  return <canvas ref={ref} className="absolute inset-0 size-full" aria-hidden />;
}
