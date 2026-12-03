/**
 * One WebGL renderer for the whole page. Its canvas moves into whichever view is on
 * screen; it only draws while that view is visible and the tab is in front, and it
 * caps pixel density the way the Truck Tire Pros stage does (1.25 on small screens).
 */
import * as THREE from "three";
import { createWorld, type World } from "./world.ts";
import { U } from "./materials.ts";
import { Director } from "./camera.ts";

export type FrameFn = (dt: number, t: number) => void;

export function canRunLive() {
  if (typeof window === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return false;
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl2");
  } catch {
    return false;
  }
}

export class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.03, 160);
  readonly world: World;
  readonly director: Director;
  readonly small: boolean;
  private frameFns = new Set<FrameFn>();
  private host: HTMLElement | null = null;
  private ro: ResizeObserver | null = null;
  private io: IntersectionObserver | null = null;
  private raf = 0;
  private last = 0;
  private visible = false;
  /** frozen time for posters and tests; null runs live */
  fixedTime: number | null = null;
  timeScale = 1;
  private simTime = 0;

  constructor() {
    this.small = Math.min(window.innerWidth, window.innerHeight) < 700;
    const canvas = document.createElement("canvas");
    canvas.className = "reef-canvas";
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.small ? 1.25 : 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.world = createWorld(this.renderer, { small: this.small });
    this.director = new Director(this.camera, this.renderer);
    this.director.onSplash = () => this.world.splash(this.time);
    document.addEventListener("visibilitychange", this.kick);
  }

  get canvas() {
    return this.renderer.domElement;
  }

  attach(host: HTMLElement) {
    if (this.host === host) return;
    this.detach();
    this.host = host;
    host.appendChild(this.canvas);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.io = new IntersectionObserver((e) => {
      this.visible = e.some((x) => x.isIntersecting);
      this.kick();
    });
    this.io.observe(host);
    this.resize();
    this.visible = true;
    this.kick();
  }

  detach() {
    this.ro?.disconnect();
    this.io?.disconnect();
    this.ro = this.io = null;
    if (this.host && this.canvas.parentElement === this.host) this.host.removeChild(this.canvas);
    this.host = null;
    this.visible = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  resize() {
    if (!this.host) return;
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderOnce();
  }

  onFrame(fn: FrameFn) {
    this.frameFns.add(fn);
    return () => this.frameFns.delete(fn);
  }

  private kick = () => {
    if (!this.raf && this.visible && !document.hidden && this.host) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  };

  private tick = (now: number) => {
    this.raf = 0;
    if (!this.visible || document.hidden || !this.host) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.simTime += dt * this.timeScale;
    this.step(dt);
    this.raf = requestAnimationFrame(this.tick);
  };

  private step(dt: number) {
    const t = this.fixedTime ?? this.simTime;
    this.world.update(t, this.fixedTime === null ? dt * this.timeScale : 0);
    if (this.director.active) this.director.update(dt, t);
    for (const fn of this.frameFns) fn(dt, t);
    this.renderer.render(this.world.scene, this.camera);
  }

  /** Draw a single frame now (posters, reduced motion, after a resize). */
  renderOnce() {
    this.step(0);
  }

  get time() {
    return this.fixedTime ?? this.simTime;
  }

  info() {
    const i = this.renderer.info;
    return { calls: i.render.calls, triangles: i.render.triangles, programs: i.programs?.length ?? 0, under: U.uUnder.value };
  }
}

let shared: Engine | null = null;
export function getEngine() {
  if (!shared) shared = new Engine();
  return shared;
}
export function peekEngine() {
  return shared;
}
