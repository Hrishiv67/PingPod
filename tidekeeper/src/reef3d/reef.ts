/**
 * The fringing reef around La Sagesse's nursery: limestone outcrops behind and beside
 * the sandy clearing, settled with the corals, fans and sponges of a Grenadian reef,
 * and the rubble patch where grown nursery corals are planted back out (see site.ts).
 */
import * as THREE from "three";
import { rng, range, type Rand } from "./motion.ts";
import { groundY as groundYAt, makeRocks, rockParts, type RockSpot } from "./seabed.ts";
import { createSite } from "./site.ts";
import { barrelSponge, brainCorals, colonyMesh, elkhorn, seaFans, seaRod, spongeMesh, starCorals, tubeSponges, type Colony } from "./coral/library.ts";
import { noPause, type Pause } from "./slices.ts";

export const OUTPLANT: RockSpot = { x: -4.7, z: -4.7, w: 1.25, h: 0.55, d: 1.0, sink: 0.25 };

export const ROCKS: RockSpot[] = [
  // the reef behind the nursery
  { x: -9.5, z: -8, w: 2.6, h: 1.3 },
  { x: -5.6, z: -9.8, w: 2.4, h: 1.5 },
  { x: -1.6, z: -11, w: 2.8, h: 1.6 },
  { x: 2.6, z: -9.4, w: 2.2, h: 1.4 },
  { x: 6.6, z: -8.8, w: 2.6, h: 1.3 },
  { x: 10.4, z: -7.4, w: 2.2, h: 1.1 },
  // closer outcrops
  { x: -7.4, z: -5.4, w: 1.4, h: 0.8 },
  { x: 4.8, z: -5.6, w: 1.5, h: 0.85 },
  { x: 8.4, z: -4.0, w: 1.2, h: 0.7 },
  { x: -10.6, z: -3.8, w: 1.3, h: 0.7 },
  { x: 0.6, z: -7.0, w: 1.1, h: 0.6 },
  OUTPLANT,
  // either side of the clearing
  { x: 5.7, z: 2.2, w: 0.8, h: 0.5 },
  { x: -5.5, z: 2.7, w: 0.7, h: 0.45 },
  { x: 7.6, z: -1.0, w: 0.9, h: 0.5 },
  // further off, into the blue
  { x: -13, z: -12, w: 3, h: 1.6 },
  { x: 13.5, z: -11, w: 3, h: 1.6 },
  { x: -3, z: -15.5, w: 3.4, h: 1.8 },
  { x: 5, z: -14, w: 3, h: 1.7 },
];

type Kind = "brain" | "star" | "fan" | "rod" | "tube" | "elkhorn";

// Caribbean colour: purple sea fans and rods, yellow and violet tube sponges, orange
// elephant-ear, golden elkhorn
const FAN_COLOURS = ["#b44fc0", "#d05ab0", "#9a4ad0", "#e06aa8", "#e8b23a"];
const TUBE_COLOURS = ["#a64fd0", "#ffb52e", "#c77ad6", "#ff7a3d", "#e0d23a"];
const ROD_LOOKS: [string, string][] = [["#9b3f86", "#e59bc7"], ["#c27a2a", "#f3c27c"], ["#7b3fb5", "#cfa8f0"]];

function pick(r: Rand, kinds: [Kind, number][]): Kind {
  const total = kinds.reduce((a, [, w]) => a + w, 0);
  let x = r() * total;
  for (const [k, w] of kinds) if ((x -= w) <= 0) return k;
  return kinds[kinds.length - 1][0];
}

/**
 * Where a straight drop lands on a rock: the highest upward-facing triangle under (x, z).
 * The rock's triangles are sorted into a grid over the sand first, so each drop only
 * looks at the few beneath it (a raycast against the whole rock tested thousands).
 */
