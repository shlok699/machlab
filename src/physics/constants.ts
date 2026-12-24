/**
 * MACHLAB Standalone Physics Engine — Reference Constants & Standard Data
 *
 * Primary references:
 *  - U.S. Standard Atmosphere, 1976 (NOAA/NASA/USAF, NASA-TM-X-74335 / NOAA-S/T 76-1562)
 *  - CODATA Recommended Values of the Fundamental Physical Constants (2018 / 2022, NIST)
 *  - NGA.STND.0036 (WGS 84 Reference Ellipsoid)
 *  - NIST Special Publication 811 (SI Conversion Factors)
 *  - NIST Chemistry WebBook (Standard Gas Properties)
 */

import type { AtmosphericLayerDef, GasPreset } from './types';

/**
 * U.S. Standard Atmosphere 1976 adopted constants (NASA-TM-X-74335, Table 2).
 * Using R* = 8.31432 J/(mol·K) ensures exact agreement with the published 1976 tables.
 */
export const US76 = {
  /** Universal gas constant adopted in US76 [J / (mol · K)] (Table 2: 8.31432e3 N·m/(kmol·K)). */
  R_STAR: 8.31432,
  /** Standard sea-level mean molecular weight [kg / mol] (Table 2: 28.9644 kg/kmol, C-12 scale). */
  M0: 28.9644e-3,
  /** Exact specific gas constant R_air = R* / M0 [J / (kg · K)] (~287.053072). */
  get R_AIR(): number {
    return this.R_STAR / this.M0;
  },
  /** Standard gravitational acceleration g0 [m / s²] (exact by CGPM/US76 definition). */
  G0: 9.80665,
  /** Effective Earth radius at 45°32'33" N used for H↔Z conversion in US76 [m]. */
  R0_EARTH_EFF: 6_356_766,
  /** Standard sea-level pressure P0 [Pa] (exact). */
  P0: 101_325,
  /** Standard sea-level temperature T0 [K] (15.0 °C exact). */
  T0: 288.15,
  /** Calorically perfect dry-air ratio of specific heats γ = c_p / c_v [-]. */
  GAMMA: 1.4,
  /** Sutherland's constant S [K] for air dynamic viscosity. */
  SUTHERLAND_S: 110.4,
  /** Sutherland viscosity coefficient β [kg / (m · s · K^(1/2))]. */
  SUTHERLAND_BETA: 1.458e-6,
  /** Effective collision diameter of air molecule σ [m] (US76 Table 2: 3.65e-10 m). */
  COLLISION_DIAMETER_M: 3.65e-10,
  /** Avogadro constant adopted in US76 [mol⁻¹] (Table 2: 6.022169e26 kmol⁻¹). */
  AVOGADRO: 6.022169e23,
  /** Lower bound of tabulated US76 / ICAO extended geometric altitude [m]. */
  MIN_GEOMETRIC_ALTITUDE_M: -5_000,
  /** Lower bound of ICAO Doc 7488 standard extension [m] (info threshold). */
  ICAO_MIN_GEOPOTENTIAL_M: -2_000 * 0.3048,
  /** Upper bound of US76 homosphere / speed-of-sound model [m geometric]. */
  MAX_GEOMETRIC_ALTITUDE_M: 86_000,
  /** Geometric altitude where molecular weight ratio M/M0 begins departing from 1.0 [m]. */
  MOLECULAR_WEIGHT_DEPARTURE_Z_M: 80_000,
} as const;

/** Geopotential altitude equivalent of Z = 86,000 m geometric (~84,852.0458 m). */
export const US76_MAX_GEOPOTENTIAL_M =
  (US76.R0_EARTH_EFF * US76.MAX_GEOMETRIC_ALTITUDE_M) /
  (US76.R0_EARTH_EFF + US76.MAX_GEOMETRIC_ALTITUDE_M);

/**
 * Modern CODATA 2018 / 2022 exact SI constants (2019 SI redefinition, NIST).
 * Documented alongside US76 to explain the ~17 ppm difference in R*.
 */
