import type { CameraKey, Vec3 } from "./shots.ts";

const k = (cam: Vec3, tgt: Vec3, fov: number): CameraKey => ({ t: 0, cam, tgt, fov, frame: { shift: 0, lift: 0, liftTall: 0, backTall: 1 } });

/**
 * The cruise: one slow, unbroken swim round the bay behind the slides, like a film
 * camera on a long take. In past the coral trees, over the restoration site, along the
 * back reef and round again, never closer than an arm's reach to a tree or a rock.
 */
export const CRUISE: CameraKey[] = [
  // the camera always looks out toward the back reef, turning only a little as it goes
  // round, so the view never swings back on itself
  k([5.0, 3.0, 6.5], [-0.5, 1.5, -3.0], 48),
  k([1.6, 2.6, 4.6], [-2.0, 1.4, -2.4], 46),
  k([-1.6, 2.3, 2.4], [-4.6, 1.0, -4.8], 46),
  k([-4.4, 2.4, -0.2], [-4.2, 0.7, -5.0], 48),
  k([-3.0, 2.9, -3.4], [-2.0, 1.0, -8.6], 50),
  k([-0.6, 3.0, -5.8], [1.4, 1.0, -10.0], 50),
  k([3.0, 2.8, -3.6], [4.0, 1.0, -9.4], 50),
  k([5.6, 3.2, 0.6], [2.4, 1.3, -6.2], 48),
  k([5.8, 3.1, 3.6], [0.6, 1.5, -4.0], 48),
];
/** seconds for one lap of the cruise */
export const CRUISE_SECONDS = 84;
