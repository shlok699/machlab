import { describe, expect, it } from 'vitest';
import {
  areaMachRatio,
  computeCriticalRatios,
  evaluateNozzleFlow,
  evaluateObliqueShock,
  evaluatePrandtlMeyerExpansion,
  obliqueShockMaxDeflection,
  prandtlMeyerMachFromNu,
  prandtlMeyerMaxNuRad,
  prandtlMeyerNuRad,
  solveMachFromAreaRatio,
} from '../src/physics';

const DEG_PER_RAD = 180 / Math.PI;
const RAD_PER_DEG = Math.PI / 180;

describe('Compressible Flow Laboratory — Independent Reference Benchmarks', () => {
  it('matches critical choking ratios for diatomic (γ=1.4) and monatomic (γ=5/3) gases', () => {
    // Independent 50-digit Python Decimal benchmarks
    const c14 = computeCriticalRatios(1.4);
    expect(c14.temperatureRatio).toBeCloseTo(0.833333333333, 10);
    expect(c14.pressureRatio).toBeCloseTo(0.528281787717, 10);
    expect(c14.densityRatio).toBeCloseTo(0.633938145261, 10);

    const cHe = computeCriticalRatios(5 / 3);
    expect(cHe.temperatureRatio).toBeCloseTo(0.75, 10);
    expect(cHe.pressureRatio).toBeCloseTo(0.487139289629, 10);
    expect(cHe.densityRatio).toBeCloseTo(0.649519052838, 10);
  });

  it('matches Area-Mach A/A* forward and inverse across subsonic, sonic, and supersonic branches', () => {
    // Independent exact rational & Decimal values (γ = 1.4)
    const cases = [
      { M: 0.2, ar: 2.96352, branch: 'subsonic' as const },
      { M: 0.5, ar: 1.33984375, branch: 'subsonic' as const },
      { M: 1.0, ar: 1.0, branch: 'sonic' as const },
      { M: 2.0, ar: 1.6875, branch: 'supersonic' as const },
      { M: 3.5, ar: 6.789620535714, branch: 'supersonic' as const },
      { M: 5.0, ar: 25.0, branch: 'supersonic' as const },
    ];
    for (const c of cases) {
      expect(areaMachRatio(c.M, 1.4)).toBeCloseTo(c.ar, 10);
      if (c.branch !== 'sonic') {
        expect(solveMachFromAreaRatio(c.ar, c.branch, 1.4)).toBeCloseTo(c.M, 10);
      } else {
        expect(solveMachFromAreaRatio(1.0, 'subsonic', 1.4)).toBe(1.0);
        expect(solveMachFromAreaRatio(1.0, 'supersonic', 1.4)).toBe(1.0);
      }
    }
  });

  it('matches independent θ–β–M oblique shock weak, strong, max-deflection, and detached benchmarks', () => {
    // M1 = 2.0, θ = 10° weak & strong (independently computed in Python)
    const weak = evaluateObliqueShock(2.0, 10.0, 'weak', 1.4);
    expect(weak.attached).toBe(true);
    expect(weak.shockAngleDeg).toBeCloseTo(39.31393184, 6);
    expect(weak.downstreamMach).toBeCloseTo(1.64052223, 6);
    expect(weak.pressureRatioP2P1).toBeCloseTo(1.7065786, 6);
    expect(weak.temperatureRatioT2T1).toBeCloseTo(1.17015128, 6);
    expect(weak.totalPressureRatioP02P01).toBeCloseTo(0.98464402, 6);
    expect(weak.thetaMaxDeg).toBeCloseTo(22.97353176, 6);
    expect(weak.betaAtThetaMaxDeg).toBeCloseTo(64.66897994, 5);

    const strong = evaluateObliqueShock(2.0, 10.0, 'strong', 1.4);
    expect(strong.attached).toBe(true);
    expect(strong.shockAngleDeg).toBeCloseTo(83.70008038, 6);
    expect(strong.downstreamMach).toBeCloseTo(0.60369764, 6);
    expect(strong.pressureRatioP2P1).toBeCloseTo(4.44380721, 6);
    expect(strong.temperatureRatioT2T1).toBeCloseTo(1.67771134, 6);
    expect(strong.totalPressureRatioP02P01).toBeCloseTo(0.72651548, 6);

    // M1 = 3.0, θ = 20° weak
    const m3 = evaluateObliqueShock(3.0, 20.0, 'weak', 1.4);
    expect(m3.shockAngleDeg).toBeCloseTo(37.76363415, 6);
    expect(m3.downstreamMach).toBeCloseTo(1.99413167, 6);
    expect(m3.pressureRatioP2P1).toBeCloseTo(3.77125746, 6);
    expect(m3.temperatureRatioT2T1).toBeCloseTo(1.5596173, 6);
    expect(m3.totalPressureRatioP02P01).toBeCloseTo(0.79601825, 6);
    expect(m3.thetaMaxDeg).toBeCloseTo(34.07343978, 6);

    // Detached bow shock when θ > θ_max
    const detached = evaluateObliqueShock(2.0, 25.0, 'weak', 1.4);
    expect(detached.attached).toBe(false);
    expect(detached.shockAngleDeg).toBeNull();
    expect(detached.downstreamMach).toBeNull();

    // Limit M1 = 1.0 → θ_max = 0°, β = 90°
    const sonicMax = obliqueShockMaxDeflection(1.0, 1.4);
    expect(sonicMax.thetaMaxDeg).toBe(0);
    expect(sonicMax.betaAtThetaMaxDeg).toBe(90);

    // Zero deflection strong root reduces to exact normal shock (β = 90°, M2 = 1/sqrt(3))
    const normalLimit = evaluateObliqueShock(2.0, 0, 'strong', 1.4);
    expect(normalLimit.shockAngleDeg).toBeCloseTo(90, 10);
    expect(normalLimit.downstreamMach).toBeCloseTo(0.577350269, 7);
    expect(normalLimit.pressureRatioP2P1).toBeCloseTo(4.5, 10);
  });

  it('matches Prandtl-Meyer expansion ν(M), ν_max, inversion, and vacuum guard', () => {
    expect(prandtlMeyerMaxNuRad(1.4) * DEG_PER_RAD).toBeCloseTo(130.4540768505, 8);
    expect(prandtlMeyerNuRad(1.0, 1.4) * DEG_PER_RAD).toBe(0);
    expect(prandtlMeyerNuRad(1.5, 1.4) * DEG_PER_RAD).toBeCloseTo(11.9052088267, 8);
    expect(prandtlMeyerNuRad(2.0, 1.4) * DEG_PER_RAD).toBeCloseTo(26.3797608134, 8);
    expect(prandtlMeyerNuRad(3.0, 1.4) * DEG_PER_RAD).toBeCloseTo(49.7573467443, 8);
    expect(prandtlMeyerNuRad(5.0, 1.4) * DEG_PER_RAD).toBeCloseTo(76.9202155085, 8);

    // Round-trip inversion
    expect(prandtlMeyerMachFromNu(26.3797608134 * RAD_PER_DEG, 1.4)).toBeCloseTo(2.0, 7);

    // Expansion M1 = 1.5 around θ = 15° convex corner
    const exp = evaluatePrandtlMeyerExpansion(1.5, 15.0, 1.4);
    expect(exp.valid).toBe(true);
    expect(exp.nu1Deg).toBeCloseTo(11.90520883, 6);
    expect(exp.nu2Deg).toBeCloseTo(26.90520883, 6);
    expect(exp.downstreamMach).toBeCloseTo(2.01911217, 6);
    expect(exp.pressureRatioP2P1).toBeCloseTo(0.4554241, 6);
    expect(exp.temperatureRatioT2T1).toBeCloseTo(0.79873842, 6);
    expect(exp.totalPressureRatioP02P01).toBe(1);

    // Vacuum limit overflow
    const vac = evaluatePrandtlMeyerExpansion(1.5, 125.0, 1.4);
    expect(vac.valid).toBe(false);
    expect(vac.exceedsVacuumLimit).toBe(true);
  });

  it('matches de Laval nozzle choking, mass flow, and internal normal shock position across regimes', () => {
    const base = {
      throatAreaM2: 0.01,
      exitAreaRatio: 2.0,
      stagnationPressurePa: 500_000,
      stagnationTemperatureK: 300,
      gamma: 1.4,
    };

    // Stagnant
    const stag = evaluateNozzleFlow({ ...base, backPressurePa: 500_000 });
    expect(stag.regime).toBe('stagnant');
    expect(stag.choked).toBe(false);
    expect(stag.massFlowActualKgS).toBe(0);

    // Unchoked subsonic
    const sub = evaluateNozzleFlow({ ...base, backPressurePa: 485_000 });
    expect(sub.regime).toBe('unchoked-subsonic');
    expect(sub.choked).toBe(false);
    expect(sub.massFlowActualKgS).toBeLessThan(sub.massFlowChokedKgS);

    // Shock inside diverging section (Pb = 325 kPa, independent Python benchmark)
    const sh = evaluateNozzleFlow({ ...base, backPressurePa: 325_000 });
    expect(sh.regime).toBe('choked-shock-inside');
    expect(sh.choked).toBe(true);
    expect(sh.massFlowChokedKgS).toBeCloseTo(11.66671415, 5);
    expect(sh.subsonicExitMach).toBeCloseTo(0.30590383, 6);
    expect(sh.subsonicExitPressurePa).toBeCloseTo(468581.2512, 1);
    expect(sh.designSupersonicExitMach).toBeCloseTo(2.19719812, 6);
    expect(sh.designExitPressurePa).toBeCloseTo(46966.3229, 1);
    expect(sh.normalShockAtExitBackPressurePa).toBeCloseTo(256700.364, 1);
    expect(sh.exitMach).toBeCloseTo(0.43689544, 6);
    expect(sh.shockTotalPressureRatio).toBeCloseTo(0.7410732, 6);
    expect(sh.shockUpstreamMach).toBeCloseTo(1.95670744, 6);
    expect(sh.shockAreaRatio).toBeCloseTo(1.62821302, 5);

    // Overexpanded (exit oblique shocks)
    const over = evaluateNozzleFlow({ ...base, backPressurePa: 120_000 });
    expect(over.regime).toBe('choked-overexpanded');
    expect(over.exitMach).toBeCloseTo(2.19719812, 6);

    // Ideally expanded
    const ideal = evaluateNozzleFlow({ ...base, backPressurePa: 46_966.3229 });
    expect(ideal.regime).toBe('choked-ideally-expanded');

    // Underexpanded
    const under = evaluateNozzleFlow({ ...base, backPressurePa: 20_000 });
    expect(under.regime).toBe('choked-underexpanded');
    expect(under.choked).toBe(true);
  });

  it('rejects invalid and out-of-domain inputs with RangeError', () => {
    expect(() => computeCriticalRatios(1.0)).toThrow(RangeError);
    expect(() => areaMachRatio(0, 1.4)).toThrow(RangeError);
    expect(() => solveMachFromAreaRatio(0.95, 'subsonic', 1.4)).toThrow(RangeError);
    expect(() => evaluateObliqueShock(0.8, 10, 'weak', 1.4)).toThrow(RangeError);
    expect(() => evaluateObliqueShock(2.0, -5, 'weak', 1.4)).toThrow(RangeError);
    expect(() => prandtlMeyerNuRad(0.9, 1.4)).toThrow(RangeError);
    expect(() => prandtlMeyerMachFromNu(150 * RAD_PER_DEG, 1.4)).toThrow(RangeError);
    expect(() =>
      evaluateNozzleFlow({
        throatAreaM2: -1,
        exitAreaRatio: 2,
        stagnationPressurePa: 500_000,
        stagnationTemperatureK: 300,
        backPressurePa: 100_000,
      }),
    ).toThrow(RangeError);
  });
});
