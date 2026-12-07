/**
 * The reef as a React view. One engine and one canvas serve the whole page; this view
 * lends it a box, tells it which corals hang in the nursery and how grown they are, how
 * much sea life is back, how dark it is, and which shot to frame. Changes ease in: corals
 * grow over a couple of seconds, night falls slowly, the camera glides between shots.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { getEngine } from "./engine.ts";
import { coralShot, diveKeys, siteShot, SHOTS, TIMELAPSE, type ShotName } from "./camera.ts";
import { attachTouch } from "./interact.ts";
import { damp } from "./motion.ts";
import { SURFACE_Y } from "./materials.ts";
import type { CameraKey } from "./shots.ts";
import type { GuestCoral } from "./guestCorals.ts";
import type { LifeStep } from "./life/index.ts";

export type ReefShot =
  | { kind: "shot"; name: ShotName }
  | { kind: "coral"; tag: number }
  /** the arrival: from above the bay down to your coral, at progress.current (0 to 1) */
  | { kind: "dive"; progress: { current: number } }
  | { kind: "follow"; step: LifeStep }
  /** a coral that has been planted out: its spot on the restoration site, and its number */
  | { kind: "planted"; spot: number; tag: number }
  /** the year on the restoration site, from January (0) to now (1), at progress.current */
  | { kind: "timelapse"; progress: { current: number } };

export interface ReefViewProps {
  corals: GuestCoral[];
  /** the guest's own coral (it hangs in the best-lit slot, and the dive ends on it) */
  mine: number | null;
  /** sea life back, 0 to 5 */
  life: number;
  /** how far the year has come toward its planting goal, 0 to 1 (fills the restoration site) */
  year?: number;
  /** how busy this week's reef is, 0 to 1 (how many fish are in the schools) */
  week?: number;
  /** 0 day to 1 night */
  night: number;
  shot: ReefShot;
  /** reduced motion: nothing glides, nothing swims */
  still?: boolean;
  onCoral?: (tag: number) => void;
  className?: string;
}

export const shotKey = (s: ReefShot) =>
  s.kind === "shot" ? s.name : s.kind === "coral" ? `coral-${s.tag}` : s.kind === "follow" ? `follow-${s.step}` : s.kind === "planted" ? `planted-${s.spot}` : s.kind;

/** where the year and week stand when a screen doesn't say */
const YEAR = 0.62, WEEK = 0.73;

export default function ReefView(props: ReefViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const shown = useRef(new Map<number, number>());
  // -1 until the first frame sets it outright
  const night = useRef(-1);
  const diveRef = useRef<{ mine: number | null; keys: CameraKey[] } | null>(null);
  const lifeSet = useRef<number | null>(null);
  const year = useRef(-1);
  const busy = useRef(-1);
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
      // the year and the week: the site fills and the schools fill in, easing toward
      // where things stand (or, in the timelapse, exactly following it)
      const lapse = p.shot.kind === "timelapse" ? Math.min(1, Math.max(0, p.shot.progress.current)) : null;
      const yearTo = (p.year ?? YEAR) * (lapse ?? 1);
      const busyTo = (p.week ?? WEEK) * (lapse ?? 1);
      const first = year.current < 0;
      if (Math.abs(year.current - yearTo) > 1e-4) {
        year.current = first || p.still || lapse !== null ? yearTo : damp(year.current, yearTo, 1.4, dt);
        engine.world.setYear(year.current, first);
      }
      if (Math.abs(busy.current - busyTo) > 1e-4) {
        busy.current = busy.current < 0 || p.still || lapse !== null ? busyTo : damp(busy.current, busyTo, 1.4, dt);
        engine.world.setBusy(busy.current, busy.current === busyTo && first);
      }
      // sea life: arrives swimming in, except on first sight; in the timelapse it comes
      // back one by one as the year goes by
      const lifeTo = lapse === null ? p.life : Math.min(p.life, Math.floor(p.life * Math.max(0, (lapse - 0.12) / 0.78) + 1e-6));
      if (lifeSet.current !== lifeTo) {
        const was = lifeSet.current;
        engine.world.life.setLevel(lifeTo, engine.time, was === null || !!p.still || lifeTo < was);
        lifeSet.current = lifeTo;
      }
      if (lapse !== null) engine.director.scrub(TIMELAPSE, lapse);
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

  useEffect(() => {
    engine.timeScale = props.still ? 0 : 1;
  }, [props.still]); // eslint-disable-line react-hooks/exhaustive-deps

  // the camera
  const key = shotKey(props.shot);
  useEffect(() => {
    const s = latest.current.shot;
    const first = lastShot.current === null;
    lastShot.current = key;
    const site = engine.world.reef.site;
    site.setTag(s.kind === "planted" ? s.spot : null, s.kind === "planted" ? String(s.tag).padStart(4, "0") : "");
    if (s.kind === "dive" || s.kind === "timelapse") return; // the frame loop scrubs it
    const d = engine.director;
    const go = (to: CameraKey | (() => CameraKey), seconds = 2.4) => (first || latest.current.still ? d.cut(to) : d.move(to, seconds));
    if (s.kind === "shot") go(SHOTS[s.name]);
    else if (s.kind === "coral") {
      const slot = engine.world.nursery?.slotOf(s.tag);
      go(slot ? coralShot(slot, undefined, shown.current.get(s.tag) ?? 0.3) : SHOTS.nursery);
    } else if (s.kind === "planted") {
      const spot = s.spot;
      go(() => siteShot(site.at[spot] ?? site.at[0], site.growthOf(spot)), 3);
    } else {
      const step = s.step;
      const p = new THREE.Vector3();
      go(() => {
        engine.world.life.focusOf(step, p);
        // the turtle and the ray are seen from above (their backs are the pattern), high
        // enough that the camera clears the reef as they swim over it
        const flat = step === "ray" || step === "turtle";
        const dist = step === "spawning" ? 4 : flat ? 3 : 2.4;
        const cam: [number, number, number] = flat
          ? [p.x + dist * 0.3, Math.min(p.y + dist * 0.95, SURFACE_Y - 1.6), p.z + dist * 0.6]
          : [p.x + dist * 0.45, p.y + dist * 0.2, p.z + dist * 0.8];
        return { t: 0, cam, tgt: [p.x, p.y, p.z], fov: 44, frame: { shift: 0, lift: 0, liftTall: 0.2, backTall: 1.1 } };
      }, 2.6);
    }
    engine.renderOnce();
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={host} className={`reef-view${props.className ? ` ${props.className}` : ""}`} />;
}
