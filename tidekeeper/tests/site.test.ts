import { test } from "node:test";
import assert from "node:assert/strict";
import { MARLEY_SPOT, plantedSpots, SITE_SPOTS, spotFor, spotGrowth } from "../src/reef3d/siteMath.ts";
import { reefNow, resetDemo, getSnapshot, setPlanted, setWeekTotal, WEEK_PRESETS, seaLife, resortNow } from "../src/lib/store.ts";
import { YEAR_GOAL } from "../src/lib/actions.ts";

test("the restoration site fills in planting order, new fragments small and older ones full", () => {
  assert.equal(plantedSpots(0), 0);
  assert.equal(plantedSpots(1), SITE_SPOTS);
  assert.equal(plantedSpots(2), SITE_SPOTS);
  const n = plantedSpots(0.62);
  // nothing on a spot that isn't planted yet
  assert.equal(spotGrowth(Math.ceil(n), n), 0);
  // the newest is a small fragment, the first ones are full colonies
  assert.ok(spotGrowth(Math.floor(n), n) > 0 && spotGrowth(Math.floor(n), n) < 0.4);
  assert.equal(spotGrowth(0, n), 1);
  // growth never shrinks as the year goes on
  for (let i = 0; i < SITE_SPOTS; i += 7) {
    let last = 0;
    for (let k = 0; k <= SITE_SPOTS; k += 0.5) {
      const g = spotGrowth(i, k);
      assert.ok(g >= last - 1e-9);
      last = g;
    }
  }
});

test("a planted guest's coral stands on a planted spot; No. 0212 on its own", () => {
  assert.equal(spotFor(212, 0.62), MARLEY_SPOT);
  assert.ok(MARLEY_SPOT < plantedSpots(0.62));
  for (const tag of [380, 417, 455, 999]) {
    const s = spotFor(tag, 0.62);
    assert.ok(s >= 0 && s < Math.floor(plantedSpots(0.62)));
  }
});

test("the Demo tab's year slider and week presets", () => {
  resetDemo();
  setPlanted(30);
  assert.equal(getSnapshot().state.season.planted, 30);
  setPlanted(YEAR_GOAL + 50);
  assert.equal(getSnapshot().state.season.planted, YEAR_GOAL);
  for (const p of WEEK_PRESETS) {
    setWeekTotal(p.total);
    assert.equal(reefNow(getSnapshot().state, resortNow()).total, p.total);
  }
  setWeekTotal(WEEK_PRESETS[1].total);
  const life = seaLife(getSnapshot().state, resortNow());
  assert.equal(life.reached, 3);
  assert.equal(life.next?.left, 3);
});
