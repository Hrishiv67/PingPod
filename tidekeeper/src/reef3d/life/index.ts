/**
 * Everything that swims. A few residents are always there (chromis over the rocks,
 * sergeant majors around the nursery, yellowtail snapper overhead, a ball of
 * silversides). As the resort's guests do good things, the reef earns back the rest,
 * in order: blue tang, parrotfish, a hawksbill turtle, a spotted eagle ray, and at last
 * a night when the corals spawn.
 */
import * as THREE from "three";
import { createSchool, loop, type Path, type School, type SchoolDef } from "./schools.ts";
import { createTurtle } from "./turtle.ts";
import { createRay } from "./ray.ts";
import { EEL_COLONIES, makeGardenEels } from "./eels.ts";
import { groundY } from "../seabed.ts";
import { rng, range, smootherstep } from "../motion.ts";
import { U } from "../materials.ts";

export const LIFE_STEPS = ["tang", "parrot", "turtle", "ray", "spawning"] as const;
export type LifeStep = (typeof LIFE_STEPS)[number];
export type { SwimmerId as Swimmer } from "../shot.ts";
import type { SwimmerId as Swimmer } from "../shot.ts";

/** what a pointer found among the living */
export interface LifeHit {
  id: Swimmer | "eels";
  /** how far along the pointer's ray */
  along: number;
  /** which school, for following that one */
  school?: number;
}

const SCHOOLS: SchoolDef[] = [
  { species: "chromis", count: 18, size: [0.08, 0.11], spread: [0.9, 0.4, 0.9], path: loop(2.6, 2.1, -9.0, 0.6, 0.5, 0.15, 14), level: 0, hold: 1.1, wander: 0.45 },
  { species: "chromis", count: 16, size: [0.08, 0.11], spread: [0.8, 0.4, 0.9], path: loop(-5.4, 2.3, -9.3, 0.7, 0.5, 0.2, 16, 1), level: 0, hold: 1.1, wander: 0.45 },
  { species: "chromis", count: 14, size: [0.08, 0.11], spread: [0.8, 0.4, 0.8], path: loop(6.4, 1.9, -8.3, 0.6, 0.6, 0.15, 13, 2), level: 0, hold: 1.1, wander: 0.45 },
  { species: "chromis", count: 10, size: [0.08, 0.1], spread: [0.6, 0.3, 0.6], path: loop(-4.7, 1.0, -4.6, 0.5, 0.4, 0.1, 12, 3), level: 0, hold: 1.1, wander: 0.35 },
  { species: "sergeant", count: 10, size: [0.13, 0.18], spread: [0.7, 0.35, 1.3], path: loop(0.3, 1.5, -1.6, 4.4, 3.2, 0.25, 42), level: 0, wander: 0.3 },
  { species: "yellowtail", count: 14, size: [0.26, 0.33], spread: [1.3, 0.5, 2.2], path: loop(0, 3.9, -5.5, 8.5, 3.6, 0.4, 56, 2, -1), level: 0, wander: 0.35 },
  { species: "silverside", count: 280, size: [0.05, 0.07], spread: [1.3, 0.8, 1.3], path: loop(6.8, 3.0, -2.6, 1.0, 0.9, 0.25, 34), level: 0, ball: true, hold: 2.4, wander: 0.12 },
  { species: "tang", count: 26, size: [0.18, 0.24], spread: [1.6, 0.45, 2.6], path: loop(0, 1.9, -7.8, 9.5, 2.2, 0.35, 70, 0.4), level: 1, wander: 0.3, entry: [-26, 3, -12] },
  ...[
    [-8.5, -7.2], [-3.5, -9.4], [4.2, -8.0], [8.8, -6.0], [-1.0, -8.3],
  ].map(([x, z], i): SchoolDef => ({
    species: "parrot", count: 1, size: [0.32, 0.42], spread: [0, 0, 0], path: loop(x, 1.45 + (i % 2) * 0.2, z, 1.6, 1.1, 0.15, 24 + i * 4, i * 1.7, i % 2 ? 1 : -1), level: 2, wander: 0.2, entry: [x * 2.5, 2.5, -24],
  })),
];

/**
 * Fish that make the restoration site home as it fills: juvenile blue chromis hovering
 * over the young staghorn and diving into it, and a few bicolor damsels guarding patches.
 */
