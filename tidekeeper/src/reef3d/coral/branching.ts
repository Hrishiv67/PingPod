/**
 * Branching coral, grown from a seed. A skeleton of branches is laid out first, each
 * node stamped with the moment (0 to 1 of the coral's life) it is reached. The mesh
 * then carries that timing per vertex, so a shader can grow the coral smoothly out
 * from its base to any stage without rebuilding anything.
 */
import * as THREE from "three";
import { rng, range, type Rand } from "../motion.ts";

export type V3 = THREE.Vector3;
export interface CNode { p: V3; r: number; birth: number }
export interface CBranch { nodes: CNode[]; start: number }

export interface BranchOpts {
  seed: number;
  /** metres per segment */
  seg: number;
  /** branch radius at the base and the tip */
  r0: number;
  rTip: number;
  /** how far a branch wanders per segment */
  curl: number;
  /** pull toward the light (+y), 0 for hanging nursery fragments */
  up: number;
  /** chance of a side branch at each node */
  fork: number;
  /** side branch angle range, radians */
  angle: [number, number];
  /** how much of the remaining length a side branch gets */
  childLength: [number, number];
  /** how much life (0..1) it takes to grow one metre */
  rate: number;
  maxDepth: number;
  /** flatten branches toward horizontal paddles (elkhorn); 1 is round */
  flat?: number;
}

const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();

function randomUnit(r: Rand, out: V3) {
  const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - z * z);
  return out.set(Math.cos(a) * s, z, Math.sin(a) * s);
}

/** A direction turned away from `d` by `angle`, around a random axis. */
function turned(d: V3, angle: number, r: Rand) {
  const axis = randomUnit(r, tmpA).cross(d);
  if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0).cross(d);
  axis.normalize();
  return d.clone().applyAxisAngle(axis, angle).normalize();
}

export function grow(o: BranchOpts, roots: { from: V3; dir: V3; length: number; pre: number; birth: number }[]): CBranch[] {
  const r = rng(o.seed);
  const out: CBranch[] = [];
  const branch = (from: V3, dir: V3, length: number, pre: number, birth0: number, r0: number, depth: number) => {
    const n = Math.max(2, Math.ceil(length / o.seg));
    const nodes: CNode[] = [{ p: from.clone(), r: r0, birth: pre > 0 ? -1 : birth0 }];
    const d = dir.clone().normalize();
    const p = from.clone();
    for (let i = 1; i <= n; i++) {
      d.add(randomUnit(r, tmpB).multiplyScalar(o.curl)).add(tmpB.set(0, o.up, 0)).normalize();
      p.addScaledVector(d, o.seg);
      const dist = i * o.seg;
      const birth = dist <= pre ? -1 : Math.max(birth0, 0) + (dist - pre) * o.rate;
      if (birth > 1.02) break;
      const t = i / n;
      nodes.push({ p: p.clone(), r: THREE.MathUtils.lerp(r0, o.rTip, t * t), birth });
      if (depth < o.maxDepth && i < n - 1 && dist > o.seg * 1.5 && r() < o.fork) {
        const childDir = turned(d, range(r, o.angle[0], o.angle[1]), r);
        const childLen = (length - dist) * range(r, o.childLength[0], o.childLength[1]) + o.seg * 2;
        const childBirth = Math.max(birth, 0) + range(r, 0.02, 0.12);
        if (childBirth < 0.97) branch(p.clone(), childDir, childLen, 0, childBirth, nodes[nodes.length - 1].r * 0.92, depth + 1);
      }
    }
    if (nodes.length >= 2) out.push({ nodes, start: nodes[0].birth });
  };
  for (const root of roots) branch(root.from, root.dir, root.length, root.pre, root.birth, o.r0, 0);
  return out;
}

export interface TubeOut {
  position: number[];
  normal: number[];
  base: number[];
  span: number[];
  tip: number[];
  id: number[];
  prev: number[];
  center: number[];
  index: number[];
}

export function emptyTubes(): TubeOut {
  return { position: [], normal: [], base: [], span: [], tip: [], id: [], prev: [], center: [], index: [] };
}

/**
 * Turn branches into tubes with rounded tips. Every vertex records where it grows
 * from (base), when (span: start and end of its segment's growth), how close it is to
 * a growing tip (tip, for the pale tips staghorn has) and which coral it belongs to.
 */
