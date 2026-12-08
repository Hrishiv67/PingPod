/**
 * Dev-only bench for the reef: orbit the camera, scrub growth, night and time, and read
 * the renderer's budget. Screenshots and posters are taken from here through
 * window.__reef. Not linked from anywhere; only mounted in development builds.
 */
import { use, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { getEngine, loadEngine } from "../reef3d/engine.ts";
import type { GuestCoral } from "../reef3d/guestCorals.ts";
import { U } from "../reef3d/materials.ts";
import { coralShot, diveKeys, siteShot, SHOTS as CAMERA, TIMELAPSE, type ShotName } from "../reef3d/camera.ts";
import { attachTouch } from "../reef3d/interact.ts";

const SHOTS: Record<string, { pos: [number, number, number]; target: [number, number, number]; fov?: number }> = {
  nursery: { pos: [0.4, 1.7, 5.2], target: [0.2, 1.6, -1.4] },
  close: { pos: [-1.3, 1.85, 0.2], target: [-2.05, 1.7, -0.95], fov: 34 },
  wide: { pos: [3.5, 3.2, 10], target: [0, 1.2, -4] },
  surface: { pos: [0, 3.5, 4], target: [0, 9, -4], fov: 60 },
  coral: { pos: [-1.62, 1.62, -0.38], target: [-1.95, 1.48, -0.95], fov: 30 },
  above: { pos: [0, 9.5, 12], target: [0, 6.5, -6], fov: 50 },
  reef: { pos: [1.2, 1.7, -4.6], target: [2.8, 0.8, -9.4], fov: 50 },
  outplant: { pos: [-3.5, 1.0, -2.9], target: [-4.7, 0.35, -4.7], fov: 45 },
  fans: { pos: [-6.5, 1.4, -6.0], target: [-9.0, 1.0, -8.2], fov: 50 },
  bait: { pos: [3.6, 2.7, 1.2], target: [6.8, 3.0, -2.6], fov: 45 },
  chromis: { pos: [1.2, 2.3, -6.2], target: [2.6, 2.0, -9.0], fov: 45 },
};

function demoCorals(n: number): GuestCoral[] {
  return Array.from({ length: n }, (_, i) => ({ tag: 400 + i, seed: 1000 + i * 37, growth: 0.15 + ((i * 0.618) % 1) * 0.85 }));
}

declare global {
  interface Window {
    __reef?: Record<string, unknown>;
  }
}

export function Lab() {
  use(loadEngine());
  return <LabBench />;
}

function LabBench() {
  const host = useRef<HTMLDivElement>(null);
  const [growth, setGrowth] = useState(0.6);
  const [night, setNight] = useState(0);
  const [count, setCount] = useState(120);
  const [level, setLevel] = useState(0);
  const [year, setYear] = useState(0.62);
  const [busy, setBusy] = useState(0.73);
  const [info, setInfo] = useState("");
  const ctl = useRef<OrbitControls | null>(null);

  useEffect(() => {
    const engine = getEngine();
    const el = host.current!;
    engine.attach(el);
    const controls = new OrbitControls(engine.camera, engine.canvas);
    controls.enableDamping = true;
    ctl.current = controls;
    const mineShot = () => {
      const slot = engine.world.nursery?.slotOf(400);
      return slot ? coralShot(slot) : CAMERA.nursery;
    };
    const shot = (name: string) => {
      // the app's own shots and the dive go through the director; the rest orbit freely
      if (name.startsWith("dive-")) {
        controls.enabled = false;
        engine.director.scrub(diveKeys(mineShot()), +name.slice(5));
        engine.renderOnce();
        return;
      }
      if (name.startsWith("cam-")) {
        controls.enabled = false;
        const n = name.slice(4);
        engine.director.cut(n === "mine" ? mineShot() : CAMERA[n as ShotName]);
        engine.renderOnce();
        return;
      }
      engine.director.release();
      controls.enabled = true;
      const s = SHOTS[name];
      engine.camera.position.set(...s.pos);
      controls.target.set(...s.target);
      engine.camera.fov = s.fov ?? 42;
      engine.camera.updateProjectionMatrix();
      controls.update();
      engine.renderOnce();
    };
    shot("nursery");
    const off = engine.onFrame(() => {
      if (engine.director.active) return;
      controls.update();
      // underwater when the camera is below the surface
      U.uUnder.value = engine.camera.position.y < 7.2 ? 1 : 0;
    });
    const t = setInterval(() => {
      const i = engine.info();
      setInfo(`${i.calls} calls · ${(i.triangles / 1000).toFixed(0)}k tris · ${i.programs} programs`);
    }, 500);
    window.__reef = {
      engine,
      THREE,
      shot,
      setTime: (t: number | null) => {
        engine.fixedTime = t;
        engine.renderOnce();
      },
      render: () => engine.renderOnce(),
      info: () => engine.info(),
      // set straight away as well as through state: scripts shoot before React gets round to it
      level: (n: number) => {
        engine.world.life.setLevel(n, engine.time, true);
        setLevel(n);
      },
      follow: (step: "tang" | "parrot" | "turtle" | "ray" | "spawning", dist = 2.4) => {
        const p = engine.world.life.focusOf(step, new THREE.Vector3());
        // flat creatures are framed from above, fish from the side
        const up = step === "ray" || step === "turtle" ? 0.9 : 0.25;
        engine.camera.position.copy(p).add(new THREE.Vector3(dist * 0.55, dist * up, dist * 0.55));
        controls.target.copy(p);
        controls.update();
        engine.renderOnce();
      },
      /** the year's planting (0 to 1) and this week's busyness (0 to 1) */
      year: (f: number) => {
        engine.world.setYear(f, true);
        setYear(f);
        engine.renderOnce();
      },
      busy: (x: number) => {
        engine.world.setBusy(x, true);
        setBusy(x);
        engine.renderOnce();
      },
      /** the timelapse camera at p, and a planted colony's close shot */
      lapse: (p: number) => {
        controls.enabled = false;
        engine.director.scrub(TIMELAPSE, p);
        engine.renderOnce();
      },
      planted: (spot: number, tag = 212) => {
        controls.enabled = false;
        const site = engine.world.reef.site;
        site.setTag(spot, String(tag).padStart(4, "0"));
        engine.director.cut(siteShot(site.at[spot], site.growthOf(spot)));
        engine.renderOnce();
      },
      night: (n: number) => {
        engine.world.setNight(n);
        setNight(n);
        engine.renderOnce();
      },
      /** touch my coral, or plankton at a point, as if tapped */
      tapCoral: () => {
        const slot = engine.world.nursery?.slotOf(400);
        if (slot) engine.world.touchCoral(slot.hang, engine.time);
      },
      spark: (x: number, y: number, z: number) => engine.world.spark(new THREE.Vector3(x, y, z), engine.time),
      splash: () => engine.world.splash(engine.time),
      // step the fish forward without real time passing (for screenshots)
      advance: (seconds: number, step = 1 / 30) => {
        const t0 = engine.fixedTime ?? engine.time;
        for (let s = 0; s < seconds; s += step) {
          engine.fixedTime = t0 + s;
          engine.world.update(t0 + s, step);
        }
        engine.fixedTime = t0 + seconds;
        engine.renderOnce();
      },
    };
    // taps and swings, as in the app (orbit controls still drag when the director is off)
    const untouch = attachTouch(engine, engine.director, { canSwing: () => engine.director.active });
    return () => {
      off();
      untouch();
      clearInterval(t);
      controls.dispose();
      engine.detach();
    };
  }, []);

  useEffect(() => {
    const engine = getEngine();
    const list = demoCorals(count);
    const nursery = engine.world.setCorals(list);
    list.forEach((c, i) => nursery.setGrowth(c.tag, i === 0 ? growth : c.growth));
    nursery.setMine(list[0]?.tag ?? null);
    engine.renderOnce();
  }, [count]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const engine = getEngine();
    const n = engine.world.nursery;
    if (!n) return;
    // every coral follows the slider, scaled by its own maturity, so growth reads across the nursery
    demoCorals(count).forEach((c, i) => n.setGrowth(c.tag, i === 0 ? growth : Math.min(1, growth * (0.5 + c.growth))));
    engine.renderOnce();
  }, [growth, count]);

  useEffect(() => {
    const engine = getEngine();
    engine.world.life.setLevel(level, engine.time, true);
    engine.renderOnce();
  }, [level]);

  useEffect(() => {
    const engine = getEngine();
    engine.world.setYear(year, true);
    engine.world.setBusy(busy, true);
    engine.renderOnce();
  }, [year, busy]);

  useEffect(() => {
    const engine = getEngine();
    engine.world.setNight(night);
    engine.renderOnce();
  }, [night]);

  return (
    <div className="lab">
      <div ref={host} className="lab-stage" />
      <div className="lab-panel">
        <label>
          Growth {growth.toFixed(2)}
          <input type="range" min={0} max={1} step={0.01} value={growth} onChange={(e) => setGrowth(+e.target.value)} />
        </label>
        <label>
          Night {night.toFixed(2)}
          <input type="range" min={0} max={1} step={0.01} value={night} onChange={(e) => setNight(+e.target.value)} />
        </label>
        <label>
          Life {level}
          <input type="range" min={0} max={5} step={1} value={level} onChange={(e) => setLevel(+e.target.value)} />
        </label>
        <label>
          Year {year.toFixed(2)}
          <input type="range" min={0} max={1} step={0.01} value={year} onChange={(e) => setYear(+e.target.value)} />
        </label>
        <label>
          Busy {busy.toFixed(2)}
          <input type="range" min={0} max={1} step={0.01} value={busy} onChange={(e) => setBusy(+e.target.value)} />
        </label>
        <label>
          Corals {count}
          <input type="range" min={1} max={120} step={1} value={count} onChange={(e) => setCount(+e.target.value)} />
        </label>
        <div className="lab-shots">
          {Object.keys(SHOTS).map((k) => (
            <button key={k} onClick={() => (window.__reef?.shot as (n: string) => void)(k)}>
              {k}
            </button>
          ))}
        </div>
        <p>{info}</p>
      </div>
    </div>
  );
}
