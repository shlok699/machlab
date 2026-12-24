import { describe, expect, it } from 'vitest';
import {
  convertAltitude,
  convertDistance,
  convertPressure,
  convertTemperature,
  convertTime,
  convertVelocity,
  formatDurationHuman,
} from '../src/physics';

describe('Unit Conversions — NIST SP 811 Independent Reference Values', () => {
  it('converts velocity from m/s using exact SI definition factors', () => {
    // 100 m/s -> 360 km/h (exact)
    expect(convertVelocity(100, 'm/s', 'km/h')).toBeCloseTo(360, 12);
    // 1 m/s -> 2.2369362920544 mph (1609.344 m/mi exact)
    expect(convertVelocity(1, 'm/s', 'mph')).toBeCloseTo(2.2369362920544, 12);
    // 1 m/s -> 1.9438444924406 kn (1852 m/nmi exact)
    expect(convertVelocity(1, 'm/s', 'kn')).toBeCloseTo(1.9438444924406, 12);
    // 304.8 m/s -> exactly 1000 ft/s (0.3048 m/ft exact)
    expect(convertVelocity(304.8, 'm/s', 'ft/s')).toBeCloseTo(1000, 11);
    // Roundtrip: 514.444... m/s == 1000 knots
    expect(convertVelocity(1000, 'kn', 'm/s')).toBeCloseTo(514.4444444444445, 11);
  });

  it('converts distance accurately across m, km, mi, nmi, and ft', () => {
    expect(convertDistance(1, 'mi', 'm')).toBeCloseTo(1609.344, 10);
    expect(convertDistance(1, 'nmi', 'm')).toBeCloseTo(1852, 10);
    expect(convertDistance(1, 'ft', 'm')).toBeCloseTo(0.3048, 10);
    expect(convertDistance(1000, 'm', 'km')).toBe(1);
    expect(convertDistance(1852, 'km', 'nmi')).toBeCloseTo(1000, 9);
  });

  it('converts time accurately across s, min, h, d', () => {
    expect(convertTime(1, 'h', 's')).toBe(3600);
    expect(convertTime(90, 'min', 'h')).toBe(1.5);
    expect(convertTime(2, 'd', 'h')).toBe(48);
  });

  it('converts altitude and pressure accurately', () => {
    expect(convertAltitude(36_089.2388, 'ft', 'm')).toBeCloseTo(11_000, 2);
    expect(convertPressure(1, 'atm', 'Pa')).toBe(101_325);
    expect(convertPressure(101_325, 'Pa', 'hPa')).toBe(1013.25);
    expect(convertPressure(101_325, 'Pa', 'psi')).toBeCloseTo(14.6959488, 5);
    expect(convertPressure(101_325, 'Pa', 'mmHg')).toBeCloseTo(760, 8);
  });

  it('converts temperatures across K, C, F, R', () => {
    expect(convertTemperature(288.15, 'K', 'C')).toBeCloseTo(15.0, 10);
    expect(convertTemperature(15.0, 'C', 'F')).toBeCloseTo(59.0, 10);
    expect(convertTemperature(59.0, 'F', 'R')).toBeCloseTo(518.67, 10);
    expect(convertTemperature(0, 'K', 'C')).toBeCloseTo(-273.15, 10);
    expect(convertTemperature(-40, 'C', 'F')).toBeCloseTo(-40, 10);
  });

  it('formats durations cleanly across scales', () => {
    expect(formatDurationHuman(0.25)).toBe('250.0 ms');
    expect(formatDurationHuman(42.5)).toBe('42.50 s');
    expect(formatDurationHuman(125)).toBe('2m 05s');
    expect(formatDurationHuman(3723)).toBe('1h 02m 03s');
    expect(formatDurationHuman(90_060)).toBe('1d 1h 1m');
    expect(formatDurationHuman(null)).toBe('—');
  });
});
