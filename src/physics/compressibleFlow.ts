/**
 * MACHLAB Standalone Physics Engine — Compressible Flow Laboratory
 *
 * Calorically perfect, inviscid, adiabatic gas dynamics (NACA TR 1135; Anderson 2019).
 * Zero DOM, React, or Three.js dependencies.
 *
 * Re-exports core isentropic stagnation and Rankine-Hugoniot normal shock relations
 * from ./acoustics to guarantee a single source of truth across MACHLAB.
 */

import { computeIsentropicRatios, computeNormalShockRatios, machAngleRad } from './acoustics';
import { US76 } from './constants';
import { isFiniteReal } from './validation';

export { computeIsentropicRatios, computeNormalShockRatios };

const DEG_PER_RAD = 180 / Math.PI;
const RAD_PER_DEG = Math.PI / 180;

function assertGamma(gamma: number): void {
  if (!isFiniteReal(gamma) || gamma <= 1.0) {
    throw new RangeError(`Specific heat ratio γ must be finite and > 1.0, received ${gamma}`);
  }
}

export interface CriticalRatios {
  readonly gamma: number;
  /** T* / T₀ = 2 / (γ + 1) */
  readonly temperatureRatio: number;
  /** P* / P₀ = (2 / (γ + 1))^(γ / (γ − 1)) — choking critical pressure ratio */
  readonly pressureRatio: number;
  /** ρ* / ρ₀ = (2 / (γ + 1))^(1 / (γ − 1)) */
  readonly densityRatio: number;
  /** Dimensionless choked mass-flux parameter Γ = √γ · (2/(γ+1))^((γ+1)/(2(γ−1))) */
  readonly massFluxFactor: number;
}

/**
 * Critical (sonic throat, M = 1) stagnation ratios for a calorically perfect gas.
 */
export function computeCriticalRatios(gamma: number = US76.GAMMA): CriticalRatios {
  assertGamma(gamma);
  const tRatio = 2.0 / (gamma + 1.0);
  const pRatio = Math.pow(tRatio, gamma / (gamma - 1.0));
  const rhoRatio = Math.pow(tRatio, 1.0 / (gamma - 1.0));
  const massFluxFactor =
    Math.sqrt(gamma) * Math.pow(tRatio, (gamma + 1.0) / (2.0 * (gamma - 1.0)));
  return {
    gamma,
    temperatureRatio: tRatio,
    pressureRatio: pRatio,
    densityRatio: rhoRatio,
    massFluxFactor,
  };
}

/**
 * Isentropic Area–Mach relation A / A* (NACA TR 1135 Eq. 44).
 * Valid strictly for M > 0 and γ > 1.
 */
export function areaMachRatio(mach: number, gamma: number = US76.GAMMA): number {
  assertGamma(gamma);
  if (!isFiniteReal(mach) || mach <= 0) {
    throw new RangeError(`Mach number M must be finite and > 0 for A/A*, received ${mach}`);
  }
  const gp1 = gamma + 1.0;
  const gm1 = gamma - 1.0;
  const term = (2.0 / gp1) * (1.0 + 0.5 * gm1 * mach * mach);
  return (1.0 / mach) * Math.pow(term, gp1 / (2.0 * gm1));
}

export type RootSolveErrorCode = 'INVALID_INPUT' | 'BRACKET_FAILED' | 'NOT_CONVERGED';

export type RootSolveResult =
  | {
      readonly ok: true;
      readonly mach: number;
      readonly iterations: number;
      readonly relativeResidual: number;
      readonly bracket: readonly [number, number];
    }
  | {
      readonly ok: false;
      readonly errorCode: RootSolveErrorCode;
      readonly message: string;
    };

const MAX_MACH_SEARCH = 1e4;
const MIN_SUBSONIC_SEARCH = 1e-150;
const MAX_BISECTION_ITERS = 140;
const REL_RESIDUAL_TOL = 1e-8;

/**
 * Robust Area–Mach inverse solver returning explicit status on invalid input,
 * failed bracketing, or non-convergence (never silently returns the search ceiling).
 */
export function solveMachFromAreaRatioSafe(
  areaRatio: number,
  branch: 'subsonic' | 'supersonic',
  gamma: number = US76.GAMMA,
): RootSolveResult {
  if (!isFiniteReal(gamma) || gamma <= 1.0) {
    return {
      ok: false,
      errorCode: 'INVALID_INPUT',
      message: `Specific heat ratio γ must be finite and > 1.0, received ${gamma}`,
    };
  }
  if (!isFiniteReal(areaRatio) || areaRatio < 1.0) {
    return {
      ok: false,
      errorCode: 'INVALID_INPUT',
      message: `Area ratio A/A* must be finite and ≥ 1.0, received ${areaRatio}`,
    };
  }
  if (Math.abs(areaRatio - 1.0) < 1e-14) {
    return { ok: true, mach: 1.0, iterations: 0, relativeResidual: 0, bracket: [1.0, 1.0] };
  }

  let lo: number;
  let hi: number;

  if (branch === 'subsonic') {
    lo = 1e-12;
    hi = 1.0;
    while (lo > MIN_SUBSONIC_SEARCH) {
      const fLo = areaMachRatio(lo, gamma);
      if (!Number.isFinite(fLo)) {
        return {
          ok: false,
          errorCode: 'BRACKET_FAILED',
          message: `Subsonic A/A* overflowed while bracketing A/A* = ${areaRatio} at M = ${lo}.`,
        };
      }
      if (fLo >= areaRatio) break;
      lo *= 1e-3;
    }
    const fLoFinal = areaMachRatio(lo, gamma);
    if (!Number.isFinite(fLoFinal) || fLoFinal < areaRatio) {
      return {
        ok: false,
        errorCode: 'BRACKET_FAILED',
        message: `Failed to bracket subsonic root for A/A* = ${areaRatio} (γ = ${gamma}) above M = ${lo}.`,
      };
    }
  } else {
    lo = 1.0;
    hi = 2.0;
    while (hi < MAX_MACH_SEARCH) {
      const fHi = areaMachRatio(hi, gamma);
      if (!Number.isFinite(fHi)) {
        return {
          ok: false,
          errorCode: 'BRACKET_FAILED',
          message: `Supersonic A/A* overflowed while bracketing A/A* = ${areaRatio} at M = ${hi}.`,
        };
      }
      if (fHi >= areaRatio) break;
      hi = Math.min(MAX_MACH_SEARCH, hi * 2.0);
    }
    const fHiFinal = areaMachRatio(hi, gamma);
    if (!Number.isFinite(fHiFinal) || fHiFinal < areaRatio) {
      return {
        ok: false,
        errorCode: 'BRACKET_FAILED',
        message: `Failed to bracket supersonic root for A/A* = ${areaRatio} (γ = ${gamma}); root exceeds search ceiling M = ${MAX_MACH_SEARCH}.`,
      };
    }
  }

  const initialBracket: readonly [number, number] = [lo, hi];
  let iterations = 0;
  for (let i = 0; i < MAX_BISECTION_ITERS; i += 1) {
    iterations = i + 1;
    const mid = 0.5 * (lo + hi);
    const fMid = areaMachRatio(mid, gamma);
    if (!Number.isFinite(fMid)) {
      return {
        ok: false,
        errorCode: 'NOT_CONVERGED',
        message: `Non-finite A/A* encountered during bisection at M = ${mid}.`,
      };
    }
    if (branch === 'subsonic') {
      if (fMid > areaRatio) lo = mid;
      else hi = mid;
    } else if (fMid < areaRatio) {
      lo = mid;
    } else {
      hi = mid;
    }
    if (Math.abs(hi - lo) <= 1e-13 * mid) break;
  }

  const mach = 0.5 * (lo + hi);
  const fMach = areaMachRatio(mach, gamma);
  const relativeResidual = Math.abs(fMach - areaRatio) / areaRatio;
  if (!Number.isFinite(mach) || !Number.isFinite(relativeResidual) || relativeResidual > REL_RESIDUAL_TOL) {
    return {
      ok: false,
      errorCode: 'NOT_CONVERGED',
      message: `Area–Mach bisection failed to converge for A/A* = ${areaRatio} (residual = ${relativeResidual}).`,
    };
  }
  return { ok: true, mach, iterations, relativeResidual, bracket: initialBracket };
}

