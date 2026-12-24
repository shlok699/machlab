/**
 * MACHLAB Standalone Physics Engine — Core Types
 * Zero DOM, React, or Three.js dependencies.
 */

export type WarningSeverity = 'info' | 'warning' | 'error';

export type WarningCode =
  | 'BELOW_SEA_LEVEL_EXT'
  | 'OUT_OF_RANGE_ALTITUDE'
  | 'MOLECULAR_WEIGHT_TRANSITION'
  | 'ISA_TEMPERATURE_OFFSET'
  | 'HIGH_TEMP_VIBRATIONAL'
  | 'HIGH_TEMP_DISSOCIATION'
  | 'LOW_TEMP_CONDENSATION'
  | 'HYPERSONIC_REAL_GAS'
  | 'RAREFIED_FLOW_KNUDSEN'
  | 'TRANSONIC_COMPLEXITY'
  | 'NON_PHYSICAL_INPUT'
  | 'EXTRAPOLATION_BLOCKED'
  | 'NUMERICAL_UNDERFLOW';

export interface PhysicsWarning {
  readonly code: WarningCode;
  readonly severity: WarningSeverity;
  readonly title: string;
  readonly message: string;
  readonly reference?: string;
}

export type VelocityUnit = 'm/s' | 'km/h' | 'mph' | 'kn' | 'ft/s' | 'km/s';
export type DistanceUnit = 'm' | 'km' | 'mi' | 'nmi' | 'ft';
export type TimeUnit = 's' | 'min' | 'h' | 'd';
export type AltitudeUnit = 'm' | 'km' | 'ft';
export type AltitudeBasis = 'geometric' | 'geopotential';
export type TemperatureUnit = 'K' | 'C' | 'F' | 'R';
export type PressureUnit = 'Pa' | 'hPa' | 'kPa' | 'bar' | 'atm' | 'psi' | 'inHg' | 'mmHg';

export type EarthReferenceId =
  | 'wgs84-equatorial'
  | 'wgs84-meridional'
  | 'iugg-mean-sphere'
  | 'wgs84-authalic'
  | 'simplified-sphere-6371';

export interface EarthReference {
  readonly id: EarthReferenceId;
  readonly label: string;
  readonly shortLabel: string;
  readonly circumferenceM: number;
  readonly radiusM: number | null;
  readonly description: string;
  readonly formula: string;
  readonly reference: string;
}

export type FlightRegimeId =
  | 'stationary'
  | 'incompressible-subsonic'
  | 'compressible-subsonic'
  | 'transonic'
  | 'supersonic'
  | 'hypersonic'
  | 'high-hypersonic';

export interface FlightRegimeInfo {
  readonly id: FlightRegimeId;
  readonly label: string;
  readonly rangeLabel: string;
  readonly accentToken: 'cyan' | 'amber' | 'coral' | 'slate';
  readonly physicalNotes: string;
}

export interface AtmosphericLayerDef {
  readonly index: number;
  readonly name: string;
  readonly geopotentialBaseM: number;
  readonly geopotentialTopM: number;
  readonly geometricBaseM: number;
  readonly geometricTopM: number;
  readonly baseTemperatureK: number;
  readonly lapseRateKPerM: number;
  readonly basePressurePa: number;
  readonly description: string;
}

export interface AtmosphereInput {
  /** Altitude value in meters. */
  readonly altitudeM: number;
  /** Whether altitudeM represents geometric (Z) or geopotential (H) altitude. */
  readonly basis?: AltitudeBasis;
  /** Optional temperature deviation from standard atmosphere (ΔT in K or °C). */
  readonly isaTemperatureOffsetK?: number;
  /** Ratio of specific heats γ (defaults to US76 dry air 1.400). */
  readonly gamma?: number;
  /** Molar gas constant override (defaults to US76 R* = 8.31432 J/(mol·K)). */
  readonly universalGasConstant?: number;
  /** Optional: explicit custom atmospheric state bypassing US76. */
  readonly custom?: {
    readonly temperatureK: number;
    readonly pressurePa?: number;
    readonly specificGasConstant?: number;
    readonly gamma?: number;
    readonly label?: string;
  };
}

export interface AtmosphereState {
  readonly source: 'us76' | 'us76-offset' | 'custom-gas';
  readonly inValidRange: boolean;
  readonly status: 'valid' | 'extended' | 'out_of_range' | 'invalid';
  readonly label: string;
  readonly geometricAltitudeM: number;
  readonly geopotentialAltitudeM: number;
  readonly layerIndex: number | null;
  readonly layerName: string;
  readonly lapseRateKPerM: number | null;
  /** Molecular-scale temperature T_M = T * (M0 / M) in K. */
  readonly molecularScaleTemperatureK: number | null;
  /** Kinetic absolute temperature T in K. */
  readonly temperatureK: number | null;
  readonly standardTemperatureK: number | null;
  readonly isaOffsetK: number;
  /** Static pressure P in Pa. */
  readonly pressurePa: number | null;
  /** Mass density ρ in kg/m³. */
  readonly densityKgM3: number | null;
  /** Local gravitational acceleration g(Z) in m/s². */
  readonly gravityMS2: number | null;
  /** Mean molecular weight ratio M / M0 (1.0 below 80 km geometric in US76). */
  readonly molecularWeightRatio: number;
  /** Effective mean molecular weight M in kg/mol. */
  readonly molarMassKgMol: number;
  /** Effective specific gas constant R_specific = R* / M in J/(kg·K). */
  readonly specificGasConstantJkgK: number;
  readonly gamma: number;
  /** Local calorically perfect ideal-gas speed of sound in m/s. */
  readonly speedOfSoundMS: number | null;
  /** Sutherland dynamic viscosity μ in Pa·s (kg/(m·s)). */
  readonly dynamicViscosityPaS: number | null;
  /** Kinematic viscosity ν = μ / ρ in m²/s. */
  readonly kinematicViscosityM2S: number | null;
  /** Number density n in molecules/m³. */
  readonly numberDensityM3: number | null;
  /** Mean free path λ in m (hard-sphere US76 approximation). */
  readonly meanFreePathM: number | null;
  /** Pressure scale height H_p = R_specific * T_M / g in m. */
  readonly pressureScaleHeightM: number | null;
  readonly warnings: readonly PhysicsWarning[];
}

