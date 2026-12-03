/**
 * The reef's other residents, all generated: brain and star coral boulders, elkhorn,
 * staghorn thickets, swaying sea rods and purple sea fans, tube and barrel sponges.
 * Each kind is one mesh (instanced or merged), so the whole reef costs a handful of
 * draw calls.
 */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { patch } from "../materials.ts";
import { rng, range } from "../motion.ts";
import { fbm3, noise3 } from "../noise.ts";
import { emptyTubes, grow, tubes, type BranchOpts, type CBranch } from "./branching.ts";

/** Soft things lean with the surge; the higher above their holdfast, the further. */
const SWAY_HEAD = /* glsl */ `attribute vec4 aSway;`;
const SWAY = /* glsl */ `
  {
    float h = max(transformed.y - aSway.y, 0.0);
    float ph = uTime * 0.75 + aSway.x * 0.9 + aSway.z * 0.6;
    transformed.x += (sin(ph) * 0.7 + sin(ph * 2.1 + 1.0) * 0.3) * h * h * aSway.w;
    transformed.z += cos(ph * 0.8) * h * h * aSway.w * 0.6;
  }`;

/* ------------------------------------------------------------------ branching colonies */

export interface Colony {
  branches: CBranch[];
  at: THREE.Matrix4;
  base: string;
  tip: string;
  /** how far it bends with the surge (0 for stony coral) */
  sway: number;
  radial: number;
  flat?: number;
  tipLength?: number;
}

export function elkhorn(seed: number, size = 1): CBranch[] {
  const r = rng(seed * 131 + 7);
  const o: BranchOpts = {
    seed: seed * 17 + 3, seg: 0.05 * size, r0: 0.07 * size, rTip: 0.045 * size,
    curl: 0.05, up: -0.004, fork: 0.24, angle: [0.32, 0.62], childLength: [0.55, 0.8], rate: 0.25, maxDepth: 2,
  };
  const trunk = new THREE.Vector3(0, 0.16 * size, 0);
  const roots = [{ from: new THREE.Vector3(), dir: new THREE.Vector3(0, 1, 0), length: 0.16 * size, pre: 0, birth: 0 }];
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + range(r, -0.4, 0.4);
    roots.push({ from: trunk, dir: new THREE.Vector3(Math.cos(a), range(r, 0.35, 0.7), Math.sin(a)).normalize(), length: range(r, 0.55, 0.85) * size, pre: 0, birth: 0.05 });
  }
  return grow(o, roots);
}

export function seaRod(seed: number, size = 1): CBranch[] {
  const r = rng(seed * 97 + 1);
  const o: BranchOpts = {
    seed: seed * 13 + 9, seg: 0.05 * size, r0: 0.011 * size, rTip: 0.0075 * size,
    curl: 0.12, up: 0.22, fork: 0.34, angle: [0.25, 0.6], childLength: [0.55, 0.85], rate: 0.4, maxDepth: 2,
  };
  const n = 1 + Math.floor(r() * 3);
  const roots = Array.from({ length: n }, () => ({
    from: new THREE.Vector3(range(r, -0.03, 0.03), 0, range(r, -0.03, 0.03)),
    dir: new THREE.Vector3(range(r, -0.35, 0.35), 1, range(r, -0.35, 0.35)).normalize(),
    length: range(r, 0.45, 0.7) * size, pre: 0, birth: 0,
  }));
  return grow(o, roots);
}

