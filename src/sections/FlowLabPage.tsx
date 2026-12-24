import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EQUATION_CATALOG,
  FROZEN_VS_EQUILIBRIUM_COMPARISON,
  SOUND_SPEED_MODELS_COMPARISON,
  US76,
  computeAtmosphere,
  computeCriticalRatios,
  evaluateAirThermodynamics,
  evaluateNozzleFlow,
  evaluateObliqueShock,
  evaluatePrandtlMeyerExpansion,
  sampleAirThermoCurve,
  sampleThetaBetaCurve,
} from '../physics';
import { EquationCard } from '../components/EquationCard';
import {
  ExpansionFanContourCanvas,
  NozzleCutawaySvg,
  NozzleProfileChart,
  ObliqueShockContourCanvas,
  ThetaBetaCurveChart,
} from '../components/FlowVisualizations';
import type { ObliqueShockScene } from '../three/obliqueShockScene';
import { detectWebGLSupport } from '../three/webglSupport';

interface FlowLabPageProps {
  sharedMach: number;
  onSharedMachChange: (m: number) => void;
  sharedAltitudeM: number;
}

type FlowTab = 'oblique' | 'expansion' | 'nozzle' | 'thermo';

export function FlowLabPage({ sharedMach, onSharedMachChange, sharedAltitudeM }: FlowLabPageProps) {
  const [activeTab, setActiveTab] = useState<FlowTab>('oblique');
  const [webglStatus] = useState(() => detectWebGLSupport());
  const [obliqueView, setObliqueView] = useState<'contour' | '3d'>('contour');
  const [shockContextLost, setShockContextLost] = useState(false);

  // Common gas parameter
  const [gamma, setGamma] = useState<number>(US76.GAMMA);
  const [contourMetric, setContourMetric] = useState<'pressure' | 'temperature'>('pressure');

  // Oblique shock state
  const [wedgeDeg, setWedgeDeg] = useState(12);
  const [shockFamily, setShockFamily] = useState<'weak' | 'strong'>('weak');

  // Prandtl-Meyer expansion state
  const [turnDeg, setTurnDeg] = useState(18);

  // Nozzle flow state
  const [exitAreaRatio, setExitAreaRatio] = useState(2.0);
  const [throatAreaM2, setThroatAreaM2] = useState(0.01);
  const [p0Kpa, setP0Kpa] = useState(500);
  const [t0K, setT0K] = useState(300);
  const [pbRatio, setPbRatio] = useState(0.65);

  // Real-gas / thermodynamics state
  const [thermoTempK, setThermoTempK] = useState(1200);

  const safeSupersonicM = Math.max(1.05, Math.min(12, Number.isFinite(sharedMach) ? sharedMach : 2.0));
  const atmo = useMemo(() => computeAtmosphere({ altitudeM: sharedAltitudeM, basis: 'geometric' }), [sharedAltitudeM]);

  const obliqueResult = useMemo(
    () => evaluateObliqueShock(safeSupersonicM, wedgeDeg, shockFamily, gamma),
    [safeSupersonicM, wedgeDeg, shockFamily, gamma],
  );
  const thetaBetaCurve = useMemo(() => sampleThetaBetaCurve(safeSupersonicM, gamma), [safeSupersonicM, gamma]);

  const expansionResult = useMemo(
    () => evaluatePrandtlMeyerExpansion(safeSupersonicM, turnDeg, gamma),
    [safeSupersonicM, turnDeg, gamma],
  );

  const critical = useMemo(() => computeCriticalRatios(gamma), [gamma]);
  const nozzleResult = useMemo(
    () =>
      evaluateNozzleFlow({
        throatAreaM2: Math.max(1e-5, throatAreaM2),
        exitAreaRatio: Math.max(1.0, exitAreaRatio),
        stagnationPressurePa: Math.max(1000, p0Kpa * 1000),
        stagnationTemperatureK: Math.max(50, t0K),
        backPressurePa: Math.max(0, pbRatio * p0Kpa * 1000),
        gamma,
      }),
    [throatAreaM2, exitAreaRatio, p0Kpa, t0K, pbRatio, gamma],
  );

  const thermoState = useMemo(() => evaluateAirThermodynamics(Math.max(100, thermoTempK)), [thermoTempK]);
  const thermoCurve = useMemo(() => sampleAirThermoCurve(200, 3500, 66), []);

  // Optional lazy-loaded Three.js 3D wedge view
  const shockMountRef = useRef<HTMLDivElement | null>(null);
  const shockSceneRef = useRef<ObliqueShockScene | null>(null);
  const latestShockOptsRef = useRef({
    deflectionDeg: obliqueResult.deflectionDeg,
    shockAngleDeg: obliqueResult.shockAngleDeg,
    attached: obliqueResult.attached,
    pressureRatio: obliqueResult.pressureRatioP2P1,
  });

  useEffect(() => {
    const next = {
      deflectionDeg: obliqueResult.deflectionDeg,
      shockAngleDeg: obliqueResult.shockAngleDeg,
      attached: obliqueResult.attached,
      pressureRatio: obliqueResult.pressureRatioP2P1,
    };
    latestShockOptsRef.current = next;
    shockSceneRef.current?.updateOptions(next);
  }, [obliqueResult]);

  useEffect(() => {
    if (activeTab !== 'oblique' || obliqueView !== '3d' || !webglStatus.supported || !shockMountRef.current) {
      return;
    }
    let cancelled = false;
    let created: ObliqueShockScene | null = null;
    const container = shockMountRef.current;

    void import('../three/obliqueShockScene').then(({ ObliqueShockScene: SceneCtor }) => {
      if (cancelled || !container) return;
      created = new SceneCtor(container, {
        ...latestShockOptsRef.current,
        onContextLost: () => setShockContextLost(true),
        onContextRestored: () => setShockContextLost(false),
      });
      shockSceneRef.current = created;
      created.updateOptions(latestShockOptsRef.current);
    });

    return () => {
      cancelled = true;
      created?.dispose();
      shockSceneRef.current = null;
    };
  }, [activeTab, obliqueView, webglStatus.supported]);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const order: FlowTab[] = ['oblique', 'expansion', 'nozzle', 'thermo'];
    const idx = order.indexOf(activeTab);
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % order.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + order.length) % order.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = order.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      const nextTab = order[nextIdx];
      setShockContextLost(false);
      setActiveTab(nextTab);
      document.getElementById(`flow-tab-${nextTab}`)?.focus();
    }
  };

  return (
    <div className="container page-section stack" style={{ gap: '2rem' }}>
      <header className="page-header" style={{ marginBlockEnd: 0 }}>
        <span className="eyebrow">Phase 9 · Compressible Flow &amp; Thermodynamics Laboratory</span>
        <h1 className="page-title" id="flow-heading" tabIndex={-1}>
          Compressible Gas Dynamics Laboratory
        </h1>
        <p className="page-lead">
          Analytical quasi-1D and 2D inviscid compressible flow solvers (NACA TR 1135; Anderson):
          oblique shocks (θ–β–M), Prandtl–Meyer expansions, de Laval nozzle choking, pressure/temperature
          contours, and thermally-perfect vs. real-gas limits.
        </p>
      </header>

      <div role="tablist" aria-label="Compressible Flow Experiments" className="tablist" onKeyDown={handleTabKeyDown}>
        {[
          { id: 'oblique' as const, label: 'Oblique Shocks (θ–β–M)' },
          { id: 'expansion' as const, label: 'Prandtl–Meyer Expansion' },
          { id: 'nozzle' as const, label: 'Nozzle Flow & Choking' },
          { id: 'thermo' as const, label: 'Real Gas & Thermodynamics' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`flow-tab-${t.id}`}
            aria-selected={activeTab === t.id}
            aria-controls={`flow-panel-${t.id}`}
            tabIndex={activeTab === t.id ? 0 : -1}
            className="tab-btn"
            onClick={() => {
              setShockContextLost(false);
              setActiveTab(t.id);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Oblique Shocks */}
      {activeTab === 'oblique' && (
        <div role="tabpanel" id="flow-panel-oblique" aria-labelledby="flow-tab-oblique" className="stack">
          <div className="split-layout split-layout--stage-wide">
            <div className="panel stack">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <h2 className="panel-title" style={{ margin: 0 }}>
                  {obliqueView === 'contour' ? 'Analytical 2D Contour Field' : '3D Oblique Shock Wedge'}
                </h2>
                <div className="row-wrap" style={{ gap: '0.35rem' }}>
                  <button type="button" className="btn btn--chip" aria-pressed={obliqueView === 'contour'} onClick={() => setObliqueView('contour')}>
                    2D Contour
                  </button>
                  <button
                    type="button"
                    className="btn btn--chip"
                    aria-pressed={obliqueView === '3d'}
                    onClick={() => setObliqueView('3d')}
                    disabled={!webglStatus.supported}
                    title={webglStatus.supported ? 'Switch to interactive 3D wedge' : 'WebGL unavailable'}
                  >
                    3D Wedge
                  </button>
                  {obliqueView === 'contour' && (
                    <>
                      <button type="button" className="btn btn--chip" aria-pressed={contourMetric === 'pressure'} onClick={() => setContourMetric('pressure')}>P / P₁</button>
                      <button type="button" className="btn btn--chip" aria-pressed={contourMetric === 'temperature'} onClick={() => setContourMetric('temperature')}>T / T₁</button>
                    </>
                  )}
                </div>
              </div>

              {obliqueView === '3d' && webglStatus.supported ? (
                <div className="webgl-shell">
                  <div ref={shockMountRef} className="webgl-mount" role="img" aria-label="Interactive 3D oblique shock wedge" />
                  {shockContextLost && (
                    <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', background: 'rgba(5,8,15,0.88)', padding: '1rem', textAlign: 'center' }}>
                      <strong>WebGL context lost</strong>
                      <span className="field-hint">Switch to 2D Contour or wait for restoration.</span>
                    </div>
                  )}
                  <div className="webgl-caption-bar">
                    <span>{obliqueResult.attached ? `Exact attached sheet β = ${obliqueResult.shockAngleDeg?.toFixed(2)}°` : 'Schematic detached bow arc (not CFD)'}</span>
                    <span>Drag to orbit</span>
                  </div>
                </div>
              ) : (
                <ObliqueShockContourCanvas result={obliqueResult} metric={contourMetric} />
              )}

              <ThetaBetaCurveChart curve={thetaBetaCurve} result={obliqueResult} />
              <p className="field-hint">
                Inviscid calorically perfect analytical solution over an infinite sharp wedge.
                {atmo.temperatureK !== null && ` Reference US76 static T at ${(sharedAltitudeM / 1000).toFixed(1)} km: ${atmo.temperatureK.toFixed(2)} K.`}
              </p>
            </div>

            <div className="panel stack">
              <h2 className="panel-title">Oblique Shock Inputs</h2>
              <div className="field">
                <label htmlFor="oblique-mach" className="field-label">
                  <span>Upstream Mach (M₁)</span>
                  <span className="mono" style={{ color: 'var(--accent-cyan)' }}>{safeSupersonicM.toFixed(2)}</span>
                </label>
                <input id="oblique-mach" className="range-input" type="range" min="1.1" max="8" step="0.05" value={safeSupersonicM} onChange={(e) => onSharedMachChange(Number(e.target.value))} />
              </div>

              <div className="field">
                <label htmlFor="oblique-theta" className="field-label">
                  <span>Wedge Deflection (θ)</span>
                  <span className="mono" style={{ color: 'var(--accent-amber)' }}>{wedgeDeg.toFixed(1)}°</span>
                </label>
                <input id="oblique-theta" className="range-input" type="range" min="0" max="45" step="0.5" value={wedgeDeg} onChange={(e) => setWedgeDeg(Number(e.target.value))} />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="oblique-family" className="field-label">Solution Branch</label>
                  <select id="oblique-family" className="select" value={shockFamily} onChange={(e) => setShockFamily(e.target.value as 'weak' | 'strong')}>
                    <option value="weak">Weak shock</option>
                    <option value="strong">Strong shock</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="flow-gamma" className="field-label">γ (cₚ/cᵥ)</label>
                  <input id="flow-gamma" type="number" className="input" min="1.05" max="1.67" step="0.01" value={gamma} onChange={(e) => setGamma(Math.max(1.05, Math.min(1.67, Number(e.target.value) || 1.4)))} />
                </div>
              </div>

              {!obliqueResult.attached && (
                <div role="alert" className="warning-banner warning-banner--warning">
                  <span>{obliqueResult.note}</span>
                </div>
              )}

              <div className="grid-metrics">
                <div className="metric-box metric-box--accent-coral">
                  <span className="metric-label">Shock Angle β</span>
                  <span className="metric-value">{obliqueResult.shockAngleDeg !== null ? `${obliqueResult.shockAngleDeg.toFixed(2)}°` : 'Detached'}</span>
                  <span className="metric-note">θ_max = {obliqueResult.thetaMaxDeg.toFixed(2)}°</span>
                </div>
                <div className="metric-box">
                  <span className="metric-label">Downstream M₂</span>
                  <span className="metric-value">{obliqueResult.downstreamMach?.toFixed(3) ?? '—'}</span>
                  <span className="metric-note">M_n1 = {obliqueResult.normalUpstreamMach?.toFixed(3) ?? '—'}</span>
                </div>
                <div className="metric-box">
                  <span className="metric-label">P₂ / P₁</span>
                  <span className="metric-value">{obliqueResult.pressureRatioP2P1?.toFixed(3) ?? '—'}</span>
                  <span className="metric-note">T₂/T₁ = {obliqueResult.temperatureRatioT2T1?.toFixed(3) ?? '—'}</span>
                </div>
                <div className="metric-box">
                  <span className="metric-label">P₀₂ / P₀₁</span>
                  <span className="metric-value">{obliqueResult.totalPressureRatioP02P01?.toFixed(4) ?? '—'}</span>
                  <span className="metric-note">Δs/R = {obliqueResult.entropyRiseOverR?.toFixed(4) ?? '—'}</span>
                </div>
              </div>
              <p className="field-hint">{obliqueResult.note}</p>
            </div>
          </div>
          <EquationCard equation={EQUATION_CATALOG.find((e) => e.id === 'oblique-shock')!} compact />
        </div>
      )}

      {/* TAB 2: Prandtl-Meyer Expansion */}
      {activeTab === 'expansion' && (
        <div role="tabpanel" id="flow-panel-expansion" aria-labelledby="flow-tab-expansion" className="stack">
          <div className="split-layout split-layout--stage-wide">
            <div className="panel stack">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <h2 className="panel-title" style={{ margin: 0 }}>Centered Prandtl–Meyer Expansion Contour</h2>
                <div className="row-wrap" style={{ gap: '0.35rem' }}>
                  <button type="button" className="btn btn--chip" aria-pressed={contourMetric === 'pressure'} onClick={() => setContourMetric('pressure')}>P / P₁</button>
                  <button type="button" className="btn btn--chip" aria-pressed={contourMetric === 'temperature'} onClick={() => setContourMetric('temperature')}>T / T₁</button>
                </div>
              </div>
              <ExpansionFanContourCanvas result={expansionResult} metric={contourMetric} />
              <p className="field-hint">
                Exact centered simple-wave region using local characteristic geometry: ν(f) = ν₁ + fθ,
                M(f) = ν⁻¹(ν(f), γ), μ(f) = arcsin(1/M(f)), and ray angle α(f) = μ(f) − fθ relative
                to freestream +x. Zero entropy rise (P₀₂/P₀₁ = 1).
              </p>
            </div>

            <div className="panel stack">
              <h2 className="panel-title">Expansion Controls</h2>
              <div className="field">
                <label htmlFor="pm-mach" className="field-label">
                  <span>Upstream Mach (M₁)</span>
                  <span className="mono" style={{ color: 'var(--accent-cyan)' }}>{safeSupersonicM.toFixed(2)}</span>
                </label>
                <input id="pm-mach" className="range-input" type="range" min="1.05" max="8" step="0.05" value={safeSupersonicM} onChange={(e) => onSharedMachChange(Number(e.target.value))} />
              </div>
              <div className="field">
                <label htmlFor="pm-turn" className="field-label">
                  <span>Corner Turn Angle (θ)</span>
                  <span className="mono" style={{ color: 'var(--accent-amber)' }}>{turnDeg.toFixed(1)}°</span>
                </label>
                <input id="pm-turn" className="range-input" type="range" min="0" max="120" step="1" value={turnDeg} onChange={(e) => setTurnDeg(Number(e.target.value))} />
              </div>
              {!expansionResult.valid && (
                <div role="alert" className="warning-banner warning-banner--error">
                  <span>{expansionResult.note}</span>
                </div>
              )}
              <div className="grid-metrics">
                <div className="metric-box metric-box--accent-cyan">
                  <span className="metric-label">Downstream M₂</span>
                  <span className="metric-value">{expansionResult.downstreamMach?.toFixed(3) ?? '—'}</span>
                  <span className="metric-note">ν₁={expansionResult.nu1Deg.toFixed(2)}° → ν₂={expansionResult.nu2Deg.toFixed(2)}°</span>
                </div>
                <div className="metric-box">
                  <span className="metric-label">P₂ / P₁</span>
                  <span className="metric-value">{expansionResult.pressureRatioP2P1?.toFixed(4) ?? '—'}</span>
                  <span className="metric-note">Isentropic (P₀₂/P₀₁ = 1)</span>
                </div>
                <div className="metric-box">
                  <span className="metric-label">T₂ / T₁</span>
                  <span className="metric-value">{expansionResult.temperatureRatioT2T1?.toFixed(4) ?? '—'}</span>
                  <span className="metric-note">ρ₂/ρ₁ = {expansionResult.densityRatioRho2Rho1?.toFixed(4) ?? '—'}</span>
                </div>
                <div className="metric-box">
                  <span className="metric-label">ν_max (γ={gamma.toFixed(2)})</span>
                  <span className="metric-value">{expansionResult.nuMaxDeg.toFixed(2)}°</span>
                  <span className="metric-note">
                    α₁={expansionResult.forwardMachAngleDeg.toFixed(1)}° · α₂={expansionResult.rearwardMachAngleRelFreestreamDeg?.toFixed(1) ?? '—'}°
                  </span>
                </div>
              </div>
            </div>
          </div>
          <EquationCard equation={EQUATION_CATALOG.find((e) => e.id === 'prandtl-meyer')!} compact />
        </div>
      )}

      {/* TAB 3: Nozzle Flow & Choking */}
      {activeTab === 'nozzle' && (
        <div role="tabpanel" id="flow-panel-nozzle" aria-labelledby="flow-tab-nozzle" className="stack">
          <div className="split-layout split-layout--stage-wide">
            <div className="panel stack">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <h2 className="panel-title" style={{ margin: 0 }}>de Laval Nozzle Cutaway &amp; Axial Profiles</h2>
                <div className="row-wrap" style={{ gap: '0.35rem' }}>
                  <button type="button" className="btn btn--chip" aria-pressed={contourMetric === 'pressure'} onClick={() => setContourMetric('pressure')}>P/P₀</button>
                  <button type="button" className="btn btn--chip" aria-pressed={contourMetric === 'temperature'} onClick={() => setContourMetric('temperature')}>T/T₀</button>
                </div>
              </div>
              <NozzleCutawaySvg result={nozzleResult} colorBy={contourMetric} />
              <NozzleProfileChart result={nozzleResult} />
              <p className="field-hint">
                {nozzleResult.note} Axial wall shape is a schematic parabolic contour A/A* = 1 + (A_e/A* − 1)·(x/L)²;
                numerical results are strictly functions of area ratio A/A*.
              </p>
            </div>

            <div className="panel stack">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <h2 className="panel-title" style={{ margin: 0 }}>Nozzle Parameters</h2>
                <span className={`status-tag status-tag--${nozzleResult.choked ? 'emerald' : 'cyan'}`}>
                  {nozzleResult.choked ? 'CHOKED' : 'UNCHOKED'}
                </span>
              </div>

              <div className="field">
                <label htmlFor="noz-pb" className="field-label">
                  <span>Back Pressure Ratio (P_b / P₀)</span>
                  <span className="mono" style={{ color: 'var(--accent-cyan)' }}>{pbRatio.toFixed(3)} ({(pbRatio * p0Kpa).toFixed(1)} kPa)</span>
                </label>
                <input id="noz-pb" className="range-input" type="range" min="0.02" max="1.0" step="0.01" value={pbRatio} onChange={(e) => setPbRatio(Number(e.target.value))} />
                <span className="field-hint">
                  Design P_e/P₀ = {(nozzleResult.designExitPressurePa / (p0Kpa * 1000)).toFixed(3)} · Exit-shock P/P₀ = {(nozzleResult.normalShockAtExitBackPressurePa / (p0Kpa * 1000)).toFixed(3)} · Subsonic limit = {(nozzleResult.subsonicExitPressurePa / (p0Kpa * 1000)).toFixed(3)}
                </span>
              </div>

              <div className="field">
                <label htmlFor="noz-ae" className="field-label">
                  <span>Exit Area Ratio (A_e / A*)</span>
                  <span className="mono">{exitAreaRatio.toFixed(2)}</span>
                </label>
                <input id="noz-ae" className="range-input" type="range" min="1.0" max="6.0" step="0.1" value={exitAreaRatio} onChange={(e) => setExitAreaRatio(Number(e.target.value))} />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="noz-astar" className="field-label">Throat A* (m²)</label>
                  <input id="noz-astar" type="number" className="input" min="0.0001" step="0.005" value={throatAreaM2} onChange={(e) => setThroatAreaM2(Math.max(1e-4, Number(e.target.value) || 0.01))} />
                </div>
                <div className="field">
                  <label htmlFor="noz-p0" className="field-label">P₀ (kPa)</label>
                  <input id="noz-p0" type="number" className="input" min="10" step="50" value={p0Kpa} onChange={(e) => setP0Kpa(Math.max(10, Number(e.target.value) || 500))} />
                </div>
                <div className="field">
                  <label htmlFor="noz-t0" className="field-label">T₀ (K)</label>
                  <input id="noz-t0" type="number" className="input" min="100" step="20" value={t0K} onChange={(e) => setT0K(Math.max(100, Number(e.target.value) || 300))} />
                </div>
              </div>

              <div className="grid-metrics">
                <div className="metric-box">
                  <span className="metric-label">Critical P*/P₀</span>
                  <span className="metric-value">{critical.pressureRatio.toFixed(5)}</span>
                  <span className="metric-note">T*/T₀ = {critical.temperatureRatio.toFixed(4)}</span>
                </div>
                <div className="metric-box metric-box--accent-emerald">
                  <span className="metric-label">Mass Flow ṁ</span>
                  <span className="metric-value">{nozzleResult.massFlowActualKgS.toFixed(3)}<span className="metric-unit">kg/s</span></span>
                  <span className="metric-note">ṁ* = {nozzleResult.massFlowChokedKgS.toFixed(3)} kg/s</span>
                </div>
                <div className="metric-box">
                  <span className="metric-label">Regime</span>
                  <span className="metric-value" style={{ fontSize: '0.95rem' }}>{nozzleResult.regimeLabel}</span>
                  <span className="metric-note">M_e = {nozzleResult.exitMach.toFixed(3)}</span>
                </div>
                {nozzleResult.shockAreaRatio !== null && (
                  <div className="metric-box metric-box--accent-coral">
                    <span className="metric-label">Shock A_s / A*</span>
                    <span className="metric-value">{nozzleResult.shockAreaRatio.toFixed(4)}</span>
                    <span className="metric-note">
                      x/L = {nozzleResult.shockXNorm?.toFixed(3)} · M₁={nozzleResult.shockUpstreamMach?.toFixed(2)} → M₂={nozzleResult.shockDownstreamMach?.toFixed(2)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
          <EquationCard equation={EQUATION_CATALOG.find((e) => e.id === 'area-mach-critical')!} compact />
        </div>
      )}

      {/* TAB 4: Real Gas & Thermodynamics */}
      {activeTab === 'thermo' && (
        <div role="tabpanel" id="flow-panel-thermo" aria-labelledby="flow-tab-thermo" className="stack">
          <div role="note" className="warning-banner warning-banner--warning">
            <span>
              <strong>Illustrative Fixed-Composition Model — Not Chemical Equilibrium (NASA CEA):</strong>{' '}
              The curve below shows a <strong>vibrationally relaxed, fixed-composition</strong> binary
              N₂/O₂ harmonic-oscillator approximation (NOT frozen vibration and NOT chemical equilibrium).
              It excludes anharmonicity, Ar/CO₂ trace gases, NO formation, O₂/N₂ dissociation (&gt; 2,000 K),
              and ionization (&gt; 8,000 K). Chemical-equilibrium sound speed requires an external backend
              (NASA CEA, Cantera, or Mutation++).
            </span>
          </div>

          <div className="split-layout split-layout--stage-wide">
            <div className="panel stack">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <h2 className="panel-title" style={{ margin: 0 }}>Frozen γ_f vs. Vibrationally Relaxed γ_vib(T)</h2>
                <span className="status-tag status-tag--amber">Binary N₂/O₂ · Fixed Comp.</span>
              </div>
              <svg
                viewBox="0 0 600 260"
                role="img"
                aria-label="Comparison of frozen-vibration gamma 1.400 versus illustrative vibrationally relaxed fixed-composition binary N2/O2 harmonic-oscillator gamma of T from 200 K to 3500 K with dissociation onset shaded"
                style={{ inlineSize: '100%', blockSize: 'auto', background: 'rgba(5,8,15,0.68)', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
              >
                {/* Dissociation onset band (> 2,000 K) */}
                <rect x={54 + ((2000 - 200) / 3300) * 522} y={20} width={((3500 - 2000) / 3300) * 522} height={200} fill="rgba(251,113,133,0.12)" />
                <text x={570} y={36} textAnchor="end" fill="#fda4af" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">Dissociation (&gt; 2,000 K): CEA required</text>

                <line x1={54} y1={20} x2={54} y2={220} stroke="#475e7d" />
                <line x1={54} y1={220} x2={576} y2={220} stroke="#475e7d" />

                {/* Frozen-vibration constant gamma_f = 1.4 */}
                <line x1={54} y1={20 + (1 - (1.4 - 1.26) / 0.16) * 200} x2={576} y2={20 + (1 - (1.4 - 1.26) / 0.16) * 200} stroke="#38bdf8" strokeDasharray="6 4" strokeWidth="2" />
                <text x={60} y={20 + (1 - (1.4 - 1.26) / 0.16) * 200 - 7} fill="#7dd3fc" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">┄ Frozen-vibration γ_f = 1.400</text>

                {/* Vibrationally relaxed, fixed-composition curve */}
                <polyline
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.4"
                  points={thermoCurve
                    .map((p) => {
                      const x = 54 + ((p.temperatureK - 200) / 3300) * 522;
                      const y = 20 + (1 - (p.vibrationallyRelaxed.gamma - 1.26) / 0.16) * 200;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />
                <text x={570} y={20 + (1 - (thermoCurve[thermoCurve.length - 1].vibrationallyRelaxed.gamma - 1.26) / 0.16) * 200 - 8} textAnchor="end" fill="#fcd34d" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">─ Vib. relaxed γ_vib(T)</text>

                {/* Active temperature marker */}
                <line
                  x1={54 + ((thermoState.temperatureK - 200) / 3300) * 522}
                  y1={20}
                  x2={54 + ((thermoState.temperatureK - 200) / 3300) * 522}
                  y2={220}
                  stroke="#eef3f9"
                  strokeDasharray="3 3"
                />

                {[200, 1000, 2000, 3000, 3500].map((T) => (
                  <text key={T} x={54 + ((T - 200) / 3300) * 522} y={238} textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">{T} K</text>
                ))}
                {[1.28, 1.32, 1.36, 1.4].map((g) => (
                  <text key={g} x={46} y={20 + (1 - (g - 1.26) / 0.16) * 200 + 4} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">{g.toFixed(2)}</text>
                ))}
              </svg>
              <p className="field-hint">
                Consistent binary mixture ({thermoState.mixture.n2MoleFraction * 100}% N₂,{' '}
                {thermoState.mixture.o2MoleFraction * 100}% O₂): M_mix ={' '}
                {(thermoState.mixture.molarMassKgMol * 1000).toFixed(4)} g/mol, R_mix ={' '}
                {thermoState.mixture.specificGasConstantJkgK.toFixed(2)} J/(kg·K) (
                {thermoState.mixture.deltaRPercentVsUS76 >= 0 ? '+' : ''}
                {thermoState.mixture.deltaRPercentVsUS76.toFixed(3)}% vs. US76 R_air ={' '}
                {thermoState.mixture.us76SpecificGasConstantJkgK.toFixed(2)} J/(kg·K), shifting sound
                speed by +{thermoState.mixture.deltaSoundSpeedPercentVsUS76.toFixed(3)}% at identical γ and T).
              </p>
            </div>

            <div className="panel stack">
              <div className="field">
                <label htmlFor="thermo-temp" className="field-label">
                  <span>Static Temperature (T)</span>
                  <span className="mono" style={{ color: 'var(--accent-amber)' }}>{thermoState.temperatureK.toFixed(0)} K</span>
                </label>
                <input id="thermo-temp" className="range-input" type="range" min="200" max="3500" step="50" value={thermoTempK} onChange={(e) => setThermoTempK(Number(e.target.value))} />
                <span className="field-hint">{thermoState.regimeLabel}</span>
              </div>

              <div className="grid-metrics">
                <div className="metric-box">
                  <span className="metric-label">γ_vib(T) (Relaxed)</span>
                  <span className="metric-value">{thermoState.vibrationallyRelaxed.gamma.toFixed(4)}</span>
                  <span className="metric-note">vs frozen γ_f = {thermoState.frozenVibration.gamma.toFixed(4)}</span>
                </div>
                <div className="metric-box">
                  <span className="metric-label">c_p / R_mix · c_v / R_mix</span>
                  <span className="metric-value" style={{ fontSize: '1.15rem' }}>{thermoState.vibrationallyRelaxed.cpOverR.toFixed(3)} · {thermoState.vibrationallyRelaxed.cvOverR.toFixed(3)}</span>
                  <span className="metric-note">
                    {thermoState.vibrationallyRelaxed.cpJkgK.toFixed(1)} · {thermoState.vibrationallyRelaxed.cvJkgK.toFixed(1)} J/(kg·K) ({(thermoState.vibrationallyRelaxed.vibrationalFractionOfCv * 100).toFixed(1)}% vib.)
                  </span>
                </div>
                <div className="metric-box">
                  <span className="metric-label">a_frozen (N₂/O₂)</span>
                  <span className="metric-value">{thermoState.frozenVibration.soundSpeedMS.toFixed(1)}<span className="metric-unit">m/s</span></span>
                  <span className="metric-note">US76 CP: {thermoState.us76CaloricallyPerfect.soundSpeedMS.toFixed(1)} m/s</span>
                </div>
                <div className="metric-box metric-box--accent-cyan">
                  <span className="metric-label">a_vib (Relaxed, Fixed Comp.)</span>
                  <span className="metric-value">{thermoState.vibrationallyRelaxed.soundSpeedMS.toFixed(1)}<span className="metric-unit">m/s</span></span>
                  <span className="metric-note">
                    {thermoState.vibrationallyRelaxed.deltaVsFrozenPercent.toFixed(2)}% vs a_frozen
                  </span>
                </div>
                <div className="metric-box">
                  <span className="metric-label">a_eq (Chemical Eq.)</span>
                  <span className="metric-value" style={{ fontSize: '0.92rem' }}>External Required</span>
                  <span className="metric-note">a_eq² = (∂p/∂ρ)|s,eq · {thermoState.chemicalEquilibrium.backend}</span>
                </div>
              </div>

              {thermoState.requiresExternalSolver && (
                <div role="note" className="warning-banner warning-banner--error">
                  <span>External backend required ({thermoState.recommendedBackend}). {thermoState.note}</span>
                </div>
              )}
            </div>
          </div>

          <div className="table-wrap">
            <table className="sci-table">
              <caption>Sound-Speed Model Taxonomy (Frozen vs. Vibrationally Relaxed vs. Chemical Equilibrium)</caption>
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  <th scope="col">Vibrational State</th>
                  <th scope="col">Chemistry</th>
                  <th scope="col">Formulation</th>
                  <th scope="col">MACHLAB Status</th>
                </tr>
              </thead>
              <tbody>
                {SOUND_SPEED_MODELS_COMPARISON.map((row) => (
                  <tr key={row.model}>
                    <td style={{ fontWeight: 500 }}>{row.model}</td>
                    <td style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>{row.vibrationalState}</td>
                    <td style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>{row.chemistry}</td>
                    <td className="mono" style={{ fontSize: '0.78rem' }}>{row.gammaAndFormula}</td>
                    <td style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>{row.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-wrap">
            <table className="sci-table">
              <caption>Frozen vs. Equilibrium Acoustic Limit Properties</caption>
              <thead>
                <tr>
                  <th scope="col">Criterion</th>
                  <th scope="col">Frozen Limit</th>
                  <th scope="col">Equilibrium Limit</th>
                </tr>
              </thead>
              <tbody>
                {FROZEN_VS_EQUILIBRIUM_COMPARISON.map((row) => (
                  <tr key={row.aspect}>
                    <td style={{ fontWeight: 500 }}>{row.aspect}</td>
                    <td style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>{row.frozen}</td>
                    <td style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>{row.equilibrium}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <EquationCard equation={EQUATION_CATALOG.find((e) => e.id === 'diatomic-vibration')!} compact />
        </div>
      )}
    </div>
  );
}
