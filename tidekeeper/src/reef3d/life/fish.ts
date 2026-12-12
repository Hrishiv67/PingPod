/**
 * Reef fish, built from a few numbers per species: a lathed, laterally squashed body,
 * a tail, dorsal and anal fins and small pectorals, with the markings painted in the
 * shader. The tail beat is a travelling wave in the vertex shader, so a school of
 * hundreds costs one draw call and a matrix per fish.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { patch } from "../materials.ts";

export interface FishShape {
  /** body depth and width as a fraction of length */
  depth: number;
  width: number;
  /** where the body is deepest (0 nose, 1 tail root) */
  peak: number;
  /** depth of the tail root relative to the deepest point */
  peduncle: number;
  /** tail: 0 rounded or square, 1 deeply forked */
  fork: number;
  tailHeight: number;
  dorsal: [number, number, number]; // start, end, height
  anal: [number, number, number];
}

const BODY = 0.8; // fraction of the length that is body; the rest is tail fin

function profile(s: FishShape, t: number) {
  const rise = Math.sqrt(Math.min(1, t / s.peak));
  const fall = t <= s.peak ? 1 : s.peduncle + (1 - s.peduncle) * (0.5 + 0.5 * Math.cos((Math.PI * (t - s.peak)) / (1 - s.peak)));
  const k = t <= s.peak ? rise : fall;
  return { h: (s.depth / 2) * k, w: (s.width / 2) * k * (t <= s.peak ? 1 : Math.max(0.35, fall)) };
}

