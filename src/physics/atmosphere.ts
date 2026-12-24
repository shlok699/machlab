/**
 * MACHLAB Standalone Physics Engine — U.S. Standard Atmosphere 1976 Model
 *
 * Primary reference:
 *  NOAA, NASA, and USAF, "U.S. Standard Atmosphere, 1976",
 *  NASA-TM-X-74335 / NOAA-S/T 76-1562, October 1976.
 *
 * Validity range:
 *  - Standard homosphere profile: 0 m to 86,000 m geometric (0 to 84,852.05 m geopotential).
 *  - Below-sea-level linear extension: -5,000 m geometric to 0 m (note: ICAO Doc 7488 extends to -2,000 ft).
 *  - Above 86 km geometric: NOT extrapolated. Returns status 'out_of_range' with explicit warning.
 */

import { CODATA_SI, US76, US76_LAYERS, US76_MAX_GEOPOTENTIAL_M, US76_TABLE8_MM0 } from './constants';
import type { AtmosphereInput, AtmosphereState, AtmosphericLayerDef, PhysicsWarning } from './types';
import {
  isFiniteReal,
  validateGamma,
  validatePositiveNumber,
  validateTemperatureK,
  validateUS76GeometricAltitude,
} from './validation';

/** Convert geometric altitude Z [m] to geopotential altitude H [m] using US76 r0 = 6,356,766 m. */
export function geometricToGeopotential(geometricM: number): number {
  const r0 = US76.R0_EARTH_EFF;
  if (geometricM <= -r0) return Number.NaN;
  return (r0 * geometricM) / (r0 + geometricM);
}

/** Convert geopotential altitude H [m] to geometric altitude Z [m] using US76 r0 = 6,356,766 m. */
export function geopotentialToGeometric(geopotentialM: number): number {
  const r0 = US76.R0_EARTH_EFF;
  if (geopotentialM >= r0) return Number.NaN;
  return (r0 * geopotentialM) / (r0 - geopotentialM);
}

/** Local gravitational acceleration g(Z) [m/s²] under inverse-square spherical model in US76. */
export function localGravityMS2(geometricM: number): number {
  const r0 = US76.R0_EARTH_EFF;
  const ratio = r0 / (r0 + geometricM);
  return US76.G0 * ratio * ratio;
}

/**
 * Linear interpolation of US76 Table 8 mean molecular-weight ratio M / M0.
 * Strictly 1.0 below 80,000 m geometric; interpolated across 80–86 km geometric.
 */
export function molecularWeightRatio(geometricM: number): number {
  if (geometricM <= US76.MOLECULAR_WEIGHT_DEPARTURE_Z_M) {
    return 1.0;
  }
  const table = US76_TABLE8_MM0;
  if (geometricM >= table[table.length - 1][0]) {
    return table[table.length - 1][1];
  }
  for (let i = 0; i < table.length - 1; i += 1) {
    const [z0, m0] = table[i];
    const [z1, m1] = table[i + 1];
    if (geometricM >= z0 && geometricM <= z1) {
      const t = (geometricM - z0) / (z1 - z0);
      return m0 + t * (m1 - m0);
    }
  }
  return 1.0;
}

/**
 * Dynamic viscosity μ [Pa·s = kg/(m·s)] via Sutherland's law (US76 Eq. 51).
 */
export function sutherlandViscosityPaS(kineticTemperatureK: number): number {
  if (kineticTemperatureK <= 0 || !Number.isFinite(kineticTemperatureK)) {
    return Number.NaN;
  }
  return (
    (US76.SUTHERLAND_BETA * Math.pow(kineticTemperatureK, 1.5)) /
    (kineticTemperatureK + US76.SUTHERLAND_S)
  );
}

function findLayerForGeopotential(h: number): AtmosphericLayerDef {
  if (h < 0) return US76_LAYERS[0];
  for (let i = 0; i < US76_LAYERS.length - 1; i += 1) {
    const layer = US76_LAYERS[i];
    if (h >= layer.geopotentialBaseM && h < layer.geopotentialTopM) {
      return layer;
    }
  }
  return US76_LAYERS[US76_LAYERS.length - 1];
}

