import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EARTH_REFERENCES,
  ILLUSTRATIVE_ROUTES,
  classifyFlightRegime,
  computeAtmosphere,
  evaluateMachState,
  formatDurationHuman,
  greatCircleDistanceSphericalM,
  machAngleDeg,
  velocityFromMS,
  type ComparisonEntryInput,
  type DistanceUnit,
  type VelocityUnit,
} from '../physics';
import { Fallback2DMach, Fallback2DNotice } from '../components/Fallback2D';
import { IconPause, IconPlay, IconReset } from '../components/Icons';
import { SpeedComparisonViz } from '../components/SpeedComparisonViz';
import type { EarthTrajectoryMode, EarthTravelScene } from '../three/earthTravelScene';
import type { MachCameraPreset, MachWaveScene } from '../three/machWaveScene';
import { detectWebGLSupport, prefersReducedMotion } from '../three/webglSupport';

interface Lab3DPageProps {
  sharedMach: number;
  onSharedMachChange: (m: number) => void;
  sharedAltitudeM: number;
  onSharedAltitudeMChange: (z: number) => void;
  comparisonEntries: ComparisonEntryInput[];
  velocityUnit: VelocityUnit;
  distanceUnit: DistanceUnit;
}

type LabTab = 'mach-wave' | 'earth-travel' | 'speed-race';

