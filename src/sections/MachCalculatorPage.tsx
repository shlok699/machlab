import { useMemo, useState } from 'react';
import {
  EARTH_REFERENCE_LIST,
  EQUATION_CATALOG,
  GAS_PRESETS,
  US76,
  computeAtmosphere,
  convertAltitude,
  distanceFromM,
  distanceToM,
  evaluateMachState,
  evaluateVelocityState,
  formatDurationHuman,
  formatScientific,
  temperatureFromK,
  temperatureToK,
  timeFromS,
  timeToS,
  velocityFromMS,
  velocityToMS,
  type AltitudeBasis,
  type AltitudeUnit,
  type DistanceUnit,
  type EarthReferenceId,
  type TemperatureUnit,
  type TimeUnit,
  type VelocityUnit,
} from '../physics';
import { EquationCard } from '../components/EquationCard';
import { WarningList } from '../components/WarningBanner';

interface MachCalculatorPageProps {
  sharedMach: number;
  onSharedMachChange: (m: number) => void;
  sharedAltitudeM: number;
  onSharedAltitudeMChange: (z: number) => void;
}

const VELOCITY_UNITS: VelocityUnit[] = ['m/s', 'km/h', 'mph', 'kn', 'ft/s', 'km/s'];

export function MachCalculatorPage({
  sharedMach,
  onSharedMachChange,
  sharedAltitudeM,
  onSharedAltitudeMChange,
}: MachCalculatorPageProps) {
  const [solveMode, setSolveMode] = useState<'mach-to-vel' | 'vel-to-mach'>('mach-to-vel');
  const [velocityInput, setVelocityInput] = useState(680.59);
  const [velocityUnit, setVelocityUnit] = useState<VelocityUnit>('m/s');

  const [mediumMode, setMediumMode] = useState<'us76' | 'custom-gas'>('us76');
  const [altitudeBasis, setAltitudeBasis] = useState<AltitudeBasis>('geometric');
  const [altitudeUnit, setAltitudeUnit] = useState<AltitudeUnit>('km');
  const [isaOffsetK, setIsaOffsetK] = useState(0);

  const [gasId, setGasId] = useState('dry-air');
  const [customTempVal, setCustomTempVal] = useState(288.15);
  const [customTempUnit, setCustomTempUnit] = useState<TemperatureUnit>('K');
  const [customGamma, setCustomGamma] = useState<number>(US76.GAMMA);
  const [customR, setCustomR] = useState<number>(US76.R_AIR);

  const [distanceVal, setDistanceVal] = useState(1000);
  const [distanceUnit, setDistanceUnit] = useState<DistanceUnit>('km');
  const [durationVal, setDurationVal] = useState(1);
  const [durationUnit, setDurationUnit] = useState<TimeUnit>('h');
  const [earthRefId, setEarthRefId] = useState<EarthReferenceId>('wgs84-equatorial');

  const displayAlt = convertAltitude(sharedAltitudeM, 'm', altitudeUnit);
  const distanceM = distanceToM(Math.max(0, distanceVal), distanceUnit);
  const durationS = timeToS(Math.max(0, durationVal), durationUnit);

  const atmosphere = useMemo(() => {
    if (mediumMode === 'custom-gas') {
      const T_K = temperatureToK(customTempVal, customTempUnit);
      const preset = GAS_PRESETS.find((g) => g.id === gasId);
      return computeAtmosphere({
        altitudeM: 0,
        custom: {
          temperatureK: T_K,
          gamma: customGamma,
          specificGasConstant: customR,
          pressurePa: US76.P0,
          label: preset ? `${preset.name} (${preset.formula})` : 'Custom Ideal Gas',
        },
      });
    }
    return computeAtmosphere({
      altitudeM: sharedAltitudeM,
      basis: altitudeBasis,
      isaTemperatureOffsetK: isaOffsetK,
    });
  }, [mediumMode, sharedAltitudeM, altitudeBasis, isaOffsetK, gasId, customTempVal, customTempUnit, customGamma, customR]);

  const result = useMemo(() => {
    if (!atmosphere.inValidRange || atmosphere.speedOfSoundMS === null) return null;
    if (solveMode === 'mach-to-vel') {
      return evaluateMachState(sharedMach, atmosphere, distanceM);
    }
    const vMS = velocityToMS(velocityInput, velocityUnit);
    return evaluateVelocityState(vMS, atmosphere, distanceM);
  }, [atmosphere, solveMode, sharedMach, velocityInput, velocityUnit, distanceM]);

  const handleGasPresetChange = (id: string) => {
    setGasId(id);
    const preset = GAS_PRESETS.find((g) => g.id === id);
    if (preset) {
      setCustomGamma(preset.gamma);
      setCustomR(preset.specificGasConstantJkgK);
      setCustomTempVal(Number(temperatureFromK(preset.referenceTempK, customTempUnit).toFixed(2)));
    }
  };

  const distanceInDurationM = result ? result.velocityMS * durationS : null;
  const machInputInvalid = solveMode === 'mach-to-vel' && (!Number.isFinite(sharedMach) || sharedMach < 0);
  const velInputInvalid = solveMode === 'vel-to-mach' && (!Number.isFinite(velocityInput) || velocityInput < 0);

  return (
    <div className="container page-section stack" style={{ gap: '2rem' }}>
      <header className="page-header" style={{ marginBlockEnd: 0 }}>
        <span className="eyebrow">02 · Primary Scientific Instrument</span>
        <h1 className="page-title" id="calculator-heading" tabIndex={-1}>
          Mach &amp; Speed-of-Sound Calculator
        </h1>
        <p className="page-lead">
          Solve <code>M = V / a</code> bidirectionally under U.S. Standard Atmosphere 1976
          conditions or custom calorically perfect ideal gases. Every unit conversion uses exact
          NIST SP 811 factors; every out-of-range input raises an explicit physical warning.
        </p>
      </header>

      <div className="split-layout split-layout--controls-left">
        {/* Input Controls Column */}
        <form
          className="panel stack"
          aria-labelledby="calculator-heading"
          onSubmit={(e) => e.preventDefault()}
        >
          <fieldset className="fieldset">
            <legend className="legend">Solve Mode</legend>
            <div className="radio-group">
              <label className="radio-option">
                <input
                  type="radio"
                  name="solve-mode"
                  checked={solveMode === 'mach-to-vel'}
                  onChange={() => setSolveMode('mach-to-vel')}
                />
                Mach → Velocity
              </label>
              <label className="radio-option">
                <input
                  type="radio"
                  name="solve-mode"
                  checked={solveMode === 'vel-to-mach'}
                  onChange={() => setSolveMode('vel-to-mach')}
                />
                Velocity → Mach
              </label>
            </div>
          </fieldset>

          {solveMode === 'mach-to-vel' ? (
            <div className="field">
              <label htmlFor="calc-mach-input" className="field-label">
                <span>Mach Number (M)</span>
                <span className="field-hint">Non-negative</span>
              </label>
              <input
                id="calc-mach-input"
                type="number"
                className="input"
                min="0"
                step="0.05"
                value={sharedMach}
                aria-invalid={machInputInvalid || undefined}
                onChange={(e) => onSharedMachChange(Number(e.target.value))}
              />
              <input
                aria-label="Mach number slider"
                className="range-input"
                type="range"
                min="0"
                max="12"
                step="0.05"
                value={Math.min(12, Math.max(0, sharedMach))}
                onChange={(e) => onSharedMachChange(Number(e.target.value))}
              />
            </div>
          ) : (
            <div className="field-row">
              <div className="field">
                <label htmlFor="calc-vel-input" className="field-label">Velocity (V)</label>
                <input
                  id="calc-vel-input"
                  type="number"
                  className="input"
                  min="0"
                  step="10"
                  value={velocityInput}
                  aria-invalid={velInputInvalid || undefined}
                  onChange={(e) => setVelocityInput(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label htmlFor="calc-vel-unit" className="field-label">Unit</label>
                <select
                  id="calc-vel-unit"
                  className="select"
                  value={velocityUnit}
                  onChange={(e) => setVelocityUnit(e.target.value as VelocityUnit)}
                >
                  {VELOCITY_UNITS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <fieldset className="fieldset">
            <legend className="legend">Atmospheric Medium</legend>
            <div className="radio-group" style={{ marginBlockEnd: '0.75rem' }}>
              <label className="radio-option">
                <input
                  type="radio"
                  name="medium-mode"
                  checked={mediumMode === 'us76'}
                  onChange={() => setMediumMode('us76')}
                />
                US Standard Atmosphere 1976
              </label>
              <label className="radio-option">
                <input
                  type="radio"
                  name="medium-mode"
                  checked={mediumMode === 'custom-gas'}
                  onChange={() => setMediumMode('custom-gas')}
                />
                Custom Ideal Gas
              </label>
            </div>

            {mediumMode === 'us76' ? (
              <div className="stack-sm">
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="calc-alt-input" className="field-label">Altitude</label>
                    <input
                      id="calc-alt-input"
                      type="number"
                      className="input"
                      step={altitudeUnit === 'km' ? '0.5' : '100'}
                      value={Number(displayAlt.toFixed(3))}
                      onChange={(e) =>
                        onSharedAltitudeMChange(convertAltitude(Number(e.target.value), altitudeUnit, 'm'))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="calc-alt-unit" className="field-label">Unit</label>
                    <select
                      id="calc-alt-unit"
                      className="select"
                      value={altitudeUnit}
                      onChange={(e) => setAltitudeUnit(e.target.value as AltitudeUnit)}
                    >
                      <option value="km">km</option>
                      <option value="m">m</option>
                      <option value="ft">ft</option>
                    </select>
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="calc-alt-basis" className="field-label">Altitude Basis</label>
                  <select
                    id="calc-alt-basis"
                    className="select"
                    value={altitudeBasis}
                    onChange={(e) => setAltitudeBasis(e.target.value as AltitudeBasis)}
                  >
                    <option value="geometric">Geometric Altitude (Z)</option>
                    <option value="geopotential">Geopotential Altitude (H)</option>
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="calc-isa-offset" className="field-label">
                    <span>ISA Temperature Offset (ΔT)</span>
                    <span className="mono" style={{ color: 'var(--accent-cyan)' }}>
                      {isaOffsetK >= 0 ? `+${isaOffsetK}` : isaOffsetK} K
                    </span>
                  </label>
                  <input
                    id="calc-isa-offset"
                    className="range-input"
                    type="range"
                    min="-50"
                    max="50"
                    step="1"
                    value={isaOffsetK}
                    onChange={(e) => setIsaOffsetK(Number(e.target.value))}
                  />
                </div>
              </div>
            ) : (
              <div className="stack-sm">
                <div className="field">
                  <label htmlFor="calc-gas-preset" className="field-label">Gas Preset (NIST WebBook)</label>
                  <select
                    id="calc-gas-preset"
                    className="select"
                    value={gasId}
                    onChange={(e) => handleGasPresetChange(e.target.value)}
                  >
                    {GAS_PRESETS.map((g) => (
                      <option key={g.id} value={g.id}>{g.name} ({g.formula})</option>
                    ))}
                  </select>
                </div>
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="calc-gas-temp" className="field-label">Temperature</label>
                    <input
                      id="calc-gas-temp"
                      type="number"
                      className="input"
                      step="5"
                      value={customTempVal}
                      onChange={(e) => setCustomTempVal(Number(e.target.value))}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="calc-gas-tunit" className="field-label">Scale</label>
                    <select
                      id="calc-gas-tunit"
                      className="select"
                      value={customTempUnit}
                      onChange={(e) => {
                        const nextUnit = e.target.value as TemperatureUnit;
                        const k = temperatureToK(customTempVal, customTempUnit);
                        setCustomTempUnit(nextUnit);
                        setCustomTempVal(Number(temperatureFromK(k, nextUnit).toFixed(2)));
                      }}
                    >
                      <option value="K">K</option>
                      <option value="C">°C</option>
                      <option value="F">°F</option>
                      <option value="R">°R</option>
                    </select>
                  </div>
                </div>
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="calc-gas-gamma" className="field-label">γ (cₚ/cᵥ)</label>
                    <input
                      id="calc-gas-gamma"
                      type="number"
                      className="input"
                      step="0.005"
                      value={Number(customGamma.toFixed(4))}
                      onChange={(e) => setCustomGamma(Number(e.target.value))}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="calc-gas-r" className="field-label">R (J/kg·K)</label>
                    <input
                      id="calc-gas-r"
                      type="number"
                      className="input"
                      step="1"
                      value={Number(customR.toFixed(2))}
                      onChange={(e) => setCustomR(Number(e.target.value))}
                    />
                  </div>
                </div>
                <span className="field-hint">
                  Uses fixed reference pressure P = 101,325 Pa for density (ρ), dynamic pressure (q),
                  and number density. Sound speed a = √(γRT) is independent of pressure for an ideal gas.
                </span>
              </div>
            )}
          </fieldset>

          <fieldset className="fieldset stack-sm">
            <legend className="legend">Kinematics &amp; Earth Reference</legend>
            <div className="field-row">
              <div className="field">
                <label htmlFor="calc-dist" className="field-label">Distance (d)</label>
                <input
                  id="calc-dist"
                  type="number"
                  className="input"
                  min="0"
                  value={distanceVal}
                  onChange={(e) => setDistanceVal(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label htmlFor="calc-dist-unit" className="field-label">Unit</label>
                <select
                  id="calc-dist-unit"
                  className="select"
                  value={distanceUnit}
                  onChange={(e) => setDistanceUnit(e.target.value as DistanceUnit)}
                >
                  <option value="m">m</option>
                  <option value="km">km</option>
                  <option value="mi">mi</option>
                  <option value="nmi">nmi</option>
                  <option value="ft">ft</option>
                </select>
              </div>
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="calc-dur" className="field-label">Duration (t)</label>
                <input
                  id="calc-dur"
                  type="number"
                  className="input"
                  min="0"
                  value={durationVal}
                  onChange={(e) => setDurationVal(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label htmlFor="calc-dur-unit" className="field-label">Unit</label>
                <select
                  id="calc-dur-unit"
                  className="select"
                  value={durationUnit}
                  onChange={(e) => setDurationUnit(e.target.value as TimeUnit)}
                >
                  <option value="s">s</option>
                  <option value="min">min</option>
                  <option value="h">h</option>
                  <option value="d">d</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="calc-earth-ref" className="field-label">Primary Earth Reference</label>
              <select
                id="calc-earth-ref"
                className="select"
                value={earthRefId}
                onChange={(e) => setEarthRefId(e.target.value as EarthReferenceId)}
              >
                {EARTH_REFERENCE_LIST.map((ref) => (
                  <option key={ref.id} value={ref.id}>
                    {ref.shortLabel} ({(ref.circumferenceM / 1000).toFixed(2)} km)
                  </option>
                ))}
              </select>
            </div>
          </fieldset>
        </form>

        {/* Results Column */}
        <div className="stack">
          <WarningList
            warnings={[
              ...(machInputInvalid
                ? [
                    {
                      code: 'NON_PHYSICAL_INPUT' as const,
                      severity: 'error' as const,
                      title: 'Invalid Mach Number',
                      message: 'Mach number must be a finite, non-negative real number (M ≥ 0).',
                    },
                  ]
                : []),
              ...(velInputInvalid
                ? [
                    {
                      code: 'NON_PHYSICAL_INPUT' as const,
                      severity: 'error' as const,
                      title: 'Invalid Velocity Input',
                      message: `Velocity must be a finite, non-negative real number (≥ 0 ${velocityUnit}).`,
                    },
                  ]
                : []),
              ...(result ? result.warnings : atmosphere.warnings),
            ]}
          />

          {result ? (
            <>
              <div className="panel stack">
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <h2 className="panel-title" style={{ marginBlockEnd: '0.15rem' }}>
                      Computed State · {atmosphere.layerName}
                    </h2>
                    <p className="field-hint">
                      {atmosphere.label}
                      {mediumMode === 'us76'
                        ? ` · Z = ${(atmosphere.geometricAltitudeM / 1000).toFixed(3)} km | H = ${(atmosphere.geopotentialAltitudeM / 1000).toFixed(3)} km′`
                        : ` · R = ${atmosphere.specificGasConstantJkgK.toFixed(2)} J/(kg·K), γ = ${atmosphere.gamma.toFixed(4)}`}
                    </p>
                  </div>
                  <span className={`status-tag status-tag--${result.regime.accentToken}`}>
                    {result.regime.label} ({result.regime.rangeLabel})
                  </span>
                </div>

                <div className="grid-metrics">
                  <div className="metric-box metric-box--accent-cyan">
                    <span className="metric-label">Mach Number</span>
                    <span className="metric-value">M {result.mach.toFixed(4)}</span>
                    <span className="metric-note">{result.regime.label}</span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-label">Speed of Sound (a)</span>
                    <span className="metric-value">
                      {result.speedOfSoundMS.toFixed(2)}
                      <span className="metric-unit">m/s</span>
                    </span>
                    <span className="metric-note">
                      T = {atmosphere.temperatureK?.toFixed(2)} K ({atmosphere.temperatureK !== null ? (atmosphere.temperatureK - 273.15).toFixed(1) : '—'} °C)
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-label">Mach Angle (μ)</span>
                    <span className="metric-value">
                      {result.machAngleDeg !== null ? `${result.machAngleDeg.toFixed(2)}°` : '—'}
                    </span>
                    <span className="metric-note">
                      {result.machAngleDeg !== null ? 'arcsin(1/M) weak-wave limit' : 'Defined strictly for M ≥ 1'}
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-label">Dynamic Pressure (q)</span>
                    <span className="metric-value">
                      {result.dynamicPressurePa !== null ? formatScientific(result.dynamicPressurePa / 1000, 4) : '—'}
                      {result.dynamicPressurePa !== null && <span className="metric-unit">kPa</span>}
                    </span>
                    <span className="metric-note">½ρV² · ρ = {formatScientific(atmosphere.densityKgM3, 4)} kg/m³</span>
                  </div>
                </div>

                {/* Multi-unit Velocity Matrix */}
                <div className="table-wrap">
                  <table className="sci-table">
                    <caption>Velocity Unit Conversions (NIST SP 811 Exact Definitions)</caption>
                    <thead>
                      <tr>
                        <th scope="col">m/s</th>
                        <th scope="col">km/h</th>
                        <th scope="col">mph</th>
                        <th scope="col">knots (kn)</th>
                        <th scope="col">ft/s</th>
                        <th scope="col">km/s</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        {VELOCITY_UNITS.map((u) => (
                          <td key={u} className="num" style={{ color: u === 'm/s' ? 'var(--accent-cyan)' : undefined }}>
                            {formatScientific(velocityFromMS(result.velocityMS, u), 6)}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Travel Time & Distance */}
                <div className="grid-metrics">
                  <div className="metric-box">
                    <span className="metric-label">Travel Time for {distanceVal} {distanceUnit}</span>
                    <span className="metric-value" style={{ fontSize: '1.25rem' }}>
                      {formatDurationHuman(result.travelTimeS)}
                    </span>
                    <span className="metric-note">
                      {result.travelTimeS !== null ? `${formatScientific(timeFromS(result.travelTimeS, durationUnit), 4)} ${durationUnit}` : 'Zero velocity'}
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-label">Distance in {durationVal} {durationUnit}</span>
                    <span className="metric-value" style={{ fontSize: '1.25rem' }}>
                      {distanceInDurationM !== null
                        ? `${distanceFromM(distanceInDurationM, distanceUnit).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${distanceUnit}`
                        : '—'}
                    </span>
                    <span className="metric-note">d = V · t (constant speed)</span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-label">Selected Earth Orbit Time</span>
                    <span className="metric-value" style={{ fontSize: '1.25rem' }}>
                      {formatDurationHuman(result.earthOrbitTimesS[earthRefId])}
                    </span>
                    <span className="metric-note">
                      {EARTH_REFERENCE_LIST.find((r) => r.id === earthRefId)?.shortLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Earth Circumference Comparison Matrix */}
              <div className="table-wrap">
                <table className="sci-table">
                  <caption>Earth Circumference Model Comparison at Current Velocity</caption>
                  <thead>
                    <tr>
                      <th scope="col">Reference Model</th>
                      <th scope="col" className="num">Circumference (km)</th>
                      <th scope="col" className="num">Time (h)</th>
                      <th scope="col" className="num">Formatted Duration</th>
                      <th scope="col">Basis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {EARTH_REFERENCE_LIST.map((ref) => {
                      const tS = result.earthOrbitTimesS[ref.id];
                      const active = ref.id === earthRefId;
                      return (
                        <tr key={ref.id} style={active ? { background: 'var(--accent-cyan-soft)' } : undefined}>
                          <td style={{ fontWeight: active ? 600 : 400 }}>{ref.label}</td>
                          <td className="num">{(ref.circumferenceM / 1000).toFixed(3)}</td>
                          <td className="num">{tS !== null ? (tS / 3600).toFixed(4) : '—'}</td>
                          <td className="num">{formatDurationHuman(tS)}</td>
                          <td className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{ref.reference}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Compressible Gas Dynamics Readout */}
              <div className="panel stack-sm">
                <h3 className="panel-title">Isentropic Stagnation &amp; Normal Shock Ratios (Ideal Gas, γ = {atmosphere.gamma.toFixed(3)})</h3>
                <p className="field-hint">
                  Calorically perfect, inviscid, adiabatic relations (NACA TR 1135). Over-predicts real temperatures above ~M 5.
                </p>
                <div className="grid-metrics">
                  <div className="metric-box">
                    <span className="metric-label">T₀ / T</span>
                    <span className="metric-value">{result.isentropic.temperatureRatio.toFixed(4)}</span>
                    <span className="metric-note">
                      T₀ = {result.isentropic.stagnationTemperatureK?.toFixed(1) ?? '—'} K
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-label">P₀ / P</span>
                    <span className="metric-value">{formatScientific(result.isentropic.pressureRatio, 4)}</span>
                    <span className="metric-note">
                      P₀ = {result.isentropic.stagnationPressurePa !== null ? `${formatScientific(result.isentropic.stagnationPressurePa / 1000, 4)} kPa` : '—'}
                    </span>
                  </div>
                  <div className="metric-box">
                    <span className="metric-label">ρ₀ / ρ</span>
                    <span className="metric-value">{formatScientific(result.isentropic.densityRatio, 4)}</span>
                    <span className="metric-note">Isentropic density ratio</span>
                  </div>
                  {result.normalShock && (
                    <>
                      <div className="metric-box metric-box--accent-coral">
                        <span className="metric-label">Post-Shock M₂</span>
                        <span className="metric-value">{result.normalShock.downstreamMach.toFixed(4)}</span>
                        <span className="metric-note">Rankine-Hugoniot M₁ ≥ 1</span>
                      </div>
                      <div className="metric-box metric-box--accent-coral">
                        <span className="metric-label">Shock P₂ / P₁</span>
                        <span className="metric-value">{formatScientific(result.normalShock.pressureRatioP2P1, 4)}</span>
                        <span className="metric-note">T₂/T₁ = {result.normalShock.temperatureRatioT2T1.toFixed(3)}</span>
                      </div>
                      <div className="metric-box">
                        <span className="metric-label">Total P₀₂ / P₀₁</span>
                        <span className="metric-value">{result.normalShock.totalPressureRatioP02P01.toFixed(4)}</span>
                        <span className="metric-note">Entropy pressure recovery</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="panel">
              <p style={{ color: 'var(--ink-secondary)' }}>
                No valid aerodynamic state could be evaluated for the current inputs. Review the
                error banner above and adjust Mach number (M ≥ 0), velocity (≥ 0), altitude (−5 km
                to 86 km geometric for US76), or gas parameters.
              </p>
            </div>
          )}

          {/* Equation Inspection */}
          <div className="stack-sm">
            <h2 style={{ fontSize: '1.15rem' }}>Governing Equations Used</h2>
            <EquationCard equation={EQUATION_CATALOG[0]} compact />
            <EquationCard equation={EQUATION_CATALOG[1]} compact />
          </div>
        </div>
      </div>
    </div>
  );
}
