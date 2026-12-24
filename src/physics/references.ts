/**
 * MACHLAB Scientific Reference Library — Citations, Equations, Assumptions & Solver Status
 *
 * Every citation points to real primary technical standards and published literature.
 * Solver availability is labelled strictly and honestly across 4 tiers:
 *   1. integrated       — Executable directly in this browser engine and tested.
 *   2. external-backend — Requires an external native server/CLI toolchain (NOT bundled).
 *   3. reference-only   — Documented for scientific comparison only; no executable solver.
 *   4. planned          — Architectural candidate not yet implemented.
 */

import type { EquationRecord, ScientificReference, SolverStatusRecord } from './types';

export const SCIENTIFIC_REFERENCES: readonly ScientificReference[] = [
  {
    id: 'us76',
    shortCode: 'NASA-TM-X-74335',
    title: 'U.S. Standard Atmosphere, 1976',
    authors: 'NOAA, NASA, and USAF (COESA)',
    year: '1976',
    publication: 'U.S. Government Printing Office, Washington, D.C. (NOAA-S/T 76-1562)',
    scope: 'Primary atmospheric vertical profile (0–86 km geometric homosphere, adopted constants Table 2, layer breakpoints Table 4, M/M₀ Table 8, Sutherland viscosity).',
    url: 'https://www.ngdc.noaa.gov/stp/space-weather/online-publications/miscellaneous/us-standard-atmosphere-1976/us-standard-atmosphere_st76-1562_noaa.pdf',
  },
  {
    id: 'icao7488',
    shortCode: 'ICAO Doc 7488',
    title: 'Manual of the ICAO Standard Atmosphere (extended to 80 km)',
    authors: 'International Civil Aviation Organization',
    year: '1993',
    publication: 'ICAO Doc 7488/3 (aligned with ISO 2533:1975 up to 32 km)',
    scope: 'Confirms below-sea-level extension convention (−2,000 ft / −610 m to 80 km) and aviation ISA±ΔT conventions.',
    url: 'https://www.iso.org/standard/7472.html',
  },
  {
    id: 'codata',
    shortCode: 'NIST CODATA',
    title: 'CODATA Recommended Values of the Fundamental Physical Constants (2018 / 2022)',
    authors: 'Tiesinga, Mohr, Newell, and Taylor (NIST)',
    year: '2022',
    publication: 'National Institute of Standards and Technology',
    scope: '2019 SI redefinition exact constants (k_B, N_A, R = 8.31446261815324 J/(mol·K), speed of light). Documented alongside US76 R* = 8.31432.',
    url: 'https://physics.nist.gov/cuu/Constants/',
  },
  {
    id: 'nist811',
    shortCode: 'NIST SP 811',
    title: 'Guide for the Use of the International System of Units (SI)',
    authors: 'Thompson and Taylor (NIST)',
    year: '2008',
    publication: 'NIST Special Publication 811',
    scope: 'Exact international foot (0.3048 m), statute mile (1,609.344 m), nautical mile (1,852 m), pressure and velocity conversion factors.',
    url: 'https://www.nist.gov/pml/special-publication-811',
  },
  {
    id: 'wgs84',
    shortCode: 'NGA.STND.0036',
    title: 'Department of Defense World Geodetic System 1984 (WGS 84)',
    authors: 'National Geospatial-Intelligence Agency',
    year: '2014',
    publication: 'NGA Standardization Document NGA.STND.0036_1.0.0',
    scope: 'Exact defining ellipsoid parameters a = 6,378,137.0 m and 1/f = 298.257223563 for equatorial, meridional, and authalic Earth circumferences.',
    url: 'https://earth-info.nga.mil/',
  },
  {
    id: 'naca1135',
    shortCode: 'NACA TR 1135',
    title: 'Equations, Tables, and Charts for Compressible Flow',
    authors: 'Ames Research Staff (NACA)',
    year: '1953',
    publication: 'National Advisory Committee for Aeronautics Report 1135',
    scope: 'Foundational isentropic stagnation relations, Mach angle μ = arcsin(1/M), and calorically perfect normal shock Rankine-Hugoniot equations.',
    url: 'https://ntrs.nasa.gov/citations/19930091059',
  },
  {
    id: 'anderson',
    shortCode: 'Anderson (2019)',
    title: 'Hypersonic and High-Temperature Gas Dynamics (3rd ed.)',
    authors: 'John D. Anderson Jr.',
    year: '2019',
    publication: 'AIAA Education Series',
    scope: 'Distinction between calorically perfect, thermally perfect, chemically reacting equilibrium, and frozen vs equilibrium speed of sound.',
    url: 'https://arc.aiaa.org/',
  },
  {
    id: 'nist-webbook',
    shortCode: 'NIST WebBook',
    title: 'NIST Chemistry WebBook — Thermophysical Properties of Fluid Systems',
    authors: 'National Institute of Standards and Technology (SRD 69)',
    year: '2023',
    publication: 'NIST Standard Reference Database 69',
    scope: 'Ideal-gas reference heat capacity ratios (γ) and molar masses for N₂, He, CO₂, CH₄, and H₂ near 300 K.',
    url: 'https://webbook.nist.gov/chemistry/fluid/',
  },
  {
    id: 'anderson-mcf',
    shortCode: 'Anderson MCF (2021)',
    title: 'Modern Compressible Flow: With Historical Perspective (4th ed.)',
    authors: 'John D. Anderson Jr.',
    year: '2021',
    publication: 'McGraw-Hill Education',
    scope: 'Oblique shock θ–β–M relations, Prandtl–Meyer expansion function ν(M), Area–Mach nozzle flow, normal shock location, and choked mass flux.',
    url: 'https://www.mheducation.com/',
  },
  {
    id: 'nrlmsise00-paper',
    shortCode: 'Picone et al. (2002)',
    title: 'NRLMSISE-00 empirical model of the atmosphere: Statistical comparisons and scientific issues',
    authors: 'J. M. Picone, A. E. Hedin, D. P. Drob, and A. C. Aikin',
    year: '2002',
    publication: 'Journal of Geophysical Research: Space Physics, 107(A12), 1468',
    scope: 'Reference-only upper-atmosphere empirical model (0–1,000+ km); NOT executed in MACHLAB.',
    url: 'https://ccmc.gsfc.nasa.gov/models/NRLMSISE-00~2001/',
  },
  {
    id: 'nrlmsis21-paper',
    shortCode: 'Emmert et al. (2022)',
    title: 'NRLMSIS 2.1: An Empirical Model of Nitric Oxide Incorporated Into MSIS',
    authors: 'J. T. Emmert, M. Jones Jr., D. E. Siskind, D. P. Drob, et al.',
    year: '2022',
    publication: 'Earth and Space Science, 9, e2022EA002320',
    scope: 'Reference-only empirical thermosphere/mesosphere update adding NO density and improved O/H climatology; NOT executed in MACHLAB.',
    url: 'https://ccmc.gsfc.nasa.gov/models/NRLMSIS~2.1/',
  },
  {
    id: 'jb2008-paper',
    shortCode: 'Bowman et al. (2008)',
    title: 'A New Empirical Thermospheric Density Model JB2008 Using New Solar and Geomagnetic Indices',
    authors: 'B. R. Bowman, W. K. Tobiska, F. A. Marcos, C. Y. Huang, C. S. Lin, and W. J. Burke',
    year: '2008',
    publication: 'AIAA/AAS Astrodynamics Specialist Conference, AIAA 2008-6438',
    scope: 'Reference-only thermospheric density model (120–2,000 km) driven by S10/M10/Y10/F10 and Dst/DTC; NOT executed in MACHLAB.',
    url: 'https://ccmc.gsfc.nasa.gov/models/JB2008~2008/',
  },
] as const;

