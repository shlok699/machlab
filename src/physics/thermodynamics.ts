/**
 * MACHLAB Standalone Physics Engine — Real-Gas & High-Temperature Thermodynamics
 *
 * Clearly distinguishes FOUR thermodynamic representations (never conflating them):
 *  1. US76 Calorically Perfect Dry Air (`γ = 1.4`, `R_US76 = R* / M₀ = 287.0531 J/(kg·K)`).
 *  2. Binary N₂/O₂ Frozen-Vibration, Fixed-Composition Ideal Gas (`γ = 1.4`, `R_mix = R_CODATA/M_mix`).
 *     Translational + rotational modes only; vibrational modes frozen across the acoustic wave.
 *  3. Binary N₂/O₂ Vibrationally Relaxed, Fixed-Composition Harmonic-Oscillator Approximation
 *     (`γ_vib(T) < 1.4`, `R_mix = R_CODATA/M_mix`). Illustrative textbook model assuming instantaneous
 *     vibrational equilibration at fixed chemical composition (NO dissociation, NO anharmonicity).
 *     NOT frozen vibration and NOT chemical equilibrium.
 *  4. Chemical-Equilibrium Real Air (`> 2,000 K` O₂/N₂ dissociation, `> 8,000 K` ionization):
 *     External/reference-only — requires NASA CEA, Cantera, or Mutation++. Never fabricated in browser.
 *
 * Note: `estimateThermallyPerfectAirGamma()` in `./acoustics` is intentionally preserved untouched.
 */

import { CODATA_SI, DRY_AIR_COMPOSITION, US76 } from './constants';
import { isFiniteReal } from './validation';

const N2_SPECIES = DRY_AIR_COMPOSITION.find((s) => s.formula === 'N₂')!;
const O2_SPECIES = DRY_AIR_COMPOSITION.find((s) => s.formula === 'O₂')!;

/**
 * Binary diatomic N₂/O₂ mixture reference data and characteristic vibrational temperatures
 * `θ_v = h·c·ω_e / k_B` [K].
 *
 * Notes:
 *  - Anderson (2019) textbook rounding uses `θ_v(N₂) = 3,393 K` and `θ_v(O₂) = 2,256 K`
 *    (matching `estimateThermallyPerfectAirGamma` in `./acoustics`).
 *  - NIST WebBook `ω_e` (N₂: 2358.57 cm⁻¹, O₂: 1580.19 cm⁻¹) yields 3,393.46 K and 2,273.54 K.
 *  - Molar masses come directly from US76 Table 3 (`DRY_AIR_COMPOSITION` in `./constants`).
 */
export const DIATOMIC_VIBRATION_REF = {
  N2_FRACTION: 0.788,
  O2_FRACTION: 0.212,
  N2_MOLAR_MASS_KG_MOL: N2_SPECIES.molarMassKgKmol * 1e-3,
  O2_MOLAR_MASS_KG_MOL: O2_SPECIES.molarMassKgKmol * 1e-3,
  N2_THETA_V_TEXTBOOK_K: 3393,
  O2_THETA_V_TEXTBOOK_K: 2256,
  N2_THETA_V_NIST_K: 3393.46,
  O2_THETA_V_NIST_K: 2273.54,
} as const;

export interface MixtureGasProperties {
  readonly label: string;
  readonly universalGasConstantJmolK: number;
  readonly n2MoleFraction: number;
  readonly o2MoleFraction: number;
  readonly n2MolarMassKgMol: number;
  readonly o2MolarMassKgMol: number;
  /** M_mix = y_N2 · M_N2 + y_O2 · M_O2 [kg/mol] */
  readonly molarMassKgMol: number;
  /** R_mix = R_CODATA / M_mix [J/(kg·K)] */
  readonly specificGasConstantJkgK: number;
  /** Comparison against US76 standard dry-air R_air = 287.0531 J/(kg·K) (includes ~0.934% Ar). */
  readonly us76SpecificGasConstantJkgK: number;
  readonly deltaRPercentVsUS76: number;
  readonly deltaSoundSpeedPercentVsUS76: number;
  readonly note: string;
}

const M_MIX =
  DIATOMIC_VIBRATION_REF.N2_FRACTION * DIATOMIC_VIBRATION_REF.N2_MOLAR_MASS_KG_MOL +
  DIATOMIC_VIBRATION_REF.O2_FRACTION * DIATOMIC_VIBRATION_REF.O2_MOLAR_MASS_KG_MOL;
