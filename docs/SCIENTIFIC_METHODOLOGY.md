# MACHLAB Scientific Methodology & Validation Ledger

## 1. Governing Atmospheric Model: U.S. Standard Atmosphere, 1976
- **Primary Source**: NOAA, NASA, and USAF (COESA), *U.S. Standard Atmosphere, 1976*, NASA-TM-X-74335 / NOAA-S/T 76-1562 (October 1976).
- **Adopted Constants (Table 2)**:
  - `R* = 8.31432 J/(mol·K)` (note: 2019 SI CODATA exact `R = 8.31446261815324 J/(mol·K)` is +17.153 ppm higher; US76 value is retained specifically to reproduce the published 1976 tables).
  - `M₀ = 28.9644 × 10⁻³ kg/mol` (C-12 scale).
  - `R_air = R* / M₀ = 287.053072 J/(kg·K)`.
  - `g₀ = 9.80665 m/s²` (exact).
  - `r₀ = 6,356,766 m` (effective Earth radius at 45°32′33″ N).
  - `P₀ = 101,325 Pa`, `T₀ = 288.15 K`, `γ = 1.400`.
  - Sutherland viscosity: `β = 1.458 × 10⁻⁶ kg/(m·s·K¹/²)`, `S = 110.4 K`.
- **Altitude Basis**:
  - `H = (r₀ · Z) / (r₀ + Z)` and `Z = (r₀ · H) / (r₀ − H)`.
  - Layer integration operates over **geopotential altitude `H`** using half-open intervals `[H_b, H_top)` across 7 layers (Troposphere through Mesosphere II).
- **Molecular Weight Departure (Table 8)**:
  - Between 80 km and 86 km geometric altitude, `M / M₀` is linearly interpolated from NASA-TM-X-74335 Table 8 (`1.000000` at 80 km down to `0.999579` at 86 km).
  - Kinetic temperature `T = T_M · (M / M₀)`, while speed of sound evaluates `a = √(γ · R_air · T_M) = √(γ · (R* / M) · T)`.
- **Validity Boundaries**:
  - Tabulated standard range: `0 m` to `86,000 m` geometric (`84,852.05 m′` geopotential).
  - Linear tropospheric extension below MSL: `-5,000 m` to `0 m` geometric (info warning issued; ICAO Doc 7488 extends to `-2,000 ft`).
  - Above `86,000 m` or below `-5,000 m`: **extrapolation is blocked**, returning `status: 'out_of_range'` with explicit warnings.

## 2. Compressible Ideal-Gas Acoustics & Gas Dynamics
- `M = V / a`, `V = M · a`, `a = √(γ · R_specific · T)`.
- Mach wave half-angle `μ = arcsin(1/M)` for `M ≥ 1` (weak-disturbance acoustic limit; finite-body oblique/bow shock angle satisfies `β > μ`).
- Calorically perfect isentropic stagnation ratios & Rankine–Hugoniot normal shock relations (NACA TR 1135).
- **Oblique Shock (`θ–β–M`)**: `tan θ = 2 cot β · (M₁² sin²β − 1) / (M₁²(γ + cos 2β) + 2)`, normal jump across `M_n1 = M₁ sin β`, weak/strong roots for `0 ≤ θ ≤ θ_max(M₁, γ)`. Detached bow shocks (`θ > θ_max`) return `attached: false` with no fabricated wave angle.
- **Prandtl–Meyer Expansion Fan**: `ν(M) = √((γ+1)/(γ−1))·atan(√(((γ−1)/(γ+1))(M²−1))) − atan(√(M²−1))`. Visualization fans sample exact local left-running `C⁺` characteristics via `samplePrandtlMeyerFanCharacteristics`:
  - `ν(f) = ν₁ + fθ`
  - `M(f) = ν⁻¹(ν(f), γ)`
  - `μ(f) = arcsin(1/M(f))`
  - `α_char(f) = μ(f) − fθ` (measured CCW from freestream `+x`, physics `+y` up).
- **Quasi-1D de Laval Nozzle & Shock Station**:
  - `A/A* = (1/M)·[(2/(γ+1))(1 + ((γ−1)/2)M²)]^((γ+1)/(2(γ−1)))`
  - Choked throat mass flow: `ṁ* = A*·P₀·Γ(γ) / √(R·T₀)` where `Γ(γ) = √γ · (2/(γ+1))^((γ+1)/(2(γ−1)))` (note `√γ` appears strictly once, inside `Γ(γ)`).
  - Exact normal-shock station satisfies `(P_e/P₀₂)(A_e/A₂*) = (P_b/P₀₁)(A_e/A₁*)`, yielding `A_s/A*`, `M₁`, `M₂`, and paired unsmoothed pre-/post-shock stations inserted into `stations`. When `|P_b − P_e,ns| ≤ 10⁻⁹·P₀` (`A_e/A* > 1`), the solver explicitly classifies `choked-shock-at-exit` (`x/L = 1.0`, `A_s/A* = A_e/A*`, `M_e = M₂`) rather than falling through to shock-free internal `choked-overexpanded`.
  - Displayed axial wall shape `A/A* = 1 + (A_e/A* − 1)(x/L)²` (`x/L ∈ [0, 1]`) is a **schematic parabolic contour**; all flow properties depend strictly on `A/A*`.
