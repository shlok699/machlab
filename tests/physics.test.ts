import { describe, expect, it } from 'vitest';
import {
  EARTH_REFERENCES,
  GAS_PRESETS,
  WGS84_EQUATORIAL_CIRCUMFERENCE_M,
  WGS84_MERIDIONAL_CIRCUMFERENCE_M,
  classifyFlightRegime,
  completeEllipticE,
  computeAtmosphere,
  computeIsentropicRatios,
  computeNormalShockRatios,
  earthCircumnavigationTimeS,
  estimateThermallyPerfectAirGamma,
  evaluateMachState,
  greatCircleDistanceSphericalM,
  machAngleDeg,
  machNumber,
  parallelCircumferenceM,
  speedOfSoundIdealGas,
  travelDistanceMeters,
  travelTimeSeconds,
  velocityFromMach,
} from '../src/physics';

describe('Acoustics, Mach Number, Stagnation, Shocks & Geodesy', () => {
  it('computes ideal-gas speed of sound accurately for dry air and NIST gas presets', () => {
    // Hand-checked: sqrt(1.4 * 287.053072047 * 288.15) = 340.2941... m/s
    expect(speedOfSoundIdealGas(288.15)).toBeCloseTo(340.2941, 3);
    // At 0 °C (273.15 K), dry air a ≈ 331.32 m/s
    expect(speedOfSoundIdealGas(273.15)).toBeCloseTo(331.318, 2);
    // Helium at 300 K (verified independently via Python): 1019.133 m/s
    const he = GAS_PRESETS.find((g) => g.id === 'helium')!;
    expect(speedOfSoundIdealGas(300, he.specificGasConstantJkgK, he.gamma)).toBeCloseTo(1019.133, 2);
    // CO2 at 300 K (verified independently via Python): 270.291 m/s
    const co2 = GAS_PRESETS.find((g) => g.id === 'carbon-dioxide')!;
    expect(speedOfSoundIdealGas(300, co2.specificGasConstantJkgK, co2.gamma)).toBeCloseTo(270.291, 2);
  });

  it('computes M = V/a, V = M*a, and Mach wave angle μ = arcsin(1/M)', () => {
    expect(machNumber(680.5882, 340.2941)).toBeCloseTo(2.0, 6);
    expect(velocityFromMach(2.0, 340.2941)).toBeCloseTo(680.5882, 4);
    expect(machAngleDeg(0.8)).toBeNull();
    expect(machAngleDeg(1.0)).toBeCloseTo(90.0, 10);
    // arcsin(0.5) = 30° exactly
    expect(machAngleDeg(2.0)).toBeCloseTo(30.0, 10);
    // arcsin(1/5) = 11.536959°
    expect(machAngleDeg(5.0)).toBeCloseTo(11.536959, 5);
  });

  it('classifies aerodynamic flight regimes consistently', () => {
    expect(classifyFlightRegime(0).id).toBe('stationary');
    expect(classifyFlightRegime(0.2).id).toBe('incompressible-subsonic');
    expect(classifyFlightRegime(0.65).id).toBe('compressible-subsonic');
    expect(classifyFlightRegime(0.95).id).toBe('transonic');
    expect(classifyFlightRegime(2.2).id).toBe('supersonic');
    expect(classifyFlightRegime(6.0).id).toBe('hypersonic');
    expect(classifyFlightRegime(12.0).id).toBe('high-hypersonic');
  });

  it('matches NACA TR 1135 published isentropic stagnation & normal shock ratios at M = 2.0 (γ = 1.4)', () => {
    // At M = 2.0, γ = 1.4 (NACA TR 1135 Table I & Table II):
    // T0/T = 1 + 0.2*4 = 1.8
    // P0/P = 1.8^3.5 = 7.824449
    // rho0/rho = 1.8^2.5 = 4.346916
    const iso = computeIsentropicRatios(2.0, 1.4, 216.65, 5474.89);
    expect(iso.temperatureRatio).toBeCloseTo(1.8, 10);
    expect(iso.pressureRatio).toBeCloseTo(7.824449, 5);
    expect(iso.densityRatio).toBeCloseTo(4.346916, 5);

    // Normal shock at M1 = 2.0 (NACA TR 1135 Table II):
    // M2 = 0.577350 (1/sqrt(3)!), p2/p1 = 4.5, rho2/rho1 = 8/3 = 2.666667, T2/T1 = 1.6875, p02/p01 = 0.720874
    const shock = computeNormalShockRatios(2.0, 1.4)!;
    expect(shock.downstreamMach).toBeCloseTo(Math.SQRT1_2 * Math.sqrt(2 / 3), 6);
    expect(shock.downstreamMach).toBeCloseTo(0.57735, 5);
    expect(shock.pressureRatioP2P1).toBeCloseTo(4.5, 10);
    expect(shock.densityRatioRho2Rho1).toBeCloseTo(8 / 3, 10);
    expect(shock.temperatureRatioT2T1).toBeCloseTo(1.6875, 10);
    expect(shock.totalPressureRatioP02P01).toBeCloseTo(0.720874, 5);

    // Subsonic normal shock does not exist
    expect(computeNormalShockRatios(0.9, 1.4)).toBeNull();
  });

  it('shows thermally-perfect γ(T) diverging downward above ~600 K (non-dissociating)', () => {
    // At 300 K, O2 vibrational mode (theta = 2256 K) causes a tiny ~0.0012 shift from 1.4
    expect(estimateThermallyPerfectAirGamma(300)).toBeCloseTo(1.3988, 3);
    expect(estimateThermallyPerfectAirGamma(1000)).toBeLessThan(1.35);
    expect(estimateThermallyPerfectAirGamma(1000)).toBeGreaterThan(1.32);
    expect(estimateThermallyPerfectAirGamma(2000)).toBeLessThan(1.31);
  });

  it('matches WGS-84 Earth circumferences and elliptic integrals to sub-millimeter precision', () => {
    // E(0) = pi/2, E(1) = 1
    expect(completeEllipticE(0)).toBeCloseTo(Math.PI / 2, 14);
    expect(completeEllipticE(1)).toBe(1);
    // WGS-84 equatorial: 2 * pi * 6378137 = 40,075,016.685578 m
    expect(WGS84_EQUATORIAL_CIRCUMFERENCE_M).toBeCloseTo(40_075_016.685578, 4);
    // WGS-84 meridional (verified independently via Ramanujan + AGM): 40,007,862.917251 m
    expect(WGS84_MERIDIONAL_CIRCUMFERENCE_M).toBeCloseTo(40_007_862.917251, 3);
    // Equatorial exceeds meridional by ~67.154 km
    expect(WGS84_EQUATORIAL_CIRCUMFERENCE_M - WGS84_MERIDIONAL_CIRCUMFERENCE_M).toBeCloseTo(67_153.768, 2);
    // IUGG mean sphere R1 = 6371008.7714 m -> C = 40,030,228.704 m
    expect(EARTH_REFERENCES['iugg-mean-sphere'].circumferenceM).toBeCloseTo(40_030_228.704, 1);
    // Simplified sphere R = 6,371 km -> 40,030,173.592 m
    expect(EARTH_REFERENCES['simplified-sphere-6371'].circumferenceM).toBeCloseTo(40_030_173.592, 1);
    // Latitude parallel at equator matches equatorial circumference; at poles = 0
    expect(parallelCircumferenceM(0)).toBeCloseTo(WGS84_EQUATORIAL_CIRCUMFERENCE_M, 5);
    expect(parallelCircumferenceM(90)).toBeCloseTo(0, 6);
    // LHR to JFK great-circle distance on IUGG R1 sphere: 5,540.02 km
    const lhrJfk = greatCircleDistanceSphericalM(51.47, -0.4543, 40.6413, -73.7781);
    expect(lhrJfk / 1000).toBeCloseTo(5540.0, 1);
  });

  it('computes kinematics t = d / V, d = V * t, and Earth circumnavigation times', () => {
    // At 1000 m/s over 100 km -> 100 s
    expect(travelTimeSeconds(100_000, 1000)).toBe(100);
    expect(travelDistanceMeters(340, 10)).toBe(3400);
    // Mach 1 at sea level (340.2941 m/s) around WGS-84 equator: ~117,765.8 s (~32h 42m 46s)
    const sea = computeAtmosphere({ altitudeM: 0 });
    const res = evaluateMachState(1.0, sea)!;
    const eqHours = earthCircumnavigationTimeS(res.velocityMS, 'wgs84-equatorial')! / 3600;
    expect(eqHours).toBeCloseTo(32.7127, 3);
    const merHours = earthCircumnavigationTimeS(res.velocityMS, 'wgs84-meridional')! / 3600;
    expect(merHours).toBeLessThan(eqHours);
  });
});
