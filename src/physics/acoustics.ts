/**
 * MACHLAB Standalone Physics Engine — Compressible Acoustics & Gas Dynamics
 *
 * All formulas apply to a calorically perfect ideal gas (constant γ = c_p / c_v),
 * continuum, inviscid, adiabatic flow unless explicitly noted otherwise.
 */

import { US76 } from './constants';
import type {
  FlightRegimeInfo,
  IsentropicRatios,
  NormalShockRatios,
} from './types';
import { isFiniteReal } from './validation';

/**
 * Speed of sound in a calorically perfect ideal gas:
 *   a = sqrt(γ · R_specific · T)
 * Throws RangeError if γ <= 1, R <= 0, T <= 0, or non-finite.
 */
export function speedOfSoundIdealGas(
  temperatureK: number,
  specificGasConstantJkgK: number = US76.R_AIR,
  gamma: number = US76.GAMMA,
): number {
  if (!isFiniteReal(temperatureK) || temperatureK <= 0) {
    throw new RangeError(`Absolute temperature T must be > 0 K, received ${temperatureK}`);
  }
  if (!isFiniteReal(specificGasConstantJkgK) || specificGasConstantJkgK <= 0) {
    throw new RangeError(`Specific gas constant R must be > 0, received ${specificGasConstantJkgK}`);
  }
  if (!isFiniteReal(gamma) || gamma <= 1.0) {
    throw new RangeError(`Specific heat ratio γ must be > 1.0, received ${gamma}`);
  }
  return Math.sqrt(gamma * specificGasConstantJkgK * temperatureK);
}

/**
 * Mach number definition: M = V / a.
 */
export function machNumber(velocityMS: number, speedOfSoundMS: number): number {
  if (!isFiniteReal(velocityMS) || velocityMS < 0) {
    throw new RangeError(`Velocity V must be finite and ≥ 0, received ${velocityMS}`);
  }
  if (!isFiniteReal(speedOfSoundMS) || speedOfSoundMS <= 0) {
    throw new RangeError(`Speed of sound a must be finite and > 0, received ${speedOfSoundMS}`);
  }
  return velocityMS / speedOfSoundMS;
}

/**
 * Velocity from Mach number: V = M · a.
 */
export function velocityFromMach(mach: number, speedOfSoundMS: number): number {
  if (!isFiniteReal(mach) || mach < 0) {
    throw new RangeError(`Mach number M must be finite and ≥ 0, received ${mach}`);
  }
  if (!isFiniteReal(speedOfSoundMS) || speedOfSoundMS <= 0) {
    throw new RangeError(`Speed of sound a must be finite and > 0, received ${speedOfSoundMS}`);
  }
  return mach * speedOfSoundMS;
}

/**
 * Mach wave half-angle μ = arcsin(1 / M) in radians.
 * Strictly defined for M >= 1 (returns 90° = π/2 at M = 1, null for M < 1).
 */
export function machAngleRad(mach: number): number | null {
  if (!isFiniteReal(mach) || mach < 1.0) {
    return null;
  }
  return Math.asin(Math.min(1.0, 1.0 / mach));
}

export function machAngleDeg(mach: number): number | null {
  const rad = machAngleRad(mach);
  return rad === null ? null : (rad * 180) / Math.PI;
}

/**
 * Conventional aerodynamic flight-regime classification (NASA Glenn / Anderson).
 * Note: Exact regime transitions depend on body geometry, thickness ratio, and angle of attack.
 */
export function classifyFlightRegime(mach: number): FlightRegimeInfo {
  if (!isFiniteReal(mach) || mach === 0) {
    return {
      id: 'stationary',
      label: 'Stationary',
      rangeLabel: 'M = 0',
      accentToken: 'slate',
      physicalNotes: 'Zero flow velocity relative to ambient medium; acoustic disturbances propagate symmetrically as concentric spheres.',
    };
  }
  if (mach < 0.3) {
    return {
      id: 'incompressible-subsonic',
      label: 'Incompressible Subsonic',
      rangeLabel: '0 < M < 0.3',
      accentToken: 'cyan',
      physicalNotes: 'Density variations remain below ~5%; incompressible Bernoulli aerodynamics provides a strong approximation.',
    };
  }
  if (mach < 0.8) {
    return {
      id: 'compressible-subsonic',
      label: 'Compressible Subsonic',
      rangeLabel: '0.3 ≤ M < 0.8',
      accentToken: 'cyan',
      physicalNotes: 'Pressure disturbances outrun the vehicle; density variations are non-negligible (Prandtl–Glauert corrections apply).',
    };
  }
  if (mach < 1.2) {
    return {
      id: 'transonic',
      label: 'Transonic',
      rangeLabel: '0.8 ≤ M < 1.2',
      accentToken: 'amber',
      physicalNotes: 'Mixed subsonic and supersonic flow pockets coexist. Local shock waves trigger sharp wave-drag rise near the critical Mach number.',
    };
  }
  if (mach < 5.0) {
    return {
      id: 'supersonic',
      label: 'Supersonic',
      rangeLabel: '1.2 ≤ M < 5.0',
      accentToken: 'coral',
      physicalNotes: 'Disturbances coalesce behind the Mach cone (μ = arcsin(1/M)). Oblique and normal shock waves govern pressure and temperature jumps.',
    };
  }
  if (mach < 10.0) {
    return {
      id: 'hypersonic',
      label: 'Hypersonic',
      rangeLabel: '5.0 ≤ M < 10.0',
      accentToken: 'coral',
      physicalNotes: 'Thin shock layers, entropy layers, and severe aerodynamic heating. Vibrational excitation begins reducing effective γ behind shocks.',
    };
  }
  return {
    id: 'high-hypersonic',
    label: 'High-Hypersonic / Re-entry',
    rangeLabel: 'M ≥ 10.0',
    accentToken: 'coral',
    physicalNotes: 'High-enthalpy real-gas chemistry (dissociation, ionization, radiative heating) dominates. Calorically perfect ideal-gas equations are strongly approximate.',
  };
}

