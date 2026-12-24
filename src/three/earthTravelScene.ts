/**
 * LAB C — 3D Earth Travel Simulator (Three.js)
 *
 * Displays a WGS-84 textured Earth globe with:
 *  - Equatorial circumference ring (cyan)
 *  - Meridional polar circumference ring (amber)
 *  - Selected illustrative great-circle route or full circumference loop
 *  - Animated vehicle marker advancing strictly at progress derived from simulated elapsed time t and V.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { interpolateGreatCircle } from '../physics';
import { getEarthTextures, latLonToSphereVec3 } from './earthTextures';

export type EarthTrajectoryMode =
  | { kind: 'equator' }
  | { kind: 'meridian' }
  | {
      kind: 'route';
      origin: { latDeg: number; lonDeg: number };
      destination: { latDeg: number; lonDeg: number };
    };

export interface EarthTravelSceneOptions {
  mode: EarthTrajectoryMode;
  progress: number; // [0, 1]
  /** Retained for API compatibility; playback progress is driven externally by the caller. */
  paused?: boolean;
  showReferenceRings?: boolean;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

function modesEqual(a: EarthTrajectoryMode, b: EarthTrajectoryMode): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind !== 'route' || b.kind !== 'route') return true;
  return (
    a.origin.latDeg === b.origin.latDeg &&
    a.origin.lonDeg === b.origin.lonDeg &&
    a.destination.latDeg === b.destination.latDeg &&
    a.destination.lonDeg === b.destination.lonDeg
  );
}

export class EarthTravelScene {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private container: HTMLElement;
  private resizeObserver: ResizeObserver;
  private rafId: number | null = null;
  private disposed = false;
  private contextLost = false;
  private onContextLost?: () => void;
  private onContextRestored?: () => void;

  private readonly earthR = 3.2;
  private earthMap: THREE.CanvasTexture;
  private earthBump: THREE.CanvasTexture;
  private equatorRing: THREE.LineLoop;
  private meridianRing: THREE.LineLoop;
  private routeLine: THREE.Line;
  private trailLine: THREE.Line;
  private probeMarker: THREE.Mesh;
  private originDot: THREE.Mesh;
  private destDot: THREE.Mesh;

  private mode: EarthTrajectoryMode;
  private progress = 0;
  private showRings = true;
  private readonly arcSamples = 128;
  private routeVertices = new Float32Array((128 + 1) * 3);
  private lastTrailTipIdx = -1;

