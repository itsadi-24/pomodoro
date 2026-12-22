export interface Bar {
  key: string;
  label: string;
  minutes: number;
}

interface Props {
  bars: Bar[];
  goalMin: number;
  selected: string | null;
  onSelect: (key: string) => void;
}

const W = 360;
const H = 140;
const PAD_B = 18;

/** Focus minutes per day as SVG bars, with a dashed goal line. */
export function BarChart({ bars, goalMin, selected, onSelect }: Props) {
  const max = Math.max(goalMin, ...bars.map((b) => b.minutes), 1) * 1.1;
  const plotH = H - PAD_B;
  const slot = W / bars.length;
  const barW = Math.max(2, slot * 0.64);
  const y = (min: number) => plotH - (min / max) * plotH;
  const labelEvery = bars.length > 10 ? 5 : 1;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="group" aria-label="Focus minutes per day">
      <line x1={0} x2={W} y1={y(goalMin)} y2={y(goalMin)} stroke="#eef0ff" strokeOpacity={0.35} strokeDasharray="4 4" />
      <text x={W} y={y(goalMin) - 3} textAnchor="end" fontSize={11} fill="#a9acd0" fillOpacity={0.8}>
        goal {goalMin} min
      </text>
      {bars.map((b, i) => {
        const x = i * slot + (slot - barW) / 2;
        const h = Math.max(b.minutes > 0 ? 2 : 0, plotH - y(b.minutes));
        const on = b.key === selected;
        return (
          <g
            key={b.key}
            role="button"
            tabIndex={0}
            aria-label={`${b.label}: ${b.minutes} min`}
            aria-pressed={on}
            onClick={() => onSelect(b.key)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelect(b.key);
              }
            }}
            className="ring-focus cursor-pointer outline-none"
          >
            <rect x={i * slot} y={0} width={slot} height={plotH} fill="transparent" />
            <rect
              x={x}
              y={plotH - h}
              width={barW}
              height={h}
              rx={Math.min(3, barW / 2)}
              fill="var(--accent)"
              fillOpacity={on ? 1 : 0.6}
            />
            {i % labelEvery === 0 && (
              <text x={i * slot + slot / 2} y={H - 4} textAnchor="middle" fontSize={11} fill="#a9acd0" fillOpacity={on ? 1 : 0.8}>
                {b.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
