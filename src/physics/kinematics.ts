/**
 * MACHLAB Standalone Physics Engine — Kinematics, Travel Time & Comparison Engine
 */

import {
  classifyFlightRegime,
  computeIsentropicRatios,
  computeNormalShockRatios,
  machAngleDeg,
  machAngleRad,
  machNumber,
  velocityFromMach,
} from './acoustics';
import { computeAtmosphere } from './atmosphere';
import { EARTH_REFERENCES } from './earth';
import type {
  AtmosphereInput,
  AtmosphereState,
  ComparisonEntryInput,
  ComparisonEntryResult,
  EarthReferenceId,
  MachCalculationResult,
  PhysicsWarning,
  VelocityUnit,
} from './types';
import { velocityFromMS } from './units';
import { isFiniteReal, validateMachNumber } from './validation';

/**
 * Travel time equation: t = d / V.
 * Returns null if distance < 0, velocity <= 0, or non-finite inputs.
 */
export function travelTimeSeconds(distanceM: number, velocityMS: number): number | null {
  if (!isFiniteReal(distanceM) || !isFiniteReal(velocityMS)) return null;
  if (distanceM < 0 || velocityMS <= 0) return null;
  return distanceM / velocityMS;
}

/**
 * Distance equation: d = V · t.
 * Returns null if velocity < 0, time < 0, or non-finite inputs.
 */
export function travelDistanceMeters(velocityMS: number, timeS: number): number | null {
  if (!isFiniteReal(velocityMS) || !isFiniteReal(timeS)) return null;
  if (velocityMS < 0 || timeS < 0) return null;
  return velocityMS * timeS;
}

/**
 * Time to traverse an explicitly identified Earth circumference reference: t = C / V.
 */
export function earthCircumnavigationTimeS(
  velocityMS: number,
  referenceId: EarthReferenceId = 'wgs84-equatorial',
): number | null {
  const ref = EARTH_REFERENCES[referenceId];
  return travelTimeSeconds(ref.circumferenceM, velocityMS);
}

/**
 * Full Mach calculation bundle for a given Mach number and atmospheric state.
 * Returns null if Mach or atmospheric speed of sound is invalid / out of range.
 */
export function evaluateMachState(
  mach: number,
  atmosphere: AtmosphereState,
  referenceDistanceM: number = EARTH_REFERENCES['wgs84-equatorial'].circumferenceM,
): MachCalculationResult | null {
  const mCheck = validateMachNumber(mach);
  if (!mCheck.ok || !atmosphere.inValidRange || atmosphere.speedOfSoundMS === null) {
    return null;
  }

  const a = atmosphere.speedOfSoundMS;
  const V = velocityFromMach(mach, a);
  const regime = classifyFlightRegime(mach);
  const angleRad = machAngleRad(mach);
  const angleDeg = machAngleDeg(mach);
  const dynamicPressurePa =
    atmosphere.densityKgM3 !== null ? 0.5 * atmosphere.densityKgM3 * V * V : null;

  const isentropic = computeIsentropicRatios(
    mach,
    atmosphere.gamma,
    atmosphere.temperatureK,
    atmosphere.pressurePa,
  );
  const normalShock = computeNormalShockRatios(mach, atmosphere.gamma);
  const timeS = travelTimeSeconds(referenceDistanceM, V);

  const earthOrbitTimesS: Record<EarthReferenceId, number | null> = {
    'wgs84-equatorial': earthCircumnavigationTimeS(V, 'wgs84-equatorial'),
    'wgs84-meridional': earthCircumnavigationTimeS(V, 'wgs84-meridional'),
    'iugg-mean-sphere': earthCircumnavigationTimeS(V, 'iugg-mean-sphere'),
    'wgs84-authalic': earthCircumnavigationTimeS(V, 'wgs84-authalic'),
    'simplified-sphere-6371': earthCircumnavigationTimeS(V, 'simplified-sphere-6371'),
  };

  const warnings: PhysicsWarning[] = [...atmosphere.warnings, ...mCheck.warnings];

  return {
    mach,
    velocityMS: V,
    speedOfSoundMS: a,
    regime,
    machAngleRad: angleRad,
    machAngleDeg: angleDeg,
    dynamicPressurePa,
    isentropic,
    normalShock,
    travelTimeS: timeS,
    earthOrbitTimesS,
    atmosphere,
    warnings,
  };
}

