/**
 * Everything in La Sagesse bay, assembled once: water, light, the seabed, the reef, the
 * nursery and its corals, and everything that swims. The engine
 * owns one World and points a camera at it.
 */
import * as THREE from "three";
import { makeCausticTexture, setTheme, U } from "./materials.ts";
import { plantedSpots } from "./site.ts";
import { makeBackdrop, makeShafts, makeSnow, makeSurface } from "./water.ts";
import { makeSand, makeSeagrass } from "./seabed.ts";
import { createReef } from "./reef.ts";
import { makeTrees, nurserySlots } from "./nursery.ts";
import { createLife } from "./life/index.ts";
import { makeNurseryCorals, type GuestCoral, type NurseryCorals } from "./guestCorals.ts";
import { makeBubbles, makeSparks } from "./fx.ts";
import { noPause, type Pause } from "./slices.ts";

const DAY_SUN = new THREE.Vector3(0.55, 0.13, 0.83).normalize();
const MOON = new THREE.Vector3(0.3, 0.38, 0.88).normalize();

/** Underwater light baked into an environment map: bright from above, blue all round. */
function waterEnvironment(renderer: THREE.WebGLRenderer) {
  const env = new THREE.Scene();
  const g = new THREE.SphereGeometry(10, 32, 16);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const top = new THREE.Color("#d8fbff"), side = new THREE.Color("#2b8fa6"), bottom = new THREE.Color("#0b2f3c");
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 10;
    if (y > 0) c.copy(side).lerp(top, Math.pow(y, 1.6));
    else c.copy(side).lerp(bottom, Math.pow(-y, 0.7));
    c.multiplyScalar(y > 0.85 ? 3.2 : 1);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  env.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.02);
  pmrem.dispose();
  g.dispose();
  return rt;
}

export interface WorldOptions {
  small: boolean;
}

export async function createWorld(renderer: THREE.WebGLRenderer, o: WorldOptions, pause: Pause = noPause) {
  U.uCaustics.value = makeCausticTexture(o.small ? 256 : 384, 6);
  await pause();
  const scene = new THREE.Scene();
  const envRT = waterEnvironment(renderer);
  scene.environment = envRT.texture;
  await pause();

  const sun = new THREE.DirectionalLight("#fff1d6", 2.6);
  sun.position.copy(U.uSunDir.value).multiplyScalar(20);
  const sky = new THREE.HemisphereLight("#a6f4f5", "#5a8a7a", 1.3);
  scene.add(sun, sky);

  scene.add(makeBackdrop());
  scene.add(makeSurface());
  scene.add(makeShafts(o.small ? 14 : 22));
  scene.add(makeSnow(o.small ? 700 : 1400));
  await pause();
  const ground = makeSand(110, o.small ? 130 : 180);
  scene.add(ground);
  await pause();
  const reef = await createReef(o.small, undefined, pause);
  scene.add(reef.group);
  await pause();
  const seagrass = makeSeagrass({ x: [-14, -3.5], z: [-1, 9] }, o.small ? 1600 : 3200);
  const trees = makeTrees();
  scene.add(seagrass, trees);
  await pause();
  const bubbles = makeBubbles(o.small ? 90 : 140);
  const sparks = makeSparks(o.small ? 40 : 60);
  scene.add(bubbles.pts, sparks.pts);

  const life = createLife(o.small, [...nurserySlots().map((s) => s.hang), ...reef.site.at.slice(0, 48)]);
  scene.add(life.group);
  await pause();

  let nursery: NurseryCorals | null = null;
  const setCorals = (corals: GuestCoral[]) => {
    if (nursery) {
      scene.remove(nursery.group);
      nursery.dispose();
    }
    nursery = makeNurseryCorals(corals, o.small);
    scene.add(nursery.group);
    return nursery;
  };

  const setNight = (n: number) => {
    setTheme(n);
    sun.intensity = THREE.MathUtils.lerp(2.6, 0.32, n);
    sun.color.set(n > 0.5 ? "#9fb9e8" : "#fff1d6");
    sky.intensity = THREE.MathUtils.lerp(1.25, 0.22, n);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(1.0, 1.18, n);
    U.uSkySun.value.copy(DAY_SUN).lerp(MOON, THREE.MathUtils.smoothstep(n, 0.3, 0.7)).normalize();
  };
  setNight(0);

  return {
    scene,
    reef,
    life,
    /** what a tap can land on (the nursery's corals are added as they change) */
    pickables: [reef.group, trees, seagrass] as THREE.Object3D[],
    /** the sand: it stops a tap going through the floor */
    ground: ground as THREE.Object3D,
    get nursery() {
      return nursery;
    },
    setCorals,
    setNight,
    /**
     * How far the year has come (0 to 1 of its planting goal): the restoration site
     * fills, the algae is grazed off the rock, and the site's own fish move in.
     */
    setYear(fill: number, now = false) {
      reef.site.setPlanted(plantedSpots(fill));
      U.uGraze.value = THREE.MathUtils.smoothstep(fill, 0.04, 0.5);
      life.setThicket(fill, now);
    },
    /** How busy this week's reef is (0 to 1). */
    setBusy: (x: number, now = false) => life.setBusy(x, now),
    /** a finger on a coral: its polyps pull in, it jiggles */
    touchCoral(p: THREE.Vector3, t: number) {
      U.uTouch.value.set(p.x, p.y, p.z, t);
    },
    /** plankton flash here (they only show at night) */
    spark: (p: THREE.Vector3, t: number) => sparks.spark(p, t),
    /** bubbles past the lens, for the moment the camera goes under */
    splash: (t: number) => bubbles.splash(t),
    update(t: number, dt = 0) {
      U.uTime.value = t;
      life.update(dt, t);
    },
  };
}
export type World = Awaited<ReturnType<typeof createWorld>>;
