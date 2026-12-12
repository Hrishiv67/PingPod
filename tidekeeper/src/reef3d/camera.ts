/**
 * The camera's director. Shots are named camera keys (composed per screen shape, the
 * Truck Tire Pros way); the director cuts to one, glides between two, or follows a
 * scrubbed path such as the dive. On top it adds the gentle drift of the swell and the
 * swing of a finger dragging the view, which springs back when let go. It also tells
 * the water whether the lens is above or below the surface.
 */
import * as THREE from "three";
import { FRAMES, loopView, mixViews, POSTER_ASPECT, posterRegime, resolve, sampleKeys, type CameraKey, type Frame, type Vec3, type View } from "./shots.ts";
import { clamp01, smootherstep } from "./motion.ts";
import { noise3 } from "./noise.ts";
import { SURFACE_Y, U } from "./materials.ts";
import type { Slot } from "./nursery.ts";
import { groundY } from "./seabed.ts";

const CENTER: Frame = { shift: 0, lift: 0, liftTall: 0, backTall: 1 };
/** the subject in the top part of a phone screen, with a sheet of UI underneath */
const TOP: Frame = { shift: 0, lift: 0, liftTall: 0.2, backTall: 1.1 };

const key = (cam: Vec3, tgt: Vec3, fov: number, frame: Frame = CENTER, tall?: CameraKey["tall"]): CameraKey => ({ t: 0, cam, tgt, fov, frame, tall });

export const SHOTS = {
  /** high over the bay, looking straight down through clear water at the nursery */
  above: key([-1.0, 17, 1.4], [0.3, 1.2, -1.6], 42, CENTER, { cam: [-1.0, 19, 1.4], tgt: [0.3, 1.2, -1.6], fov: 50 }),
  /** the coral trees */
  nursery: key([0.4, 1.75, 5.4], [0.2, 1.6, -1.4], 42, TOP),
  /** the whole reef, for the lobby and the Reef tab */
  reef: key([4.4, 3.5, 6.2], [-0.6, 0.7, -8.0], 48, TOP, { cam: [6.6, 2.7, -2.4], tgt: [-0.6, 0.9, -8.6], fov: 60 }),
  /** the restoration site, where grown corals are planted back out */
  outplant: key([-1.2, 1.75, -5.9], [-4.7, 0.3, -4.75], 50, TOP, { cam: [-1.0, 2.3, -6.0], tgt: [-4.7, 0.25, -4.8], fov: 60 }),
} satisfies Record<string, CameraKey>;
export type ShotName = keyof typeof SHOTS;

/**
 * A close shot of one fragment, from outside its tree and off to one side, so the trunk
 * falls away to the edge of the frame instead of standing right behind it. The smaller
 * the coral (growth 0 to 1), the closer the camera comes.
 */
export function coralShot(slot: Slot, frame: Frame = TOP, growth = 0.6): CameraKey {
  const out = new THREE.Vector3(slot.hang.x - slot.anchor.x, 0, slot.hang.z - slot.anchor.z);
  if (out.lengthSq() < 1e-6) out.set(0, 0, 1);
  out.normalize();
  // turn 55 degrees off the line from the trunk, whichever way faces the open water (+z)
  const a = out.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.95);
  const b = out.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.95);
  out.copy(a.z > b.z ? a : b);
  const h = slot.hang;
  const g = Math.min(1, Math.max(0, growth));
  const d = 0.36 + 0.4 * g, up = 0.07 + 0.09 * g;
  // aim a touch above the fragment, so its tag on the line is in the frame
  const cam: Vec3 = [h.x + out.x * d, h.y + up, h.z + out.z * d];
  return key(cam, [h.x, h.y + 0.012, h.z], 32, frame, { cam: [h.x + out.x * d * 1.3, h.y + up * 1.25, h.z + out.z * d * 1.3], tgt: [h.x, h.y, h.z], fov: 40 });
}

/** One colony on the restoration site, from the open-sand side, its tag in the frame. */
export function siteShot(p: { x: number; y: number; z: number }, growth = 0.7, frame: Frame = TOP): CameraKey {
  const g = Math.min(1, Math.max(0, growth));
  // from above and to one side, looking down into the thicket so its neighbours don't
  // stand in the way
  const d = 0.55 + 0.35 * g, up = 0.75 + 0.35 * g;
  const tgt: Vec3 = [p.x + 0.07, p.y + 0.06 + 0.06 * g, p.z + 0.05];
  return key([p.x + d * 0.62, p.y + up, p.z + d * 0.78], tgt, 40, frame, { cam: [p.x + d * 1.25, p.y + up * 1.7, p.z + d * 1.55], tgt, fov: 50 });
}

