/**
 * Schools: each follows a slow closed loop through the reef; every fish keeps its own
 * place in the formation, lags into turns and wanders a little. A tap sends nearby fish
 * darting away; they drift back into place. A school that has just been brought back
 * swims in from the blue instead of appearing.
 */
import * as THREE from "three";
import { fishMesh, type Species } from "./fish.ts";
import { rng, range, smootherstep, damp } from "../motion.ts";
import { noise3 } from "../noise.ts";

export type Path = (t: number, out: THREE.Vector3) => THREE.Vector3;

/** A loop around a point: rx, rz across, ry up and down twice per lap. */
export const loop = (cx: number, cy: number, cz: number, rx: number, rz: number, ry: number, period: number, phase = 0, dir = 1): Path => (t, out) => {
  const a = dir * (t / period) * Math.PI * 2 + phase;
  return out.set(cx + Math.sin(a) * rx, cy + Math.sin(2 * a + phase) * ry, cz + Math.cos(a) * rz);
};

export interface SchoolDef {
  species: Species;
  count: number;
  size: [number, number];
  /** how loosely the fish spread around the leader, metres (right, up, back) */
  spread: [number, number, number];
  path: Path;
  /** life level at which this school shows up (0: always there) */
  level: number;
  /** how tightly fish hold their place (higher is snappier) */
  hold?: number;
  wander?: number;
  /** a ball (bait fish) rather than a stream */
  ball?: boolean;
  /** where it swims in from when it first arrives */
  entry?: [number, number, number];
}

interface Fish {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  off: THREE.Vector3;
  fwd: THREE.Vector3;
  kick: THREE.Vector3;
  size: number;
  seed: number;
  beat: number;
  panic: number;
}

const UP = new THREE.Vector3(0, 1, 0);
const along = new THREE.Vector3();

