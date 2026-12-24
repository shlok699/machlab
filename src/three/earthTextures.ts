/**
 * Generates an offline, mathematically exact equirectangular WGS-84 Earth texture
 * from bundled Natural Earth 110m coastlines (world-atlas + topojson-client).
 * Zero external image requests; exact lon/lat alignment for globe routes.
 */

import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import landAtlas from 'world-atlas/land-110m.json';

interface GeoFeature {
  type: 'Feature';
  geometry:
    | { type: 'Polygon'; coordinates: number[][][] }
    | { type: 'MultiPolygon'; coordinates: number[][][][] };
}

interface GeoFeatureCollection {
  type: 'FeatureCollection';
  features: GeoFeature[];
}

let cachedTexture: THREE.CanvasTexture | null = null;
let cachedBumpTexture: THREE.CanvasTexture | null = null;

function lonLatToXY(lon: number, lat: number, width: number, height: number): [number, number] {
  const x = ((lon + 180) / 360) * width;
  const y = ((90 - lat) / 180) * height;
  return [x, y];
}

function drawRing(ctx: CanvasRenderingContext2D, ring: number[][], w: number, h: number): void {
  if (ring.length === 0) return;
  let [prevLon] = ring[0];
  const [x0, y0] = lonLatToXY(ring[0][0], ring[0][1], w, h);
  ctx.moveTo(x0, y0);
  for (let i = 1; i < ring.length; i += 1) {
    const [lon, lat] = ring[i];
    const [x, y] = lonLatToXY(lon, lat, w, h);
    // Avoid drawing horizontal streaks across the antimeridian (±180°)
    if (Math.abs(lon - prevLon) > 180) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
    prevLon = lon;
  }
}

export function getEarthTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedTexture && cachedBumpTexture) {
    return { map: cachedTexture, bumpMap: cachedBumpTexture };
  }

  const isCompactViewport =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(max-width: 640px)').matches;
  const width = isCompactViewport ? 1024 : 2048;
  const height = isCompactViewport ? 512 : 1024;
  const bumpW = width / 2;
  const bumpH = height / 2;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpW;
  bumpCanvas.height = bumpH;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Deep ocean gradient (polar slate to equatorial abyssal navy)
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#0a1628');
  oceanGrad.addColorStop(0.22, '#071326');
  oceanGrad.addColorStop(0.5, '#051020');
  oceanGrad.addColorStop(0.78, '#071326');
  oceanGrad.addColorStop(1, '#0c192d');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, bumpW, bumpH);

  // Subtle lat/lon scientific graticule
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  for (let lon = -150; lon <= 180; lon += 30) {
    const [x] = lonLatToXY(lon, 0, width, height);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const [, y] = lonLatToXY(0, lat, width, height);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Emphasized Equator & Prime Meridian
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(width / 2, 0);
  ctx.lineTo(width / 2, height);
  ctx.stroke();

  // Extract Natural Earth 110m landmass GeoJSON from TopoJSON bundle
  const topo = landAtlas as unknown as Topology<{ land: GeometryCollection }>;
  const geo = feature(topo, topo.objects.land) as unknown as GeoFeatureCollection;

  const paintLand = (
    targetCtx: CanvasRenderingContext2D,
    w: number,
    h: number,
    fill: string,
    stroke?: string,
    lineWidth = 1,
  ) => {
    targetCtx.fillStyle = fill;
    targetCtx.beginPath();
    for (const f of geo.features) {
      if (f.geometry.type === 'Polygon') {
        for (const ring of f.geometry.coordinates) {
          drawRing(targetCtx, ring, w, h);
        }
      } else if (f.geometry.type === 'MultiPolygon') {
        for (const poly of f.geometry.coordinates) {
          for (const ring of poly) {
            drawRing(targetCtx, ring, w, h);
          }
        }
      }
    }
    targetCtx.fill('evenodd');
    if (stroke) {
      targetCtx.strokeStyle = stroke;
      targetCtx.lineWidth = lineWidth;
      targetCtx.stroke();
    }
  };

  const scale = width / 2048;
  // Soft continental shelf halo
  paintLand(ctx, width, height, '#13243b', 'rgba(56, 189, 248, 0.14)', 7 * scale);
  // Crisp landmass interior & shoreline rim
  paintLand(ctx, width, height, '#1c2f48', 'rgba(125, 211, 252, 0.42)', 1.5 * scale);
  // Bump map elevation contrast
  paintLand(bCtx, bumpW, bumpH, '#a8a8a8', '#d4d4d4', 1.2 * scale);

  // Subtle polar ice tint near high latitudes
  const iceTopH = Math.round(95 * scale);
  const iceTop = ctx.createLinearGradient(0, 0, 0, iceTopH);
  iceTop.addColorStop(0, 'rgba(203, 224, 245, 0.25)');
  iceTop.addColorStop(1, 'rgba(203, 224, 245, 0)');
  ctx.fillStyle = iceTop;
  ctx.fillRect(0, 0, width, iceTopH);
  const iceBotH = Math.round(115 * scale);
  const iceBot = ctx.createLinearGradient(0, height - iceBotH, 0, height);
  iceBot.addColorStop(0, 'rgba(203, 224, 245, 0)');
  iceBot.addColorStop(1, 'rgba(203, 224, 245, 0.28)');
  ctx.fillStyle = iceBot;
  ctx.fillRect(0, height - iceBotH, width, iceBotH);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  cachedTexture = map;
  cachedBumpTexture = bumpMap;
  return { map, bumpMap };
}

/**
 * Converts geodetic latitude/longitude (degrees) to Three.js SphereGeometry
 * right-handed coordinates aligned with Three's standard equirectangular UV mapping.
 */
export function latLonToSphereVec3(latDeg: number, lonDeg: number, radius: number): THREE.Vector3 {
  const phi = ((90 - latDeg) * Math.PI) / 180;
  const theta = ((lonDeg + 180) * Math.PI) / 180;
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}