/**
 * Inverts A / A* → M via bracketed bisection on the subsonic (0 < M ≤ 1)
 * or supersonic (M ≥ 1) branch. Throws RangeError if invalid, unbracketed, or non-converged.
 */
export function solveMachFromAreaRatio(
  areaRatio: number,
  branch: 'subsonic' | 'supersonic',
  gamma: number = US76.GAMMA,
): number {
  const res = solveMachFromAreaRatioSafe(areaRatio, branch, gamma);
  if (!res.ok) {
    throw new RangeError(res.message);
  }
  return res.mach;
}

/**
 * Oblique shock θ–β–M deflection angle θ [rad] given upstream M₁ ≥ 1 and wave angle β [rad].
 * Returns negative θ for β < μ (non-physical weak acoustic limit).
 */
export function obliqueShockDeflectionRad(
  upstreamMach: number,
  shockAngleRad: number,
  gamma: number = US76.GAMMA,
): number {
  assertGamma(gamma);
  if (!isFiniteReal(upstreamMach) || upstreamMach < 1.0) {
    throw new RangeError(`Upstream Mach M₁ must be finite and ≥ 1.0, received ${upstreamMach}`);
  }
  if (!isFiniteReal(shockAngleRad) || shockAngleRad <= 0 || shockAngleRad > Math.PI * 0.5) {
    throw new RangeError(
      `Shock angle β must be in (0, π/2] rad, received ${shockAngleRad}`,
    );
  }
  const s = Math.sin(shockAngleRad);
  const c = Math.cos(shockAngleRad);
  const m2 = upstreamMach * upstreamMach;
  const num = 2.0 * c * (m2 * s * s - 1.0);
  const den = s * (m2 * (gamma + Math.cos(2.0 * shockAngleRad)) + 2.0);
  return Math.atan2(num, den);
}

export interface MaxDeflectionResult {
  readonly thetaMaxRad: number;
  readonly thetaMaxDeg: number;
  readonly betaAtThetaMaxRad: number;
  readonly betaAtThetaMaxDeg: number;
}

/**
 * Maximum attached oblique-shock flow deflection angle θ_max(M₁, γ) and corresponding β_max
 * via golden-section search over [μ, π/2].
 */
export function obliqueShockMaxDeflection(
  upstreamMach: number,
  gamma: number = US76.GAMMA,
): MaxDeflectionResult {
  assertGamma(gamma);
  if (!isFiniteReal(upstreamMach) || upstreamMach < 1.0) {
    throw new RangeError(`Upstream Mach M₁ must be finite and ≥ 1.0, received ${upstreamMach}`);
  }
  if (Math.abs(upstreamMach - 1.0) < 1e-12) {
    return {
      thetaMaxRad: 0,
      thetaMaxDeg: 0,
      betaAtThetaMaxRad: Math.PI * 0.5,
      betaAtThetaMaxDeg: 90,
    };
  }
  const mu = machAngleRad(upstreamMach)!;
  let a = mu;
  let b = Math.PI * 0.5;
  const phi = (Math.sqrt(5) - 1) * 0.5;
  let c = b - phi * (b - a);
  let d = a + phi * (b - a);
  let fc = obliqueShockDeflectionRad(upstreamMach, c, gamma);
  let fd = obliqueShockDeflectionRad(upstreamMach, d, gamma);
  for (let i = 0; i < 100; i += 1) {
    if (fc < fd) {
      a = c;
      c = d;
      fc = fd;
      d = a + phi * (b - a);
      fd = obliqueShockDeflectionRad(upstreamMach, d, gamma);
    } else {
      b = d;
      d = c;
      fd = fc;
      c = b - phi * (b - a);
      fc = obliqueShockDeflectionRad(upstreamMach, c, gamma);
    }
    if (b - a < 1e-12) break;
  }
  const betaMax = 0.5 * (a + b);
  const thetaMax = obliqueShockDeflectionRad(upstreamMach, betaMax, gamma);
  return {
    thetaMaxRad: thetaMax,
    thetaMaxDeg: thetaMax * DEG_PER_RAD,
    betaAtThetaMaxRad: betaMax,
    betaAtThetaMaxDeg: betaMax * DEG_PER_RAD,
  };
}

