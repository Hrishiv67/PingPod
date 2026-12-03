/**
 * Everything in La Sagesse bay, assembled once: water, light, the seabed, the reef,
 * the nursery and its corals. The engine owns one World and points a camera at it.
 */
import * as THREE from "three";
import { makeCausticTexture, setTheme, U } from "./materials.ts";
import { makeBackdrop, makeShafts, makeSnow, makeSurface } from "./water.ts";
import { makeRocks, makeSand, makeSeagrass } from "./seabed.ts";
import { makeTrees } from "./nursery.ts";
import { makeNurseryCorals, type GuestCoral, type NurseryCorals } from "./guestCorals.ts";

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

export function createWorld(renderer: THREE.WebGLRenderer, o: WorldOptions) {
  U.uCaustics.value = makeCausticTexture(o.small ? 256 : 384, 6);
  const scene = new THREE.Scene();
  const envRT = waterEnvironment(renderer);
  scene.environment = envRT.texture;

  const sun = new THREE.DirectionalLight("#fff1d6", 2.6);
  sun.position.copy(U.uSunDir.value).multiplyScalar(20);
  const sky = new THREE.HemisphereLight("#a6eef5", "#4d6a5c", 1.25);
  scene.add(sun, sky);

  scene.add(makeBackdrop());
  scene.add(makeSurface());
  scene.add(makeShafts(o.small ? 14 : 22));
  scene.add(makeSnow(o.small ? 700 : 1400));
  scene.add(makeSand(110, o.small ? 130 : 180));
  scene.add(
    makeRocks(
      [
        { x: -6.5, z: -6, w: 1.6, h: 0.9 },
        { x: -8.2, z: -4.2, w: 1.1, h: 0.7 },
        { x: 6.8, z: -6.5, w: 2.2, h: 1.1 },
        { x: 8.6, z: -3.4, w: 1.3, h: 0.8 },
        { x: 4.2, z: -9.5, w: 1.8, h: 1.0 },
        { x: -3.5, z: -10.5, w: 2.4, h: 1.3 },
        { x: 0.6, z: -12.5, w: 2.8, h: 1.4 },
        { x: -10.5, z: -9, w: 2.0, h: 1.2 },
        { x: 11, z: -8, w: 2.4, h: 1.2 },
        { x: 5.8, z: 2.5, w: 0.7, h: 0.45 },
        { x: -5.2, z: 1.8, w: 0.6, h: 0.4 },
      ],
      o.small ? 3 : 4,
    ),
  );
  scene.add(makeSeagrass({ x: [-14, -3.5], z: [-1, 9] }, o.small ? 1600 : 3200));
  scene.add(makeTrees());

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
    renderer.toneMappingExposure = THREE.MathUtils.lerp(1.0, 1.35, n);
  };
  setNight(0);

  return {
    scene,
    get nursery() {
      return nursery;
    },
    setCorals,
    setNight,
    update(t: number) {
      U.uTime.value = t;
    },
  };
}
export type World = ReturnType<typeof createWorld>;
