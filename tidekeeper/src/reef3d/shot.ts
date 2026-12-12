/**
 * What a screen asks the reef camera to frame. Plain types (no three.js), so a page can
 * name a shot before the reef has loaded.
 */
import type { GuideId } from "./guide.ts";

/** anything the camera can follow: an arrival, or any school by its species */
export type SwimmerId = "tang" | "parrot" | "turtle" | "ray" | "spawning" | "chromis" | "sergeant" | "yellowtail" | "silverside";
export type ShotName = "above" | "nursery" | "reef" | "outplant";

export type ReefShot =
  | { kind: "shot"; name: ShotName }
  | { kind: "coral"; tag: number }
  /** the arrival: from above the bay down to your coral, at progress.current (0 to 1) */
  | { kind: "dive"; progress: { current: number } }
  /** swim alongside a creature (one school of its kind, if given) */
  | { kind: "follow"; step: SwimmerId; school?: number }
  /** a coral that has been planted out: its spot on the restoration site, and its number */
  | { kind: "planted"; spot: number; tag: number }
  /** the year on the restoration site, from January (0) to now (1), at progress.current */
  | { kind: "timelapse"; progress: { current: number } }
  /** go up close to something that was tapped */
  | { kind: "point"; at: [number, number, number]; size?: number }
  /** a slow, unbroken swim round the bay (behind the video's slides) */
  | { kind: "cruise" };

export const shotKey = (s: ReefShot): string => {
  switch (s.kind) {
    case "shot":
      return s.name;
    case "coral":
      return `coral-${s.tag}`;
    case "follow":
      return `follow-${s.step}-${s.school ?? ""}`;
    case "planted":
      return `planted-${s.spot}`;
    case "point":
      return `point-${s.at.map((x) => x.toFixed(2)).join(",")}`;
    default:
      return s.kind;
  }
};

/** what was tapped on the reef, in plain numbers */
export interface PickInfo {
  id: GuideId;
  at: [number, number, number];
  /** a guest's coral */
  tag?: number;
  /** a planted colony on the restoration site */
  spot?: number;
  swimmer?: SwimmerId;
  school?: number;
}

/** a stop on a guided tour of the reef: where the camera goes, the thing whose card opens (if any), and for how long */
export interface TourStop {
  info?: Omit<PickInfo, "at">;
  shot: ReefShot | null;
  ms: number;
}

/** the shot that goes with a tap: follow what swims, go up close to what doesn't */
export function shotFor(p: PickInfo): ReefShot | null {
  if (p.swimmer) return { kind: "follow", step: p.swimmer, school: p.school };
  if (p.tag !== undefined) return { kind: "coral", tag: p.tag };
  if (p.id === "rock") return null;
  const size = p.id === "site" || p.id === "tree" ? 2.2 : p.id === "eels" || p.id === "seagrass" ? 1.6 : p.id === "barrel" || p.id === "elkhorn" ? 1.5 : 1.1;
  return { kind: "point", at: p.at, size };
}