export interface ObliqueShockResult {
  readonly attached: boolean;
  readonly upstreamMach: number;
  readonly gamma: number;
  readonly family: 'weak' | 'strong';
  readonly deflectionDeg: number;
  readonly thetaMaxDeg: number;
  readonly betaAtThetaMaxDeg: number;
  readonly machAngleDeg: number;
  readonly shockAngleDeg: number | null;
  readonly normalUpstreamMach: number | null;
  readonly normalDownstreamMach: number | null;
  readonly downstreamMach: number | null;
  readonly pressureRatioP2P1: number | null;
  readonly densityRatioRho2Rho1: number | null;
  readonly temperatureRatioT2T1: number | null;
  readonly totalPressureRatioP02P01: number | null;
  /** Dimensionless entropy rise Δs / R = −ln(P₀₂ / P₀₁) ≥ 0 */
  readonly entropyRiseOverR: number | null;
  readonly note: string;
}

/**
 * Solves attached oblique shock properties for upstream M₁ ≥ 1 and wedge turning angle θ ≥ 0 [deg].
 * Explicitly flags detached bow shocks when θ > θ_max without fabricating an attached wave angle.
 */
export function evaluateObliqueShock(
  upstreamMach: number,
  deflectionDeg: number,
  family: 'weak' | 'strong' = 'weak',
  gamma: number = US76.GAMMA,
): ObliqueShockResult {
  assertGamma(gamma);
  if (!isFiniteReal(upstreamMach) || upstreamMach < 1.0) {
    throw new RangeError(`Upstream Mach M₁ must be finite and ≥ 1.0, received ${upstreamMach}`);
  }
  if (!isFiniteReal(deflectionDeg) || deflectionDeg < 0 || deflectionDeg >= 90) {
    throw new RangeError(
      `Flow deflection angle θ must be finite and in [0°, 90°), received ${deflectionDeg}°`,
    );
  }

  const mu = machAngleRad(upstreamMach)!;
  const maxDef = obliqueShockMaxDeflection(upstreamMach, gamma);
  const thetaRad = deflectionDeg * RAD_PER_DEG;

  if (thetaRad > maxDef.thetaMaxRad + 1e-12) {
    return {
      attached: false,
      upstreamMach,
      gamma,
      family,
      deflectionDeg,
      thetaMaxDeg: maxDef.thetaMaxDeg,
      betaAtThetaMaxDeg: maxDef.betaAtThetaMaxDeg,
      machAngleDeg: mu * DEG_PER_RAD,
      shockAngleDeg: null,
      normalUpstreamMach: null,
      normalDownstreamMach: null,
      downstreamMach: null,
      pressureRatioP2P1: null,
      densityRatioRho2Rho1: null,
      temperatureRatioT2T1: null,
      totalPressureRatioP02P01: null,
      entropyRiseOverR: null,
      note: `Detached bow shock: θ = ${deflectionDeg.toFixed(2)}° exceeds θ_max = ${maxDef.thetaMaxDeg.toFixed(2)}° at M₁ = ${upstreamMach.toFixed(2)}. Curved stand-off shock requires CFD or shock-fitting (not computed analytically).`,
    };
  }

  let betaRad: number;
  if (thetaRad <= 1e-12) {
    betaRad = family === 'strong' ? Math.PI * 0.5 : mu;
  } else {
    let lo = family === 'strong' ? maxDef.betaAtThetaMaxRad : mu;
    let hi = family === 'strong' ? Math.PI * 0.5 : maxDef.betaAtThetaMaxRad;
    for (let i = 0; i < 120; i += 1) {
      const mid = 0.5 * (lo + hi);
      const diff = obliqueShockDeflectionRad(upstreamMach, mid, gamma) - thetaRad;
      if (family === 'weak') {
        if (diff > 0) hi = mid;
        else lo = mid;
      } else {
        if (diff > 0) lo = mid;
        else hi = mid;
      }
      if (hi - lo < 1e-14) break;
    }
    betaRad = 0.5 * (lo + hi);
  }

  const mn1 = Math.max(1.0, upstreamMach * Math.sin(betaRad));
  const normal = computeNormalShockRatios(mn1, gamma)!;
  const sinDiff = Math.sin(Math.max(1e-12, betaRad - thetaRad));
  const downstreamMach = normal.downstreamMach / sinDiff;
  const entropyRiseOverR = -Math.log(Math.max(1e-300, normal.totalPressureRatioP02P01));

  return {
    attached: true,
    upstreamMach,
    gamma,
    family,
    deflectionDeg,
    thetaMaxDeg: maxDef.thetaMaxDeg,
    betaAtThetaMaxDeg: maxDef.betaAtThetaMaxDeg,
    machAngleDeg: mu * DEG_PER_RAD,
    shockAngleDeg: betaRad * DEG_PER_RAD,
    normalUpstreamMach: mn1,
    normalDownstreamMach: normal.downstreamMach,
    downstreamMach,
    pressureRatioP2P1: normal.pressureRatioP2P1,
    densityRatioRho2Rho1: normal.densityRatioRho2Rho1,
    temperatureRatioT2T1: normal.temperatureRatioT2T1,
    totalPressureRatioP02P01: normal.totalPressureRatioP02P01,
    entropyRiseOverR,
    note:
      family === 'weak'
        ? 'Weak-shock root (typically observed on unconfined supersonic wedges).'
        : 'Strong-shock root (requires elevated downstream back pressure; M₂ < 1).',
  };
}

/**
 * Samples the θ–β–M curve for a fixed upstream Mach M₁ ≥ 1 across [μ, 90°].
 */
export function sampleThetaBetaCurve(
  upstreamMach: number,
  gamma: number = US76.GAMMA,
  points = 96,
): readonly { betaDeg: number; thetaDeg: number }[] {
  assertGamma(gamma);
  if (!isFiniteReal(upstreamMach) || upstreamMach < 1.0) return [];
  const mu = machAngleRad(upstreamMach)!;
  const out: { betaDeg: number; thetaDeg: number }[] = [];
  for (let i = 0; i <= points; i += 1) {
    const beta = mu + (i / points) * (Math.PI * 0.5 - mu);
    const theta = Math.max(0, obliqueShockDeflectionRad(upstreamMach, beta, gamma));
    out.push({ betaDeg: beta * DEG_PER_RAD, thetaDeg: theta * DEG_PER_RAD });
  }
  return out;
}

/**
 * Maximum Prandtl–Meyer turning angle ν_max [rad] as M → ∞.
 */