/**
 * Evaluates atmospheric state from U.S. Standard Atmosphere 1976 OR a custom ideal-gas state.
 * Never silently extrapolates beyond [-5,000 m, +86,000 m] geometric.
 */
export function computeAtmosphere(input: AtmosphereInput): AtmosphereState {
  const warnings: PhysicsWarning[] = [];
  const basis = input.basis ?? 'geometric';
  const rStar = input.universalGasConstant ?? US76.R_STAR;

  // Custom homogeneous gas override (bypasses US76 profile)
  if (input.custom) {
    const tCheck = validateTemperatureK(input.custom.temperatureK);
    const gammaVal = input.custom.gamma ?? US76.GAMMA;
    const gCheck = validateGamma(gammaVal);
    const rSpec = input.custom.specificGasConstant ?? US76.R_AIR;
    const rCheck = validatePositiveNumber(rSpec, 'Specific gas constant R');
    const pRaw = input.custom.pressurePa;
    const pValid = pRaw !== undefined ? validatePositiveNumber(pRaw, 'Static pressure P') : null;

    warnings.push(...tCheck.warnings, ...gCheck.warnings, ...rCheck.warnings);
    if (!tCheck.ok || !gCheck.ok || !rCheck.ok || (pValid && !pValid.ok)) {
      const errMsg = tCheck.error ?? gCheck.error ?? rCheck.error ?? pValid?.error ?? 'Invalid custom gas parameters.';
      warnings.push({
        code: 'NON_PHYSICAL_INPUT',
        severity: 'error',
        title: 'Invalid Custom Atmosphere Input',
        message: errMsg,
      });
      return {
        source: 'custom-gas',
        inValidRange: false,
        status: 'invalid',
        label: input.custom.label ?? 'Custom Ideal Gas',
        geometricAltitudeM: input.altitudeM,
        geopotentialAltitudeM: geometricToGeopotential(input.altitudeM),
        layerIndex: null,
        layerName: 'Custom Gas State',
        lapseRateKPerM: null,
        molecularScaleTemperatureK: null,
        temperatureK: null,
        standardTemperatureK: null,
        isaOffsetK: 0,
        pressurePa: null,
        densityKgM3: null,
        gravityMS2: null,
        molecularWeightRatio: 1,
        molarMassKgMol: rStar / (rSpec > 0 ? rSpec : US76.R_AIR),
        specificGasConstantJkgK: rSpec,
        gamma: gammaVal,
        speedOfSoundMS: null,
        dynamicViscosityPaS: null,
        kinematicViscosityM2S: null,
        numberDensityM3: null,
        meanFreePathM: null,
        pressureScaleHeightM: null,
        warnings,
      };
    }

    const T = input.custom.temperatureK;
    const P = pRaw !== undefined ? pRaw : null;
    const rho = P !== null ? P / (rSpec * T) : null;
    const speedOfSound = Math.sqrt(gammaVal * rSpec * T);
    const isDryAirLike =
      Math.abs(rSpec - US76.R_AIR) < 0.05 && Math.abs(gammaVal - US76.GAMMA) < 0.01;
    const mu = isDryAirLike ? sutherlandViscosityPaS(T) : null;
    const nu = mu !== null && rho !== null ? mu / rho : null;
    const nDens = P !== null ? P / (CODATA_SI.BOLTZMANN_K * T) : null;

    return {
      source: 'custom-gas',
      inValidRange: true,
      status: 'valid',
      label: input.custom.label ?? 'Custom Ideal Gas',
      geometricAltitudeM: 0,
      geopotentialAltitudeM: 0,
      layerIndex: null,
      layerName: input.custom.label ?? 'Custom Ideal Gas',
      lapseRateKPerM: null,
      molecularScaleTemperatureK: T,
      temperatureK: T,
      standardTemperatureK: T,
      isaOffsetK: 0,
      pressurePa: P,
      densityKgM3: rho,
      gravityMS2: US76.G0,
      molecularWeightRatio: 1,
      molarMassKgMol: (input.universalGasConstant ?? CODATA_SI.MOLAR_GAS_R) / rSpec,
      specificGasConstantJkgK: rSpec,
      gamma: gammaVal,
      speedOfSoundMS: speedOfSound,
      dynamicViscosityPaS: mu,
      kinematicViscosityM2S: nu,
      numberDensityM3: nDens,
      meanFreePathM: null,
      pressureScaleHeightM: null,
      warnings,
    };
  }

  // Validate gamma and R*
  const gammaVal = input.gamma ?? US76.GAMMA;
  const gCheck = validateGamma(gammaVal);
  warnings.push(...gCheck.warnings);
  if (!gCheck.ok || !isFiniteReal(rStar) || rStar <= 0) {
    warnings.push({
      code: 'NON_PHYSICAL_INPUT',
      severity: 'error',
      title: 'Invalid Thermodynamic Constant',
      message: gCheck.error ?? 'Universal gas constant R* must be finite and positive.',
    });
    return emptyInvalidState(input.altitudeM, basis, gammaVal, rStar, warnings);
  }

  if (
    input.isaTemperatureOffsetK !== undefined &&
    !isFiniteReal(input.isaTemperatureOffsetK)
  ) {
    return emptyInvalidState(input.altitudeM, basis, gammaVal, rStar, [
      ...warnings,
      {
        code: 'NON_PHYSICAL_INPUT',
        severity: 'error',
        title: 'Invalid ISA Temperature Offset',
        message: 'ISA temperature deviation ΔT must be a finite real number (in Kelvin).',
      },
    ]);
  }

  if (!isFiniteReal(input.altitudeM)) {
    return emptyInvalidState(input.altitudeM, basis, gammaVal, rStar, [
      ...warnings,
      {
        code: 'NON_PHYSICAL_INPUT',
        severity: 'error',
        title: 'Invalid Altitude',
        message: 'Altitude must be a finite real number in meters.',
      },
    ]);
  }

  if (basis === 'geopotential' && input.altitudeM >= US76.R0_EARTH_EFF) {
    return emptyInvalidState(input.altitudeM, basis, gammaVal, rStar, [
      ...warnings,
      {
        code: 'OUT_OF_RANGE_ALTITUDE',
        severity: 'error',
        title: 'Geopotential Altitude Singularity',
        message: `Geopotential altitude H must be strictly below r₀ (${(US76.R0_EARTH_EFF / 1000).toFixed(3)} km′) because Z = r₀·H / (r₀ − H) diverges at H = r₀.`,
        reference: 'NASA-TM-X-74335',
      },
    ]);
  }

  if (basis === 'geometric' && input.altitudeM <= -US76.R0_EARTH_EFF) {
    return emptyInvalidState(input.altitudeM, basis, gammaVal, rStar, [
      ...warnings,
      {
        code: 'OUT_OF_RANGE_ALTITUDE',
        severity: 'error',
        title: 'Geometric Altitude Singularity',
        message: `Geometric altitude Z must exceed −r₀ (−${(US76.R0_EARTH_EFF / 1000).toFixed(3)} km).`,
        reference: 'NASA-TM-X-74335',
      },
    ]);
  }

  const geometricM = basis === 'geometric' ? input.altitudeM : geopotentialToGeometric(input.altitudeM);
  const geopotentialM = basis === 'geopotential' ? input.altitudeM : geometricToGeopotential(input.altitudeM);

  const altCheck = validateUS76GeometricAltitude(geometricM);
  warnings.push(...altCheck.warnings);

  if (!altCheck.inValidRange) {
    return {
      source: 'us76',
      inValidRange: false,
      status: altCheck.status,
      label: 'U.S. Standard Atmosphere 1976',
      geometricAltitudeM: geometricM,
      geopotentialAltitudeM: geopotentialM,
      layerIndex: null,
      layerName: geometricM > US76.MAX_GEOMETRIC_ALTITUDE_M ? 'Above Mesopause (Out of US76 Homosphere Range)' : 'Below Tabulated Range',
      lapseRateKPerM: null,
      molecularScaleTemperatureK: null,
      temperatureK: null,
      standardTemperatureK: null,
      isaOffsetK: input.isaTemperatureOffsetK ?? 0,
      pressurePa: null,
      densityKgM3: null,
      gravityMS2: geometricM > -US76.R0_EARTH_EFF ? localGravityMS2(geometricM) : null,
      molecularWeightRatio: molecularWeightRatio(Math.min(geometricM, US76.MAX_GEOMETRIC_ALTITUDE_M)),
      molarMassKgMol: US76.M0,
      specificGasConstantJkgK: rStar / US76.M0,
      gamma: gammaVal,
      speedOfSoundMS: null,
      dynamicViscosityPaS: null,
      kinematicViscosityM2S: null,
      numberDensityM3: null,
      meanFreePathM: null,
      pressureScaleHeightM: null,
      warnings,
    };
  }

  // Hydrostatic integration within matching US76 layer
  const layer = findLayerForGeopotential(geopotentialM);
  const R_air = rStar / US76.M0;
  const g0 = US76.G0;
  const dh = geopotentialM - layer.geopotentialBaseM;
  const standardTM = layer.baseTemperatureK + layer.lapseRateKPerM * dh;

  let pressurePa: number;
  if (layer.lapseRateKPerM === 0) {
    pressurePa = layer.basePressurePa * Math.exp((-g0 * dh) / (R_air * layer.baseTemperatureK));
  } else {
    pressurePa =
      layer.basePressurePa *
      Math.pow(layer.baseTemperatureK / standardTM, g0 / (R_air * layer.lapseRateKPerM));
  }

  const mm0 = molecularWeightRatio(geometricM);
  const standardKineticT = standardTM * mm0;

  // Apply optional ISA temperature offset ΔT (constant static pressure convention)
  const isaOffsetK = input.isaTemperatureOffsetK ?? 0;
  const hasOffset = Math.abs(isaOffsetK) > 1e-9;
  const kineticT = standardKineticT + isaOffsetK;
  const tCheck = validateTemperatureK(kineticT);
  warnings.push(...tCheck.warnings);

  if (!tCheck.ok) {
    warnings.push({
      code: 'NON_PHYSICAL_INPUT',
      severity: 'error',
      title: 'Invalid Resulting Temperature',
      message: tCheck.error ?? 'ISA temperature deviation pushes absolute temperature to ≤ 0 K.',
    });
    return emptyInvalidState(geometricM, 'geometric', gammaVal, rStar, warnings);
  }

  if (hasOffset) {
    warnings.push({
      code: 'ISA_TEMPERATURE_OFFSET',
      severity: 'info',
      title: `ISA ${isaOffsetK >= 0 ? '+' : ''}${isaOffsetK.toFixed(1)} K Deviation Applied`,
      message: 'Off-standard temperature shifts density (via ideal gas law) and speed of sound while holding static pressure at the standard US76 pressure altitude.',
      reference: 'Standard aeronautical ISA±ΔT convention',
    });
  }

  const molecularScaleT = kineticT / mm0;
  const effectiveM = US76.M0 * mm0;
  const effectiveR = rStar / effectiveM;
  // Exact equivalence: sqrt(gamma * R_air * T_M) === sqrt(gamma * (R*/M) * T)
  const speedOfSoundMS = Math.sqrt(gammaVal * R_air * molecularScaleT);
  const densityKgM3 = pressurePa / (R_air * molecularScaleT);
  const gLocal = localGravityMS2(geometricM);
  const mu = sutherlandViscosityPaS(kineticT);
  const nu = mu / densityKgM3;
  const numberDensityM3 = (US76.AVOGADRO * pressurePa) / (rStar * kineticT);
  const meanFreePathM =
    1.0 / (Math.SQRT2 * Math.PI * US76.COLLISION_DIAMETER_M * US76.COLLISION_DIAMETER_M * numberDensityM3);
  const pressureScaleHeightM = (R_air * molecularScaleT) / gLocal;

  return {
    source: hasOffset ? 'us76-offset' : 'us76',
    inValidRange: true,
    status: altCheck.status,
    label: hasOffset
      ? `US76 (ISA ${isaOffsetK >= 0 ? '+' : ''}${isaOffsetK.toFixed(1)} K)`
      : 'U.S. Standard Atmosphere 1976',
    geometricAltitudeM: geometricM,
    geopotentialAltitudeM: geopotentialM,
    layerIndex: layer.index,
    layerName: geometricM < 0 ? 'Troposphere (Below MSL Extension)' : layer.name,
    lapseRateKPerM: layer.lapseRateKPerM,
    molecularScaleTemperatureK: molecularScaleT,
    temperatureK: kineticT,
    standardTemperatureK: standardKineticT,
    isaOffsetK,
    pressurePa,
    densityKgM3,
    gravityMS2: gLocal,
    molecularWeightRatio: mm0,
    molarMassKgMol: effectiveM,
    specificGasConstantJkgK: effectiveR,
    gamma: gammaVal,
    speedOfSoundMS,
    dynamicViscosityPaS: mu,
    kinematicViscosityM2S: nu,
    numberDensityM3,
    meanFreePathM,
    pressureScaleHeightM,
    warnings,
  };
}

