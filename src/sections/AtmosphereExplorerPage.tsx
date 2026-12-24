import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ATMOSPHERE_MODEL_REGISTRY,
  US76_LAYERS,
  compareUS76Deviations,
  computeAtmosphere,
  formatScientific,
  sampleUS76Profile,
  type AltitudeBasis,
} from '../physics';
import { Fallback2DNotice } from '../components/Fallback2D';
import { VerticalProfileChart } from '../components/ScientificChart';
import { WarningList } from '../components/WarningBanner';
import type { AtmosphereScene } from '../three/atmosphereScene';
import { detectWebGLSupport } from '../three/webglSupport';

interface AtmosphereExplorerPageProps {
  sharedAltitudeM: number;
  onSharedAltitudeMChange: (z: number) => void;
}

const LAYER_REFS = [
  { y: 11.02, label: 'Tropopause (11 km′)' },
  { y: 20.06, label: 'Stratosphere I (20 km′)' },
  { y: 47.35, label: 'Stratopause (47 km′)' },
  { y: 71.8, label: 'Mesosphere II (71 km′)' },
];

export function AtmosphereExplorerPage({
  sharedAltitudeM,
  onSharedAltitudeMChange,
}: AtmosphereExplorerPageProps) {
  const [basis, setBasis] = useState<AltitudeBasis>('geometric');
  const [isaOffsetK, setIsaOffsetK] = useState(0);
  const [exaggerated, setExaggerated] = useState(true);
  const [showShells, setShowShells] = useState(true);
  const [webglStatus] = useState(() => detectWebGLSupport());
  const [contextLost, setContextLost] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<AtmosphereScene | null>(null);

  const state = useMemo(
    () =>
      computeAtmosphere({
        altitudeM: sharedAltitudeM,
        basis,
        isaTemperatureOffsetK: isaOffsetK,
      }),
    [sharedAltitudeM, basis, isaOffsetK],
  );

  const profile = useMemo(() => sampleUS76Profile(87, 0, 86_000, isaOffsetK), [isaOffsetK]);
  const devComp = useMemo(() => compareUS76Deviations(20, 44), []);

  const latestOptsRef = useRef({
    altitudeM: Number.isFinite(state.geometricAltitudeM) ? state.geometricAltitudeM : 0,
    temperatureK: state.temperatureK,
    exaggeratedScale: exaggerated,
    showShells,
  });

  useEffect(() => {
    const next = {
      altitudeM: Number.isFinite(state.geometricAltitudeM) ? state.geometricAltitudeM : 0,
      temperatureK: state.temperatureK,
      exaggeratedScale: exaggerated,
      showShells,
    };
    latestOptsRef.current = next;
    sceneRef.current?.updateOptions(next);
  }, [state.geometricAltitudeM, state.temperatureK, exaggerated, showShells]);

  useEffect(() => {
    if (!webglStatus.supported || !mountRef.current) return;
    let cancelled = false;
    let created: AtmosphereScene | null = null;
    const container = mountRef.current;

    void import('../three/atmosphereScene').then(({ AtmosphereScene: SceneCtor }) => {
      if (cancelled || !container) return;
      created = new SceneCtor(container, {
        ...latestOptsRef.current,
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextLost(false),
      });
      sceneRef.current = created;
      created.updateOptions(latestOptsRef.current);
    });

    return () => {
      cancelled = true;
      created?.dispose();
      sceneRef.current = null;
    };
  }, [webglStatus.supported]);

  const activeAltKm = state.inValidRange ? state.geometricAltitudeM / 1000 : null;

  return (
    <div className="container page-section stack" style={{ gap: '2rem' }}>
      <header className="page-header" style={{ marginBlockEnd: 0 }}>
        <span className="eyebrow">04 · Lab B — Three-Dimensional Atmospheric Explorer</span>
        <h1 className="page-title" id="atmosphere-heading" tabIndex={-1}>
          U.S. Standard Atmosphere 1976 Explorer
        </h1>
        <p className="page-lead">
          Inspect Earth’s homosphere from −5 km to 86 km geometric altitude (0 to 84.852 km′
          geopotential). Dragging past 86 km explicitly demonstrates why US76 stops without silent
          extrapolation.
        </p>
      </header>

      <div className="split-layout split-layout--stage-wide">
        <div className="webgl-shell webgl-shell--tall">
          {webglStatus.supported ? (
            <>
              <div ref={mountRef} className="webgl-mount" role="img" aria-label="Interactive 3D Earth with atmospheric shells" />
              {contextLost && (
                <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', background: 'rgba(5,8,15,0.88)', padding: '1.5rem', textAlign: 'center', color: 'var(--ink-secondary)' }}>
                  <strong style={{ color: 'var(--ink-primary)' }}>WebGL context lost</strong>
                  <span style={{ fontSize: 'var(--text-sm)' }}>Waiting for browser GPU context restoration. All 2D profiles below remain active.</span>
                </div>
              )}
            </>
          ) : (
            <Fallback2DNotice
              title="WebGL Unavailable — 2D Profiles Active Below"
              description="All interactive U.S. Standard Atmosphere 1976 vertical profile graphs, layer tables, and probe readouts operate identically below without WebGL."
            />
          )}
          <div className="webgl-hud-overlay">
            <span>PROBE Z = {Number.isFinite(state.geometricAltitudeM) ? (state.geometricAltitudeM / 1000).toFixed(2) : '—'} km</span>
            <span>PROBE H = {Number.isFinite(state.geopotentialAltitudeM) ? (state.geopotentialAltitudeM / 1000).toFixed(2) : '—'} km′</span>
            <span style={{ color: 'var(--accent-cyan)' }}>{state.layerName}</span>
          </div>
          <div className="webgl-caption-bar">
            <span>{exaggerated ? 'Visual shell scale: 28× exaggerated for legibility' : 'Visual shell scale: True 1:1 geometric proportion (86 km = 1.35% R⊕)'}</span>
            <span>Drag to orbit · Scroll to zoom</span>
          </div>
        </div>

        <div className="panel stack">
          <h2 className="panel-title">Altitude Probe Controls</h2>

          <div className="field">
            <label htmlFor="atmo-alt-slider" className="field-label">
              <span>{basis === 'geometric' ? 'Geometric Altitude (Z)' : 'Geopotential Altitude (H)'}</span>
              <span className="mono" style={{ color: 'var(--accent-cyan)' }}>
                {(sharedAltitudeM / 1000).toFixed(1)} km
              </span>
            </label>
            <input
              id="atmo-alt-slider"
              className="range-input"
              type="range"
              min="-5000"
              max="95000"
              step="250"
              value={sharedAltitudeM}
              onChange={(e) => onSharedAltitudeMChange(Number(e.target.value))}
            />
            <span className="field-hint">
              Slide past 86.0 km to inspect out-of-range extrapolation block.
            </span>
          </div>

          <div className="row-wrap" style={{ gap: '0.4rem' }}>
            {[
              { label: 'MSL 0 km', z: 0 },
              { label: 'Cruise 11 km', z: 11_019 },
              { label: 'Strat 32 km', z: 32_162 },
              { label: 'Stratopause 47 km', z: 47_350 },
              { label: 'Mesopause 86 km', z: 86_000 },
              { label: 'Test 92 km', z: 92_000 },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                className="btn btn--chip"
                aria-pressed={basis === 'geometric' && Math.abs(sharedAltitudeM - q.z) < 250}
                onClick={() => {
                  setBasis('geometric');
                  onSharedAltitudeMChange(q.z);
                }}
              >
                {q.label}
              </button>
            ))}
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="atmo-basis" className="field-label">Basis</label>
              <select
                id="atmo-basis"
                className="select"
                value={basis}
                onChange={(e) => setBasis(e.target.value as AltitudeBasis)}
              >
                <option value="geometric">Geometric (Z)</option>
                <option value="geopotential">Geopotential (H)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="atmo-offset" className="field-label">ISA ΔT (K)</label>
              <input
                id="atmo-offset"
                type="number"
                className="input"
                min="-50"
                max="50"
                step="5"
                value={isaOffsetK}
                onChange={(e) => setIsaOffsetK(Number(e.target.value))}
              />
            </div>
          </div>

          <fieldset className="fieldset stack-sm">
            <legend className="legend">3D Visualization Display</legend>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={exaggerated}
                onChange={(e) => setExaggerated(e.target.checked)}
                style={{ accentColor: 'var(--accent-cyan)' }}
              />
              Exaggerate shell thickness (28× visual clarity)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={showShells}
                onChange={(e) => setShowShells(e.target.checked)}
                style={{ accentColor: 'var(--accent-cyan)' }}
              />
              Show atmospheric layer shells
            </label>
          </fieldset>
        </div>
      </div>

      <WarningList warnings={state.warnings} />

      {/* Probe Telemetry Grid */}
      <div className="grid-metrics">
        <div className="metric-box metric-box--accent-cyan">
          <span className="metric-label">Speed of Sound (a)</span>
          <span className="metric-value">
            {state.speedOfSoundMS !== null ? state.speedOfSoundMS.toFixed(2) : '—'}
            {state.speedOfSoundMS !== null && <span className="metric-unit">m/s</span>}
          </span>
          <span className="metric-note">√(γ R_air T_M)</span>
        </div>
        <div className="metric-box">
          <span className="metric-label">Kinetic Temperature (T)</span>
          <span className="metric-value">
            {state.temperatureK !== null ? state.temperatureK.toFixed(2) : '—'}
            {state.temperatureK !== null && <span className="metric-unit">K</span>}
          </span>
          <span className="metric-note">
            T_M = {state.molecularScaleTemperatureK?.toFixed(2) ?? '—'} K · M/M₀ = {state.molecularWeightRatio.toFixed(6)}
          </span>
        </div>
        <div className="metric-box">
          <span className="metric-label">Static Pressure (P)</span>
          <span className="metric-value">{formatScientific(state.pressurePa, 5)}{state.pressurePa !== null && <span className="metric-unit">Pa</span>}</span>
          <span className="metric-note">{state.pressurePa !== null ? `${(state.pressurePa / 101325 * 100).toFixed(4)}% of sea level` : 'Out of range'}</span>
        </div>
        <div className="metric-box">
          <span className="metric-label">Mass Density (ρ)</span>
          <span className="metric-value">{formatScientific(state.densityKgM3, 5)}{state.densityKgM3 !== null && <span className="metric-unit">kg/m³</span>}</span>
          <span className="metric-note">H_p = {state.pressureScaleHeightM !== null ? `${(state.pressureScaleHeightM / 1000).toFixed(2)} km` : '—'}</span>
        </div>
        <div className="metric-box">
          <span className="metric-label">Local Gravity g(Z)</span>
          <span className="metric-value">{state.gravityMS2 !== null ? state.gravityMS2.toFixed(4) : '—'}{state.gravityMS2 !== null && <span className="metric-unit">m/s²</span>}</span>
          <span className="metric-note">r₀ = 6,356.766 km</span>
        </div>
        <div className="metric-box">
          <span className="metric-label">Dynamic Viscosity (μ)</span>
          <span className="metric-value">{formatScientific(state.dynamicViscosityPaS, 4)}{state.dynamicViscosityPaS !== null && <span className="metric-unit">Pa·s</span>}</span>
          <span className="metric-note">Mean free path λ = {formatScientific(state.meanFreePathM, 3)} m</span>
        </div>
      </div>

      {/* Interactive Vertical Scientific Profile Charts */}
      <div className="grid-charts">
        <VerticalProfileChart
          title="Kinetic Temperature T(Z)"
          caption="Note inversion layers: ozone warming in the stratosphere (20–47 km′) and radiative cooling across the mesosphere (51–86 km)."
          xLabel="Temperature (K)"
          strokeColor="#f59e0b"
          points={profile.map((p) => ({ x: p.temperatureK ?? 0, y: p.geometricAltitudeM / 1000 }))}
          activePoint={activeAltKm !== null && state.temperatureK !== null ? { x: state.temperatureK, y: activeAltKm } : null}
          referenceLinesY={LAYER_REFS}
          formatX={(v) => `${v.toFixed(1)} K`}
        />
        <VerticalProfileChart
          title="Speed of Sound a(Z)"
          caption="Mirrors the square root of molecular-scale temperature √(T_M), dipping to 295.07 m/s at the tropopause and 274.10 m/s at 86 km."
          xLabel="Sound Speed (m/s)"
          strokeColor="#38bdf8"
          points={profile.map((p) => ({ x: p.speedOfSoundMS ?? 0, y: p.geometricAltitudeM / 1000 }))}
          activePoint={activeAltKm !== null && state.speedOfSoundMS !== null ? { x: state.speedOfSoundMS, y: activeAltKm } : null}
          referenceLinesY={LAYER_REFS}
          formatX={(v) => `${v.toFixed(1)}`}
        />
        <VerticalProfileChart
          title="Static Pressure P(Z) — Log Scale"
          caption="Spans nearly six orders of magnitude from 101,325 Pa at sea level down to 0.373 Pa at 86 km geometric altitude."
          xLabel="Pressure (Pa, log₁₀)"
          logX
          strokeColor="#34d399"
          points={profile.map((p) => ({ x: p.pressurePa ?? 1e-6, y: p.geometricAltitudeM / 1000 }))}
          activePoint={activeAltKm !== null && state.pressurePa !== null ? { x: state.pressurePa, y: activeAltKm } : null}
          referenceLinesY={LAYER_REFS}
          formatX={(v) => v.toExponential(1)}
        />
        <VerticalProfileChart
          title="Mass Density ρ(Z) — Log Scale"
          caption="Air density drops over 175,000× between sea level (1.225 kg/m³) and the upper mesosphere (6.96 × 10⁻⁶ kg/m³)."
          xLabel="Density (kg/m³, log₁₀)"
          logX
          strokeColor="#fb7185"
          points={profile.map((p) => ({ x: p.densityKgM3 ?? 1e-9, y: p.geometricAltitudeM / 1000 }))}
          activePoint={activeAltKm !== null && state.densityKgM3 !== null ? { x: state.densityKgM3, y: activeAltKm } : null}
          referenceLinesY={LAYER_REFS}
          formatX={(v) => v.toExponential(1)}
        />
      </div>

      {/* US76 Layer Table */}
      <div className="table-wrap">
        <table className="sci-table">
          <caption>U.S. Standard Atmosphere 1976 — Table 4 Geopotential Layer Definitions</caption>
          <thead>
            <tr>
              <th scope="col">Layer</th>
              <th scope="col">Name</th>
              <th scope="col" className="num">Base H (km′)</th>
              <th scope="col" className="num">Base Z (km)</th>
              <th scope="col" className="num">Lapse Rate (K/km′)</th>
              <th scope="col" className="num">Base T_M (K)</th>
              <th scope="col" className="num">Base P (Pa)</th>
            </tr>
          </thead>
          <tbody>
            {US76_LAYERS.map((l) => (
              <tr key={l.index} style={state.layerIndex === l.index ? { background: 'var(--accent-cyan-soft)' } : undefined}>
                <td className="num">{l.index}</td>
                <td>{l.name}</td>
                <td className="num">{(l.geopotentialBaseM / 1000).toFixed(2)}</td>
                <td className="num">{(l.geometricBaseM / 1000).toFixed(2)}</td>
                <td className="num">{(l.lapseRateKPerM * 1000).toFixed(2)}</td>
                <td className="num">{l.baseTemperatureK.toFixed(2)}</td>
                <td className="num">{formatScientific(l.basePressurePa, 6)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Atmospheric Density & Temperature Comparison (Executable US76 ± 20 K Only) */}
      <section className="stack-sm">
        <h2 style={{ fontSize: '1.35rem' }}>Atmospheric Density &amp; Temperature Comparison (0–86 km)</h2>
        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
          Compares executable US76 profiles at ISA −20 K (cold), ISA 0 K (standard), and ISA +20 K
          (hot). Upper-atmosphere empirical curves (&gt; 86 km) are <strong>not plotted</strong>{' '}
          because NRLMSISE-00, NRLMSIS 2.1, and JB2008 are not executed in this browser app.
        </p>
        <div className="grid-charts">
          <div className="panel stack-sm">
            <h3 className="panel-title">Temperature Comparison: ISA −20 / 0 / +20 K</h3>
            <svg viewBox="0 0 440 230" role="img" aria-label="US76 kinetic temperature profiles comparing cold ISA minus 20 K, standard ISA, and hot ISA plus 20 K from 0 to 86 km" style={{ inlineSize: '100%', blockSize: 'auto', background: 'rgba(5,8,15,0.6)', borderRadius: '6px' }}>
              <line x1="50" y1="18" x2="50" y2="196" stroke="#475e7d" />
              <line x1="50" y1="196" x2="420" y2="196" stroke="#475e7d" />
              {([
                { data: devComp.coldDay, stroke: '#38bdf8', label: 'ISA −20 K' },
                { data: devComp.standard, stroke: '#eef3f9', label: 'ISA 0 K' },
                { data: devComp.hotDay, stroke: '#fb7185', label: 'ISA +20 K' },
              ] as const).map((s) => (
                <polyline
                  key={s.label}
                  fill="none"
                  stroke={s.stroke}
                  strokeWidth={s.label === 'ISA 0 K' ? 2.2 : 1.7}
                  strokeDasharray={s.label === 'ISA 0 K' ? undefined : '5 3'}
                  points={s.data
                    .map((p) => {
                      const x = 50 + (((p.temperatureK ?? 200) - 160) / 160) * 370;
                      const y = 196 - (p.geometricAltitudeM / 86_000) * 178;
                      return `${Math.max(50, Math.min(420, x)).toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
              ))}
              <text x="60" y="34" fill="#7dd3fc" fontSize="10" fontFamily="IBM Plex Mono, monospace">┄ ISA −20 K</text>
              <text x="150" y="34" fill="#eef3f9" fontSize="10" fontFamily="IBM Plex Mono, monospace">─ ISA 0 K</text>
              <text x="230" y="34" fill="#fda4af" fontSize="10" fontFamily="IBM Plex Mono, monospace">┄ ISA +20 K</text>
              {[160, 200, 240, 280, 320].map((t) => (
                <text key={t} x={50 + ((t - 160) / 160) * 370} y="214" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">{t} K</text>
              ))}
              {[0, 40, 86].map((z) => (
                <text key={z} x="42" y={196 - (z / 86) * 178 + 4} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">{z}</text>
              ))}
            </svg>
          </div>

          <div className="panel stack-sm">
            <h3 className="panel-title">Density Shift vs. Standard (% Δρ at Fixed P(Z))</h3>
            <svg viewBox="0 0 440 230" role="img" aria-label="Relative mass density difference percent for ISA minus 20 K and ISA plus 20 K relative to standard US76 from 0 to 86 km" style={{ inlineSize: '100%', blockSize: 'auto', background: 'rgba(5,8,15,0.6)', borderRadius: '6px' }}>
              <line x1="50" y1="18" x2="50" y2="196" stroke="#475e7d" />
              <line x1="50" y1="196" x2="420" y2="196" stroke="#475e7d" />
              <line x1={50 + 185} y1="18" x2={50 + 185} y2="196" stroke="rgba(238,243,249,0.28)" strokeDasharray="4 4" />
              {([
                { data: devComp.coldDay, stroke: '#38bdf8', label: 'ISA −20 K' },
                { data: devComp.hotDay, stroke: '#fb7185', label: 'ISA +20 K' },
              ] as const).map((s) => (
                <polyline
                  key={s.label}
                  fill="none"
                  stroke={s.stroke}
                  strokeWidth="2.1"
                  points={s.data
                    .map((p, idx) => {
                      const base = devComp.standard[idx].densityKgM3 ?? 1;
                      const pct = base > 0 && p.densityKgM3 !== null ? ((p.densityKgM3 - base) / base) * 100 : 0;
                      const x = 50 + ((pct + 15) / 30) * 370;
                      const y = 196 - (p.geometricAltitudeM / 86_000) * 178;
                      return `${Math.max(50, Math.min(420, x)).toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
              ))}
              <text x="60" y="34" fill="#7dd3fc" fontSize="10" fontFamily="IBM Plex Mono, monospace">Cold = denser (+%)</text>
              <text x="275" y="34" fill="#fda4af" fontSize="10" fontFamily="IBM Plex Mono, monospace">Hot = thinner (−%)</text>
              {[-15, -7.5, 0, 7.5, 15].map((pct) => (
                <text key={pct} x={50 + ((pct + 15) / 30) * 370} y="214" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">{pct > 0 ? `+${pct}` : pct}%</text>
              ))}
              {[0, 40, 86].map((z) => (
                <text key={z} x="42" y={196 - (z / 86) * 178 + 4} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">{z}</text>
              ))}
            </svg>
          </div>
        </div>
      </section>

      {/* Advanced Atmospheric Models Registry (Zero Fabricated Outputs) */}
      <section className="stack-sm">
        <h2 style={{ fontSize: '1.35rem' }}>Atmospheric Models Coverage &amp; Integration Status</h2>
        <div className="table-wrap">
          <table className="sci-table">
            <caption>Standard &amp; Empirical Upper-Atmosphere Models (Honest Status Ledger)</caption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Altitude Range</th>
                <th scope="col">Status</th>
                <th scope="col">Inputs</th>
                <th scope="col">Outputs &amp; Source</th>
              </tr>
            </thead>
            <tbody>
              {ATMOSPHERE_MODEL_REGISTRY.map((m) => (
                <tr key={m.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{m.name}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{m.organization}</div>
                  </td>
                  <td className="mono" style={{ fontSize: '0.78rem' }}>{m.altitudeRange}</td>
                  <td>
                    <span className={`status-tag status-tag--${m.status === 'integrated' ? 'emerald' : m.status === 'planned' ? 'slate' : 'amber'}`}>
                      {m.status === 'integrated' ? 'Integrated' : m.status === 'planned' ? 'Planned' : 'External Backend'}
                    </span>
                  </td>
                  <td style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-secondary)' }}>{m.inputs.join('; ')}</td>
                  <td style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-secondary)' }}>
                    <div>{m.outputs.join('; ')}</div>
                    <div style={{ marginBlockStart: '0.25rem' }}>
                      <a href={m.url} target="_blank" rel="noopener noreferrer">{m.citation}</a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
