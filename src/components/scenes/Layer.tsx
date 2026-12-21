import type { CSSProperties, ReactNode } from 'react';
import { svgProps } from './art';

/**
 * One full-size SVG in its own HTML box. Scenes stack several of these (same viewBox, so they line up).
 * Animated layers get a class that moves only the box's transform/opacity with `will-change`, so the
 * browser rasterises the SVG (filters included) once and the compositor does the motion.
 */
export function Layer({
  className = '',
  style,
  bleed,
  children,
}: {
  className?: string;
  style?: CSSProperties;
  /** Let shapes outside the viewBox show, for layers that slide sideways. */
  bleed?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`absolute inset-0 ${className}`} style={style}>
      <svg {...svgProps} overflow={bleed ? 'visible' : undefined}>
        {children}
      </svg>
    </div>
  );
}

/**
 * Static shade behind the timer, baked into every scene so white text stays readable at dim 0.
 * It is an HTML gradient on the viewport (not the viewBox), so it stays centred however the art crops.
 */
export function Vignette({ strength = 0.5 }: { strength?: number }) {
  const ink = (a: number) => `rgba(4, 5, 16, ${a.toFixed(3)})`;
  return (
    <div
      aria-hidden
      className="absolute inset-0"
      style={{
        background: `radial-gradient(ellipse 58% 52% at 50% 50%, ${ink(strength)} 0%, ${ink(strength * 0.72)} 38%, ${ink(strength * 0.28)} 70%, ${ink(0)} 100%)`,
      }}
    />
  );
}
