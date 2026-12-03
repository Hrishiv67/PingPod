/**
 * A spotted eagle ray: a dark diamond of a body covered in white spots, pale beneath,
 * a duck-bill snout and a long whip of a tail. Its wings beat slowly in a wave that
 * runs out to the tips.
 */
import * as THREE from "three";
import { patch } from "../materials.ts";

/** Half-span 1, nose toward +z. */
function rayGeometry(cols = 28, rows = 14) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  // leading and trailing edge of the wing at |x| (0 centre .. 1 tip)
  // a rounded duck-bill snout ahead of swept-back wings that end in points
  const front = (a: number) => Math.max(a < 0.13 ? 0.37 * Math.sqrt(1 - (a / 0.13) ** 2) : -1, 0.2 - 0.55 * Math.pow(a, 1.2));
  const back = (a: number) => -0.3 - 0.08 * a + 0.05 * Math.sin(Math.PI * a);
  const thick = (a: number, b: number) => (0.1 * Math.exp(-(a * a) / 0.018) + 0.03 * (1 - a) ** 2) * Math.pow(Math.sin(Math.PI * b), 0.7) + 0.002;
  for (const surf of [1, -1]) {
    const start = pos.length / 3;
    for (let i = 0; i <= cols; i++) {
      const x = (i / cols) * 2 - 1, a = Math.abs(x);
      for (let j = 0; j <= rows; j++) {
        const b = j / rows;
        const z = back(a) + (front(a) - back(a)) * b;
        pos.push(x, surf * thick(a, b) * (surf > 0 ? 1 : 0.55), z);
        uv.push(x, z);
      }
    }
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const a = start + i * (rows + 1) + j, c = a + rows + 1;
        if (surf > 0) idx.push(a, a + 1, c, a + 1, c + 1, c);
        else idx.push(a, c, a + 1, a + 1, c, c + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aRay", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function tailGeometry() {
  const g = new THREE.CylinderGeometry(0.0015, 0.007, 1.7, 5, 20, true);
  g.rotateX(-Math.PI / 2).translate(0, 0, -0.3 - 0.85);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) a.set([0, g.attributes.position.getZ(i)], i * 2);
  g.setAttribute("aRay", new THREE.BufferAttribute(a, 2));
  g.deleteAttribute("uv");
  return g;
}

export function createRay() {
  const flap = { value: 0 };
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.72, envMapIntensity: 0.3, side: THREE.DoubleSide }), {
    key: "ray",
    caustics: 0.9,
    uniforms: { uFlap: flap },
    vertexHead: /* glsl */ `attribute vec2 aRay; uniform float uFlap; varying vec2 vRay; varying float vTop;`,
    vertex: /* glsl */ `
      vRay = aRay;
      vTop = step(0.0, position.y);
      float a = abs(position.x);
      // a slow beat running out along the wings
      transformed.y += sin(uFlap - a * 1.3) * 0.2 * pow(a, 1.5);
      // the tail trails and swings
      if (position.z < -0.32) {
        float k = (-position.z - 0.32);
        transformed.x += sin(uFlap * 0.5 - k * 2.2) * 0.06 * k;
        transformed.y += sin(uFlap - 1.6) * 0.03 * k;
      }`,
    fragmentHead: /* glsl */ `varying vec2 vRay; varying float vTop;`,
    color: /* glsl */ `
      {
        vec3 top = vec3(0.035, 0.05, 0.085);
        // small white spots and rings, uneven in size, scattered on a jittered grid
        vec2 g = vRay * vec2(15.0, 15.0);
        vec2 cell = floor(g);
        float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5);
        vec2 c = cell + 0.5 + (vec2(h, fract(h * 7.13)) - 0.5) * 0.6;
        float d = length(g - c);
        float r = 0.12 + 0.16 * fract(h * 3.7);
        float spot = smoothstep(r, r - 0.05, d);
        if (fract(h * 11.3) > 0.6) spot *= smoothstep(r * 0.45, r * 0.6, d); // a ring
        top = mix(top, vec3(0.9, 0.92, 0.93), spot * step(0.3, h));
        vec3 under = vec3(0.92, 0.93, 0.9);
        diffuseColor.rgb = mix(under, top, gl_FrontFacing ? vTop : 1.0 - vTop);
        if (vRay.y < -0.4) diffuseColor.rgb = vec3(0.04, 0.05, 0.07);
      }`,
  });
  const group = new THREE.Group();
  group.name = "eagle-ray";
  group.add(new THREE.Mesh(rayGeometry(), mat), new THREE.Mesh(tailGeometry(), mat));
  group.traverse((o) => (o.frustumCulled = false));
  return {
    group,
    pose(t: number) {
      flap.value = t * 1.4;
    },
  };
}