  constructor(container: HTMLElement, options: EarthTravelSceneOptions) {
    this.container = container;
    this.mode = options.mode;
    this.progress = options.progress;
    this.showRings = options.showReferenceRings ?? true;
    this.onContextLost = options.onContextLost;
    this.onContextRestored = options.onContextRestored;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 120);
    this.camera.position.set(1.8, 3.8, 9.2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 4.6;
    this.controls.maxDistance = 18;
    this.controls.update();

    this.scene.add(new THREE.AmbientLight(0x88a8d0, 0.78));
    const sun = new THREE.DirectionalLight(0xf8fbff, 2.0);
    sun.position.set(12, 8, 12);
    this.scene.add(sun);

    const { map, bumpMap } = getEarthTextures();
    this.earthMap = map;
    this.earthBump = bumpMap;
    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(this.earthR, 64, 48),
      new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale: 0.03,
        roughness: 0.62,
        metalness: 0.16,
      }),
    );
    this.scene.add(globe);

    // Subtle atmosphere Fresnel halo
    this.scene.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(this.earthR * 1.03, 48, 32),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.08,
          depthWrite: false,
          side: THREE.BackSide,
        }),
      ),
    );

    this.equatorRing = this.buildCircleRing('equator', 0x38bdf8, 0.45);
    this.meridianRing = this.buildCircleRing('meridian', 0xf59e0b, 0.35);
    this.scene.add(this.equatorRing, this.meridianRing);

    const routeGeo = new THREE.BufferGeometry();
    routeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((this.arcSamples + 1) * 3), 3));
    this.routeLine = new THREE.Line(
      routeGeo,
      new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.5 }),
    );
    this.scene.add(this.routeLine);

    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((this.arcSamples + 1) * 3), 3));
    this.trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.95 }),
    );
    this.scene.add(this.trailLine);

    this.probeMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xfb7185 }),
    );
    this.originDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x34d399 }),
    );
    this.destDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    this.scene.add(this.probeMarker, this.originDot, this.destDot);

    this.rebuildTrajectory(true);
    this.updateProgress();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.animate();
  }

  private buildCircleRing(kind: 'equator' | 'meridian', hex: number, opacity: number): THREE.LineLoop {
    const pts: THREE.Vector3[] = [];
    const r = this.earthR * 1.018;
    for (let i = 0; i < 128; i += 1) {
      const deg = (i / 128) * 360 - 180;
      if (kind === 'equator') {
        pts.push(latLonToSphereVec3(0, deg, r));
      } else {
        const theta = (i / 128) * Math.PI * 2;
        const lat = Math.asin(Math.sin(theta)) * (180 / Math.PI);
        const lon = Math.cos(theta) >= 0 ? 0 : 180;
        pts.push(latLonToSphereVec3(lat, lon, r));
      }
    }
    return new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity }),
    );
  }

  private sampleLatLon(t: number): { latDeg: number; lonDeg: number } {
    if (this.mode.kind === 'equator') {
      return { latDeg: 0, lonDeg: -180 + t * 360 };
    }
    if (this.mode.kind === 'meridian') {
      const ang = t * Math.PI * 2;
      const lat = Math.asin(Math.sin(ang)) * (180 / Math.PI);
      const lon = Math.cos(ang) >= 0 ? 0 : 180;
      return { latDeg: lat, lonDeg: lon };
    }
    return interpolateGreatCircle(
      this.mode.origin.latDeg,
      this.mode.origin.lonDeg,
      this.mode.destination.latDeg,
      this.mode.destination.lonDeg,
      t,
    );
  }

  private rebuildTrajectory(reframe = false): void {
    const pos = this.routeLine.geometry.attributes.position as THREE.BufferAttribute;
    const tPos = this.trailLine.geometry.attributes.position as THREE.BufferAttribute;
    const elevBase = this.earthR * 1.032;
    for (let i = 0; i <= this.arcSamples; i += 1) {
      const t = i / this.arcSamples;
      const { latDeg, lonDeg } = this.sampleLatLon(t);
      const arcBoost = this.mode.kind === 'route' ? Math.sin(t * Math.PI) * 0.22 : 0;
      const v = latLonToSphereVec3(latDeg, lonDeg, elevBase + arcBoost);
      pos.setXYZ(i, v.x, v.y, v.z);
      tPos.setXYZ(i, v.x, v.y, v.z);
      this.routeVertices[i * 3] = v.x;
      this.routeVertices[i * 3 + 1] = v.y;
      this.routeVertices[i * 3 + 2] = v.z;
    }
    pos.needsUpdate = true;
    tPos.needsUpdate = true;
    this.lastTrailTipIdx = -1;

    const p0 = this.sampleLatLon(0);
    const p1 = this.sampleLatLon(1);
    const v0 = latLonToSphereVec3(p0.latDeg, p0.lonDeg, elevBase);
    const v1 = latLonToSphereVec3(p1.latDeg, p1.lonDeg, elevBase);
    this.originDot.position.copy(v0);
    this.destDot.position.copy(v1);
    this.destDot.visible = this.mode.kind === 'route';

    this.equatorRing.visible = this.showRings;
    this.meridianRing.visible = this.showRings;

    if (reframe && this.mode.kind === 'route') {
      const mid = this.sampleLatLon(0.5);
      const dir = latLonToSphereVec3(mid.latDeg, mid.lonDeg, 9.6);
      this.camera.position.copy(dir);
      this.controls.update();
    } else if (reframe && this.mode.kind === 'meridian') {
      this.camera.position.set(0.5, 2.2, 9.6);
      this.controls.update();
    } else if (reframe) {
      this.camera.position.set(1.8, 3.8, 9.2);
      this.controls.update();
    }
  }

  private updateProgress(): void {
    const p = Math.min(1, Math.max(0, this.progress));
    const elevBase = this.earthR * 1.032;
    const tPos = this.trailLine.geometry.attributes.position as THREE.BufferAttribute;

    // Restore previously overwritten tip vertex from cached routeVertices
    if (this.lastTrailTipIdx >= 0) {
      const base = this.lastTrailTipIdx * 3;
      tPos.setXYZ(
        this.lastTrailTipIdx,
        this.routeVertices[base],
        this.routeVertices[base + 1],
        this.routeVertices[base + 2],
      );
    }

    const cur = this.sampleLatLon(p);
    const arcBoost = this.mode.kind === 'route' ? Math.sin(p * Math.PI) * 0.22 : 0;
    const curVec = latLonToSphereVec3(cur.latDeg, cur.lonDeg, elevBase + arcBoost);
    this.probeMarker.position.copy(curVec);

    const tipIdx = Math.min(this.arcSamples, Math.max(1, Math.ceil(p * this.arcSamples)));
    tPos.setXYZ(tipIdx, curVec.x, curVec.y, curVec.z);
    tPos.needsUpdate = true;
    this.lastTrailTipIdx = tipIdx;
    this.trailLine.geometry.setDrawRange(0, tipIdx + 1);
  }

  public updateOptions(opts: Partial<EarthTravelSceneOptions>): void {
    let needsRebuild = false;
    if (opts.mode !== undefined) {
      const modeChanged = !modesEqual(opts.mode, this.mode);
      this.mode = opts.mode;
      needsRebuild = modeChanged;
    }
    if (opts.showReferenceRings !== undefined) {
      this.showRings = opts.showReferenceRings;
      this.equatorRing.visible = this.showRings;
      this.meridianRing.visible = this.showRings;
    }
    const progressChanged = opts.progress !== undefined && opts.progress !== this.progress;
    if (opts.progress !== undefined) this.progress = opts.progress;
    if (needsRebuild) this.rebuildTrajectory(true);
    if (needsRebuild || progressChanged) this.updateProgress();
  }

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.onContextLost?.();
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.earthMap.needsUpdate = true;
    this.earthBump.needsUpdate = true;
    this.onContextRestored?.();
    if (!this.disposed && this.rafId === null) {
      this.animate();
    }
  };

  private animate = (): void => {
    if (this.disposed || this.contextLost) return;
    this.rafId = requestAnimationFrame(this.animate);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored, false);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        if (obj.geometry) geometries.add(obj.geometry);
        const mat = obj.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => materials.add(m));
        } else if (mat) {
          materials.add(mat);
        }
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
