import { useMemo } from 'react';
import {
  CODATA_SI,
  DRY_AIR_COMPOSITION,
  EQUATION_CATALOG,
  PUBLISHED_VALIDATION_CASES,
  SCIENTIFIC_REFERENCES,
  SOLVER_STATUS_MATRIX,
  US76,
  computeAtmosphere,
  estimateThermallyPerfectAirGamma,
  type SolverIntegrationStatus,
} from '../physics';
import { EquationCard } from '../components/EquationCard';

function statusBadge(status: SolverIntegrationStatus) {
  switch (status) {
    case 'integrated':
      return <span className="status-tag status-tag--emerald">1 · Integrated &amp; Executable</span>;
    case 'external-backend':
      return <span className="status-tag status-tag--amber">2 · External Backend / Tool</span>;
    case 'reference-only':
      return <span className="status-tag status-tag--cyan">3 · Reference-Only</span>;
    case 'planned':
      return <span className="status-tag status-tag--slate">4 · Planned</span>;
  }
}

export function ReferenceLibraryPage() {
  // Run live in-browser verification against NASA-TM-X-74335 checkpoints
  const liveBenchmarks = useMemo(
    () =>
      PUBLISHED_VALIDATION_CASES.map((cp) => {
        const computed = computeAtmosphere({ altitudeM: cp.altitudeZ_M, basis: 'geometric' });
        const pErrPct =
          computed.pressurePa !== null
            ? ((computed.pressurePa - cp.expectedP_Pa) / cp.expectedP_Pa) * 100
            : null;
        const aErrPct =
          computed.speedOfSoundMS !== null
            ? ((computed.speedOfSoundMS - cp.expectedA_MS) / cp.expectedA_MS) * 100
            : null;
        return { cp, computed, pErrPct, aErrPct };
      }),
    [],
  );

  // Build constant vs thermally-perfect γ(T) comparison curve points for inline SVG
  const gammaCurve = useMemo(() => {
    const pts: { T: number; gamma: number }[] = [];
    for (let T = 200; T <= 2000; T += 50) {
      pts.push({ T, gamma: estimateThermallyPerfectAirGamma(T) });
    }
    return pts;
  }, []);

  const W = 540;
  const H = 220;
  const padL = 56;
  const padR = 24;
  const padT = 20;
  const padB = 38;
  const sx = (T: number) => padL + ((T - 200) / 1800) * (W - padL - padR);
  const sy = (g: number) => padT + (H - padT - padB) - ((g - 1.28) / 0.14) * (H - padT - padB);

  return (
    <div className="container page-section stack" style={{ gap: '2.5rem' }}>
      <header className="page-header" style={{ marginBlockEnd: 0 }}>
        <span className="eyebrow">06 · Methodology, Validation &amp; Reference Library</span>
        <h1 className="page-title" id="reference-heading" tabIndex={-1}>
          Scientific Documentation &amp; Transparency
        </h1>
        <p className="page-lead">
          Complete audit trail of every governing equation, thermodynamic assumption, constant,
          validity limit, live benchmark error, primary reference, and solver integration status.
        </p>
      </header>

      {/* Honest 4-Tier Solver Status Matrix */}
      <section className="stack-sm">
        <h2 style={{ fontSize: '1.35rem' }}>Advanced Solver Integration Status</h2>
        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
          NASA CEA, NASA FUN3D, SU2, and DSMC are never misrepresented as integrated browser
          solvers. Only MACHLAB Physics Engine v1.0 executes directly inside this page.
        </p>
        <div className="table-wrap">
          <table className="sci-table">
            <caption>4-Tier Solver Availability Ledger</caption>
            <thead>
              <tr>
                <th scope="col">Solver / Model</th>
                <th scope="col">Status Tier</th>
                <th scope="col">Scope</th>
                <th scope="col">Limitations</th>
              </tr>
            </thead>
            <tbody>
              {SOLVER_STATUS_MATRIX.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{s.name}</div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>{s.organization} · {s.category}</div>
                  </td>
                  <td>{statusBadge(s.status)}</td>
                  <td style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>{s.scope}</td>
                  <td style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>{s.limitations}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Live Validation Benchmark Matrix */}
      <section className="stack-sm">
        <h2 style={{ fontSize: '1.35rem' }}>Live In-Browser Validation vs NASA-TM-X-74335</h2>
        <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
          Evaluated live on page load by executing <code>computeAtmosphere()</code> against
          published U.S. Standard Atmosphere 1976 checkpoint values.
        </p>
        <div className="table-wrap">
          <table className="sci-table">
            <caption>Independent Reference Checkpoints (US76)</caption>
            <thead>
              <tr>
                <th scope="col">Checkpoint</th>
                <th scope="col" className="num">Z (km)</th>
                <th scope="col" className="num">Pub. T (K)</th>
                <th scope="col" className="num">Comp. T (K)</th>
                <th scope="col" className="num">Pub. P (Pa)</th>
                <th scope="col" className="num">P Δ%</th>
                <th scope="col" className="num">Pub. a (m/s)</th>
                <th scope="col" className="num">a Δ%</th>
              </tr>
            </thead>
            <tbody>
              {liveBenchmarks.map(({ cp, computed, pErrPct, aErrPct }) => (
                <tr key={cp.name}>
                  <td>
                    <div style={{ fontWeight: 500 }}>{cp.name}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{cp.source}</div>
                  </td>
                  <td className="num">{(cp.altitudeZ_M / 1000).toFixed(2)}</td>
                  <td className="num">{cp.expectedT_K.toFixed(2)}</td>
                  <td className="num">{computed.temperatureK?.toFixed(2) ?? '—'}</td>
                  <td className="num">{cp.expectedP_Pa >= 100 ? cp.expectedP_Pa.toFixed(2) : cp.expectedP_Pa.toFixed(4)}</td>
                  <td className="num" style={{ color: 'var(--accent-emerald)' }}>
                    {pErrPct !== null ? `${pErrPct >= 0 ? '+' : ''}${pErrPct.toFixed(4)}%` : '—'}
                  </td>
                  <td className="num">{cp.expectedA_MS.toFixed(3)}</td>
                  <td className="num" style={{ color: 'var(--accent-emerald)' }}>
                    {aErrPct !== null ? `${aErrPct >= 0 ? '+' : ''}${aErrPct.toFixed(4)}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Conceptual Distinctions + Live γ(T) Divergence Plot */}
      <section className="stack-sm">
        <h2 style={{ fontSize: '1.35rem' }}>Critical Physical Distinctions</h2>
        <div className="grid-cards">
          <article className="panel stack-sm">
            <h3 className="panel-title">Frozen vs. Equilibrium Sound Speed</h3>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
              At high temperatures (&gt; 600–800 K), acoustic perturbations couple with vibrational
              relaxation and chemistry. <strong>Frozen-vibration sound speed</strong> keeps both
              composition and vibration fixed (<code>γ_f = 1.400</code>);{' '}
              <strong>vibrationally relaxed fixed-composition</strong> equilibrates vibration only
              (<code>γ_vib(T) ≤ γ_f</code> — illustrative in the Flow Lab);{' '}
              <strong>chemical-equilibrium sound speed</strong> (
              <code>a_eq² = (∂p/∂ρ)|s,eq</code>) requires an actual equilibrium thermochemistry
              calculation (external NASA CEA / Cantera required; not computed in MACHLAB).
            </p>
          </article>
          <article className="panel stack-sm">
            <h3 className="panel-title">Ideal-Gas vs. Real-Gas Models</h3>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
              Calorically perfect dry air treats <code>γ = 1.400</code> as constant. Real air
              deviates via vibrational excitation (~600–2,000 K), O₂/N₂ dissociation (&gt; 2,000 K),
              ionization (&gt; 8,000 K), intermolecular forces at very high pressure, and humidity.
            </p>
          </article>
          <article className="panel stack-sm">
            <h3 className="panel-title">Geometric vs. Geopotential Altitude</h3>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
              Geometric altitude <code>Z</code> is physical tape-measure distance above MSL.
              Geopotential altitude <code>H = r₀Z / (r₀ + Z)</code> scales height by inverse-square
              gravity so hydrostatic integration uses constant <code>g₀</code>. At 86 km geometric,
              they differ by <strong>1.148 km</strong>.
            </p>
          </article>
          <article className="panel stack-sm">
            <h3 className="panel-title">Mathematical Viz vs. Flight Reality</h3>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
              The 3D Mach cone displays exact linearized acoustic wavelet envelopes
              (<code>μ = arcsin(1/M)</code>). Real supersonic vehicles produce finite-strength bow
              shocks (<code>β &gt; μ</code>), viscous boundary layers, sonic boom ground footprints,
              and wind/thermal flight envelopes.
            </p>
          </article>
        </div>

        <figure className="chart-figure">
          <div className="panel">
            <div className="row-wrap" style={{ justifyContent: 'space-between', marginBlockEnd: '0.45rem' }}>
              <h3 style={{ fontSize: '1rem' }}>Frozen-Vibration γ_f vs. Vibrationally Relaxed γ_vib(T)</h3>
              <span className="status-tag status-tag--amber">Illustrative (Fixed Comp.)</span>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Comparison of frozen-vibration gamma 1.4 versus temperature-dependent vibrationally relaxed fixed-composition harmonic-oscillator gamma from 200 K to 2000 K" style={{ inlineSize: '100%', maxInlineSize: '680px', blockSize: 'auto', background: 'rgba(5,8,15,0.55)', borderRadius: '6px' }}>
              <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#475e7d" />
              <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#475e7d" />
              {/* Constant gamma = 1.4 reference */}
              <line x1={sx(200)} y1={sy(1.4)} x2={sx(2000)} y2={sy(1.4)} stroke="#38bdf8" strokeDasharray="6 4" strokeWidth="2" />
              <text x={W - padR - 6} y={sy(1.4) - 6} textAnchor="end" fill="#7dd3fc" fontSize="10.5" fontFamily="IBM Plex Mono, monospace">Frozen-vibration γ_f = 1.400</text>
              {/* Vibrationally relaxed fixed-composition rigid-rotor harmonic oscillator */}
              <polyline
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.4"
                points={gammaCurve.map((p) => `${sx(p.T).toFixed(1)},${sy(p.gamma).toFixed(1)}`).join(' ')}
              />
              <text x={W - padR - 6} y={sy(gammaCurve[gammaCurve.length - 1].gamma) - 8} textAnchor="end" fill="#fcd34d" fontSize="10.5" fontFamily="IBM Plex Mono, monospace">Vib. relaxed γ_vib(T)</text>
              {[200, 600, 1000, 1400, 1800, 2000].map((T) => (
                <text key={T} x={sx(T)} y={H - padB + 16} textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">{T} K</text>
              ))}
              {[1.3, 1.35, 1.4].map((g) => (
                <text key={g} x={padL - 8} y={sy(g) + 4} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="IBM Plex Mono, monospace">{g.toFixed(2)}</text>
              ))}
            </svg>
          </div>
          <figcaption className="chart-figcaption">
            Simplified textbook rigid-rotor harmonic-oscillator estimate (78.8% N₂ with θᵥ = 3,393 K,
            21.2% O₂ with θᵥ = 2,256 K; fixed composition). Distinct from frozen vibration and NOT
            chemical equilibrium / NASA CEA output.
          </figcaption>
        </figure>
      </section>

      {/* Complete Equations Catalog */}
      <section className="stack-sm">
        <h2 style={{ fontSize: '1.35rem' }}>Governing Equations &amp; Assumptions Catalog</h2>
        <div className="stack">
          {EQUATION_CATALOG.map((eq) => (
            <EquationCard key={eq.id} equation={eq} />
          ))}
        </div>
      </section>

      {/* Constants & Composition Tables */}
      <section className="split-layout split-layout--equal">
        <div className="table-wrap">
          <table className="sci-table">
            <caption>Adopted Physical Constants (US76 vs 2019 SI CODATA)</caption>
            <thead>
              <tr>
                <th scope="col">Constant</th>
                <th scope="col" className="num">Value</th>
                <th scope="col">Unit / Note</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>R* (US76 Table 2)</td>
                <td className="num">{US76.R_STAR}</td>
                <td className="mono">J/(mol·K) — table match</td>
              </tr>
              <tr>
                <td>R (CODATA 2019 SI)</td>
                <td className="num">{CODATA_SI.MOLAR_GAS_R.toFixed(8)}</td>
                <td className="mono">J/(mol·K) — +17.15 ppm</td>
              </tr>
              <tr>
                <td>M₀ (dry air, C-12 scale)</td>
                <td className="num">{US76.M0}</td>
                <td className="mono">kg/mol</td>
              </tr>
              <tr>
                <td>R_air = R* / M₀</td>
                <td className="num">{US76.R_AIR.toFixed(6)}</td>
                <td className="mono">J/(kg·K)</td>
              </tr>
              <tr>
                <td>g₀ (standard gravity)</td>
                <td className="num">{US76.G0}</td>
                <td className="mono">m/s² (exact)</td>
              </tr>
              <tr>
                <td>r₀ (US76 effective radius)</td>
                <td className="num">{US76.R0_EARTH_EFF.toLocaleString('en-US')}</td>
                <td className="mono">m (45°32′33″ N)</td>
              </tr>
              <tr>
                <td>Sutherland S / β</td>
                <td className="num">{US76.SUTHERLAND_S} / {US76.SUTHERLAND_BETA.toExponential(3)}</td>
                <td className="mono">K / kg/(m·s·K½)</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="table-wrap">
          <table className="sci-table">
            <caption>US76 Table 3 — Sea-Level Dry-Air Composition</caption>
            <thead>
              <tr>
                <th scope="col">Species</th>
                <th scope="col">Formula</th>
                <th scope="col" className="num">Mole Fraction</th>
                <th scope="col" className="num">M (kg/kmol)</th>
              </tr>
            </thead>
            <tbody>
              {DRY_AIR_COMPOSITION.map((sp) => (
                <tr key={sp.formula}>
                  <td>{sp.species}</td>
                  <td className="mono">{sp.formula}</td>
                  <td className="num">{sp.moleFraction.toFixed(6)}</td>
                  <td className="num">{sp.molarMassKgKmol.toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Primary References */}
      <section className="stack-sm">
        <h2 style={{ fontSize: '1.35rem' }}>Primary Scientific References</h2>
        <div className="grid-cards">
          {SCIENTIFIC_REFERENCES.map((ref) => (
            <article key={ref.id} className="panel stack-sm">
              <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                <span className="status-tag status-tag--cyan">{ref.shortCode}</span>
                <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{ref.year}</span>
              </div>
              <h3 style={{ fontSize: '0.98rem' }}>{ref.title}</h3>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                {ref.authors} — {ref.publication}
              </p>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>{ref.scope}</p>
              <a href={ref.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 'var(--text-xs)', marginBlockStart: 'auto' }}>
                View primary reference →
              </a>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