function dropper(geo: THREE.BufferGeometry, cell = 0.2) {
  const pos = geo.attributes.position.array as ArrayLike<number>;
  const index = geo.index?.array as ArrayLike<number> | undefined;
  const tris = index ? index.length / 3 : pos.length / 9;
  const v = (t: number, k: number) => (index ? index[t * 3 + k] : t * 3 + k) * 3;
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const nx = Math.max(1, Math.ceil((bb.max.x - bb.min.x) / cell)), nz = Math.max(1, Math.ceil((bb.max.z - bb.min.z) / cell));
  const cx = (x: number) => Math.min(nx - 1, Math.max(0, Math.floor((x - bb.min.x) / cell)));
  const cz = (z: number) => Math.min(nz - 1, Math.max(0, Math.floor((z - bb.min.z) / cell)));
  const grid: number[][] = Array.from({ length: nx * nz }, () => []);
  for (let t = 0; t < tris; t++) {
    const a = v(t, 0), b = v(t, 1), c = v(t, 2);
    // only faces a drop from above can hit (three's raycast skips back faces)
    const e1x = pos[a] - pos[b], e1z = pos[a + 2] - pos[b + 2], e2x = pos[c] - pos[b], e2z = pos[c + 2] - pos[b + 2];
    if (e2z * e1x - e2x * e1z <= 0) continue;
    for (let i = cx(Math.min(pos[a], pos[b], pos[c])); i <= cx(Math.max(pos[a], pos[b], pos[c])); i++)
      for (let k = cz(Math.min(pos[a + 2], pos[b + 2], pos[c + 2])); k <= cz(Math.max(pos[a + 2], pos[b + 2], pos[c + 2])); k++) grid[k * nx + i].push(t);
  }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  return (x: number, z: number): { p: THREE.Vector3; n: THREE.Vector3 } | null => {
    if (x < bb.min.x || x > bb.max.x || z < bb.min.z || z > bb.max.z) return null;
    let best = -Infinity, hit: { p: THREE.Vector3; n: THREE.Vector3 } | null = null;
    for (const t of grid[cz(z) * nx + cx(x)]) {
      const a = v(t, 0), b = v(t, 1), c = v(t, 2);
      A.set(pos[a], pos[a + 1], pos[a + 2]);
      B.set(pos[b], pos[b + 1], pos[b + 2]);
      C.set(pos[c], pos[c + 1], pos[c + 2]);
      // barycentric weights of (x, z) in the triangle seen from above
      const d = (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z);
      if (Math.abs(d) < 1e-12) continue;
      const wa = ((B.z - C.z) * (x - C.x) + (C.x - B.x) * (z - C.z)) / d;
      const wb = ((C.z - A.z) * (x - C.x) + (A.x - C.x) * (z - C.z)) / d;
      const wc = 1 - wa - wb;
      if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
      const y = wa * A.y + wb * B.y + wc * C.y;
      if (y <= best) continue;
      best = y;
      const n = new THREE.Vector3().subVectors(C, B).cross(A.sub(B)).normalize();
      hit = { p: new THREE.Vector3(x, y, z), n };
    }
    return hit;
  };
}

