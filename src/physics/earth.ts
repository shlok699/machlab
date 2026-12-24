/**
 * MACHLAB Standalone Physics Engine — Geodetic Earth Reference Models
 * Primary reference: NGA.STND.0036 (WGS 84 Reference Ellipsoid), IUGG Geodetic Reference System.
 */

import { WGS84 } from './constants';
import type { EarthReference, EarthReferenceId } from './types';

/**
 * Computes complete elliptic integral of the second kind E(m) (parameter m = e²)
 * to IEEE-754 double precision using the Arithmetic-Geometric Mean (AGM) algorithm.
 * Tolerance: |a_n - b_n| <= 1e-15 (converges in ~4 iterations for Earth e² ≈ 0.006694).
 */
export function completeEllipticE(m: number): number {
  if (m < 0 || m > 1 || !Number.isFinite(m)) {
    throw new RangeError(`Elliptic parameter m must lie in [0, 1], received ${m}`);
  }
  if (m === 1) return 1.0;
  if (m === 0) return Math.PI / 2;

  let a = 1.0;
  let b = Math.sqrt(1.0 - m);
  let cSum = 0.5 * m; // n = 0 term: 2^(-1) * c_0^2 where c_0 = sqrt(m)
  let power = 0.5;
  let guard = 0;

  while (Math.abs(a - b) > 1e-15 && guard < 32) {
    const c = 0.5 * (a - b);
    const aNext = 0.5 * (a + b);
    const bNext = Math.sqrt(a * b);
    power *= 2.0; // n = 1 -> 1, n = 2 -> 2, n = 3 -> 4, ...
    cSum += power * c * c;
    a = aNext;
    b = bNext;
    guard += 1;
  }

  const K = Math.PI / (2.0 * a);
  return K * (1.0 - cSum);
}

/** WGS-84 equatorial circumference = 2πa [m] (exact from a = 6,378,137.0 m). */
export const WGS84_EQUATORIAL_CIRCUMFERENCE_M = 2.0 * Math.PI * WGS84.SEMI_MAJOR_A_M;

/** WGS-84 meridional circumference = 4a·E(e²) [m] (~40,007,862.917 m). */
export const WGS84_MERIDIONAL_CIRCUMFERENCE_M =
  4.0 * WGS84.SEMI_MAJOR_A_M * completeEllipticE(WGS84.ECCENTRICITY_SQ);

/** IUGG mean radius R1 = (2a + b) / 3 [m] (~6,371,008.771 m). */
export const IUGG_MEAN_RADIUS_M = (2.0 * WGS84.SEMI_MAJOR_A_M + WGS84.SEMI_MINOR_B_M) / 3.0;

/** Authalic (equal-surface-area sphere) radius R2 [m] (~6,371,007.181 m). */
export const WGS84_AUTHALIC_RADIUS_M = (() => {
  const a = WGS84.SEMI_MAJOR_A_M;
  const e2 = WGS84.ECCENTRICITY_SQ;
  const e = Math.sqrt(e2);
  const qP = 1.0 + ((1.0 - e2) / (2.0 * e)) * Math.log((1.0 + e) / (1.0 - e));
  return a * Math.sqrt(0.5 * qP);
})();

export const EARTH_REFERENCES: Record<EarthReferenceId, EarthReference> = {
  'wgs84-equatorial': {
    id: 'wgs84-equatorial',
    label: 'WGS-84 Equatorial Circumference',
    shortLabel: 'Equatorial (WGS-84)',
    circumferenceM: WGS84_EQUATORIAL_CIRCUMFERENCE_M,
    radiusM: WGS84.SEMI_MAJOR_A_M,
    description: 'Great circle along the Earth equator (0° latitude) on the WGS-84 reference ellipsoid.',
    formula: 'C_eq = 2πa,  a = 6,378,137.0 m',
    reference: 'NGA.STND.0036 (WGS 84)',
  },
  'wgs84-meridional': {
    id: 'wgs84-meridional',
    label: 'WGS-84 Meridional (Polar) Circumference',
    shortLabel: 'Meridional (WGS-84)',
    circumferenceM: WGS84_MERIDIONAL_CIRCUMFERENCE_M,
    radiusM: null,
    description: 'Closed meridian ellipse passing through both North and South Poles; 67.154 km shorter than the equator due to rotational oblateness.',
    formula: 'C_mer = 4a · E(e²),  e² = 2f − f²,  1/f = 298.257223563',
    reference: 'NGA.STND.0036 (WGS 84); AGM elliptic integral',
  },
  'iugg-mean-sphere': {
    id: 'iugg-mean-sphere',
    label: 'IUGG Mean Spherical Approximation (R₁)',
    shortLabel: 'IUGG Mean Sphere (R₁)',
    circumferenceM: 2.0 * Math.PI * IUGG_MEAN_RADIUS_M,
    radiusM: IUGG_MEAN_RADIUS_M,
    description: 'Spherical Earth using the arithmetic mean of the three WGS-84 semi-axes R₁ = (2a + b) / 3.',
    formula: 'C_R1 = 2π · (2a + b) / 3',
    reference: 'IUGG / Moritz (GRS80 & WGS-84 axes)',
  },
  'wgs84-authalic': {
    id: 'wgs84-authalic',
    label: 'WGS-84 Authalic Sphere (R₂)',
    shortLabel: 'Authalic Sphere (R₂)',
    circumferenceM: 2.0 * Math.PI * WGS84_AUTHALIC_RADIUS_M,
    radiusM: WGS84_AUTHALIC_RADIUS_M,
    description: 'Radius of a sphere possessing the exact same surface area as the WGS-84 oblate ellipsoid.',
    formula: 'C_R2 = 2π · a · sqrt((1 + ((1−e²)/(2e))·ln((1+e)/(1−e))) / 2)',
    reference: 'NGA.STND.0036 / Snyder Map Projections (USGS PP 1395)',
  },
  'simplified-sphere-6371': {
    id: 'simplified-sphere-6371',
    label: 'Simplified Spherical Approximation (6,371 km)',
    shortLabel: 'Simplified (6,371 km)',
    circumferenceM: 2.0 * Math.PI * WGS84.SIMPLIFIED_SPHERE_R_M,
    radiusM: WGS84.SIMPLIFIED_SPHERE_R_M,
    description: 'Rounded textbook spherical Earth radius commonly used in back-of-the-envelope aviation estimates.',
    formula: 'C_simp = 2π · 6,371,000 m',
    reference: 'Common simplified spherical convention',
  },
};