export const CODATA_SI = {
  /** Boltzmann constant k_B [J / K] (exact in 2019 SI). */
  BOLTZMANN_K: 1.380649e-23,
  /** Avogadro constant N_A [mol⁻¹] (exact in 2019 SI). */
  AVOGADRO_NA: 6.02214076e23,
  /** Molar gas constant R = N_A * k_B [J / (mol · K)] (exact in 2019 SI). */
  MOLAR_GAS_R: 8.31446261815324,
  /** Standard atmosphere [Pa] (exact). */
  ATM_PA: 101_325,
  /** Zero Celsius in Kelvin [K] (exact). */
  KELVIN_OFFSET: 273.15,
  /** Speed of light in vacuum [m / s] (exact, context reference only). */
  SPEED_OF_LIGHT_MS: 299_792_458,
} as const;

/**
 * World Geodetic System 1984 (WGS 84, NGA.STND.0036) defining parameters.
 */
export const WGS84 = {
  /** Semi-major axis (equatorial radius) a [m] (exact defining value). */
  SEMI_MAJOR_A_M: 6_378_137.0,
  /** Reciprocal flattening 1/f [-] (exact defining value). */
  INV_FLATTENING: 298.257223563,
  /** Flattening f = 1 / 298.257223563 [-]. */
  get FLATTENING(): number {
    return 1.0 / this.INV_FLATTENING;
  },
  /** Semi-minor axis (polar radius) b = a(1 - f) [m] (~6,356,752.314245 m). */
  get SEMI_MINOR_B_M(): number {
    return this.SEMI_MAJOR_A_M * (1.0 - this.FLATTENING);
  },
  /** First eccentricity squared e² = 2f - f² [-]. */
  get ECCENTRICITY_SQ(): number {
    const f = this.FLATTENING;
    return 2.0 * f - f * f;
  },
  /** Simplified spherical Earth radius commonly used in aerospace approximations [m]. */
  SIMPLIFIED_SPHERE_R_M: 6_371_000.0,
} as const;

/**
 * US76 Table 4 — Reference geopotential levels, molecular-scale temperatures,
 * lapse rates, and pre-verified boundary base pressures (computed via exact
 * hydrostatic integration from P0 = 101,325 Pa).
 */
function buildUS76Layers(): readonly AtmosphericLayerDef[] {
  const raw: {
    index: number;
    name: string;
    hb: number;
    ht: number;
    Tb: number;
    L: number;
    description: string;
  }[] = [
    {
      index: 0,
      name: 'Troposphere',
      hb: 0,
      ht: 11_000,
      Tb: 288.15,
      L: -0.0065,
      description: 'Convective weather layer; temperature falls 6.5 K per geopotential km.',
    },
    {
      index: 1,
      name: 'Tropopause / Lower Stratosphere',
      hb: 11_000,
      ht: 20_000,
      Tb: 216.65,
      L: 0.0,
      description: 'Isothermal cruise corridor of commercial and supersonic transports (216.65 K).',
    },
    {
      index: 2,
      name: 'Stratosphere I',
      hb: 20_000,
      ht: 32_000,
      Tb: 216.65,
      L: 0.001,
      description: 'Ozone UV absorption initiates gentle warming (+1.0 K/km′).',
    },
    {
      index: 3,
      name: 'Stratosphere II',
      hb: 32_000,
      ht: 47_000,
      Tb: 228.65,
      L: 0.0028,
      description: 'Strong radiative ozone heating (+2.8 K/km′); high-altitude sounding zone.',
    },
    {
      index: 4,
      name: 'Stratopause',
      hb: 47_000,
      ht: 51_000,
      Tb: 270.65,
      L: 0.0,
      description: 'Isothermal temperature maximum of the middle atmosphere (−2.5 °C).',
    },
    {
      index: 5,
      name: 'Mesosphere I',
      hb: 51_000,
      ht: 71_000,
      Tb: 270.65,
      L: -0.0028,
      description: 'Radiative cooling produces steep temperature decline (−2.8 K/km′).',
    },
    {
      index: 6,
      name: 'Mesosphere II',
      hb: 71_000,
      ht: US76_MAX_GEOPOTENTIAL_M,
      Tb: 214.65,
      L: -0.002,
      description: 'Upper mesosphere up to 86 km geometric (84.852 km′); M/M₀ starts declining above 80 km.',
    },
  ];

  const R = US76.R_AIR;
  const g0 = US76.G0;
  const r0 = US76.R0_EARTH_EFF;
  let currentP = US76.P0;

  return raw.map((layer) => {
    const basePressurePa = currentP;
    const dh = layer.ht - layer.hb;
    if (layer.L === 0) {
      currentP = basePressurePa * Math.exp((-g0 * dh) / (R * layer.Tb));
    } else {
      const Tnext = layer.Tb + layer.L * dh;
      currentP = basePressurePa * Math.pow(layer.Tb / Tnext, g0 / (R * layer.L));
    }
    return {
      index: layer.index,
      name: layer.name,
      geopotentialBaseM: layer.hb,
      geopotentialTopM: layer.ht,
      geometricBaseM: (r0 * layer.hb) / (r0 - layer.hb),
      geometricTopM: (r0 * layer.ht) / (r0 - layer.ht),
      baseTemperatureK: layer.Tb,
      lapseRateKPerM: layer.L,
      basePressurePa,
      description: layer.description,
    };
  });
}

