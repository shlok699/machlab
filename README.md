<div align="center">

<img src="docs/assets/machlab-hero.jpg" alt="MACHLAB conceptual supersonic Mach-cone and acoustic wavelet visualization" width="100%" />

<sub><em>Illustrative aerospace visualization — conceptual Mach-cone geometry, not a CFD flow-field simulation.</em></sub>

<br /><br />

# MACHLAB

### **THE PHYSICS OF EXTREME SPEED.**

An interactive aerospace physics laboratory exploring compressible flow, atmospheric physics, thermodynamics, and Mach-speed phenomena through scientific computation and real-time 3D visualization.

<br />

<p>
  <a href="https://machlab-rho.vercel.app"><img src="https://img.shields.io/badge/Live_Laboratory-machlab--rho.vercel.app-0ea5e9?style=flat-square&logo=vercel&logoColor=white" alt="Live Laboratory" /></a>
  <a href="https://github.com/shlok699/machlab"><img src="https://img.shields.io/badge/Repository-shlok699%2Fmachlab-0b1220?style=flat-square&logo=github&logoColor=38bdf8" alt="GitHub Repository" /></a>
  <a href="docs/SCIENTIFIC_METHODOLOGY.md"><img src="https://img.shields.io/badge/Methodology-Scientific_Ledger-1e293b?style=flat-square&logoColor=38bdf8" alt="Scientific Methodology" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/React-19.3-0b1220?style=flat-square&logo=react&logoColor=38bdf8" alt="React 19.3" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-0b1220?style=flat-square&logo=typescript&logoColor=38bdf8" alt="TypeScript 6.0" />
  <img src="https://img.shields.io/badge/Three.js-0.188-0b1220?style=flat-square&logo=threedotjs&logoColor=38bdf8" alt="Three.js 0.188" />
  <img src="https://img.shields.io/badge/Vite-8.4-0b1220?style=flat-square&logo=vite&logoColor=38bdf8" alt="Vite 8.4" />
  <img src="https://img.shields.io/badge/Vitest-5.1-0b1220?style=flat-square&logo=vitest&logoColor=38bdf8" alt="Vitest 5.1" />
</p>

