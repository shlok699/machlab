/**
 * MACHLAB Standalone Physics Engine — Real-Gas & High-Temperature Thermodynamics
 *
 * Clearly distinguishes:
 *  1. Calorically perfect ideal gas (constant γ = 1.4, accurate < ~600 K in dry air).
 *  2. Illustrative thermally-perfect diatomic rigid-rotor harmonic-oscillator model
 *     (non-dissociating; vibrational excitation only — NOT validated real-air NASA CEA).
 *  3. Chemically reacting equilibrium / ionization regimes (> 2,000 K), which REQUIRE
 *     an external thermochemistry backend such as NASA CEA, Cantera, or Mutation++.
 *
 * Zero fabricated equilibrium species fractions or real-gas curves.
 */

import { estimateThermallyPerfectAirGamma } from './acoustics';
import { US76 } from './constants';
import { isFiniteReal } from './validation';

/**
 * Characteristic vibrational temperatures θ_v = h·c·ω_e / k_B [K].
 * Notes:
 *  - Anderson (2019) textbook rounding uses θ_v(N₂) = 3,393 K and θ_v(O₂) = 2,256 K
 *    (consistent with existing acoustics.ts `estimateThermallyPerfectAirGamma`).
 *  - NIST WebBook ω_e (N₂: 2358.57 cm⁻¹, O₂: 1580.19 cm⁻¹) yields 3,393.46 K and 2,273.54 K.
 */
export const DIATOMIC_VIBRATION_REF = {
  N2_FRACTION: 0.788,
  O2_FRACTION: 0.212,
  N2_THETA_V_TEXTBOOK_K: 3393,
  O2_THETA_V_TEXTBOOK_K: 2256,
  N2_THETA_V_NIST_K: 3393.46,
  O2_THETA_V_NIST_K: 2273.54,
} as const;

export type ThermoRegimeId =
  | 'calorically-perfect'
  | 'vibrational-excitation'
  | 'o2-dissociation-onset'
  | 'n2-dissociation-regime'
  | 'ionization-plasma';

export interface AirThermodynamicsResult {
  readonly temperatureK: number;
  readonly regimeId: ThermoRegimeId;
  readonly regimeLabel: string;
  /** Always explicitly labeled — never misrepresented as validated real-air NASA CEA output. */
  readonly validationStatus: 'illustrative-only';
  readonly requiresExternalSolver: boolean;
  readonly recommendedBackend: string | null;
  readonly caloricallyPerfect: {
    readonly gamma: number;
    readonly cvOverR: number;
    readonly cpOverR: number;
    readonly cvJkgK: number;
    readonly cpJkgK: number;
    readonly soundSpeedMS: number;
  };
  readonly harmonicOscillator: {
    readonly gamma: number;
    readonly cvOverR: number;
    readonly cpOverR: number;
    readonly cvVibOverR: number;
    readonly vibrationalFractionOfCv: number;
    readonly cvJkgK: number;
    readonly cpJkgK: number;
    readonly frozenSoundSpeedMS: number;
    readonly soundSpeedDeltaPercent: number;
  };
  readonly note: string;
}

function vibCvOverR(thetaK: number, temperatureK: number): number {
  const x = thetaK / temperatureK;
  if (x > 80) return 0;
  const ex = Math.exp(x);
  const denom = ex - 1.0;
  return (x * x * ex) / (denom * denom);
}

/**
 * Evaluates calorically perfect vs. illustrative diatomic harmonic-oscillator
 * heat capacities, γ(T), and frozen acoustic speed for dry air at absolute T [K].
 */
