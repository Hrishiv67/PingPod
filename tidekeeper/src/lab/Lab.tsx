/**
 * Dev-only bench for the reef: orbit the camera, scrub growth, night and time, and read
 * the renderer's budget. Screenshots and posters are taken from here through
 * window.__reef. Not linked from anywhere; only mounted in development builds.
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { getEngine } from "../reef3d/engine.ts";
import type { GuestCoral } from "../reef3d/guestCorals.ts";
import { U } from "../reef3d/materials.ts";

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
  const host = useRef<HTMLDivElement>(null);
  const [growth, setGrowth] = useState(0.6);
  const [night, setNight] = useState(0);
  const [count, setCount] = useState(120);
  const [info, setInfo] = useState("");
  const ctl = useRef<OrbitControls | null>(null);

  useEffect(() => {
    const engine = getEngine();
    const el = host.current!;
    engine.attach(el);
    const controls = new OrbitControls(engine.camera, engine.canvas);
    controls.enableDamping = true;
    ctl.current = controls;
    const shot = (name: string) => {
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
    };
    return () => {
      off();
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
