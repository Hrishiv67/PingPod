/**
 * The restoration site: a patch of storm rubble on the reef side of the nursery, where
 * corals that have grown big enough on the trees are planted back out. It fills over
 * the year. Each spot is planted in turn from the old rock outward; a new fragment is a
 * small stick, and a few dozen plantings later it is a full colony, so the patch reads
 * as a thicket thickening from the middle. The rubble under it is grown over.
 *
 * Every colony is one coral in one merged mesh, grown by a number in a uniform array
 * (the same trick as the nursery), so the site can fill on screen without rebuilding.
 */
import * as THREE from "three";
import { emptyTubes, staghorn, toGeometry, tubes } from "./coral/branching.ts";
import { coralMaterial, setGrowth, setTint } from "./coral/material.ts";
import { patch } from "./materials.ts";
import { range, rng } from "./motion.ts";
import { SITE_SPOTS, spotGrowth } from "./siteMath.ts";
export { MARLEY_SPOT, plantedSpots, SITE_SPOTS, spotGrowth } from "./siteMath.ts";
import { makeTag } from "./nursery.ts";
import { noPause, type Pause } from "./slices.ts";

/** The patch of rubble: an ellipse round the old outplant rock. */
export const SITE = { x: -4.55, z: -4.85, rx: 2.4, rz: 1.65 };

export interface Spot {
  x: number;
  z: number;
  seed: number;
  size: number;
  tint: number;
  turn: number;
}

/**
 * Where corals go, in planting order. Spots keep a hand's width apart and start from
 * the old rock, spreading out with a little wander, as a reef team works a plot.
 */
export function siteSpots(avoid: { x: number; z: number; r: number }[] = [], seed = 99): Spot[] {
  const r = rng(seed);
  const pts: Spot[] = [];
  for (let tries = 0; tries < 9000 && pts.length < SITE_SPOTS; tries++) {
    const a = r() * Math.PI * 2, rad = Math.sqrt(r());
    const x = SITE.x + Math.cos(a) * rad * SITE.rx, z = SITE.z + Math.sin(a) * rad * SITE.rz;
    if (avoid.some((o) => Math.hypot(o.x - x, o.z - z) < o.r)) continue;
    if (pts.some((p) => Math.hypot(p.x - x, p.z - z) < 0.235)) continue;
    // about half keep staghorn's own tan; the rest are the colours past guests picked
    const tint = r() < 0.45 ? 0 : 1 + Math.floor(r() * 6);
    pts.push({ x, z, seed: Math.floor(r() * 1e6), size: range(r, 1.5, 2.3), tint, turn: r() * Math.PI * 2 });
  }
  const order = new Map(pts.map((p) => [p, Math.hypot((p.x - SITE.x) / SITE.rx, (p.z - SITE.z) / SITE.rz) + r() * 0.35]));
  return pts.sort((a, b) => order.get(a)! - order.get(b)!);
}

