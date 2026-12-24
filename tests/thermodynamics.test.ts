import { describe, expect, it } from 'vitest';
import {
  ATMOSPHERE_MODEL_REGISTRY,
  compareUS76Deviations,
  evaluateAirThermodynamics,
} from '../src/physics';

describe('Thermodynamics & Advanced Atmosphere Model Registry', () => {
  it('matches independent harmonic-oscillator cv/R, cp/R, and γ(T) reference values', () => {
    // Independent Python checks using Anderson textbook θ_v (N2: 3393 K, O2: 2256 K)
    const cases = [
      { T: 200, cv: 2.50035023, cp: 3.50035023, gamma: 1.39994397 },
      { T: 300, cv: 2.50774129, cp: 3.50774129, gamma: 1.39876522 },
      { T: 1000, cv: 2.96750758, cp: 3.96750758, gamma: 1.33698313 },
      { T: 2000, cv: 3.31426354, cp: 4.31426354, gamma: 1.30172616 },
    ];
    for (const c of cases) {
      const res = evaluateAirThermodynamics(c.T);
      expect(res.validationStatus).toBe('illustrative-only');
      expect(res.harmonicOscillator.cvOverR).toBeCloseTo(c.cv, 7);
      expect(res.harmonicOscillator.cpOverR).toBeCloseTo(c.cp, 7);
      expect(res.harmonicOscillator.gamma).toBeCloseTo(c.gamma, 7);
    }
  });

  it('flags dissociation and ionization regimes as requiring external NASA CEA / Cantera backends', () => {
    expect(evaluateAirThermodynamics(300).requiresExternalSolver).toBe(false);
    expect(evaluateAirThermodynamics(1200).requiresExternalSolver).toBe(false);
    expect(evaluateAirThermodynamics(2500).requiresExternalSolver).toBe(true);
    expect(evaluateAirThermodynamics(5000).regimeId).toBe('n2-dissociation-regime');
    expect(evaluateAirThermodynamics(9000).regimeId).toBe('ionization-plasma');
    expect(() => evaluateAirThermodynamics(0)).toThrow(RangeError);
    expect(() => evaluateAirThermodynamics(Number.NaN)).toThrow(RangeError);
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
