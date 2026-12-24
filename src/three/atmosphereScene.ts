/**
 * LAB B — 3D Atmospheric Explorer (Three.js)
 *
 * Displays a WGS-84 textured Earth globe with concentric US76 atmospheric shells:
 *  - Troposphere (0–11 km′)
 *  - Stratosphere & Stratopause (11–51 km′)
 *  - Mesosphere (51–86 km geometric)
 *
 * Supports toggling between Exaggerated Visual Scale (28× shell thickness for clarity)
 * and True Geometric Scale (1:1 relative to Earth mean radius 6,371 km).
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getEarthTextures } from './earthTextures';
import { prefersReducedMotion } from './webglSupport';

export interface AtmosphereSceneOptions {
  altitudeM: number;
  temperatureK: number | null;
  exaggeratedScale: boolean;
  showShells: boolean;
  paused?: boolean;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export class AtmosphereScene {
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

  private earthGroup: THREE.Group;
  private earthMap: THREE.CanvasTexture;
  private earthBump: THREE.CanvasTexture;
  private tropoShell: THREE.Mesh;
  private stratoShell: THREE.Mesh;
  private mesoShell: THREE.Mesh;
  private probeRing: THREE.Mesh;
  private probeBeacon: THREE.Mesh;

  private altitudeM = 11_000;
  private tempK: number | null = 216.65;
  private exaggerated = true;
  private showShells = true;
  private paused = false;
  private readonly earthR = 3.2;

  constructor(container: HTMLElement, options: AtmosphereSceneOptions) {
    this.container = container;
    this.altitudeM = options.altitudeM;
    this.tempK = options.temperatureK;
    this.exaggerated = options.exaggeratedScale;
    this.showShells = options.showShells;
    this.paused = options.paused ?? prefersReducedMotion();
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
    this.camera.position.set(7.6, 4.4, 10.6);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 4.8;
    this.controls.maxDistance = 20;
    this.controls.update();

    this.buildLighting();
    this.buildStarfield();

    this.earthGroup = new THREE.Group();
    const { map, bumpMap } = getEarthTextures();
    this.earthMap = map;
    this.earthBump = bumpMap;
    const earthMesh = new THREE.Mesh(
      new THREE.SphereGeometry(this.earthR, 64, 48),
      new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale: 0.028,
        roughness: 0.82,
        metalness: 0.06,
      }),
    );
    this.earthGroup.add(earthMesh);
    this.scene.add(this.earthGroup);

    this.tropoShell = this.createShell(0x38bdf8, 0.14);
    this.stratoShell = this.createShell(0xf59e0b, 0.10);
    this.mesoShell = this.createShell(0xfb7185, 0.075);
    this.scene.add(this.tropoShell, this.stratoShell, this.mesoShell);

    this.probeRing = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.012, 12, 96),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 }),
    );
    this.probeRing.rotation.x = Math.PI / 2;
    this.scene.add(this.probeRing);

    this.probeBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    this.scene.add(this.probeBeacon);

    this.updateGeometry();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.animate();
  }

  private buildLighting(): void {
    this.scene.add(new THREE.AmbientLight(0x88a8d0, 0.72));
    const sun = new THREE.DirectionalLight(0xf8fbff, 2.1);
    sun.position.set(12, 6, 10);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0x1d4e89, 0.75);
    fill.position.set(-10, -4, -8);
    this.scene.add(fill);
  }

  private buildStarfield(): void {
    const count = 650;
    const pts = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const r = 35 + Math.random() * 25;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pts[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pts[i * 3 + 1] = r * Math.cos(phi);
      pts[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.scene.add(
      new THREE.Points(
        geo,
        new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.08, transparent: true, opacity: 0.55 }),
      ),
    );
  }

  private createShell(colorHex: number, opacity: number): THREE.Mesh {
    return new THREE.Mesh(
      new THREE.SphereGeometry(1, 56, 40),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.FrontSide,
      }),
    );
  }

  private altitudeToRadius(altM: number): number {
    const safeAlt = Math.max(0, Math.min(120_000, altM));
    const scaleFactor = this.exaggerated ? 28 : 1; // 86 km / 6371 km = 0.0135 -> *28 ≈ 0.378 visual shell
    return this.earthR * (1 + (safeAlt / 6_371_008.77) * scaleFactor);
  }

  private tempToHex(tempK: number | null): number {
    if (tempK === null) return 0xfb7185;
    if (tempK < 210) return 0x38bdf8;
    if (tempK < 245) return 0x7dd3fc;
    if (tempK < 275) return 0xf59e0b;
    return 0xfb7185;
  }

  private updateGeometry(): void {
    this.tropoShell.visible = this.showShells;
    this.stratoShell.visible = this.showShells;
    this.mesoShell.visible = this.showShells;

    this.tropoShell.scale.setScalar(this.altitudeToRadius(11_019));
    this.stratoShell.scale.setScalar(this.altitudeToRadius(51_412));
    this.mesoShell.scale.setScalar(this.altitudeToRadius(86_000));

    const rProbe = this.altitudeToRadius(this.altitudeM);
    const hex = this.tempToHex(this.tempK);
    this.probeRing.scale.setScalar(rProbe);
    (this.probeRing.material as THREE.MeshBasicMaterial).color.setHex(hex);
    (this.probeBeacon.material as THREE.MeshBasicMaterial).color.setHex(hex);
    this.probeBeacon.position.set(rProbe, 0, 0);
  }

  public updateOptions(opts: Partial<AtmosphereSceneOptions>): void {
    if (opts.altitudeM !== undefined) this.altitudeM = opts.altitudeM;
    if (opts.temperatureK !== undefined) this.tempK = opts.temperatureK;
    if (opts.exaggeratedScale !== undefined) this.exaggerated = opts.exaggeratedScale;
    if (opts.showShells !== undefined) this.showShells = opts.showShells;
    if (opts.paused !== undefined) this.paused = opts.paused;
    this.updateGeometry();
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
    if (!this.paused) {
      this.earthGroup.rotation.y += 0.0016;
      const t = performance.now() * 0.00055;
      const r = this.altitudeToRadius(this.altitudeM);
      this.probeBeacon.position.set(Math.cos(t) * r, 0, Math.sin(t) * r);
    }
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
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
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
