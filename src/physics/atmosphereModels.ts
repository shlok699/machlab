/**
 * MACHLAB Standalone Physics Engine — Atmospheric Model Registry & US76 Deviation Comparison
 *
 * Strictly distinguishes the executable US Standard Atmosphere 1976 model from
 * empirical upper-atmosphere models (NRLMSISE-00, NRLMSIS 2.1, JB2008) that are
 * NOT executed inside this browser application. Zero fabricated thermosphere outputs.
 */

import { sampleUS76Profile } from './atmosphere';
import type { AtmosphereState, SolverIntegrationStatus } from './types';

export interface AtmosphereModelSpec {
  readonly id: 'us76' | 'nrlmsise-00' | 'nrlmsis-2.1' | 'jb2008';
  readonly name: string;
  readonly organization: string;
  readonly altitudeRange: string;
  readonly minKm: number;
  readonly maxKm: number;
  readonly inputs: readonly string[];
  readonly outputs: readonly string[];
  readonly status: SolverIntegrationStatus;
  readonly executedInBrowser: boolean;
  readonly limitations: string;
  readonly citation: string;
  readonly url: string;
}

export const ATMOSPHERE_MODEL_REGISTRY: readonly AtmosphereModelSpec[] = [
  {
    id: 'us76',
    name: 'U.S. Standard Atmosphere, 1976 (US76)',
    organization: 'NOAA / NASA / USAF (COESA)',
    altitudeRange: '−5 km to 86 km geometric (0 to 84.852 km′ geopotential)',
    minKm: -5,
    maxKm: 86,
    inputs: ['Geometric altitude Z or geopotential altitude H', 'Optional constant ISA ΔT deviation (K)'],
    outputs: ['T, T_M, P, ρ, g(Z), a, μ, ν, number density n, mean free path λ'],
    status: 'integrated',
    executedInBrowser: true,
    limitations:
      'Static mid-latitude annual mean homosphere. No weather, humidity, diurnal tide, seasonal cycle, or solar/geomagnetic drivers; stops strictly at 86 km.',
    citation: 'NASA-TM-X-74335 / NOAA-S/T 76-1562 (1976)',
    url: 'https://www.ngdc.noaa.gov/stp/space-weather/online-publications/miscellaneous/us-standard-atmosphere-1976/us-standard-atmosphere_st76-1562_noaa.pdf',
  },
  {
    id: 'nrlmsise-00',
    name: 'NRLMSISE-00',
    organization: 'U.S. Naval Research Laboratory',
    altitudeRange: '0 to 1,000+ km',
    minKm: 0,
    maxKm: 1000,
    inputs: ['Day of year, UTC seconds', 'Geodetic lat, lon, alt, local solar time', 'F10.7 (daily & 81-day avg)', 'Geomagnetic Ap index array'],
    outputs: ['Exospheric/local T', 'Total mass density ρ', 'Number densities: He, O, N₂, O₂, Ar, H, N, anomalous O'],
    status: 'external-backend',
    executedInBrowser: false,
    limitations:
      'NOT integrated in browser. Legacy empirical thermosphere model (superseded in mesosphere/lower thermosphere accuracy by NRLMSIS 2.0/2.1). Requires Fortran/C/Python runtime and live space-weather indices.',
    citation: 'Picone et al. (2002), J. Geophys. Res. 107(A12), 1468',
    url: 'https://ccmc.gsfc.nasa.gov/models/NRLMSISE-00~2001/',
  },
  {
    id: 'nrlmsis-2.1',
    name: 'NRLMSIS 2.1',
    organization: 'U.S. Naval Research Laboratory',
    altitudeRange: '0 to 1,000+ km',
    minKm: 0,
    maxKm: 1000,
    inputs: ['Day of year, UTC seconds', 'Geodetic lat, lon, alt, local solar time', 'F10.7 (daily & 81-day avg)', 'Geomagnetic Ap history'],
    outputs: ['Local T', 'Total mass density ρ', 'Species densities including updated O, H, and NO (nitric oxide)'],
    status: 'planned',
    executedInBrowser: false,
    limitations:
      'NOT integrated in browser. Requires native Fortran/C/Python backend and historical/real-time solar-geomagnetic flux feeds.',
    citation: 'Emmert et al. (2022), Earth and Space Science, doi:10.1029/2022EA002320',
    url: 'https://ccmc.gsfc.nasa.gov/models/NRLMSIS~2.1/',
  },
  {
    id: 'jb2008',
    name: 'Jacchia–Bowman 2008 (JB2008)',
    organization: 'Space Environment Technologies / AFSPC',
    altitudeRange: '120 to 2,000 km',
    minKm: 120,
    maxKm: 2000,
    inputs: ['Epoch (MJD), lat, lon, alt', 'Solar indices: F10.7, S10.7, M10.7, Y10.7 (daily & 81-day)', 'Geomagnetic indices: Dst, DTC'],
    outputs: ['Exospheric & local T', 'Total thermospheric mass density ρ (satellite drag focus)'],
    status: 'external-backend',
    executedInBrowser: false,
    limitations:
      'NOT integrated in browser. Covers thermosphere/exosphere only (begins at 120 km — gap between 86 km and 120 km). Requires external SET index files and native backend.',
    citation: 'Bowman et al. (2008), AIAA/AAS Astrodynamics Specialist Conf., AIAA 2008-6438',
    url: 'https://ccmc.gsfc.nasa.gov/models/JB2008~2008/',
  },
] as const;

export interface US76DeviationComparison {
  readonly altitudesKm: readonly number[];
  readonly standard: readonly AtmosphereState[];
  readonly coldDay: readonly AtmosphereState[];
  readonly hotDay: readonly AtmosphereState[];
  readonly deltaK: number;
}

/**
 * Generates executable US76 baseline vs. off-standard ISA ± ΔT comparison profiles
 * strictly within [0, 86 km] geometric altitude (no fabricated thermosphere data).
 */
export function compareUS76Deviations(deltaK = 20, samples = 44): US76DeviationComparison {
  const safeDelta = Math.abs(deltaK);
  const standard = sampleUS76Profile(samples, 0, 86_000, 0);
  const coldDay = sampleUS76Profile(samples, 0, 86_000, -safeDelta);
  const hotDay = sampleUS76Profile(samples, 0, 86_000, safeDelta);
  return {
    altitudesKm: standard.map((s) => s.geometricAltitudeM / 1000),
    standard,
    coldDay,
    hotDay,
    deltaK: safeDelta,
  };
}