export const EARTH_REFERENCE_LIST: readonly EarthReference[] = [
  EARTH_REFERENCES['wgs84-equatorial'],
  EARTH_REFERENCES['wgs84-meridional'],
  EARTH_REFERENCES['iugg-mean-sphere'],
  EARTH_REFERENCES['wgs84-authalic'],
  EARTH_REFERENCES['simplified-sphere-6371'],
];

/**
 * Circumference of a circle of constant geodetic latitude φ on WGS-84 ellipsoid.
 */
export function parallelCircumferenceM(latitudeDeg: number): number {
  const phi = (latitudeDeg * Math.PI) / 180;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const N = WGS84.SEMI_MAJOR_A_M / Math.sqrt(1.0 - WGS84.ECCENTRICITY_SQ * sinPhi * sinPhi);
  return 2.0 * Math.PI * N * Math.abs(cosPhi);
}

/**
 * Haversine great-circle surface distance between two WGS-84 coordinates,
 * explicitly evaluated on the IUGG mean sphere (R₁ = 6,371.0088 km).
 * Accuracy vs WGS-84 geodesic: typically within ±0.3%–0.5%.
 */
export function greatCircleDistanceSphericalM(
  lat1Deg: number,
  lon1Deg: number,
  lat2Deg: number,
  lon2Deg: number,
  radiusM = IUGG_MEAN_RADIUS_M,
): number {
  const toRad = Math.PI / 180;
  const dLat = (lat2Deg - lat1Deg) * toRad;
  const dLon = (lon2Deg - lon1Deg) * toRad;
  const phi1 = lat1Deg * toRad;
  const phi2 = lat2Deg * toRad;
  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLon = Math.sin(dLon / 2);
  const h = sinHalfLat * sinHalfLat + Math.cos(phi1) * Math.cos(phi2) * sinHalfLon * sinHalfLon;
  const clamped = Math.min(1, Math.max(0, h));
  return 2.0 * radiusM * Math.asin(Math.sqrt(clamped));
}

/**
 * Interpolates a point along the unit-sphere great circle between two lat/lon positions.
 * Returns latitude/longitude in degrees. Used for illustrative 3D globe trajectories.
 */
export function interpolateGreatCircle(
  lat1Deg: number,
  lon1Deg: number,
  lat2Deg: number,
  lon2Deg: number,
  fraction: number,
): { latDeg: number; lonDeg: number } {
  if (
    !Number.isFinite(lat1Deg) ||
    !Number.isFinite(lon1Deg) ||
    !Number.isFinite(lat2Deg) ||
    !Number.isFinite(lon2Deg) ||
    !Number.isFinite(fraction)
  ) {
    throw new RangeError('Great-circle interpolation inputs must be finite numbers.');
  }
  const t = Math.min(1, Math.max(0, fraction));
  const toRad = Math.PI / 180;
  const toDeg = 180 / Math.PI;
  const p1 = lat1Deg * toRad;
  const l1 = lon1Deg * toRad;
  const p2 = lat2Deg * toRad;
  const l2 = lon2Deg * toRad;

  const x1 = Math.cos(p1) * Math.cos(l1);
  const y1 = Math.cos(p1) * Math.sin(l1);
  const z1 = Math.sin(p1);
  const x2 = Math.cos(p2) * Math.cos(l2);
  const y2 = Math.cos(p2) * Math.sin(l2);
  const z2 = Math.sin(p2);

  const dot = Math.min(1, Math.max(-1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);
  if (omega < 1e-10) {
    return { latDeg: lat1Deg, lonDeg: lon1Deg };
  }

  let x: number;
  let y: number;
  let z: number;

  if (Math.PI - omega < 1e-10) {
    // Antipodal points: select a deterministic unit vector perpendicular to v1
    const ax = Math.abs(z1) < 0.9 ? 0 : 1;
    const ay = 0;
    const az = Math.abs(z1) < 0.9 ? 1 : 0;
    let ux = y1 * az - z1 * ay;
    let uy = z1 * ax - x1 * az;
    let uz = x1 * ay - y1 * ax;
    const uNorm = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
    ux /= uNorm;
    uy /= uNorm;
    uz /= uNorm;
    const angle = t * Math.PI;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    x = cosA * x1 + sinA * ux;
    y = cosA * y1 + sinA * uy;
    z = cosA * z1 + sinA * uz;
  } else {
    const sinOmega = Math.sin(omega);
    const w1 = Math.sin((1 - t) * omega) / sinOmega;
    const w2 = Math.sin(t * omega) / sinOmega;
    x = w1 * x1 + w2 * x2;
    y = w1 * y1 + w2 * y2;
    z = w1 * z1 + w2 * z2;
  }

  return {
    latDeg: Math.atan2(z, Math.sqrt(x * x + y * y)) * toDeg,
    lonDeg: Math.atan2(y, x) * toDeg,
  };
}
