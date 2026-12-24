import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EARTH_REFERENCES,
  classifyFlightRegime,
  computeAtmosphere,
  evaluateMachState,
  formatDurationHuman,
  machAngleDeg,
  velocityFromMS,
} from '../physics';
import { Fallback2DMach } from '../components/Fallback2D';
import type { RouteId } from '../components/navigation';
import type { MachWaveScene } from '../three/machWaveScene';
import { detectWebGLSupport } from '../three/webglSupport';

interface LandingPageProps {
  onNavigate: (route: RouteId) => void;
  sharedMach: number;
  onSharedMachChange: (m: number) => void;
}

const ALT_COMPARE = [0, 11_019.07, 25_000, 47_350.09, 86_000];

export function LandingPage({ onNavigate, sharedMach, onSharedMachChange }: LandingPageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<MachWaveScene | null>(null);
  const latestMachRef = useRef(sharedMach);
  const [webglStatus] = useState(() => detectWebGLSupport());
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    latestMachRef.current = sharedMach;
    sceneRef.current?.updateOptions({ mach: sharedMach });
  }, [sharedMach]);

  useEffect(() => {
    if (!webglStatus.supported || !mountRef.current) return;
    let cancelled = false;
    let created: MachWaveScene | null = null;
    const container = mountRef.current;

    void import('../three/machWaveScene').then(({ MachWaveScene: SceneCtor }) => {
      if (cancelled || !container) return;
      created = new SceneCtor(container, {
        mach: latestMachRef.current,
        heroMode: true,
        animationSpeed: 0.9,
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      sceneRef.current = created;
      created.updateOptions({ mach: latestMachRef.current });
    });

    return () => {
      cancelled = true;
      created?.dispose();
      sceneRef.current = null;
    };
  }, [webglStatus.supported]);

  const seaState = useMemo(() => computeAtmosphere({ altitudeM: 0 }), []);
  const heroResult = useMemo(() => evaluateMachState(sharedMach, seaState), [sharedMach, seaState]);
  const regime = classifyFlightRegime(sharedMach);
  const muDeg = machAngleDeg(sharedMach);

  const mach2Comparison = useMemo(
    () =>
      ALT_COMPARE.map((z) => {
        const atmo = computeAtmosphere({ altitudeM: z, basis: 'geometric' });
        const res = evaluateMachState(2.0, atmo);
        return { z, atmo, res };
      }),
    [],
  );

  return (
    <div>
      {/* Full-bleed WebGL Mach Observatory Hero */}
      <section className="hero" aria-label="Interactive Mach Wave Observatory">
        <div className="hero-canvas-layer" aria-hidden="true">
          {webglStatus.supported ? (
            <>
              <div ref={mountRef} className="webgl-mount" />
              {contextLost && (
                <div style={{ position: 'absolute', inset: 0 }}>
                  <Fallback2DMach mach={sharedMach} reason="WebGL context lost" />
                </div>
              )}
            </>
          ) : (
            <Fallback2DMach mach={sharedMach} reason={webglStatus.reason} />
          )}
        </div>
        <div className="hero-scrim" aria-hidden="true" />

        <div className="container hero-content-wrap">
          <div className="hero-content">
          <span className="eyebrow">Aerospace Physics &amp; Scientific Visualization Laboratory</span>
          <h1 className="hero-title">
            Measure Mach.<br />Inspect the atmosphere.
          </h1>
          <p className="hero-lead">
            Mach number is not a fixed speed. It is a dimensionless ratio governed by local
            thermodynamics. Explore U.S. Standard Atmosphere 1976 profiles, exact WGS-84 Earth
            circumnavigation, multi-Mach comparisons, and mathematically faithful 3D wave geometry.
          </p>

          <div className="row-wrap">
            <button type="button" className="btn btn--primary" onClick={() => onNavigate('calculator')}>
              Open Mach Calculator
            </button>
            <button type="button" className="btn" onClick={() => onNavigate('lab')}>
              Launch 3D Laboratory
            </button>
            <button type="button" className="btn" onClick={() => onNavigate('compare')}>
              Comparison Studio
            </button>
          </div>

          <div className="hero-control-bar">
            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
              <label htmlFor="hero-mach-slider" className="mono" style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                LIVE ACOUSTIC ENVELOPE · <strong style={{ color: 'var(--ink-primary)' }}>M {sharedMach.toFixed(2)}</strong>
              </label>
              <span className={`status-tag status-tag--${regime.accentToken}`}>
                {regime.label}
              </span>
            </div>
            <input
              id="hero-mach-slider"
              className="range-input"
              type="range"
              min="0.2"
              max="5.5"
              step="0.05"
              value={sharedMach}
              onChange={(e) => onSharedMachChange(Number(e.target.value))}
            />
            <div className="row-wrap" style={{ justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
              <span className="mono">
                V₀ = {heroResult ? velocityFromMS(heroResult.velocityMS, 'km/h').toLocaleString('en-US', { maximumFractionDigits: 0 }) : '—'} km/h
              </span>
              <span className="mono">
                μ = {muDeg !== null ? `${muDeg.toFixed(2)}°` : 'Subsonic (no cone)'}
              </span>
            </div>
          </div>
          </div>
        </div>

        <div className="hero-telemetry-strip">
          <div className="container telemetry-grid">
            <div className="telemetry-cell">
              <span className="telemetry-label">Sea-Level Sound Speed</span>
              <span className="telemetry-val">{seaState.speedOfSoundMS?.toFixed(2)} m/s</span>
              <span className="telemetry-sub">US76 · 288.15 K · γ = 1.400</span>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-label">US76 Valid Homosphere</span>
              <span className="telemetry-val">−5 to 86 km</span>
              <span className="telemetry-sub">0 to 84.852 km′ geopotential</span>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-label">WGS-84 Equator / Meridian</span>
              <span className="telemetry-val">40,075 / 40,008 km</span>
              <span className="telemetry-sub">Δ = 67.154 km (AGM elliptic)</span>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-label">Current M Equator Time</span>
              <span className="telemetry-val">
                {formatDurationHuman(heroResult?.earthOrbitTimesS['wgs84-equatorial'] ?? null)}
              </span>
              <span className="telemetry-sub">Constant sea-level true speed</span>
            </div>
          </div>
        </div>
      </section>

      {/* Scientific Introduction */}
      <section className="page-section container">
        <div className="stack" style={{ gap: '2rem' }}>
          <div className="stack-sm">
            <span className="eyebrow">01 · Core Scientific Architecture</span>
            <h2 className="page-title">Built as a transparent physics laboratory</h2>
            <p className="page-lead">
              Every visual instrument, table, and 3D cone in MACHLAB reads from the same standalone
              calculation engine — independently tested against published NASA-TM-X-74335 tables,
              NIST SP 811 factors, NACA TR 1135 shock ratios, and NGA WGS-84 ellipsoid geodesy.
            </p>
          </div>

          <div className="grid-cards">
            <article className="pillar-card">
              <span className="pillar-num">ENGINE / 01</span>
              <h3>Standalone Physics Core</h3>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
                Zero DOM or Three.js dependencies inside <code>src/physics/</code>. Computes US76
                hydrostatic layers, Table 8 M/M₀ transition (80–86 km), Sutherland viscosity, ideal-gas
                acoustics, isentropic stagnation, and Rankine-Hugoniot normal shocks.
              </p>
            </article>
            <article className="pillar-card">
              <span className="pillar-num">RIGOR / 02</span>
              <h3>Explicit Validity &amp; Warnings</h3>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
                No silent extrapolation past 86 km geometric altitude. Off-standard ISA temperature
                offsets, hypersonic real-gas limits, cryogenic condensation, and rarefied Knudsen
                regimes surface right beside every affected result.
              </p>
            </article>
            <article className="pillar-card">
              <span className="pillar-num">OPTICS / 03</span>
              <h3>Mathematically Grounded 3D</h3>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
                Exact wavelet envelopes at <code>x = −M·r</code> tangent to{' '}
                <code>μ = arcsin(1/M)</code>, offline Natural Earth 110m coastlines mapped directly
                to WGS-84 UV coordinates, and graceful Canvas 2D fallbacks when WebGL is absent.
              </p>
            </article>
          </div>

          {/* Interactive Pedagogical Proof: Why Mach 2 is NOT one fixed speed */}
          <div className="panel stack">
            <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem' }}>Why Mach 2.00 changes speed by 24% across altitude</h2>
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)', marginBlockStart: '0.25rem' }}>
                  In a calorically perfect ideal gas, <code>a = √(γRT_M)</code> depends solely on
                  absolute temperature. The same Mach 2 flight moves <strong>477 km/h slower</strong>{' '}
                  at the mesopause than at mean sea level.
                </p>
              </div>
              <button type="button" className="btn btn--sm" onClick={() => onNavigate('atmosphere')}>
                Explore Full Profile
              </button>
            </div>
            <div className="table-wrap">
              <table className="sci-table">
                <caption>Mach 2.00 True Airspeed Across U.S. Standard Atmosphere 1976 Checkpoints</caption>
                <thead>
                  <tr>
                    <th scope="col">Geometric Altitude Z</th>
                    <th scope="col">Layer</th>
                    <th scope="col" className="num">Kinetic T (K)</th>
                    <th scope="col" className="num">Sound Speed a (m/s)</th>
                    <th scope="col" className="num">Mach 2 Speed (km/h)</th>
                    <th scope="col" className="num">Equatorial Orbit</th>
                  </tr>
                </thead>
                <tbody>
                  {mach2Comparison.map(({ z, atmo, res }) => (
                    <tr key={z}>
                      <td className="num">{(z / 1000).toFixed(2)} km</td>
                      <td>{atmo.layerName}</td>
                      <td className="num">{atmo.temperatureK?.toFixed(2)}</td>
                      <td className="num">{atmo.speedOfSoundMS?.toFixed(2)}</td>
                      <td className="num" style={{ color: 'var(--accent-cyan)', fontWeight: 500 }}>
                        {res ? velocityFromMS(res.velocityMS, 'km/h').toLocaleString('en-US', { maximumFractionDigits: 1 }) : '—'}
                      </td>
                      <td className="num">{formatDurationHuman(res?.earthOrbitTimesS['wgs84-equatorial'] ?? null)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="field-hint">
              Reference circumference: {EARTH_REFERENCES['wgs84-equatorial'].label} ({(EARTH_REFERENCES['wgs84-equatorial'].circumferenceM / 1000).toFixed(3)} km).
              All speeds are true velocities relative to undisturbed air.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
