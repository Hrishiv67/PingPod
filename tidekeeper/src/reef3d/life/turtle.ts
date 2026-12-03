/**
 * A hawksbill turtle: amber tortoiseshell with overlapping scutes and a serrated back
 * edge, a narrow pointed beak, dark head plates edged in cream, and long front flippers
 * that "fly" it slowly around the reef.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { patch } from "../materials.ts";

function tagged(g: THREE.BufferGeometry, part: number) {
  g.deleteAttribute("uv");
  const n = g.attributes.position.count;
  g.setAttribute("aPart", new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
  return g;
}

function shell() {
  const g = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 0.29, y = p.getY(i) * 0.12, z = p.getZ(i) * 0.37;
    const back = Math.max(0, -z / 0.37);
    x *= 1 - 0.38 * back * back; // narrows to the tail
    y += 0.016 * Math.exp(-x * x * 90) * (1 - back * 0.5); // a low keel down the middle
    // the hawksbill's saw-toothed back edge
    if (y < 0.02 && back > 0.35) z -= 0.012 * Math.max(0, Math.sin(Math.atan2(x, -z) * 14));
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return tagged(g, 0);
}

function plastron() {
  const g = new THREE.SphereGeometry(1, 28, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  g.scale(0.26, 0.05, 0.33);
  return tagged(g, 1);
}

function head() {
  const h = new THREE.SphereGeometry(1, 20, 14);
  const p = h.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const beak = Math.max(0, z) ** 2;
    p.setXYZ(i, p.getX(i) * 0.068 * (1 - beak * 0.45), p.getY(i) * 0.062 * (1 - beak * 0.3) - beak * 0.012, z * 0.11);
  }
  h.computeVertexNormals();
  h.translate(0, 0.005, 0.43);
  const neck = new THREE.CylinderGeometry(0.05, 0.06, 0.12, 14, 1, true).rotateX(Math.PI / 2).translate(0, -0.005, 0.35);
  return [tagged(h, 2), tagged(neck, 2)];
}

/** A flipper reaching out along +x (or -x), root at the origin. */
function flipper(len: number, wide: number, sweep: number, side: 1 | -1) {
  const g = new THREE.SphereGeometry(1, 18, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + 1) / 2; // 0 root → 1 tip
    const taper = Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15)) ** 0.7;
    const x = u * len;
    const z = p.getZ(i) * wide * taper - sweep * u * u;
    const y = p.getY(i) * 0.02 * taper;
    p.setXYZ(i, side * x, y, z);
  }
  if (side < 0) {
    const idx = g.index!;
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i);
      idx.setX(i, idx.getX(i + 1));
      idx.setX(i + 1, a);
    }
  }
  g.computeVertexNormals();
  return tagged(g, 2);
}

export function createTurtle() {
  const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.55, envMapIntensity: 0.7 }), {
    key: "turtle",
    caustics: 0.8,
    vertexHead: /* glsl */ `attribute float aPart; varying float vPart; varying vec3 vObj;`,
    vertex: /* glsl */ `vPart = aPart; vObj = position;`,
    fragmentHead: /* glsl */ `varying float vPart; varying vec3 vObj;`,
    color: /* glsl */ `
      {
        vec3 col;
        if (vPart < 0.5) {
          // tortoiseshell: amber and dark brown streaks, scute seams between plates
          float seam = texture2D(uCaustics, vObj.xz * vec2(2.6, 2.0) + 0.3).r;
          float streak = tkNoise(vec3(vObj.x * 30.0, vObj.z * 8.0, 1.0)) * 0.6 + tkNoise(vObj * 18.0) * 0.4;
          col = mix(vec3(0.62, 0.38, 0.12), vec3(0.18, 0.09, 0.04), smoothstep(0.35, 0.72, streak));
          col = mix(col, vec3(0.86, 0.62, 0.28), smoothstep(0.75, 0.9, tkNoise(vObj * 26.0)) * 0.6);
          col = mix(col, vec3(0.1, 0.06, 0.03), smoothstep(0.35, 0.9, seam) * 0.8);
        } else if (vPart < 1.5) {
          col = vec3(0.85, 0.76, 0.52);
        } else {
          // dark scale plates edged in cream
          float edge = texture2D(uCaustics, (vObj.xz + vObj.yy * 0.5) * 9.0).r;
          col = mix(vec3(0.22, 0.15, 0.09), vec3(0.82, 0.7, 0.45), smoothstep(0.3, 0.9, edge));
        }
        diffuseColor.rgb = col;
      }`,
  });
  const body = new THREE.Mesh(mergeGeometries([shell(), plastron(), ...head()])!, mat);
  const group = new THREE.Group();
  group.name = "turtle";
  group.add(body);
  const pivots: { pivot: THREE.Object3D; side: number; front: boolean }[] = [];
  for (const side of [1, -1] as const) {
    const front = new THREE.Object3D();
    front.position.set(side * 0.2, -0.015, 0.2);
    front.add(new THREE.Mesh(flipper(0.44, 0.11, 0.18, side), mat));
    const rear = new THREE.Object3D();
    rear.position.set(side * 0.14, -0.02, -0.27);
    rear.rotation.y = side * -0.7;
    rear.add(new THREE.Mesh(flipper(0.15, 0.06, 0.04, side), mat));
    group.add(front, rear);
    pivots.push({ pivot: front, side, front: true }, { pivot: rear, side, front: false });
  }
  group.traverse((o) => (o.frustumCulled = false));
  return {
    group,
    /** stroke 0..1 drives the flippers; 1 stroke ≈ 4 s for a cruising hawksbill */
    pose(t: number) {
      for (const p of pivots) {
        if (p.front) {
          const ph = t * 1.5;
          p.pivot.rotation.z = p.side * (Math.sin(ph) * 0.55 - 0.1);
          p.pivot.rotation.y = p.side * (Math.cos(ph) * 0.35 + 0.25);
          p.pivot.rotation.x = Math.cos(ph) * 0.25;
        } else {
          p.pivot.rotation.z = p.side * Math.sin(t * 1.5 + 1.2) * 0.2;
        }
      }
    },
  };
}