export const US76_LAYERS: readonly AtmosphericLayerDef[] = buildUS76Layers();

/**
 * US76 Table 8 — Mean molecular-weight ratio M / M0 vs geometric altitude Z (80–86 km).
 * Below 80 km geometric, M/M0 = 1.000000 (well-mixed homosphere).
 * Above 80 km geometric, dissociation/diffusive onset slightly lowers M/M0.
 * Values from NASA-TM-X-74335 Table 8 (0.5 km steps from 80.0 km to 86.0 km).
 */
export const US76_TABLE8_MM0: readonly (readonly [number, number])[] = [
  [80_000, 1.0],
  [80_500, 0.999996],
  [81_000, 0.999989],
  [81_500, 0.999978],
  [82_000, 0.99996],
  [82_500, 0.999935],
  [83_000, 0.999902],
  [83_500, 0.99986],
  [84_000, 0.999807],
  [84_500, 0.999743],
  [85_000, 0.999672],
  [85_500, 0.999614],
  [86_000, 0.999579],
] as const;

/**
 * US76 Table 3 — Assumed sea-level dry-air fractional volume composition (to 86 km).
 */
export const DRY_AIR_COMPOSITION: readonly {
  readonly species: string;
  readonly formula: string;
  readonly moleFraction: number;
  readonly molarMassKgKmol: number;
}[] = [
  { species: 'Nitrogen', formula: 'N₂', moleFraction: 0.78084, molarMassKgKmol: 28.0134 },
  { species: 'Oxygen', formula: 'O₂', moleFraction: 0.209476, molarMassKgKmol: 31.9988 },
  { species: 'Argon', formula: 'Ar', moleFraction: 0.00934, molarMassKgKmol: 39.948 },
  { species: 'Carbon Dioxide', formula: 'CO₂', moleFraction: 0.000314, molarMassKgKmol: 44.00995 },
  { species: 'Neon', formula: 'Ne', moleFraction: 0.00001818, molarMassKgKmol: 20.183 },
  { species: 'Helium', formula: 'He', moleFraction: 0.00000524, molarMassKgKmol: 4.0026 },
  { species: 'Krypton', formula: 'Kr', moleFraction: 0.00000114, molarMassKgKmol: 83.8 },
  { species: 'Xenon', formula: 'Xe', moleFraction: 0.000000087, molarMassKgKmol: 131.3 },
  { species: 'Methane', formula: 'CH₄', moleFraction: 0.000002, molarMassKgKmol: 16.04303 },
  { species: 'Hydrogen', formula: 'H₂', moleFraction: 0.0000005, molarMassKgKmol: 2.01594 },
] as const;

/**
 * Ideal-gas presets for exploring how γ and R_specific affect the speed of sound.
 * Reference values near 300 K / low pressure (calorically perfect regime).
 */
