/**
 * Touching the reef. A tap on a coral pulls its polyps in and jiggles it on its line;
 * a tap on the water sends nearby fish darting off (and, at night, sets the plankton
 * sparking). A sideways drag swings the camera a little and it springs back when let go;
 * an up-and-down drag is left to the page, so the scene never traps scrolling.
 */
import * as THREE from "three";
import type { Engine } from "./engine.ts";
import type { Director } from "./camera.ts";

export interface TouchOptions {
  /** a guest's coral was tapped */
  onCoral?: (tag: number) => void;
  /** turn the drag-to-swing off (e.g. while the dive is scrubbing) */
  canSwing?: () => boolean;
}

export function attachTouch(engine: Engine, director: Director, o: TouchOptions = {}) {
  const canvas = engine.canvas;
  canvas.style.touchAction = "pan-y";
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down: { x: number; y: number; id: number; at: number; swinging: boolean; lastSpark: number } | null = null;

  const aim = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, engine.camera);
  };

  const tap = (e: PointerEvent) => {
    aim(e);
    const w = engine.world;
    const targets: THREE.Object3D[] = [w.reef.group];
    if (w.nursery) targets.push(w.nursery.group);
    const hit = ray.intersectObjects(targets, true)[0];
    const t = engine.time;
    if (hit && hit.object.name === "nursery-corals" && w.nursery) {
      w.touchCoral(hit.point, t);
      const tag = w.nursery.nearest(hit.point);
      if (tag !== null) o.onCoral?.(tag);
    }
    const p = hit && hit.distance < 7 ? hit.point.clone() : ray.ray.at(hit ? Math.min(hit.distance, 5) : 5, new THREE.Vector3());
    w.life.scatter(p, 2.2);
    w.spark(p, t);
  };

  const onDown = (e: PointerEvent) => {
    if (down) return;
    down = { x: e.clientX, y: e.clientY, id: e.pointerId, at: performance.now(), swinging: false, lastSpark: 0 };
  };
  const onMove = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.swinging && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2 && (o.canSwing?.() ?? true)) {
      down.swinging = true;
      canvas.setPointerCapture?.(e.pointerId);
    }
    if (down.swinging) {
      const r = canvas.getBoundingClientRect();
      director.swing((-dx / r.width) * 1.4, (dy / r.height) * 0.5);
      // at night a finger trailing through the water leaves sparks behind it
      const now = performance.now();
      if (now - down.lastSpark > 110) {
        down.lastSpark = now;
        aim(e);
        engine.world.spark(ray.ray.at(2.4, new THREE.Vector3()), engine.time);
      }
    }
  };
  const onUp = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return;
    const wasTap = !down.swinging && performance.now() - down.at < 450 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10;
    if (down.swinging) director.letGo();
    down = null;
    if (wasTap) tap(e);
  };
  const onCancel = () => {
    if (down?.swinging) director.letGo();
    down = null;
  };

  canvas.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);
  return () => {
    canvas.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
  };
}