export const EQUATION_CATALOG: readonly EquationRecord[] = [
  {
    id: 'mach-number',
    symbolTitle: 'Mach Number',
    formula: 'M = V / a',
    variables: [
      { symbol: 'M', definition: 'Dimensionless Mach number', unit: '—' },
      { symbol: 'V', definition: 'Vehicle speed relative to the local undisturbed medium (true airspeed)', unit: 'm/s' },
      { symbol: 'a', definition: 'Local thermodynamic speed of sound', unit: 'm/s' },
    ],
    assumptions: [
      'Medium is treated as a continuum with well-defined local acoustic propagation speed.',
      'V denotes velocity relative to the surrounding air mass (no wind/groundspeed conflation).',
    ],
    validity: 'Valid for all non-negative continuum speeds; aerodynamic interpretation changes sharply across subsonic, transonic, supersonic, and hypersonic regimes.',
    limitations: [
      'Does not by itself capture Reynolds number, angle of attack, body geometry, or rarefaction (Knudsen number).',
    ],
    references: ['NACA TR 1135', 'NASA-TM-X-74335'],
  },
  {
    id: 'speed-of-sound',
    symbolTitle: 'Speed of Sound (Calorically Perfect Ideal Gas)',
    formula: 'a = √(γ · R_specific · T_M)  =  √(γ · (R* / M) · T)',
    variables: [
      { symbol: 'a', definition: 'Local speed of sound', unit: 'm/s' },
      { symbol: 'γ', definition: 'Ratio of specific heats c_p / c_v (1.400 for dry air)', unit: '—' },
      { symbol: 'R*', definition: 'Universal gas constant (8.31432 in US76; 8.314462618 in 2019 SI)', unit: 'J/(mol·K)' },
      { symbol: 'M', definition: 'Mean molar mass (0.0289644 kg/mol dry air below 80 km)', unit: 'kg/mol' },
      { symbol: 'T, T_M', definition: 'Kinetic / molecular-scale absolute temperature', unit: 'K' },
    ],
    assumptions: [
      'Isentropic (reversible, adiabatic) propagation of infinitesimal pressure disturbances.',
      'Calorically perfect ideal gas: γ = c_p / c_v is constant, PV = ρR_specificT holds.',
      'No molecular dissociation, condensation, vibrational lag, or chemical reaction.',
    ],
    validity: 'Highly accurate for dry air between ~100 K and ~600 K and moderate pressures (~0.1 Pa to several bar).',
    limitations: [
      'Does not account for atmospheric humidity (water vapor lowers molar mass, raising a slightly).',
      'Above ~600–800 K, vibrational excitation lowers γ(T), separating frozen and equilibrium acoustic speeds.',
      'Above 86 km, mean free path grows comparable to acoustic wavelength, invalidating continuum acoustics.',
    ],
    references: ['NASA-TM-X-74335', 'NIST CODATA', 'Anderson (2019)'],
  },
  {
    id: 'geopotential-altitude',
    symbolTitle: 'Geometric ↔ Geopotential Altitude',
    formula: 'H = (r₀ · Z) / (r₀ + Z)    |    Z = (r₀ · H) / (r₀ − H)',
    variables: [
      { symbol: 'Z', definition: 'Geometric altitude above mean sea level', unit: 'm' },
      { symbol: 'H', definition: 'Geopotential altitude accounting for inverse-square gravity variation', unit: 'm′' },
      { symbol: 'r₀', definition: 'US76 effective Earth radius at 45°32′33″ N (6,356,766 m)', unit: 'm' },
    ],
    assumptions: [
      'Spherical inverse-square gravity g(Z) = g₀ · (r₀ / (r₀ + Z))² matching standard gravity at 45.5425° N.',
      'Neglects centrifugal and latitude-dependent J₂ oblateness variations.',
    ],
    validity: 'Standard US76 convention across −5,000 m to +86,000 m geometric.',
    limitations: [
      'At 86,000 m geometric, H = 84,852.05 m′ — a 1.148 km difference that significantly impacts hydrostatic integration if conflated.',
    ],
    references: ['NASA-TM-X-74335'],
  },
  {
    id: 'barometric-hydrostatic',
    symbolTitle: 'US76 Hydrostatic Pressure Integration',
    formula: 'L = 0: P = P_b · exp(−g₀·ΔH / (R_air·T_b))  |  L ≠ 0: P = P_b · (T_b / T_M)^(g₀ / (R_air·L))',
    variables: [
      { symbol: 'P, P_b', definition: 'Static pressure at H and layer base H_b', unit: 'Pa' },
      { symbol: 'T_M, T_b', definition: 'Molecular-scale temperature at H and layer base H_b', unit: 'K' },
      { symbol: 'L', definition: 'Geopotential temperature lapse rate dT_M / dH', unit: 'K/m′' },
      { symbol: 'g₀', definition: 'Standard acceleration of gravity (9.80665 m/s²)', unit: 'm/s²' },
    ],
    assumptions: [
      'Steady-state hydrostatic equilibrium dP = −ρ g₀ dH.',
      'Piecewise-linear molecular-scale temperature distribution against geopotential altitude.',
      'Dry, clean, well-mixed homosphere (Table 8 M/M₀ applied from 80 to 86 km geometric).',
    ],
    validity: '0 to 86 km geometric (with linear extension down to −5 km geometric).',
    limitations: [
      'Idealized mid-latitude annual mean; ignores weather, storms, seasonal polar stratospheric warming, and solar EUV flux.',
    ],
    references: ['NASA-TM-X-74335', 'ICAO Doc 7488'],
  },
  {
    id: 'mach-angle',
    symbolTitle: 'Mach Wave Half-Angle',
    formula: 'μ = arcsin(1 / M)   (for M ≥ 1)',
    variables: [
      { symbol: 'μ', definition: 'Mach cone half-angle measured from the velocity vector', unit: 'rad or deg' },
      { symbol: 'M', definition: 'Supersonic Mach number (M ≥ 1)', unit: '—' },
    ],
    assumptions: [
      'Infinitesimal (weak) acoustic disturbance emitted by a point source moving steadily through uniform, quiescent medium.',
    ],
    validity: 'Strictly valid for M ≥ 1.0 in weak-disturbance acoustic limit.',
    limitations: [
      'Real finite-thickness bodies generate oblique or detached bow shocks whose shock angle β is strictly greater than the Mach angle μ (β > μ).',
    ],
    references: ['NACA TR 1135'],
  },
  {
    id: 'isentropic-stagnation',
    symbolTitle: 'Isentropic Stagnation & Normal Shock Relations',
    formula: 'T₀/T = 1 + ((γ−1)/2)M²   |   P₀/P = (T₀/T)^(γ/(γ−1))   |   ρ₀/ρ = (T₀/T)^(1/(γ−1))',
    variables: [
      { symbol: 'T₀, P₀, ρ₀', definition: 'Stagnation (total) temperature, pressure, and density', unit: 'K, Pa, kg/m³' },
      { symbol: 'T, P, ρ', definition: 'Static freestream properties', unit: 'K, Pa, kg/m³' },
    ],
    assumptions: [
      'Adiabatic, reversible (isentropic) deceleration to zero speed.',
      'Calorically perfect gas with constant γ. Normal shock relations apply Rankine-Hugoniot jumps across an infinitesimally thin discontinuity.',
    ],
    validity: 'Good engineering accuracy below ~M 3–5 in air; stagnation temperature increasingly over-predicts above M 5.',
    limitations: [
      'Omits boundary-layer thermal recovery factor, radiative wall cooling, vibrational excitation, and chemical dissociation.',
    ],
    references: ['NACA TR 1135', 'Anderson (2019)'],
  },
  {
    id: 'kinematics-earth',
    symbolTitle: 'Kinematics & Earth Circumference Travel Time',
    formula: 't = d / V   |   d = V · t   |   C_eq = 2πa   |   C_mer = 4a·E(e²)',
    variables: [
      { symbol: 't', definition: 'Elapsed travel duration at constant true speed V', unit: 's' },
      { symbol: 'd', definition: 'Path arc distance', unit: 'm' },
      { symbol: 'C_eq', definition: 'WGS-84 equatorial circumference (40,075,016.69 m)', unit: 'm' },
      { symbol: 'C_mer', definition: 'WGS-84 meridional circumference via complete elliptic integral E(e²) (40,007,862.92 m)', unit: 'm' },
    ],
    assumptions: [
      'Constant speed V relative to Earth surface (neglects wind, Earth rotation Coriolis/ground-track velocity, climb/descent, fuel stops, and routing constraints).',
      'Great-circle route comparisons use the IUGG mean spherical radius R₁ = 6,371.0088 km (within ~0.5% of WGS-84 geodesic).',
    ],
    validity: 'Exact kinematic identity for constant velocity over stated reference distance.',
    limitations: [
      'Illustrative trajectories do not represent certified flight plans, ETOPS corridors, or orbital mechanics.',
    ],
    references: ['NGA.STND.0036', 'NIST SP 811'],
  },
  {
    id: 'oblique-shock',
    symbolTitle: 'Oblique Shock Relations (θ–β–M)',
    formula: 'tan θ = 2 cot β · (M₁² sin² β − 1) / (M₁² (γ + cos 2β) + 2)   |   M_n1 = M₁ sin β',
    variables: [
      { symbol: 'θ', definition: 'Wedge flow deflection angle', unit: 'deg or rad' },
      { symbol: 'β', definition: 'Oblique shock wave angle relative to freestream', unit: 'deg or rad' },
      { symbol: 'M_n1', definition: 'Normal component of upstream Mach number across shock', unit: '—' },
    ],
    assumptions: [
      'Steady, inviscid, adiabatic, calorically perfect ideal gas over a sharp infinite wedge.',
      'Rankine–Hugoniot normal shock jump applies strictly to M_n1; tangential velocity is conserved.',
    ],
    validity: 'Attached straight shocks exist strictly for M₁ ≥ 1 and 0 ≤ θ ≤ θ_max(M₁, γ).',
    limitations: [
      'When θ > θ_max, shock detaches into a curved bow shock requiring CFD or shock-fitting.',
      'Neglects boundary-layer separation, shock–boundary-layer interaction, and real-gas dissociation.',
    ],
    references: ['NACA TR 1135', 'Anderson MCF (2021)'],
  },
  {
    id: 'prandtl-meyer',
    symbolTitle: 'Prandtl–Meyer Expansion Fan',
    formula: 'ν(M) = √((γ+1)/(γ−1))·arctan(√(((γ−1)/(γ+1))(M²−1))) − arctan(√(M²−1))   |   α(f) = μ(f) − fθ',
    variables: [
      { symbol: 'ν(M)', definition: 'Prandtl–Meyer expansion angle function (ν(f) = ν₁ + fθ)', unit: 'rad or deg' },
      { symbol: 'θ', definition: 'Convex corner turning angle (ν₂ = ν₁ + θ)', unit: 'rad or deg' },
      { symbol: 'α(f)', definition: 'Exact local left-running C⁺ characteristic ray angle relative to freestream +x', unit: 'deg' },
    ],
    assumptions: [
      'Continuous, reversible (isentropic), steady 2D supersonic expansion around a sharp convex corner.',
      'Calorically perfect ideal gas with constant γ; local Mach wave angle μ(f) = arcsin(1/M(f)).',
    ],
    validity: 'Strictly M₁ ≥ 1 and ν₂ < ν_max = (π/2)·(√((γ+1)/(γ−1)) − 1) (130.45° for γ = 1.4). Root search stops cleanly if M > 10,000.',
    limitations: [
      'Beyond ν_max, pressure and density theoretically approach zero (vacuum continuum breakdown).',
      'Ignores viscous boundary-layer thickness and rarefaction at low density.',
    ],
    references: ['NACA TR 1135', 'Anderson MCF (2021)'],
  },
  {
    id: 'area-mach-critical',
    symbolTitle: 'Area–Mach Relation & Choked Critical Ratios',
    formula: 'A/A* = (1/M)·[(2/(γ+1))·(1 + ((γ−1)/2)M²)]^((γ+1)/(2(γ−1)))   |   P*/P₀ = (2/(γ+1))^(γ/(γ−1))',
    variables: [
      { symbol: 'A/A*', definition: 'Local cross-sectional area normalized by sonic throat area', unit: '—' },
      { symbol: 'P*/P₀', definition: 'Critical choking pressure ratio (0.52828 for γ = 1.4)', unit: '—' },
      { symbol: 'ṁ*', definition: 'Choked throat mass flow rate A*·P₀·Γ(γ) / √(R·T₀), where Γ(γ) includes √γ', unit: 'kg/s' },
    ],
    assumptions: [
      'Quasi-1D steady, adiabatic, inviscid, calorically perfect ideal-gas duct flow.',
      'Normal shock inside diverging section is treated as infinitesimally thin and planar.',
      'Plotted nozzle wall x/L uses a schematic parabolic contour A/A* = 1 + (A_e/A* − 1)·(x/L)²; solver results depend only on A/A*.',
    ],
    validity: 'A/A* ≥ 1.0, M > 0, P_b ≥ 0. Inverse root search reports BRACKET_FAILED above M = 10,000.',
    limitations: [
      'Neglects wall friction (Fanno flow), heat addition (Rayleigh flow), boundary-layer displacement, and 2D shock-train separation.',
    ],
    references: ['NACA TR 1135', 'Anderson MCF (2021)'],
  },
  {
    id: 'diatomic-vibration',
    symbolTitle: 'Binary N₂/O₂ Frozen vs. Vibrationally Relaxed Heat Capacity (Illustrative)',
    formula: 'c_v(T)/R_mix = 5/2 + Σ yᵢ·(θ_v,i/T)²·exp(θ_v,i/T) / (exp(θ_v,i/T) − 1)²   |   R_mix = R / (Σ yᵢ Mᵢ)',
    variables: [
      { symbol: 'M_mix, R_mix', definition: 'Consistent binary mixture molar mass (28.8583 g/mol) and gas constant (288.11 J/(kg·K), +0.369% vs US76 R_air)', unit: 'kg/mol, J/(kg·K)' },
      { symbol: 'a_f, a_v', definition: 'Frozen-vibration (γ_f = 1.4) vs. vibrationally relaxed fixed-composition (γ_vib(T)) sound speed using R_mix', unit: 'm/s' },
      { symbol: 'θ_v,i', definition: 'Characteristic vibrational temperature (N₂: 3,393 K; O₂: 2,256 K textbook / 2,273.5 K NIST ω_e)', unit: 'K' },
      { symbol: 'yᵢ', definition: 'Approximated diatomic mole fraction (0.788 N₂, 0.212 O₂; omits ~0.934% Ar & CO₂)', unit: '—' },
    ],
    assumptions: [
      'Separates frozen-vibration fixed-composition (γ_f = 7/5, translation + rotation only) from vibrationally relaxed fixed-composition (harmonic oscillator, τ_vib ≪ τ_wave).',
      'Non-dissociating rigid-rotor harmonic oscillator excluding Ar/CO₂ trace species, anharmonicity, and electronic modes.',
    ],
    validity: 'Educational illustration of vibrational onset (~600–2,000 K). NOT frozen when using γ_vib(T) and NOT chemical equilibrium.',
    limitations: [
      'Does NOT model O₂/N₂ dissociation (> 2,000 K), NO chemistry, ionization (> 8,000 K), or chemical-equilibrium sound speed a_eq² = (∂p/∂ρ)|s,eq — requires an actual equilibrium thermochemistry calculation (NASA CEA / Cantera / Mutation++).',
    ],
    references: ['Anderson (2019)', 'NIST WebBook'],
  },
] as const;

