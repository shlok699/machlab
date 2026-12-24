/**
 * LAB A — 3D Mach Wave & Shockwave Laboratory (Three.js)
 *
 * Renders exact acoustic wavelet envelope geometry:
 *   Wavelet k emitted Δt_k ago sits at x = -M · r_k with radius r_k = a · Δt_k.
 *   For M > 1, wavelets are strictly tangent to the Mach cone of half-angle μ = arcsin(1/M).
 *
 * Transparency note: Weak acoustic disturbance geometry (linearized acoustics).
 * Real finite-body bow shocks have angle β > μ and nonlinear entropy jumps.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { machAngleRad } from '../physics';
import { prefersReducedMotion } from './webglSupport';

export type MachCameraPreset = 'iso' | 'side' | 'top' | 'front';

export interface MachWaveSceneOptions {
  mach: number;
  paused?: boolean;
  animationSpeed?: number;
  heroMode?: boolean;
  showWavelets?: boolean;
  showCone?: boolean;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export class MachWaveScene {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls | null = null;
  private rafId: number | null = null;
  private container: HTMLElement;
  private resizeObserver: ResizeObserver;

  private mach = 2.0;
  private paused = false;
  private animSpeed = 1.0;
  private heroMode = false;
  private showWavelets = true;
  private showCone = true;
  private simTime = 0;
  private lastTimestamp = 0;
  private disposed = false;
  private contextLost = false;
  private onContextLost?: () => void;
  private onContextRestored?: () => void;

  // Dynamic geometry references
  private coneMesh!: THREE.Mesh;
  private coneWire!: THREE.LineSegments;
  private coneMat!: THREE.MeshPhysicalMaterial;
  private coneWireMat!: THREE.LineBasicMaterial;
  private shockPlane!: THREE.Mesh;
  private probeGroup!: THREE.Group;
  private noseGlow!: THREE.PointLight;
  private waveletRings: THREE.LineLoop[] = [];
  private waveletSpheres: THREE.Mesh[] = [];
  private rayLines!: THREE.LineSegments;
  private particleField!: THREE.Points;
  private particlePositions!: Float32Array;

  private readonly waveletCount = 16;
  private readonly maxWaveRadius = 11.5;

  constructor(container: HTMLElement, options: MachWaveSceneOptions) {
    this.container = container;
    this.mach = options.mach;
    this.paused = options.paused ?? prefersReducedMotion();
    this.animSpeed = options.animationSpeed ?? 1.0;
    this.heroMode = options.heroMode ?? false;
    this.showWavelets = options.showWavelets ?? true;
    this.showCone = options.showCone ?? true;
    this.onContextLost = options.onContextLost;
    this.onContextRestored = options.onContextRestored;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x05080f, 0.022);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 150);
    if (this.heroMode) {
      this.camera.position.set(-4.5, 4.4, 17.5);
      this.camera.lookAt(-9.2, -0.1, 0);
    } else {
      this.camera.position.set(5.5, 5.2, 16.5);
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.06;
      this.controls.minDistance = 5;
      this.controls.maxDistance = 42;
      this.controls.target.set(-3.2, 0, 0);
      this.controls.update();
    }

    this.buildLighting();
    this.buildReferenceAxes();
    this.buildTestProbe();
    this.buildMachCone();
    this.buildWavelets();
    this.buildFlowParticles();

    this.updateMachVisuals();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastTimestamp = performance.now();
    this.animate(this.lastTimestamp);
  }

  private buildLighting(): void {
    this.scene.add(new THREE.AmbientLight(0x6b8eb8, 0.65));
    const key = new THREE.DirectionalLight(0xeef6ff, 2.0);
    key.position.set(10, 12, 10);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rim.position.set(-12, -4, -10);
    this.scene.add(rim);

    this.noseGlow = new THREE.PointLight(0xfb7185, 2.5, 10);
    this.noseGlow.position.set(0.6, 0, 0);
    this.scene.add(this.noseGlow);
  }

  private buildReferenceAxes(): void {
    const axisPts = new Float32Array([
      -18, 0, 0, 6, 0, 0,
      0, -3.5, 0, 0, 3.5, 0,
    ]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(axisPts, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0x3b5272, transparent: true, opacity: 0.45 });
    this.scene.add(new THREE.LineSegments(geo, mat));

    // Mach angle tangent guide lines in XY and XZ planes
    const rayGeo = new THREE.BufferGeometry();
    rayGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24), 3));
    const rayMat = new THREE.LineBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.65 });
    this.rayLines = new THREE.LineSegments(rayGeo, rayMat);
    this.scene.add(this.rayLines);
  }

  private buildTestProbe(): void {
    // Stylized slender delta research body oriented along +X
    this.probeGroup = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.78,
      roughness: 0.28,
    });

    const noseGeo = new THREE.ConeGeometry(0.24, 1.55, 24);
    noseGeo.rotateZ(-Math.PI / 2);
    const nose = new THREE.Mesh(noseGeo, hullMat);
    nose.position.set(-0.775, 0, 0);
    this.probeGroup.add(nose);

    const fuselageGeo = new THREE.CylinderGeometry(0.24, 0.28, 1.15, 24);
    fuselageGeo.rotateZ(Math.PI / 2);
    const fuselage = new THREE.Mesh(fuselageGeo, hullMat);
    fuselage.position.set(-2.12, 0, 0);
    this.probeGroup.add(fuselage);

    // Swept delta wings
    const wingShape = new THREE.Shape();
    wingShape.moveTo(-1.1, 0);
    wingShape.lineTo(-2.55, 1.15);
    wingShape.lineTo(-2.72, 1.15);
    wingShape.lineTo(-2.5, 0);
    wingShape.lineTo(-2.72, -1.15);
    wingShape.lineTo(-2.55, -1.15);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.05, bevelEnabled: false });
    wingGeo.rotateX(Math.PI / 2);
    const wings = new THREE.Mesh(wingGeo, hullMat);
    wings.position.set(0, 0.025, 0);
    this.probeGroup.add(wings);

    // Vertical stabilizer
    const finShape = new THREE.Shape();
    finShape.moveTo(-1.7, 0);
    finShape.lineTo(-2.6, 0.62);
    finShape.lineTo(-2.72, 0.62);
    finShape.lineTo(-2.6, 0);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.04, bevelEnabled: false });
    const fin = new THREE.Mesh(finGeo, hullMat);
    fin.position.set(0, 0.14, -0.02);
    this.probeGroup.add(fin);

    // Tip sensor dot at exact origin (0,0,0) = acoustic source apex
    const apex = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    this.probeGroup.add(apex);

    this.scene.add(this.probeGroup);
  }

  private buildMachCone(): void {
    // Unit-length cone oriented with apex at (0,0,0), opening along -X
    const coneGeo = new THREE.ConeGeometry(1, 1, 64, 1, true);
    coneGeo.translate(0, -0.5, 0);
    coneGeo.rotateZ(-Math.PI / 2); // Tip at origin, opens toward -X

    this.coneMat = new THREE.MeshPhysicalMaterial({
      color: 0xfb7185,
      emissive: 0x7a162a,
      emissiveIntensity: this.heroMode ? 0.72 : 0.45,
      transparent: true,
      opacity: this.heroMode ? 0.25 : 0.18,
      roughness: 0.25,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.coneMesh = new THREE.Mesh(coneGeo, this.coneMat);
    this.scene.add(this.coneMesh);

    const rotGeo = new THREE.ConeGeometry(1, 1, 24, 6, true);
    rotGeo.translate(0, -0.5, 0);
    rotGeo.rotateZ(-Math.PI / 2);
    const rotatedWire = new THREE.WireframeGeometry(rotGeo);
    rotGeo.dispose();

    this.coneWireMat = new THREE.LineBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: this.heroMode ? 0.45 : 0.30,
    });
    this.coneWire = new THREE.LineSegments(rotatedWire, this.coneWireMat);
    this.scene.add(this.coneWire);

    // Sonic barrier normal plane for M ≈ 1.0
    const planeGeo = new THREE.RingGeometry(0.15, 7.2, 64);
    planeGeo.rotateY(Math.PI / 2);
    const planeMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shockPlane = new THREE.Mesh(planeGeo, planeMat);
    this.scene.add(this.shockPlane);
  }

  private buildWavelets(): void {
    // 2D circular meridian loops in the XY plane + faint 3D spherical shells
    const circlePts: THREE.Vector3[] = [];
    const segs = 64;
    for (let i = 0; i < segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      circlePts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
    }
    const baseCircleGeo = new THREE.BufferGeometry().setFromPoints(circlePts);
    const baseSphereGeo = new THREE.SphereGeometry(1, 24, 18);

    for (let i = 0; i < this.waveletCount; i += 1) {
      const mat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.35,
      });
      const loop = new THREE.LineLoop(baseCircleGeo, mat);
      this.waveletRings.push(loop);
      this.scene.add(loop);

      const sMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.035,
        depthWrite: false,
        wireframe: false,
      });
      const sphere = new THREE.Mesh(baseSphereGeo, sMat);
      this.waveletSpheres.push(sphere);
      this.scene.add(sphere);
    }
  }

  private buildFlowParticles(): void {
    const count = 260;
    this.particlePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      this.particlePositions[i * 3] = (Math.random() - 0.65) * 32;
      this.particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 14;
      this.particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x94a3b8,
      size: 0.075,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.particleField = new THREE.Points(geo, mat);
    this.scene.add(this.particleField);
  }

  private getAccentHex(): number {
    if (this.mach < 0.85) return 0x38bdf8;
    if (this.mach < 1.15) return 0xf59e0b;
    return 0xfb7185;
  }

  private updateMachVisuals(): void {
    const accent = this.getAccentHex();
    const mu = machAngleRad(this.mach);
    this.noseGlow.color.setHex(accent);

    // Normal sonic barrier plane near M = 1
    this.shockPlane.visible = this.showCone && this.mach >= 0.96 && this.mach <= 1.06;

    // Exact Mach cone for M > 1.02
    const showSupersonicCone = this.showCone && mu !== null && this.mach > 1.04;
    this.coneMesh.visible = showSupersonicCone;
    this.coneWire.visible = showSupersonicCone;
    this.rayLines.visible = showSupersonicCone;

    if (showSupersonicCone && mu !== null) {
      const maxLen = 17.5;
      const tanMu = Math.tan(mu);
      const maxRadius = Math.min(9.5, maxLen * tanMu);
      const effectiveLen = tanMu > 1e-4 ? maxRadius / tanMu : maxLen;

      this.coneMesh.scale.set(effectiveLen, maxRadius, maxRadius);
      this.coneWire.scale.set(effectiveLen, maxRadius, maxRadius);
      this.coneMat.color.setHex(accent);
      this.coneWireMat.color.setHex(accent);

      const pos = this.rayLines.geometry.attributes.position as THREE.BufferAttribute;
      const pts = [
        0, 0, 0, -effectiveLen, maxRadius, 0,
        0, 0, 0, -effectiveLen, -maxRadius, 0,
        0, 0, 0, -effectiveLen, 0, maxRadius,
        0, 0, 0, -effectiveLen, 0, -maxRadius,
      ];
      for (let i = 0; i < pts.length; i += 1) {
        pos.array[i] = pts[i];
      }
      pos.needsUpdate = true;
    }

    // Update wavelet color
    for (let i = 0; i < this.waveletCount; i += 1) {
      (this.waveletRings[i].material as THREE.LineBasicMaterial).color.setHex(accent);
      (this.waveletSpheres[i].material as THREE.MeshBasicMaterial).color.setHex(accent);
    }
  }

  public updateOptions(opts: Partial<MachWaveSceneOptions>): void {
    if (opts.mach !== undefined) this.mach = Math.max(0, Math.min(30, opts.mach));
    if (opts.paused !== undefined) this.paused = opts.paused;
    if (opts.animationSpeed !== undefined) this.animSpeed = opts.animationSpeed;
    if (opts.showWavelets !== undefined) this.showWavelets = opts.showWavelets;
    if (opts.showCone !== undefined) this.showCone = opts.showCone;
    this.updateMachVisuals();
  }

  public setCameraPreset(preset: MachCameraPreset): void {
    if (!this.controls) return;
    switch (preset) {
      case 'side':
        this.camera.position.set(-3.2, 0.2, 18.5);
        this.controls.target.set(-3.2, 0, 0);
        break;
      case 'top':
        this.camera.position.set(-3.2, 18.5, 0.01);
        this.controls.target.set(-3.2, 0, 0);
        break;
      case 'front':
        this.camera.position.set(14.5, 2.2, 0.01);
        this.controls.target.set(-3.0, 0, 0);
        break;
      case 'iso':
      default:
        this.camera.position.set(5.5, 5.2, 16.5);
        this.controls.target.set(-3.2, 0, 0);
        break;
    }
    this.controls.update();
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
    this.lastTimestamp = performance.now();
    this.onContextRestored?.();
    if (!this.disposed && this.rafId === null) {
      this.animate(this.lastTimestamp);
    }
  };

  private animate = (timestamp: number): void => {
    if (this.disposed || this.contextLost) return;
    this.rafId = requestAnimationFrame(this.animate);

    const rawDt = Math.min(0.05, Math.max(0, (timestamp - this.lastTimestamp) / 1000));
    this.lastTimestamp = timestamp;
    if (!this.paused) {
      this.simTime += rawDt * this.animSpeed;
    }

    // Update exact acoustic wavelets: center x = -M * r, radius = r
    const cycle = this.maxWaveRadius;
    const visualSpeedFactor = Math.max(0.25, Math.min(2.6, 0.65 + this.mach * 0.22));
    for (let i = 0; i < this.waveletCount; i += 1) {
      const loop = this.waveletRings[i];
      const sphere = this.waveletSpheres[i];
      loop.visible = this.showWavelets;
      sphere.visible = this.showWavelets && i % 2 === 0;
      if (!this.showWavelets) continue;

      const phase = ((i / this.waveletCount) + (this.simTime * 0.22) / visualSpeedFactor) % 1.0;
      const radius = 0.08 + phase * cycle;
      const effectiveCenterX = -this.mach * radius;
      const fade = Math.pow(1.0 - phase, 1.35);

      // Cull wavelets that drift far off-stage at very high Mach
      const visible = effectiveCenterX > -24 && radius < 12;
      loop.visible = visible;
      sphere.visible = visible && i % 2 === 0;
      if (!visible) continue;

      loop.position.set(effectiveCenterX, 0, 0);
      loop.scale.setScalar(radius);
      (loop.material as THREE.LineBasicMaterial).opacity = fade * 0.58;

      sphere.position.set(effectiveCenterX, 0, 0);
      sphere.scale.setScalar(radius);
      (sphere.material as THREE.MeshBasicMaterial).opacity = fade * 0.04;
    }

    // Stream airflow particles along -X proportional to Mach
    if (!this.paused) {
      const flowSpeed = (1.8 + this.mach * 4.2) * rawDt * this.animSpeed;
      for (let i = 0; i < this.particlePositions.length; i += 3) {
        this.particlePositions[i] -= flowSpeed;
        if (this.particlePositions[i] < -20) {
          this.particlePositions[i] = 12;
        }
      }
      (this.particleField.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    if (this.heroMode && !this.paused) {
      this.camera.position.x = -4.5 + Math.sin(this.simTime * 0.16) * 1.1;
      this.camera.position.y = 4.4 + Math.cos(this.simTime * 0.14) * 0.55;
      this.camera.lookAt(-9.2, -0.1, 0);
    }

    this.controls?.update();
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
    this.controls?.dispose();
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
