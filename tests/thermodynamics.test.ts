import { describe, expect, it } from 'vitest';
import {
  ATMOSPHERE_MODEL_REGISTRY,
  BINARY_AIR_MIXTURE,
  compareUS76Deviations,
  evaluateAirThermodynamics,
} from '../src/physics';

describe('Thermodynamics & Advanced Atmosphere Model Registry', () => {
  it('verifies binary N₂/O₂ mixture molar mass, specific gas constant, and US76 comparison', () => {
    // Independent Python calculation using US76 Table 3 molar masses & CODATA 2019 SI R
    expect(BINARY_AIR_MIXTURE.molarMassKgMol).toBeCloseTo(0.0288583048, 12);
    expect(BINARY_AIR_MIXTURE.specificGasConstantJkgK).toBeCloseTo(288.1133412297, 8);
    expect(BINARY_AIR_MIXTURE.us76SpecificGasConstantJkgK).toBeCloseTo(287.0530720471, 8);
    expect(BINARY_AIR_MIXTURE.deltaRPercentVsUS76).toBeCloseTo(0.36936347, 6);
    expect(BINARY_AIR_MIXTURE.deltaSoundSpeedPercentVsUS76).toBeCloseTo(0.18451151, 6);
  });

  it('separates frozen-vibration, vibrationally relaxed fixed-composition, and external chemical-equilibrium sound speeds', () => {
    // Independent Python checks using Anderson textbook θ_v (N2: 3393 K, O2: 2256 K) & R_mix = 288.1133412297
    const cases = [
      {
        T: 200,
        cv: 2.50035023,
        cp: 3.50035023,
        gamma: 1.39994397,
        aFrozen: 284.02770207,
        aUS76: 283.50460344,
        cvJ: 720.384259,
        cpJ: 1008.4976,
        aRelaxed: 284.02201855,
      },
      {
        T: 300,
        cv: 2.50774129,
        cp: 3.50774129,
        gamma: 1.39876522,
        aFrozen: 347.86147145,
        aUS76: 347.22080908,
        cvJ: 722.513723,
        cpJ: 1010.627065,
        aRelaxed: 347.70803273,
      },
      {
        T: 1000,
        cv: 2.96750758,
        cp: 3.96750758,
        gamma: 1.33698313,
        aFrozen: 635.10524933,
        aUS76: 633.93556523,
        cvJ: 854.978523,
        cpJ: 1143.091865,
        aRelaxed: 620.64698303,
      },
      {
        T: 2000,
        cv: 3.31426354,
        cp: 4.31426354,
        gamma: 1.30172616,
        aFrozen: 898.17445713,
        aUS76: 896.52027402,
        cvJ: 954.883541,
        cpJ: 1242.996882,
        aRelaxed: 866.07698556,
      },
    ];
    for (const c of cases) {
      const res = evaluateAirThermodynamics(c.T);
      expect(res.validationStatus).toBe('illustrative-only');
      expect(res.frozenVibration.gamma).toBe(1.4);
      expect(res.frozenVibration.soundSpeedMS).toBeCloseTo(c.aFrozen, 6);
      expect(res.us76CaloricallyPerfect.soundSpeedMS).toBeCloseTo(c.aUS76, 6);
      expect(res.vibrationallyRelaxed.cvOverR).toBeCloseTo(c.cv, 7);
      expect(res.vibrationallyRelaxed.cpOverR).toBeCloseTo(c.cp, 7);
      expect(res.vibrationallyRelaxed.gamma).toBeCloseTo(c.gamma, 7);
      expect(res.vibrationallyRelaxed.cvJkgK).toBeCloseTo(c.cvJ, 4);
      expect(res.vibrationallyRelaxed.cpJkgK).toBeCloseTo(c.cpJ, 4);
      expect(res.vibrationallyRelaxed.cpJkgK - res.vibrationallyRelaxed.cvJkgK).toBeCloseTo(
        BINARY_AIR_MIXTURE.specificGasConstantJkgK,
        8,
      );
      expect(res.vibrationallyRelaxed.soundSpeedMS).toBeCloseTo(c.aRelaxed, 6);
      expect(res.vibrationallyRelaxed.soundSpeedMS).toBeLessThan(res.frozenVibration.soundSpeedMS);
      expect(res.chemicalEquilibrium.status).toBe('external-required');
      expect(res.chemicalEquilibrium.soundSpeedMS).toBeNull();
    }
  });

  it('flags dissociation and ionization regimes as requiring external NASA CEA / Cantera backends', () => {
    expect(evaluateAirThermodynamics(300).requiresExternalSolver).toBe(false);
    expect(evaluateAirThermodynamics(1200).requiresExternalSolver).toBe(false);
    expect(evaluateAirThermodynamics(2500).requiresExternalSolver).toBe(true);
    expect(evaluateAirThermodynamics(5000).regimeId).toBe('n2-dissociation-regime');
    expect(evaluateAirThermodynamics(9000).regimeId).toBe('ionization-plasma');
    expect(() => evaluateAirThermodynamics(0)).toThrow(RangeError);
    expect(() => evaluateAirThermodynamics(-50)).toThrow(RangeError);
    expect(() => evaluateAirThermodynamics(Number.NaN)).toThrow(RangeError);
    expect(() => evaluateAirThermodynamics(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it('honestly reports integration status across US76, NRLMSISE-00, NRLMSIS 2.1, and JB2008', () => {
    const us76 = ATMOSPHERE_MODEL_REGISTRY.find((m) => m.id === 'us76')!;
    expect(us76.status).toBe('integrated');
    expect(us76.executedInBrowser).toBe(true);
    expect(us76.maxKm).toBe(86);

    for (const id of ['nrlmsise-00', 'nrlmsis-2.1', 'jb2008'] as const) {
      const m = ATMOSPHERE_MODEL_REGISTRY.find((item) => item.id === id)!;
      expect(m.status).not.toBe('integrated');
      expect(m.executedInBrowser).toBe(false);
    }
  });

  it('generates physically consistent US76 ±20 K deviation profiles bounded strictly to [0, 86 km]', () => {
    const comp = compareUS76Deviations(20, 44);
    expect(comp.altitudesKm[0]).toBe(0);
    expect(comp.altitudesKm[comp.altitudesKm.length - 1]).toBe(86);
    // Cold day must be strictly denser than standard at MSL; hot day strictly less dense
    expect(comp.coldDay[0].densityKgM3!).toBeGreaterThan(comp.standard[0].densityKgM3!);
    expect(comp.hotDay[0].densityKgM3!).toBeLessThan(comp.standard[0].densityKgM3!);
    // Pressure depends only on hydrostatic temperature column integration (at MSL fixed P0)
    expect(comp.coldDay[0].pressurePa).toBeCloseTo(101_325, 4);
  });
});