export function colonyMesh(colonies: Colony[]) {
  const parts = colonies.map((c) => {
    const out = emptyTubes();
    tubes(c.branches, out, { radial: c.radial, id: 0, transform: c.at, flat: c.flat, tipLength: c.tipLength ?? 0.04 });
    const n = out.position.length / 3;
    const col = new Float32Array(n * 3), sway = new Float32Array(n * 4);
    const b = new THREE.Color(c.base), t = new THREE.Color(c.tip), k = new THREE.Color();
    const anchor = new THREE.Vector3().setFromMatrixPosition(c.at);
    for (let i = 0; i < n; i++) {
      k.copy(b).lerp(t, out.tip[i]);
      col.set([k.r, k.g, k.b], i * 3);
      sway.set([anchor.x, anchor.y, anchor.z, c.sway], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(out.position, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(out.normal, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSway", new THREE.BufferAttribute(sway, 4));
    g.setIndex(out.index);
    return g;
  });
  if (!parts.length) return null;
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMapIntensity: 0.45 }), {
    key: "colony",
    vertexHead: SWAY_HEAD,
    vertex: SWAY,
    color: /* glsl */ `
      float tkNear = smoothstep(6.0, 0.8, distance(vWPos, cameraPosition));
      diffuseColor.rgb *= 0.88 + 0.2 * mix(0.5, tkNoise(vWPos * 180.0), tkNear);`,
    fragNormal: /* glsl */ `
      {
        float h = tkNoise(vWPos * 160.0) * smoothstep(5.0, 0.8, distance(vWPos, cameraPosition));
        normal = tkToView(tkBump(vWPos, normalize(vWNrm), h, 0.0016));
      }`,
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts)!, mat);
  mesh.name = "colonies";
  parts.forEach((p) => p.dispose());
  return mesh;
}

/* ------------------------------------------------------------------ boulder corals */

/** A domed boulder, open underneath where it sits into the rock. */
function dome(seed: number, segs: number, lobes: number, squash: number) {
  const s = new THREE.SphereGeometry(1, segs, Math.round(segs / 2), 0, Math.PI * 2, 0, Math.PI * 0.64);
  s.deleteAttribute("uv");
  s.deleteAttribute("normal");
  const g = mergeVertices(s);
  s.dispose();
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = 1 + (fbm3(v.x * 1.6 + seed, v.y * 1.6, v.z * 1.6, 3) - 0.5) * lobes;
    v.multiplyScalar(k);
    v.y = v.y * squash - 0.12;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function brainCorals(count: number, small: boolean) {
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.4 }), {
    key: "brain",
    uniforms: { uRidge: { value: new THREE.Color("#c4a85f") }, uValley: { value: new THREE.Color("#7b7a3f") } },
    fragmentHead: /* glsl */ `
      uniform vec3 uRidge;
      uniform vec3 uValley;
      float tkMaze(vec3 p, out float aa) {
        float b = tkFbm(p * 3.4) * 96.0;
        aa = clamp(1.5 - fwidth(b) * 1.1, 0.0, 1.0);
        return smoothstep(0.05, 0.75, abs(sin(b)));
      }`,
    color: /* glsl */ `
      float tkAA;
      float tkRidge = tkMaze(vWPos, tkAA);
      tkRidge = mix(0.6, tkRidge, tkAA);
      diffuseColor.rgb = mix(uValley, uRidge, tkRidge) * vColor.rgb * (0.9 + 0.2 * tkNoise(vWPos * 37.0));`,
    fragNormal: /* glsl */ `
      {
        float aa;
        float h = mix(0.6, tkMaze(vWPos, aa), aa);
        normal = tkToView(tkBump(vWPos, normalize(vWNrm), h, 0.0035));
      }`,
  });
  const mesh = new THREE.InstancedMesh(dome(3.1, small ? 26 : 34, 0.16, 0.72), mat, count);
  mesh.name = "brain";
  return mesh;
}

