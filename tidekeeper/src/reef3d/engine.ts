/**
 * One WebGL renderer for the whole page. Its canvas moves into whichever view is on
 * screen; it only draws while that view is visible and the tab is in front, and it
 * caps pixel density the way the Truck Tire Pros stage does (1.25 on small screens).
 *
 * It is built in the background (loadEngine): the bay goes together in slices so the
 * page keeps answering, every shader is compiled before the first frame (including the
 * turtle's and the ray's, so they arrive without a stutter), and the canvas fades in over
 * the painted water. While it runs it watches its own frame rate and lowers the
 * resolution a step when a screen can't keep up, and raises it again when it can.
 */
import * as THREE from "three";
import { createWorld, type World } from "./world.ts";
import { U } from "./materials.ts";
import { Director } from "./camera.ts";
import { slicer } from "./slices.ts";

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
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.03, 160);
  readonly director: Director;
  private frameFns = new Set<FrameFn>();
  private host: HTMLElement | null = null;
  private ro: ResizeObserver | null = null;
  private io: IntersectionObserver | null = null;
  private raf = 0;
  private last = 0;
  private visible = false;
  /** the studio puts a frame's reef to sleep while that frame is off screen */
  private asleep = false;
  /** frozen time for posters and tests; null runs live */
  fixedTime: number | null = null;
  timeScale = 1;
  private simTime = 0;

  /** the sharpest this screen gets, and where the frame-rate watch has it now */
  private maxRatio: number;
  private ratio: number;
  private slow = 0;
  private quickSince = 0;
  private lastDrop = -1e9;
  private frames = 0;

  private constructor(
    readonly renderer: THREE.WebGLRenderer,
    readonly world: World,
    readonly small: boolean,
  ) {
    this.maxRatio = Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5);
    this.ratio = this.maxRatio;
    this.director = new Director(this.camera, this.renderer);
    this.director.onSplash = () => this.world.splash(this.time);
    document.addEventListener("visibilitychange", this.kick);
  }

  /** Build the bay in slices and compile everything, then hand back a ready engine. */
  static async create(): Promise<Engine> {
    const small = Math.min(window.innerWidth, window.innerHeight) < 700;
    const canvas = document.createElement("canvas");
    canvas.className = "reef-canvas";
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const pause = slicer();
    performance.mark("reef:start");
    const world = await createWorld(renderer, { small }, pause);
    performance.mark("reef:built");
    const engine = new Engine(renderer, world, small);
    await engine.warm(pause);
    performance.mark("reef:compiled");
    return engine;
  }

  /**
   * Compile every material now, hidden ones too (the turtle, the ray, the spawning, the
   * nursery's corals), so nothing has to compile in the middle of the moment it appears.
   * Browsers that compile in parallel do it off the main thread.
   */
  private async warm(pause: () => Promise<void>) {
    const scene = this.world.scene;
    this.world.setCorals([{ tag: 0, seed: 1, growth: 0.5 }]);
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    this.camera.position.set(0, 3, 8);
    this.camera.lookAt(0, 1, -2);
    try {
      await this.renderer.compileAsync(scene, this.camera);
    } catch {
      // older browsers: the first frame compiles instead
    }
    for (const o of hidden) o.visible = false;
    await pause();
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
    // the first frame is drawn: fade the reef in over the painted water
    requestAnimationFrame(() => this.canvas.classList.add("is-on"));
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
    if (!this.raf && this.visible && !this.asleep && !document.hidden && this.host) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  };

  private tick = (now: number) => {
    this.raf = 0;
    if (!this.visible || this.asleep || document.hidden || !this.host) return;
    const ms = now - this.last;
    const dt = Math.min(0.1, ms / 1000);
    this.last = now;
    this.simTime += dt * this.timeScale;
    this.pace(ms, now);
    this.step(dt);
    this.raf = requestAnimationFrame(this.tick);
  };

  /**
   * Keep it smooth: if frames keep taking longer than ~45 a second allows, draw fewer
   * pixels (a step at a time, down to three quarters of the screen's own); once it has
   * run quick for a while, try a step sharper. A step down holds for ten seconds.
   */
  private pace(ms: number, now: number) {
    if (++this.frames < 30 || ms > 250) return; // the first frames and wake-ups don't count
    if (ms > 22) this.slow = Math.min(60, this.slow + 1);
    else this.slow = Math.max(0, this.slow - 0.5);
    if (ms < 18) this.quickSince ||= now;
    else this.quickSince = 0;
    const floor = Math.min(0.75, this.maxRatio);
    if (this.slow >= 24 && this.ratio > floor) {
      this.setRatio(Math.max(floor, this.ratio - 0.2), now);
      this.slow = 0;
    } else if (this.quickSince && now - this.quickSince > 6000 && now - this.lastDrop > 10000 && this.ratio < this.maxRatio) {
      this.ratio = Math.min(this.maxRatio, this.ratio + 0.1);
      this.renderer.setPixelRatio(this.ratio);
      this.resize();
      this.quickSince = now;
    }
  }

  private setRatio(r: number, now: number) {
    this.ratio = r;
    this.lastDrop = now;
    this.renderer.setPixelRatio(r);
    this.resize();
  }

  private step(dt: number) {
    const t = this.fixedTime ?? this.simTime;
    this.world.update(t, this.fixedTime === null ? dt * this.timeScale : 0);
    if (this.director.active) this.director.update(dt, t);
    for (const fn of this.frameFns) fn(dt, t);
    this.renderer.render(this.world.scene, this.camera);
  }

  /** Stop drawing (a studio frame that's out of shot), or start again. */
  sleep(on: boolean) {
    this.asleep = on;
    if (on) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    } else this.kick();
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

let loading: Promise<Engine> | null = null;
let ready: Engine | null = null;

/** The page's engine, built once in the background; call it early to get a head start. */
export function loadEngine(): Promise<Engine> {
  loading ??= Engine.create().then((e) => (ready = e));
  return loading;
}

/** The engine, once loadEngine has finished (the lab and dev scripts use this). */
export function getEngine(): Engine {
  if (!ready) throw new Error("The reef is still loading: await loadEngine() first.");
  return ready;
}
export function peekEngine() {
  return ready;
}
