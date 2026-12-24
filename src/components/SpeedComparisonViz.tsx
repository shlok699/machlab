import { useEffect, useMemo, useState } from 'react';
import {
  EARTH_REFERENCES,
  ILLUSTRATIVE_ROUTES,
  distanceFromM,
  evaluateComparisonSet,
  formatDurationHuman,
  greatCircleDistanceSphericalM,
  velocityFromMS,
  type ComparisonEntryInput,
  type DistanceUnit,
  type VelocityUnit,
} from '../physics';
import { IconPause, IconPlay, IconReset } from './Icons';

interface SpeedComparisonVizProps {
  entries: readonly ComparisonEntryInput[];
  altitudeM: number;
  velocityUnit: VelocityUnit;
  distanceUnit: DistanceUnit;
}

const TRACK_OPTIONS = [
  { id: '100km', label: '100 km Sprint', distanceM: 100_000 },
  { id: '1000km', label: '1,000 km Corridor', distanceM: 1_000_000 },
  {
    id: 'lhr-jfk',
    label: 'LHR → JFK (5,540 km)',
    distanceM: greatCircleDistanceSphericalM(
      ILLUSTRATIVE_ROUTES[0].origin.latDeg,
      ILLUSTRATIVE_ROUTES[0].origin.lonDeg,
      ILLUSTRATIVE_ROUTES[0].destination.latDeg,
      ILLUSTRATIVE_ROUTES[0].destination.lonDeg,
    ),
  },
  {
    id: 'eq',
    label: 'WGS-84 Equator (40,075 km)',
    distanceM: EARTH_REFERENCES['wgs84-equatorial'].circumferenceM,
  },
];

/**
 * Lab D — Synchronized Speed Comparison Visualization
 * Advances multiple Mach entries simultaneously against a real physical elapsed clock.
 */
export function SpeedComparisonViz({
  entries,
  altitudeM,
  velocityUnit,
  distanceUnit,
}: SpeedComparisonVizProps) {
  const [trackId, setTrackId] = useState('lhr-jfk');
  const [playing, setPlaying] = useState(false);
  const [timeScale, setTimeScale] = useState(600);
  const [elapsedSimS, setElapsedSimS] = useState(0);

  const track = TRACK_OPTIONS.find((t) => t.id === trackId) ?? TRACK_OPTIONS[2];

  const comparison = useMemo(
    () =>
      evaluateComparisonSet({
        entries,
        sharedAtmosphere: { altitudeM, basis: 'geometric' },
        velocityUnit,
        distanceM: track.distanceM,
        durationS: 0,
        earthReferenceId: 'wgs84-equatorial',
      }),
    [entries, altitudeM, velocityUnit, track.distanceM],
  );

  const maxFinishS = useMemo(() => {
    const valid = comparison.rows
      .map((r) => r.timeForDistanceS)
      .filter((t): t is number => t !== null && Number.isFinite(t));
    return valid.length > 0 ? Math.max(...valid) : 1000;
  }, [comparison.rows]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setElapsedSimS((prev) => {
        const next = prev + dt * timeScale;
        if (next >= maxFinishS) {
          setPlaying(false);
          return maxFinishS;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, timeScale, maxFinishS]);

  return (
    <div className="panel stack">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <div>
          <h3 className="panel-title">Synchronized Speed Comparison Visualizer</h3>
          <p className="panel-sub" style={{ marginBlockEnd: 0 }}>
            Real-time scaled propagation at {(altitudeM / 1000).toFixed(1)} km geometric altitude (US76).
          </p>
        </div>
        <div className="row-wrap">
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => {
              if (elapsedSimS >= maxFinishS) setElapsedSimS(0);
              setPlaying((p) => !p);
            }}
          >
            {playing ? <IconPause /> : <IconPlay />}
            {playing ? 'Pause' : elapsedSimS >= maxFinishS ? 'Replay' : 'Start Run'}
          </button>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => {
              setPlaying(false);
              setElapsedSimS(0);
            }}
          >
            <IconReset />
            Reset
          </button>
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="race-track-select" className="field-label">Reference Distance</label>
          <select
            id="race-track-select"
            className="select"
            value={trackId}
            onChange={(e) => {
              setPlaying(false);
              setElapsedSimS(0);
              setTrackId(e.target.value);
            }}
          >
            {TRACK_OPTIONS.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="race-speed-scale" className="field-label">
            <span>Simulation Time Scale</span>
            <span className="mono" style={{ color: 'var(--accent-cyan)' }}>{timeScale}× real time</span>
          </label>
          <input
            id="race-speed-scale"
            className="range-input"
            type="range"
            min="10"
            max="5000"
            step="10"
            value={timeScale}
            onChange={(e) => setTimeScale(Number(e.target.value))}
          />
        </div>

        <div className="metric-box">
          <span className="metric-label">Elapsed Sim Clock</span>
          <span className="metric-value" style={{ fontSize: '1.15rem' }}>
            {formatDurationHuman(elapsedSimS)}
          </span>
          <span className="metric-note">Target: {distanceFromM(track.distanceM, distanceUnit).toLocaleString('en-US', { maximumFractionDigits: 1 })} {distanceUnit}</span>
        </div>
      </div>

      <div className="race-track">
        {comparison.rows.map((row) => {
          const V = row.result?.velocityMS ?? 0;
          const finishT = row.timeForDistanceS;
          const distM = Math.min(track.distanceM, V * elapsedSimS);
          const pct = track.distanceM > 0 ? (distM / track.distanceM) * 100 : 0;
          const finished = finishT !== null && elapsedSimS >= finishT;

          return (
            <div key={row.input.id} className="race-lane">
              <div className="race-meta">
                <div className="row-wrap" style={{ gap: '0.5rem' }}>
                  <span style={{ display: 'inline-block', inlineSize: '10px', blockSize: '10px', borderRadius: '2px', background: row.input.colorToken }} />
                  <strong>{row.input.label}</strong>
                  <span className="mono" style={{ color: 'var(--ink-muted)', fontSize: '0.78rem' }}>
                    M {row.input.mach.toFixed(2)}
                    {row.result ? ` · ${velocityFromMS(row.result.velocityMS, velocityUnit).toLocaleString('en-US', { maximumFractionDigits: 1 })} ${velocityUnit}` : ''}
                  </span>
                </div>
                <span className="mono" style={{ fontSize: '0.8rem', color: finished ? 'var(--accent-emerald)' : 'var(--ink-secondary)' }}>
                  {row.error
                    ? 'Unavailable'
                    : finished
                      ? `Finished in ${formatDurationHuman(finishT)}`
                      : `${distanceFromM(distM, distanceUnit).toLocaleString('en-US', { maximumFractionDigits: 1 })} ${distanceUnit} (${pct.toFixed(1)}%)`}
                </span>
              </div>
              <div className="race-bar-bg">
                <div
                  className="race-bar-fill"
                  style={{
                    width: `${pct}%`,
                    background: row.input.colorToken,
                    opacity: 0.72,
                  }}
                />
                {pct > 0 && <div className="race-marker" style={{ left: `${Math.min(99.5, pct)}%` }} />}
              </div>
            </div>
          );
        })}
      </div>

      <p className="field-hint">
        Illustrative constant-speed kinematic comparison (t = d / V). Ignores acceleration, wind, rotation, routing, and thermal constraints.
      </p>
    </div>
  );
}
