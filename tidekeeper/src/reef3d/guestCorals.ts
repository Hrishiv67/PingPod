/**
 * Every guest's coral, hanging in the nursery, in one mesh, with the reef team's own
 * fragments filling the rest of the trees. Each fragment is grown from
 * its own seed (so no two are alike) and placed in a slot on a tree; its growth is one
 * number in a uniform array, so a coral can grow on screen without rebuilding anything.
 */
import * as THREE from "three";
import { emptyTubes, staghorn, toGeometry, tubes } from "./coral/branching.ts";
import { coralMaterial, MAX_CORALS, setGrowth, setTint } from "./coral/material.ts";
import { makeLines, makeTag, nurserySlots, type Slot } from "./nursery.ts";
import { rng } from "./motion.ts";

export interface GuestCoral {
  tag: number;
  seed: number;
  growth: number; // 0..1
  /** the colour its guest picked (CORAL_TINTS index) */
  tint?: number;
}

/** seeds for the reef team's own fragments, well clear of any guest's */
const STOCK_SEED = 70_001;

export const STAGHORN_LOOK = { base: "#a8743a", tip: "#ebdcbc", bump: 1, pits: 230, roughness: 0.78 };

export function makeNurseryCorals(corals: GuestCoral[], small: boolean) {
  const slots = nurserySlots();
  const out = emptyTubes();
  const used: Slot[] = [];
  const bySlot = new Map<number, Slot>();
  const sway: number[] = [];
  const room = Math.min(MAX_CORALS, slots.length);
  const list = corals.slice(0, room);
  // the guests' corals take the front of the trees; the reef team's own fragments fill every
  // other line, each slot always growing the same one (so a new guest only takes a slot)
  const stock = Array.from({ length: room - list.length }, (_, k) => {
    const at = list.length + k;
    const r = rng(STOCK_SEED + at * 31);
    return { seed: STOCK_SEED + at, growth: 0.7 + r() * 0.3 };
  });
  [...list, ...stock].forEach((c, i) => {
    const slot = slots[i];
    used.push(slot);
    if (i < list.length) bySlot.set(list[i].tag, slot);
    const r = rng(c.seed);
    const m = new THREE.Matrix4().makeRotationY(r() * Math.PI * 2).setPosition(slot.hang);
    const before = out.position.length / 3;
    // the first rows (where guests' own corals hang) get rounder branches than the back
    // (the reef team's, further back still, are the thinnest: there are a lot of them)
    const radial = i >= list.length ? 3 : i < 30 ? (small ? 5 : 6) : small ? 3 : 5;
    // the reef team's fragments have been on the trees longer: a little bigger than a new cutting
    tubes(staghorn(c.seed, i < list.length ? 1 : 1.2, true), out, { radial, id: i, transform: m, tipLength: 0.016 });
    const after = out.position.length / 3;
    for (let k = before; k < after; k++) sway.push(slot.anchor.x, slot.anchor.y, slot.anchor.z, slot.phase);
  });
  const geo = toGeometry(out);
  geo.setAttribute("aSway", new THREE.Float32BufferAttribute(sway, 4));
  const { mat, uniforms } = coralMaterial(STAGHORN_LOOK, "staghorn", { sway: true, tint: true });
  list.forEach((c, i) => {
    setGrowth(uniforms, i, c.growth);
    setTint(uniforms, i, c.tint ?? 0);
  });
  stock.forEach((c, k) => {
    setGrowth(uniforms, list.length + k, c.growth);
    setTint(uniforms, list.length + k, 0);
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "nursery-corals";
  const group = new THREE.Group();
  group.add(mesh);
  const lines = makeLines(used);
  if (lines) group.add(lines);
  const index = new Map(list.map((c, i) => [c.tag, i]));
  let tagMesh: ReturnType<typeof makeTag> | null = null;
  return {
    group,
    uniforms,
    /** where a guest's coral hangs */
    slotOf: (tag: number) => bySlot.get(tag) ?? null,
    setGrowth: (tag: number, g: number) => {
      const i = index.get(tag);
      if (i !== undefined) setGrowth(uniforms, i, g);
    },
    setTint: (tag: number, t: number) => {
      const i = index.get(tag);
      if (i !== undefined) setTint(uniforms, i, t);
    },
    /** the coral hanging nearest a point, if one is within half a metre */
    nearest: (p: THREE.Vector3) => {
      let best: number | null = null, bd = 0.5;
      for (const [tag, slot] of bySlot) {
        const d = slot.hang.distanceTo(p);
        if (d < bd) {
          bd = d;
          best = tag;
        }
      }
      return best;
    },
    /** the guest's own coral gets its numbered tag on the line */
    setMine: (tag: number | null) => {
      uniforms.uMine.value = tag === null ? -1 : index.get(tag) ?? -1;
      if (tagMesh) {
        group.remove(tagMesh.mesh);
        tagMesh.dispose();
        tagMesh = null;
      }
      const slot = tag === null ? undefined : bySlot.get(tag);
      if (slot && tag !== null) {
        tagMesh = makeTag(slot, String(tag).padStart(4, "0"));
        group.add(tagMesh.mesh);
      }
    },
    dispose: () => {
      tagMesh?.dispose();
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
    },
  };
}
export type NurseryCorals = ReturnType<typeof makeNurseryCorals>;