export function prandtlMeyerMaxNuRad(gamma: number = US76.GAMMA): number {
  assertGamma(gamma);
  return (Math.PI * 0.5) * (Math.sqrt((gamma + 1.0) / (gamma - 1.0)) - 1.0);
}

/**
 * Prandtl–Meyer expansion function ν(M) [rad] for M ≥ 1 (NACA TR 1135 Eq. 171).
 */
export function prandtlMeyerNuRad(mach: number, gamma: number = US76.GAMMA): number {
  assertGamma(gamma);
  if (!isFiniteReal(mach) || mach < 1.0) {
    throw new RangeError(`Mach number M must be finite and ≥ 1.0 for ν(M), received ${mach}`);
  }
  if (mach === 1.0) return 0;
  const factor = Math.sqrt((gamma + 1.0) / (gamma - 1.0));
  const m2m1 = Math.max(0, mach * mach - 1.0);
  return factor * Math.atan(Math.sqrt(m2m1) / factor) - Math.atan(Math.sqrt(m2m1));
}

/**
 * Robust Prandtl–Meyer inverse solver (ν → M) returning explicit status on
 * invalid input, failed bracketing (never silently returning M = 10,000), or non-convergence.
 */
export function prandtlMeyerMachFromNuSafe(
  nuRad: number,
  gamma: number = US76.GAMMA,
): RootSolveResult {
  if (!isFiniteReal(gamma) || gamma <= 1.0) {
    return {
      ok: false,
      errorCode: 'INVALID_INPUT',
      message: `Specific heat ratio γ must be finite and > 1.0, received ${gamma}`,
    };
  }
  const nuMax = prandtlMeyerMaxNuRad(gamma);
  if (!isFiniteReal(nuRad) || nuRad < 0 || nuRad >= nuMax) {
    return {
      ok: false,
      errorCode: 'INVALID_INPUT',
      message: `Prandtl–Meyer angle ν must lie in [0, ${(nuMax * DEG_PER_RAD).toFixed(3)}°) for γ = ${gamma}, received ${(nuRad * DEG_PER_RAD).toFixed(3)}°`,
    };
  }
  if (nuRad === 0) {
    return { ok: true, mach: 1.0, iterations: 0, relativeResidual: 0, bracket: [1.0, 1.0] };
  }

  let lo = 1.0;
  let hi = 2.0;
  while (hi < MAX_MACH_SEARCH) {
    const fHi = prandtlMeyerNuRad(hi, gamma);
    if (!Number.isFinite(fHi)) {
      return {
        ok: false,
        errorCode: 'BRACKET_FAILED',
        message: `Prandtl–Meyer function became non-finite while bracketing ν = ${(nuRad * DEG_PER_RAD).toFixed(4)}° at M = ${hi}.`,
      };
    }
    if (fHi >= nuRad) break;
    hi = Math.min(MAX_MACH_SEARCH, hi * 2.0);
  }
  const fHiFinal = prandtlMeyerNuRad(hi, gamma);
  if (!Number.isFinite(fHiFinal) || fHiFinal < nuRad) {
    return {
      ok: false,
      errorCode: 'BRACKET_FAILED',
      message: `Failed to bracket Prandtl–Meyer root for ν = ${(nuRad * DEG_PER_RAD).toFixed(6)}° (γ = ${gamma}); root exceeds search ceiling M = ${MAX_MACH_SEARCH}.`,
    };
  }

  const initialBracket: readonly [number, number] = [lo, hi];
  let iterations = 0;
  for (let i = 0; i < MAX_BISECTION_ITERS; i += 1) {
    iterations = i + 1;
    const mid = 0.5 * (lo + hi);
    const fMid = prandtlMeyerNuRad(mid, gamma);
    if (!Number.isFinite(fMid)) {
      return {
        ok: false,
        errorCode: 'NOT_CONVERGED',
        message: `Non-finite ν(M) encountered during bisection at M = ${mid}.`,
      };
    }
    if (fMid < nuRad) lo = mid;
    else hi = mid;
    if (Math.abs(hi - lo) <= 1e-13 * mid) break;
  }

  const mach = 0.5 * (lo + hi);
  const fMach = prandtlMeyerNuRad(mach, gamma);
  const relativeResidual = Math.abs(fMach - nuRad) / nuRad;
  if (!Number.isFinite(mach) || !Number.isFinite(relativeResidual) || relativeResidual > REL_RESIDUAL_TOL) {
    return {
      ok: false,
      errorCode: 'NOT_CONVERGED',
      message: `Prandtl–Meyer bisection failed to converge for ν = ${(nuRad * DEG_PER_RAD).toFixed(6)}° (residual = ${relativeResidual}).`,
    };
  }
  return { ok: true, mach, iterations, relativeResidual, bracket: initialBracket };
}

/**
 * Inverts ν → M via bracketed bisection for 0 ≤ ν < ν_max [rad].
 * Throws RangeError on invalid input, failed bracketing, or non-convergence.
 */
export function prandtlMeyerMachFromNu(nuRad: number, gamma: number = US76.GAMMA): number {
  const res = prandtlMeyerMachFromNuSafe(nuRad, gamma);
  if (!res.ok) {
    throw new RangeError(res.message);
  }
  return res.mach;
}

export interface PrandtlMeyerResult {
  readonly valid: boolean;
  readonly exceedsVacuumLimit: boolean;
  readonly upstreamMach: number;
  readonly gamma: number;
  readonly turnDeg: number;
  readonly nu1Deg: number;
  readonly nu2Deg: number;
  readonly nuMaxDeg: number;
  readonly forwardMachAngleDeg: number;
  /** Rearward Mach wave angle relative to freestream horizontal: μ₂ − θ (may be negative). */
  readonly rearwardMachAngleRelFreestreamDeg: number | null;
  readonly rearwardMachAngleLocalDeg: number | null;
  readonly downstreamMach: number | null;
  readonly pressureRatioP2P1: number | null;
  readonly temperatureRatioT2T1: number | null;
  readonly densityRatioRho2Rho1: number | null;
  readonly totalPressureRatioP02P01: 1;
  readonly note: string;
}

/**
 * Evaluates an isentropic centered Prandtl–Meyer expansion fan around a convex corner θ ≥ 0 [deg].
 */
