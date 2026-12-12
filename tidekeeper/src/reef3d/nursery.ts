/**
 * The coral nursery: "coral trees" like the ones Grenada's reef teams use. A PVC trunk
 * tethered to the sand and held upright by a buoy, crossed by arms; coral fragments
 * hang from the arms on fishing line and grow in every direction.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { patch } from "./materials.ts";
import { groundY } from "./seabed.ts";

export const TREES = [
  { x: -2.3, z: -1.2, turn: 0.3 },
  { x: 0.5, z: -2.9, turn: 1.1 },
  { x: 2.8, z: -0.8, turn: 0.7 },
];
const TIERS = 5;
/** where fragments hang along each arm, out from the trunk: three to an arm, as a full tree is */
const REACHES = [0.2, 0.37, 0.54];
const ANCHOR_H = 0.55; // tether length from the sand to the bottom of the trunk
const TRUNK = 2.5;

export interface Slot {
  tree: number;
  attach: THREE.Vector3; // where the line ties to the arm
  hang: THREE.Vector3; // centre of the fragment
  phase: number; // sway phase, shared with its tree
  anchor: THREE.Vector3; // the tree's tether point
}

/** Where every fragment can hang, nearest the camera's usual view first. */
export function nurserySlots(): Slot[] {
  const slots: Slot[] = [];
  TREES.forEach((t, ti) => {
    const anchor = new THREE.Vector3(t.x, groundY(t.x, t.z), t.z);
    for (let k = 0; k < TIERS; k++) {
      const y = anchor.y + ANCHOR_H + 0.42 + k * 0.42;
      const turn = t.turn + (k % 2) * (Math.PI / 4);
      for (let a = 0; a < 4; a++) {
        const ang = turn + (a * Math.PI) / 2;
        REACHES.forEach((reach, ri) => {
          const attach = new THREE.Vector3(t.x + Math.cos(ang) * reach, y, t.z + Math.sin(ang) * reach);
          const drop = 0.12 + ((k + a + ri) % 3) * 0.025;
          slots.push({ tree: ti, attach, hang: attach.clone().setY(y - drop), phase: ti * 2.1, anchor });
        });
      }
    }
  });
  // fill the front of the nursery first, middle tiers before the top and bottom
  return slots.sort((a, b) => score(a) - score(b));
}
const score = (s: Slot) => -s.hang.z * 0.6 + Math.abs(s.hang.y - 1.9) * 0.9 + Math.abs(s.hang.x) * 0.25;

/** Sway shared by the trees and everything hanging from them, so nothing comes apart. */
export const SWAY_GLSL = /* glsl */ `
vec3 tkTreeSway(vec3 p, vec4 s) {
  float h = max(p.y - s.y, 0.0) / ${(TRUNK + ANCHOR_H).toFixed(2)};
  float ph = uTime * 0.42 + s.w;
  return vec3(sin(ph) * 0.05 + sin(ph * 2.3) * 0.012, 0.0, cos(ph * 0.83) * 0.035) * h;
}`;

function withSway(g: THREE.BufferGeometry, anchor: THREE.Vector3, phase: number) {
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([anchor.x, anchor.y, anchor.z, phase], i * 4);
  g.setAttribute("aSway", new THREE.BufferAttribute(a, 4));
  return g;
}

