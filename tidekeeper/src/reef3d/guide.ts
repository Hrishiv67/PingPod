/**
 * The field guide: what everything on the reef is, in a line, for when someone taps it.
 * Plain data (no three.js) so the page can show a card without loading the reef code.
 */
import type { IconName } from "../components/ui.tsx";

export type GuideId =
  | "turtle"
  | "ray"
  | "tang"
  | "parrot"
  | "chromis"
  | "sergeant"
  | "yellowtail"
  | "silverside"
  | "eels"
  | "staghorn"
  | "tree"
  | "site"
  | "brain"
  | "star"
  | "fan"
  | "rod"
  | "elkhorn"
  | "tube"
  | "barrel"
  | "seagrass"
  | "rock";

export interface GuideEntry {
  name: string;
  latin?: string;
  line: string;
  /** IUCN Red List status, where it matters */
  status?: string;
  icon: IconName;
  /** it comes back as the week's good things add up (index into UNLOCKS) */
  unlock?: number;
  /** it swims: tapping it follows it */
  swims?: boolean;
}

export const GUIDE: Record<GuideId, GuideEntry> = {
  turtle: {
    name: "Hawksbill turtle",
    latin: "Eretmochelys imbricata",
    line: "Eats sponges, so they can't smother the corals. Hawksbills nest on Grenada's beaches in summer.",
    status: "Critically Endangered",
    icon: "turtle",
    unlock: 2,
    swims: true,
  },
  ray: {
    name: "Spotted eagle ray",
    latin: "Aetobatus narinari",
    line: "Flies in from open water to dig clams and conch out of the sand. It comes where the reef is healthy.",
    icon: "ray",
    unlock: 3,
    swims: true,
  },
  tang: {
    name: "Blue tang",
    latin: "Acanthurus coeruleus",
    line: "Grazes algae all day in roving schools, keeping it off the corals.",
    icon: "fish",
    unlock: 0,
    swims: true,
  },
  parrot: {
    name: "Stoplight parrotfish",
    latin: "Sparisoma viride",
    line: "Scrapes algae off dead coral so young corals can settle. Much of the Caribbean's white sand has been through a parrotfish.",
    icon: "fish",
    unlock: 1,
    swims: true,
  },
  chromis: {
    name: "Blue chromis",
    latin: "Chromis cyanea",
    line: "Picks plankton above the reef and dives into the coral branches when danger comes. Staghorn thickets are its shelter.",
    icon: "fish",
    swims: true,
  },
  sergeant: {
    name: "Sergeant major",
    latin: "Abudefduf saxatilis",
    line: "A stripy damselfish. The males guard patches of purple eggs on the rock.",
    icon: "fish",
    swims: true,
  },
  yellowtail: {
    name: "Yellowtail snapper",
    latin: "Ocyurus chrysurus",
    line: "Cruises above the reef in loose schools, a sign there's food to be had.",
    icon: "fish",
    swims: true,
  },
  silverside: {
    name: "Silversides",
    line: "A bait ball of tiny fish, packed tight so no one of them stands out.",
    icon: "fish",
    swims: true,
  },
  eels: {
    name: "Garden eels",
    latin: "Heteroconger longissimus",
    line: "Live in burrows in the sand, picking plankton from the current. Come close and they duck in.",
    icon: "fish",
  },
  staghorn: {
    name: "Staghorn coral",
    latin: "Acropora cervicornis",
    line: "One of the fastest-growing corals, and almost gone from the Caribbean since the 1980s. Guests' fragments hang at the front, the reef team's own behind them.",
    status: "Critically Endangered",
    icon: "coral",
  },
  tree: {
    name: "Coral tree",
    line: "Fragments hang off the bottom on lines, where the water moves, algae can't reach them and they grow fast.",
    icon: "sprout",
  },
  site: {
    name: "Restoration site",
    line: "Storm rubble where grown fragments are planted out. They fuse into a thicket that fish move into.",
    icon: "sparkle",
  },
  brain: {
    name: "Brain coral",
    latin: "Diploria labyrinthiformis",
    line: "Grows a few millimetres a year. A big one can be centuries old.",
    icon: "coral",
  },
  star: {
    name: "Star coral",
    latin: "Orbicella",
    line: "Builds the reef's bulk, polyp by polyp, out of limestone.",
    status: "Endangered",
    icon: "coral",
  },
  fan: {
    name: "Sea fan",
    latin: "Gorgonia ventalina",
    line: "A soft coral that turns its face into the current to catch plankton.",
    icon: "leaf",
  },
  rod: {
    name: "Sea rod",
    line: "A soft coral that bends with the surge. Its polyps open to feed at night.",
    icon: "leaf",
  },
  elkhorn: {
    name: "Elkhorn coral",
    latin: "Acropora palmata",
    line: "Staghorn's broad cousin. Its branches break waves before they reach the beach.",
    status: "Critically Endangered",
    icon: "coral",
  },
  tube: {
    name: "Tube sponge",
    line: "Filters the water through its walls, cleaning it as it feeds. Hawksbills eat sponges.",
    icon: "leaf",
  },
  barrel: {
    name: "Giant barrel sponge",
    latin: "Xestospongia muta",
    line: "Pumps its own volume of water every few seconds, and can live for centuries.",
    icon: "leaf",
  },
  seagrass: {
    name: "Seagrass",
    line: "Shelters young fish and turtles, and holds the sand in place.",
    icon: "leaf",
  },
  rock: {
    name: "The reef",
    line: "Old limestone laid down by corals. Pink crusts of coralline algae help young corals settle.",
    icon: "reef",
  },
};