export function Lab3DPage({
  sharedMach,
  onSharedMachChange,
  sharedAltitudeM,
  onSharedAltitudeMChange,
  comparisonEntries,
  velocityUnit,
  distanceUnit,
}: Lab3DPageProps) {
  const [activeTab, setActiveTab] = useState<LabTab>('mach-wave');
  const [webglStatus] = useState(() => detectWebGLSupport());
  const [waveContextLost, setWaveContextLost] = useState(false);
  const [earthContextLost, setEarthContextLost] = useState(false);

  // Lab A: Mach Wave controls
  const [wavePaused, setWavePaused] = useState(() => prefersReducedMotion());
  const [waveSpeed, setWaveSpeed] = useState(1.0);
  const [showWavelets, setShowWavelets] = useState(true);
  const [showCone, setShowCone] = useState(true);
  const waveMountRef = useRef<HTMLDivElement | null>(null);
  const waveSceneRef = useRef<MachWaveScene | null>(null);

  // Lab C: Earth Travel controls
  const [routeId, setRouteId] = useState<string>('equator');
  const [earthPlaying, setEarthPlaying] = useState(() => !prefersReducedMotion());
  const [earthProgress, setEarthProgress] = useState(0.18);
  const [earthTimeScale, setEarthTimeScale] = useState(2400);
  const [showRings, setShowRings] = useState(true);
  const earthMountRef = useRef<HTMLDivElement | null>(null);
  const earthSceneRef = useRef<EarthTravelScene | null>(null);

  const atmo = useMemo(
    () => computeAtmosphere({ altitudeM: sharedAltitudeM, basis: 'geometric' }),
    [sharedAltitudeM],
  );
  const machState = useMemo(() => evaluateMachState(sharedMach, atmo), [sharedMach, atmo]);
  const regime = classifyFlightRegime(sharedMach);
  const muDeg = machAngleDeg(sharedMach);

  const selectedRouteDef = useMemo(() => {
    if (routeId === 'equator') {
      return {
        label: 'WGS-84 Equator Loop',
        distanceM: EARTH_REFERENCES['wgs84-equatorial'].circumferenceM,
        mode: { kind: 'equator' } as EarthTrajectoryMode,
        note: 'Exact WGS-84 equatorial circumference (2πa = 40,075.017 km).',
      };
    }
    if (routeId === 'meridian') {
      return {
        label: 'WGS-84 Meridional Polar Loop',
        distanceM: EARTH_REFERENCES['wgs84-meridional'].circumferenceM,
        mode: { kind: 'meridian' } as EarthTrajectoryMode,
        note: 'Exact WGS-84 polar ellipse via AGM elliptic integral (40,007.863 km).',
      };
    }
    const r = ILLUSTRATIVE_ROUTES.find((item) => item.id === routeId) ?? ILLUSTRATIVE_ROUTES[0];
    return {
      label: r.label,
      distanceM: greatCircleDistanceSphericalM(
        r.origin.latDeg,
        r.origin.lonDeg,
        r.destination.latDeg,
        r.destination.lonDeg,
      ),
      mode: {
        kind: 'route',
        origin: { latDeg: r.origin.latDeg, lonDeg: r.origin.lonDeg },
        destination: { latDeg: r.destination.latDeg, lonDeg: r.destination.lonDeg },
      } as EarthTrajectoryMode,
      note: r.note,
    };
  }, [routeId]);

  const routeDurationS =
    machState && machState.velocityMS > 0
      ? selectedRouteDef.distanceM / machState.velocityMS
      : null;

  const latestWaveOptsRef = useRef({
    mach: sharedMach,
    paused: wavePaused,
    animationSpeed: waveSpeed,
    showWavelets,
    showCone,
  });

  useEffect(() => {
    const next = {
      mach: sharedMach,
      paused: wavePaused,
      animationSpeed: waveSpeed,
      showWavelets,
      showCone,
    };
    latestWaveOptsRef.current = next;
    waveSceneRef.current?.updateOptions(next);
  }, [sharedMach, wavePaused, waveSpeed, showWavelets, showCone]);

  // Mount Lab A scene lazily when active
  useEffect(() => {
    if (activeTab !== 'mach-wave' || !webglStatus.supported || !waveMountRef.current) return;
    let cancelled = false;
    let created: MachWaveScene | null = null;
    const container = waveMountRef.current;

    void import('../three/machWaveScene').then(({ MachWaveScene: SceneCtor }) => {
      if (cancelled || !container) return;
      created = new SceneCtor(container, {
        ...latestWaveOptsRef.current,
        onContextLost: () => setWaveContextLost(true),
        onContextRestored: () => setWaveContextLost(false),
      });
      waveSceneRef.current = created;
      created.updateOptions(latestWaveOptsRef.current);
    });

    return () => {
      cancelled = true;
      created?.dispose();
      waveSceneRef.current = null;
    };
  }, [activeTab, webglStatus.supported]);

  const latestEarthOptsRef = useRef({
    mode: selectedRouteDef.mode,
    progress: earthProgress,
    paused: !earthPlaying,
    showReferenceRings: showRings,
  });

  useEffect(() => {
    const next = {
      mode: selectedRouteDef.mode,
      progress: earthProgress,
      paused: !earthPlaying,
      showReferenceRings: showRings,
    };
    latestEarthOptsRef.current = next;
    earthSceneRef.current?.updateOptions(next);
  }, [selectedRouteDef.mode, earthProgress, earthPlaying, showRings]);

  // Mount Lab C scene lazily when active
  useEffect(() => {
    if (activeTab !== 'earth-travel' || !webglStatus.supported || !earthMountRef.current) return;
    let cancelled = false;
    let created: EarthTravelScene | null = null;
    const container = earthMountRef.current;

    void import('../three/earthTravelScene').then(({ EarthTravelScene: SceneCtor }) => {
      if (cancelled || !container) return;
      created = new SceneCtor(container, {
        ...latestEarthOptsRef.current,
        onContextLost: () => setEarthContextLost(true),
        onContextRestored: () => setEarthContextLost(false),
      });
      earthSceneRef.current = created;
      created.updateOptions(latestEarthOptsRef.current);
    });

    return () => {
      cancelled = true;
      created?.dispose();
      earthSceneRef.current = null;
    };
  }, [activeTab, webglStatus.supported]);

  // Advance globe trajectory strictly by physics travel time
  useEffect(() => {
    if (activeTab !== 'earth-travel' || !earthPlaying || !routeDurationS || routeDurationS <= 0) {
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const fracDelta = (dt * earthTimeScale) / routeDurationS;
      setEarthProgress((prev) => (prev + fracDelta) % 1.0);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [activeTab, earthPlaying, earthTimeScale, routeDurationS]);

  const setCam = (preset: MachCameraPreset) => waveSceneRef.current?.setCameraPreset(preset);

  return (
    <div className="container page-section stack" style={{ gap: '1.5rem' }}>
      <header className="page-header" style={{ marginBlockEnd: 0 }}>
        <span className="eyebrow">05 · Three.js Interactive Visualization Laboratory</span>
        <h1 className="page-title" id="lab-heading" tabIndex={-1}>
          3D Scientific Demonstration Suites
        </h1>
        <p className="page-lead">
          Switch between acoustic Mach cone geometry, global WGS-84 great-circle trajectories, and
          synchronized multi-Mach race comparisons. Every scene explicitly distinguishes mathematical
          geometry from full CFD simulations.
        </p>
      </header>

      <div
        role="tablist"
        aria-label="3D Laboratory Experiments"
        className="tablist"
        onKeyDown={(e) => {
          const order: LabTab[] = ['mach-wave', 'earth-travel', 'speed-race'];
          const ids: Record<LabTab, string> = {
            'mach-wave': 'tab-mach-wave',
            'earth-travel': 'tab-earth-travel',
            'speed-race': 'tab-speed-race',
          };
          const idx = order.indexOf(activeTab);
          let nextIdx = -1;
          if (e.key === 'ArrowRight') nextIdx = (idx + 1) % order.length;
          else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + order.length) % order.length;
          else if (e.key === 'Home') nextIdx = 0;
          else if (e.key === 'End') nextIdx = order.length - 1;
          if (nextIdx >= 0) {
            e.preventDefault();
            const nextTab = order[nextIdx];
            if (nextTab === 'mach-wave') setWaveContextLost(false);
            if (nextTab === 'earth-travel') setEarthContextLost(false);
            setActiveTab(nextTab);
            document.getElementById(ids[nextTab])?.focus();
          }
        }}
      >
        <button
          type="button"
          role="tab"
          id="tab-mach-wave"
          aria-selected={activeTab === 'mach-wave'}
          aria-controls="panel-mach-wave"
          tabIndex={activeTab === 'mach-wave' ? 0 : -1}
          className="tab-btn"
          onClick={() => {
            setWaveContextLost(false);
            setActiveTab('mach-wave');
          }}
        >
          A · Mach Wave Laboratory
        </button>
        <button
          type="button"
          role="tab"
          id="tab-earth-travel"
          aria-selected={activeTab === 'earth-travel'}
          aria-controls="panel-earth-travel"
          tabIndex={activeTab === 'earth-travel' ? 0 : -1}
          className="tab-btn"
          onClick={() => {
            setEarthContextLost(false);
            setActiveTab('earth-travel');
          }}
        >
          C · Earth Travel Simulator
        </button>
        <button
          type="button"
          role="tab"
          id="tab-speed-race"
          aria-selected={activeTab === 'speed-race'}
          aria-controls="panel-speed-race"
          tabIndex={activeTab === 'speed-race' ? 0 : -1}
          className="tab-btn"
          onClick={() => setActiveTab('speed-race')}
        >
          D · Speed Comparison Visualizer
        </button>
      </div>

      {/* Lab A: Mach Wave Laboratory */}
      {activeTab === 'mach-wave' && (
        <div role="tabpanel" id="panel-mach-wave" aria-labelledby="tab-mach-wave" className="split-layout split-layout--stage-wide">
          <div className="webgl-shell webgl-shell--tall">
            {webglStatus.supported ? (
              <>
                <div ref={waveMountRef} className="webgl-mount" role="img" aria-label="3D interactive Mach cone and spherical acoustic wavelets" />
                {waveContextLost && (
                  <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', background: 'rgba(5,8,15,0.88)', padding: '1.5rem', textAlign: 'center', color: 'var(--ink-secondary)' }}>
                    <strong style={{ color: 'var(--ink-primary)' }}>WebGL context lost</strong>
                    <span style={{ fontSize: 'var(--text-sm)' }}>Waiting for GPU context restoration. Numerical readouts remain live.</span>
                  </div>
                )}
              </>
            ) : (
              <Fallback2DMach mach={sharedMach} paused={wavePaused} reason={webglStatus.reason} />
            )}
            <div className="webgl-hud-overlay">
              <span>M = {sharedMach.toFixed(2)} · {regime.label}</span>
              <span>μ = arcsin(1/M) = {muDeg !== null ? `${muDeg.toFixed(2)}°` : 'N/A (M < 1)'}</span>
              <span style={{ color: 'var(--accent-cyan)' }}>
                V = {machState ? `${velocityFromMS(machState.velocityMS, 'm/s').toFixed(1)} m/s` : '—'} @ {(sharedAltitudeM / 1000).toFixed(1)} km
              </span>
            </div>
            <div className="webgl-caption-bar">
              <span>Linearized acoustic wavelets (x = −M·r). Real finite-body bow shocks have β &gt; μ.</span>
              <span>Drag to orbit · Scroll to zoom</span>
            </div>
          </div>

          <div className="panel stack">
            <h2 className="panel-title">Wave Propagation Controls</h2>

            <div className="field">
              <label htmlFor="lab-mach-slider" className="field-label">
                <span>Mach Number</span>
                <span className="mono" style={{ color: 'var(--accent-cyan)' }}>M {sharedMach.toFixed(2)}</span>
              </label>
              <input
                id="lab-mach-slider"
                className="range-input"
                type="range"
                min="0"
                max="8"
                step="0.05"
                value={sharedMach}
                onChange={(e) => onSharedMachChange(Number(e.target.value))}
              />
            </div>

            <div className="row-wrap" style={{ gap: '0.35rem' }}>
              {[0.5, 0.85, 1.0, 1.5, 2.0, 3.5, 5.0].map((m) => (
                <button
                  key={m}
                  type="button"
                  className="btn btn--chip"
                  aria-pressed={Math.abs(sharedMach - m) < 0.03}
                  onClick={() => onSharedMachChange(m)}
                >
                  M {m}
                </button>
              ))}
            </div>

            <div className="row-wrap">
              <button type="button" className="btn btn--primary btn--sm" onClick={() => setWavePaused((p) => !p)}>
                {wavePaused ? <IconPlay /> : <IconPause />}
                {wavePaused ? 'Resume' : 'Pause'}
              </button>
              <label className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                Speed:
                <input
                  aria-label="Wave animation speed"
                  type="range"
                  min="0.25"
                  max="2.5"
                  step="0.25"
                  value={waveSpeed}
                  onChange={(e) => setWaveSpeed(Number(e.target.value))}
                  style={{ inlineSize: '90px', accentColor: 'var(--accent-cyan)' }}
                />
                {waveSpeed.toFixed(2)}×
              </label>
            </div>

            <fieldset className="fieldset">
              <legend className="legend">Viewing Angles</legend>
              <div className="row-wrap" style={{ gap: '0.4rem' }}>
                {(['iso', 'side', 'top', 'front'] as MachCameraPreset[]).map((p) => (
                  <button key={p} type="button" className="btn btn--chip" onClick={() => setCam(p)}>
                    {p === 'iso' ? 'Isometric' : p === 'side' ? 'Side Profile' : p === 'top' ? 'Top Plan' : 'Head-On'}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="fieldset stack-sm">
              <legend className="legend">Layers</legend>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                <input type="checkbox" checked={showWavelets} onChange={(e) => setShowWavelets(e.target.checked)} style={{ accentColor: 'var(--accent-cyan)' }} />
                Show spherical acoustic wavelets
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
                <input type="checkbox" checked={showCone} onChange={(e) => setShowCone(e.target.checked)} style={{ accentColor: 'var(--accent-cyan)' }} />
                Show Mach cone envelope / sonic plane
              </label>
            </fieldset>

            <p className="field-hint">
              {regime.physicalNotes} Note: Visualization illustrates weak acoustic disturbances; not
              a Navier-Stokes / Euler CFD solution.
            </p>
          </div>
        </div>
      )}

      {/* Lab C: Earth Travel Simulator */}
      {activeTab === 'earth-travel' && (
        <div role="tabpanel" id="panel-earth-travel" aria-labelledby="tab-earth-travel" className="split-layout split-layout--stage-wide">
          <div className="webgl-shell webgl-shell--tall">
            {webglStatus.supported ? (
              <>
                <div ref={earthMountRef} className="webgl-mount" role="img" aria-label="3D Earth Travel Simulator globe" />
                {earthContextLost && (
                  <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', background: 'rgba(5,8,15,0.88)', padding: '1.5rem', textAlign: 'center', color: 'var(--ink-secondary)' }}>
                    <strong style={{ color: 'var(--ink-primary)' }}>WebGL context lost</strong>
                    <span style={{ fontSize: 'var(--text-sm)' }}>Waiting for GPU context restoration. Distance and elapsed time metrics remain live.</span>
                  </div>
                )}
              </>
            ) : (
              <Fallback2DNotice
                title="WebGL Unavailable — Kinematic Metrics Active"
                description="Use the trajectory controls on the right to inspect exact WGS-84 circumference and great-circle travel durations."
              />
            )}
            <div className="webgl-hud-overlay">
              <span>{selectedRouteDef.label}</span>
              <span>d = {(selectedRouteDef.distanceM / 1000).toFixed(1)} km · t_total = {formatDurationHuman(routeDurationS)}</span>
              <span style={{ color: 'var(--accent-coral)' }}>
                Elapsed: {routeDurationS !== null ? formatDurationHuman(earthProgress * routeDurationS) : '—'} ({(earthProgress * 100).toFixed(1)}%)
              </span>
            </div>
            <div className="webgl-caption-bar">
              <span>Cyan ring: WGS-84 Equator · Amber ring: Meridional Polar Ellipse · Illustrative constant-speed arc</span>
            </div>
          </div>

          <div className="panel stack">
            <h2 className="panel-title">Trajectory Controls</h2>

            <div className="field">
              <label htmlFor="earth-route" className="field-label">Illustrative Trajectory</label>
              <select
                id="earth-route"
                className="select"
                value={routeId}
                onChange={(e) => {
                  setEarthProgress(0);
                  setRouteId(e.target.value);
                }}
              >
                <option value="equator">WGS-84 Equator Loop (40,075.0 km)</option>
                <option value="meridian">WGS-84 Meridional Loop (40,007.9 km)</option>
                {ILLUSTRATIVE_ROUTES.map((r) => (
                  <option key={r.id} value={r.id}>{r.label}</option>
                ))}
              </select>
              <span className="field-hint">{selectedRouteDef.note}</span>
            </div>

            <div className="field-row">
              <div className="field">
                <label htmlFor="earth-mach" className="field-label">Mach Number</label>
                <input
                  id="earth-mach"
                  type="number"
                  className="input"
                  min="0.1"
                  max="25"
                  step="0.2"
                  value={sharedMach}
                  onChange={(e) => onSharedMachChange(Math.max(0.05, Number(e.target.value)))}
                />
              </div>
              <div className="field">
                <label htmlFor="earth-alt" className="field-label">Altitude (km)</label>
                <input
                  id="earth-alt"
                  type="number"
                  className="input"
                  min="0"
                  max="86"
                  step="1"
                  value={Number((sharedAltitudeM / 1000).toFixed(1))}
                  onChange={(e) => onSharedAltitudeMChange(Number(e.target.value) * 1000)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="earth-prog" className="field-label">
                <span>Scrub Trajectory Progress</span>
                <span className="mono">{(earthProgress * 100).toFixed(1)}%</span>
              </label>
              <input
                id="earth-prog"
                className="range-input"
                type="range"
                min="0"
                max="1"
                step="0.005"
                value={earthProgress}
                onChange={(e) => setEarthProgress(Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label htmlFor="earth-timescale" className="field-label">
                <span>Simulation Time Compression</span>
                <span className="mono" style={{ color: 'var(--accent-cyan)' }}>{earthTimeScale}×</span>
              </label>
              <input
                id="earth-timescale"
                className="range-input"
                type="range"
                min="200"
                max="12000"
                step="200"
                value={earthTimeScale}
                onChange={(e) => setEarthTimeScale(Number(e.target.value))}
              />
            </div>

            <div className="row-wrap">
              <button type="button" className="btn btn--primary btn--sm" onClick={() => setEarthPlaying((p) => !p)}>
                {earthPlaying ? <IconPause /> : <IconPlay />}
                {earthPlaying ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="btn btn--sm" onClick={() => setEarthProgress(0)}>
                <IconReset />
                Restart
              </button>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
              <input type="checkbox" checked={showRings} onChange={(e) => setShowRings(e.target.checked)} style={{ accentColor: 'var(--accent-cyan)' }} />
              Show equatorial &amp; meridional reference rings
            </label>

            <p className="field-hint">
              Illustrative trajectory only: ignores Earth rotation, wind fields, fuel/range limits,
              Coriolis effects, sonic boom corridors, and orbital mechanics.
            </p>
          </div>
        </div>
      )}

      {/* Lab D: Speed Comparison Visualizer */}
      {activeTab === 'speed-race' && (
        <div role="tabpanel" id="panel-speed-race" aria-labelledby="tab-speed-race">
          <SpeedComparisonViz
            entries={comparisonEntries}
            altitudeM={sharedAltitudeM}
            velocityUnit={velocityUnit}
            distanceUnit={distanceUnit}
          />
        </div>
      )}
    </div>
  );
}
