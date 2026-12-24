import { useMemo, useState } from 'react';
import {
  BENCHMARK_PRESETS,
  EARTH_REFERENCE_LIST,
  distanceFromM,
  distanceToM,
  evaluateComparisonSet,
  formatDurationHuman,
  formatScientific,
  timeFromS,
  type ComparisonEntryInput,
  type DistanceUnit,
  type EarthReferenceId,
  type TimeUnit,
  type VelocityUnit,
} from '../physics';
import { HorizontalBarChart } from '../components/ScientificChart';
import { WarningList } from '../components/WarningBanner';

interface ComparisonStudioPageProps {
  entries: ComparisonEntryInput[];
  onEntriesChange: (next: ComparisonEntryInput[]) => void;
  sharedAltitudeM: number;
  onSharedAltitudeMChange: (z: number) => void;
  velocityUnit: VelocityUnit;
  onVelocityUnitChange: (u: VelocityUnit) => void;
  distanceUnit: DistanceUnit;
  onDistanceUnitChange: (u: DistanceUnit) => void;
}

const PALETTE = ['#38bdf8', '#fb7185', '#f59e0b', '#34d399', '#e2e8f0', '#60a5fa', '#fb923c', '#2dd4bf'];

export function ComparisonStudioPage({
  entries,
  onEntriesChange,
  sharedAltitudeM,
  onSharedAltitudeMChange,
  velocityUnit,
  onVelocityUnitChange,
  distanceUnit,
  onDistanceUnitChange,
}: ComparisonStudioPageProps) {
  const [isaOffsetK, setIsaOffsetK] = useState(0);
  const [timeUnit, setTimeUnit] = useState<TimeUnit>('min');
  const [distanceVal, setDistanceVal] = useState(1000);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [earthRefId, setEarthRefId] = useState<EarthReferenceId>('wgs84-equatorial');
  const [baselineId, setBaselineId] = useState<string>(entries[0]?.id ?? '');

  const distanceM = distanceToM(Math.max(0, distanceVal), distanceUnit);
  const durationS = Math.max(0, durationMinutes) * 60;

  const comparison = useMemo(
    () =>
      evaluateComparisonSet({
        entries,
        sharedAtmosphere: {
          altitudeM: sharedAltitudeM,
          basis: 'geometric',
          isaTemperatureOffsetK: isaOffsetK,
        },
        velocityUnit,
        distanceM,
        durationS,
        earthReferenceId: earthRefId,
        baselineEntryId: baselineId,
      }),
    [entries, sharedAltitudeM, isaOffsetK, velocityUnit, distanceM, durationS, earthRefId, baselineId],
  );

  const addEntry = () => {
    const idx = entries.length;
    const nextMach = Number(((entries[entries.length - 1]?.mach ?? 1) + 0.5).toFixed(2));
    const id = `entry-${Date.now()}-${idx}`;
    onEntriesChange([
      ...entries,
      {
        id,
        label: `Custom Mach ${nextMach}`,
        mach: nextMach,
        colorToken: PALETTE[idx % PALETTE.length],
        altitudeOverrideM: null,
      },
    ]);
  };

  const removeEntry = (id: string) => {
    if (entries.length <= 1) return;
    onEntriesChange(entries.filter((e) => e.id !== id));
    if (baselineId === id) {
      setBaselineId(entries.find((e) => e.id !== id)?.id ?? '');
    }
  };

  const updateEntry = (id: string, patch: Partial<ComparisonEntryInput>) => {
    onEntriesChange(entries.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const loadBenchmarks = () => {
    const mapped: ComparisonEntryInput[] = BENCHMARK_PRESETS.map((p, i) => ({
      id: `bench-${p.id}`,
      label: p.label,
      mach: p.mach,
      colorToken: PALETTE[i % PALETTE.length],
      altitudeOverrideM: p.altitudeM,
    }));
    onEntriesChange(mapped);
    setBaselineId(mapped[1].id);
  };

  const validRows = comparison.rows.filter((r) => r.result !== null);
  const combinedWarnings = useMemo(() => {
    const all = [...comparison.sharedAtmosphereState.warnings];
    for (const row of validRows) {
      if (row.result) all.push(...row.result.warnings);
    }
    return all;
  }, [comparison.sharedAtmosphereState.warnings, validRows]);

  return (
    <div className="container page-section stack" style={{ gap: '1.75rem' }}>
      <header className="page-header" style={{ marginBlockEnd: 0 }}>
        <span className="eyebrow">03 · Synchronized Multi-Mach Analysis</span>
        <h1 className="page-title" id="compare-heading" tabIndex={-1}>
          Mach Comparison Studio
        </h1>
        <p className="page-lead">
          Compare multiple Mach speeds side-by-side using the same underlying US76 physics engine.
          Optionally override individual altitudes to see how stratospheric cooling alters true
          airspeed, distance coverage, and Earth circumnavigation time.
        </p>
      </header>

      {/* Shared Studio Controls */}
      <div className="panel stack">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h2 className="panel-title" style={{ marginBlockEnd: 0 }}>Shared Environment &amp; Units</h2>
          <div className="row-wrap">
            <button type="button" className="btn btn--sm" onClick={loadBenchmarks}>
              Load Aerospace Benchmarks
            </button>
            <button type="button" className="btn btn--primary btn--sm" onClick={addEntry}>
              + Add Mach Entry
            </button>
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="cmp-alt" className="field-label">Shared Altitude (km Z)</label>
            <input
              id="cmp-alt"
              type="number"
              className="input"
              step="0.5"
              value={Number((sharedAltitudeM / 1000).toFixed(2))}
              onChange={(e) => onSharedAltitudeMChange(Number(e.target.value) * 1000)}
            />
          </div>
          <div className="field">
            <label htmlFor="cmp-isa" className="field-label">ISA Offset (ΔT K)</label>
            <input
              id="cmp-isa"
              type="number"
              className="input"
              step="5"
              min="-50"
              max="50"
              value={isaOffsetK}
              onChange={(e) => setIsaOffsetK(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label htmlFor="cmp-vunit" className="field-label">Velocity Unit</label>
            <select
              id="cmp-vunit"
              className="select"
              value={velocityUnit}
              onChange={(e) => onVelocityUnitChange(e.target.value as VelocityUnit)}
            >
              <option value="m/s">m/s</option>
              <option value="km/h">km/h</option>
              <option value="mph">mph</option>
              <option value="kn">knots (kn)</option>
              <option value="ft/s">ft/s</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="cmp-dunit" className="field-label">Distance Unit</label>
            <select
              id="cmp-dunit"
              className="select"
              value={distanceUnit}
              onChange={(e) => onDistanceUnitChange(e.target.value as DistanceUnit)}
            >
              <option value="m">metres (m)</option>
              <option value="km">kilometres (km)</option>
              <option value="mi">miles (mi)</option>
              <option value="nmi">nautical miles (nmi)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="cmp-tunit" className="field-label">Time Unit</label>
            <select
              id="cmp-tunit"
              className="select"
              value={timeUnit}
              onChange={(e) => setTimeUnit(e.target.value as TimeUnit)}
            >
              <option value="s">seconds (s)</option>
              <option value="min">minutes (min)</option>
              <option value="h">hours (h)</option>
            </select>
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="cmp-dist" className="field-label">Target Distance ({distanceUnit})</label>
            <input
              id="cmp-dist"
              type="number"
              className="input"
              min="0"
              value={distanceVal}
              onChange={(e) => setDistanceVal(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label htmlFor="cmp-dur" className="field-label">Elapsed Duration (min)</label>
            <input
              id="cmp-dur"
              type="number"
              className="input"
              min="0"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label htmlFor="cmp-earth" className="field-label">Earth Circumference Ref</label>
            <select
              id="cmp-earth"
              className="select"
              value={earthRefId}
              onChange={(e) => setEarthRefId(e.target.value as EarthReferenceId)}
            >
              {EARTH_REFERENCE_LIST.map((r) => (
                <option key={r.id} value={r.id}>{r.shortLabel}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="cmp-base" className="field-label">Ratio Baseline Entry</label>
            <select
              id="cmp-base"
              className="select"
              value={baselineId}
              onChange={(e) => setBaselineId(e.target.value)}
            >
              {entries.map((e) => (
                <option key={e.id} value={e.id}>{e.label} (M {e.mach})</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Editable Entries & Synchronized Table */}
      <div className="table-wrap">
        <table className="sci-table">
          <caption>Interactive Mach Comparison Matrix · Shared a = {comparison.sharedAtmosphereState.speedOfSoundMS?.toFixed(2) ?? '—'} m/s</caption>
          <thead>
            <tr>
              <th scope="col">Entry Label</th>
              <th scope="col">Mach</th>
              <th scope="col">Alt Override (km)</th>
              <th scope="col" className="num">Speed ({velocityUnit})</th>
              <th scope="col" className="num">Ratio vs Base</th>
              <th scope="col" className="num">Time ({timeUnit})</th>
              <th scope="col" className="num">Dist in {durationMinutes}m ({distanceUnit})</th>
              <th scope="col" className="num">Earth Orbit</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {comparison.rows.map((row) => (
              <tr key={row.input.id}>
                <td>
                  <div className="row-wrap" style={{ gap: '0.45rem', flexWrap: 'nowrap' }}>
                    <span style={{ display: 'inline-block', inlineSize: '10px', blockSize: '10px', borderRadius: '2px', background: row.input.colorToken, flexShrink: 0 }} />
                    <input
                      id={`cmp-label-${row.input.id}`}
                      name={`label-${row.input.id}`}
                      aria-label={`Label for entry ${row.input.label}`}
                      type="text"
                      className="input"
                      style={{ minBlockSize: '36px', minInlineSize: '140px', fontFamily: 'var(--font-body)' }}
                      value={row.input.label}
                      onChange={(e) => updateEntry(row.input.id, { label: e.target.value })}
                    />
                  </div>
                </td>
                <td>
                  <input
                    id={`cmp-mach-${row.input.id}`}
                    name={`mach-${row.input.id}`}
                    aria-label={`Mach number for ${row.input.label}`}
                    type="number"
                    className="input"
                    style={{ minBlockSize: '36px', inlineSize: '88px' }}
                    min="0"
                    step="0.1"
                    value={row.input.mach}
                    onChange={(e) => updateEntry(row.input.id, { mach: Number(e.target.value) })}
                  />
                </td>
                <td>
                  <input
                    id={`cmp-alt-${row.input.id}`}
                    name={`alt-${row.input.id}`}
                    aria-label={`Altitude override in km for ${row.input.label}`}
                    type="number"
                    className="input"
                    style={{ minBlockSize: '36px', inlineSize: '112px' }}
                    placeholder="shared"
                    step="1"
                    value={row.input.altitudeOverrideM !== null ? Number((row.input.altitudeOverrideM / 1000).toFixed(2)) : ''}
                    onChange={(e) =>
                      updateEntry(row.input.id, {
                        altitudeOverrideM: e.target.value === '' ? null : Number(e.target.value) * 1000,
                      })
                    }
                  />
                </td>
                <td className="num" style={{ color: row.error ? 'var(--accent-coral)' : 'var(--accent-cyan)', fontWeight: 500 }}>
                  {row.error
                    ? 'Invalid'
                    : row.speedDisplay !== null
                      ? formatScientific(row.speedDisplay, 5)
                      : '—'}
                </td>
                <td className="num">
                  {row.relativeToBaselineSpeed !== null ? `${row.relativeToBaselineSpeed.toFixed(2)}×` : '—'}
                </td>
                <td className="num">
                  {row.timeForDistanceS !== null ? formatScientific(timeFromS(row.timeForDistanceS, timeUnit), 4) : '—'}
                </td>
                <td className="num">
                  {row.distanceForDurationM !== null
                    ? formatScientific(distanceFromM(row.distanceForDurationM, distanceUnit), 5)
                    : '—'}
                </td>
                <td className="num">
                  {formatDurationHuman(row.earthCircumferenceTimeS)}
                </td>
                <td>
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    disabled={entries.length <= 1}
                    aria-label={`Remove ${row.input.label}`}
                    onClick={() => removeEntry(row.input.id)}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Synchronized Scientific Comparison Graphs */}
      {validRows.length > 0 && (
        <div className="grid-charts">
          <HorizontalBarChart
            title="True Velocity Comparison"
            unitLabel={velocityUnit}
            bars={validRows.map((r) => ({
              id: r.input.id,
              label: r.input.label,
              subLabel: `M ${r.input.mach.toFixed(2)}${r.input.altitudeOverrideM !== null ? ` @ ${(r.input.altitudeOverrideM / 1000).toFixed(1)}km` : ''}`,
              value: r.speedDisplay ?? 0,
              color: r.input.colorToken,
            }))}
            formatValue={(v) => `${v.toLocaleString('en-US', { maximumFractionDigits: 1 })} ${velocityUnit}`}
          />
          <HorizontalBarChart
            title={`Travel Time for ${distanceVal.toLocaleString('en-US')} ${distanceUnit}`}
            unitLabel={timeUnit}
            bars={validRows
              .filter((r) => r.timeForDistanceS !== null)
              .map((r) => ({
                id: r.input.id,
                label: r.input.label,
                subLabel: formatDurationHuman(r.timeForDistanceS),
                value: timeFromS(r.timeForDistanceS!, timeUnit),
                color: r.input.colorToken,
              }))}
            formatValue={(v) => `${v.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${timeUnit}`}
          />
        </div>
      )}

      {/* Explicit Assumptions & Active Warnings beside Results */}
      <WarningList warnings={combinedWarnings} />
      <p className="field-hint">
        Assumptions: Constant true airspeed relative to calm ambient air; US76 standard atmosphere
        with optional fixed-pressure ISA±ΔT offset; calorically perfect dry air (γ = 1.400); no
        acceleration, climb/descent, winds, fuel stops, or Coriolis/Earth rotation adjustment.
      </p>
    </div>
  );
}