export function evaluatePrandtlMeyerExpansion(
  upstreamMach: number,
  turnDeg: number,
  gamma: number = US76.GAMMA,
): PrandtlMeyerResult {
  assertGamma(gamma);
  if (!isFiniteReal(upstreamMach) || upstreamMach < 1.0) {
    throw new RangeError(`Upstream Mach M₁ must be finite and ≥ 1.0, received ${upstreamMach}`);
  }
  if (!isFiniteReal(turnDeg) || turnDeg < 0) {
    throw new RangeError(`Expansion turn angle θ must be finite and ≥ 0°, received ${turnDeg}°`);
  }
  const nu1 = prandtlMeyerNuRad(upstreamMach, gamma);
  const nu2 = nu1 + turnDeg * RAD_PER_DEG;
  const nuMax = prandtlMeyerMaxNuRad(gamma);
  const mu1Deg = machAngleRad(upstreamMach)! * DEG_PER_RAD;

  if (nu2 >= nuMax) {
    return {
      valid: false,
      exceedsVacuumLimit: true,
      upstreamMach,
      gamma,
      turnDeg,
      nu1Deg: nu1 * DEG_PER_RAD,
      nu2Deg: nu2 * DEG_PER_RAD,
      nuMaxDeg: nuMax * DEG_PER_RAD,
      forwardMachAngleDeg: mu1Deg,
      rearwardMachAngleRelFreestreamDeg: null,
      rearwardMachAngleLocalDeg: null,
      downstreamMach: null,
      pressureRatioP2P1: null,
      temperatureRatioT2T1: null,
      densityRatioRho2Rho1: null,
      totalPressureRatioP02P01: 1,
      note: `Expansion exceeds vacuum limit (ν₁ + θ = ${(nu2 * DEG_PER_RAD).toFixed(2)}° ≥ ν_max = ${(nuMax * DEG_PER_RAD).toFixed(2)}°). Continuum ideal-gas expansion terminates at zero density/pressure.`,
    };
  }

  const solved = prandtlMeyerMachFromNuSafe(nu2, gamma);
  if (!solved.ok) {
    return {
      valid: false,
      exceedsVacuumLimit: solved.errorCode === 'BRACKET_FAILED',
      upstreamMach,
      gamma,
      turnDeg,
      nu1Deg: nu1 * DEG_PER_RAD,
      nu2Deg: nu2 * DEG_PER_RAD,
      nuMaxDeg: nuMax * DEG_PER_RAD,
      forwardMachAngleDeg: mu1Deg,
      rearwardMachAngleRelFreestreamDeg: null,
      rearwardMachAngleLocalDeg: null,
      downstreamMach: null,
      pressureRatioP2P1: null,
      temperatureRatioT2T1: null,
      densityRatioRho2Rho1: null,
      totalPressureRatioP02P01: 1,
      note: solved.message,
    };
  }

  const m2 = solved.mach;
  const mu2Deg = machAngleRad(m2)! * DEG_PER_RAD;
  const iso1 = computeIsentropicRatios(upstreamMach, gamma);
  const iso2 = computeIsentropicRatios(m2, gamma);

  return {
    valid: true,
    exceedsVacuumLimit: false,
    upstreamMach,
    gamma,
    turnDeg,
    nu1Deg: nu1 * DEG_PER_RAD,
    nu2Deg: nu2 * DEG_PER_RAD,
    nuMaxDeg: nuMax * DEG_PER_RAD,
    forwardMachAngleDeg: mu1Deg,
    rearwardMachAngleLocalDeg: mu2Deg,
    rearwardMachAngleRelFreestreamDeg: mu2Deg - turnDeg,
    downstreamMach: m2,
    pressureRatioP2P1: iso1.pressureRatio / iso2.pressureRatio,
    temperatureRatioT2T1: iso1.temperatureRatio / iso2.temperatureRatio,
    densityRatioRho2Rho1: iso1.densityRatio / iso2.densityRatio,
    totalPressureRatioP02P01: 1,
    note: 'Isentropic, adiabatic expansion fan (P₀₂ = P₀₁, T₀₂ = T₀₁, Δs = 0).',
  };
}

export interface PrandtlMeyerCharacteristicSample {
  /** Normalized turning fraction f ∈ [0, 1]. */
  readonly fraction: number;
  /** Local clockwise flow turning angle φ(f) = f · θ [deg]. */
  readonly localTurnDeg: number;
  /** Local Prandtl–Meyer function ν(f) = ν₁ + f · θ [deg]. */
  readonly nuDeg: number;
  /** Local Mach number M(f) = ν⁻¹(ν(f), γ). */
  readonly mach: number;
  /** Local Mach angle μ(f) = arcsin(1 / M(f)) [deg]. */
  readonly machAngleDeg: number;
  /**
   * Exact left-running C⁺ characteristic angle measured CCW from freestream +x (physics +y up):
   *   α_char(f) = μ(f) − f · θ
   */
  readonly characteristicAngleDeg: number;
  readonly pressureOverP1: number;
  readonly temperatureOverT1: number;
  readonly densityOverRho1: number;
}

/**
 * Samples exact local characteristic rays across a centered Prandtl–Meyer expansion fan.
 * Unlike linear ray interpolation, each ray obeys ν(f) = ν₁ + fθ, M(f) = ν⁻¹(ν(f)),
 * μ(f) = asin(1/M(f)), and α_char(f) = μ(f) − fθ.
 */