export function starCorals(count: number, small: boolean) {
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.8, envMapIntensity: 0.4 }), {
    key: "star",
    uniforms: { uTissue: { value: new THREE.Color("#78683a") }, uCup: { value: new THREE.Color("#c2b77c") } },
    fragmentHead: /* glsl */ `
      uniform vec3 uTissue;
      uniform vec3 uCup;
      float tkCups(vec3 p, vec3 n) {
        vec3 w = abs(n); w /= (w.x + w.y + w.z);
        float s = 13.0;
        return texture2D(uCaustics, p.yz * s).r * w.x + texture2D(uCaustics, p.xz * s).r * w.y + texture2D(uCaustics, p.xy * s).r * w.z;
      }`,
    color: /* glsl */ `
      float tkC = clamp(tkCups(vWPos, normalize(vWNrm)), 0.0, 1.0);
      diffuseColor.rgb = mix(uTissue, uCup, tkC * 0.8) * vColor.rgb * (0.88 + 0.22 * tkNoise(vWPos * 6.0));`,
    fragNormal: /* glsl */ `
      {
        float h = clamp(tkCups(vWPos, normalize(vWNrm)), 0.0, 1.0);
        normal = tkToView(tkBump(vWPos, normalize(vWNrm), h, 0.004));
      }`,
  });
  const mesh = new THREE.InstancedMesh(dome(8.7, small ? 26 : 36, 0.5, 0.62), mat, count);
  mesh.name = "star";
  return mesh;
}

/* ------------------------------------------------------------------ sea fans */

export function seaFans(count: number) {
  const g = new THREE.PlaneGeometry(1, 1, 14, 14).translate(0, 0.5, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setZ(i, x * x * 0.35 * y + Math.sin(y * 3.0) * 0.02); // a gentle cup, like real fans
  }
  g.computeVertexNormals();
  const mat = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.4 }), {
    key: "fan",
    caustics: 0.8,
    vertexHead: /* glsl */ `varying vec2 vFan; varying float vSeed;`,
    vertex: /* glsl */ `
      vFan = uv;
      #ifdef USE_INSTANCING
        vec3 tkRoot = instanceMatrix[3].xyz;
      #else
        vec3 tkRoot = vec3(0.0);
      #endif
      vSeed = fract(tkRoot.x * 1.73 + tkRoot.z * 3.17);
      float tkPh = uTime * 0.8 + tkRoot.x * 0.7 + tkRoot.z * 0.5;
      transformed.z += (sin(tkPh) * 0.09 + sin(tkPh * 2.3) * 0.02) * uv.y * uv.y;`,
    fragmentHead: /* glsl */ `varying vec2 vFan; varying float vSeed;`,
    color: /* glsl */ `
      {
        vec2 c = vFan - vec2(0.5, 0.0);
        // the fan's outline, and a short stalk to its holdfast
        vec2 tkO = (vFan - vec2(0.5, 0.5)) * vec2(1.0, 1.06);
        float tkEdge = 0.47 + 0.03 * sin(atan(tkO.x, tkO.y) * 5.0 + vSeed * 20.0);
        float outline = smoothstep(tkEdge, tkEdge - 0.03, length(tkO));
        float stalk = step(abs(c.x), 0.022) * step(vFan.y, 0.12);
        // a net of fine mesh with thicker veins running out from the base
        float net = texture2D(uCaustics, vFan * 4.2 + vSeed * 7.0).r;
        float ang = atan(c.x, max(c.y, 0.001));
        float vein = smoothstep(0.965, 0.995, abs(cos(ang * 8.0 + vSeed * 3.0))) * smoothstep(0.95, 0.2, vFan.y);
        float solid = max(max(net * 1.3, vein), stalk);
        // far away the mesh is finer than a pixel: show the fan as a soft solid shape
        float tkPx = length(fwidth(vFan)) * 4.2 * 6.0;
        solid = mix(solid, 0.6, smoothstep(0.4, 0.9, tkPx));
        if (max(outline, stalk) * solid < 0.32) discard;
        diffuseColor.rgb *= 0.75 + 0.35 * net;
      }`,
  });
  const mesh = new THREE.InstancedMesh(g, mat, count);
  mesh.name = "fans";
  return mesh;
}

/* ------------------------------------------------------------------ sponges */

