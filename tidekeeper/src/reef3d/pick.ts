/**
 * What's under a finger or the mouse: anything that swims (found from where each fish
 * really is, so a moving fish is as easy to tap as a still one), or whatever the reef is
 * made of there, which the field guide can name.
 */
import * as THREE from "three";
import type { GuideId } from "./guide.ts";
import type { World } from "./world.ts";
import type { Swimmer } from "./life/index.ts";
import { SITE } from "./site.ts";

export interface ReefPick {
  id: GuideId;
  /** where it was touched */
  point: THREE.Vector3;
  /** a guest's coral, by its tag */
  tag?: number;
  /** a planted colony on the restoration site, by its spot */
  spot?: number;
  /** for something that swims: which school, to follow it */
  swimmer?: Swimmer;
  school?: number;
}

const ray = new THREE.Raycaster();

/** the nearest named ancestor tells us what a mesh is part of */
function nameOf(o: THREE.Object3D | null): string {
  for (let x = o; x; x = x.parent) if (x.name) return x.name;
  return "";
}

/**
 * Pick at a point in normalised device coordinates. `reach` widens the target for a
 * finger (as a slope; 0.035 is about 2 degrees either side).
 */
export function pickReef(world: World, camera: THREE.Camera, ndc: THREE.Vector2, reach = 0.03, withGround = true): ReefPick | null {
  ray.setFromCamera(ndc, camera);
  const targets: THREE.Object3D[] = [...world.pickables];
  if (world.nursery) targets.push(world.nursery.group);
  if (withGround) targets.push(world.ground);
  const hits = ray.intersectObjects(targets, true).filter((h) => h.object.visible && h.object.name !== "my-tag");
  const solid = hits[0];
  const life = world.life.pick(ray.ray, reach);
  // something swimming in front of the reef wins (with a little slack: fish hug the rock)
  if (life && (!solid || life.along < solid.distance + 0.25)) {
    const point = ray.ray.at(life.along, new THREE.Vector3());
    if (life.id === "eels") return { id: "eels", point };
    return { id: life.id === "spawning" ? "staghorn" : life.id, point, swimmer: life.id, school: life.school };
  }
  if (!solid || solid.distance > 40) return null;
  const p = solid.point.clone();
  const name = nameOf(solid.object);
  switch (name) {
    case "nursery-corals": {
      const tag = world.nursery?.nearest(p) ?? undefined;
      return { id: "staghorn", point: p, tag };
    }
    case "trees":
      return { id: "tree", point: p };
    case "site-corals":
    case "rubble":
    case "rubble-bed":
    case "site": {
      const spot = world.reef.site.nearestPlanted(p);
      return { id: "site", point: p, spot: spot ?? undefined };
    }
    case "brain":
      return { id: "brain", point: p };
    case "star":
      return { id: "star", point: p };
    case "fans":
      return { id: "fan", point: p };
    case "colonies":
      return { id: world.reef.kindAt(p.x, p.z, ["rod", "elkhorn"]) ?? "rod", point: p };
    case "sponges":
      return { id: world.reef.kindAt(p.x, p.z, ["tube", "barrel"]) ?? "tube", point: p };
    case "seagrass":
      return { id: "seagrass", point: p };
    case "rocks":
    case "reef": {
      // the old rock in the middle of the restoration site is part of the site
      const inSite = ((p.x - SITE.x) / SITE.rx) ** 2 + ((p.z - SITE.z) / SITE.rz) ** 2 < 1;
      return inSite ? { id: "site", point: p, spot: world.reef.site.nearestPlanted(p) ?? undefined } : { id: "rock", point: p };
    }
    default:
      return null;
  }
}
