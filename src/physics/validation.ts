/**
 * MACHLAB Standalone Physics Engine — Strict Input Validation & Warning Builders
 */

import { US76 } from './constants';
import type { PhysicsWarning, ValidationResult } from './types';

export function isFiniteReal(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function validatePositiveNumber(
  value: number,
  label: string,
  allowZero = false,
): ValidationResult<number> {
  if (!isFiniteReal(value)) {
    return {
      ok: false,
      value: null,
      error: `${label} must be a finite real number.`,
      warnings: [],
    };
  }
  if (allowZero ? value < 0 : value <= 0) {
    return {
      ok: false,
      value: null,
      error: `${label} must be ${allowZero ? 'non-negative (≥ 0)' : 'strictly positive (> 0)'}.`,
      warnings: [],
    };
  }
  return { ok: true, value, error: null, warnings: [] };
}

export function validateTemperatureK(valueK: number): ValidationResult<number> {
  if (!isFiniteReal(valueK)) {
    return {
      ok: false,
      value: null,
      error: 'Absolute temperature must be a finite real number (in Kelvin).',
      warnings: [],
    };
  }
  if (valueK <= 0) {
    return {
      ok: false,
      value: null,
      error: 'Absolute temperature must exceed absolute zero (> 0 K).',
      warnings: [],
    };
  }
  const warnings: PhysicsWarning[] = [];
  if (valueK < 100) {
    warnings.push({
      code: 'LOW_TEMP_CONDENSATION',
      severity: 'warning',
      title: 'Cryogenic / Condensation Regime',
      message: `At ${valueK.toFixed(2)} K, air components (O₂ at ~90.2 K, N₂ at ~77.4 K at 1 atm) approach liquefaction; ideal-gas assumptions break down.`,
      reference: 'NIST Chemistry WebBook',
    });
  } else if (valueK > 1800) {
    warnings.push({
      code: 'HIGH_TEMP_DISSOCIATION',
      severity: 'warning',
      title: 'Dissociation & Real-Gas Effects',
      message: `At ${valueK.toFixed(1)} K, O₂/N₂ vibrational excitation and molecular dissociation make calorically perfect γ = constant invalid. Distinguish frozen vs equilibrium sound speed.`,
      reference: 'Anderson, Hypersonic and High-Temperature Gas Dynamics',
    });
  } else if (valueK > 600) {
    warnings.push({
      code: 'HIGH_TEMP_VIBRATIONAL',
      severity: 'warning',
      title: 'Thermally Perfect Gas Regime',
      message: `Above ~600 K, vibrational modes activate in diatomic air molecules, lowering γ(T) relative to the constant 1.400 assumption.`,
      reference: 'NASA-RP-1132 / Anderson',
    });
  }
  return { ok: true, value: valueK, error: null, warnings };
}

export function validateGamma(gamma: number): ValidationResult<number> {
  if (!isFiniteReal(gamma)) {
    return {
      ok: false,
      value: null,
      error: 'Specific heat ratio γ must be a finite real number.',
      warnings: [],
    };
  }
  if (gamma <= 1.0) {
    return {
      ok: false,
      value: null,
      error: 'Thermodynamically stable ideal gases require γ = c_p / c_v > 1.0.',
      warnings: [],
    };
  }
  const warnings: PhysicsWarning[] = [];
  if (gamma > 1.67 + 1e-4) {
    warnings.push({
      code: 'NON_PHYSICAL_INPUT',
      severity: 'warning',
      title: 'Above Monatomic Ideal-Gas Limit',
      message: `γ = ${gamma.toFixed(4)} exceeds the classical monatomic ideal-gas upper bound of 5/3 (≈ 1.6667). Confirm this reflects your intended medium.`,
    });
  }
  return { ok: true, value: gamma, error: null, warnings };
}

export function validateMachNumber(mach: number): ValidationResult<number> {
  if (!isFiniteReal(mach)) {
    return {
      ok: false,
      value: null,
      error: 'Mach number must be a finite real number.',
      warnings: [],
    };
  }
  if (mach < 0) {
    return {
      ok: false,
      value: null,
      error: 'Mach number is a speed magnitude ratio and must be non-negative (M ≥ 0).',
      warnings: [],
    };
  }
  const warnings: PhysicsWarning[] = [];
  if (mach >= 0.8 && mach < 1.2) {
    warnings.push({
      code: 'TRANSONIC_COMPLEXITY',
      severity: 'info',
      title: 'Transonic Flow Regime',
      message: 'Between M 0.8 and M 1.2, mixed subsonic/supersonic pockets and normal shocks cause strongly nonlinear drag divergence. Simple acoustic cone geometry applies strictly at M > 1.',
    });
  } else if (mach >= 5.0) {
    warnings.push({
      code: 'HYPERSONIC_REAL_GAS',
      severity: 'warning',
      title: 'Hypersonic High-Enthalpy Effects',
      message: `At M ${mach.toFixed(2)}, calorically perfect ideal-gas stagnation temperatures and normal shock ratios significantly overestimate true values due to vibrational excitation, dissociation, and ionization.`,
      reference: 'Anderson, Hypersonic and High-Temperature Gas Dynamics',
    });
  }
  if (mach > 100) {
    warnings.push({
      code: 'NON_PHYSICAL_INPUT',
      severity: 'warning',
      title: 'Extreme Atmospheric Mach Number',
      message: `M ${mach.toFixed(1)} corresponds to planetary escape or astrophysical velocities where continuum atmospheric aerodynamics no longer applies.`,
    });
  }
  return { ok: true, value: mach, error: null, warnings };
}

export function validateUS76GeometricAltitude(altitudeM: number): {
  inValidRange: boolean;
  status: 'valid' | 'extended' | 'out_of_range' | 'invalid';
  warnings: PhysicsWarning[];
} {
  if (!isFiniteReal(altitudeM)) {
    return {
      inValidRange: false,
      status: 'invalid',
      warnings: [
        {
          code: 'NON_PHYSICAL_INPUT',
          severity: 'error',
          title: 'Invalid Altitude',
          message: 'Altitude must be a finite real number in meters.',
        },
      ],
    };
  }
  const warnings: PhysicsWarning[] = [];
  if (altitudeM < US76.MIN_GEOMETRIC_ALTITUDE_M) {
    warnings.push({
      code: 'OUT_OF_RANGE_ALTITUDE',
      severity: 'error',
      title: 'Below US76 Tabulation Limit',
      message: `Geometric altitude ${altitudeM.toFixed(1)} m is below the −5,000 m lower boundary of the U.S. Standard Atmosphere 1976 table. Extrapolation is blocked.`,
      reference: 'NASA-TM-X-74335',
    });
    return { inValidRange: false, status: 'out_of_range', warnings };
  }
  if (altitudeM > US76.MAX_GEOMETRIC_ALTITUDE_M) {
    warnings.push({
      code: 'EXTRAPOLATION_BLOCKED',
      severity: 'error',
      title: 'Above US76 Homosphere Limit (86 km)',
      message: `Geometric altitude ${(altitudeM / 1000).toFixed(2)} km exceeds the 86.0 km (84.852 km′) upper validity limit of the US76 continuum homosphere model. Thermospheric composition changes (N₂, O, O₂, Ar, He) and rarefied-gas physics (Knudsen number) require NRLMSISE-00 / JB2008 / DSMC models, which are not integrated.`,
      reference: 'NASA-TM-X-74335 Part 2',
    });
    return { inValidRange: false, status: 'out_of_range', warnings };
  }
  if (altitudeM < 0) {
    warnings.push({
      code: 'BELOW_SEA_LEVEL_EXT',
      severity: 'info',
      title: 'Below Mean Sea Level Extension',
      message: `Using linear tropospheric extension (L = −6.5 K/km′) below 0 m MSL. Valid in US76 table down to −5,000 m geometric (ICAO extends to −2,000 ft / −609.6 m).`,
      reference: 'NASA-TM-X-74335 / ICAO Doc 7488',
    });
    return { inValidRange: true, status: 'extended', warnings };
  }
  if (altitudeM > US76.MOLECULAR_WEIGHT_DEPARTURE_Z_M) {
    warnings.push({
      code: 'MOLECULAR_WEIGHT_TRANSITION',
      severity: 'info',
      title: 'Upper Mesosphere M/M₀ Correction Active',
      message: `Between 80 km and 86 km geometric, US76 Table 8 applies a small mean molecular-weight ratio correction (M/M₀ < 1.0), distinguishing kinetic temperature T from molecular-scale temperature T_M.`,
      reference: 'NASA-TM-X-74335 Table 8',
    });
    warnings.push({
      code: 'RAREFIED_FLOW_KNUDSEN',
      severity: 'warning',
      title: 'Approaching Rarefied Flow Regime',
      message: 'Above ~80 km, the molecular mean free path exceeds ~4 mm and continuum no-slip aerodynamics breaks down for small bodies or sharp leading edges (Knudsen number rises sharply).',
      reference: 'NASA-TM-X-74335',
    });
  }
  return { inValidRange: true, status: 'valid', warnings };
}