export function makeTrees() {
  const pvc: THREE.BufferGeometry[] = [];
  const line: THREE.BufferGeometry[] = [];
  const buoys: THREE.BufferGeometry[] = [];
  const cyl = (a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 10) => {
    const len = a.distanceTo(b);
    const g = new THREE.CylinderGeometry(r, r, len, seg, 1, false);
    g.translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.applyQuaternion(q);
    g.translate(a.x, a.y, a.z);
    g.deleteAttribute("uv");
    return g;
  };
  TREES.forEach((t, ti) => {
    const anchor = new THREE.Vector3(t.x, groundY(t.x, t.z), t.z);
    const phase = ti * 2.1;
    const bottom = anchor.clone().setY(anchor.y + ANCHOR_H);
    const top = bottom.clone().setY(bottom.y + TRUNK);
    pvc.push(withSway(cyl(bottom, top, 0.026, 12), anchor, phase));
    // tether, and the screw anchor in the sand
    line.push(withSway(cyl(anchor.clone().setY(anchor.y - 0.05), bottom, 0.006, 5), anchor, phase));
    pvc.push(withSway(cyl(anchor.clone().setY(anchor.y - 0.06), anchor.clone().setY(anchor.y + 0.05), 0.05, 10), anchor, phase));
    for (let k = 0; k < TIERS; k++) {
      const y = bottom.y + 0.42 + k * 0.42;
      const turn = t.turn + (k % 2) * (Math.PI / 4);
      for (let a = 0; a < 2; a++) {
        const ang = turn + (a * Math.PI) / 2;
        const d = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)).multiplyScalar(0.6);
        pvc.push(withSway(cyl(new THREE.Vector3(t.x, y, t.z).sub(d), new THREE.Vector3(t.x, y, t.z).add(d), 0.011, 8), anchor, phase));
      }
    }
    const buoy = new THREE.SphereGeometry(0.17, 20, 14);
    buoy.scale(1, 0.92, 1);
    buoy.translate(top.x, top.y + 0.2, top.z);
    buoy.deleteAttribute("uv");
    buoys.push(withSway(buoy, anchor, phase));
    line.push(withSway(cyl(top, top.clone().setY(top.y + 0.06), 0.008, 5), anchor, phase));
  });
  const swayPatch = {
    vertexHead: /* glsl */ `attribute vec4 aSway;\n${SWAY_GLSL}`,
    vertex: /* glsl */ `transformed += tkTreeSway(transformed, aSway);`,
  };
  const fouled = /* glsl */ `
    float tkFoul = smoothstep(0.35, 0.75, tkNoise(vWPos * 9.0)) * 0.55 + smoothstep(2.4, 0.2, vWPos.y) * 0.25;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.34, 0.18), tkFoul);`;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(mergeGeometries(pvc)!, patch(new THREE.MeshStandardMaterial({ color: "#e9e6dc", roughness: 0.6, envMapIntensity: 0.5 }), { key: "pvc", ...swayPatch, color: fouled })));
  group.add(new THREE.Mesh(mergeGeometries(line)!, patch(new THREE.MeshStandardMaterial({ color: "#d8d4c6", roughness: 0.5 }), { key: "line", caustics: 0.4, ...swayPatch })));
  group.add(new THREE.Mesh(mergeGeometries(buoys)!, patch(new THREE.MeshStandardMaterial({ color: "#f1efe8", roughness: 0.35, envMapIntensity: 0.8 }), { key: "buoy", ...swayPatch, color: fouled })));
  group.name = "trees";
  return group;
}

/** The fishing lines from the arms down to each occupied fragment. */
export function makeLines(slots: Slot[]) {
  if (!slots.length) return null;
  const parts = slots.map((s) => {
    const len = s.attach.distanceTo(s.hang);
    const g = new THREE.CylinderGeometry(0.0022, 0.0022, len, 4, 1, true);
    g.translate(s.hang.x, s.hang.y + len / 2, s.hang.z);
    g.deleteAttribute("uv");
    return withSway(g, s.anchor, s.phase);
  });
  return new THREE.Mesh(
    mergeGeometries(parts)!,
    patch(new THREE.MeshStandardMaterial({ color: "#e8e6df", roughness: 0.3, transparent: true, opacity: 0.75 }), {
      key: "monofilament",
      caustics: 0,
      vertexHead: /* glsl */ `attribute vec4 aSway;\n${SWAY_GLSL}`,
      vertex: /* glsl */ `transformed += tkTreeSway(transformed, aSway);`,
    }),
  );
}

/**
 * The numbered tag on a guest's own line, just above their fragment, the way real
 * nurseries mark each fragment. Plum, with the coral's number printed on both faces.
 */
export function makeTag(slot: Slot, label: string) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 160;
  const g = c.getContext("2d")!;
  g.fillStyle = "#6d2158";
  g.fillRect(0, 0, 256, 160);
  g.fillStyle = "#3b0f2f";
  g.beginPath();
  g.arc(128, 24, 10, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.font = "600 76px 'Avenir Next', Avenir, 'Nunito Sans', system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, 128, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const geo = new THREE.BoxGeometry(0.036, 0.0225, 0.0025);
  const out = new THREE.Vector2(slot.hang.x - slot.anchor.x, slot.hang.z - slot.anchor.z);
  geo.rotateY(Math.atan2(out.x, out.y));
  geo.translate(slot.hang.x, slot.hang.y + 0.05, slot.hang.z);
  withSway(geo, slot.anchor, slot.phase);
  const mat = patch(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.14 }), {
    key: "tag",
    caustics: 0.6,
    vertexHead: /* glsl */ `attribute vec4 aSway;\n${SWAY_GLSL}`,
    vertex: /* glsl */ `transformed += tkTreeSway(transformed, aSway);`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "my-tag";
  return {
    mesh,
    dispose() {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}
