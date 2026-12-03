// Everything a guest can do, in plain words, and the sources behind the claims.
// Rates are PROPOSED pilot rates: bushels of the resort's own recycled oyster shell
// that Six Senses commits to the SCORE reef build for each action. Staff can see them
// all on the "How we count" sheet; nothing here is presented as measured impact.

export type Level = "light" | "some" | "hands";
export type Helps = "water" | "energy" | "food" | "plastic" | "habitat" | "community" | "travel";
export type When = "any" | "low-tide" | "morning" | "turtle-night";

export interface Action {
  id: string;
  title: string;
  line: string; // one plain sentence
  helps: Helps;
  bushels: number; // proposed shell commitment per action
  level: Level; // the lightest involvement this is suggested for
  verify: boolean; // a Tide Host confirms it at the session
  when: When;
  where?: string;
}

export const ACTIONS: Action[] = [
  {
    id: "keep-linens",
    title: "Keep your towels and sheets",
    line: "Hang the card on your door and housekeeping skips the wash today.",
    helps: "water",
    bushels: 0.3,
    level: "light",
    verify: false,
    when: "any",
  },
  {
    id: "refill",
    title: "Refill your glass bottle",
    line: "There is a filtered water station on every floor and at the pool.",
    helps: "plastic",
    bushels: 0.1,
    level: "light",
    verify: false,
    when: "any",
  },
  {
    id: "clean-plate",
    title: "Finish your plate",
    line: "Order what you will eat. The kitchen weighs what comes back.",
    helps: "food",
    bushels: 0.2,
    level: "light",
    verify: false,
    when: "any",
  },
  {
    id: "lights-out",
    title: "Lights out for the turtles",
    line: "Close your curtains and switch off balcony lights from 10 pm.",
    helps: "habitat",
    bushels: 0.3,
    level: "light",
    verify: false,
    when: "turtle-night",
  },
  {
    id: "bike",
    title: "Bike instead of taking a car",
    line: "Bikes are free at the front desk. The island is flat.",
    helps: "travel",
    bushels: 0.2,
    level: "some",
    verify: false,
    when: "any",
  },
  {
    id: "gullah-market",
    title: "Visit the Gullah Geechee market",
    line: "Sweetgrass baskets and Lowcountry cooking from Daufuskie families.",
    helps: "community",
    bushels: 0.3,
    level: "some",
    verify: false,
    when: "any",
    where: "Saturdays, the Village Green",
  },
  {
    id: "earth-lab",
    title: "Make something at Earth Lab",
    line: "Forty-five minutes: soap from kitchen oil, compost, or lip balm.",
    helps: "food",
    bushels: 0.5,
    level: "some",
    verify: true,
    when: "any",
    where: "Earth Lab, daily at 11 am",
  },
  {
    id: "shell-bagging",
    title: "Bag shell for the reef",
    line: "Fill mesh bags with the resort's oyster shell. They go into the reef at low tide.",
    helps: "habitat",
    bushels: 1,
    level: "hands",
    verify: true,
    when: "low-tide",
    where: "Earth Lab dock",
  },
  {
    id: "beach-sweep",
    title: "Join the morning beach sweep",
    line: "Thirty minutes with a Tide Host, picking up what the tide left.",
    helps: "plastic",
    bushels: 0.5,
    level: "hands",
    verify: true,
    when: "morning",
    where: "Beach boardwalk, 7:30 am",
  },
];

export const ACTION_BY_ID: Record<string, Action> = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));

/** How the lobby and staff screens say it after the fact. */
export const DONE_LINE: Record<string, string> = {
  "keep-linens": "kept their towels and sheets",
  refill: "refilled a glass bottle",
  "clean-plate": "finished their plate",
  "lights-out": "turned the lights out for the turtles",
  bike: "biked instead of taking a car",
  "gullah-market": "visited the Gullah Geechee market",
  "earth-lab": "made something at Earth Lab",
  "shell-bagging": "bagged shell for the reef",
  "beach-sweep": "joined the morning beach sweep",
};