/**
 * Calorically perfect ideal-gas isentropic stagnation-to-static ratios.
 */
export function computeIsentropicRatios(
  mach: number,
  gamma: number = US76.GAMMA,
  ambientTemperatureK: number | null = null,
  ambientPressurePa: number | null = null,
): IsentropicRatios {
  if (!isFiniteReal(mach) || mach < 0) {
    throw new RangeError(`Mach number M must be finite and ≥ 0, received ${mach}`);
  }
  if (!isFiniteReal(gamma) || gamma <= 1.0) {
    throw new RangeError(`Specific heat ratio γ must be finite and > 1.0, received ${gamma}`);
  }
  const m2 = mach * mach;
  const tRatio = 1.0 + 0.5 * (gamma - 1.0) * m2;
  const pRatio = Math.pow(tRatio, gamma / (gamma - 1.0));
  const rhoRatio = Math.pow(tRatio, 1.0 / (gamma - 1.0));
  return {
    temperatureRatio: tRatio,
    pressureRatio: pRatio,
    densityRatio: rhoRatio,
    stagnationTemperatureK: ambientTemperatureK !== null ? ambientTemperatureK * tRatio : null,
    stagnationPressurePa: ambientPressurePa !== null ? ambientPressurePa * pRatio : null,
  };
}

/**
 * Inviscid calorically perfect ideal-gas normal shock Rankine-Hugoniot relations.
 * Valid strictly for M1 >= 1.0.
 */
export function computeNormalShockRatios(
  upstreamMach: number,
  gamma: number = US76.GAMMA,
): NormalShockRatios | null {
  if (!isFiniteReal(gamma) || gamma <= 1.0) {
    throw new RangeError(`Specific heat ratio γ must be finite and > 1.0, received ${gamma}`);
  }
  if (!isFiniteReal(upstreamMach) || upstreamMach < 1.0) {
    return null;
  }
  const g = gamma;
  const m2 = upstreamMach * upstreamMach;
  const p2p1 = 1.0 + ((2.0 * g) / (g + 1.0)) * (m2 - 1.0);
  const rho2rho1 = ((g + 1.0) * m2) / (2.0 + (g - 1.0) * m2);
  const t2t1 = p2p1 / rho2rho1;
  const downstreamM2 = (1.0 + 0.5 * (g - 1.0) * m2) / (g * m2 - 0.5 * (g - 1.0));
  const downstreamMach = Math.sqrt(Math.max(0, downstreamM2));

  // Rayleigh Pitot / entropy-derived stagnation pressure ratio P02 / P01
  const term1 = Math.pow(
    ((g + 1.0) * m2) / (2.0 + (g - 1.0) * m2),
    g / (g - 1.0),
  );
  const term2 = Math.pow((g + 1.0) / (2.0 * g * m2 - (g - 1.0)), 1.0 / (g - 1.0));
  const p02p01 = term1 * term2;

  return {
    downstreamMach,
    pressureRatioP2P1: p2p1,
    densityRatioRho2Rho1: rho2rho1,
    temperatureRatioT2T1: t2t1,
    totalPressureRatioP02P01: p02p01,
  };
}

/**
 * Illustrative thermally-perfect diatomic air γ(T) using rigid-rotor + harmonic oscillator
 * vibrational heat capacity (79% N2, 21% O2, θ_v,N2 = 3393 K, θ_v,O2 = 2256 K).
 * Explicitly excludes dissociation and ionization (NOT NASA CEA equilibrium).
 * Demonstrates why frozen vs thermally-perfect sound speed diverges at high T.
 */
export function estimateThermallyPerfectAirGamma(temperatureK: number): number {
  if (!isFiniteReal(temperatureK) || temperatureK <= 0) {
    return US76.GAMMA;
  }
  const vibCvOverR = (thetaK: number): number => {
    const x = thetaK / temperatureK;
    if (x > 80) return 0; // frozen vibrational mode
    const ex = Math.exp(x);
    const denom = ex - 1.0;
    return (x * x * ex) / (denom * denom);
  };
  const cvVib = 0.788 * vibCvOverR(3393) + 0.212 * vibCvOverR(2256);
  // Rigid-rotor diatomic translational+rotational Cv/R = 5/2; gamma = 1 + R/Cv
  return 1.0 + 1.0 / (2.5 + cvVib);
}
