import { describe, expect, it } from 'vitest';
import {
  US76,
  computeAtmosphere,
  geometricToGeopotential,
  geopotentialToGeometric,
  molecularWeightRatio,
  sampleUS76Profile,
  sutherlandViscosityPaS,
} from '../src/physics';

describe('U.S. Standard Atmosphere 1976 — Published NASA-TM-X-74335 Verification', () => {
  it('matches exact sea-level reference properties (NASA-TM-X-74335 Table 1)', () => {
    const sea = computeAtmosphere({ altitudeM: 0, basis: 'geometric' });
    expect(sea.inValidRange).toBe(true);
    expect(sea.status).toBe('valid');
    expect(sea.layerName).toBe('Troposphere');
    expect(sea.temperatureK).toBeCloseTo(288.15, 6);
    expect(sea.pressurePa).toBeCloseTo(101_325, 6);
    expect(sea.densityKgM3).toBeCloseTo(1.225, 4);
    expect(sea.speedOfSoundMS).toBeCloseTo(340.294, 2);
    expect(sea.gravityMS2).toBeCloseTo(9.80665, 6);
    // NASA Table 1 sea-level dynamic viscosity: 1.7894e-5 kg/(m·s)
    expect(sea.dynamicViscosityPaS).toBeCloseTo(1.7894e-5, 8);
    // Mean free path at sea level: ~6.6328e-8 m
    expect(sea.meanFreePathM).toBeCloseTo(6.6328e-8, 10);
  });

  it('matches published US76 layer breakpoints in geopotential altitude (Table 4)', () => {
    const checkpoints = [
      { h: 11_000, T: 216.65, P: 22_632.06, rho: 0.363918, a: 295.07, layer: 'Tropopause / Lower Stratosphere' },
      { h: 20_000, T: 216.65, P: 5_474.89, rho: 0.088035, a: 295.07, layer: 'Stratosphere I' },
      { h: 32_000, T: 228.65, P: 868.02, rho: 0.013225, a: 303.131, layer: 'Stratosphere II' },
      { h: 47_000, T: 270.65, P: 110.906, rho: 0.0014275, a: 329.799, layer: 'Stratopause' },
      { h: 51_000, T: 270.65, P: 66.9389, rho: 0.0008616, a: 329.799, layer: 'Mesosphere I' },
      { h: 71_000, T: 214.65, P: 3.95642, rho: 6.4211e-5, a: 293.705, layer: 'Mesosphere II' },
    ];

    for (const cp of checkpoints) {
      const state = computeAtmosphere({ altitudeM: cp.h, basis: 'geopotential' });
      expect(state.inValidRange).toBe(true);
      expect(state.temperatureK).toBeCloseTo(cp.T, 3);
      expect(Math.abs(state.pressurePa! - cp.P) / cp.P).toBeLessThan(2e-4);
      expect(Math.abs(state.densityKgM3! - cp.rho) / cp.rho).toBeLessThan(2e-4);
      expect(state.speedOfSoundMS).toBeCloseTo(cp.a, 2);
      expect(state.layerName).toBe(cp.layer);
    }
  });

  it('distinguishes geometric and geopotential altitude accurately', () => {
    const z = 86_000;
    const h = geometricToGeopotential(z);
    expect(h).toBeCloseTo(84_852.0458, 3);
    expect(geopotentialToGeometric(h)).toBeCloseTo(z, 7);

    // At Z = 50 km, difference should be ~390 m
    const h50 = geometricToGeopotential(50_000);
    expect(50_000 - h50).toBeCloseTo(390.23, 1);

    // Passing 11,000 m geometric vs 11,000 m geopotential yields slightly different T
    const geom11 = computeAtmosphere({ altitudeM: 11_000, basis: 'geometric' });
    const geop11 = computeAtmosphere({ altitudeM: 11_000, basis: 'geopotential' });
    expect(geop11.temperatureK).toBeCloseTo(216.65, 6);
    expect(geom11.temperatureK!).toBeGreaterThan(geop11.temperatureK!);
  });

  it('applies Table 8 M/M0 molecular weight ratio between 80 km and 86 km geometric', () => {
    expect(molecularWeightRatio(79_999)).toBe(1.0);
    expect(molecularWeightRatio(80_000)).toBe(1.0);
    expect(molecularWeightRatio(86_000)).toBeCloseTo(0.999579, 6);

    const top = computeAtmosphere({ altitudeM: 86_000, basis: 'geometric' });
    expect(top.inValidRange).toBe(true);
    expect(top.molecularScaleTemperatureK).toBeCloseTo(186.946, 2);
    // Kinetic temperature T = T_M * (M/M0) = 186.946 * 0.999579 = 186.867 K
    expect(top.temperatureK).toBeCloseTo(186.867, 2);
    expect(Math.abs(top.pressurePa! - 0.37338) / 0.37338).toBeLessThan(1e-3);
    expect(top.warnings.some((w) => w.code === 'MOLECULAR_WEIGHT_TRANSITION')).toBe(true);
    expect(top.warnings.some((w) => w.code === 'RAREFIED_FLOW_KNUDSEN')).toBe(true);
  });

  it('handles pressure and temperature continuity across every layer boundary', () => {
    const boundariesH = [11_000, 20_000, 32_000, 47_000, 51_000, 71_000];
    for (const h of boundariesH) {
      const below = computeAtmosphere({ altitudeM: h - 0.01, basis: 'geopotential' });
      const above = computeAtmosphere({ altitudeM: h + 0.01, basis: 'geopotential' });
      expect(Math.abs(below.pressurePa! - above.pressurePa!) / below.pressurePa!).toBeLessThan(1e-5);
      expect(Math.abs(below.temperatureK! - above.temperatureK!)).toBeLessThan(1e-3);
      expect(Math.abs(below.speedOfSoundMS! - above.speedOfSoundMS!)).toBeLessThan(1e-3);
    }
  });

  it('supports below-sea-level extension to -5000 m geometric with info warning', () => {
    const deadSea = computeAtmosphere({ altitudeM: -430, basis: 'geometric' });
    expect(deadSea.inValidRange).toBe(true);
    expect(deadSea.status).toBe('extended');
    expect(deadSea.temperatureK!).toBeGreaterThan(US76.T0);
    expect(deadSea.pressurePa!).toBeGreaterThan(US76.P0);
    expect(deadSea.warnings.some((w) => w.code === 'BELOW_SEA_LEVEL_EXT')).toBe(true);

    // At -5000 m geometric, published US76 T ~ 320.68 K, P ~ 1.778e5 Pa
    const minus5k = computeAtmosphere({ altitudeM: -5000, basis: 'geometric' });
    expect(minus5k.inValidRange).toBe(true);
    expect(minus5k.temperatureK).toBeCloseTo(320.68, 1);
    expect(Math.abs(minus5k.pressurePa! - 177_760) / 177_760).toBeLessThan(2e-3);
  });

  it('blocks silent extrapolation beyond [-5,000 m, +86,000 m] geometric', () => {
    const tooHigh = computeAtmosphere({ altitudeM: 86_001, basis: 'geometric' });
    expect(tooHigh.inValidRange).toBe(false);
    expect(tooHigh.status).toBe('out_of_range');
    expect(tooHigh.speedOfSoundMS).toBeNull();
    expect(tooHigh.pressurePa).toBeNull();
    expect(tooHigh.warnings.some((w) => w.code === 'EXTRAPOLATION_BLOCKED')).toBe(true);

    const tooLow = computeAtmosphere({ altitudeM: -5_001, basis: 'geometric' });
    expect(tooLow.inValidRange).toBe(false);
    expect(tooLow.status).toBe('out_of_range');
    expect(tooLow.warnings.some((w) => w.code === 'OUT_OF_RANGE_ALTITUDE')).toBe(true);
  });

  it('handles ISA temperature offsets (constant pressure altitude convention)', () => {
    const std = computeAtmosphere({ altitudeM: 10_000, basis: 'geometric' });
    const hot = computeAtmosphere({ altitudeM: 10_000, basis: 'geometric', isaTemperatureOffsetK: 20 });
    expect(hot.source).toBe('us76-offset');
    expect(hot.pressurePa).toBeCloseTo(std.pressurePa!, 8);
    expect(hot.temperatureK).toBeCloseTo(std.temperatureK! + 20, 8);
    expect(hot.densityKgM3!).toBeLessThan(std.densityKgM3!);
    expect(hot.speedOfSoundMS!).toBeGreaterThan(std.speedOfSoundMS!);
    expect(hot.warnings.some((w) => w.code === 'ISA_TEMPERATURE_OFFSET')).toBe(true);
  });

  it('computes Sutherland viscosity and vertical profile sampling cleanly', () => {
    expect(sutherlandViscosityPaS(216.65)).toBeCloseTo(1.4216e-5, 8);
    const profile = sampleUS76Profile(87, 0, 86_000);
    expect(profile).toHaveLength(87);
    expect(profile.every((p) => p.inValidRange)).toBe(true);
  });
});