const THICKET: SchoolDef[] = [
  { species: "chromis", count: 16, size: [0.05, 0.07], spread: [0.5, 0.25, 0.5], path: loop(-4.4, 0.75, -4.6, 0.35, 0.3, 0.1, 18), level: 0, hold: 1.4, wander: 0.3, entry: [-4.4, 2.4, -7.5] },
  { species: "chromis", count: 14, size: [0.05, 0.07], spread: [0.45, 0.22, 0.45], path: loop(-5.7, 0.7, -5.3, 0.3, 0.3, 0.1, 15, 2), level: 0, hold: 1.4, wander: 0.3, entry: [-6.5, 2.2, -8] },
  { species: "chromis", count: 12, size: [0.05, 0.07], spread: [0.45, 0.2, 0.4], path: loop(-3.3, 0.65, -4.2, 0.3, 0.25, 0.08, 16, 4), level: 0, hold: 1.4, wander: 0.3, entry: [-2.5, 2.2, -7.5] },
  { species: "sergeant", count: 6, size: [0.08, 0.1], spread: [0.6, 0.15, 0.6], path: loop(-4.9, 0.5, -5.0, 0.8, 0.5, 0.05, 30, 1), level: 0, hold: 1.2, wander: 0.4, entry: [-5, 2, -8] },
];

const TURTLE_PATH: Path = loop(0.3, 2.85, -5.0, 8.0, 6.0, 0.45, 84, 0.6);
const RAY_PATH: Path = loop(0, 3.3, -2.2, 10, 5.6, 0.55, 62, 1.9, -1);

/** Corals spawning: pink and white bundles drifting up from every colony at once. */
function makeSpawn(origins: THREE.Vector3[], count: number) {
  const r = rng(77);
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const o = origins[Math.floor(r() * origins.length)];
    pos.set([o.x + range(r, -0.25, 0.25), o.y + range(r, -0.1, 0.2), o.z + range(r, -0.25, 0.25)], i * 3);
    seed[i] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const strength = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uSpawn: strength, uSurfaceY: U.uSurfaceY },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime; uniform float uSpawn; uniform float uSurfaceY;
      attribute float aSeed;
      varying float vA; varying float vS;
      void main() {
        float life = fract(uTime * (0.035 + aSeed * 0.03) + aSeed * 7.0);
        vec3 p = position;
        p.y += life * (uSurfaceY - p.y);
        p.x += sin(uTime * 0.6 + aSeed * 40.0) * 0.25 * life;
        p.z += cos(uTime * 0.5 + aSeed * 30.0) * 0.25 * life;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vA = uSpawn * smoothstep(0.0, 0.08, life) * (1.0 - smoothstep(0.75, 1.0, life)) * smoothstep(0.2, 0.8, d);
        vS = aSeed;
        gl_PointSize = (2.0 + aSeed * 2.5) * 24.0 / max(d, 0.3);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; varying float vS;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.1, d) * vA;
        vec3 col = mix(vec3(1.0, 0.62, 0.72), vec3(1.0, 0.9, 0.86), step(0.55, vS));
        gl_FragColor = vec4(col * a, a);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 7;
  pts.visible = false;
  return { pts, strength };
}