/**
 * Inverse calculation: given velocity V [m/s] and an atmospheric state, compute Mach state.
 */
export function evaluateVelocityState(
  velocityMS: number,
  atmosphere: AtmosphereState,
  referenceDistanceM: number = EARTH_REFERENCES['wgs84-equatorial'].circumferenceM,
): MachCalculationResult | null {
  if (!isFiniteReal(velocityMS) || velocityMS < 0) return null;
  if (!atmosphere.inValidRange || atmosphere.speedOfSoundMS === null) return null;
  const M = machNumber(velocityMS, atmosphere.speedOfSoundMS);
  return evaluateMachState(M, atmosphere, referenceDistanceM);
}

/**
 * Synchronized comparison engine for the Mach Comparison Studio.
 * All comparison rows share the exact same underlying atmospheric and kinematics engine.
 */
export interface ComparisonStudioOptions {
  readonly entries: readonly ComparisonEntryInput[];
  readonly sharedAtmosphere: AtmosphereInput;
  readonly velocityUnit: VelocityUnit;
  readonly distanceM: number;
  readonly durationS: number;
  readonly earthReferenceId: EarthReferenceId;
  readonly baselineEntryId?: string;
}

export function evaluateComparisonSet(options: ComparisonStudioOptions): {
  readonly sharedAtmosphereState: AtmosphereState;
  readonly rows: readonly ComparisonEntryResult[];
} {
  const sharedAtmosphereState = computeAtmosphere(options.sharedAtmosphere);
  const prelim = options.entries.map((entry) => {
    const mCheck = validateMachNumber(entry.mach);
    if (!mCheck.ok) {
      return { input: entry, result: null, error: mCheck.error };
    }
    const atmo =
      entry.altitudeOverrideM !== null && !options.sharedAtmosphere.custom
        ? computeAtmosphere({
            ...options.sharedAtmosphere,
            altitudeM: entry.altitudeOverrideM,
          })
        : sharedAtmosphereState;

    if (!atmo.inValidRange || atmo.speedOfSoundMS === null) {
      const err = atmo.warnings.find((w) => w.severity === 'error')?.message ?? 'Atmospheric altitude out of valid US76 range.';
      return { input: entry, result: null, error: err };
    }

    const result = evaluateMachState(entry.mach, atmo, options.distanceM);
    return { input: entry, result, error: result ? null : 'Unable to compute Mach state.' };
  });

  const baselineRow =
    (options.baselineEntryId
      ? prelim.find((r) => r.input.id === options.baselineEntryId && r.result !== null)
      : undefined) ?? prelim.find((r) => r.result !== null);

  const baselineSpeed = baselineRow?.result?.velocityMS ?? null;

  const rows: ComparisonEntryResult[] = prelim.map(({ input, result, error }) => {
    if (!result) {
      return {
        input,
        result: null,
        speedDisplay: null,
        distanceForDurationM: null,
        timeForDistanceS: null,
        earthCircumferenceTimeS: null,
        relativeToBaselineSpeed: null,
        error,
      };
    }

    return {
      input,
      result,
      speedDisplay: velocityFromMS(result.velocityMS, options.velocityUnit),
      distanceForDurationM: travelDistanceMeters(result.velocityMS, options.durationS),
      timeForDistanceS: travelTimeSeconds(options.distanceM, result.velocityMS),
      earthCircumferenceTimeS: earthCircumnavigationTimeS(result.velocityMS, options.earthReferenceId),
      relativeToBaselineSpeed:
        baselineSpeed !== null && baselineSpeed > 0 ? result.velocityMS / baselineSpeed : null,
      error: null,
    };
  });

  return { sharedAtmosphereState, rows };
}