export function samplePrandtlMeyerFanCharacteristics(
  upstreamMach: number,
  turnDeg: number,
  gamma: number = US76.GAMMA,
  steps = 48,
): readonly PrandtlMeyerCharacteristicSample[] {
  assertGamma(gamma);
  if (!isFiniteReal(upstreamMach) || upstreamMach < 1.0) {
    throw new RangeError(`Upstream Mach M₁ must be finite and ≥ 1.0, received ${upstreamMach}`);
  }
  if (!isFiniteReal(turnDeg) || turnDeg < 0) {
    throw new RangeError(`Expansion turn angle θ must be finite and ≥ 0°, received ${turnDeg}°`);
  }
  if (!Number.isInteger(steps) || steps < 1) {
    throw new RangeError(`Characteristic sample count must be an integer ≥ 1, received ${steps}`);
  }

  const nu1Rad = prandtlMeyerNuRad(upstreamMach, gamma);
  const turnRad = turnDeg * RAD_PER_DEG;
  const nuMaxRad = prandtlMeyerMaxNuRad(gamma);
  if (nu1Rad + turnRad >= nuMaxRad) {
    throw new RangeError(
      `Expansion exceeds vacuum limit: ν₁ + θ = ${((nu1Rad + turnRad) * DEG_PER_RAD).toFixed(3)}° ≥ ν_max = ${(nuMaxRad * DEG_PER_RAD).toFixed(3)}°`,
    );
  }

  const iso1 = computeIsentropicRatios(upstreamMach, gamma);
  const samples: PrandtlMeyerCharacteristicSample[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const fraction = i / steps;
    const localTurnDeg = fraction * turnDeg;
    const nuRad = nu1Rad + fraction * turnRad;
    const mach = prandtlMeyerMachFromNu(nuRad, gamma);
    const machAngleDeg = machAngleRad(mach)! * DEG_PER_RAD;
    const iso = computeIsentropicRatios(mach, gamma);
    samples.push({
      fraction,
      localTurnDeg,
      nuDeg: nuRad * DEG_PER_RAD,
      mach,
      machAngleDeg,
      characteristicAngleDeg: machAngleDeg - localTurnDeg,
      pressureOverP1: iso1.pressureRatio / iso.pressureRatio,
      temperatureOverT1: iso1.temperatureRatio / iso.temperatureRatio,
      densityOverRho1: iso1.densityRatio / iso.densityRatio,
    });
  }
  return samples;
}

export type NozzleFlowRegime =
  | 'stagnant'
  | 'unchoked-subsonic'
  | 'choked-shock-inside'
  | 'choked-shock-at-exit'
  | 'choked-overexpanded'
  | 'choked-ideally-expanded'
  | 'choked-underexpanded';

export interface NozzleStation {
  readonly xNorm: number; // [-1, 1], throat at 0
  readonly areaRatio: number;
  readonly mach: number;
  readonly pressureOverP0: number;
  readonly temperatureOverT0: number;
  readonly densityOverRho0: number;
  readonly isShockHere: boolean;
  /** Present on the exact paired pre-/post-shock stations at shockXNorm. */
  readonly shockSide?: 'upstream' | 'downstream';
}

export interface NozzleFlowInput {
  readonly throatAreaM2: number;
  readonly exitAreaRatio: number; // Ae / A* >= 1
  readonly stagnationPressurePa: number;
  readonly stagnationTemperatureK: number;
  readonly backPressurePa: number;
  readonly gamma?: number;
  readonly specificGasConstant?: number;
}

export interface NozzleFlowResult {
  readonly regime: NozzleFlowRegime;
  readonly regimeLabel: string;
  readonly choked: boolean;
  readonly gamma: number;
  readonly criticalPressurePa: number;
  readonly criticalTemperatureK: number;
  readonly criticalPressureRatio: number;
  readonly massFlowChokedKgS: number;
  readonly massFlowActualKgS: number;
  readonly subsonicExitMach: number;
  readonly subsonicExitPressurePa: number;
  readonly designSupersonicExitMach: number;
  readonly designExitPressurePa: number;
  readonly normalShockAtExitBackPressurePa: number;
  readonly exitMach: number;
  readonly exitPressurePa: number;
  readonly shockAreaRatio: number | null;
  /** Exact axial coordinate in the schematic parabolic diverging contour A/A* = 1 + (Ae/A* − 1)·x². */
  readonly shockXNorm: number | null;
  readonly shockUpstreamMach: number | null;
  readonly shockDownstreamMach: number | null;
  readonly shockPrePressureOverP0: number | null;
  readonly shockPostPressureOverP0: number | null;
  readonly shockPreTempOverT0: number | null;
  readonly shockPostTempOverT0: number | null;
  readonly shockTotalPressureRatio: number | null;
  readonly stations: readonly NozzleStation[];
  readonly note: string;
}

/**
 * Solves quasi-1D inviscid converging–diverging (de Laval) nozzle flow,
 * choking condition, choked mass flow rate, and exact normal-shock location
 * inside the diverging section.
 */