export function evaluateAirThermodynamics(temperatureK: number): AirThermodynamicsResult {
  if (!isFiniteReal(temperatureK) || temperatureK <= 0) {
    throw new RangeError(`Absolute temperature T must be finite and > 0 K, received ${temperatureK}`);
  }

  const R = US76.R_AIR;
  const gammaCP = US76.GAMMA;
  const cvOverRCP = 1.0 / (gammaCP - 1.0); // 2.5
  const cpOverRCP = cvOverRCP + 1.0; // 3.5
  const aCP = Math.sqrt(gammaCP * R * temperatureK);

  const cvVib =
    DIATOMIC_VIBRATION_REF.N2_FRACTION * vibCvOverR(DIATOMIC_VIBRATION_REF.N2_THETA_V_TEXTBOOK_K, temperatureK) +
    DIATOMIC_VIBRATION_REF.O2_FRACTION * vibCvOverR(DIATOMIC_VIBRATION_REF.O2_THETA_V_TEXTBOOK_K, temperatureK);
  const cvOverR = 2.5 + cvVib;
  const cpOverR = cvOverR + 1.0;
  // Matches existing estimateThermallyPerfectAirGamma() in acoustics.ts
  const gammaHO = estimateThermallyPerfectAirGamma(temperatureK);
  const aFrozen = Math.sqrt(gammaHO * R * temperatureK);

  let regimeId: ThermoRegimeId;
  let regimeLabel: string;
  let requiresExternalSolver = false;
  let recommendedBackend: string | null = null;
  let note: string;

  if (temperatureK < 600) {
    regimeId = 'calorically-perfect';
    regimeLabel = 'Calorically Perfect (< 600 K)';
    note =
      'Vibrational modes are largely frozen; constant γ = 1.400 agrees closely with real dry air at standard atmospheric pressures.';
  } else if (temperatureK < 2000) {
    regimeId = 'vibrational-excitation';
    regimeLabel = 'Thermally Perfect Vibrational Excitation (600–2,000 K)';
    note =
      'O₂ and N₂ vibrational heat capacities activate, lowering γ(T). Model omits anharmonicity, minor NO formation, and pressure coupling.';
  } else if (temperatureK < 4000) {
    regimeId = 'o2-dissociation-onset';
    regimeLabel = 'O₂ Dissociation Onset (2,000–4,000 K)';
    requiresExternalSolver = true;
    recommendedBackend = 'NASA CEA / Cantera / Mutation++';
    note =
      'Real air begins dissociating (O₂ ⇄ 2O, NO formation) at ~1 atm. Harmonic-oscillator curve is illustrative ONLY and over-predicts γ and T.';
  } else if (temperatureK < 8000) {
    regimeId = 'n2-dissociation-regime';
    regimeLabel = 'N₂ Dissociation Regime (4,000–8,000 K)';
    requiresExternalSolver = true;
    recommendedBackend = 'NASA CEA / Cantera / Mutation++';
    note =
      'Significant N₂ ⇄ 2N dissociation alters mean molar mass M and equilibrium γ. Calorically and thermally perfect curves are NOT valid.';
  } else {
    regimeId = 'ionization-plasma';
    regimeLabel = 'Ionization / Weakly Ionized Plasma (≥ 8,000 K)';
    requiresExternalSolver = true;
    recommendedBackend = 'NASA CEA / Mutation++ / DSMC';
    note =
      'Electronic excitation, ionization, and radiative heat transfer dominate. Requires equilibrium/non-equilibrium plasma thermochemistry.';
  }

  return {
    temperatureK,
    regimeId,
    regimeLabel,
    validationStatus: 'illustrative-only',
    requiresExternalSolver,
    recommendedBackend,
    caloricallyPerfect: {
      gamma: gammaCP,
      cvOverR: cvOverRCP,
      cpOverR: cpOverRCP,
      cvJkgK: cvOverRCP * R,
      cpJkgK: cpOverRCP * R,
      soundSpeedMS: aCP,
    },
    harmonicOscillator: {
      gamma: gammaHO,
      cvOverR,
      cpOverR,
      cvVibOverR: cvVib,
      vibrationalFractionOfCv: cvVib / cvOverR,
      cvJkgK: cvOverR * R,
      cpJkgK: cpOverR * R,
      frozenSoundSpeedMS: aFrozen,
      soundSpeedDeltaPercent: ((aFrozen - aCP) / aCP) * 100,
    },
    note,
  };
}

export const FROZEN_VS_EQUILIBRIUM_COMPARISON = [
  {
    aspect: 'Composition across acoustic wave',
    frozen: 'Fixed chemical composition & frozen vibrational/reaction coordinates.',
    equilibrium: 'Instantaneous local chemical & vibrational equilibrium (∂Yᵢ/∂t → ∞).',
  },
  {
    aspect: 'Thermodynamic derivative',
    frozen: 'a_f² = (∂p/∂ρ)|_{s, Yᵢ} = γ_f R T (always upper bound).',
    equilibrium: 'a_e² = (∂p/∂ρ)|_{s, eq} < a_f² (slower because reactions absorb energy).',
  },
  {
    aspect: 'Damköhler number (Da = τ_flow / τ_chem)',
    frozen: 'Da ≪ 1 (fast acoustic wave relative to chemical relaxation).',
    equilibrium: 'Da ≫ 1 (slow wave / very fast chemistry).',
  },
  {
    aspect: 'Browser executability in MACHLAB',
    frozen: 'Illustrative diatomic vibrational model only (no dissociation).',
    equilibrium: 'Not executed in browser — requires NASA CEA, Cantera, or Mutation++ backend.',
  },
] as const;

export function sampleAirThermoCurve(
  minT = 200,
  maxT = 3500,
  steps = 66,
): readonly AirThermodynamicsResult[] {
  const out: AirThermodynamicsResult[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const T = minT + (i / steps) * (maxT - minT);
    out.push(evaluateAirThermodynamics(T));
  }
  return out;
}