function emptyInvalidState(
  altM: number,
  basis: 'geometric' | 'geopotential',
  gamma: number,
  rStar: number,
  warnings: PhysicsWarning[],
): AtmosphereState {
  return {
    source: 'us76',
    inValidRange: false,
    status: 'invalid',
    label: 'U.S. Standard Atmosphere 1976',
    geometricAltitudeM: basis === 'geometric' ? altM : Number.NaN,
    geopotentialAltitudeM: basis === 'geopotential' ? altM : Number.NaN,
    layerIndex: null,
    layerName: 'Invalid Input',
    lapseRateKPerM: null,
    molecularScaleTemperatureK: null,
    temperatureK: null,
    standardTemperatureK: null,
    isaOffsetK: 0,
    pressurePa: null,
    densityKgM3: null,
    gravityMS2: null,
    molecularWeightRatio: 1,
    molarMassKgMol: US76.M0,
    specificGasConstantJkgK: isFiniteReal(rStar) && rStar > 0 ? rStar / US76.M0 : US76.R_AIR,
    gamma,
    speedOfSoundMS: null,
    dynamicViscosityPaS: null,
    kinematicViscosityM2S: null,
    numberDensityM3: null,
    meanFreePathM: null,
    pressureScaleHeightM: null,
    warnings,
  };
}

/**
 * Samples the US76 vertical profile across [minZ, maxZ] geometric altitude for charts and 3D probes.
 */
export function sampleUS76Profile(
  steps = 87,
  minGeometricM = 0,
  maxGeometricM = US76.MAX_GEOMETRIC_ALTITUDE_M,
  isaTemperatureOffsetK = 0,
): AtmosphereState[] {
  const safeMin = Math.max(US76.MIN_GEOMETRIC_ALTITUDE_M, minGeometricM);
  const safeMax = Math.min(US76.MAX_GEOMETRIC_ALTITUDE_M, maxGeometricM);
  const count = Math.max(2, Math.floor(steps));
  const samples: AtmosphereState[] = [];
  for (let i = 0; i < count; i += 1) {
    const z = safeMin + ((safeMax - safeMin) * i) / (count - 1);
    samples.push(computeAtmosphere({ altitudeM: z, basis: 'geometric', isaTemperatureOffsetK }));
  }
  return samples;
}

export { US76_MAX_GEOPOTENTIAL_M };