export const GAS_PRESETS: readonly GasPreset[] = [
  {
    id: 'dry-air',
    name: 'Dry Air (US76)',
    formula: 'N₂/O₂/Ar mix',
    gamma: US76.GAMMA,
    molarMassKgMol: US76.M0,
    specificGasConstantJkgK: US76.R_AIR,
    referenceTempK: 288.15,
    validTempRangeK: [100, 600],
    notes: 'Calorically perfect assumption holds well below ~600 K; above ~800 K O₂/N₂ vibrational excitation reduces γ.',
    source: 'NOAA/NASA/USAF US76 (NASA-TM-X-74335)',
  },
  {
    id: 'nitrogen',
    name: 'Nitrogen',
    formula: 'N₂',
    gamma: 1.4,
    molarMassKgMol: 0.0280134,
    specificGasConstantJkgK: CODATA_SI.MOLAR_GAS_R / 0.0280134,
    referenceTempK: 300,
    validTempRangeK: [100, 600],
    notes: 'Diatomic gas; dominates Earth air. Vibrational modes begin exciting above ~600–800 K.',
    source: 'NIST Chemistry WebBook (CODATA 2019 SI R)',
  },
  {
    id: 'helium',
    name: 'Helium',
    formula: 'He',
    gamma: 5 / 3,
    molarMassKgMol: 0.004002602,
    specificGasConstantJkgK: CODATA_SI.MOLAR_GAS_R / 0.004002602,
    referenceTempK: 300,
    validTempRangeK: [20, 3000],
    notes: 'Monatomic gas with γ = 5/3 (~1.6667) and very low molar mass; high speed of sound (~1019 m/s at 300 K).',
    source: 'NIST Chemistry WebBook (IUPAC atomic weight)',
  },
  {
    id: 'carbon-dioxide',
    name: 'Carbon Dioxide (Mars-like)',
    formula: 'CO₂',
    gamma: 1.289,
    molarMassKgMol: 0.0440095,
    specificGasConstantJkgK: CODATA_SI.MOLAR_GAS_R / 0.0440095,
    referenceTempK: 300,
    validTempRangeK: [216, 400],
    notes: 'Polyatomic molecule with lower γ and higher molar mass; γ varies noticeably with temperature even near 300 K.',
    source: 'NIST Chemistry WebBook (ideal-gas approximation near 300 K)',
  },
  {
    id: 'methane',
    name: 'Methane',
    formula: 'CH₄',
    gamma: 1.307,
    molarMassKgMol: 0.0160425,
    specificGasConstantJkgK: CODATA_SI.MOLAR_GAS_R / 0.0160425,
    referenceTempK: 300,
    validTempRangeK: [120, 400],
    notes: 'Light polyatomic fuel gas; γ drops rapidly above 400 K as vibrational degrees of freedom activate.',
    source: 'NIST Chemistry WebBook (ideal-gas approximation near 300 K)',
  },
  {
    id: 'hydrogen',
    name: 'Hydrogen',
    formula: 'H₂',
    gamma: 1.405,
    molarMassKgMol: 0.00201588,
    specificGasConstantJkgK: CODATA_SI.MOLAR_GAS_R / 0.00201588,
    referenceTempK: 300,
    validTempRangeK: [100, 600],
    notes: 'Lightest molecular gas; produces the highest ideal-gas acoustic velocity (~1319 m/s at 300 K).',
    source: 'NIST Chemistry WebBook (ideal-gas approximation near 300 K)',
  },
] as const;

/**
 * Exact NIST SP 811 / International Yard and Pound Agreement conversion factors.
 * All conversions normalize through SI base units.
 */
export const EXACT_CONVERSIONS = {
  /** Exact international foot in meters (1959 agreement). */
  M_PER_FT: 0.3048,
  /** Exact international statute mile in meters (5280 ft). */
  M_PER_MI: 1609.344,
  /** Exact international nautical mile in meters (CGPM / NIST SP 811). */
  M_PER_NMI: 1852.0,
  /** Exact km/h per m/s. */
  KMH_PER_MS: 3.6,
  /** Exact mph per m/s (= 3600 / 1609.344 = 2.2369362920544025...). */
  MPH_PER_MS: 3600 / 1609.344,
  /** Exact knots per m/s (= 3600 / 1852 = 1.9438444924406048...). */
  KN_PER_MS: 3600 / 1852,
  /** Exact ft/s per m/s (= 1 / 0.3048). */
  FTS_PER_MS: 1 / 0.3048,
  /** Exact Pascals per standard atmosphere. */
  PA_PER_ATM: 101_325,
  /** Exact Pascals per inch of mercury (conventional 0 °C, NIST SP 811). */
  PA_PER_INHG: 3386.389,
  /** Exact Pascals per mmHg / Torr (conventional). */
  PA_PER_MMHG: 101_325 / 760,
  /** Exact Pascals per psi (NIST SP 811). */
  PA_PER_PSI: 6894.757293168361,
} as const;

