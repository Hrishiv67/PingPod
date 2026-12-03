/**
 * The reef as a React view. One engine and one canvas serve the whole page; this view
 * lends it a box, tells it which corals hang in the nursery and how grown they are, how
 * much sea life is back, how dark it is, and which shot to frame. Changes ease in: corals
 * grow over a couple of seconds, night falls slowly, the camera glides between shots.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { getEngine } from "./engine.ts";
import { coralShot, diveKeys, SHOTS, type ShotName } from "./camera.ts";
import { attachTouch } from "./interact.ts";
import { damp } from "./motion.ts";
import type { CameraKey } from "./shots.ts";
import type { GuestCoral } from "./guestCorals.ts";
import type { LifeStep } from "./life/index.ts";

export type ReefShot =
  | { kind: "shot"; name: ShotName }
  | { kind: "coral"; tag: number }
  /** the arrival: from above the bay down to your coral, at progress.current (0 to 1) */
  | { kind: "dive"; progress: { current: number } }
  | { kind: "follow"; step: LifeStep };

export interface ReefViewProps {
  corals: GuestCoral[];
  /** the guest's own coral (it hangs in the best-lit slot, and the dive ends on it) */
  mine: number | null;
  /** sea life back, 0 to 5 */
  life: number;
  /** 0 day to 1 night */
  night: number;
  shot: ReefShot;
  /** reduced motion: nothing glides, nothing swims */
  still?: boolean;
  onCoral?: (tag: number) => void;
  className?: string;
}

const shotKey = (s: ReefShot) => (s.kind === "shot" ? s.name : s.kind === "coral" ? `coral-${s.tag}` : s.kind === "follow" ? `follow-${s.step}` : "dive");

export default function ReefView(props: ReefViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const shown = useRef(new Map<number, number>());
  // -1 until the first frame sets it outright
  const night = useRef(-1);
  const diveRef = useRef<{ mine: number | null; keys: CameraKey[] } | null>(null);
  const lifeSet = useRef<number | null>(null);
  const lastShot = useRef<string | null>(null);

  const engine = getEngine();
  // dev only: scripts reach the engine for screenshots and checks
  if (import.meta.env.DEV) (window as unknown as { __engine?: unknown }).__engine = engine;

  const mineKey = (): CameraKey => {
    const tag = latest.current.mine;
    const slot = tag === null ? null : engine.world.nursery?.slotOf(tag);
    return slot && tag !== null ? coralShot(slot, undefined, shown.current.get(tag) ?? 0.3) : SHOTS.nursery;
  };

  // the canvas, touch, and the per-frame easing
  useEffect(() => {
    const el = host.current!;
    engine.attach(el);
    engine.timeScale = latest.current.still ? 0 : 1;
    const untouch = attachTouch(engine, engine.director, {
      onCoral: (tag) => latest.current.onCoral?.(tag),
      canSwing: () => latest.current.shot.kind !== "dive" && !latest.current.still,
    });
    const off = engine.onFrame((dt) => {
      const p = latest.current;
      // corals grow toward their targets
      const n = engine.world.nursery;
      if (n) {
        for (const c of p.corals) {
          n.setTint(c.tag, c.tint ?? 0);
          const s = shown.current.get(c.tag) ?? c.growth;
          if (Math.abs(s - c.growth) > 1e-4) {
            const next = p.still ? c.growth : damp(s, c.growth, 1.6, dt);
            shown.current.set(c.tag, next);
            n.setGrowth(c.tag, next);
          }
        }
      }
      // night falls slowly
      if (Math.abs(night.current - p.night) > 1e-4) {
        night.current = p.still || night.current < 0 ? p.night : damp(night.current, p.night, 1.2, dt);
        engine.world.setNight(night.current);
      }
      // the dive follows its progress
      if (p.shot.kind === "dive") {
        if (!diveRef.current || diveRef.current.mine !== p.mine) diveRef.current = { mine: p.mine, keys: diveKeys(mineKey()) };
        engine.director.scrub(diveRef.current.keys, p.shot.progress.current);
      }
    });
    return () => {
      off();
      untouch();
      engine.director.release();
      engine.detach();
      lastShot.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the nursery: rebuilt only when who hangs there changes
  const who = props.corals.map((c) => `${c.tag}:${c.seed}`).join(",");
  useEffect(() => {
    const list = latest.current.corals.map((c) => ({ ...c, growth: shown.current.get(c.tag) ?? c.growth }));
    const n = engine.world.setCorals(list);
    shown.current = new Map(list.map((c) => [c.tag, c.growth]));
    n.setMine(latest.current.mine);
    diveRef.current = null;
    engine.renderOnce();
  }, [who]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    engine.world.nursery?.setMine(props.mine);
    diveRef.current = null;
  }, [props.mine]); // eslint-disable-line react-hooks/exhaustive-deps

  // sea life: arrives swimming in, except on first sight
  useEffect(() => {
    const first = lifeSet.current === null;
    if (lifeSet.current !== props.life) engine.world.life.setLevel(props.life, engine.time, first || !!props.still || props.life < (lifeSet.current ?? 0));
    lifeSet.current = props.life;
  }, [props.life]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    engine.timeScale = props.still ? 0 : 1;
  }, [props.still]); // eslint-disable-line react-hooks/exhaustive-deps

  // the camera
  const key = shotKey(props.shot);
  useEffect(() => {
    const s = latest.current.shot;
    const first = lastShot.current === null;
    lastShot.current = key;
    if (s.kind === "dive") return; // the frame loop scrubs it
    const d = engine.director;
    const go = (to: CameraKey | (() => CameraKey), seconds = 2.4) => (first || latest.current.still ? d.cut(to) : d.move(to, seconds));
    if (s.kind === "shot") go(SHOTS[s.name]);
    else if (s.kind === "coral") {
      const slot = engine.world.nursery?.slotOf(s.tag);
      go(slot ? coralShot(slot, undefined, shown.current.get(s.tag) ?? 0.3) : SHOTS.nursery);
    } else {
      const step = s.step;
      const p = new THREE.Vector3();
      go(() => {
        engine.world.life.focusOf(step, p);
        const flat = step === "ray" || step === "turtle";
        const dist = step === "spawning" ? 4 : flat ? 3 : 2.4;
        return { t: 0, cam: [p.x + dist * 0.45, p.y + dist * (flat ? 0.6 : 0.2), p.z + dist * 0.8], tgt: [p.x, p.y, p.z], fov: 44, frame: { shift: 0, lift: 0, liftTall: 0.2, backTall: 1.1 } };
      }, 2.6);
    }
    engine.renderOnce();
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={host} className={`reef-view${props.className ? ` ${props.className}` : ""}`} />;
}
