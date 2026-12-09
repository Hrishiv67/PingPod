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
 *
 * Inside the studio's frames it works to a fixed budget instead: the studio says how big
 * the screen is drawn on its stage and how sharp this computer can afford, the reef draws
 * just that many pixels, and the size never pumps during a take.
 */
import * as THREE from "three";
import { createWorld, type World } from "./world.ts";
import { U } from "./materials.ts";
import { Director } from "./camera.ts";
import { slicer } from "./slices.ts";
import { sceneMode } from "./support.ts";
import { embed } from "../lib/mode.ts";
import { parentPerf, parentScale, readTier, tierChecked } from "../studio/perf.ts";

export type FrameFn = (dt: number, t: number) => void;

export function canRunLive() {
  return sceneMode() === "live";
}

/**
 * MSAA in the studio's frames. Measured on the lobby screen in the studio, it adds about
 * half again to a frame's draw time, but at the ratios a stage usually draws (0.7 to 0.9)
 * the nursery trees' thin arms stair-step without it, so it stays on there; a screen drawn
 * at 0.9 and up has the most pixels to pay for and the least to gain, and does without.
 */
const AA_BELOW = 0.9;

/** in the studio, how sharp a frame's reef draws: its size on screen, times the tier */
function studioRatio(scale: number, cap: number, drop: number) {
  const dpr = window.devicePixelRatio || 1;
  return Math.max(0.25, cap * Math.min(1, dpr * scale) * drop);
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
  private wokeAt = -1e9;
  /** frames left whose step is held to one frame's worth, after a wake */
  private settle = 0;
  private lost = false;
  private drawn = false;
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

  /** the studio's word: how big this frame is drawn, and the quality tier */
  private scale: number;
  private cap: number;
  /** a studio frame steps down once at most, and only if the tier hasn't been checked */
  private checked = tierChecked();
  private drop = 1;
  private dropDue = false;
  private avgMs = 16;
  private slowSince = 0;
  private perf = embed ? parentPerf() : null;
  /** the canvas size last set, so a resize to the same size doesn't clear it */
  private sized = { w: 0, h: 0, ratio: 0 };

  private constructor(
    readonly renderer: THREE.WebGLRenderer,
    readonly world: World,
    readonly small: boolean,
    look: { scale: number; cap: number },
  ) {
    this.scale = look.scale;
    this.cap = look.cap;
    this.maxRatio = embed ? studioRatio(this.scale, this.cap, 1) : Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5);
    this.ratio = this.maxRatio;
    this.director = new Director(this.camera, this.renderer);
    this.director.onSplash = () => this.world.splash(this.time);
    document.addEventListener("visibilitychange", this.kick);
    if (embed) window.addEventListener("message", this.onMessage);
    // three restores its own state on a new context; this rebuilds the picture
    this.canvas.addEventListener("webglcontextlost", this.onLost);
    this.canvas.addEventListener("webglcontextrestored", this.onRestored);
  }

  /** Build the bay in slices and compile everything, then hand back a ready engine. */
  static async create(): Promise<Engine> {
    const small = Math.min(window.innerWidth, window.innerHeight) < 700;
    const look = { scale: (embed && parentScale(embed)) || 1, cap: embed ? readTier() : 1 };
    const ratio = embed ? studioRatio(look.scale, look.cap, 1) : Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5);
    const canvas = document.createElement("canvas");
    canvas.className = "reef-canvas";
    const antialias = !embed || ratio < AA_BELOW;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias, powerPreference: "high-performance", preserveDrawingBuffer: false });
    renderer.setPixelRatio(ratio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const pause = slicer();
    performance.mark("reef:start");
    const world = await createWorld(renderer, { small }, pause);
    performance.mark("reef:built");
    const engine = new Engine(renderer, world, small, look);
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
    if (!this.resize()) this.draw();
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

  /**
   * Fit the canvas to its box. Only a real change touches it, since setting a canvas's size
   * clears it; the new size is drawn at once, asleep or not, so it never shows empty.
   * `asked`: the studio changed the size on purpose (its window, or the tier).
   */
  resize(asked = false) {
    if (!this.host) return false;
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    const was = this.sized;
    if (w === was.w && h === was.h && this.ratio === was.ratio) return false;
    const before = [this.canvas.width, this.canvas.height];
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (was.w && !asked && this.perf && (embed === "phone" || embed === "tv") && (this.canvas.width !== before[0] || this.canvas.height !== before[1])) this.perf.resizes[embed]++;
    this.sized = { w, h, ratio: this.ratio };
    this.draw();
    return true;
  }

  onFrame(fn: FrameFn) {
    this.frameFns.add(fn);
    return () => this.frameFns.delete(fn);
  }

  private kick = () => {
    if (!this.raf && this.visible && !this.asleep && !this.lost && !document.hidden && this.host) {
      this.last = performance.now();
      this.settle = 3;
      this.raf = requestAnimationFrame(this.tick);
    }
  };

  private tick = (now: number) => {
    this.raf = 0;
    if (!this.visible || this.asleep || this.lost || document.hidden || !this.host) return;
    const ms = now - this.last;
    let dt = Math.max(0, Math.min(0.1, ms / 1000));
    this.last = now;
    // just woken (or the tab came back): the first steps are held to a frame's worth, so
    // nothing leaps forward while the first frames find their feet
    if (this.settle > 0) {
      this.settle--;
      dt = Math.min(dt, 1 / 60);
    } else this.pace(ms, now);
    this.simTime += dt * this.timeScale;
    this.step(dt);
    if (this.perf && (embed === "phone" || embed === "tv")) this.perf.frames[embed]++;
    this.raf = requestAnimationFrame(this.tick);
  };

  /**
   * Keep it smooth: if frames keep taking longer than ~45 a second allows, draw fewer
   * pixels (a step at a time, down to three quarters of the screen's own); once it has
   * run quick for a while, try a step sharper. A step down holds for ten seconds.
   */
  private pace(ms: number, now: number) {
    if (++this.frames < 30 || ms > 250) return; // the first frames and wake-ups don't count
    if (embed) return this.paceStudio(ms, now);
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
      this.resize();
      this.quickSince = now;
    }
  }

  private setRatio(r: number, now: number) {
    this.ratio = r;
    this.lastDrop = now;
    this.resize();
  }

  /**
   * In the studio the size holds for the whole take: never a step up, and a step down only
   * once, after three seconds under 40 a second, and only if "Check this computer" hasn't
   * set the tier. It waits for the frame to go out of shot, so nobody sees it change.
   */
  private paceStudio(ms: number, now: number) {
    if (this.checked || this.drop < 1 || this.dropDue) return;
    this.avgMs += (ms - this.avgMs) * 0.1;
    if (this.avgMs <= 25) this.slowSince = 0;
    else if (!this.slowSince) this.slowSince = now;
    else if (now - this.slowSince > 3000) this.dropDue = true;
  }

  /** the studio's word on size and tier */
  private onMessage = (e: MessageEvent) => {
    if (e.origin !== window.location.origin || e.source !== window.parent) return;
    const d = e.data as { tk?: string; value?: unknown; cap?: unknown } | null;
    if (d?.tk === "scale" && typeof d.value === "number" && d.value > 0) this.scale = d.value;
    else if (d?.tk === "quality" && typeof d.cap === "number" && d.cap > 0) {
      this.cap = d.cap;
      this.checked = true;
      this.drop = 1;
      this.dropDue = false;
    } else return;
    this.restudy(true);
  };

  private restudy(asked: boolean) {
    const r = studioRatio(this.scale, this.cap, this.drop);
    if (Math.abs(r - this.ratio) < 0.005) return;
    this.maxRatio = this.ratio = r;
    this.resize(asked);
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  };

  private onRestored = () => {
    this.lost = false;
    this.sized = { w: 0, h: 0, ratio: 0 };
    this.resize(true);
    void this.renderer.compileAsync(this.world.scene, this.camera).catch(() => {});
    this.kick();
  };

  private step(dt: number) {
    const t = this.fixedTime ?? this.simTime;
    this.world.update(t, this.fixedTime === null ? dt * this.timeScale : 0);
    if (this.director.active) this.director.update(dt, t);
    for (const fn of this.frameFns) fn(dt, t);
    if (this.lost) return;
    this.renderer.render(this.world.scene, this.camera);
    if (!this.drawn) {
      this.drawn = true;
      // the studio holds its Record button until each screen has drawn
      if (embed) (window as unknown as { __tkDrawn?: boolean }).__tkDrawn = true;
    }
  }

  private draw() {
    this.step(0);
  }

  /** Stop drawing (a studio frame that's out of shot), or start again. The canvas keeps its last frame. */
  sleep(on: boolean) {
    if (on === this.asleep) return;
    this.asleep = on;
    if (on) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      if (this.dropDue) {
        this.dropDue = false;
        this.drop = 0.85;
        this.restudy(false);
      }
    } else {
      this.wokeAt = performance.now();
      this.kick();
    }
  }

  /** asleep, or only just woken: a new shot cuts instead of gliding from where it slept */
  get waking() {
    return this.asleep || performance.now() - this.wokeAt < 500;
  }

  /** Draw a single frame now (posters, reduced motion, a new shot). Asleep, it waits for the wake. */
  renderOnce() {
    if (this.asleep && this.drawn) return;
    this.draw();
  }

  get time() {
    return this.fixedTime ?? this.simTime;
  }

  info() {
    const i = this.renderer.info;
    return { calls: i.render.calls, triangles: i.render.triangles, programs: i.programs?.length ?? 0, under: U.uUnder.value, ratio: this.ratio, aa: this.renderer.getContextAttributes()?.antialias };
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