- **Root-Solver Bracketing & Robustness**:
  - `solveMachFromAreaRatioSafe` (`MAX_MACH_SEARCH = 1e4`, `MIN_SUBSONIC_SEARCH = 1e-150`, `MAX_BISECTION_ITERS = 140`, `REL_RESIDUAL_TOL = 1e-8`) and `prandtlMeyerMachFromNuSafe` detect `INVALID_INPUT`, `BRACKET_FAILED`, and `NOT_CONVERGED` explicitly — never silently returning `10,000`.
  - For `γ = 1.4`: supersonic Area–Mach ceiling is `A/A*(10⁴) ≈ 4.6296 × 10¹⁷`; Prandtl–Meyer ceiling is `ν_max − ν(10⁴) ≈ 0.02865°`. Throwing wrappers (`solveMachFromAreaRatio`, `prandtlMeyerMachFromNu`) throw `RangeError` on failure.

## 3. Thermodynamics & Sound-Speed Model Taxonomy (`src/physics/thermodynamics.ts`)
MACHLAB separates four distinct thermodynamic representations and never conflates them:
1. **US76 Calorically Perfect Dry Air**: `γ = 1.400`, `R_US76 = R* / M₀ = 287.053072 J/(kg·K)` (integrated baseline across calculator & atmosphere).
2. **Frozen-Vibration, Fixed-Composition Binary N₂/O₂**: `γ_f = 7/5 = 1.400`, `R_mix = R_CODATA / M_mix`, translational + rotational modes only (`τ_vib ≫ τ_wave`, `a_f = √(γ_f · R_mix · T)`).
3. **Vibrationally Relaxed, Fixed-Composition Binary N₂/O₂ (Illustrative)**: rigid-rotor harmonic oscillator (`y_N2 = 0.788, θ_v,N2 = 3,393 K; y_O2 = 0.212, θ_v,O2 = 2,256 K`), instantaneous vibrational equilibration at fixed composition (`γ_vib(T) = c_p(T)/c_v(T)`, `a_v = √(γ_vib(T) · R_mix · T) ≤ a_f`). NOT frozen vibration and NOT chemical equilibrium.
4. **Chemical-Equilibrium Real Air (`> 2,000 K` O₂/N₂ dissociation, `> 8,000 K` ionization)**: Defined by `a_eq² = (∂p/∂ρ)|_{s,eq}` and requires an actual equilibrium thermochemistry calculation (dissociation/recombination and composition shifts; no universal inequality is assumed against fixed-composition `a_v` or `a_f`). **External/reference-only** (`NASA CEA / Cantera / Mutation++`); `soundSpeedMS` is explicitly `null`.

- **Consistent Binary Mixture Constants** (US76 Table 3 molar masses + CODATA 2019 SI `R = 8.31446261815324 J/(mol·K)`):
  - `M_N2 = 0.0280134 kg/mol`, `M_O2 = 0.0319988 kg/mol` → `M_mix = 0.0288583048 kg/mol`.
  - `R_mix = 288.113341 J/(kg·K)` vs. US76 `R_air = 287.053072 J/(kg·K)` (`+0.369363%` in `R`, `+0.184512%` in sound speed at identical `γ` and `T`, because ~0.934% Ar and trace CO₂ are omitted).
  - Mass-specific heat capacities consistently satisfy `c_p − c_v = R_mix`.
  - Note: `estimateThermallyPerfectAirGamma()` in `src/physics/acoustics.ts` is preserved untouched.

## 4. Geodetic Earth References (WGS 84)
- **Primary Source**: NGA.STND.0036 (`a = 6,378,137.0 m`, `1/f = 298.257223563`).
- Equatorial circumference: `C_eq = 2πa = 40,075,016.685578 m`.
- Meridional circumference: `C_mer = 4a · E(e²) = 40,007,862.917251 m` computed via Arithmetic-Geometric Mean (AGM) to tolerance `1e-15` (cross-checked against Ramanujan's series).
- IUGG Mean Sphere (`R₁ = (2a + b)/3 = 6,371,008.771 m`), Authalic Sphere (`R₂ = 6,371,007.181 m`), Simplified Sphere (`6,371,000 m`).
- Great-circle route corridors use Haversine spherical distance on `R₁` (~0.3–0.5% of WGS-84 geodesic).

## 5. Solver Integration Status
| Solver / Model | Tier | Executed in Browser? |
|---|---|---|
| MACHLAB Physics Engine v1.1.1 (US76 + Compressible Flow + Binary N₂/O₂ Thermodynamics) | 1 · Integrated & Executable | Yes |
| NRLMSISE-00 | 2 · External Backend/Tool | No |
| NRLMSIS 2.1 | 4 · Planned | No |
| Jacchia–Bowman 2008 (JB2008) | 2 · External Backend/Tool | No |
| NASA CEA | 3 · Reference-Only | No |
| SU2 CFD Suite | 2 · External Backend/Tool | No |
| NASA FUN3D | 2 · External Backend/Tool | No |
| DSMC (e.g., SPARTA) | 3 · Reference-Only | No |

## 6. Known Limitations
- Inviscid, adiabatic, steady 1D/2D analytical gas dynamics (no viscous boundary layers, shock–boundary-layer interaction, Fanno friction, or Rayleigh heat addition).
- No real-gas chemical equilibrium, anharmonicity, trace gases, dissociation, or ionization inside the browser.
- Empirical thermosphere/exosphere models (`NRLMSISE-00`, `NRLMSIS 2.1`, `JB2008`) are not executed; altitudes above `86 km` geometric remain blocked from US76 extrapolation.
- Three.js scenes depict mathematical wave/shock geometry and illustrative parabolic contours; hardware GPU benchmarks are not part of automated CI checks (VM runs SwiftShader software WebGL).

