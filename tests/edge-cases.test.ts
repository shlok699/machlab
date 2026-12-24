import { describe, expect, it } from 'vitest';
import {
  computeAtmosphere,
  evaluateComparisonSet,
  evaluateMachState,
  machNumber,
  speedOfSoundIdealGas,
  travelDistanceMeters,
  travelTimeSeconds,
  validateGamma,
  validateMachNumber,
  validateTemperatureK,
} from '../src/physics';

describe('Invalid Inputs & Numerical Edge Cases', () => {
  it('rejects NaN, Infinity, zero, and negative temperatures in speedOfSoundIdealGas', () => {
    expect(() => speedOfSoundIdealGas(0)).toThrow(RangeError);
    expect(() => speedOfSoundIdealGas(-50)).toThrow(RangeError);
    expect(() => speedOfSoundIdealGas(Number.NaN)).toThrow(RangeError);
    expect(() => speedOfSoundIdealGas(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => speedOfSoundIdealGas(288.15, 287, 1.0)).toThrow(RangeError);
    expect(() => speedOfSoundIdealGas(288.15, -287, 1.4)).toThrow(RangeError);
  });

  it('rejects invalid Mach inputs cleanly', () => {
    expect(validateMachNumber(-0.1).ok).toBe(false);
    expect(validateMachNumber(Number.NaN).ok).toBe(false);
    expect(validateMachNumber(Number.POSITIVE_INFINITY).ok).toBe(false);
    expect(validateMachNumber(0).ok).toBe(true);
    expect(validateMachNumber(6).warnings.some((w) => w.code === 'HYPERSONIC_REAL_GAS')).toBe(true);
    expect(() => machNumber(-10, 340)).toThrow(RangeError);
    expect(() => machNumber(10, 0)).toThrow(RangeError);
  });

  it('handles zero velocity in travel time without returning Infinity or NaN', () => {
    const sea = computeAtmosphere({ altitudeM: 0 });
    const zero = evaluateMachState(0, sea)!;
    expect(zero.velocityMS).toBe(0);
    expect(zero.travelTimeS).toBeNull();
    expect(zero.earthOrbitTimesS['wgs84-equatorial']).toBeNull();
    expect(zero.machAngleDeg).toBeNull();
    expect(zero.normalShock).toBeNull();
    expect(travelTimeSeconds(1000, 0)).toBeNull();
    expect(travelTimeSeconds(-10, 100)).toBeNull();
    expect(travelDistanceMeters(100, -5)).toBeNull();
  });

  it('flags non-physical gamma and extreme custom gas temperatures', () => {
    expect(validateGamma(0.9).ok).toBe(false);
    expect(validateGamma(1.9).warnings.some((w) => w.code === 'NON_PHYSICAL_INPUT')).toBe(true);
    expect(validateTemperatureK(50).warnings.some((w) => w.code === 'LOW_TEMP_CONDENSATION')).toBe(true);
    expect(validateTemperatureK(900).warnings.some((w) => w.code === 'HIGH_TEMP_VIBRATIONAL')).toBe(true);
    expect(validateTemperatureK(2500).warnings.some((w) => w.code === 'HIGH_TEMP_DISSOCIATION')).toBe(true);
  });

  it('prevents crashing when an ISA temperature offset pushes T below 0 K', () => {
    const impossible = computeAtmosphere({
      altitudeM: 11_000,
      basis: 'geopotential',
      isaTemperatureOffsetK: -250,
    });
    expect(impossible.inValidRange).toBe(false);
    expect(impossible.status).toBe('invalid');
    expect(impossible.speedOfSoundMS).toBeNull();
  });

  it('isolates per-row errors in comparison studio without failing valid entries', () => {
    const out = evaluateComparisonSet({
      entries: [
        { id: 'bad', label: 'Invalid', mach: -3, colorToken: '#fb7185', altitudeOverrideM: null },
        { id: 'oor', label: 'Above 86 km', mach: 2, colorToken: '#f59e0b', altitudeOverrideM: 120_000 },
        { id: 'good', label: 'Valid M2', mach: 2, colorToken: '#38bdf8', altitudeOverrideM: 0 },
      ],
      sharedAtmosphere: { altitudeM: 0 },
      velocityUnit: 'm/s',
      distanceM: 100_000,
      durationS: 60,
      earthReferenceId: 'wgs84-equatorial',
    });

    expect(out.rows[0].error).not.toBeNull();
    expect(out.rows[0].result).toBeNull();
    expect(out.rows[1].error).not.toBeNull();
    expect(out.rows[1].result).toBeNull();
    expect(out.rows[2].error).toBeNull();
    expect(out.rows[2].result).not.toBeNull();
    expect(out.rows[2].relativeToBaselineSpeed).toBeCloseTo(1.0, 10);
  });

  it('preserves high numerical stability at extreme Mach numbers', () => {
    const sea = computeAtmosphere({ altitudeM: 0 });
    const res = evaluateMachState(25, sea)!;
    expect(Number.isFinite(res.machAngleDeg!)).toBe(true);
    expect(res.machAngleDeg!).toBeCloseTo(2.2924, 3);
    expect(Number.isFinite(res.isentropic.pressureRatio)).toBe(true);
    expect(res.warnings.some((w) => w.code === 'HYPERSONIC_REAL_GAS')).toBe(true);
  });
});
