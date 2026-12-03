import { useEffect, useId, useRef, useState } from 'react';

interface Props {
  points: { x: string; y: number }[];
  yMax: number;
  step: number;
  unit: string;
  /** Names the chart for screen readers (the tile label). */
  label: string;
}

const PAD = { top: 22, right: 34, bottom: 26, left: 14 };

/**
 * One series, as in the Reporting design: a 2px line over a dotted area, the
 * axis on the right, and only the lowest and highest points labelled. Hover (or
 * focus and arrow keys) shows a crosshair with the exact value.
 */
export function LineChart({ points, yMax, step, unit, label }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 440, h: 220 });
  const [active, setActive] = useState<number | null>(null);
  const uid = useId().replace(/:/g, '');

  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;
  const iw = Math.max(1, w - PAD.left - PAD.right);
  const ih = Math.max(1, h - PAD.top - PAD.bottom);
  const sx = (i: number) => PAD.left + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const sy = (v: number) => PAD.top + ih - (Math.min(v, yMax) / yMax) * ih;

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
  const area = `${line} L${sx(points.length - 1).toFixed(1)},${PAD.top + ih} L${sx(0).toFixed(1)},${PAD.top + ih} Z`;
  const ticks: number[] = [];
  for (let v = 0; v <= yMax + 1e-9; v += step) ticks.push(Math.round(v * 10) / 10);

  let lo = 0;
  let hi = 0;
  points.forEach((p, i) => {
    if (p.y < points[lo].y) lo = i;
    if (p.y > points[hi].y) hi = i;
  });
  const labelled = lo === hi ? [hi] : [lo, hi];

  const pick = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const x = clientX - r.left;
    let best = 0;
    points.forEach((_, i) => {
      if (Math.abs(sx(i) - x) < Math.abs(sx(best) - x)) best = i;
    });
    setActive(best);
  };

  const a = active === null ? null : points[active];
  const summary = `${label}: ${points.map((p) => `${p.x} ${p.y}`).join(', ')} ${unit}`;

  return (
    <div
      ref={box}
      className="pt-chart"
      role="img"
      aria-label={summary}
      tabIndex={0}
      onPointerMove={(e) => pick(e.clientX)}
      onPointerLeave={() => setActive(null)}
      onBlur={() => setActive(null)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const d = e.key === 'ArrowRight' ? 1 : -1;
          setActive((i) => Math.max(0, Math.min(points.length - 1, (i ?? (d > 0 ? -1 : points.length)) + d)));
        }
      }}
    >
      <svg width={w} height={h} aria-hidden="true">
        <defs>
          <pattern id={`dots-${uid}`} width="4" height="4" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.75" className="pt-chart__dot" />
          </pattern>
          <linearGradient id={`fade-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.25" />
          </linearGradient>
          <mask id={`mask-${uid}`}>
            <rect x="0" y="0" width={w} height={h} fill={`url(#fade-${uid})`} />
          </mask>
        </defs>
        {ticks.map((t) => (
          <text key={t} className="pt-chart__tick" x={w - 4} y={sy(t) + 4} textAnchor="end">
            {t}
          </text>
        ))}
        <path d={area} fill={`url(#dots-${uid})`} mask={`url(#mask-${uid})`} />
        <path d={line} className="pt-chart__line" />
        {points.map((p, i) => (
          <text key={p.x} className="pt-chart__tick" x={sx(i)} y={h - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>
            {p.x}
          </text>
        ))}
        {labelled.map((i) => (
          <g key={`l${i}`}>
            <circle cx={sx(i)} cy={sy(points[i].y)} r={i === hi ? 4.5 : 3} className={i === hi ? 'pt-chart__marker' : 'pt-chart__marker is-soft'} />
            <text className="pt-chart__value" x={sx(i) + (i === points.length - 1 ? -6 : 6)} y={sy(points[i].y) + (i === hi ? -10 : 18)} textAnchor={i === points.length - 1 ? 'end' : 'start'}>
              {points[i].y}
            </text>
          </g>
        ))}
        {a && active !== null && (
          <g>
            <line x1={sx(active)} x2={sx(active)} y1={PAD.top - 6} y2={PAD.top + ih} className="pt-chart__crosshair" />
            <circle cx={sx(active)} cy={sy(a.y)} r={5} className="pt-chart__marker" />
          </g>
        )}
      </svg>
      {a && active !== null && (
        <div className="pt-chart__tooltip" style={{ left: Math.min(Math.max(sx(active), 60), w - 60), top: Math.max(0, sy(a.y) - 48) }}>
          <span className="pt-chart__tooltip-x">{a.x}</span>
          <span className="pt-chart__tooltip-y">
            {a.y} <span>{unit}</span>
          </span>
        </div>
      )}
    </div>
  );
}