/**
 * Honest 4-tier Solver Integration Status Matrix.
 * Advanced research codes (NASA CEA, FUN3D, SU2, DSMC) are NEVER misrepresented as integrated.
 */
export const SOLVER_STATUS_MATRIX: readonly SolverStatusRecord[] = [
  {
    id: 'machlab-core',
    name: 'MACHLAB Physics Engine v1.1.1 (US76 + Compressible Flow Lab)',
    organization: 'MACHLAB (Browser / TypeScript)',
    category: 'Standard Atmosphere & Quasi-1D/2D Gas Dynamics',
    status: 'integrated',
    executedInBrowser: true,
    scope: 'Full US76 homosphere (−5 km to 86 km Z), Table 8 M/M₀, Sutherland viscosity, ideal-gas acoustics, isentropic stagnation, critical ratios, Area–Mach de Laval nozzle flow with exact paired shock station (including shock-at-exit boundary), bracket-safe inverse solvers, normal & oblique shocks (θ–β–M), exact local-characteristic Prandtl–Meyer expansions, consistent binary N₂/O₂ frozen-vibration vs. vibrationally relaxed approximation, WGS-84 AGM geodesy, and NIST unit conversions.',
    limitations: 'No chemical equilibrium (dissociation/ionization), no 3D CFD, no viscous boundary layers, no empirical thermosphere (NRLMSISE/JB2008), no humidity.',
    url: '#reference',
  },
  {
    id: 'nrlmsise00',
    name: 'NRLMSISE-00',
    organization: 'U.S. Naval Research Laboratory',
    category: 'Empirical Thermosphere / Exosphere (0–1,000+ km)',
    status: 'external-backend',
    executedInBrowser: false,
    scope: 'Legacy empirical atmospheric model covering 0–1,000+ km using F10.7, F10.7A, Ap, UTC, and geodetic coordinates.',
    limitations: 'NOT integrated or executed in MACHLAB. Requires native/backend runtime and space-weather indices.',
    url: 'https://ccmc.gsfc.nasa.gov/models/NRLMSISE-00~2001/',
  },
  {
    id: 'nrlmsis21',
    name: 'NRLMSIS 2.1',
    organization: 'U.S. Naval Research Laboratory',
    category: 'Empirical Mesosphere / Thermosphere / Exosphere (0–1,000+ km)',
    status: 'planned',
    executedInBrowser: false,
    scope: 'Updated MSIS empirical model adding nitric oxide (NO) and improved mesosphere/lower-thermosphere O and H densities.',
    limitations: 'NOT integrated or executed in MACHLAB. Altitudes above 86 km remain blocked from US76 extrapolation.',
    url: 'https://ccmc.gsfc.nasa.gov/models/NRLMSIS~2.1/',
  },
  {
    id: 'jb2008',
    name: 'Jacchia–Bowman 2008 (JB2008)',
    organization: 'Space Environment Technologies / AFSPC',
    category: 'Empirical Thermospheric Density (120–2,000 km)',
    status: 'external-backend',
    executedInBrowser: false,
    scope: 'Satellite-drag thermospheric density model driven by F10.7, S10.7, M10.7, Y10.7, Dst, and DTC indices.',
    limitations: 'NOT integrated or executed in MACHLAB. Starts at 120 km (leaves 86–120 km gap above US76) and requires SET index files.',
    url: 'https://ccmc.gsfc.nasa.gov/models/JB2008~2008/',
  },
  {
    id: 'nasa-cea',
    name: 'NASA CEA (Chemical Equilibrium with Applications)',
    organization: 'NASA Glenn Research Center',
    category: 'Real-Gas Chemical Equilibrium',
    status: 'reference-only',
    executedInBrowser: false,
    scope: 'Computes chemical equilibrium composition, dissociation, ionization, and true equilibrium vs frozen speed of sound at high temperatures (> 1,000 K).',
    limitations: 'NOT integrated or executable in browser. MACHLAB displays an educational rigid-rotor harmonic-oscillator diatomic γ(T) estimator only.',
    url: 'https://www1.grc.nasa.gov/research-and-engineering/ceaweb/',
  },
  {
    id: 'su2',
    name: 'SU2 CFD Suite',
    organization: 'SU2 Foundation / Stanford Aerospace',
    category: '3D Compressible RANS / Euler CFD',
    status: 'external-backend',
    executedInBrowser: false,
    scope: 'Open-source C++/MPI solver for viscous transonic, supersonic, and hypersonic external aerodynamics around full vehicle geometries.',
    limitations: 'Requires dedicated HPC/native backend execution and mesh generation. Not integrated into this client-side web application.',
    url: 'https://su2code.github.io/',
  },
  {
    id: 'fun3d',
    name: 'NASA FUN3D',
    organization: 'NASA Langley Research Center',
    category: 'Unstructured-Grid CFD Solver',
    status: 'external-backend',
    executedInBrowser: false,
    scope: 'Production NASA solver for unsteady compressible Navier-Stokes, shock-boundary-layer interaction, and aerothermodynamics.',
    limitations: 'Restricted distribution / native HPC software. Never executed client-side; listed strictly for methodological context.',
    url: 'https://fun3d.larc.nasa.gov/',
  },
  {
    id: 'dsmc',
    name: 'DSMC (Direct Simulation Monte Carlo, e.g., SPARTA)',
    organization: 'Sandia National Laboratories / Rarefied Gas Community',
    category: 'Rarefied / Transitional Molecular Flow (Kn > 0.01)',
    status: 'reference-only',
    executedInBrowser: false,
    scope: 'Particle-based Boltzmann equation solver required when molecular mean free path becomes comparable to vehicle scale (e.g., upper mesosphere and re-entry).',
    limitations: 'Computationally intensive native simulation; not integrated in MACHLAB.',
    url: 'https://sparta.github.io/',
  },
] as const;