function lathe(points: [number, number][], segs: number) {
  const g = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segs);
  g.deleteAttribute("uv");
  return g;
}

/** A clump of tube sponges: open-topped tubes, dark inside. */
export function tubeSponges(seed: number, colour: string, at: THREE.Matrix4, size = 1) {
  const r = rng(seed * 59 + 2);
  const out: THREE.BufferGeometry[] = [];
  const n = 3 + Math.floor(r() * 4);
  const c = new THREE.Color(colour), dark = new THREE.Color(colour).multiplyScalar(0.35);
  for (let i = 0; i < n; i++) {
    const h = range(r, 0.18, 0.42) * size, rad = range(r, 0.028, 0.045) * size;
    const g = lathe([[rad * 0.8, -0.02], [rad, h * 0.3], [rad * 1.08, h * 0.85], [rad * 1.15, h], [rad * 0.85, h * 0.99], [rad * 0.75, h * 0.55], [rad * 0.6, h * 0.1]], 14);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) {
      const inside = Math.hypot(pos.getX(k), pos.getZ(k)) < rad * 0.95 && pos.getY(k) < h * 0.99;
      const v = inside ? dark : c;
      const j = 0.9 + noise3(pos.getX(k) * 30 + seed, pos.getY(k) * 30, pos.getZ(k) * 30) * 0.2;
      col.set([v.r * j, v.g * j, v.b * j], k * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(range(r, -0.25, 0.25), 0, range(r, -0.25, 0.25)));
    m.setPosition(range(r, -0.07, 0.07) * size, 0, range(r, -0.07, 0.07) * size);
    g.applyMatrix4(m).applyMatrix4(at);
    out.push(g);
  }
  return out;
}

/** A giant barrel sponge: ridged walls flaring to a wide, dark mouth. */
export function barrelSponge(seed: number, at: THREE.Matrix4, size = 1) {
  const r = rng(seed * 71 + 5);
  const h = range(r, 0.55, 0.85) * size, rad = range(r, 0.2, 0.28) * size;
  const g = lathe([[rad * 0.75, -0.04], [rad * 0.95, h * 0.25], [rad * 1.2, h * 0.7], [rad * 1.32, h], [rad * 1.12, h * 0.99], [rad * 0.85, h * 0.55], [rad * 0.6, h * 0.25]], 40);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color("#8d4b3b"), inner = new THREE.Color("#3a1d18");
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), z = pos.getZ(k), y = pos.getY(k);
    const rr = Math.hypot(x, z);
    const inside = rr < rad * 1.1 && y < h * 0.985 && y > h * 0.2 && rr < rad * (0.75 + (y / h) * 0.45);
    // vertical ridges and knobs on the outside
    if (!inside) {
      const a = Math.atan2(z, x);
      const k2 = 1 + Math.pow(Math.abs(Math.sin(a * 11 + seed)), 3) * 0.08 + (noise3(x * 12, y * 12, z * 12) - 0.5) * 0.05;
      pos.setX(k, x * k2);
      pos.setZ(k, z * k2);
    }
    const v = inside ? inner : c;
    const j = 0.85 + noise3(x * 20 + seed, y * 20, z * 20) * 0.3;
    col.set([v.r * j, v.g * j, v.b * j], k * 3);
  }
  g.computeVertexNormals();
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.applyMatrix4(at);
  return g;
}

export function spongeMesh(parts: THREE.BufferGeometry[]) {
  if (!parts.length) return null;
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.3 }), {
    key: "sponge",
    fragNormal: /* glsl */ `
      {
        float h = tkNoise(vWPos * 70.0) * smoothstep(6.0, 1.0, distance(vWPos, cameraPosition));
        normal = tkToView(tkBump(vWPos, normalize(vWNrm), h, 0.003));
      }`,
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts)!, mat);
  mesh.name = "sponges";
  parts.forEach((p) => p.dispose());
  return mesh;
}
