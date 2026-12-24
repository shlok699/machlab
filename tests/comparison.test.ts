import { describe, expect, it } from 'vitest';
import {
  EARTH_REFERENCES,
  evaluateComparisonSet,
  velocityFromMS,
} from '../src/physics';

describe('Comparison Studio Consistency Integration', () => {
  it('scales velocity, distance, travel time, and baseline ratios identically across entries', () => {
    const out = evaluateComparisonSet({
      entries: [
        { id: 'm1', label: 'Mach 1', mach: 1.0, colorToken: '#38bdf8', altitudeOverrideM: null },
        { id: 'm2', label: 'Mach 2', mach: 2.0, colorToken: '#fb7185', altitudeOverrideM: null },
        { id: 'm4', label: 'Mach 4', mach: 4.0, colorToken: '#f59e0b', altitudeOverrideM: null },
      ],
      sharedAtmosphere: { altitudeM: 11_000, basis: 'geopotential' },
      velocityUnit: 'km/h',
      distanceM: 5_000_000,
      durationS: 3600,
      earthReferenceId: 'wgs84-equatorial',
      baselineEntryId: 'm1',
    });

    expect(out.sharedAtmosphereState.speedOfSoundMS).toBeCloseTo(295.07, 2);
    expect(out.rows).toHaveLength(3);

    const [r1, r2, r4] = out.rows;
    expect(r1.relativeToBaselineSpeed).toBeCloseTo(1.0, 10);
    expect(r2.relativeToBaselineSpeed).toBeCloseTo(2.0, 10);
    expect(r4.relativeToBaselineSpeed).toBeCloseTo(4.0, 10);

    // Travel time halves when Mach doubles at identical altitude
    expect(r1.timeForDistanceS! / r2.timeForDistanceS!).toBeCloseTo(2.0, 10);
    expect(r2.timeForDistanceS! / r4.timeForDistanceS!).toBeCloseTo(2.0, 10);

    // Display speed matches km/h conversion of result velocityMS
    expect(r2.speedDisplay).toBeCloseTo(velocityFromMS(r2.result!.velocityMS, 'km/h'), 10);

    // Earth circumference time equals C / V
    const expectedOrbitS = EARTH_REFERENCES['wgs84-equatorial'].circumferenceM / r1.result!.velocityMS;
    expect(r1.earthCircumferenceTimeS).toBeCloseTo(expectedOrbitS, 8);
  });

  it('supports per-entry altitude override without mutating shared altitude', () => {
    const out = evaluateComparisonSet({
      entries: [
        { id: 'sl', label: 'M2 @ Sea Level', mach: 2.0, colorToken: '#38bdf8', altitudeOverrideM: 0 },
        { id: 'tp', label: 'M2 @ 11 km′', mach: 2.0, colorToken: '#fb7185', altitudeOverrideM: 11_019.07 },
      ],
      sharedAtmosphere: { altitudeM: 0, basis: 'geometric' },
      velocityUnit: 'm/s',
      distanceM: 1_000_000,
      durationS: 600,
      earthReferenceId: 'wgs84-meridional',
    });

    // At identical Mach 2, sea level is significantly faster than tropopause (warmer air -> higher a)
    expect(out.rows[0].result!.velocityMS).toBeGreaterThan(out.rows[1].result!.velocityMS);
    expect(out.rows[0].timeForDistanceS!).toBeLessThan(out.rows[1].timeForDistanceS!);
  });
});