export function tubes(branches: CBranch[], out: TubeOut, o: { radial: number; id: number; transform?: THREE.Matrix4; flat?: number; tipLength?: number }) {
  const tipLength = o.tipLength ?? 0.03;
  const R = o.radial;
  const flat = o.flat ?? 1;
  const m = o.transform;
  const nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null;
  const v = new THREE.Vector3(), nrm = new THREE.Vector3(), b = new THREE.Vector3(), pb = new THREE.Vector3(), cc = new THREE.Vector3();
  // prev/prevBirth: the node before `base`. A ring that has not started growing sits on
  // the centre of the ring before it as that ring is now, so a growing tip is a clean
  // point rather than a spike reaching for where the next node will be.
  const push = (pos: V3, n: V3, base: V3, s0: number, s1: number, tip: number, prev: V3, prevBirth: number, center: V3) => {
    v.copy(pos); nrm.copy(n); b.copy(base); pb.copy(prev); cc.copy(center);
    if (m) { v.applyMatrix4(m); b.applyMatrix4(m); pb.applyMatrix4(m); cc.applyMatrix4(m); nrm.applyMatrix3(nm!).normalize(); }
    out.center.push(cc.x, cc.y, cc.z);
    out.position.push(v.x, v.y, v.z);
    out.normal.push(nrm.x, nrm.y, nrm.z);
    out.base.push(b.x, b.y, b.z);
    out.span.push(s0, s1);
    out.tip.push(tip);
    out.id.push(o.id);
    out.prev.push(pb.x, pb.y, pb.z, prevBirth);
  };
  const up = new THREE.Vector3(0, 1, 0);
  for (const br of branches) {
    const nodes = br.nodes;
    const count = nodes.length;
    // parallel-transported frame, so rings don't twist along the branch
    const tangents = nodes.map((_, i) => {
      const a = nodes[Math.max(0, i - 1)].p, c = nodes[Math.min(count - 1, i + 1)].p;
      return new THREE.Vector3().subVectors(c, a).normalize();
    });
    let normal = new THREE.Vector3().crossVectors(tangents[0], Math.abs(tangents[0].y) > 0.9 ? new THREE.Vector3(1, 0, 0) : up).normalize();
    const first = out.position.length / 3;
    // distance from each node to the end of its branch
    const toEnd = new Array<number>(count).fill(0);
    for (let i = count - 2; i >= 0; i--) toEnd[i] = toEnd[i + 1] + nodes[i].p.distanceTo(nodes[i + 1].p);
    for (let i = 0; i < count; i++) {
      const t = tangents[i];
      normal.sub(t.clone().multiplyScalar(normal.dot(t))).normalize();
      // elkhorn: keep the wide side of the paddle facing up
      if (flat < 1) {
        const side = new THREE.Vector3().crossVectors(t, up);
        if (side.lengthSq() > 1e-4) normal = side.normalize();
      }
      const binormal = new THREE.Vector3().crossVectors(t, normal).normalize();
      const nd = nodes[i];
      const prev = nodes[Math.max(0, i - 1)];
      const base = i === 0 ? nd.p : prev.p;
      const s0 = i === 0 ? nd.birth - 0.015 : prev.birth;
      const s1 = nd.birth;
      const pn = i >= 2 ? nodes[i - 2] : nodes[0];
      const pBirth = i >= 2 ? pn.birth : i === 1 ? nodes[0].birth - 0.015 : -2;
      const tip = Math.pow(1 - Math.min(1, toEnd[i] / tipLength), 1.5);
      for (let k = 0; k < R; k++) {
        const a = (k / R) * Math.PI * 2;
        const cx = Math.cos(a), cy = Math.sin(a) * flat;
        const dir = new THREE.Vector3().addScaledVector(normal, cx).addScaledVector(binormal, cy);
        const pos = nd.p.clone().addScaledVector(dir, nd.r);
        const n = new THREE.Vector3().addScaledVector(normal, Math.cos(a) * flat).addScaledVector(binormal, Math.sin(a)).normalize();
        push(pos, n, base, s0, s1, tip, pn.p, pBirth, nd.p);
      }
    }
    for (let i = 0; i < count - 1; i++) {
      for (let k = 0; k < R; k++) {
        const a = first + i * R + k, b2 = first + i * R + ((k + 1) % R);
        const c = a + R, d = b2 + R;
        out.index.push(a, c, b2, b2, c, d);
      }
    }
    // rounded tip: two rings closing to a point, grown with the last segment
    const last = nodes[count - 1], before = nodes[count - 2];
    const capPrev = count >= 3 ? nodes[count - 3] : nodes[0];
    const capPrevBirth = count >= 3 ? capPrev.birth : nodes[0].birth - 0.015;
    const t = tangents[count - 1];
    const binormal = new THREE.Vector3().crossVectors(t, normal).normalize();
    const ringStart = out.position.length / 3;
    const lat = [0.55, 0.88];
    for (const l of lat) {
      const rr = last.r * Math.cos(l * Math.PI / 2);
      const off = last.r * Math.sin(l * Math.PI / 2);
      for (let k = 0; k < R; k++) {
        const a = (k / R) * Math.PI * 2;
        const dir = new THREE.Vector3().addScaledVector(normal, Math.cos(a)).addScaledVector(binormal, Math.sin(a) * flat);
        const pos = last.p.clone().addScaledVector(t, off).addScaledVector(dir, rr);
        const n = dir.clone().multiplyScalar(Math.cos(l * Math.PI / 2)).addScaledVector(t, Math.sin(l * Math.PI / 2)).normalize();
        push(pos, n, before.p, before.birth, last.birth, 1, capPrev.p, capPrevBirth, last.p);
      }
    }
    const apex = out.position.length / 3;
    push(last.p.clone().addScaledVector(t, last.r), t, before.p, before.birth, last.birth, 1, capPrev.p, capPrevBirth, last.p);
    const lastRing = first + (count - 1) * R;
    for (let k = 0; k < R; k++) {
      const k1 = (k + 1) % R;
      out.index.push(lastRing + k, ringStart + k, lastRing + k1, lastRing + k1, ringStart + k, ringStart + k1);
      out.index.push(ringStart + k, ringStart + R + k, ringStart + k1, ringStart + k1, ringStart + R + k, ringStart + R + k1);
      out.index.push(ringStart + R + k, apex, ringStart + R + k1);
    }
  }
  return out;
}