**[Launch Live Lab](https://machlab-rho.vercel.app)** &nbsp;·&nbsp; **[Explore Methodology](docs/SCIENTIFIC_METHODOLOGY.md)** &nbsp;·&nbsp; **[Source Repository](https://github.com/shlok699/machlab)**

</div>

---

## Contents

- [Overview](#overview)
- [Implemented Capabilities](#implemented-capabilities)
- [Engineering the Physics](#engineering-the-physics)
- [Solver and Model Integration Status](#solver-and-model-integration-status)
- [Architecture](#architecture)
- [Validation and Testing](#validation-and-testing)
- [Published References](#published-references)
- [Known Limitations](#known-limitations)
- [Installation and Local Development](#installation-and-local-development)
- [Deployment](#deployment)

---

## Overview

Mach number is not a fixed speed—it is a dimensionless ratio governed by local atmospheric thermodynamics (`M = V / a`). MACHLAB pairs a standalone, zero-DOM TypeScript physics engine (`src/physics/`) with interactive 2D analytical plots and Three.js WebGL scenes so engineers, researchers, and students can inspect governing equations, test validity limits, and compare compressible-flow regimes directly in the browser.

All numerical computation executes client-side with zero external runtime API dependencies and offline Natural Earth 110 m coastline data bundled via `world-atlas`. No backend server, CFD cluster, or third-party solver is called or simulated.

---

## Implemented Capabilities

### Interactive Overview and 3D Laboratories

<img src="docs/assets/app-overview.png" alt="MACHLAB Overview screen showing live WebGL Mach-cone wireframe at Mach 2.00" width="100%" />

<sub><em>Live application capture — Overview route (<code>#overview</code>) displaying the Three.js linearized acoustic wavelet envelope and Mach cone (<code>μ = 30.00°</code> at <code>M = 2.00</code>).</em></sub>

| Module | Route | Capabilities |
|---|---|---|
| **Mach Calculator** | `#calculator` | Computes `M = V / a`, `V = M · a`, local speed of sound `a = √(γRT)`, Mach wave angle `μ = arcsin(1/M)`, isentropic stagnation ratios, Rankine–Hugoniot normal-shock jumps, and exact NIST SP 811 conversions (`m/s`, `km/h`, `mph`, `knots`, `ft/s`). Supports geometric/geopotential altitude, ISA `±ΔT` offset, and NIST ideal-gas presets. |
| **Comparison Studio** | `#compare` | Side-by-side multi-Mach comparison with add/remove/edit entries, preset benchmarks, shared atmospheric conditions, selectable velocity/time/distance units, simultaneous speed/distance/travel-time outputs, and explicit WGS-84 Earth circumnavigation references. |
| **Atmospheric Explorer** | `#atmosphere` | Interactive 3D WGS-84 Earth with U.S. Standard Atmosphere 1976 layer shells (`−5 km` to `86 km` geometric; `84.852 km′` geopotential), true-scale vs. `28×` exaggerated display toggle, vertical `T`, `P`, `ρ`, `a` profile charts, `±ΔT` deviation comparison, and explicit extrapolation blocking above `86 km`. |
| **3D Mach Wave Lab** | `#lab` (Lab A) | Orbitable Three.js acoustic wavelet propagation (`x = −M·r`) and supersonic Mach cone comparing subsonic, transonic, and supersonic envelopes. Automatically degrades to an exact Canvas 2D fallback when WebGL is unavailable or context is lost. |
| **Earth Travel Simulator** | `#lab` (Lab C) | WGS-84 globe featuring equatorial and meridional rings, adjustable speed/animation rate, great-circle illustrative trajectories (Haversine on IUGG mean radius `R₁`), and explicit circumference comparison tables. |
| **Speed Comparison Visualizer** | `#lab` (Lab D) | Synchronized multi-Mach representations paired with live numerical telemetry and adjustable playback speed. |
| **Scientific Reference Library** | `#reference` | Complete equation catalog with variables, assumptions, validity bounds, live US76 published-checkpoint error residuals, US76 vs. CODATA 2019 SI constants table, primary citations, and 4-tier solver status matrix. |

<br />

### Atmospheric Explorer (`#atmosphere`)

<img src="docs/assets/app-atmosphere.png" alt="MACHLAB Atmospheric Explorer showing 3D WGS-84 Earth with US76 concentric atmospheric shells" width="100%" />

<sub><em>Live application capture — 3D Atmospheric Explorer (Lab B) with offline Natural Earth coastlines, geopotential/geometric probe readout (<code>Z = 11.02 km</code>, <code>H = 11.00 km′</code>), and explicit shell-exaggeration disclosure.</em></sub>

<br />

### Compressible Flow Laboratory (`#flow`)

The Flow Lab provides four analytical tabs backed directly by `src/physics/compressibleFlow.ts` and `src/physics/thermodynamics.ts`:

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/assets/app-flow-oblique.png" alt="MACHLAB Oblique Shock analytical 2D contour field at Mach 2.00 and 12 degree wedge deflection" width="100%" />
      <p><strong>Oblique Shocks (<code>θ–β–M</code>)</strong><br /><sub>Weak and strong shock branches, golden-section <code>θ_max</code> solver, interactive <code>θ–β–M</code> curve, P/P₁ and T/T₁ piecewise 2D contours, optional lazy-loaded 3D wedge, and explicit detached bow-shock flagging when <code>θ &gt; θ_max</code> (schematic curve only; not CFD).</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/assets/app-flow-expansion.png" alt="MACHLAB centered Prandtl-Meyer expansion fan pressure contour with exact local characteristic rays" width="100%" />
      <p><strong>Prandtl–Meyer Expansion</strong><br /><sub>Centered simple-wave P/P₁ and T/T₁ contours built from exact local left-running <code>C⁺</code> characteristics: <code>ν(f) = ν₁ + fθ</code>, <code>M(f) = ν⁻¹(ν(f), γ)</code>, <code>μ(f) = arcsin(1/M(f))</code>, and <code>α(f) = μ(f) − fθ</code>. Includes vacuum-limit and root-bracketing guards.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/assets/app-flow-nozzle.png" alt="MACHLAB de Laval nozzle cutaway with normal shock plane and unsmoothed split axial profile curves" width="100%" />
      <p><strong>de Laval Nozzle Flow &amp; Choking</strong><br /><sub>Quasi-1D choking, critical ratios, mass flow <code>ṁ*</code>, and all regimes—including explicit <code>choked-shock-at-exit</code> handling when <code>|P_b − P_e,ns| ≤ 10⁻⁹·P₀</code>. Inserts paired pre-/post-shock stations so <code>M(x)</code>, <code>P/P₀</code>, and <code>T/T₀</code> render without smoothing across the jump.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/assets/app-flow-thermo.png" alt="MACHLAB Thermodynamics tab comparing frozen-vibration gamma 1.400 with vibrationally relaxed binary N2/O2 gamma of T" width="100%" />
      <p><strong>Real Gas &amp; Thermodynamics</strong><br /><sub>Separates US76 constant-<code>γ</code> dry air, frozen-vibration binary N₂/O₂ (<code>γ_f = 1.4</code>, <code>R_mix</code>), an illustrative vibrationally relaxed fixed-composition harmonic-oscillator curve (<code>γ_vib(T)</code>), and chemical equilibrium (external solver required; no values fabricated).</sub></p>
    </td>
  </tr>
</table>

<sub><em>All four panels above are unmodified captures from the running Phase 9.1.1 production build.</em></sub>

---

## Engineering the Physics

Every calculation is isolated inside `src/physics/` with zero React, DOM, or Three.js dependencies.

| Physical Model | Core Equations | Key Assumptions & Validity Bounds | Primary Standard |
|---|---|---|---|
| **U.S. Standard Atmosphere 1976** | `H = r₀Z / (r₀ + Z)`<br />Hydrostatic layer integration on geopotential `H`<br />Sutherland dynamic viscosity | Homosphere `0–86 km` geometric (`84.852 km′` geopotential); Table 8 `M/M₀` molecular-weight departure across `80–86 km`. Below MSL extended linearly to `−5 km` with info notice. **Extrapolation blocked outside `[−5, 86] km`.** | NASA-TM-X-74335 (1976) |
| **WGS-84 Geodesy** | `C_eq = 2πa`<br />`C_mer = 4a · E(e²)` (AGM to `1e-15`) | Defining ellipsoid `a = 6,378,137.0 m`, `1/f = 298.257223563`. Distinguishes equatorial, meridional, IUGG mean (`R₁`), authalic (`R₂`), and `6,371 km` spherical approximations. Route arcs use Haversine on `R₁`. | NGA.STND.0036 (2014) |
| **Ideal-Gas Acoustics** | `M = V / a`, `a = √(γ · R_specific · T_M)`<br />`μ = arcsin(1/M)` (`M ≥ 1`) | Infinitesimal isentropic acoustic disturbances in a calorically perfect dry ideal gas (`γ = 1.400`, `R_air = R* / M₀ = 287.0531 J/(kg·K)`). Humidity and real-gas effects neglected. | NASA-TM-X-74335; NACA TR 1135 |
| **Isentropic Flow Relations** | `T₀/T = 1 + ((γ−1)/2)M²`<br />`P₀/P = (T₀/T)^(γ/(γ−1))` | Steady, adiabatic, reversible (inviscid), calorically perfect ideal-gas flow (`γ > 1`, `M ≥ 0`). | NACA TR 1135 (1953) |
| **Normal Shocks (Rankine–Hugoniot)** | `M₂² = (1 + ((γ−1)/2)M₁²) / (γM₁² − (γ−1)/2)`<br />Exact `P₂/P₁`, `ρ₂/ρ₁`, `T₂/T₁`, `P₀₂/P₀₁` | Infinitesimally thin planar stationary shock; calorically perfect ideal gas (`M₁ ≥ 1`). | NACA TR 1135 (1953) |
| **Oblique Shocks (`θ–β–M`)** | `tan θ = 2 cot β · (M₁² sin²β − 1) / (M₁²(γ + cos 2β) + 2)`<br />Normal jump across `M_n1 = M₁ sin β` | Sharp infinite wedge, steady inviscid flow, `0 ≤ θ ≤ θ_max(M₁, γ)`. Detached bow shocks (`θ > θ_max`) return `attached: false` without fabricating a wave angle. | NACA TR 1135; Anderson MCF (2021) |
| **Prandtl–Meyer Expansion** | `ν(M) = √((γ+1)/(γ−1))·atan(√(((γ−1)/(γ+1))(M²−1))) − atan(√(M²−1))`<br />`α(f) = μ(f) − fθ` | Continuous isentropic 2D supersonic turn around a sharp convex corner (`M₁ ≥ 1`, `ν₂ < ν_max`). Inverse solver reports `BRACKET_FAILED` when `M > 10,000` (`ν_max − ν(10⁴) ≈ 0.02865°` for `γ = 1.4`). | NACA TR 1135; Anderson MCF (2021) |
| **Area–Mach & de Laval Nozzle** | `A/A* = (1/M)·[(2/(γ+1))(1 + ((γ−1)/2)M²)]^((γ+1)/(2(γ−1)))`<br />`ṁ* = A*·P₀·Γ(γ) / √(R·T₀)` | Quasi-1D duct flow (`A/A* ≥ 1`). Inverse root search reports `BRACKET_FAILED` above `M = 10,000` (`A/A*(10⁴) ≈ 4.6296 × 10¹⁷` for `γ = 1.4`). Displayed wall shape `A/A* = 1 + (A_e/A* − 1)(x/L)²` is a **schematic parabolic contour**; solver outputs depend strictly on `A/A*`. | NACA TR 1135; Anderson MCF (2021) |
| **Thermodynamic Modeling** | `M_mix = Σ yᵢMᵢ`, `R_mix = R / M_mix`<br />`c_v(T)/R_mix = 5/2 + Σ yᵢ(θ_v,i/T)² e^(θ_v,i/T)/(e^(θ_v,i/T) − 1)²` | Strictly separates four representations: US76 CP air (`R_air = 287.05 J/(kg·K)`), frozen-vibration binary N₂/O₂ (`γ_f = 1.4`, `R_mix = 288.11 J/(kg·K)`), illustrative vibrationally relaxed fixed-composition harmonic oscillator (`γ_vib(T)`), and chemical equilibrium (`a_eq² = (∂p/∂ρ)|_{s,eq}`, **external-only**, no universal inequality assumed against `a_v` or `a_f`). | Anderson (2019); NIST WebBook |

> **Modeling Disclosure:** Current compressible-flow solvers assume **steady, inviscid, adiabatic, calorically perfect ideal-gas flow** (constant `γ`). They do not model viscous boundary layers, shock–boundary-layer interaction, Fanno friction, Rayleigh heat addition, 3D geometry aerodynamics, anharmonicity, chemical dissociation (`> 2,000 K`), ionization (`> 8,000 K`), or atmospheric humidity. Constants in `src/physics/constants.ts` retain US76 `R* = 8.31432 J/(mol·K)` for table reproduction alongside 2019 SI CODATA `R = 8.31446261815324 J/(mol·K)` (`+17.153 ppm`). The binary N₂/O₂ mixture (`78.8% N₂`, `21.2% O₂`) omits `~0.934% Ar` and trace `CO₂`, shifting `R_mix` by `+0.369%` (`+0.185%` in sound speed at identical `γ` and `T`) relative to US76 dry air.

---

## Solver and Model Integration Status

MACHLAB labels solver availability strictly across four tiers. Research codes and empirical upper-atmosphere models are **never** represented as integrated unless actually executable and tested.

| Solver / Model | Organization | Status | Executed in Browser? | Scope / Notes |
|---|---|---|---|---|
| **MACHLAB Physics Engine v1.1.1** | MACHLAB (TypeScript) | `1 · Integrated & Executable` | Yes | US76 homosphere (`−5` to `86 km`), ideal-gas acoustics, isentropic stagnation, normal/oblique shocks, exact-characteristic Prandtl–Meyer fan, quasi-1D de Laval nozzle (incl. `choked-shock-at-exit`), binary N₂/O₂ harmonic-oscillator comparison, WGS-84 AGM geodesy, NIST conversions. |
| **NRLMSISE-00** | U.S. Naval Research Laboratory | `2 · External Backend/Tool` | No | Empirical atmosphere (`0–1,000+ km`) requiring space-weather indices (`F10.7`, `Ap`) and native runtime. |
| **Jacchia–Bowman 2008 (JB2008)** | Space Environment Technologies / AFSPC | `2 · External Backend/Tool` | No | Satellite-drag thermospheric density (`120–2,000 km`) requiring SET index files; leaves `86–120 km` gap above US76. |
| **SU2 CFD Suite** | SU2 Foundation / Stanford | `2 · External Backend/Tool` | No | Open-source C++/MPI RANS/Euler CFD solver; requires HPC backend and mesh generation. |
| **NASA FUN3D** | NASA Langley Research Center | `2 · External Backend/Tool` | No | Unstructured-grid Navier–Stokes solver; restricted distribution / native HPC software. |
| **NASA CEA** | NASA Glenn Research Center | `3 · Reference-Only` | No | Chemical equilibrium composition, dissociation, ionization, and `a_eq² = (∂p/∂ρ)|_{s,eq}`. |
| **DSMC (e.g., SPARTA)** | Sandia National Laboratories | `3 · Reference-Only` | No | Particle-based rarefied/transitional gas dynamics (`Kn > 0.01`). |
| **NRLMSIS 2.1** | U.S. Naval Research Laboratory | `4 · Planned` | No | Updated empirical MSIS model with NO climatology; altitudes above `86 km` remain blocked from US76 extrapolation. |

---

## Architecture

Heavy route sections and Three.js WebGL scenes are code-split via `React.lazy()` and dynamic `import()`.

```text
machlab/
├── src/
│   ├── physics/        Standalone zero-DOM calculation engine (13 modules)
│   │   ├── constants.ts         US76 Tables 2/3/4/8, CODATA 2019 SI, WGS-84, NIST presets
│   │   ├── validation.ts        Finite/physical domain guards and structured warnings
│   │   ├── units.ts             Exact NIST SP 811 unit conversions
│   │   ├── earth.ts             WGS-84 equatorial, AGM meridional, spheres, great-circle helpers
│   │   ├── atmosphere.ts        US76 homosphere (−5 to +86 km Z), Z ↔ H, Sutherland viscosity
│   │   ├── acoustics.ts         Speed of sound, Mach relations, isentropic, normal shocks
│   │   ├── compressibleFlow.ts  Critical ratios, bracket-safe inverses, oblique/PM/nozzle solvers
│   │   ├── thermodynamics.ts    Binary N₂/O₂ mixture & frozen vs. relaxed vs. external equilibrium
│   │   ├── atmosphereModels.ts  Registry for US76/NRLMSISE-00/MSIS 2.1/JB2008 & ±ΔT profiles
│   │   ├── kinematics.ts        Distance/time, Earth circumnavigation, comparison sets
│   │   ├── references.ts        Citations, equation catalog, checkpoints, solver status matrix
│   │   ├── types.ts             Shared TypeScript interfaces
│   │   └── index.ts             Public barrel export
│   ├── three/          Three.js WebGL scenes with OrbitControls, DPR cap, context-loss handling
│   │   ├── machWaveScene.ts     Lab A: acoustic wavelets & supersonic Mach cone
│   │   ├── atmosphereScene.ts   Lab B: WGS-84 Earth & US76 concentric atmospheric shells
│   │   ├── earthTravelScene.ts  Lab C: globe, equatorial/meridional rings & route arcs
│   │   ├── obliqueShockScene.ts Flow Lab: 3D oblique shock wedge & detached bow schematic
│   │   ├── earthTextures.ts     Offline Natural Earth 110m canvas texture generator
│   │   └── webglSupport.ts      WebGL capability & reduced-motion detection
│   ├── components/     Accessible UI, charts, 2D analytical contours & WebGL fallbacks
│   │   ├── FlowVisualizations.tsx, Fallback2D.tsx, ScientificChart.tsx, EquationCard.tsx
│   │   ├── SpeedComparisonViz.tsx, WarningBanner.tsx, Header.tsx, Footer.tsx, Icons.tsx
│   │   └── navigation.ts
│   ├── sections/       Lazy-loaded application routes
│   │   ├── LandingPage.tsx, MachCalculatorPage.tsx, ComparisonStudioPage.tsx
│   │   └── AtmosphereExplorerPage.tsx, Lab3DPage.tsx, FlowLabPage.tsx, ReferenceLibraryPage.tsx
│   └── styles/         Vanilla CSS tokens, base, layout & components (dark observatory theme)
├── tests/              Independent Vitest regression suite (8 files, 55 tests)
├── docs/
│   ├── SCIENTIFIC_METHODOLOGY.md   Full equations, constants, root-solver bounds & solver ledger
│   └── assets/                     Hero concept visual & captured application screenshots
└── public/
```

---

## Validation and Testing

Verification commands map directly to `package.json`:

| Check | Command | Latest Verified Result |
|---|---|---|
| Unit & regression tests | `npm test` | **55 / 55 passed** across **8 files** (`vitest run`) |
| Static linting | `npm run lint` | **0 errors, 0 warnings** (`eslint .`) |
| Type-check & production build | `npm run build` | Exit `0` (`tsc -b && vite build`) |
| Dependency audit | `npm audit` | **0 vulnerabilities** |

<sub><em>Note: Results above are for the single repository project tree (`tests/` and `src/`). In multi-checkout workspaces containing a nested clone, scope Vitest with <code>--exclude</code> and ESLint with <code>--parser-options tsconfigRootDir</code>.</em></sub>

Test coverage across `tests/`:

- `atmosphere.test.ts` (9) — US76 Tables & breakpoints, `Z ↔ H` conversions, Table 8 `M/M₀`, blocked extrapolation.
- `compressible-flow.test.ts` (11) — Critical ratios, Area–Mach round-trip, `θ–β–M` weak/strong/detached shocks, Prandtl–Meyer `ν(M)` & exact nonlinear local characteristics, de Laval choking, paired unsmoothed shock station, exact `choked-shock-at-exit` boundary (`Pb = P_e,ns` and `±0.01 / ±1 / ±100 Pa` offsets), `BRACKET_FAILED` / `INVALID_INPUT` guards.
- `audit-regression.test.ts` (8) — Independent audit regression checks.
- `edge-cases.test.ts` (7) — Domain boundaries, non-finite inputs, extreme values.
- `physics.test.ts` (7) — Acoustics, Mach angle, isentropic stagnation, normal shocks.
- `conversions.test.ts` (6) — Exact NIST SP 811 velocity, distance, time, altitude, pressure, temperature factors.
- `thermodynamics.test.ts` (5) — Binary N₂/O₂ `M_mix` / `R_mix` consistency, frozen vs. vibrationally relaxed vs. external equilibrium separation (`soundSpeedMS === null`), dissociation/ionization gating, atmosphere model registry status.
- `comparison.test.ts` (2) — Multi-Mach comparison studio and Earth circumnavigation consistency.

Detailed derivations, numerical tolerances, and validation methodology are documented in **[`docs/SCIENTIFIC_METHODOLOGY.md`](docs/SCIENTIFIC_METHODOLOGY.md)**.

---

## Published References

| Code | Citation | Role in MACHLAB |
|---|---|---|
| `NASA-TM-X-74335` | NOAA, NASA & USAF (COESA), *U.S. Standard Atmosphere, 1976* | Primary atmospheric model, Table 2/4/8 data, Sutherland constants |
| `ICAO Doc 7488` | ICAO, *Manual of the ICAO Standard Atmosphere* (1993) | Below-MSL extension convention & `ISA ± ΔT` definitions |
| `NIST CODATA` | Tiesinga et al. (2022), *Fundamental Physical Constants* | 2019 SI `R = 8.31446261815324 J/(mol·K)` comparison |
| `NIST SP 811` | Thompson & Taylor (2008), *Guide for the Use of SI* | Exact length, speed, pressure, and temperature conversions |
| `NIST WebBook` | NIST SRD 69, *Thermophysical Properties of Fluid Systems* | Ideal-gas `γ` presets and molecular constants |
| `NGA.STND.0036` | NGA (2014), *World Geodetic System 1984 (WGS 84)* | Ellipsoid parameters `a` and `1/f` for Earth circumferences |
| `NACA TR 1135` | Ames Research Staff (1953), *Equations, Tables, and Charts for Compressible Flow* | Isentropic, Mach-angle, normal/oblique shock, Prandtl–Meyer & Area–Mach relations |
| `Anderson (2019)` | J. D. Anderson Jr., *Hypersonic and High-Temperature Gas Dynamics* (3rd ed.) | Vibrational excitation, frozen vs. equilibrium gas dynamics |
| `Anderson MCF (2021)` | J. D. Anderson Jr., *Modern Compressible Flow* (4th ed.) | Compressible flow benchmarks and nozzle choking theory |
| `Picone et al. (2002)` | *JGR Space Physics* 107(A12) — `NRLMSISE-00` | Reference-only upper-atmosphere model (not executed) |
| `Emmert et al. (2022)` | *Earth and Space Science* 9 — `NRLMSIS 2.1` | Planned upper-atmosphere model (not executed) |
| `Bowman et al. (2008)` | *AIAA 2008-6438* — `JB2008` | Reference-only thermospheric density model (not executed) |

---

## Known Limitations

- **Analytical flow scope:** Inviscid, adiabatic, steady quasi-1D/2D models only; no viscous boundary layers, turbulence, separation, shock-train unsteadiness, or 3D vehicle CFD.
- **Real-gas thermochemistry:** Dissociation (`> 2,000 K`), NO formation, ionization (`> 8,000 K`), and chemical-equilibrium sound speed (`a_eq² = (∂p/∂ρ)|_{s,eq}`) are not computed in the browser.
- **Upper atmosphere:** Altitudes above `86 km` geometric are intentionally blocked from US76 extrapolation; `NRLMSISE-00`, `NRLMSIS 2.1`, and `JB2008` are not integrated.
- **Schematic geometry:** Nozzle walls use a parabolic `A/A*(x/L)` mapping for display; detached bow shocks show a dashed stand-off curve labeled schematic; 3D Mach cones show linearized acoustic envelopes rather than finite-strength vehicle shock fields.
- **Verification environment:** Automated browser verification ran in headless Chromium using **SwiftShader software WebGL** and emulated mobile viewports (`390×844`). **No physical hardware GPU testing, physical mobile device testing, external solver validation runs, or GitHub Actions CI workflows** are claimed.

---

## Installation and Local Development

Requires Node.js (tested on Node 22) and `npm`.

```bash
git clone https://github.com/shlok699/machlab.git
cd machlab
npm install
npm run dev
```

Available scripts from [`package.json`](package.json):

```bash
npm test         # Run the 55-test Vitest validation suite once
npm run test:watch  # Run Vitest in watch mode
npm run lint     # Run ESLint across the repository
npm run build    # Type-check (tsc -b) and build production bundle into dist/
npm run preview  # Serve the production build in dist/ locally
```

---

## Deployment

`npm run build` outputs a self-contained static site into `dist/` with no backend or external runtime API requirements. It can be deployed directly to Vercel (live deployment: [machlab-rho.vercel.app](https://machlab-rho.vercel.app)), Netlify, Cloudflare Pages, GitHub Pages, or Firebase Hosting.

---

<div align="center">
  <sub>MACHLAB · Aerospace Physics &amp; Scientific Visualization Laboratory</sub>
</div>