/**
 * The year on the restoration site, as one slow crane from high over the rubble down to
 * the edge of the thicket, placed by the caller at p (0 to 1) as the site fills.
 */
export const TIMELAPSE: CameraKey[] = [
  { ...key([-2.0, 5.4, -6.6], [-4.7, 0.2, -4.8], 48, TOP, { cam: [-1.8, 6.4, -6.8], tgt: [-4.7, 0.2, -4.8], fov: 58 }), t: 0 },
  { ...key([-1.5, 3.3, -6.3], [-4.7, 0.25, -4.8], 49, TOP, { cam: [-1.3, 4.0, -6.4], tgt: [-4.7, 0.25, -4.8], fov: 59 }), t: 0.5, ease: "pass" },
  { ...SHOTS.outplant, t: 1 },
];

export { CRUISE, CRUISE_SECONDS } from "./cruise.ts";

/**
 * The dive, as one path from 0 (high above the bay) to 1 (your coral): straight down
 * toward the water, swinging round as it drops through the surface, then level with the
 * trees and in to the one that's yours.
 */
export function diveKeys(mine: CameraKey): CameraKey[] {
  return [
    { ...SHOTS.above, t: 0 },
    { ...key([-5.2, 13, 3.2], [0.3, 1.2, -1.6], 42), t: 0.33, ease: "pass" },
    { ...key([-4.8, 7.6, 4.8], [0.2, 1.5, -1.5], 44), t: 0.48, ease: "pass" },
    { ...key([-2.6, 4.6, 6.0], [0.2, 1.6, -1.5], 44), t: 0.64, ease: "pass" },
    { ...SHOTS.nursery, t: 0.82, ease: "pass" },
    { ...mine, t: 1 },
  ];
}

type Target = CameraKey | (() => CameraKey);

export class Director {
  /** how much the swell rocks the camera (0 still) */
  sway = 1;
  /**
   * Free look: a drag turns the view right round the subject and it stays where it's
   * left (a new shot brings it back). Off, a drag only swings it a little and it springs
   * back when let go.
   */
  free = false;
  private zoom = 1;
  private zoomTo = 1;
  private settle = false;
  /** called once each time the lens goes down through the surface */
  onSplash: (() => void) | null = null;
  private clock = 0;
  private current: View | null = null;
  private from: View | null = null;
  private to: Target | null = null;
  private start = 0;
  private dur = 0;
  private path: CameraKey[] | null = null;
  private p = 0;
  /** the cruise's loop, and where on it the camera is */
  private loop: CameraKey[] | null = null;
  private loopP = 0;
  private yaw = 0;
  private pitch = 0;
  private vYaw = 0;
  private vPitch = 0;
  private held = false;
  private wasUnder = true;
  private size = new THREE.Vector2();
  private off = new THREE.Vector3();

  constructor(private camera: THREE.PerspectiveCamera, private renderer: THREE.WebGLRenderer) {}

  /** jump straight to a shot */
  cut(to: Target) {
    this.path = this.loop = null;
    this.to = to;
    this.from = null;
    this.dur = 0;
    this.yaw = this.pitch = this.vYaw = this.vPitch = 0;
    this.zoom = this.zoomTo = 1;
  }

  /** glide to a shot over `seconds` (any look-around eases back to the shot's own view) */
  move(to: Target, seconds = 2.4) {
    this.path = this.loop = null;
    this.from = this.current;
    this.to = to;
    this.start = this.clock;
    this.dur = this.from ? seconds : 0;
    this.settle = true;
    this.zoomTo = 1;
  }

  /** how far a drag has turned the view from the shot, for a new drag to carry on from */
  get offset() {
    return { yaw: this.yaw, pitch: this.pitch };
  }

  /** move in (under 1) or out (over 1) from the subject, in free look */
  zoomBy(k: number) {
    this.zoomTo = THREE.MathUtils.clamp(this.zoomTo * k, 0.4, 1.7);
  }

  /** follow a path of keys, placed at p (0 to 1) by the caller, e.g. from scroll */
  scrub(path: CameraKey[], p: number) {
    this.loop = null;
    this.path = path;
    this.p = clamp01(p);
  }

  /**
   * Fly round a closed loop of keys, placed at p (0 to 1, and round again) by the caller.
   * Coming from another shot, the camera eases onto the loop over `seconds` instead of
   * jumping to it.
   */
  cruise(loop: CameraKey[], p: number, seconds = 3.2) {
    if (this.loop !== loop) {
      this.path = null;
      this.to = null;
      this.from = this.current;
      this.start = this.clock;
      this.dur = this.from ? seconds : 0;
      this.loop = loop;
      this.settle = true;
      this.zoomTo = 1;
    }
    this.loopP = p;
  }

