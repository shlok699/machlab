import { useId } from 'react';

export interface ProfilePoint {
  x: number;
  y: number;
}

interface VerticalProfileChartProps {
  title: string;
  caption: string;
  xLabel: string;
  yLabel?: string;
  points: readonly ProfilePoint[];
  activePoint?: ProfilePoint | null;
  logX?: boolean;
  strokeColor?: string;
  referenceLinesY?: readonly { y: number; label: string }[];
  formatX?: (v: number) => string;
}

/**
 * Accessible vertical scientific profile chart (altitude on Y-axis, physical property on X-axis).
 * Includes expandable semantic data table alternative for screen readers and inspection.
 */
export function VerticalProfileChart({
  title,
  caption,
  xLabel,
  yLabel = 'Geometric Altitude Z (km)',
  points,
  activePoint,
  logX = false,
  strokeColor = '#38bdf8',
  referenceLinesY = [],
  formatX = (v) => (v >= 100 || v < 0.1 ? v.toExponential(2) : v.toFixed(1)),
}: VerticalProfileChartProps) {
  const titleId = useId();
  const W = 460;
  const H = 310;
  const padL = 56;
  const padR = 20;
  const padT = 22;
  const padB = 46;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const mapXRaw = (v: number) => (logX ? Math.log10(Math.max(1e-12, v)) : v);
  const xs = points.map((p) => mapXRaw(p.x));
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;

  const toSX = (rawX: number) => padL + ((mapXRaw(rawX) - minX) / spanX) * plotW;
  const toSY = (y: number) => padT + plotH - ((y - minY) / spanY) * plotH;

  const polyline = points.map((p) => `${toSX(p.x).toFixed(1)},${toSY(p.y).toFixed(1)}`).join(' ');

  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const valRaw = minX + t * spanX;
    return { t, px: padL + t * plotW, label: formatX(logX ? Math.pow(10, valRaw) : valRaw) };
  });

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const yVal = minY + t * spanY;
    return { t, py: padT + plotH - t * plotH, label: yVal.toFixed(0) };
  });

  const sampleRows = points.filter((_, i) => i % Math.max(1, Math.floor(points.length / 8)) === 0 || i === points.length - 1);

  return (
    <figure className="chart-figure">
      <div className="panel" style={{ padding: '1rem' }}>
        <div className="row-wrap" style={{ justifyContent: 'space-between', marginBlockEnd: '0.5rem' }}>
          <h3 id={titleId} style={{ fontSize: '0.96rem' }}>{title}</h3>
          {activePoint && (
            <span className="status-tag status-tag--cyan">
              {formatX(activePoint.x)} @ {activePoint.y.toFixed(1)} km
            </span>
          )}
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-labelledby={titleId}
          style={{ inlineSize: '100%', blockSize: 'auto', background: 'rgba(5, 8, 15, 0.55)', borderRadius: '6px' }}
        >
          <title>{title}</title>

          {/* Horizontal reference layer boundaries */}
          {referenceLinesY.map((ref) => {
            const py = toSY(ref.y);
            if (py < padT || py > padT + plotH) return null;
            return (
              <g key={ref.label}>
                <line
                  x1={padL}
                  y1={py}
                  x2={W - padR}
                  y2={py}
                  stroke="rgba(148,179,219,0.22)"
                  strokeDasharray="4 4"
                />
                <text
                  x={W - padR - 4}
                  y={py - 4}
                  textAnchor="end"
                  fill="#8fa2bd"
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {ref.label}
                </text>
              </g>
            );
          })}

          {/* Axes */}
          <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="#475e7d" />
          <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="#475e7d" />

          {/* Ticks */}
          {xTicks.map((tk) => (
            <g key={tk.t}>
              <line x1={tk.px} y1={padT + plotH} x2={tk.px} y2={padT + plotH + 4} stroke="#64748b" />
              <text
                x={tk.px}
                y={padT + plotH + 16}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                {tk.label}
              </text>
            </g>
          ))}
          {yTicks.map((tk) => (
            <g key={tk.t}>
              <line x1={padL - 4} y1={tk.py} x2={padL} y2={tk.py} stroke="#64748b" />
              <text
                x={padL - 8}
                y={tk.py + 3}
                textAnchor="end"
                fill="#94a3b8"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                {tk.label}
              </text>
            </g>
          ))}

          {/* Axis Labels */}
          <text
            x={padL + plotW / 2}
            y={H - 8}
            textAnchor="middle"
            fill="#b4c2d6"
            fontSize="10.5"
            fontFamily="IBM Plex Sans, sans-serif"
          >
            {xLabel}
          </text>
          <text
            transform={`rotate(-90 15 ${padT + plotH / 2})`}
            x={15}
            y={padT + plotH / 2}
            textAnchor="middle"
            fill="#b4c2d6"
            fontSize="10.5"
            fontFamily="IBM Plex Sans, sans-serif"
          >
            {yLabel}
          </text>

          {/* Data curve */}
          <polyline
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.3"
            strokeLinejoin="round"
            points={polyline}
          />

          {/* Active altitude marker */}
          {activePoint && activePoint.y >= minY && activePoint.y <= maxY && (
            <g>
              <line
                x1={padL}
                y1={toSY(activePoint.y)}
                x2={toSX(activePoint.x)}
                y2={toSY(activePoint.y)}
                stroke={strokeColor}
                strokeOpacity="0.45"
                strokeDasharray="3 3"
              />
              <circle
                cx={toSX(activePoint.x)}
                cy={toSY(activePoint.y)}
                r="5.5"
                fill="#05080f"
                stroke={strokeColor}
                strokeWidth="2.5"
              />
            </g>
          )}
        </svg>

        <details className="details-toggle" style={{ marginBlockStart: '0.6rem' }}>
          <summary>Accessible data table ({title})</summary>
          <div className="table-wrap" style={{ marginBlockStart: '0.5rem' }}>
            <table className="sci-table">
              <thead>
                <tr>
                  <th scope="col">{yLabel}</th>
                  <th scope="col" className="num">{xLabel}</th>
                </tr>
              </thead>
              <tbody>
                {sampleRows.map((pt, i) => (
                  <tr key={i}>
                    <td className="num">{pt.y.toFixed(1)}</td>
                    <td className="num">{formatX(pt.x)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
      <figcaption className="chart-figcaption">{caption}</figcaption>
    </figure>
  );
}

interface HorizontalBarChartProps {
  title: string;
  unitLabel: string;
  bars: readonly { id: string; label: string; value: number; color: string; subLabel?: string }[];
  formatValue?: (v: number) => string;
}

export function HorizontalBarChart({
  title,
  unitLabel,
  bars,
  formatValue = (v) => v.toLocaleString('en-US', { maximumFractionDigits: 2 }),
}: HorizontalBarChartProps) {
  const maxVal = Math.max(...bars.map((b) => b.value), 1e-9);
  return (
    <div className="panel">
      <div className="row-wrap" style={{ justifyContent: 'space-between', marginBlockEnd: '0.9rem' }}>
        <h3 style={{ fontSize: '1rem' }}>{title}</h3>
        <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{unitLabel}</span>
      </div>
      <div className="stack-sm" style={{ gap: '0.75rem' }}>
        {bars.map((bar) => {
          const pct = Math.max(1.5, (bar.value / maxVal) * 100);
          return (
            <div key={bar.id} className="stack-sm" style={{ gap: '0.25rem' }}>
              <div className="row-wrap" style={{ justifyContent: 'space-between', fontSize: 'var(--text-sm)' }}>
                <span style={{ color: 'var(--ink-primary)', fontWeight: 500 }}>
                  {bar.label}
                  {bar.subLabel && (
                    <span className="mono" style={{ color: 'var(--ink-muted)', marginInlineStart: '0.4rem', fontSize: '0.76rem' }}>
                      {bar.subLabel}
                    </span>
                  )}
                </span>
                <span className="mono" style={{ color: bar.color }}>{formatValue(bar.value)}</span>
              </div>
              <div
                style={{
                  inlineSize: '100%',
                  blockSize: '10px',
                  background: 'var(--bg-void)',
                  borderRadius: '4px',
                  overflow: 'hidden',
                  border: '1px solid var(--border-subtle)',
                }}
                role="presentation"
              >
                <div
                  style={{
                    inlineSize: `${pct}%`,
                    blockSize: '100%',
                    background: bar.color,
                    borderRadius: '3px',
                    transition: 'inline-size 180ms ease-out',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