export function toGeometry(t: TubeOut) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(t.position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(t.normal, 3));
  g.setAttribute("aBase", new THREE.Float32BufferAttribute(t.base, 3));
  g.setAttribute("aSpan", new THREE.Float32BufferAttribute(t.span, 2));
  g.setAttribute("aTip", new THREE.Float32BufferAttribute(t.tip, 1));
  g.setAttribute("aId", new THREE.Float32BufferAttribute(t.id, 1));
  g.setAttribute("aPrev", new THREE.Float32BufferAttribute(t.prev, 4));
  g.setAttribute("aCenter", new THREE.Float32BufferAttribute(t.center, 3));
  g.setIndex(t.index);
  g.computeBoundingSphere();
  return g;
}

/**
 * A staghorn fragment as it hangs on a nursery tree: a short broken stick (the original
 * cutting) that sends new branches out every way, forking as they go, into a ball.
 */
export function staghorn(seed: number, size = 1, hanging = true) {
  const r = rng(seed * 7919 + 13);
  const o: BranchOpts = {
    seed: seed * 31 + 5,
    seg: 0.013 * size,
    r0: 0.0068 * size,
    rTip: 0.0052 * size,
    curl: 0.09,
    up: hanging ? 0.04 : 0.07,
    fork: 0.3,
    angle: [0.42, 0.85],
    childLength: [0.5, 0.8],
    rate: 6.4 / size,
    maxDepth: 3,
  };
  const L = 0.15 * size;
  // the cutting itself: a stick a few centimetres long, there from the start
  const stick = randomUnit(r, new THREE.Vector3());
  if (hanging) stick.y = stick.y * 0.3; else stick.y = Math.abs(stick.y) * 0.4 + 0.7;
  stick.normalize();
  const roots: { from: V3; dir: V3; length: number; pre: number; birth: number }[] = [
    { from: new THREE.Vector3(), dir: stick, length: L, pre: 0.035 * size, birth: 0 },
    { from: new THREE.Vector3(), dir: stick.clone().negate(), length: L * 0.85, pre: 0.025 * size, birth: 0.04 },
  ];
  // new shoots spread out around the cutting, each starting a little later
  const shoots = hanging ? 5 : 4;
  for (let i = 0; i < shoots; i++) {
    const d = randomUnit(r, new THREE.Vector3());
    if (!hanging) d.y = Math.abs(d.y) * 0.6 + 0.4;
    d.addScaledVector(stick, -d.dot(stick) * 0.6).normalize();
    const along = range(r, -0.025, 0.03) * size;
    roots.push({ from: stick.clone().multiplyScalar(along), dir: d, length: L * range(r, 0.7, 0.95), pre: 0, birth: range(r, 0.06, 0.3) });
  }
  return grow(o, roots);
}
