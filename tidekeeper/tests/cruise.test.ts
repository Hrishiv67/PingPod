import { test } from "node:test";
import assert from "node:assert/strict";
import { CRUISE, CRUISE_SECONDS } from "../src/reef3d/cruise.ts";
import { loopView, POSTER_ASPECT } from "../src/reef3d/shots.ts";
import { TREES } from "../src/reef3d/nursery.ts";
import { ROCKS } from "../src/reef3d/reef.ts";
import { SURFACE_Y } from "../src/reef3d/materials.ts";
import { groundY } from "../src/reef3d/seabed.ts";

test("the cruise behind the slides swims round the bay without touching a tree, a rock or the surface", () => {
  const ref = POSTER_ASPECT.wide;
  let near = Infinity;
  const N = 3000;
  for (let i = 0; i <= N; i++) {
    const v = loopView(CRUISE, i / N, ref);
    const [x, y, z] = v.cam;
    assert.ok(y < SURFACE_Y - 2, `under the water at ${i}: ${y}`);
    assert.ok(y > groundY(x, z) + 1.2, `clear of the sand at ${i}`);
    // the coral trees stand about 3.3 m tall, their arms and fragments reaching about 0.75 m
    for (const t of TREES) if (y < 3.8) near = Math.min(near, Math.hypot(x - t.x, z - t.z));
    // over a rock, well above its top
    for (const r of ROCKS) if (Math.hypot(x - r.x, z - r.z) < r.w * 1.2) assert.ok(y > r.h + 1.2, `above the rock at ${r.x}, ${r.z}`);
  }
  assert.ok(near > 1.35, `never within arm's reach of a tree (closest ${near.toFixed(2)} m)`);
  // the loop joins up where it began, and a lap is slow
  const a = loopView(CRUISE, 0, ref), b = loopView(CRUISE, 1, ref);
  assert.deepEqual(a.cam.map((n) => n.toFixed(6)), b.cam.map((n) => n.toFixed(6)));
  assert.ok(CRUISE_SECONDS >= 60);
  // and no faster than a slow swim: under 0.7 m a second anywhere
  let fastest = 0;
  for (let i = 0; i < N; i++) {
    const p = loopView(CRUISE, i / N, ref).cam, q = loopView(CRUISE, (i + 1) / N, ref).cam;
    fastest = Math.max(fastest, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / (CRUISE_SECONDS / N));
  }
  assert.ok(fastest < 0.7, `fastest ${fastest.toFixed(2)} m/s`);
});