/**
 * Illustrative benchmark speeds for contextual comparison (explicitly labeled as nominal reference values).
 */
export const BENCHMARK_PRESETS: readonly {
  readonly id: string;
  readonly label: string;
  readonly mach: number;
  readonly altitudeM: number;
  readonly context: string;
}[] = [
  { id: 'cruise', label: 'Subsonic Airliner', mach: 0.85, altitudeM: 11_000, context: 'Typical long-haul cruise in lower stratosphere (transonic onset region).' },
  { id: 'sonic', label: 'Sound Barrier', mach: 1.0, altitudeM: 0, context: 'Exact acoustic propagation match (M = 1.00, Mach angle μ = 90°).' },
  { id: 'concorde', label: 'Supersonic Transport', mach: 2.02, altitudeM: 18_000, context: 'Nominal Concorde cruise regime at ~18 km stratospheric altitude.' },
  { id: 'sr71', label: 'High-Altitude Recon', mach: 3.2, altitudeM: 25_000, context: 'Nominal SR-71 cruise regime; stagnation heating becomes critical.' },
  { id: 'hypersonic', label: 'Hypersonic Threshold', mach: 5.0, altitudeM: 30_000, context: 'Conventional aerodynamic onset of hypersonic physics (thin shock layers).' },
  { id: 'x15', label: 'Rocket Research Craft', mach: 6.7, altitudeM: 31_100, context: 'Nominal X-15 peak Mach benchmark (real-gas chemistry begins above ~M 5–8).' },
] as const;

/**
 * Curated world route corridors for the Earth Travel Simulator (clearly labeled illustrative great-circle paths).
 */
export const ILLUSTRATIVE_ROUTES: readonly {
  readonly id: string;
  readonly label: string;
  readonly origin: { readonly name: string; readonly latDeg: number; readonly lonDeg: number };
  readonly destination: { readonly name: string; readonly latDeg: number; readonly lonDeg: number };
  readonly note: string;
}[] = [
  {
    id: 'lhr-jfk',
    label: 'London (LHR) → New York (JFK)',
    origin: { name: 'London', latDeg: 51.47, lonDeg: -0.4543 },
    destination: { name: 'New York', latDeg: 40.6413, lonDeg: -73.7781 },
    note: 'Classic North Atlantic great-circle corridor (~5,540 km spherical R₁ approximation).',
  },
  {
    id: 'sfo-nrt',
    label: 'San Francisco (SFO) → Tokyo (NRT)',
    origin: { name: 'San Francisco', latDeg: 37.6213, lonDeg: -122.379 },
    destination: { name: 'Tokyo', latDeg: 35.772, lonDeg: 140.3929 },
    note: 'Trans-Pacific great-circle corridor (~8,226 km spherical R₁ approximation).',
  },
  {
    id: 'bom-lhr',
    label: 'Mumbai (BOM) → London (LHR)',
    origin: { name: 'Mumbai', latDeg: 19.0896, lonDeg: 72.8656 },
    destination: { name: 'London', latDeg: 51.47, lonDeg: -0.4543 },
    note: 'Eurasian corridor (~7,212 km spherical R₁ approximation).',
  },
  {
    id: 'syd-lax',
    label: 'Sydney (SYD) → Los Angeles (LAX)',
    origin: { name: 'Sydney', latDeg: -33.9399, lonDeg: 151.1753 },
    destination: { name: 'Los Angeles', latDeg: 33.9416, lonDeg: -118.4085 },
    note: 'South-to-North Pacific crossing (~12,061 km spherical R₁ approximation).',
  },
] as const;
