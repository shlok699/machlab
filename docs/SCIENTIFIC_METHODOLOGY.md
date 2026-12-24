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
- Calorically perfect isentropic stagnation ratios & Rankine-Hugoniot normal shock relations (NACA TR 1135).
- **Frozen vs Equilibrium Distinction**: Vibrational excitation (~600–2,000 K) lowers effective `γ(T)`. An illustrative rigid-rotor harmonic-oscillator diatomic estimator (`θ_v,N₂ = 3,393 K`, `θ_v,O₂ = 2,256 K`) is included solely to demonstrate divergence from constant `γ = 1.400`. It excludes dissociation/ionization and is **not** NASA CEA.

## 3. Geodetic Earth References (WGS 84)
- **Primary Source**: NGA.STND.0036 (`a = 6,378,137.0 m`, `1/f = 298.257223563`).
- Equatorial circumference: `C_eq = 2πa = 40,075,016.685578 m`.
- Meridional circumference: `C_mer = 4a · E(e²) = 40,007,862.917251 m` computed via Arithmetic-Geometric Mean (AGM) to tolerance `1e-15` (cross-checked against Ramanujan's series).
- IUGG Mean Sphere (`R₁ = (2a + b)/3 = 6,371,008.771 m`), Authalic Sphere (`R₂ = 6,371,007.181 m`), Simplified Sphere (`6,371,000 m`).
- Great-circle route corridors use Haversine spherical distance on `R₁` (~0.3–0.5% of WGS-84 geodesic).

## 4. Solver Integration Status
| Solver / Model | Tier | Executed in Browser? |
|---|---|---|
| MACHLAB Physics Engine v1.0 (US76 + Ideal-Gas 1D) | 1 · Integrated & Executable | Yes |
| NRLMSISE-00 / MSIS 2.1 | 4 · Planned | No |
| NASA CEA | 3 · Reference-Only | No |
| SU2 CFD Suite | 2 · External Backend/Tool | No |
| NASA FUN3D | 2 · External Backend/Tool | No |
| DSMC (e.g., SPARTA) | 3 · Reference-Only | No |
