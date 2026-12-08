/**
 * Touching the reef. A tap on anything names it (fish, turtle, ray, coral, sponge, the
 * coral trees, the restoration site) and a tap on a guest's coral pulls its polyps in.
 * A tap on open water sends nearby fish darting off (and, at night, sets the plankton
 * sparking). With a mouse, whatever is under the pointer lights up the cursor.
 *
 * Dragging looks around. In "swing" (a phone page that scrolls) only a sideways drag
 * turns the view, a little, and it springs back; up-and-down is left to the page. In
 * "free" (the lobby, the studio) a drag turns right round the subject and stays, and
 * the wheel moves in and out.
 */
import * as THREE from "three";
import type { Engine } from "./engine.ts";
import type { Director } from "./camera.ts";
import { pickReef, type ReefPick } from "./pick.ts";

export type Look = "swing" | "free";

export interface TouchOptions {
  /** something was tapped */
  onPick?: (p: ReefPick) => void;
  /** what's under the mouse changed (null: nothing) */
  onHover?: (p: ReefPick | null, at: { x: number; y: number }) => void;
  /** a guest's coral was tapped */
  onCoral?: (tag: number) => void;
  /** turn looking around off (e.g. while the dive is scrubbing) */
  canSwing?: () => boolean;
  look?: () => Look;
}

export function attachTouch(engine: Engine, director: Director, o: TouchOptions = {}) {
  const canvas = engine.canvas;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const look = () => o.look?.() ?? "swing";
  let down: { x: number; y: number; id: number; at: number; swinging: boolean; lastSpark: number; yaw: number; pitch: number; mouse: boolean } | null = null;
  let hoverAt = 0, hoverTimer = 0, hovered: string | null = null;

  const setNdc = (e: { clientX: number; clientY: number }) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };

  const applyLook = () => {
    const free = look() === "free";
    director.free = free;
    // a phone page scrolls up and down through the reef; a free view keeps every drag
    canvas.style.touchAction = free ? "none" : "pan-y";
  };
  applyLook();

  const tap = (e: PointerEvent) => {
    setNdc(e);
    const w = engine.world;
    const t = engine.time;
    const pick = pickReef(w, engine.camera, ndc, e.pointerType === "mouse" ? 0.022 : 0.04);
    if (pick?.id === "staghorn" && pick.tag !== undefined) {
      w.touchCoral(pick.point, t);
      o.onCoral?.(pick.tag);
    }
    if (pick) o.onPick?.(pick);
    // fish near where you tapped dart away (not the ones you meant to look at)
    if (!pick?.swimmer) {
      ray.setFromCamera(ndc, engine.camera);
      const p = pick && pick.point.distanceTo(ray.ray.origin) < 7 ? pick.point : ray.ray.at(5, new THREE.Vector3());
      w.life.scatter(p, pick ? 1.2 : 2.2);
      w.spark(p, t);
    }
  };

  const hover = (e: PointerEvent) => {
    if (!o.onHover && e.pointerType !== "mouse") return;
    const now = performance.now();
    const run = () => {
      hoverAt = performance.now();
      setNdc(e);
      const pick = pickReef(engine.world, engine.camera, ndc, 0.018, false);
      const key = pick ? `${pick.id}:${pick.tag ?? pick.school ?? ""}` : null;
      canvas.style.cursor = pick ? "pointer" : look() === "free" ? "grab" : "";
      if (key !== hovered) {
        hovered = key;
        o.onHover?.(pick, { x: e.clientX, y: e.clientY });
      }
    };
    window.clearTimeout(hoverTimer);
    // at most about eight looks a second, and one after the pointer settles
    if (now - hoverAt > 120) run();
    else hoverTimer = window.setTimeout(run, 130);
  };

  const onDown = (e: PointerEvent) => {
    applyLook();
    if (down) return;
    const off = director.offset;
    down = { x: e.clientX, y: e.clientY, id: e.pointerId, at: performance.now(), swinging: false, lastSpark: 0, yaw: off.yaw, pitch: off.pitch, mouse: e.pointerType === "mouse" };
  };
  const onMove = (e: PointerEvent) => {
    if (!down) {
      if (e.target === canvas) hover(e);
      return;
    }
    if (e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    const free = look() === "free";
    const sideways = Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2;
    const any = Math.hypot(dx, dy) > 8;
    if (!down.swinging && (free ? any : sideways) && (o.canSwing?.() ?? true)) {
      down.swinging = true;
      canvas.setPointerCapture?.(e.pointerId);
      if (free) canvas.style.cursor = "grabbing";
    }
    if (down.swinging) {
      const r = canvas.getBoundingClientRect();
      if (free) director.swing(down.yaw - (dx / r.width) * 3.2, down.pitch + (dy / r.height) * 1.4);
      else director.swing((-dx / r.width) * 1.4, (dy / r.height) * 0.5);
      // at night a finger trailing through the water leaves sparks behind it
      const now = performance.now();
      if (now - down.lastSpark > 110) {
        down.lastSpark = now;
        setNdc(e);
        ray.setFromCamera(ndc, engine.camera);
        engine.world.spark(ray.ray.at(2.4, new THREE.Vector3()), engine.time);
      }
    }
  };
  const onUp = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return;
    const wasTap = !down.swinging && performance.now() - down.at < 450 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10;
    if (down.swinging) {
      director.letGo();
      if (look() === "free") canvas.style.cursor = "grab";
    }
    down = null;
    if (wasTap) tap(e);
  };
  const onCancel = () => {
    if (down?.swinging) director.letGo();
    down = null;
  };
  const onWheel = (e: WheelEvent) => {
    if (look() !== "free") return;
    e.preventDefault();
    director.zoomBy(Math.exp(Math.max(-0.5, Math.min(0.5, e.deltaY * 0.0015))));
  };
  const onLeave = () => {
    window.clearTimeout(hoverTimer);
    if (hovered !== null) {
      hovered = null;
      o.onHover?.(null, { x: 0, y: 0 });
    }
  };

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onCancel);
  return () => {
    window.clearTimeout(hoverTimer);
    director.free = false;
    canvas.style.cursor = "";
    canvas.removeEventListener("pointerdown", onDown);
    canvas.removeEventListener("pointerleave", onLeave);
    canvas.removeEventListener("wheel", onWheel);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
  };
}
