/**
 * Garden eels: a colony standing out of their burrows in the open sand, each a thin
 * body leaning into the current to pick plankton off it, swaying, now and then dipping.
 * Come close and they sink back into the sand, then ease out again once you're past.
 */
import * as THREE from "three";
import { patch } from "../materials.ts";
import { groundY } from "../seabed.ts";
import { range, rng } from "../motion.ts";

export const EEL_COLONIES = [
  { x: 3.4, z: 2.3, rx: 1.5, rz: 1.0, n: 34 },
  { x: -1.4, z: 3.3, rx: 1.0, rz: 0.7, n: 16 },
  { x: 6.6, z: -2.6, rx: 0.9, rz: 0.8, n: 12 },
];

export function makeGardenEels(small: boolean) {
  const r = rng(3131);
  // a thin body, 1 unit tall, its burrow at y 0; a slightly fuller head at the top
  const geo = new THREE.CylinderGeometry(0.0075, 0.0075, 1, 6, 10, false);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const k = y > 0.9 ? 1.25 - (y - 0.9) * 6 : 1;
    pos.setX(i, pos.getX(i) * Math.max(0.2, k));
    pos.setZ(i, pos.getZ(i) * Math.max(0.2, k));
  }
  geo.computeVertexNormals();
  const total = EEL_COLONIES.reduce((a, c) => a + Math.round(c.n * (small ? 0.7 : 1)), 0);
  const mat = patch(new THREE.MeshStandardMaterial({ color: "#9c9470", roughness: 0.6, envMapIntensity: 0.5 }), {
    key: "garden-eel",
    caustics: 0.8,
    vertex: /* glsl */ `
      {
        vec3 root = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float seed = fract(sin(dot(root.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float h = position.y;
        // sink into the burrow when the camera is close, ease back out once it's gone
        float near = distance(cameraPosition, root);
        float tkOut = smoothstep(1.1, 2.4, near);
        // and now and then, on their own, dip and come back
        tkOut *= 0.55 + 0.45 * smoothstep(0.15, 0.4, fract(uTime * 0.05 + seed * 7.0));
        transformed.y = position.y * tkOut;
        // lean into the current and sway; the head nods as it picks at plankton
        float ph = uTime * (0.7 + seed * 0.4) + seed * 30.0;
        float hh = h * tkOut;
        transformed.x += (0.09 + sin(ph) * 0.04) * hh * hh;
        transformed.z += cos(ph * 0.8) * 0.03 * hh * hh;
        transformed.x += sin(ph * 3.0) * 0.012 * smoothstep(0.75, 1.0, h) * tkOut;
      }`,
    color: /* glsl */ `
      {
        // fine pale speckles on a brown-grey body
        float sp = step(0.82, tkNoise(vWPos * 90.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.9, 0.78), sp * 0.6);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, total);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let i = 0;
  for (const c of EEL_COLONIES) {
    const n = Math.round(c.n * (small ? 0.7 : 1));
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2, rad = Math.sqrt(r());
      const x = c.x + Math.cos(a) * rad * c.rx, z = c.z + Math.sin(a) * rad * c.rz;
      // all lean the same way, into the current
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.4 + range(r, -0.2, 0.2));
      const len = range(r, 0.26, 0.42);
      s.set(1, len, 1);
      mesh.setMatrixAt(i++, m.compose(p.set(x, groundY(x, z) - 0.01, z), q, s));
    }
  }
  mesh.count = i;
  mesh.name = "garden-eels";
  mesh.frustumCulled = false;
  return mesh;
}