export const PUBLISHED_VALIDATION_CASES: readonly {
  readonly name: string;
  readonly altitudeZ_M: number;
  readonly expectedT_K: number;
  readonly expectedP_Pa: number;
  readonly expectedRho: number;
  readonly expectedA_MS: number;
  readonly toleranceNote: string;
  readonly source: string;
}[] = [
  {
    name: 'Mean Sea Level',
    altitudeZ_M: 0,
    expectedT_K: 288.15,
    expectedP_Pa: 101_325,
    expectedRho: 1.225,
    expectedA_MS: 340.294,
    toleranceNote: 'T exact, P exact, ρ ≤ 0.01%, a ≤ 0.01%',
    source: 'NASA-TM-X-74335 Table 1',
  },
  {
    name: 'Tropopause Base (H = 11,000 m′)',
    altitudeZ_M: 11_019.07,
    expectedT_K: 216.65,
    expectedP_Pa: 22_632.06,
    expectedRho: 0.363918,
    expectedA_MS: 295.07,
    toleranceNote: '±0.05% against printed table rounding',
    source: 'NASA-TM-X-74335',
  },
  {
    name: 'Stratosphere Inflection (H = 20,000 m′)',
    altitudeZ_M: 20_063.12,
    expectedT_K: 216.65,
    expectedP_Pa: 5_474.89,
    expectedRho: 0.088035,
    expectedA_MS: 295.07,
    toleranceNote: '±0.05% against printed table rounding',
    source: 'NASA-TM-X-74335',
  },
  {
    name: 'Mid-Stratosphere (H = 32,000 m′)',
    altitudeZ_M: 32_161.9,
    expectedT_K: 228.65,
    expectedP_Pa: 868.02,
    expectedRho: 0.013225,
    expectedA_MS: 303.131,
    toleranceNote: '±0.05% against printed table rounding',
    source: 'NASA-TM-X-74335',
  },
  {
    name: 'Stratopause Base (H = 47,000 m′)',
    altitudeZ_M: 47_350.09,
    expectedT_K: 270.65,
    expectedP_Pa: 110.906,
    expectedRho: 0.0014275,
    expectedA_MS: 329.799,
    toleranceNote: '±0.05% against printed table rounding',
    source: 'NASA-TM-X-74335',
  },
  {
    name: 'Mesosphere Upper Base (H = 71,000 m′)',
    altitudeZ_M: 71_801.97,
    expectedT_K: 214.65,
    expectedP_Pa: 3.9564,
    expectedRho: 6.4211e-5,
    expectedA_MS: 293.705,
    toleranceNote: '±0.1% against printed table rounding',
    source: 'NASA-TM-X-74335',
  },
  {
    name: 'Homosphere Top (Z = 86,000 m)',
    altitudeZ_M: 86_000,
    expectedT_K: 186.867,
    expectedP_Pa: 0.37338,
    expectedRho: 6.9578e-6,
    expectedA_MS: 274.096,
    toleranceNote: 'Kinetic T uses Table 8 M/M₀ = 0.999579; T_M = 186.946 K',
    source: 'NASA-TM-X-74335 Table 8 & Main Tables',
  },
] as const;
