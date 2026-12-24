/**
 * MACHLAB Standalone Physics Engine — Exact Unit Conversions
 * Reference: NIST Special Publication 811, CGPM / International Yard & Pound Agreement (1959).
 */

import { CODATA_SI, EXACT_CONVERSIONS } from './constants';
import type {
  AltitudeUnit,
  DistanceUnit,
  PressureUnit,
  TemperatureUnit,
  TimeUnit,
  VelocityUnit,
} from './types';

export const VELOCITY_TO_MS: Record<VelocityUnit, number> = {
  'm/s': 1,
  'km/h': 1 / EXACT_CONVERSIONS.KMH_PER_MS,
  mph: EXACT_CONVERSIONS.M_PER_MI / 3600,
  kn: EXACT_CONVERSIONS.M_PER_NMI / 3600,
  'ft/s': EXACT_CONVERSIONS.M_PER_FT,
  'km/s': 1000,
};

export const VELOCITY_LABELS: Record<VelocityUnit, string> = {
  'm/s': 'm/s',
  'km/h': 'km/h',
  mph: 'mph',
  kn: 'kn',
  'ft/s': 'ft/s',
  'km/s': 'km/s',
};

export const DISTANCE_TO_M: Record<DistanceUnit, number> = {
  m: 1,
  km: 1000,
  mi: EXACT_CONVERSIONS.M_PER_MI,
  nmi: EXACT_CONVERSIONS.M_PER_NMI,
  ft: EXACT_CONVERSIONS.M_PER_FT,
};

export const DISTANCE_LABELS: Record<DistanceUnit, string> = {
  m: 'm',
  km: 'km',
  mi: 'mi',
  nmi: 'nmi',
  ft: 'ft',
};

export const TIME_TO_S: Record<TimeUnit, number> = {
  s: 1,
  min: 60,
  h: 3600,
  d: 86_400,
};

export const TIME_LABELS: Record<TimeUnit, string> = {
  s: 's',
  min: 'min',
  h: 'h',
  d: 'd',
};

export const ALTITUDE_TO_M: Record<AltitudeUnit, number> = {
  m: 1,
  km: 1000,
  ft: EXACT_CONVERSIONS.M_PER_FT,
};

export const PRESSURE_TO_PA: Record<PressureUnit, number> = {
  Pa: 1,
  hPa: 100,
  kPa: 1000,
  bar: 100_000,
  atm: EXACT_CONVERSIONS.PA_PER_ATM,
  psi: EXACT_CONVERSIONS.PA_PER_PSI,
  inHg: EXACT_CONVERSIONS.PA_PER_INHG,
  mmHg: EXACT_CONVERSIONS.PA_PER_MMHG,
};

export function convertVelocity(value: number, from: VelocityUnit, to: VelocityUnit): number {
  if (from === to) return value;
  const inMS = value * VELOCITY_TO_MS[from];
  return inMS / VELOCITY_TO_MS[to];
}

export function velocityFromMS(ms: number, unit: VelocityUnit): number {
  return convertVelocity(ms, 'm/s', unit);
}

export function velocityToMS(value: number, unit: VelocityUnit): number {
  return convertVelocity(value, unit, 'm/s');
}

export function convertDistance(value: number, from: DistanceUnit, to: DistanceUnit): number {
  if (from === to) return value;
  return (value * DISTANCE_TO_M[from]) / DISTANCE_TO_M[to];
}

export function distanceFromM(meters: number, unit: DistanceUnit): number {
  return convertDistance(meters, 'm', unit);
}

export function distanceToM(value: number, unit: DistanceUnit): number {
  return convertDistance(value, unit, 'm');
}

export function convertTime(value: number, from: TimeUnit, to: TimeUnit): number {
  if (from === to) return value;
  return (value * TIME_TO_S[from]) / TIME_TO_S[to];
}

export function timeFromS(seconds: number, unit: TimeUnit): number {
  return convertTime(seconds, 's', unit);
}

export function timeToS(value: number, unit: TimeUnit): number {
  return convertTime(value, unit, 's');
}

export function convertAltitude(value: number, from: AltitudeUnit, to: AltitudeUnit): number {
  if (from === to) return value;
  return (value * ALTITUDE_TO_M[from]) / ALTITUDE_TO_M[to];
}

export function convertPressure(value: number, from: PressureUnit, to: PressureUnit): number {
  if (from === to) return value;
  return (value * PRESSURE_TO_PA[from]) / PRESSURE_TO_PA[to];
}

export function temperatureToK(value: number, unit: TemperatureUnit): number {
  switch (unit) {
    case 'K':
      return value;
    case 'C':
      return value + CODATA_SI.KELVIN_OFFSET;
    case 'F':
      return (value - 32) * (5 / 9) + CODATA_SI.KELVIN_OFFSET;
    case 'R':
      return value * (5 / 9);
  }
}

export function temperatureFromK(kelvin: number, unit: TemperatureUnit): number {
  switch (unit) {
    case 'K':
      return kelvin;
    case 'C':
      return kelvin - CODATA_SI.KELVIN_OFFSET;
    case 'F':
      return (kelvin - CODATA_SI.KELVIN_OFFSET) * (9 / 5) + 32;
    case 'R':
      return kelvin * (9 / 5);
  }
}

export function convertTemperature(
  value: number,
  from: TemperatureUnit,
  to: TemperatureUnit,
): number {
  if (from === to) return value;
  return temperatureFromK(temperatureToK(value, from), to);
}

export function formatDurationHuman(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return '—';
  }
  if (seconds === 0) return '0 s';
  if (seconds < 1) return `${(seconds * 1000).toFixed(1)} ms`;
  if (seconds < 60) return `${seconds.toFixed(2)} s`;

  const totalRounded = Math.round(seconds);
  const days = Math.floor(totalRounded / 86_400);
  const hours = Math.floor((totalRounded % 86_400) / 3600);
  const minutes = Math.floor((totalRounded % 3600) / 60);
  const secs = totalRounded % 60;

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${minutes}m ${String(secs).padStart(2, '0')}s`;
}

export function formatScientific(value: number | null, significantDigits = 4): string {
  if (value === null || !Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 0.01 && abs < 1e6) {
    return Number(value.toPrecision(significantDigits)).toLocaleString('en-US', {
      maximumSignificantDigits: significantDigits,
    });
  }
  return value.toExponential(Math.max(1, significantDigits - 1));
}