const R_MIX = CODATA_SI.MOLAR_GAS_R / M_MIX;
const R_US76 = US76.R_AIR;

/** Consistent binary N₂/O₂ mixture constants derived from US76 Table 3 molar masses & CODATA 2019 R. */
export const BINARY_AIR_MIXTURE: MixtureGasProperties = {
  label: 'Binary Diatomic Model Air (78.8% N₂, 21.2% O₂)',
  universalGasConstantJmolK: CODATA_SI.MOLAR_GAS_R,
  n2MoleFraction: DIATOMIC_VIBRATION_REF.N2_FRACTION,
  o2MoleFraction: DIATOMIC_VIBRATION_REF.O2_FRACTION,
  n2MolarMassKgMol: DIATOMIC_VIBRATION_REF.N2_MOLAR_MASS_KG_MOL,
  o2MolarMassKgMol: DIATOMIC_VIBRATION_REF.O2_MOLAR_MASS_KG_MOL,
  molarMassKgMol: M_MIX,
  specificGasConstantJkgK: R_MIX,
  us76SpecificGasConstantJkgK: R_US76,
  deltaRPercentVsUS76: ((R_MIX - R_US76) / R_US76) * 100,
  deltaSoundSpeedPercentVsUS76: (Math.sqrt(R_MIX / R_US76) - 1) * 100,
  note: 'Omitting ~0.934% Ar (39.948 kg/kmol) and trace CO₂ makes M_mix ~0.366% lighter than US76 dry air, raising R_mix by +0.369% and sound speed by +0.185% at identical γ and T.',
};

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
  readonly mixture: MixtureGasProperties;
  /** US76 standard dry-air calorically perfect baseline (`γ = 1.4`, `R_US76`). */
  readonly us76CaloricallyPerfect: {
    readonly gamma: number;
    readonly specificGasConstantJkgK: number;
    readonly cvOverR: number;
    readonly cpOverR: number;
    readonly cvJkgK: number;
    readonly cpJkgK: number;
    readonly soundSpeedMS: number;
  };
  /**
   * Frozen-vibration, fixed-composition binary N₂/O₂ ideal gas (`γ_f = 7/5 = 1.4`, `R_mix`).
   * Translational + rotational modes participate; vibrational energy stays frozen across the wave.
   */
  readonly frozenVibration: {
    readonly gamma: number;
    readonly cvOverR: number;
    readonly cpOverR: number;
    readonly cvJkgK: number;
    readonly cpJkgK: number;
    readonly soundSpeedMS: number;
    readonly assumption: string;
  };
  /**
   * Vibrationally relaxed, fixed-composition binary N₂/O₂ rigid-rotor harmonic oscillator (`R_mix`).
   * Assumes instantaneous vibrational equilibrium across the acoustic wave with fixed chemical composition.
   * Always slower than or equal to `frozenVibration.soundSpeedMS`. NOT chemical equilibrium.
   */
  readonly vibrationallyRelaxed: {
    readonly gamma: number;
    readonly cvOverR: number;
    readonly cpOverR: number;
    readonly cvVibOverR: number;
    readonly vibrationalFractionOfCv: number;
    readonly cvJkgK: number;
    readonly cpJkgK: number;
    readonly soundSpeedMS: number;
    readonly deltaVsFrozenPercent: number;
    readonly deltaVsUS76CPPercent: number;
    readonly assumption: string;
  };
  /** Chemical-equilibrium real-air sound speed: never fabricated inside the browser. */
  readonly chemicalEquilibrium: {
    readonly status: 'external-required';
    readonly soundSpeedMS: null;
    readonly backend: 'NASA CEA / Cantera / Mutation++';
    readonly note: string;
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
 * Evaluates US76 standard-air, binary N₂/O₂ frozen-vibration, and binary N₂/O₂
 * vibrationally relaxed (fixed-composition) thermodynamics at absolute temperature T [K].
 */
export function evaluateAirThermodynamics(temperatureK: number): AirThermodynamicsResult {
  if (!isFiniteReal(temperatureK) || temperatureK <= 0) {
    throw new RangeError(`Absolute temperature T must be finite and > 0 K, received ${temperatureK}`);
  }

  const rUS76 = US76.R_AIR;
  const rMix = BINARY_AIR_MIXTURE.specificGasConstantJkgK;
  const gammaFrozen = US76.GAMMA; // 7/5 exact for rigid-rotor diatomic gas
  const cvOverRFrozen = 1.0 / (gammaFrozen - 1.0); // 2.5
  const cpOverRFrozen = cvOverRFrozen + 1.0; // 3.5

  const aUS76CP = Math.sqrt(gammaFrozen * rUS76 * temperatureK);
  const aFrozenMix = Math.sqrt(gammaFrozen * rMix * temperatureK);

  const cvVib =
    DIATOMIC_VIBRATION_REF.N2_FRACTION * vibCvOverR(DIATOMIC_VIBRATION_REF.N2_THETA_V_TEXTBOOK_K, temperatureK) +
    DIATOMIC_VIBRATION_REF.O2_FRACTION * vibCvOverR(DIATOMIC_VIBRATION_REF.O2_THETA_V_TEXTBOOK_K, temperatureK);
  const cvOverRRelaxed = 2.5 + cvVib;
  const cpOverRRelaxed = cvOverRRelaxed + 1.0;
  const gammaRelaxed = cpOverRRelaxed / cvOverRRelaxed;
  const aVibRelaxedMix = Math.sqrt(gammaRelaxed * rMix * temperatureK);

  let regimeId: ThermoRegimeId;
  let regimeLabel: string;
  let requiresExternalSolver = false;
  let recommendedBackend: string | null = null;
  let note: string;

  if (temperatureK < 600) {
    regimeId = 'calorically-perfect';
    regimeLabel = 'Calorically Perfect (< 600 K)';
    note =
      'Vibrational modes are largely unexcited; frozen-vibration and vibrationally relaxed γ agree within ~0.1–0.3% below 600 K.';
  } else if (temperatureK < 2000) {
    regimeId = 'vibrational-excitation';
    regimeLabel = 'Thermally Perfect Vibrational Excitation (600–2,000 K)';
    note =
      'O₂ and N₂ vibrational modes absorb energy, lowering γ_vib(T) and vibrationally relaxed sound speed below the frozen-vibration limit. Excludes anharmonicity, trace gases, NO formation, and pressure effects.';
  } else if (temperatureK < 4000) {
    regimeId = 'o2-dissociation-onset';
    regimeLabel = 'O₂ Dissociation Onset (2,000–4,000 K)';
    requiresExternalSolver = true;
    recommendedBackend = 'NASA CEA / Cantera / Mutation++';
    note =
      'Real air begins dissociating (O₂ ⇄ 2O, NO formation) near ~1 atm. Fixed-composition harmonic-oscillator curves are illustrative ONLY; chemical equilibrium requires an external solver.';
  } else if (temperatureK < 8000) {
    regimeId = 'n2-dissociation-regime';
    regimeLabel = 'N₂ Dissociation Regime (4,000–8,000 K)';
    requiresExternalSolver = true;
    recommendedBackend = 'NASA CEA / Cantera / Mutation++';
    note =
      'Significant N₂ ⇄ 2N dissociation alters mean molar mass M and equilibrium γ. Fixed-composition curves are NOT physically valid.';
  } else {
    regimeId = 'ionization-plasma';
    regimeLabel = 'Ionization / Weakly Ionized Plasma (≥ 8,000 K)';
    requiresExternalSolver = true;
    recommendedBackend = 'NASA CEA / Mutation++ / DSMC';
    note =
      'Electronic excitation, ionization, and radiative transfer dominate. Requires equilibrium/non-equilibrium plasma thermochemistry.';
  }

  return {
    temperatureK,
    regimeId,
    regimeLabel,
    validationStatus: 'illustrative-only',
    requiresExternalSolver,
    recommendedBackend,
    mixture: BINARY_AIR_MIXTURE,
    us76CaloricallyPerfect: {
      gamma: gammaFrozen,
      specificGasConstantJkgK: rUS76,
      cvOverR: cvOverRFrozen,
      cpOverR: cpOverRFrozen,
      cvJkgK: cvOverRFrozen * rUS76,
      cpJkgK: cpOverRFrozen * rUS76,
      soundSpeedMS: aUS76CP,
    },
    frozenVibration: {
      gamma: gammaFrozen,
      cvOverR: cvOverRFrozen,
      cpOverR: cpOverRFrozen,
      cvJkgK: cvOverRFrozen * rMix,
      cpJkgK: cpOverRFrozen * rMix,
      soundSpeedMS: aFrozenMix,
      assumption: 'Fixed composition & frozen vibrational modes across the wave (translational + rotational only, γ_f = 7/5).',
    },
    vibrationallyRelaxed: {
      gamma: gammaRelaxed,
      cvOverR: cvOverRRelaxed,
      cpOverR: cpOverRRelaxed,
      cvVibOverR: cvVib,
      vibrationalFractionOfCv: cvVib / cvOverRRelaxed,
      cvJkgK: cvOverRRelaxed * rMix,
      cpJkgK: cpOverRRelaxed * rMix,
      soundSpeedMS: aVibRelaxedMix,
      deltaVsFrozenPercent: ((aVibRelaxedMix - aFrozenMix) / aFrozenMix) * 100,
      deltaVsUS76CPPercent: ((aVibRelaxedMix - aUS76CP) / aUS76CP) * 100,
      assumption: 'Fixed chemical composition with instantaneous harmonic-oscillator vibrational equilibration (illustrative, non-dissociating).',
    },
    chemicalEquilibrium: {
      status: 'external-required',
      soundSpeedMS: null,
      backend: 'NASA CEA / Cantera / Mutation++',
      note: 'Defined by a_eq² = (∂p/∂ρ)|_{s,eq}; requires an actual equilibrium thermochemistry calculation (dissociation/recombination and molar-mass shifts). NOT computed in MACHLAB.',
    },
    note,
  };
}

export const SOUND_SPEED_MODELS_COMPARISON = [
  {
    model: 'Frozen-vibration, fixed-composition',
    vibrationalState: 'Frozen across wave (τ_vib ≫ τ_wave)',
    chemistry: 'Fixed composition (no reactions)',
    gammaAndFormula: 'γ_f = 7/5 = 1.400 → a_f = √(γ_f · R_mix · T)',
    status: 'Integrated (binary N₂/O₂ ideal gas)',
  },
  {
    model: 'Vibrationally relaxed, fixed-composition',
    vibrationalState: 'Equilibrated across wave (τ_vib ≪ τ_wave)',
    chemistry: 'Fixed composition (no dissociation)',
    gammaAndFormula: 'γ_vib(T) = c_p(T)/c_v(T) → a_v = √(γ_vib(T) · R_mix · T) ≤ a_f',
    status: 'Integrated (illustrative harmonic oscillator)',
  },
  {
    model: 'Chemically reacting equilibrium',
    vibrationalState: 'Equilibrated',
    chemistry: 'Local equilibrium (O₂/N₂ dissociation, NO, ionization)',
    gammaAndFormula: 'a_eq² = (∂p/∂ρ)|_{s,eq} (requires equilibrium thermochemistry calculation)',
    status: 'External / reference-only (NASA CEA / Cantera)',
  },
] as const;

export const FROZEN_VS_EQUILIBRIUM_COMPARISON = [
  {
    aspect: 'Composition & internal energy across wave',
    frozen: 'Fixed chemical composition & frozen vibrational coordinates (only translation/rotation respond).',
    equilibrium: 'Instantaneous vibrational and chemical equilibrium (composition and internal energy adjust along the isentrope).',
  },
  {
    aspect: 'Thermodynamic derivative',
    frozen: 'a_f² = (∂p/∂ρ)|_{s, Yᵢ, e_vib} = γ_f R T.',
    equilibrium: 'a_eq² = (∂p/∂ρ)|_{s,eq} — requires an actual equilibrium thermochemistry calculation; cannot be bounded by a universal inequality against fixed-composition a_v or a_f.',
  },
  {
    aspect: 'Damköhler / relaxation ratio',
    frozen: 'Da_vib ≪ 1 and Da_chem ≪ 1 (very fast acoustic wave).',
    equilibrium: 'Da_vib ≫ 1 and Da_chem ≫ 1 (slow wave / fast equilibration).',
  },
  {
    aspect: 'Browser executability in MACHLAB',
    frozen: 'Integrated: frozen-vibration (γ_f = 1.4) and illustrative vibrationally relaxed fixed-composition model.',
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