export async function createReef(small: boolean, seed = 4242, pause: Pause = noPause) {
  const r = rng(seed);
  const parts = rockParts(ROCKS, small ? 9 : 12);
  const group = new THREE.Group();
  group.name = "reef";
  group.add(makeRocks(ROCKS, 0, 21, parts));
  const drops = parts.map((p) => dropper(p));
  await pause();

  const placed: { x: number; z: number; r: number }[] = [];
  const free = (x: number, z: number, rad: number) => placed.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + rad);

  const brains: THREE.Matrix4[] = [], stars: THREE.Matrix4[] = [], fans: { m: THREE.Matrix4; c: string }[] = [];
  const colonies: Colony[] = [];
  const sponges: THREE.BufferGeometry[] = [];
  /** what stands where, so a tap on the merged meshes can say which kind it hit */
  const kinds: { x: number; z: number; id: "rod" | "elkhorn" | "tube" | "barrel" }[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();

  const surface = (rock: number, x: number, z: number) => drops[rock](x, z);

  for (let i = 0; i < ROCKS.length; i++) {
    const rock = ROCKS[i];
    if (rock === OUTPLANT) continue;
    await pause();
    const big = rock.h >= 1.2;
    const want = Math.round(rock.w * rock.w * (small ? 2.8 : 3.8));
    let n = 0;
    for (let tries = 0; tries < want * 6 && n < want; tries++) {
      const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * 0.92;
      const x = rock.x + Math.cos(a) * rad * rock.w, z = rock.z + Math.sin(a) * rad * rock.w;
      const s = surface(i, x, z);
      if (!s || s.n.y < 0.3) continue;
      const top = s.n.y > 0.78;
      const kind = top
        ? pick(r, [["brain", 3.5], ["star", 4], ["rod", 2], ["fan", 1.5], ["tube", 2], ["elkhorn", big ? 1.5 : 0]])
        : pick(r, [["star", 2], ["fan", 4], ["tube", 3], ["rod", 1]]);
      const sizes: Record<Kind, number> = { brain: range(r, 0.18, 0.42), star: range(r, 0.22, 0.5), fan: range(r, 0.4, 0.8), rod: range(r, 0.7, 1.15), tube: range(r, 0.8, 1.3), elkhorn: range(r, 0.8, 1.15) };
      const size = sizes[kind];
      const footprint = kind === "elkhorn" ? size * 0.8 : kind === "fan" ? size * 0.3 : kind === "rod" ? 0.18 : kind === "tube" ? 0.14 * size : size * 0.9;
      if (!free(s.p.x, s.p.z, footprint)) continue;
      placed.push({ x: s.p.x, z: s.p.z, r: footprint });
      n++;
      const lean = new THREE.Vector3().copy(up).lerp(s.n, kind === "brain" || kind === "star" ? 0.6 : 0.25).normalize();
      q.setFromUnitVectors(up, lean).multiply(new THREE.Quaternion().setFromAxisAngle(up, r() * Math.PI * 2));
      const at = new THREE.Matrix4();
      const sink = kind === "brain" || kind === "star" ? size * 0.08 : 0.02;
      const p = s.p.clone().addScaledVector(s.n, -sink);
      if (kind === "brain") {
        brains.push(at.compose(p, q, new THREE.Vector3(size, size, size * range(r, 0.85, 1.15))));
      } else if (kind === "star") {
        stars.push(at.compose(p, q, new THREE.Vector3(size, size * range(r, 0.8, 1.3), size)));
      } else if (kind === "fan") {
        // fans all face across the surge, so they share one rough heading
        const face = new THREE.Quaternion().setFromAxisAngle(up, 0.35 + range(r, -0.35, 0.35));
        const tilt = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3().copy(up).lerp(s.n, 0.2).normalize());
        fans.push({ m: at.compose(p, tilt.multiply(face), new THREE.Vector3(size * range(r, 1.1, 1.45), size * 0.85, size)), c: FAN_COLOURS[Math.floor(r() * FAN_COLOURS.length)] });
      } else if (kind === "rod") {
        const [base, tip] = ROD_LOOKS[Math.floor(r() * ROD_LOOKS.length)];
        kinds.push({ x: p.x, z: p.z, id: "rod" });
        colonies.push({ branches: seaRod(Math.floor(r() * 1e6), size), at: at.compose(p, q, new THREE.Vector3(1, 1, 1)), base, tip, sway: 0.16, radial: small ? 4 : 5, tipLength: 0.05 });
      } else if (kind === "tube") {
        kinds.push({ x: p.x, z: p.z, id: "tube" });
        sponges.push(...tubeSponges(Math.floor(r() * 1e6), TUBE_COLOURS[Math.floor(r() * TUBE_COLOURS.length)], at.compose(p, q, new THREE.Vector3(1, 1, 1)), size));
      } else {
        kinds.push({ x: p.x, z: p.z, id: "elkhorn" });
        colonies.push({ branches: elkhorn(Math.floor(r() * 1e6), size), at: at.compose(p, q, new THREE.Vector3(1, 1, 1)), base: "#c98a2e", tip: "#f6dc94", sway: 0, radial: small ? 6 : 8, flat: 0.34, tipLength: 0.12 });
      }
    }
    // giant barrel sponges sit on the sand at the foot of the big outcrops
    if (big && r() < 0.8) {
      const a = r() * Math.PI * 2;
      const x = rock.x + Math.cos(a) * rock.w * 1.05, z = rock.z + Math.sin(a) * rock.w * 1.05;
      if (z > -7 || Math.abs(x) > 3) {
        const at = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, r() * 6), new THREE.Vector3(1, 1, 1));
        at.setPosition(x, groundYAt(x, z) - 0.02, z);
        kinds.push({ x, z, id: "barrel" });
        sponges.push(barrelSponge(Math.floor(r() * 1e6), at, range(r, 0.8, 1.2)));
      }
    }
  }
  await pause();

  // the restoration site: storm rubble round the old outplant rock, where grown nursery
  // corals are planted back out over the year
  const outplantPart = ROCKS.indexOf(OUTPLANT);
  const heightAt = (x: number, z: number) => {
    if (Math.hypot(x - OUTPLANT.x, z - OUTPLANT.z) > OUTPLANT.w * 1.15) return groundYAt(x, z);
    const s = surface(outplantPart, x, z);
    return s && s.n.y > 0.45 ? s.p.y : groundYAt(x, z);
  };
  const avoid = ROCKS.filter((k) => k !== OUTPLANT).map((k) => ({ x: k.x, z: k.z, r: k.w * 0.95 }));
  const site = await createSite(small, heightAt, avoid, pause);
  group.add(site.group);
  await pause();

  const brain = brainCorals(brains.length, small);
  const tint = new THREE.Color();
  brains.forEach((m, i) => {
    brain.setMatrixAt(i, m);
    brain.setColorAt(i, tint.setRGB(range(r, 0.88, 1.08), range(r, 0.92, 1.04), range(r, 0.82, 1.0)));
  });
  const star = starCorals(stars.length, small);
  stars.forEach((m, i) => {
    star.setMatrixAt(i, m);
    star.setColorAt(i, tint.setRGB(range(r, 0.85, 1.1), range(r, 0.92, 1.05), range(r, 0.8, 1.0)));
  });
  const fan = seaFans(fans.length);
  fans.forEach((f, i) => {
    fan.setMatrixAt(i, f.m);
    fan.setColorAt(i, tint.set(f.c));
  });
  for (const m of [brain, star, fan]) {
    m.computeBoundingSphere();
    group.add(m);
  }
  await pause();
  const col = colonyMesh(colonies);
  if (col) group.add(col);
  await pause();
  const sp = spongeMesh(sponges);
  if (sp) group.add(sp);
  parts.forEach((p) => p.dispose());

  /** the kind of colony or sponge standing nearest a point */
  const kindAt = (x: number, z: number, among: string[]) => {
    let best: (typeof kinds)[number] | null = null, bd = Infinity;
    for (const k of kinds) {
      if (!among.includes(k.id)) continue;
      const d = Math.hypot(k.x - x, k.z - z);
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
    return best?.id ?? null;
  };

  return { group, site, kindAt, counts: { brain: brains.length, star: stars.length, fan: fans.length, colonies: colonies.length, sponges: sponges.length } };
}

