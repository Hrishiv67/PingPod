/**
 * The floor of La Sagesse bay: rippled white sand, limestone rock furred with algae,
 * and a meadow of turtle grass that leans with the surge.
 */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { patch } from "./materials.ts";
import { fbm3, noise3 } from "./noise.ts";
import { rng, range } from "./motion.ts";

/** Height of the sand at (x, z). The nursery sits in a flat sandy clearing at the origin. */
export function groundY(x: number, z: number) {
  const clearing = Math.min(1, Math.hypot(x * 0.8, z + 1) / 6);
  const dunes = (fbm3(x * 0.07, 0, z * 0.07, 3) - 0.5) * 1.6;
  const swell = Math.sin(x * 0.21 + z * 0.13) * 0.18;
  const slope = -Math.max(0, -z - 8) * 0.12; // the bottom falls away toward the open sea
  return (dunes + swell) * clearing * clearing + slope;
}

export function makeSand(size = 110, segs = 180) {
  const geo = new THREE.PlaneGeometry(size, size, segs, segs).rotateX(-Math.PI / 2);
  geo.translate(0, 0, -size * 0.18);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), sand = new THREE.Color("#efe3c6"), dark = new THREE.Color("#b9ad8c"), algae = new THREE.Color("#9da36f");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, groundY(x, z));
    const n = fbm3(x * 0.35, 3.1, z * 0.35, 3);
    const patchy = fbm3(x * 0.08, 9.4, z * 0.08, 2);
    c.copy(sand).lerp(dark, Math.max(0, n - 0.45) * 1.2).lerp(algae, Math.max(0, patchy - 0.58) * 1.6);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.25 }), {
    key: "sand",
    caustics: 1.25,
    color: /* glsl */ `
      diffuseColor.rgb *= 0.9 + 0.16 * tkNoise(vWPos * 22.0);`,
    fragNormal: /* glsl */ `
      {
        // wave-built ripples in the sand, faded out with distance so they never shimmer
        float d = distance(vWPos, cameraPosition);
        float amp = 0.11 * smoothstep(26.0, 4.0, d);
        vec2 dir = normalize(vec2(0.82, 0.57));
        float warp = tkNoise(vec3(vWPos.xz * 0.45, 1.0)) * 5.0;
        float ph = dot(vWPos.xz, dir) * 9.0 + warp;
        vec2 g = dir * cos(ph) * amp + vec2(tkNoise(vec3(vWPos.xz * 3.0, 2.0)) - 0.5) * amp * 0.6;
        vec3 wn = normalize(normalize(vWNrm) + vec3(-g.x, 0.0, -g.y));
        normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "sand";
  return mesh;
}

/** One lumpy limestone rock: a displaced sphere, flattened, with algae on its upper faces. */
function rockGeometry(seed: number, detail: number) {
  // weld the icosahedron first, so the displaced rock is smooth rather than faceted
  const ico = new THREE.IcosahedronGeometry(1, detail);
  ico.deleteAttribute("normal");
  ico.deleteAttribute("uv");
  const g = mergeVertices(ico);
  ico.dispose();
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const stone = new THREE.Color("#8a7c60"), turf = new THREE.Color("#6e7c32"), pink = new THREE.Color("#d0709c"), dark = new THREE.Color("#33302a");
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = fbm3(v.x * 1.4 + seed, v.y * 1.4, v.z * 1.4, 4);
    let k = 0.7 + n * 0.66 + (noise3(v.x * 3.4 + seed, v.y * 3.4, v.z * 3.4) - 0.5) * 0.24 + (noise3(v.x * 8 + seed, v.y * 8, v.z * 8) - 0.5) * 0.07;
    // pockets and holes worn into the limestone
    const pit = Math.max(0, noise3(v.x * 2.6 + 40, v.y * 2.6 + seed, v.z * 2.6) - 0.64) * 1.4;
    k -= pit;
    v.multiplyScalar(k);
    // reef rock is worn flat on top and undercut below
    if (v.y > 0.35) v.y = 0.35 + (v.y - 0.35) * 0.45;
    if (v.y < -0.2) { v.x *= 0.88; v.z *= 0.88; }
    pos.setXYZ(i, v.x, v.y, v.z);
    const top = Math.max(0, v.y + 0.1);
    const cavity = Math.min(1, Math.max(0, 0.95 - k) * 1.6 + pit * 2.2);
    c.copy(stone)
      .lerp(turf, Math.min(1, top * 1.1) * (0.4 + 0.6 * noise3(v.x * 3, v.y * 3 + seed, v.z * 3)))
      .lerp(pink, Math.max(0, noise3(v.x * 4 + 9, v.y * 4, v.z * 4 + seed) - 0.6) * 1.8)
      .lerp(dark, cavity * 0.85);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

export interface RockSpot { x: number; z: number; w: number; h: number; d?: number; rot?: number; sink?: number }

/** Each rock's geometry in world space, kept apart so corals can be placed on them. */
export function rockParts(spots: RockSpot[], detail = 12, seed = 21) {
  const r = rng(seed);
  return spots.map((s, i) => {
    const g = rockGeometry(seed + i * 3.7, detail);
    g.scale(s.w, s.h, s.d ?? s.w * range(r, 0.7, 1.1));
    g.rotateY(s.rot ?? r() * Math.PI);
    g.translate(s.x, groundY(s.x, s.z) + s.h * (0.45 - (s.sink ?? 0.15)), s.z);
    return g;
  });
}

export function makeRocks(spots: RockSpot[], detail = 12, seed = 21, given?: THREE.BufferGeometry[]) {
  const parts = given ?? rockParts(spots, detail, seed);
  const geo = mergeGeometries(parts)!;
  const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.3 }), {
    key: "rock",
    color: /* glsl */ `
      {
        // pink coralline algae in soft patches over the turf
        float near = smoothstep(14.0, 2.0, distance(vWPos, cameraPosition));
        float coralline = smoothstep(0.6, 0.78, tkNoise(vWPos * 3.5 + 3.0)) * (0.4 + 0.6 * tkNoise(vWPos * 14.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.58, 0.34, 0.44), coralline * 0.3);
        diffuseColor.rgb = tkAlgae(diffuseColor.rgb, vWPos, normalize(vWNrm));
        diffuseColor.rgb *= 0.78 + 0.36 * mix(0.5, tkNoise(vWPos * 16.0), 0.4 + 0.6 * near);
      }`,
    fragNormal: /* glsl */ `
      {
        float near = smoothstep(12.0, 1.5, distance(vWPos, cameraPosition));
        float h = tkNoise(vWPos * 5.0) * 0.65 + tkNoise(vWPos * 19.0) * 0.35 * near;
        normal = tkToView(tkBump(vWPos, normalize(vWNrm), h, 0.06));
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "rocks";
  return mesh;
}

/** Turtle grass: thin ribbons that lean and recover with the surge. */
export function makeSeagrass(area: { x: [number, number]; z: [number, number] }, count: number, seed = 5) {
  const r = rng(seed);
  const blade = new THREE.PlaneGeometry(0.014, 1, 1, 5).translate(0, 0.5, 0);
  const mat = patch(new THREE.MeshStandardMaterial({ color: "#5fae3c", side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.4 }), {
    key: "grass",
    caustics: 0.9,
    vertex: /* glsl */ `
      {
        vec3 root = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float h = position.y;
        float phase = uTime * 0.9 + root.x * 0.6 + root.z * 0.4;
        float sway = sin(phase) * 0.6 + sin(phase * 1.7 + 1.3) * 0.25;
        transformed.x += sway * h * h * 0.16;
        transformed.z += cos(phase * 0.8) * h * h * 0.06;
      }`,
    color: /* glsl */ `
      diffuseColor.rgb *= mix(0.55, 1.15, clamp(vWPos.y * 2.4 - 0.1, 0.0, 1.0));`,
  });
  const mesh = new THREE.InstancedMesh(blade, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  let placed = 0;
  for (let i = 0; placed < count && i < count * 4; i++) {
    const x = range(r, area.x[0], area.x[1]), z = range(r, area.z[0], area.z[1]);
    // clumps, not an even carpet
    if (fbm3(x * 0.4, 7.7, z * 0.4, 2) < 0.42 + r() * 0.1) continue;
    e.set(range(r, -0.15, 0.15), r() * Math.PI, range(r, -0.15, 0.15));
    q.setFromEuler(e);
    s.set(range(r, 0.8, 1.4), range(r, 0.18, 0.42), 1);
    p.set(x, groundY(x, z) - 0.01, z);
    mesh.setMatrixAt(placed++, m.compose(p, q, s));
  }
  mesh.count = placed;
  mesh.name = "seagrass";
  return mesh;
}