export function evaluateNozzleFlow(input: NozzleFlowInput): NozzleFlowResult {
  const gamma = input.gamma ?? US76.GAMMA;
  const rSpec = input.specificGasConstant ?? US76.R_AIR;
  assertGamma(gamma);
  if (!isFiniteReal(input.throatAreaM2) || input.throatAreaM2 <= 0) {
    throw new RangeError(`Throat area A* must be > 0 m², received ${input.throatAreaM2}`);
  }
  if (!isFiniteReal(input.exitAreaRatio) || input.exitAreaRatio < 1.0) {
    throw new RangeError(`Exit area ratio Ae/A* must be ≥ 1.0, received ${input.exitAreaRatio}`);
  }
  if (!isFiniteReal(input.stagnationPressurePa) || input.stagnationPressurePa <= 0) {
    throw new RangeError(`Stagnation pressure P₀ must be > 0 Pa, received ${input.stagnationPressurePa}`);
  }
  if (!isFiniteReal(input.stagnationTemperatureK) || input.stagnationTemperatureK <= 0) {
    throw new RangeError(`Stagnation temperature T₀ must be > 0 K, received ${input.stagnationTemperatureK}`);
  }
  if (!isFiniteReal(input.backPressurePa) || input.backPressurePa < 0) {
    throw new RangeError(`Back pressure P_b must be ≥ 0 Pa, received ${input.backPressurePa}`);
  }
  if (!isFiniteReal(rSpec) || rSpec <= 0) {
    throw new RangeError(`Specific gas constant R must be > 0, received ${rSpec}`);
  }

  const p0 = input.stagnationPressurePa;
  const t0 = input.stagnationTemperatureK;
  const pb = input.backPressurePa;
  const aeRatio = input.exitAreaRatio;
  const crit = computeCriticalRatios(gamma);
  const pStar = p0 * crit.pressureRatio;
  const tStar = t0 * crit.temperatureRatio;
  const mdotChoked =
    input.throatAreaM2 * p0 * (crit.massFluxFactor / Math.sqrt(rSpec * t0));

  const meSub = solveMachFromAreaRatio(aeRatio, 'subsonic', gamma);
  const isoSub = computeIsentropicRatios(meSub, gamma);
  const peSub = p0 / isoSub.pressureRatio;

  const meSup = solveMachFromAreaRatio(aeRatio, 'supersonic', gamma);
  const isoSup = computeIsentropicRatios(meSup, gamma);
  const peSup = p0 / isoSup.pressureRatio;
  const exitShock = computeNormalShockRatios(meSup, gamma)!;
  const peNs = peSup * exitShock.pressureRatioP2P1;

  let regime: NozzleFlowRegime;
  let regimeLabel: string;
  let choked: boolean;
  let exitMach: number;
  let exitPressurePa: number;
  let massFlowActualKgS: number;
  let shockAreaRatio: number | null = null;
  let shockXNorm: number | null = null;
  let shockUpstreamMach: number | null = null;
  let shockDownstreamMach: number | null = null;
  let shockPrePressureOverP0: number | null = null;
  let shockPostPressureOverP0: number | null = null;
  let shockPreTempOverT0: number | null = null;
  let shockPostTempOverT0: number | null = null;
  let shockTotalPressureRatio: number | null = null;
  let note: string;

  if (pb >= p0 * (1 - 1e-12)) {
    regime = 'stagnant';
    regimeLabel = 'No Flow (P_b ≥ P₀)';
    choked = false;
    exitMach = 0;
    exitPressurePa = p0;
    massFlowActualKgS = 0;
    note = 'No pressure differential to drive flow (P_b ≥ P₀).';
  } else if (pb > peSub) {
    regime = 'unchoked-subsonic';
    regimeLabel = 'Unchoked Subsonic';
    choked = false;
    const pRatioInv = p0 / pb;
    const tRatio = Math.pow(pRatioInv, (gamma - 1.0) / gamma);
    exitMach = Math.sqrt((2.0 / (gamma - 1.0)) * Math.max(0, tRatio - 1.0));
    exitPressurePa = pb;
    const aExitOverAStarEff = areaMachRatio(exitMach, gamma);
    const aThroatEff = (input.throatAreaM2 * aeRatio) / aExitOverAStarEff;
    massFlowActualKgS =
      aThroatEff * p0 * (crit.massFluxFactor / Math.sqrt(rSpec * t0));
    note = 'Flow remains subsonic throughout the nozzle; mass flow rises as P_b drops.';
  } else {
    choked = true;
    massFlowActualKgS = mdotChoked;
    if (pb > peNs + 1e-9 * p0 && aeRatio > 1.0) {
      regime = 'choked-shock-inside';
      regimeLabel = 'Choked — Normal Shock in Diverging Section';
      // Exact identity: (P_e/P₀₂) · (A_e/A₂*) = (P_b/P₀₁) · (A_e/A₁*)
      const rhs = (pb / p0) * aeRatio;
      const paFunc = (m: number) =>
        areaMachRatio(m, gamma) / computeIsentropicRatios(m, gamma).pressureRatio;
      let lo = 1e-8;
      let hi = 1.0;
      while (paFunc(lo) < rhs && lo > 1e-150) {
        lo *= 1e-3;
      }
      if (!Number.isFinite(paFunc(lo)) || paFunc(lo) < rhs) {
        throw new RangeError(`Failed to bracket nozzle exit Mach for back pressure ratio ${(pb / p0).toFixed(6)}.`);
      }
      for (let i = 0; i < MAX_BISECTION_ITERS; i += 1) {
        const mid = 0.5 * (lo + hi);
        if (paFunc(mid) > rhs) lo = mid;
        else hi = mid;
        if (Math.abs(hi - lo) <= 1e-13 * mid) break;
      }
      exitMach = 0.5 * (lo + hi);
      const p02p01 = Math.min(1.0, (pb / p0) * computeIsentropicRatios(exitMach, gamma).pressureRatio);
      // Invert normal shock P02/P01 → Ms1
      let sLo = 1.0;
      let sHi = meSup;
      for (let i = 0; i < MAX_BISECTION_ITERS; i += 1) {
        const mid = 0.5 * (sLo + sHi);
        if (computeNormalShockRatios(mid, gamma)!.totalPressureRatioP02P01 > p02p01) {
          sLo = mid;
        } else {
          sHi = mid;
        }
        if (sHi - sLo < 1e-13) break;
      }
      shockUpstreamMach = 0.5 * (sLo + sHi);
      const nsAtShock = computeNormalShockRatios(shockUpstreamMach, gamma)!;
      shockDownstreamMach = nsAtShock.downstreamMach;
      shockAreaRatio = Math.min(aeRatio, Math.max(1.0, areaMachRatio(shockUpstreamMach, gamma)));
      shockXNorm = Math.sqrt(Math.min(1.0, Math.max(0.0, (shockAreaRatio - 1.0) / (aeRatio - 1.0))));
      shockTotalPressureRatio = p02p01;
      const isoPre = computeIsentropicRatios(shockUpstreamMach, gamma);
      const isoPost = computeIsentropicRatios(shockDownstreamMach, gamma);
      shockPrePressureOverP0 = 1.0 / isoPre.pressureRatio;
      shockPostPressureOverP0 = p02p01 / isoPost.pressureRatio;
      shockPreTempOverT0 = 1.0 / isoPre.temperatureRatio;
      shockPostTempOverT0 = 1.0 / isoPost.temperatureRatio;
      exitPressurePa = pb;
      note = `Throat is choked at M = 1. Numerical normal shock sits at A_s/A* = ${shockAreaRatio.toFixed(4)} (schematic x/L = ${shockXNorm.toFixed(3)}, M₁ = ${shockUpstreamMach.toFixed(3)} → M₂ = ${shockDownstreamMach.toFixed(3)}), diffusing to subsonic exit M_e = ${exitMach.toFixed(3)}.`;
    } else if (Math.abs(pb - peNs) <= 1e-9 * p0 && aeRatio > 1.0) {
      regime = 'choked-shock-at-exit';
      regimeLabel = 'Choked — Normal Shock at Exit Plane';
      shockUpstreamMach = meSup;
      shockDownstreamMach = exitShock.downstreamMach;
      shockAreaRatio = aeRatio;
      shockXNorm = 1.0;
      shockTotalPressureRatio = exitShock.totalPressureRatioP02P01;
      const isoExitPost = computeIsentropicRatios(shockDownstreamMach, gamma);
      shockPrePressureOverP0 = 1.0 / isoSup.pressureRatio;
      shockPostPressureOverP0 = shockTotalPressureRatio / isoExitPost.pressureRatio;
      shockPreTempOverT0 = 1.0 / isoSup.temperatureRatio;
      shockPostTempOverT0 = 1.0 / isoExitPost.temperatureRatio;
      exitMach = shockDownstreamMach;
      exitPressurePa = peNs;
      note = `Throat is choked at M = 1. Normal shock stands at the exit plane (A_s/A* = A_e/A* = ${aeRatio.toFixed(4)}, schematic x/L = 1.000, M₁ = ${meSup.toFixed(3)} → M₂ = ${shockDownstreamMach.toFixed(3)}), matching back pressure P_b = ${peNs.toFixed(2)} Pa.`;
    } else if (Math.abs(pb - peSup) <= 1e-5 * p0) {
      regime = 'choked-ideally-expanded';
      regimeLabel = 'Choked — Design Ideally Expanded';
      exitMach = meSup;
      exitPressurePa = peSup;
      note = 'Shock-free supersonic expansion directly matching ambient back pressure P_e = P_b.';
    } else if (pb > peSup) {
      regime = 'choked-overexpanded';
      regimeLabel = 'Choked — Overexpanded (Exit Oblique Shocks)';
      exitMach = meSup;
      exitPressurePa = peSup;
      note = 'Internal nozzle flow is shock-free supersonic; P_e < P_b so oblique shocks adjust the plume outside the exit plane.';
    } else {
      regime = 'choked-underexpanded';
      regimeLabel = 'Choked — Underexpanded (Exit Expansion Fans)';
      exitMach = meSup;
      exitPressurePa = peSup;
      note = 'Internal nozzle flow is shock-free supersonic; P_e > P_b so Prandtl–Meyer expansion fans expand the plume outside the exit plane.';
    }
  }

  // Generate axial converging–diverging station profile x ∈ [-1, 1]
  // Converging: A/A* from inletRatio (max(2.2, 1.1*Ae/A*)) down to 1.0 at x = 0.
  // Diverging: A/A* from 1.0 at x = 0 up to Ae/A* at x = 1 (schematic parabolic contour).
  const inletRatio = Math.max(2.2, aeRatio * 1.1);
  const steps = 64;
  const stations: NozzleStation[] = [];
  const p02Factor = shockTotalPressureRatio ?? 1.0;

  for (let i = 0; i <= steps; i += 1) {
    const xNorm = -1 + (2 * i) / steps;
    if (shockXNorm !== null && Math.abs(xNorm - shockXNorm) < 1e-9) {
      continue; // Replaced by the exact paired pre-/post-shock stations below
    }
    const areaRatio =
      xNorm <= 0
        ? 1.0 + (inletRatio - 1.0) * (xNorm * xNorm)
        : 1.0 + (aeRatio - 1.0) * (xNorm * xNorm);

    let m: number;
    let pFactor = 1.0;

    if (regime === 'stagnant') {
      m = 0;
    } else if (regime === 'unchoked-subsonic') {
      const aThroatOverAStarEff = aeRatio / areaMachRatio(exitMach, gamma);
      const localEffRatio = Math.max(1.0, areaRatio / aThroatOverAStarEff);
      m = solveMachFromAreaRatio(localEffRatio, 'subsonic', gamma);
    } else if (xNorm <= 0) {
      m = solveMachFromAreaRatio(areaRatio, 'subsonic', gamma);
    } else if (shockXNorm !== null && xNorm > shockXNorm) {
      const effRatio = Math.max(1.0, areaRatio * p02Factor);
      m = solveMachFromAreaRatio(effRatio, 'subsonic', gamma);
      pFactor = p02Factor;
    } else {
      m = solveMachFromAreaRatio(areaRatio, 'supersonic', gamma);
    }

    const iso = computeIsentropicRatios(m, gamma);
    stations.push({
      xNorm,
      areaRatio,
      mach: m,
      pressureOverP0: pFactor / iso.pressureRatio,
      temperatureOverT0: 1.0 / iso.temperatureRatio,
      densityOverRho0: pFactor / iso.densityRatio,
      isShockHere: false,
    });
  }

  // Insert exact paired pre-/post-shock stations so the discontinuity is unsmoothed
  if (
    shockXNorm !== null &&
    shockAreaRatio !== null &&
    shockUpstreamMach !== null &&
    shockDownstreamMach !== null &&
    shockPrePressureOverP0 !== null &&
    shockPostPressureOverP0 !== null &&
    shockPreTempOverT0 !== null &&
    shockPostTempOverT0 !== null &&
    shockTotalPressureRatio !== null
  ) {
    const isoPre = computeIsentropicRatios(shockUpstreamMach, gamma);
    const isoPost = computeIsentropicRatios(shockDownstreamMach, gamma);
    const preStation: NozzleStation = {
      xNorm: shockXNorm,
      areaRatio: shockAreaRatio,
      mach: shockUpstreamMach,
      pressureOverP0: shockPrePressureOverP0,
      temperatureOverT0: shockPreTempOverT0,
      densityOverRho0: 1.0 / isoPre.densityRatio,
      isShockHere: true,
      shockSide: 'upstream',
    };
    const postStation: NozzleStation = {
      xNorm: shockXNorm,
      areaRatio: shockAreaRatio,
      mach: shockDownstreamMach,
      pressureOverP0: shockPostPressureOverP0,
      temperatureOverT0: shockPostTempOverT0,
      densityOverRho0: shockTotalPressureRatio / isoPost.densityRatio,
      isShockHere: true,
      shockSide: 'downstream',
    };
    let insertAt = stations.findIndex((s) => s.xNorm > shockXNorm!);
    if (insertAt === -1) insertAt = stations.length;
    stations.splice(insertAt, 0, preStation, postStation);
  }

  return {
    regime,
    regimeLabel,
    choked,
    gamma,
    criticalPressurePa: pStar,
    criticalTemperatureK: tStar,
    criticalPressureRatio: crit.pressureRatio,
    massFlowChokedKgS: mdotChoked,
    massFlowActualKgS,
    subsonicExitMach: meSub,
    subsonicExitPressurePa: peSub,
    designSupersonicExitMach: meSup,
    designExitPressurePa: peSup,
    normalShockAtExitBackPressurePa: peNs,
    exitMach,
    exitPressurePa,
    shockAreaRatio,
    shockXNorm,
    shockUpstreamMach,
    shockDownstreamMach,
    shockPrePressureOverP0,
    shockPostPressureOverP0,
    shockPreTempOverT0,
    shockPostTempOverT0,
    shockTotalPressureRatio,
    stations,
    note,
  };
}