export interface GasPreset {
  readonly id: string;
  readonly name: string;
  readonly formula: string;
  readonly gamma: number;
  readonly molarMassKgMol: number;
  readonly specificGasConstantJkgK: number;
  readonly referenceTempK: number;
  readonly validTempRangeK: readonly [number, number];
  readonly notes: string;
  readonly source: string;
}

export interface IsentropicRatios {
  /** Stagnation-to-static temperature ratio T0 / T. */
  readonly temperatureRatio: number;
  /** Stagnation-to-static pressure ratio P0 / P. */
  readonly pressureRatio: number;
  /** Stagnation-to-static density ratio ρ0 / ρ. */
  readonly densityRatio: number;
  /** Recovery/stagnation static temperature T0 in K (if ambient T given). */
  readonly stagnationTemperatureK: number | null;
  /** Stagnation pressure P0 in Pa (if ambient P given). */
  readonly stagnationPressurePa: number | null;
}

export interface NormalShockRatios {
  readonly downstreamMach: number;
  readonly pressureRatioP2P1: number;
  readonly densityRatioRho2Rho1: number;
  readonly temperatureRatioT2T1: number;
  readonly totalPressureRatioP02P01: number;
}

export interface MachCalculationResult {
  readonly mach: number;
  readonly velocityMS: number;
  readonly speedOfSoundMS: number;
  readonly regime: FlightRegimeInfo;
  /** Mach angle μ = arcsin(1/M) in radians for M >= 1, else null. */
  readonly machAngleRad: number | null;
  /** Mach angle μ in degrees for M >= 1, else null. */
  readonly machAngleDeg: number | null;
  /** Dynamic pressure q = 0.5 * ρ * V² in Pa (null if ρ unknown). */
  readonly dynamicPressurePa: number | null;
  /** Ideal-gas isentropic stagnation ratios (calorically perfect γ constant). */
  readonly isentropic: IsentropicRatios;
  /** Inviscid ideal-gas normal shock relations (M >= 1 only). */
  readonly normalShock: NormalShockRatios | null;
  /** Reference travel time for selected distance in seconds (null if invalid/zero V). */
  readonly travelTimeS: number | null;
  /** Reference Earth circumnavigation time in seconds. */
  readonly earthOrbitTimesS: Record<EarthReferenceId, number | null>;
  readonly atmosphere: AtmosphereState;
  readonly warnings: readonly PhysicsWarning[];
}

export interface ComparisonEntryInput {
  readonly id: string;
  readonly label: string;
  readonly mach: number;
  readonly colorToken: string;
  /** Optional preset altitude override; null inherits shared studio altitude. */
  readonly altitudeOverrideM: number | null;
}

export interface ComparisonEntryResult {
  readonly input: ComparisonEntryInput;
  readonly result: MachCalculationResult | null;
  readonly speedDisplay: number | null;
  readonly distanceForDurationM: number | null;
  readonly timeForDistanceS: number | null;
  readonly earthCircumferenceTimeS: number | null;
  readonly relativeToBaselineSpeed: number | null;
  readonly error: string | null;
}

export type SolverIntegrationStatus =
  | 'integrated'
  | 'external-backend'
  | 'reference-only'
  | 'planned';

export interface SolverStatusRecord {
  readonly id: string;
  readonly name: string;
  readonly organization: string;
  readonly category: string;
  readonly status: SolverIntegrationStatus;
  readonly executedInBrowser: boolean;
  readonly scope: string;
  readonly limitations: string;
  readonly url: string;
}

export interface ScientificReference {
  readonly id: string;
  readonly shortCode: string;
  readonly title: string;
  readonly authors: string;
  readonly year: string;
  readonly publication: string;
  readonly scope: string;
  readonly url: string;
}

export interface EquationRecord {
  readonly id: string;
  readonly symbolTitle: string;
  readonly formula: string;
  readonly variables: readonly { readonly symbol: string; readonly definition: string; readonly unit: string }[];
  readonly assumptions: readonly string[];
  readonly validity: string;
  readonly limitations: readonly string[];
  readonly references: readonly string[];
}

export interface ValidationResult<T> {
  readonly ok: boolean;
  readonly value: T | null;
  readonly error: string | null;
  readonly warnings: readonly PhysicsWarning[];
}