  /** a drag in progress: offsets in radians from the shot */
  swing(yaw: number, pitch: number) {
    this.held = true;
    this.settle = false;
    this.yaw = this.free ? yaw : THREE.MathUtils.clamp(yaw, -0.55, 0.55);
    this.pitch = THREE.MathUtils.clamp(pitch, this.free ? -0.5 : -0.22, this.free ? 0.38 : 0.22);
  }

  /** the finger lifted: spring back to the shot */
  letGo() {
    this.held = false;
  }

  /** hand the camera back (e.g. to the lab's orbit controls) */
  release() {
    this.path = this.loop = null;
    this.to = null;
    this.from = null;
    this.current = null;
    this.camera.clearViewOffset();
  }

  get active() {
    return !!(this.path || this.to || this.loop);
  }

  get moving() {
    return this.dur > 0 && this.clock - this.start < this.dur;
  }

  update(dt: number, t: number) {
    this.clock += dt;
    this.renderer.getSize(this.size);
    const w = this.size.x, h = this.size.y;
    if (w < 2 || h < 2) return;
    const aspect = w / h;
    const ref = POSTER_ASPECT[posterRegime(aspect)];

    let v: View;
    if (this.loop) {
      const on = loopView(this.loop, this.loopP, ref);
      v = this.from && this.dur > 0 ? mixViews(this.from, on, smootherstep(clamp01((this.clock - this.start) / this.dur))) : on;
    } else if (this.path) v = sampleKeys(this.path, this.p, ref);
    else if (this.to) {
      const target = resolve(typeof this.to === "function" ? this.to() : this.to, ref);
      v = this.from && this.dur > 0 ? mixViews(this.from, target, smootherstep(clamp01((this.clock - this.start) / this.dur))) : target;
    } else return;
    this.current = v;

    // the swing springs back (critically damped) once the finger lifts; in free look it
    // stays put until a new shot comes
    if (!this.held && dt > 0 && (!this.free || this.settle)) {
      const k = 30, c = 2 * Math.sqrt(k);
      this.vYaw += (-k * this.yaw - c * this.vYaw) * dt;
      this.vPitch += (-k * this.pitch - c * this.vPitch) * dt;
      this.yaw += this.vYaw * dt;
      this.pitch += this.vPitch * dt;
    } else if (this.held) this.vYaw = this.vPitch = 0;

    const cam = this.camera;
    const tgt = new THREE.Vector3(...v.tgt);
    this.off.set(...v.cam).sub(tgt);
    if (dt > 0) this.zoom += (this.zoomTo - this.zoom) * (1 - Math.exp(-dt * 6));
    if (Math.abs(this.zoom - 1) > 1e-4) this.off.multiplyScalar(this.zoom);
    const dist = this.off.length();
    if (this.yaw || this.pitch) {
      this.off.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), this.off).normalize();
      this.off.applyAxisAngle(right, this.pitch);
    }
    cam.position.copy(tgt).add(this.off);
    // looking around never takes the lens into the sand
    if (this.yaw || this.pitch || this.zoom !== 1) cam.position.y = Math.max(cam.position.y, groundY(cam.position.x, cam.position.z) + 0.18);
    // the swell: a slow drift, more of it near the surface
    if (this.sway > 0) {
      const a = this.sway * Math.min(0.08, 0.012 * dist) * (1 + 1.5 * Math.max(0, 1 - Math.abs(cam.position.y - SURFACE_Y) / 2.5));
      cam.position.x += (noise3(t * 0.13, 1.3, 0) - 0.5) * 2 * a;
      cam.position.y += (noise3(t * 0.11, 4.1, 0) - 0.5) * 1.4 * a;
      cam.position.z += (noise3(t * 0.12, 7.7, 0) - 0.5) * 2 * a;
      tgt.y += (noise3(t * 0.09, 9.9, 0) - 0.5) * 0.6 * a;
    }
    cam.lookAt(tgt);

    // compose for the poster's shape, then fill this screen the way object-fit: cover does
    let fov = v.fov, shiftPx: number, liftPx: number;
    if (aspect > ref) {
      fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(v.fov) / 2) * (ref / aspect)));
      shiftPx = v.shift * w;
      liftPx = v.lift * (aspect / ref) * h;
    } else {
      shiftPx = v.shift * (ref / aspect) * w;
      liftPx = v.lift * h;
    }
    cam.fov = fov;
    cam.aspect = aspect;
    cam.setViewOffset(w, h, -shiftPx, liftPx, w, h);

    const under = cam.position.y < SURFACE_Y;
    U.uUnder.value = under ? 1 : 0;
    if (under && !this.wasUnder) this.onSplash?.();
    this.wasUnder = under;
  }
}

export { FRAMES };