export function createSchool(def: SchoolDef, small: boolean, seed: number) {
  const r = rng(seed);
  const count = small && def.count > 60 ? Math.round(def.count * 0.6) : def.count;
  const { mesh, inst } = fishMesh(def.species, count, small);
  const fish: Fish[] = [];
  const start = def.path(0, new THREE.Vector3());
  for (let i = 0; i < count; i++) {
    let off: THREE.Vector3;
    if (def.ball) {
      // a hollow, slowly turning ball
      const z = r() * 2 - 1, a = r() * Math.PI * 2, k = Math.sqrt(1 - z * z), rad = range(r, 0.65, 1);
      off = new THREE.Vector3(Math.cos(a) * k * def.spread[0] * rad, z * def.spread[1] * rad, Math.sin(a) * k * def.spread[2] * rad);
    } else {
      off = new THREE.Vector3(range(r, -1, 1) * def.spread[0], range(r, -1, 1) * def.spread[1], range(r, 0, 1) * def.spread[2]);
    }
    fish.push({
      pos: start.clone().add(off),
      vel: new THREE.Vector3(),
      off,
      fwd: new THREE.Vector3(0, 0, 1),
      kick: new THREE.Vector3(),
      size: range(r, def.size[0], def.size[1]),
      seed: r(),
      beat: range(r, 2.2, 3.4),
      panic: 0,
    });
  }
  // how many of the school are here (the reef fills in as the week goes on)
  let here = count;
  mesh.count = here;
  let arrivedAt: number | null = def.level === 0 ? -1e9 : null;
  let shown = def.level === 0;
  const lead = new THREE.Vector3(), ahead = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const target = new THREE.Vector3(), want = new THREE.Vector3(), entry = new THREE.Vector3(...(def.entry ?? [0, 4, -30]));
  const m = new THREE.Matrix4(), basis = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), xa = new THREE.Vector3(), ya = new THREE.Vector3();
  const hold = def.hold ?? 1.6, wander = def.wander ?? 0.25;
  mesh.visible = shown;

  const place = (t: number, dt: number) => {
    def.path(t, lead);
    def.path(t + 0.6, ahead);
    fwd.subVectors(ahead, lead).normalize();
    right.crossVectors(UP, fwd).normalize();
    up.crossVectors(fwd, right);
    const arrive = arrivedAt === null ? 0 : smootherstep(Math.min(1, (t - arrivedAt) / 9));
    for (let i = 0; i < fish.length; i++) {
      const f = fish[i];
      if (def.ball) {
        // the ball turns slowly about the vertical
        const a = t * 0.35 + f.seed * 0.2;
        const c = Math.cos(a), s = Math.sin(a);
        target.set(f.off.x * c - f.off.z * s, f.off.y, f.off.x * s + f.off.z * c).add(lead);
      } else {
        target.copy(lead).addScaledVector(right, f.off.x).addScaledVector(up, f.off.y).addScaledVector(fwd, -f.off.z);
      }
      const w = t * 0.25 + f.seed * 50;
      target.x += (noise3(w, f.seed * 9, 0) - 0.5) * 2 * wander;
      target.y += (noise3(w, f.seed * 9, 4) - 0.5) * 1.2 * wander;
      target.z += (noise3(w, f.seed * 9, 8) - 0.5) * 2 * wander;
      if (arrive < 1) target.lerp(entry, 1 - arrive);
      want.subVectors(target, f.pos).multiplyScalar(hold);
      const sp = want.length(), max = 1.6 + f.panic * 3;
      if (sp > max) want.multiplyScalar(max / sp);
      f.vel.x = damp(f.vel.x, want.x, 2.2, dt);
      f.vel.y = damp(f.vel.y, want.y, 2.2, dt);
      f.vel.z = damp(f.vel.z, want.z, 2.2, dt);
      f.pos.addScaledVector(f.vel, dt).addScaledVector(f.kick, dt);
      f.kick.multiplyScalar(Math.exp(-dt * 1.8));
      f.panic *= Math.exp(-dt * 0.9);
      // face where it is going; keep facing the school's way when hanging still
      xa.copy(f.vel).add(f.kick);
      if (xa.lengthSq() < 0.0004) xa.copy(fwd);
      xa.normalize();
      xa.y = THREE.MathUtils.clamp(xa.y, -0.5, 0.5);
      xa.normalize();
      f.fwd.lerp(xa, 1 - Math.exp(-dt * 5)).normalize();
      ya.crossVectors(UP, f.fwd).normalize();
      basis.makeBasis(ya, sc.crossVectors(f.fwd, ya), f.fwd);
      q.setFromRotationMatrix(basis);
      m.compose(f.pos, q, sc.setScalar(f.size));
      mesh.setMatrixAt(i, m);
      const speed = f.vel.length() + f.kick.length();
      inst.setXYZ(i, f.seed, f.beat * (0.8 + speed * 0.9), Math.min(1, f.panic));
    }
    mesh.instanceMatrix.needsUpdate = true;
    inst.needsUpdate = true;
  };
  // settle everyone into formation before the first frame
  for (let k = 0; k < 60; k++) place(k * 0.05 - 3, 0.05);

  return {
    mesh,
    def,
    get shown() {
      return shown;
    },
    update(dt: number, t: number) {
      if (!shown) return;
      place(t, Math.min(dt, 0.05));
    },
    /** bring this school onto the reef; it swims in from `entry` unless `now` */
    show(t: number, now = false) {
      if (shown) return;
      shown = true;
      mesh.visible = true;
      arrivedAt = now ? -1e9 : t;
      if (!now) for (const f of fish) f.pos.copy(entry).add(f.off);
    },
    /**
     * Have this share (0 to 1) of the school here. Newcomers swim in from the school's
     * entry point, quickly, as if they had heard about the place.
     */
    setShare(share: number, now = false) {
      const want = Math.max(0, Math.min(count, Math.round(count * share)));
      if (want > here && !now) {
        for (let i = here; i < want; i++) {
          const f = fish[i];
          f.pos.copy(entry).add(f.off);
          f.vel.set(0, 0, 0);
          f.panic = 0.7;
        }
      }
      here = want;
      mesh.count = here;
    },
    get here() {
      return here;
    },
    hide() {
      shown = false;
      mesh.visible = false;
      arrivedAt = null;
    },
    scatter(p: THREE.Vector3, radius: number) {
      if (!shown) return 0;
      let n = 0;
      for (const f of fish.slice(0, here)) {
        const d = f.pos.distanceTo(p);
        if (d > radius) continue;
        const k = 1 - d / radius;
        const away = f.pos.clone().sub(p).normalize();
        away.y = Math.abs(away.y) * 0.4 + 0.1;
        f.kick.addScaledVector(away.normalize(), 3.5 * k + 0.6);
        f.panic = Math.min(1, f.panic + k);
        n++;
      }
      return n;
    },
    /**
     * The nearest of the school a pointer's ray passes close to: how far along the ray,
     * or null. `reach` is how wide a finger is, as a slope (0.03 is about 2 degrees).
     */
    hit(ray: THREE.Ray, reach: number) {
      if (!shown || !mesh.visible) return null;
      let best: number | null = null;
      for (let i = 0; i < here; i++) {
        const f = fish[i];
        const d = along.subVectors(f.pos, ray.origin).dot(ray.direction);
        if (d <= 0.1) continue;
        const r = Math.max(f.size * 1.3, d * reach);
        if (ray.distanceSqToPoint(f.pos) < r * r && (best === null || d < best)) best = d;
      }
      return best;
    },
    nearest(p: THREE.Vector3) {
      let best = Infinity;
      for (const f of fish.slice(0, here)) best = Math.min(best, f.pos.distanceTo(p));
      return best;
    },
    centre(out: THREE.Vector3) {
      out.set(0, 0, 0);
      const n = Math.max(1, here);
      for (const f of fish.slice(0, n)) out.add(f.pos);
      return out.multiplyScalar(1 / n);
    },
  };
}
export type School = ReturnType<typeof createSchool>;
