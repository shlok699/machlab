import { describe, expect, it } from 'vitest';
import {
  CODATA_SI,
  US76,
  computeAtmosphere,
  computeIsentropicRatios,
  computeNormalShockRatios,
  interpolateGreatCircle,
} from '../src/physics';

describe('Production Readiness Audit — Regression & Independent 50-Digit Checks', () => {
  it('rejects non-finite, negative Mach, and gamma <= 1 in computeIsentropicRatios', () => {
    expect(() => computeIsentropicRatios(2.0, 1.0)).toThrow(RangeError);
    expect(() => computeIsentropicRatios(2.0, 0.9)).toThrow(RangeError);
    expect(() => computeIsentropicRatios(2.0, Number.NaN)).toThrow(RangeError);
    expect(() => computeIsentropicRatios(-2.0, 1.4)).toThrow(RangeError);
    expect(() => computeIsentropicRatios(Number.POSITIVE_INFINITY, 1.4)).toThrow(RangeError);
  });

  it('rejects non-finite and gamma <= 1 in computeNormalShockRatios', () => {
    expect(() => computeNormalShockRatios(2.0, 1.0)).toThrow(RangeError);
    expect(() => computeNormalShockRatios(2.0, 0.5)).toThrow(RangeError);
    expect(() => computeNormalShockRatios(2.0, Number.NaN)).toThrow(RangeError);
    expect(computeNormalShockRatios(Number.NaN, 1.4)).toBeNull();
    expect(computeNormalShockRatios(0.99, 1.4)).toBeNull();
  });

  it('matches independent 50-digit Decimal isentropic & normal shock references across M = 1.0..10.0', () => {
    // Expected values independently computed in Python decimal (prec=50), gamma = 1.4
    const cases = [
      {
        M: 1.0,
        t0t: 1.2,
        p0p: 1.892929158738,
        r0r: 1.577440965615,
        M2: 1.0,
        p2p1: 1.0,
        r2r1: 1.0,
        t2t1: 1.0,
        p02p01: 1.0,
      },
      {
        M: 1.5,
        t0t: 1.45,
        p0p: 3.671030627277,
        r0r: 2.531745260191,
        M2: 0.701088741693,
        p2p1: 2.458333333333,
        r2r1: 1.862068965517,
        t2t1: 1.320216049383,
        p02p01: 0.929786512283,
      },
      {
        M: 2.0,
        t0t: 1.8,
        p0p: 7.824449066867,
        r0r: 4.34691614826,
        M2: 0.57735026919,
        p2p1: 4.5,
        r2r1: 2.666666666667,
        t2t1: 1.6875,
        p02p01: 0.720873861485,
      },
      {
        M: 3.0,
        t0t: 2.8,
        p0p: 36.732721804952,
        r0r: 13.118829216054,
        M2: 0.475190963311,
        p2p1: 10.333333333333,
        r2r1: 3.857142857143,
        t2t1: 2.679012345679,
        p02p01: 0.328343888191,
      },
      {
        M: 5.0,
        t0t: 6.0,
        p0p: 529.089784441166,
        r0r: 88.181630740194,
        M2: 0.415227399269,
        p2p1: 29.0,
        r2r1: 5.0,
        t2t1: 5.8,
        p02p01: 0.061716319749,
      },
      {
        M: 10.0,
        t0t: 21.0,
        p0p: 42439.233510986,
        r0r: 2020.91588147552,
        M2: 0.387575273043,
        p2p1: 116.5,
        r2r1: 5.714285714286,
        t2t1: 20.3875,
        p02p01: 0.003044752643416,
      },
    ];

    for (const c of cases) {
      const iso = computeIsentropicRatios(c.M, 1.4);
      expect(Math.abs(iso.temperatureRatio - c.t0t) / c.t0t).toBeLessThan(1e-11);
      expect(Math.abs(iso.pressureRatio - c.p0p) / c.p0p).toBeLessThan(1e-11);
      expect(Math.abs(iso.densityRatio - c.r0r) / c.r0r).toBeLessThan(1e-11);

      const shock = computeNormalShockRatios(c.M, 1.4)!;
      expect(Math.abs(shock.downstreamMach - c.M2) / c.M2).toBeLessThan(1e-11);
      expect(Math.abs(shock.pressureRatioP2P1 - c.p2p1) / c.p2p1).toBeLessThan(1e-11);
      expect(Math.abs(shock.densityRatioRho2Rho1 - c.r2r1) / c.r2r1).toBeLessThan(1e-11);
      expect(Math.abs(shock.temperatureRatioT2T1 - c.t2t1) / c.t2t1).toBeLessThan(1e-11);
      expect(Math.abs(shock.totalPressureRatioP02P01 - c.p02p01) / c.p02p01).toBeLessThan(1e-11);
    }
  });

  it('rejects non-finite isaTemperatureOffsetK instead of coercing to zero', () => {
    const resNaN = computeAtmosphere({ altitudeM: 5000, isaTemperatureOffsetK: Number.NaN });
    expect(resNaN.status).toBe('invalid');
    expect(resNaN.inValidRange).toBe(false);
    expect(resNaN.warnings.some((w) => w.code === 'NON_PHYSICAL_INPUT' && w.severity === 'error')).toBe(true);

    const resInf = computeAtmosphere({ altitudeM: 5000, isaTemperatureOffsetK: Number.POSITIVE_INFINITY });
    expect(resInf.status).toBe('invalid');
    expect(resInf.inValidRange).toBe(false);
  });

  it('reports explicit singularity errors for H >= r0 and Z <= -r0', () => {
    const geoPot = computeAtmosphere({ altitudeM: US76.R0_EARTH_EFF, basis: 'geopotential' });
    expect(geoPot.status).toBe('invalid');
    expect(geoPot.warnings.some((w) => w.title === 'Geopotential Altitude Singularity')).toBe(true);

    const geom = computeAtmosphere({ altitudeM: -US76.R0_EARTH_EFF, basis: 'geometric' });
    expect(geom.status).toBe('invalid');
    expect(geom.warnings.some((w) => w.title === 'Geometric Altitude Singularity')).toBe(true);
  });

  it('handles antipodal and non-finite inputs safely in interpolateGreatCircle', () => {
    const midEq = interpolateGreatCircle(0, 0, 0, 180, 0.5);
    expect(Number.isFinite(midEq.latDeg)).toBe(true);
    expect(Number.isFinite(midEq.lonDeg)).toBe(true);

    const midDiag = interpolateGreatCircle(45, 0, -45, 180, 0.5);
    expect(Number.isFinite(midDiag.latDeg)).toBe(true);
    expect(Number.isFinite(midDiag.lonDeg)).toBe(true);

    // Midpoint should lie at 90 degrees angular distance from origin (dot product ~ 0)
    const toVec = (lat: number, lon: number) => {
      const p = (lat * Math.PI) / 180;
      const l = (lon * Math.PI) / 180;
      return [Math.cos(p) * Math.cos(l), Math.sin(p), Math.cos(p) * Math.sin(l)];
    };
    const v0 = toVec(45, 0);
    const vm = toVec(midDiag.latDeg, midDiag.lonDeg);
    const dot = v0[0] * vm[0] + v0[1] * vm[1] + v0[2] * vm[2];
    expect(Math.abs(dot)).toBeLessThan(1e-10);

    expect(() => interpolateGreatCircle(Number.NaN, 0, 10, 10, 0.5)).toThrow(RangeError);
    expect(() => interpolateGreatCircle(0, 0, 10, 10, Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it('guards custom gas Sutherland viscosity by both R and gamma and uses CODATA k_B for number density', () => {
    const customGamma = computeAtmosphere({
      altitudeM: 0,
      custom: {
        temperatureK: 288.15,
        specificGasConstant: US76.R_AIR,
        gamma: 1.67,
        pressurePa: 101_325,
      },
    });
    expect(customGamma.status).toBe('valid');
    expect(customGamma.dynamicViscosityPaS).toBeNull();
    // Independently verified: 101325 / (1.380649e-23 * 288.15) = 2.5469164933e+25 m^-3
    expect(customGamma.numberDensityM3).toBeCloseTo(2.5469164933e25, -15);
    expect(customGamma.molarMassKgMol).toBeCloseTo(CODATA_SI.MOLAR_GAS_R / US76.R_AIR, 10);

    const airLike = computeAtmosphere({
      altitudeM: 0,
      custom: {
        temperatureK: 288.15,
        specificGasConstant: US76.R_AIR,
        gamma: US76.GAMMA,
        pressurePa: 101_325,
      },
    });
    expect(airLike.dynamicViscosityPaS).not.toBeNull();
  });

  it('confirms exact R_air difference between US76 (8.31432) and CODATA 2019 SI is 17.153 ppm', () => {
    const rUS76 = US76.R_STAR / US76.M0;
    const rCODATA = CODATA_SI.MOLAR_GAS_R / US76.M0;
    const ppm = ((rCODATA - rUS76) / rUS76) * 1e6;
    expect(ppm).toBeCloseTo(17.153315, 4);
  });
});