export const HELPS_LABEL: Record<Helps, string> = {
  water: "Water and energy",
  energy: "Energy",
  food: "Food waste",
  plastic: "Plastic",
  habitat: "Wildlife habitat",
  community: "Local community",
  travel: "Car trips",
};

export const LEVELS: { id: Level; title: string; line: string }[] = [
  { id: "light", title: "Lightly", line: "Small habits that change nothing about your stay." },
  { id: "some", title: "Some of the time", line: "The habits, plus an experience or two." },
  { id: "hands", title: "Hands in the mud", line: "Reef building at low tide and the beach sweep." },
];

/** Every fact the app states, with where it came from. Shown on "How we count" and in /staff. */
export const SOURCES = [
  {
    id: "score",
    fact: "South Carolina's SCORE program turns recycled oyster shell into reef. About 3 bushels build 10 square feet.",
    source: "SC Department of Natural Resources, SCORE",
    url: "https://score.dnr.sc.gov",
  },
  {
    id: "score-scale",
    fact: "Since 2000 SCORE volunteers have recycled over 609,000 bushels of shell and built 34 miles of living shoreline.",
    source: "SCDNR news release, October 2025",
    url: "https://www.dnr.sc.gov/news/2025/Oct/Oct17-score.php",
  },
  {
    id: "lights-out",
    fact: "Hilton Head's Lights Out rule: lights visible from the beach are off or covered from 10 pm to 6 am, May through October.",
    source: "Town of Hilton Head Island",
    url: "https://hiltonheadislandsc.gov/wildlife/seaturtles/",
  },
  {
    id: "earth-lab",
    fact: "Every Six Senses has an Earth Lab where guests make things from what the resort would otherwise throw away.",
    source: "Six Senses",
    url: "https://www.sixsenses.com/en/sustainability/stories/earth-lab",
  },
  {
    id: "fund",
    fact: "Each Six Senses puts 0.5% of revenue into its local Regenerative Impact Fund (renamed from Sustainability Fund in 2025).",
    source: "Six Senses",
    url: "https://www.sixsenses.com/en/sustainability/",
  },
] as const;

export const RESORT = {
  brand: "Six Senses",
  property: "South Carolina Islands",
  reefName: "Calibogue Sound reef",
  reefWhere: "Calibogue Sound, off Daufuskie Island",
  coords: "32°08′N 80°50′W",
  disclosure: "A student concept for the DECA × EHL Hospitality Sustainability Innovation Challenge. Not affiliated with or endorsed by Six Senses or IHG.",
};

/** Photographs (Wikimedia Commons). Credits are shown wherever a photo appears. */
export const PHOTOS = {
  marsh: {
    src: "/photos/marsh.jpg",
    alt: "Golden spartina marsh and a tidal creek at Fish Haul Creek, Hilton Head Island",
    credit: "O. McCrosson, CC BY-SA 4.0",
    place: "Fish Haul Creek, Hilton Head Island",
  },
  pier: {
    src: "/photos/pier.jpg",
    alt: "A boardwalk crossing the salt marsh to a covered dock",
    credit: "O. McCrosson, CC BY-SA 4.0",
    place: "Fish Haul Creek, Hilton Head Island",
  },
  creek: {
    src: "/photos/creek.jpg",
    alt: "Marsh grass, sand and Port Royal Sound under a wide sky",
    credit: "O. McCrosson, CC BY-SA 4.0",
    place: "Fish Haul Creek beach, Hilton Head Island",
  },
  reef: {
    src: "/photos/reef.jpg",
    alt: "An intertidal oyster reef exposed at low tide",
    credit: "Jstuby, public domain",
    place: "Hunting Island, South Carolina",
  },
  shells: {
    src: "/photos/shells.jpg",
    alt: "A beach covered in oyster shell along a wooded shore",
    credit: "Bill Pearmain, CC BY 3.0",
    place: "Shell beach, Daufuskie Island",
  },
} as const;

export type PhotoKey = keyof typeof PHOTOS;