export function createLife(small: boolean, spawnFrom: THREE.Vector3[]) {
  const group = new THREE.Group();
  group.name = "life";
  const schools: School[] = SCHOOLS.map((d, i) => createSchool(d, small, 1000 + i * 17));
  schools.forEach((s) => group.add(s.mesh));
  const thicket: School[] = THICKET.map((d, i) => createSchool(d, small, 5000 + i * 23));
  thicket.forEach((s) => {
    s.setShare(0, true);
    group.add(s.mesh);
  });
  const eels = makeGardenEels(small);
  group.add(eels);

  const turtle = createTurtle();
  const ray = createRay();
  turtle.group.visible = ray.group.visible = false;
  group.add(turtle.group, ray.group);
  const spawn = makeSpawn(spawnFrom, small ? 900 : 1800);
  group.add(spawn.pts);

  let level = 0;
  let turtleIn: number | null = null, rayIn: number | null = null;
  let spawnTarget = 0;
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3(), m = new THREE.Matrix4();
  const turtleEntry = new THREE.Vector3(-22, 4, -16), rayEntry = new THREE.Vector3(24, 5, -18);

  /** Put a creature on its path, banking into turns, arriving from `entry` over 12 s. */
  const glide = (obj: THREE.Object3D, path: Path, t: number, since: number, entry: THREE.Vector3, bank: number) => {
    const a = smootherstep(Math.min(1, (t - since) / 12));
    path(t, p0).lerp(entry, 1 - a);
    path(t + 0.5, p1).lerp(entry, 1 - smootherstep(Math.min(1, (t + 0.5 - since) / 12)));
    fwd.subVectors(p1, p0);
    if (fwd.lengthSq() < 1e-8) fwd.set(0, 0, 1);
    fwd.normalize();
    // bank: lean into the turn by how fast the heading is swinging
    path(t + 1, p1);
    const turn = new THREE.Vector3().subVectors(p1, p0).normalize().cross(fwd).y;
    right.crossVectors(new THREE.Vector3(0, 1, 0), fwd).normalize();
    upv.crossVectors(fwd, right).applyAxisAngle(fwd, THREE.MathUtils.clamp(-turn * bank, -0.5, 0.5));
    right.crossVectors(upv, fwd).normalize();
    m.makeBasis(right, upv, fwd).setPosition(p0);
    obj.matrix.copy(m);
    obj.matrixAutoUpdate = false;
    obj.matrixWorldNeedsUpdate = true;
  };

  return {
    group,
    get level() {
      return level;
    },
    /**
     * Set how much life the reef has earned (0 to 5). New arrivals swim in unless
     * `instant`, which is for the first frame of a page.
     */
    setLevel(n: number, t: number, instant = false) {
      level = Math.max(0, Math.min(LIFE_STEPS.length, n));
      for (const s of schools) {
        if (s.def.level <= level) s.show(t, instant);
        else s.hide();
      }
      if (level >= 3 && turtleIn === null) turtleIn = instant ? -1e9 : t;
      if (level < 3) turtleIn = null;
      if (level >= 4 && rayIn === null) rayIn = instant ? -1e9 : t;
      if (level < 4) rayIn = null;
      turtle.group.visible = turtleIn !== null;
      ray.group.visible = rayIn !== null;
      spawnTarget = level >= 5 ? 1 : 0;
    },
    /**
     * How busy the reef is this week (0 to 1): the resident schools fill in from a third
     * of their number, every good thing anywhere adding to them.
     */
    setBusy(x: number, now = false) {
      const share = 0.3 + 0.7 * Math.max(0, Math.min(1, x));
      // (not the parrotfish, who come one by one)
      for (const s of schools) if (s.def.count > 3) s.setShare(share, now);
    },
    /** How full the restoration site is (0 to 1): its residents move in as it fills. */
    setThicket(x: number, now = false) {
      thicket.forEach((s, i) => s.setShare(Math.max(0, Math.min(1, x * 1.6 - i * 0.12)), now));
    },
    update(dt: number, t: number) {
      for (const s of schools) s.update(dt, t);
      for (const s of thicket) s.update(dt, t);
      if (turtleIn !== null) {
        glide(turtle.group, TURTLE_PATH, t, turtleIn, turtleEntry, 2.5);
        turtle.pose(t);
      }
      if (rayIn !== null) {
        glide(ray.group, RAY_PATH, t, rayIn, rayEntry, 4);
        ray.pose(t);
      }
      // spawning shows at night once earned
      const want = spawnTarget * THREE.MathUtils.smoothstep(U.uNight.value, 0.5, 0.9);
      spawn.strength.value += (want - spawn.strength.value) * (1 - Math.exp(-dt * 0.8));
      spawn.pts.visible = spawn.strength.value > 0.01;
    },
    /** fish near a tapped point dart away, then drift back */
    scatter(p: THREE.Vector3, radius = 1.8) {
      let n = 0;
      for (const s of [...schools, ...thicket]) n += s.scatter(p, radius);
      return n;
    },
    /** where a creature is, for the camera to find it (one school, if given) */
    focusOf(step: Swimmer, out: THREE.Vector3, school?: number) {
      if (step === "turtle") return out.setFromMatrixPosition(turtle.group.matrix);
      if (step === "ray") return out.setFromMatrixPosition(ray.group.matrix);
      if (step === "spawning") return out.set(0.3, 2.2, -1.6);
      const all = [...schools, ...thicket];
      const s = (school !== undefined && all[school]?.shown ? all[school] : undefined) ?? all.find((x) => x.def.species === step && x.shown);
      return s ? s.centre(out) : out.set(0, 2, -6);
    },
    /** what's under a pointer: the nearest fish, turtle, ray or eel along its ray */
    pick(ray3: THREE.Ray, reach = 0.03): LifeHit | null {
      let best: LifeHit | null = null;
      const consider = (id: LifeHit["id"], d: number | null, school?: number) => {
        if (d !== null && (!best || d < best.along)) best = { id, along: d, school };
      };
      const near = (p: THREE.Vector3, radius: number) => {
        const d = p0.subVectors(p, ray3.origin).dot(ray3.direction);
        if (d <= 0.1) return null;
        const r = Math.max(radius, d * reach);
        return ray3.distanceSqToPoint(p) < r * r ? d : null;
      };
      [...schools, ...thicket].forEach((s, i) => consider(s.def.species as Swimmer, s.hit(ray3, reach), i));
      if (turtle.group.visible) consider("turtle", near(p1.setFromMatrixPosition(turtle.group.matrix), 0.55));
      if (ray.group.visible) consider("ray", near(p1.setFromMatrixPosition(ray.group.matrix), 0.75));
      for (const c of EEL_COLONIES) consider("eels", near(p1.set(c.x, groundY(c.x, c.z) + 0.2, c.z), Math.max(c.rx, c.rz) * 0.8));
      return best;
    },
  };
}
export type Life = ReturnType<typeof createLife>;
