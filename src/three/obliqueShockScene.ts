/**
 * 3D Oblique Shock Wedge Scene (Three.js)
 *
 * Displays exact attached oblique-shock planar geometry over a supersonic 2D wedge
 * extruded in Z: wedge angle θ, shock wave angle β(M₁, θ, γ) from Rankine-Hugoniot θ–β–M.
 * When θ > θ_max, renders a clearly labelled illustrative detached bow-shock shell
 * (schematic only — NOT a CFD stand-off distance solution).
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface ObliqueShockSceneOptions {
  deflectionDeg: number;
  shockAngleDeg: number | null;
  attached: boolean;
  pressureRatio: number | null;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export class ObliqueShockScene {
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

  private wedgeGroup: THREE.Group;
  private shockPlane: THREE.Mesh;
  private shockMat: THREE.MeshPhysicalMaterial;
  private shockEdge: THREE.Line;
  private detachedArc: THREE.Mesh;
  private currentWedgeGeo: THREE.ExtrudeGeometry | null = null;

  constructor(container: HTMLElement, options: ObliqueShockSceneOptions) {
    this.container = container;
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
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
    this.camera.position.set(1.2, 2.2, 9.2);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.set(1.2, 0.4, 0);
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 20;
    this.controls.update();

    this.scene.add(new THREE.AmbientLight(0x88a8d0, 0.72));
    const key = new THREE.DirectionalLight(0xf8fbff, 2.0);
    key.position.set(8, 10, 8);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.0);
    rim.position.set(-8, -4, -6);
    this.scene.add(rim);

    // Subtle inflow floor grid / axis reference
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-4.5, 0, 0),
      new THREE.Vector3(5.5, 0, 0),
    ]);
    this.scene.add(
      new THREE.Line(axisGeo, new THREE.LineBasicMaterial({ color: 0x3b5272, transparent: true, opacity: 0.6 })),
    );

    this.wedgeGroup = new THREE.Group();
    this.scene.add(this.wedgeGroup);

    const sheetGeo = new THREE.PlaneGeometry(5.6, 3.2);
    sheetGeo.translate(2.8, 0, 0);
    this.shockMat = new THREE.MeshPhysicalMaterial({
      color: 0xfb7185,
      emissive: 0x7a162a,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.34,
      roughness: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shockPlane = new THREE.Mesh(sheetGeo, this.shockMat);
    this.scene.add(this.shockPlane);

    const edgeGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 1.6),
      new THREE.Vector3(5.6, 0, 1.6),
    ]);
    this.shockEdge = new THREE.Line(
      edgeGeo,
      new THREE.LineBasicMaterial({ color: 0xfda4af, transparent: true, opacity: 0.9 }),
    );
    this.scene.add(this.shockEdge);

    // Schematic curved detached bow shock surface (shown only when θ > θ_max)
    const bowGeo = new THREE.CylinderGeometry(2.1, 2.1, 3.2, 32, 1, true, Math.PI * 0.65, Math.PI * 0.7);
    bowGeo.rotateX(Math.PI / 2);
    bowGeo.rotateZ(Math.PI / 2);
    this.detachedArc = new THREE.Mesh(
      bowGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.detachedArc.position.set(1.5, 0, 0);
    this.scene.add(this.detachedArc);

    this.updateOptions(options);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.animate();
  }

  public updateOptions(opts: ObliqueShockSceneOptions): void {
    const thetaRad = (Math.max(0.1, Math.min(80, opts.deflectionDeg)) * Math.PI) / 180;
    const len = 4.6;
    const h = Math.min(3.0, Math.tan(thetaRad) * len);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(len, 0);
    shape.lineTo(len, h);
    shape.closePath();

    const nextGeo = new THREE.ExtrudeGeometry(shape, { depth: 3.0, bevelEnabled: false });
    nextGeo.translate(0, 0, -1.5);
    if (this.currentWedgeGeo) {
      this.currentWedgeGeo.dispose();
    }
    this.currentWedgeGeo = nextGeo;

    if (this.wedgeGroup.children.length === 0) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.72,
        roughness: 0.32,
      });
      this.wedgeGroup.add(new THREE.Mesh(nextGeo, mat));
    } else {
      (this.wedgeGroup.children[0] as THREE.Mesh).geometry = nextGeo;
    }

    this.shockPlane.visible = opts.attached && opts.shockAngleDeg !== null;
    this.shockEdge.visible = opts.attached && opts.shockAngleDeg !== null;
    this.detachedArc.visible = !opts.attached;

    if (opts.attached && opts.shockAngleDeg !== null) {
      const betaRad = (opts.shockAngleDeg * Math.PI) / 180;
      this.shockPlane.rotation.z = betaRad;
      this.shockEdge.rotation.z = betaRad;
      const strength = opts.pressureRatio !== null ? Math.min(1, (opts.pressureRatio - 1) / 10) : 0.3;
      this.shockMat.opacity = 0.22 + strength * 0.4;
    }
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
        if (Array.isArray(mat)) mat.forEach((m) => materials.add(m));
        else if (mat) materials.add(mat);
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