/** Fish one unit long, nose toward +z. aFish = (along 0..1 nose to tail tip, height -1..1, part, side). */
export function fishGeometry(s: FishShape, rings = 14, around = 10) {
  const parts: THREE.BufferGeometry[] = [];
  const grid = (cols: number, rows: number, at: (i: number, j: number) => [number, number, number, number, number, number]) => {
    const pos: number[] = [], fish: number[] = [], fin: number[] = [], idx: number[] = [];
    for (let i = 0; i <= cols; i++)
      for (let j = 0; j <= rows; j++) {
        const [x, y, z, part, a, b] = at(i, j);
        pos.push(x, y, z);
        fish.push(0.5 - z, 0, part, Math.sign(x));
        fin.push(a, b);
      }
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const a = i * (rows + 1) + j, b = a + rows + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aFish", new THREE.Float32BufferAttribute(fish, 4));
    g.setAttribute("aFin", new THREE.Float32BufferAttribute(fin, 2));
    g.setIndex(idx);
    return g;
  };

  // body: rings from the nose back to the tail root
  const body = (() => {
    const pos: number[] = [], fish: number[] = [], fin: number[] = [], idx: number[] = [];
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      const z = 0.5 - t * BODY;
      const { h, w } = profile(s, t);
      const belly = -0.06 * s.depth * Math.sin(Math.PI * t);
      for (let k = 0; k < around; k++) {
        const a = (k / around) * Math.PI * 2;
        const x = Math.sin(a) * w, y = Math.cos(a) * h + belly;
        pos.push(x, y, z);
        fish.push(0.5 - z, Math.cos(a), 0, Math.sign(x));
        fin.push(0, 0);
      }
    }
    for (let i = 0; i < rings; i++)
      for (let k = 0; k < around; k++) {
        const a = i * around + k, b = i * around + ((k + 1) % around);
        idx.push(a, b, a + around, b, b + around, a + around);
      }
    // close the tail root
    const cap = pos.length / 3;
    const z = 0.5 - BODY;
    pos.push(0, -0.06 * s.depth * Math.sin(Math.PI), z);
    fish.push(0.5 - z, 0, 0, 0);
    fin.push(0, 0);
    const last = rings * around;
    for (let k = 0; k < around; k++) idx.push(last + k, last + ((k + 1) % around), cap);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aFish", new THREE.Float32BufferAttribute(fish, 4));
    g.setAttribute("aFin", new THREE.Float32BufferAttribute(fin, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  })();
  parts.push(body);

  const ped = profile(s, 1).h;
  const tailLen = 1 - BODY + 0.03;
  const z0 = 0.5 - BODY + 0.03;
  // tail fin: a grid whose trailing edge is cut by the shader (forked, lunate or round)
  parts.push(grid(5, 6, (i, j) => {
    const u = i / 5, v = (j / 6) * 2 - 1;
    const H = ped + (s.tailHeight / 2 - ped) * Math.pow(u, 0.7);
    return [0, v * H, z0 - u * tailLen, 1, u, v];
  }));
  // dorsal and anal fins rise from the body's top and bottom edges
  const fin = (spec: [number, number, number], sign: number, part: number) =>
    grid(8, 2, (i, j) => {
      const t = spec[0] + (spec[1] - spec[0]) * (i / 8);
      const { h } = profile(s, t);
      const belly = -0.06 * s.depth * Math.sin(Math.PI * t);
      const f = i / 8;
      const shape = Math.pow(Math.sin(Math.PI * Math.min(1, f * 1.15)), 0.6) * (0.6 + 0.4 * f);
      const v = j / 2;
      return [0, belly + sign * (h * 0.92 + v * spec[2] * shape), 0.5 - t * BODY, part, f, v];
    });
  if (s.dorsal[2] > 0) parts.push(fin(s.dorsal, 1, 2));
  if (s.anal[2] > 0) parts.push(fin(s.anal, -1, 3));
  // pectoral fins, just behind the gills
  for (const side of [-1, 1]) {
    const t = 0.3, { h, w } = profile(s, t);
    parts.push(grid(2, 2, (i, j) => {
      const a = i / 2, b = j / 2;
      return [side * (w * 0.95 + a * 0.06), -h * 0.25 + (b - 0.5) * 0.05, 0.5 - t * BODY - a * 0.09, 4, a, b];
    }));
  }
  for (const p of parts) if (!p.attributes.normal) p.computeVertexNormals();
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

export type Species = "chromis" | "sergeant" | "yellowtail" | "silverside" | "tang" | "parrot";

interface SpeciesDef {
  shape: FishShape;
  rings: [number, number];
  around: [number, number];
  /** GLSL: set `col` from vU (nose 0 → tail 1), vY (-1 belly → 1 back), vPart, vFin */
  paint: string;
  rough: number;
  metal: number;
  swim: number; // tail-beat amplitude
}

const EYE = /* glsl */ `
  float tkEye = length(vec2((vU - 0.075) * 1.0, (vY - 0.32) * 0.18));
  col = mix(col, vec3(0.75, 0.7, 0.55), smoothstep(0.026, 0.021, tkEye) * step(vPart, 0.5));
  col = mix(col, vec3(0.02), smoothstep(0.02, 0.014, tkEye) * step(vPart, 0.5));`;

export const SPECIES: Record<Species, SpeciesDef> = {
  chromis: {
    shape: { depth: 0.36, width: 0.16, peak: 0.36, peduncle: 0.3, fork: 1, tailHeight: 0.34, dorsal: [0.28, 0.82, 0.12], anal: [0.55, 0.85, 0.1] },
    rings: [10, 8], around: [8, 6], rough: 0.4, metal: 0.15, swim: 0.05,
    paint: /* glsl */ `
      col = mix(vec3(0.55, 0.72, 0.86), vec3(0.12, 0.42, 0.85), smoothstep(-0.4, 0.5, vY));
      if (vPart > 0.5) col = vec3(0.2, 0.45, 0.85);
      if (vPart > 0.5 && vPart < 1.5) col = mix(col, vec3(0.05, 0.1, 0.2), smoothstep(0.75, 0.95, abs(vFin.y)));
      ${EYE}`,
  },
  sergeant: {
    shape: { depth: 0.52, width: 0.17, peak: 0.38, peduncle: 0.3, fork: 0.7, tailHeight: 0.42, dorsal: [0.22, 0.85, 0.14], anal: [0.52, 0.86, 0.12] },
    rings: [12, 8], around: [10, 7], rough: 0.4, metal: 0.25, swim: 0.05,
    paint: /* glsl */ `
      col = mix(vec3(0.82, 0.85, 0.8), vec3(0.88, 0.76, 0.25), smoothstep(0.1, 0.8, vY));
      float tkBars = 0.0;
      for (int i = 0; i < 5; i++) tkBars = max(tkBars, smoothstep(0.035, 0.022, abs(vU - (0.24 + float(i) * 0.12))));
      if (vPart < 0.5) col = mix(col, vec3(0.04, 0.05, 0.06), tkBars * smoothstep(-0.95, -0.6, vY));
      if (vPart > 0.5) col = vec3(0.72, 0.74, 0.7);
      ${EYE}`,
  },
  yellowtail: {
    shape: { depth: 0.3, width: 0.15, peak: 0.36, peduncle: 0.22, fork: 1, tailHeight: 0.42, dorsal: [0.3, 0.75, 0.08], anal: [0.6, 0.82, 0.07] },
    rings: [12, 8], around: [10, 7], rough: 0.35, metal: 0.35, swim: 0.04,
    paint: /* glsl */ `
      col = mix(vec3(0.86, 0.88, 0.9), vec3(0.42, 0.52, 0.72), smoothstep(0.0, 0.7, vY));
      // yellow spots on the back, and the stripe from snout to tail
      float tkSp = texture2D(uCaustics, vec2(vU * 3.0, vY * 1.2)).r;
      col = mix(col, vec3(0.92, 0.8, 0.25), smoothstep(0.35, 0.1, tkSp) * smoothstep(0.25, 0.6, vY) * 0.7);
      col = mix(col, vec3(0.95, 0.78, 0.15), smoothstep(0.13, 0.06, abs(vY - 0.02 - vU * 0.12)) * step(vPart, 0.5));
      if (vPart > 0.5 && vPart < 1.5) col = vec3(0.98, 0.8, 0.15);
      if (vPart > 1.5) col = vec3(0.85, 0.78, 0.45);
      ${EYE}`,
  },
  silverside: {
    shape: { depth: 0.2, width: 0.12, peak: 0.35, peduncle: 0.3, fork: 1, tailHeight: 0.26, dorsal: [0.45, 0.6, 0.05], anal: [0, 0, 0] },
    rings: [6, 5], around: [5, 4], rough: 0.25, metal: 0.6, swim: 0.06,
    paint: /* glsl */ `
      col = mix(vec3(0.82, 0.88, 0.9), vec3(0.45, 0.6, 0.62), smoothstep(0.1, 0.8, vY));
      col = mix(col, vec3(0.95, 0.97, 1.0), smoothstep(0.12, 0.0, abs(vY - 0.05)) * 0.8);`,
  },
  tang: {
    shape: { depth: 0.52, width: 0.15, peak: 0.42, peduncle: 0.2, fork: 0.35, tailHeight: 0.38, dorsal: [0.22, 0.9, 0.07], anal: [0.48, 0.9, 0.06] },
    rings: [14, 10], around: [10, 8], rough: 0.45, metal: 0.1, swim: 0.04,
    paint: /* glsl */ `
      col = mix(vec3(0.13, 0.22, 0.62), vec3(0.18, 0.3, 0.72), smoothstep(-0.8, 0.6, vY));
      // fine darker pinstripes along the body
      col *= 0.95 + 0.05 * sin(vY * 46.0 + vU * 8.0);
      // fins darker, edged in bright blue
      if (vPart > 1.5) col = mix(vec3(0.07, 0.12, 0.38), vec3(0.35, 0.6, 0.98), smoothstep(0.82, 0.97, vFin.y));
      if (vPart > 0.5 && vPart < 1.5) col = mix(vec3(0.08, 0.14, 0.42), vec3(0.35, 0.6, 0.98), smoothstep(0.85, 0.98, abs(vFin.y)));
      // the white spine at the tail root that gives surgeonfish their name
      col = mix(col, vec3(0.95, 0.92, 0.8), smoothstep(0.03, 0.015, length(vec2(vU - 0.77, vY * 0.05 + 0.0))) * step(vPart, 0.5));
      ${EYE}`,
  },
  parrot: {
    shape: { depth: 0.34, width: 0.2, peak: 0.4, peduncle: 0.35, fork: 0.25, tailHeight: 0.38, dorsal: [0.25, 0.85, 0.08], anal: [0.6, 0.86, 0.07] },
    rings: [14, 10], around: [12, 8], rough: 0.5, metal: 0.1, swim: 0.035,
    paint: /* glsl */ `
      // queen parrotfish: blue-green, each scale edged darker, orange lines on the face
      col = mix(vec3(0.12, 0.55, 0.52), vec3(0.22, 0.62, 0.66), smoothstep(-0.6, 0.7, vY));
      vec2 tkS = vec2(vU * 26.0, vY * 7.0 + vU * 2.0);
      tkS.x += 0.5 * mod(floor(tkS.y), 2.0);
      vec2 tkF = fract(tkS) - 0.5;
      col *= 0.82 + 0.25 * smoothstep(0.5, 0.25, length(tkF));
      float tkFace = smoothstep(0.22, 0.1, vU);
      col = mix(col, vec3(0.95, 0.55, 0.3), tkFace * smoothstep(0.08, 0.02, abs(fract(vY * 3.0 + vU * 4.0) - 0.5)) * 0.8);
      if (vPart > 0.5) col = mix(vec3(0.2, 0.5, 0.65), vec3(0.95, 0.5, 0.45), smoothstep(0.8, 1.0, max(vFin.x, abs(vFin.y))));
      ${EYE}`,
  },
};

export function fishMaterial(sp: Species) {
  const def = SPECIES[sp];
  return patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: def.rough, metalness: def.metal, envMapIntensity: 0.55 }), {
    key: `fish-${sp}`,
    caustics: 0.7,
    uniforms: { uSwim: { value: def.swim }, uFork: { value: def.shape.fork } },
    vertexHead: /* glsl */ `
      attribute vec4 aFish;
      attribute vec2 aFin;
      attribute vec3 aInst; // phase, beats per second, scatter panic
      uniform float uSwim;
      varying float vU; varying float vY; varying float vPart; varying vec2 vFin;`,
    vertex: /* glsl */ `
      vU = aFish.x; vY = aFish.y; vPart = aFish.z; vFin = aFin;
      float tkPh = uTime * aInst.y * 6.2831 + aInst.x * 6.2831;
      float tkAmp = uSwim * (1.0 + aInst.z * 1.5);
      // a wave running back along the body, growing toward the tail
      transformed.x += sin(tkPh - aFish.x * 6.0) * pow(max(aFish.x - 0.12, 0.0), 1.5) * tkAmp * 2.2;
      transformed.x -= sin(tkPh) * tkAmp * 0.25 * (1.0 - aFish.x);
      if (aFish.z > 3.5) transformed.x += aFish.w * sin(tkPh * 0.7 + 1.0) * 0.035 * aFin.x;`,
    fragmentHead: /* glsl */ `
      uniform float uFork;
      varying float vU; varying float vY; varying float vPart; varying vec2 vFin;`,
    color: /* glsl */ `
      {
        // cut the tail's trailing edge: rounded when uFork is 0, deeply forked at 1
        if (vPart > 0.5 && vPart < 1.5) {
          float tkMax = mix(1.0 - 0.28 * vFin.y * vFin.y, 0.42 + 0.58 * pow(abs(vFin.y), 1.1), uFork);
          if (vFin.x > tkMax) discard;
        }
        if (vPart > 1.5 && vPart < 3.5 && vFin.y > 0.98) discard;
        vec3 col;
        ${def.paint}
        diffuseColor.rgb = col;
        // fins are thin: a touch see-through in colour, and darker at the edge
        if (vPart > 0.5) diffuseColor.rgb *= 0.85;
      }`,
  });
}

/** One instanced mesh per species. Per-fish phase, beat rate and panic ride in aInst. */
export function fishMesh(sp: Species, count: number, small: boolean) {
  const def = SPECIES[sp];
  const g = fishGeometry(def.shape, def.rings[small ? 1 : 0], def.around[small ? 1 : 0]);
  const inst = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  inst.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("aInst", inst);
  const mesh = new THREE.InstancedMesh(g, fishMaterial(sp), count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.name = `fish-${sp}`;
  return { mesh, inst };
}