/** Broken branches of dead coral: a knobbly stub with a short side arm. */
function rubbleGeometry() {
  const a = new THREE.CylinderGeometry(0.017, 0.021, 0.11, 7, 3);
  a.rotateZ(Math.PI / 2);
  const b = new THREE.CylinderGeometry(0.011, 0.015, 0.05, 6, 1);
  b.rotateZ(0.6).translate(0.018, 0.022, 0);
  const pos = [...a.toNonIndexed().attributes.position.array, ...b.toNonIndexed().attributes.position.array];
  a.dispose();
  b.dispose();
  // worn and pitted: push each point in or out a little
  const r = rng(11);
  const knob = new Map<string, number>();
  for (let i = 0; i < pos.length; i += 3) {
    const k = `${pos[i].toFixed(3)},${pos[i + 1].toFixed(3)},${pos[i + 2].toFixed(3)}`;
    if (!knob.has(k)) knob.set(k, range(r, 0.82, 1.15));
    const f = knob.get(k)!;
    pos[i + 1] *= f;
    pos[i + 2] *= f;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export async function createSite(small: boolean, heightAt: (x: number, z: number) => number, avoid: { x: number; z: number; r: number }[], pause: Pause = noPause) {
  const spots = siteSpots(avoid);
  const at = spots.map((s) => new THREE.Vector3(s.x, heightAt(s.x, s.z) - 0.015, s.z));
  const group = new THREE.Group();
  group.name = "site";

  // the corals
  const out = emptyTubes();
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i];
    const m = new THREE.Matrix4().compose(
      at[i],
      new THREE.Quaternion().setFromEuler(new THREE.Euler(range(rng(s.seed), -0.12, 0.12), s.turn, range(rng(s.seed + 1), -0.12, 0.12))),
      new THREE.Vector3(1, 1, 1),
    );
    tubes(staghorn(s.seed, s.size, false), out, { radial: small ? 4 : 5, id: i, transform: m, tipLength: 0.025 });
    await pause();
  }
  const geo = toGeometry(out);
  const { mat, uniforms } = coralMaterial({ base: "#a8743a", tip: "#ebdcbc", bump: 1, pits: 200, roughness: 0.78 }, "site", { tint: true });
  spots.forEach((s, i) => {
    setTint(uniforms, i, s.tint);
    setGrowth(uniforms, i, -2);
  });
  const corals = new THREE.Mesh(geo, mat);
  corals.name = "site-corals";
  group.add(corals);

  // the rubble: denser toward the middle, pale and furred with algae
  const r = rng(707);
  const pieces = small ? 700 : 1300;
  const rubble = new THREE.InstancedMesh(
    rubbleGeometry(),
    patch(new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.3 }), {
      key: "rubble",
      color: /* glsl */ `
        diffuseColor.rgb *= 0.82 + 0.3 * tkNoise(vWPos * 40.0);
        diffuseColor.rgb = tkAlgae(diffuseColor.rgb, vWPos, normalize(vWNrm));`,
    }),
    pieces,
  );
  rubble.name = "rubble";
  // its bounds come from the instances, which move; it's small enough to always draw
  rubble.frustumCulled = false;
  const base: { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3; near: number; d: number }[] = [];
  const col = new THREE.Color();
  const greys = ["#cbc3b1", "#b2a891", "#d8d1c1", "#a19682", "#bfb19b", "#9b9585"];
  for (let i = 0; i < pieces; i++) {
    const a = r() * Math.PI * 2, rad = Math.pow(r(), 0.7) * 1.12;
    const x = SITE.x + Math.cos(a) * rad * SITE.rx, z = SITE.z + Math.sin(a) * rad * SITE.rz;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(range(r, -0.5, 0.5), r() * Math.PI * 2, range(r, -0.4, 0.4)));
    let near = 0, d = 9;
    at.forEach((p, k) => {
      const dd = Math.hypot(p.x - x, p.z - z);
      if (dd < d) {
        d = dd;
        near = k;
      }
    });
    const k = range(r, 0.8, 1.5) * (rad > 1 ? 0.75 : 1);
    base.push({ p: new THREE.Vector3(x, heightAt(x, z) + 0.008, z), q, s: new THREE.Vector3(k * range(r, 0.7, 1.4), k * range(r, 0.8, 1.15), k), near, d });
    rubble.setColorAt(i, col.set(greys[Math.floor(r() * greys.length)]));
  }
  group.add(rubble);

  // the rubble bed: broken coral ground to grit, a grey-brown patch on the white sand
  const bed = new THREE.CircleGeometry(1, 64, 0, Math.PI * 2);
  bed.rotateX(-Math.PI / 2);
  {
    const bp = bed.attributes.position;
    const bc = new Float32Array(bp.count * 4);
    const c = new THREE.Color("#a59a82");
    for (let i = 0; i < bp.count; i++) {
      const u = bp.getX(i), v = bp.getZ(i);
      const x = SITE.x + u * SITE.rx * 1.22, z = SITE.z + v * SITE.rz * 1.22;
      bp.setXYZ(i, x, heightAt(x, z) + 0.006, z);
      const edge = Math.hypot(u, v);
      bc.set([c.r, c.g, c.b, 0.75 * (1 - THREE.MathUtils.smoothstep(edge, 0.55, 1))], i * 4);
    }
    bed.setAttribute("color", new THREE.BufferAttribute(bc, 4));
    bed.computeVertexNormals();
  }
  const bedMesh = new THREE.Mesh(
    bed,
    patch(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), {
      key: "rubble-bed",
      color: /* glsl */ `
        diffuseColor.rgb *= 0.75 + 0.45 * tkNoise(vWPos * 30.0);
        diffuseColor.a *= 0.7 + 0.3 * tkNoise(vWPos * 3.0);`,
    }),
  );
  bedMesh.name = "rubble-bed";
  bedMesh.renderOrder = 1;
  group.add(bedMesh);
  const m = new THREE.Matrix4(), sc = new THREE.Vector3();
  const placeRubble = (n: number) => {
    base.forEach((b, i) => {
      // grown over where a colony stands right on top of it
      const cover = spotGrowth(b.near, n) * THREE.MathUtils.smoothstep(0.3, 0.06, b.d);
      rubble.setMatrixAt(i, m.compose(b.p, b.q, sc.copy(b.s).multiplyScalar(1 - 0.85 * cover)));
    });
    rubble.instanceMatrix.needsUpdate = true;
  };

  let shown = -1;
  let tag: ReturnType<typeof makeTag> | null = null;
  return {
    group,
    spots,
    /** where each colony stands */
    at,
    get planted() {
      return Math.max(0, shown);
    },
    /** the planted colony nearest a point, if one is within a hand's reach */
    nearestPlanted(p: THREE.Vector3) {
      let best: number | null = null, bd = 0.45;
      for (let i = 0; i < Math.min(at.length, Math.ceil(shown)); i++) {
        const d = Math.hypot(at[i].x - p.x, at[i].z - p.z);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      return best;
    },
    /** plant the site up to n spots (fractional) */
    setPlanted(n: number) {
      n = Math.max(0, Math.min(SITE_SPOTS, n));
      if (Math.abs(n - shown) < 0.004) return;
      shown = n;
      // a spot not planted yet has nothing on it (not even the cutting)
      for (let i = 0; i < spots.length; i++) setGrowth(uniforms, i, n > i ? spotGrowth(i, n) : -2);
      placeRubble(n);
    },
    /** how grown one colony looks now */
    growthOf: (i: number) => spotGrowth(i, Math.max(0, shown)),
    /** a numbered tag on a nail beside a colony, the way outplants are marked */
    setTag(i: number | null, label = "") {
      if (tag) {
        group.remove(tag.mesh);
        tag.dispose();
        tag = null;
      }
      if (i === null || !at[i]) return;
      const p = at[i];
      // beside the colony on the side facing the nursery, at the height of the rubble
      const hang = new THREE.Vector3(p.x + 0.17, heightAt(p.x + 0.17, p.z + 0.12) + 0.03, p.z + 0.12);
      tag = makeTag({ tree: 0, attach: hang.clone(), hang, phase: 0, anchor: new THREE.Vector3(p.x - 0.3, hang.y + 0.2, p.z - 0.3) }, label);
      group.add(tag.mesh);
    },
    dispose() {
      tag?.dispose();
      geo.dispose();
      mat.dispose();
      rubble.geometry.dispose();
      (rubble.material as THREE.Material).dispose();
      bed.dispose();
      (bedMesh.material as THREE.Material).dispose();
    },
  };
}
export type Site = Awaited<ReturnType<typeof createSite>>;
