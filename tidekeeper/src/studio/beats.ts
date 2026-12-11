import type { ReefShot, SwimmerId, TourStop } from "../reef3d/shot.ts";

/**
 * The video, one beat at a time. Each beat is a line or two of the narration (from
 * VIDEO_SCRIPT.md) and what the stage shows while you say it: a slide, the phone, the
 * reef team's laptop, the reef screen, or two of them at once.
 *
 * Layouts:
 * - card: a slide over the live reef (or over a photograph)
 * - phone: the guest's phone, big, with a caption beside it
 * - duo: the phone and the laptop side by side
 * - tv: the reef screen, full frame
 * - pip: the reef screen with the phone standing over its right side
 * - laptop: the reef team's laptop, big
 *
 * In slide words, **two stars** mark the words that land in colour. A slide's lines arrive
 * as you say them: `at` is a word or phrase from the step's narration (see `saidAt`).
 */
export type Layout = "card" | "phone" | "duo" | "tv" | "pip" | "laptop";

export type SlidePhoto = "molinere" | "sagesse" | "split" | "market" | "nesting" | "mangroves" | "nursery";

/** One line on a slide: a label and its words (or a few short points), arriving on `at`. */
export interface Item {
  head?: string;
  text: string | string[];
  at?: string;
  /** a big figure beside the words (the money) */
  big?: string;
}

/** a little picture on the system map */
export type Icon = "card" | "phone" | "drop" | "bed" | "bill" | "badge" | "diver" | "mail";

/** A big figure (counting up) or a big phrase, its line, and where it comes from. */
export interface Fact {
  value?: number;
  prefix?: string;
  suffix?: string;
  big?: string;
  line: string;
  more?: string;
  source: string;
  at?: string;
}

/** a bar: the share who said yes (0 to 100), how many of how many, and the word it grows on */
export interface Bar {
  pct: number;
  count: string;
  at: string;
}

export type Card =
  /** you, big, beside the words: the tagline rises on `at`, the QR code on `qr` */
  | { kind: "me"; title?: string; tagline: string; at: string; caption?: string; photo?: SlidePhoto; credit?: string; qr?: string }
  /** the name, and how it works in four steps */
  | { kind: "title"; steps: Item[]; /** a code to the live app, with this line */ qr?: string }
  /** labelled lines, with a photograph or the map beside them, or three columns */
  | {
      kind: "panel";
      title?: string;
      photo?: SlidePhoto;
      photoLine?: string;
      map?: boolean;
      cols?: boolean;
      rows: Item[];
      strip?: { head: string; at?: string; items: Item[] };
      source?: string;
    }
  /** big figures, one under another, each with its source */
  | { kind: "facts"; items: Fact[] }
  /**
   * a bar chart: one row per question, a bar for each group of people, out of 100%. Each
   * bar grows as you say its word; the groups are named in the legend, colours fixed.
   */
  | {
      kind: "bars";
      title: string;
      lead: string;
      groups: [string, string];
      rows: { label: string; bars: [Bar, Bar] }[];
      source: string;
    }
  /** a table: the rows you say light up */
  | { kind: "table"; head: [string, string, string]; rows: { cells: [string, string, string]; at?: string; glow?: boolean }[]; foot?: Item; source?: string }
  /** a problem, and its answer */
  | { kind: "pairs"; head: [string, string]; rows: { a: string; b: string; at?: string }[] }
  /** what others do, side by side: a tick or a cross under each question, and the answer last */
  | { kind: "compare"; cols: [string, string]; rows: { name: string; who: string; marks: [boolean, boolean]; notes: [string, string]; at?: string; us?: boolean }[]; foot?: Item; source?: string }
  /**
   * the whole system on one page, joined up: what the guest uses, what counts their
   * choices, the one reef it all adds up on, and what follows them home
   */
  | {
      kind: "system";
      title: string;
      cols: { head: string; line: string; at: string; nodes: { icon: Icon; name: string; line: string }[] }[];
      hub: { name: string; line: string; at: string };
      loop: { text: string; at: string };
    }
  /** one big statement, its parts, and a closing line */
  | { kind: "statement"; lead: string; text: string; items: Item[]; foot?: Item }
  /** who runs it, and the real things it needs */
  | { kind: "kit"; roles: Item[]; at?: string }
  /** the money (each line with its figure), then the risks (a line each) */
  | { kind: "strips"; strips: { head: string; rows: Item[]; short?: boolean }[]; source?: string }
  | { kind: "end" };

/** Things a beat sets up as you arrive at it (going forward, once a take; or with Redo). */
export type Setup = "prepare" | "ray" | "lapse";

/** A button (and key) for something to happen on cue, while you talk. */
export type Cue = "lapse" | "ray" | "till";

/** A tour of the reef screen: the camera goes from one thing to the next and opens its card. */
export type Tour = "bay" | "life" | "meet";

export interface Beat {
  id: string;
  section: number;
  layout: Layout;
  card?: Card;
  /** what the reef screen shows: a held shot, or null for its own view */
  tv?: ReefShot | null;
  /** hide the reef screen's clock, code and feed (cued moments still show) */
  clean?: boolean;
  laptop?: "feed" | "impact" | "people" | "program" | "demo";
  /** send the phone to a page as you arrive */
  phone?: string;
  /** the caption on screen: one plain line */
  lower?: string;
  /** the narration, as you'll say it */
  say: string;
  /** words you can leave out if the take clock says you're behind (each is in `say`) */
  skip?: string[];
  /** what to click while you say it */
  todo?: string;
  /** the least time the screen needs, in seconds (taps, scans, a shot playing), if longer than the words */
  hold?: number;
  setup?: Setup;
  cue?: { kind: Cue; label: string; key: string };
  /** tour the reef screen on this step (and let the mouse turn it and click on things) */
  tour?: Tour;
  /** something held up to the camera: the card in every room */
  prop?: "roomcard";
  /** something beside the screen: the monthly email a guest gets */
  overlay?: "email";
  /** a label that stays on screen for the whole step (what the reef screen is showing) */
  tag?: string;
}

/** each section's title, in the script column beside the stage */
export const SECTIONS = [
  "",
  "Tidekeeper",
  "The brand and its guests",
  "The problem",
  "Industry trends",
  "What hotels do today",
  "The concept",
  "A guest's stay",
  "Impact",
  "Why it's new",
  "Why it's Six Senses",
  "How it runs",
  "Thank you",
];

/** the live app, for the QR codes on the last slides (a take recorded anywhere still points here) */
export const LIVE_URL = "https://tidekeeper-gamma.vercel.app/";

const shot = (name: "above" | "nursery" | "reef" | "outplant"): ReefShot => ({ kind: "shot", name });
/** behind the slides, the reef camera swims on round the bay without a cut, like one long take */
const cruise: ReefShot = { kind: "cruise" };

/** the sea life a week brings back, in the order it comes */
const LIFE = ["tang", "parrot", "turtle", "ray"] as const satisfies readonly SwimmerId[];

/**
 * Each tour's stops, timed to the words. The bay: a wide look, the nursery trees, then the
 * guest's own coral (`mine`, its tag). The sea life: the guest's coral, then each animal the
 * week brought back, in the order it came.
 */
export function tourStops(t: Tour, mine: number | null): TourStop[] {
  const coral = (ms: number, card: boolean): TourStop[] =>
    mine === null ? [] : [{ info: card ? { id: "staghorn", tag: mine } : undefined, shot: { kind: "coral", tag: mine }, ms }];
  if (t === "bay") return [{ shot: shot("above"), ms: 4200 }, { info: { id: "tree" }, shot: shot("nursery"), ms: 3800 }, ...coral(6000, true)];
  // meet the reef: a card on each creature in turn, as if a guest tapped it
  if (t === "meet") return LIFE.map((step): TourStop => ({ info: { id: step, swimmer: step }, shot: { kind: "follow", step }, ms: 2000 }));
  return [...coral(2400, false), ...LIFE.map((step, n): TourStop => ({ info: { id: step, swimmer: step }, shot: { kind: "follow", step }, ms: n === 0 ? 3600 : 3200 }))];
}

export const BEATS: Beat[] = [
  // 1. Who's talking, and the idea ------------------------------------------------------
  {
    id: "open",
    section: 1,
    layout: "card",
    card: { kind: "me", tagline: "Do good. **Watch it grow.**", at: "Do good", caption: "Six Senses La Sagesse · a luxury resort in Grenada, the Caribbean" },
    clean: true,
    tv: cruise,
    say: "Hi judges, I'm [Your name]. On holiday, refilling this bottle does good you never see. At Six Senses La Sagesse, in Grenada, it earns you a **real coral**. Do good. Watch it grow. (lift the bottle)",
    skip: ["in Grenada,"],
    todo: "Hold your bottle up to the camera on “refilling this bottle”, and again on “Do good”.",
  },
  {
    id: "how",
    section: 1,
    layout: "card",
    card: {
      kind: "title",
      steps: [
        { text: "Scan the card in your room", at: "Meet" },
        { text: "Your first green choice earns a real coral", at: "Your first" },
        { text: "Every choice after grows it in 3D", at: "every choice after" },
        { text: "Divers plant the real one on the reef", at: "Later" },
      ],
      qr: "Try it as you watch",
    },
    clean: true,
    tv: cruise,
    say: "Meet **Tidekeeper**, my guest app. Your first green choice earns a **real** baby coral. Every choice after grows it in 3D. Later, divers **plant** it on the reef.",
  },

  // 2. The brand and its guests -------------------------------------------------------
  {
    id: "brand",
    section: 2,
    layout: "card",
    card: {
      kind: "panel",
      photo: "sagesse",
      photoLine: "La Sagesse, Grenada: opened 2024, the brand's first in the Caribbean · 71 suites and villas · from about US$630 a night · bottles its own water · grows food for its kitchens",
      rows: [
        { head: "Six Senses", text: "IHG's luxury wellness brand · founded 1995, with wellness and sustainability at its core · part of IHG since 2019", at: "Six Senses is" },
        { head: "Its purpose", text: "Reconnect people with themselves, others and the world", at: "built to" },
        { head: "Tidekeeper", text: "Does it through the reef", at: "Tidekeeper does" },
        { head: "Every resort", text: "A Regenerative Impact Fund (0.5% of revenue) and an Earth Lab (workshops) · at La Sagesse, the Fund would pay for the corals", at: "through the reef" },
      ],
      source: "Sources: IHG, 2019; Six Senses; Michelin Guide; Mr & Mrs Smith",
    },
    clean: true,
    tv: cruise,
    say: "First, the brand and its guests. Six Senses is IHG's **luxury** wellness brand, built to reconnect people with themselves, others and the world. Tidekeeper does it **through the reef**.",
  },
  {
    id: "guests",
    section: 2,
    layout: "card",
    card: {
      kind: "panel",
      map: true,
      rows: [
        { head: "Who", text: "Affluent, wellness-minded couples and families · about 5 nights (est.)", at: "affluent" },
        { head: "From", text: "Mostly the US: 54% of Grenada's visitor arrivals", at: "mostly American" },
        { head: "Spend", text: "From about US$630 a night", at: "mostly American" },
        { head: "Here for", text: "Nature, the spa and the reef", at: "here for" },
        { head: "They want", text: "A trip that does good (93% want greener travel, Booking.com 2025)", at: "They want" },
        { head: "What stops them", text: "Effort: 4 in 10 say green choices take too much (Booking.com 2026)", at: "without the homework" },
      ],
      source: "Sources: Grenada Tourism Authority, via Travel Weekly 2026; Booking.com 2025; Six Senses La Sagesse",
    },
    clean: true,
    tv: cruise,
    say: "The guests are **affluent**, wellness-minded couples and families, mostly American, here for nature, the spa and the reef. They want their trip to do **good**, without the homework.",
  },
  {
    id: "survey",
    section: 2,
    layout: "card",
    card: {
      kind: "bars",
      lead: "My own survey · 15 travellers · 2026",
      title: "The guests Six Senses serves care **most**",
      groups: ["All 15 travellers", "The 9 who travel for nature or wellness"],
      rows: [
        {
          label: "Sustainability shapes where they book",
          bars: [
            { pct: 67, count: "10 of 15", at: "Two in three" },
            { pct: 89, count: "8 of 9", at: "eight of nine" },
          ],
        },
        {
          label: "Would pay 10% more for a greener stay",
          bars: [
            { pct: 53, count: "8 of 15", at: "would pay" },
            { pct: 89, count: "8 of 9", at: "would pay" },
          ],
        },
      ],
      source: "My survey, run in 2026 · 15 responses, a small sample · yes answers: 10 of 15 and 8 of 9; 8 of 15 and 8 of 9",
    },
    clean: true,
    tv: cruise,
    hold: 12,
    say: "I ran **my own survey of 15 travellers**. Two in three say sustainability shapes where they book. For nature and wellness travellers, it's **eight of nine**, and all eight would pay 10 percent more.",
  },

  // 3. The problem ------------------------------------------------------------------------
  {
    id: "issues",
    section: 3,
    layout: "card",
    card: {
      kind: "table",
      head: ["Pressure", "What it does to the reef", "Tidekeeper's answer"],
      rows: [
        { cells: ["Carbon", "Hotter seas, bleaching", "Replant what heat kills"], at: "8 percent", glow: true },
        { cells: ["Plastic", "Debris", "Refill your bottle"], at: "plastic", glow: true },
        { cells: ["Laundry", "Wastewater, energy", "Keep your towels (cuts loads ~17%)"], at: "laundry", glow: true },
        { cells: ["Sunscreen", "Chemical stress", "Mineral sunscreen"], at: "The reef takes" },
        { cells: ["Lionfish", "Eat young reef fish", "Order the lionfish"], at: "The reef takes" },
        { cells: ["Mangrove loss", "Silt, lost fish nurseries", "Plant mangroves"], at: "The reef takes" },
      ],
      foot: { text: "My focus: **marine conservation**", at: "my focus" },
      source: "Tourism's 8% of emissions: Lenzen et al., Nature Climate Change 2018 · laundry: AHLA average for towel and linen reuse, via Smithsonian",
    },
    clean: true,
    tv: cruise,
    say: "Next, environmental issues in tourism. Tourism causes about **8 percent** of global emissions, and resorts add plastic and laundry wastewater. The reef takes the hit, so my focus is **marine conservation**.",
  },
  {
    id: "lost",
    section: 3,
    layout: "card",
    card: {
      kind: "facts",
      items: [
        {
          value: 97,
          suffix: "%",
          line: "of staghorn coral lost since the 1980s",
          more: "Cause: white band disease. Threats now: heat, disease, pollution.",
          source: "NOAA Fisheries",
          at: "NOAA",
        },
        { value: 84, suffix: "%", line: "of the world's reef area hit by bleaching heat, 2023 to 2025", source: "NOAA Coral Reef Watch; ICRI, 2025", at: "bleaching" },
        { value: 31, suffix: "%", line: "of Grenada's economy is tourism", source: "Grenada Tourism Satellite Account 2024 (2018 data)", at: "Tourism is" },
      ],
    },
    clean: true,
    tv: cruise,
    say: "NOAA says staghorn, the coral Tidekeeper grows, has crashed **97 percent**, and bleaching has hit **84 percent** of the world's reefs. Tourism is **31 percent** of Grenada's economy, so a dying reef is a **business** risk.",
    skip: ["the coral Tidekeeper grows,"],
  },

  // 4. Industry trends --------------------------------------------------------------------
  {
    id: "trend-want",
    section: 4,
    layout: "card",
    card: {
      kind: "facts",
      items: [
        { value: 93, suffix: "%", line: "of travellers want greener choices", source: "Booking.com Sustainable Travel Report 2025", at: "Booking.com" },
        { value: 42, suffix: "%", line: "say finding them takes too much effort", source: "Booking.com 2026 · 32,500 travellers", at: "but over" },
        { big: "Prove it", line: "Green claims must be provable", source: "EU Directive 2024/825 · US FTC Green Guides", at: "Regulators" },
      ],
    },
    clean: true,
    tv: cruise,
    say: "Now, hotel issues and trends. Booking.com finds **93 percent** of travellers want greener choices, but over four in ten say finding them takes too much **effort**. Regulators crack down on **unproven** green claims.",
    skip: ["Booking.com finds"],
  },
  {
    id: "trend-more",
    section: 4,
    layout: "card",
    card: {
      kind: "facts",
      items: [
        { big: "Take part", line: "Guests want to take part, not just watch. Hotels aim to leave places better.", source: "EHL Hospitality Industry Outlook 2026", at: "EHL" },
        { big: "Over half", line: "of 246 US hoteliers surveyed say they're understaffed", source: "AHLA survey, 2026", at: "Yet" },
        { big: "15–25%", line: "of each booking goes to booking sites as commission", source: "Cloudbeds, OTA commission guide", at: "booking sites" },
      ],
    },
    clean: true,
    tv: cruise,
    say: "EHL's 2026 Outlook says guests want to **take part**. Yet over half of US hoteliers say they're **short-staffed**, and booking sites take 15 to 25 percent.",
  },
  {
    id: "why",
    section: 4,
    layout: "card",
    card: {
      kind: "pairs",
      head: ["The problem", "Tidekeeper's answer"],
      rows: [
        { a: "Too much effort", b: "One scan, or nothing at all", at: "take seconds" },
        { a: "Claims hard to trust", b: "Every choice counted where it happens", at: "get counted" },
        { a: "Short-staffed", b: "No new staff", at: "need no" },
        { a: "Nothing to take part in", b: "A real coral", at: "end in" },
        { a: "Booking-site fees", b: "Monthly photos bring guests back direct", at: "real coral" },
      ],
    },
    clean: true,
    tv: cruise,
    say: "Tidekeeper answers each one. Choices take **seconds**, get **counted** without forms, need no new staff, and end in **real coral**.",
  },

  // 5. What hotels do today -----------------------------------------------------------------
  {
    id: "gap",
    section: 5,
    layout: "card",
    card: {
      kind: "compare",
      cols: ["Every guest can join", "Yours to follow"],
      rows: [
        {
          name: "Points or trees for green choices",
          who: "Marriott Make a Green Choice (since dropped) · Accor Plant for the Planet",
          marks: [true, false],
          notes: ["Yes", "A shared reward"],
          at: "hotels that reward",
        },
        {
          name: "Buy a coral, or dive to plant one",
          who: "Four Seasons Maldives · Six Senses Laamu, Maldives",
          marks: [false, true],
          notes: ["Some guests", "Yes"],
          at: "resorts that sell",
        },
        { name: "Tidekeeper", who: "A real coral for each room", marks: [true, true], notes: ["Every room", "Yes"], at: "None", us: true },
      ],
      foot: { text: "Outside hotels: Alipay's Ant Forest, where people earn real trees (UN Champions of the Earth 2019)", at: "None" },
      source: "Sources: Marriott; Accor; Four Seasons; Six Senses; UNEP",
    },
    clean: true,
    tv: cruise,
    say: "My research found hotels that reward green choices with points or trees, and resorts that sell corals or let divers plant them. **None** lets every room earn its own.",
  },

  // 6. The concept ------------------------------------------------------------------------------
  {
    id: "objective",
    section: 6,
    layout: "card",
    card: {
      kind: "statement",
      lead: "The underlying objective",
      text: "Close the gap between wanting greener choices and **making** them",
      items: [
        { text: "Raise awareness: perception up 1 point", at: "raises" },
        { text: "Involve every guest: half of stays join", at: "involves" },
        { text: "Change behaviour: every choice counted", at: "changes" },
      ],
      foot: { text: "From behind the scenes to front of house", at: "behaviour" },
    },
    clean: true,
    tv: cruise,
    setup: "prepare",
    say: "The concept's underlying objective? Close the gap between wanting greener choices and **making** them. It raises **awareness**, involves every guest, and changes perception and **behaviour**.",
    todo: "Arriving here starts a fresh guest on the phone, ready for check-in.",
  },

  // 7. A guest's stay, live ------------------------------------------------------------------------
  {
    id: "checkin",
    section: 7,
    layout: "pip",
    tv: null,
    hold: 15,
    prop: "roomcard",
    lower: "Reef partner: a licensed Grenadian coral nursery",
    say: "Now I'm a guest, and in our room there's this card. One scan reserves a real baby coral for **our room**, in a local reef nursery. I name it **Mango**, and pick how much I'll do.",
    todo: "The room card slides in by itself. Phone: Dive in → What is it? → Next… → Name your coral: type Mango, pick a colour → Next → Some → tap a number if you like → Start.",
  },
  {
    id: "refill",
    section: 7,
    layout: "pip",
    tv: null,
    hold: 12,
    lower: "Easiest first: a refill keeps plastic off day trips · counts once a day",
    say: "My first green choice is a refill. I fill my bottle at the pool and scan the code there. That scan counts it, and **Mango is ours**, on my phone and the Earth Lab's reef screen.",
    todo: "Refill your bottle → Scan → Open camera. The phone reads the POOL code: “Mango is yours!” The reef screen cuts to Mango.",
  },
  {
    id: "towels",
    section: 7,
    layout: "pip",
    tv: null,
    hold: 12,
    lower: "Counted by: a scan where it happens · housekeeping's round · the bill · a host's card",
    say: "Some choices **count themselves**. I keep my towels, and housekeeping taps once on their usual round. And when any guest orders lionfish, a reef pest, the bill counts it.",
    todo: "Phone: Keep your towels → Keep them. A few seconds later the round reaches the room: Mango grows, and the reef screen shows Housekeeping. The lionfish lands on the bill 3 seconds after that, or press T on “the bill counts it”.",
    cue: { kind: "till", label: "Another guest's lionfish on the bill", key: "t" },
  },
  {
    id: "host",
    section: 7,
    layout: "pip",
    tv: null,
    setup: "ray",
    hold: 13,
    lower: "Guests copy guests: hotel towel study, Goldstein, Cialdini & Griskevicius 2008",
    say: "At an Earth Lab workshop, I scan the host's card. **Everyone's** choices add up on this shared reef and bring sea life back. It's shared because **guests copy guests**.",
    todo: "Phone: Make something at Earth Lab → Scan card → Open camera. It grows, and the eagle ray comes back on both screens. Press R only if it hasn't.",
    cue: { kind: "ray", label: "Bring the ray back now", key: "r" },
  },
  {
    id: "explore",
    section: 7,
    layout: "tv",
    tv: null,
    clean: true,
    tour: "meet",
    hold: 8,
    lower: "Tap anything on the reef, in the app or on the Earth Lab's screen, and it says what it is and its job",
    say: "And the whole reef is **interactive**. Tap any fish, the turtle or the ray, and it tells you its **job** on the reef.",
    todo: "Nothing to press: the reef screen meets each one in turn. You can click any fish yourself too.",
  },
  {
    id: "after",
    section: 7,
    layout: "phone",
    hold: 9,
    lower: "A photo of its nursery tree every month, its tag marked. Then the reef.",
    say: "At checkout, I get my **reef receipt**. Every month, divers photograph each nursery tree, so from home I watch Mango grow and get **planted**.",
    todo: "My stay → Check out → tap a number if you like → Check out again on the card that slides up → Follow Mango.",
  },

  // 8. Impact ---------------------------------------------------------------------------------------
  {
    id: "stake-guests",
    section: 8,
    layout: "tv",
    tv: null,
    clean: true,
    setup: "lapse",
    hold: 12,
    overlay: "email",
    lower: "Guests: learn what a stay does to a reef, and follow a coral home · The hotel: green claims backed by real counts",
    say: "Now, the impact on each stakeholder. **Guests** learn how their stay helps a reef, and get a coral to follow from home. **The hotel** gets green claims backed by real counts, and monthly photos that bring guests back.",
    todo: "The year plays by itself, about 11 seconds. Press L to play it again.",
    cue: { kind: "lapse", label: "Play the year again", key: "l" },
  },
  {
    id: "stake-people",
    section: 8,
    layout: "card",
    card: {
      kind: "panel",
      photo: "market",
      photoLine: "St George's market, Grenada",
      rows: [
        {
          head: "Hotel employees",
          text: [
            "Lighter rounds: fewer towels to change, no hours cut (reuse cuts laundry loads ~17%, AHLA)",
            "Thanked by name if they opt in, and reef training from the partner",
            "A greener employer: 7 in 10 Gen Zs say it matters (Deloitte 2025)",
          ],
          at: "Hotel employees",
        },
        {
          head: "The wider community",
          text: ["About US$42,000 a year to a Grenadian reef nursery (US$25 a coral)", "Lionfish bought from local fishers (proposed)", "Free reef lessons for island schools at the Earth Lab (proposed)"],
          at: "The wider community",
        },
        { head: "The reef: year one, at target (est.)", text: ["About 1,700 corals grown; about 1,200 alive a year after planting (70%)", "About 3,400 towel changes skipped (2 a joining stay)"], at: "And the reef" },
      ],
      source: "Sources: AHLA, via Smithsonian; Deloitte Gen Z and Millennial Survey 2025; Perry Institute (Reef Rescue Network) · estimates: about 3,370 stays a year, half of them join",
    },
    clean: true,
    tv: cruise,
    say: "**Hotel employees** get lighter rounds, thanks by name, and reef training. In **the wider community**, a Grenadian reef nursery earns about **42,000 dollars** a year, local fishers sell the lionfish, and island schools get free reef lessons. And the reef gets about **1,200 surviving corals** a year.",
  },
  {
    id: "targets",
    section: 8,
    layout: "laptop",
    laptop: "impact",
    hold: 10,
    lower: "Year-one targets: 50% of stays join · 70% of corals alive · perception +1 · 1 in 20 rebook direct · demo data",
    say: "A dashboard tracks **engagement**, **impact** and guest **perception**. Year-one targets are half of stays joining, seven in ten corals surviving, and **one in twenty** rebooking direct.",
  },

  // 9. Why it's new ---------------------------------------------------------------------------------
  {
    id: "innovation",
    section: 9,
    layout: "card",
    card: {
      kind: "system",
      title: "One connected system: every room earns its **own**",
      cols: [
        {
          head: "Technology",
          line: "What the guest uses",
          at: "every room",
          nodes: [
            { icon: "card", name: "Room card", line: "One scan, no login" },
            { icon: "phone", name: "The app", line: "Choices, and a 3D reef to explore" },
          ],
        },
        {
          head: "Delivery",
          line: "Counted by what already runs",
          at: "daily routines",
          nodes: [
            { icon: "drop", name: "Station code", line: "Refills" },
            { icon: "bed", name: "Housekeeping", line: "Towels kept" },
            { icon: "bill", name: "The bill", line: "Lionfish" },
            { icon: "badge", name: "Host's card", line: "Workshops" },
          ],
        },
        {
          head: "Resources",
          line: "Paid by the Impact Fund",
          at: "follows you",
          nodes: [
            { icon: "diver", name: "Reef partner", line: "Grows, photographs and plants each coral" },
            { icon: "mail", name: "Monthly photo", line: "Watch it grow from home" },
          ],
        },
      ],
      hub: { name: "One shared reef", line: "On the Earth Lab's reef screen, and the reef team's dashboard", at: "count each" },
      loop: { text: "…and guests come back to see it", at: "home" },
    },
    clean: true,
    tv: cruise,
    hold: 12,
    say: "What's **creative and innovative** isn't the coral. It's one **connected system**. Every room earns its own, the resort's daily routines count each choice, and it follows you home.",
  },

  // 10. Why it's Six Senses -------------------------------------------------------------------------
  {
    id: "brandfit",
    section: 10,
    layout: "card",
    card: {
      kind: "panel",
      title: "Reconnect with yourself, others and **the world**",
      cols: true,
      rows: [
        { head: "Yourself", text: "Time in nature at your own pace, and a quiet snorkel at the nursery", at: "with yourself" },
        { head: "Others", text: "One coral per room, and one reef everyone grows", at: "with others" },
        { head: "The world", text: "A real coral on Grenada's reef", at: "with the world" },
      ],
      strip: {
        head: "Every guest can join",
        at: "every guest can",
        items: [
          { head: "Kids", text: "Grow With Six Senses" },
          { head: "No phone", text: "Tell your GEM (Guest Experiences Maker, 24 h)" },
          { head: "Lionfish", text: "On the Eat With Six Senses menu (proposed)" },
        ],
      },
      source: "Six Senses La Sagesse",
    },
    clean: true,
    tv: cruise,
    say: "It's true to Six Senses, reconnecting you with **yourself** through nature, with **others** through a reef you grow together, and with **the world** through a real coral. Every guest can join, kids too, even without a phone.",
    skip: ["kids too,"],
  },

  // 11. How it runs --------------------------------------------------------------------------------
  {
    id: "takes",
    section: 11,
    layout: "card",
    card: {
      kind: "kit",
      roles: [
        { head: "Owner", text: "The Sustainability Manager", at: "Sustainability Manager" },
        {
          head: "Reef partner",
          text: "Licensed, chosen by tender from Grenada's coral nurseries (e.g. the Reef Rescue Network, Quarantine Point, 2025)",
          at: "licensed reef partner",
        },
        { head: "Housekeeping, restaurant, hosts", text: "One tap, or none", at: "grows" },
        {
          head: "Timeline",
          text: [
            "Month 1: tender the partner, print the cards",
            "Months 2 and 3: the 300-coral pilot",
            "Month 3: go on if 40% of stays join, then every room",
            "Then: other Six Senses island resorts (e.g. Laamu, Maldives; Zil Pasyon, Seychelles)",
          ],
          at: "Month one",
        },
      ],
      at: "print the cards",
    },
    clean: true,
    tv: cruise,
    say: "Finally, **delivery and feasibility**. The Sustainability Manager runs it, and a licensed reef partner grows, photographs and plants each coral. Month one, we pick the partner and print the cards. Then a two-month **300-coral pilot**, then every room.",
  },
  {
    id: "money",
    section: 11,
    layout: "card",
    card: {
      kind: "strips",
      strips: [
        {
          head: "The money (estimates)",
          rows: [
            { big: "US$25", head: "Per coral", text: "To grow and plant one · paid by the Impact Fund, free to guests", at: "Each coral" },
            { big: "300", head: "The pilot", text: "Corals, about US$7,500, about 14% of the Fund · at month 3, go on if 40% of stays join", at: "free to guests" },
            { big: "US$42,000", head: "Year one", text: "About 1,700 corals, one per room that joins · ~80% of the Fund (≥ US$53,000); saved fees top it up", at: "A full year" },
            { big: "US$40,000", head: "Saved a year", text: "In booking-site fees, if 1 in 20 joining stays books direct (beyond the usual rate)", at: "the hotel saves" },
            { big: "US$2,500", head: "The hotel's own cost", text: "Reef screen, print and hosting", at: "booking-site fees" },
          ],
        },
        {
          head: "The risks",
          short: true,
          rows: [
            { head: "A coral dies:", text: "we tell you, and plant a spare", at: "If a coral dies" },
            { head: "Storms, heat:", text: "two nursery sites, at two depths" },
            { head: "Costs rise:", text: "re-tender; fees saved top up the Fund" },
            { head: "Privacy:", text: "a room code, no login; email only if you opt in" },
            { head: "Data:", text: "the pilot uses a nightly export" },
            { head: "Partner:", text: "about 150 corals a month, set by tender" },
          ],
        },
      ],
      source: "Per coral: the Perry Institute's US$25 'Adopt a Coral' (a benchmark; the tender sets the price) · fees: 5 nights × US$630 × 15% · the Fund: 0.5% of revenue (≥ US$53,000 from rooms alone)",
    },
    clean: true,
    tv: cruise,
    hold: 13,
    say: "Each coral costs about **25 dollars**, paid by the Impact Fund, free to guests. A full year is about **42,000 dollars**, and if one joining stay in twenty rebooks direct, the hotel saves about **40,000 dollars** a year in booking-site fees. If a coral dies, we **replant**.",
  },

  // 12. The close ------------------------------------------------------------------------------------
  {
    id: "close",
    section: 12,
    layout: "card",
    card: {
      kind: "me",
      title: "Tidekeeper",
      photo: "molinere",
      tagline: "Do good. **Watch it grow.**",
      at: "Do good",
      caption: "Scan to try it yourself: the live reef and the app, on your phone",
      qr: "Now every guest",
      credit: "Molinere Underwater Sculpture Park, Grenada · Jason deCaires Taylor, 2006 · photo: SunCat, CC BY 2.0",
    },
    say: "Twenty years ago, after a hurricane, Grenada grew a reef on underwater **statues**. Now every guest can help it **grow**. Scan to try it. Do good. Watch it grow. (raise the bottle) Thank you!",
    todo: "Raise the bottle on “Do good”.",
    skip: ["after a hurricane,"],
  },
  {
    id: "end",
    section: 12,
    layout: "card",
    card: { kind: "end" },
    clean: true,
    tv: cruise,
    hold: 3,
    say: "(Hold for 3 seconds, then stop.)",
  },
];

/** a slide with a photograph over the whole stage (the reef screen under it holds its last shot) */
export const coversStage = (b: Beat) => b.card?.kind === "me" && !!b.card.photo;

/** the photographs a step's slide shows */
export const photosOf = (b: Beat): SlidePhoto[] => (b.card && "photo" in b.card && b.card.photo ? [b.card.photo] : []);

/** which frames each layout shows (the rest sleep) */
export const SHOWS: Record<Layout, { phone: boolean; laptop: boolean; tv: boolean }> = {
  card: { phone: false, laptop: false, tv: true },
  phone: { phone: true, laptop: false, tv: false },
  duo: { phone: true, laptop: true, tv: false },
  tv: { phone: false, laptop: false, tv: true },
  pip: { phone: true, laptop: false, tv: true },
  laptop: { phone: false, laptop: true, tv: false },
};

/** the narration with your name in it, and **bold** as plain words (for counting) */
export const spoken = (say: string, name: string) => say.replaceAll("[Your name]", name || "[Your name]");
const plain = (s: string) => s.replace(/\*\*|\(.*?\)/g, "");
export const words = (s: string) => plain(s).split(/\s+/).filter(Boolean).length;

/** about how long a beat runs on camera: the words at a speaking pace, or what the screen needs */
export const beatSecs = (b: Beat, wpm: number) => Math.max((words(b.say) / wpm) * 60, b.hold ?? 0);

/** where the plan has each step start, in seconds from the top */
export function planStarts(wpm: number): number[] {
  const at: number[] = [];
  let t = 0;
  for (const b of BEATS) {
    at.push(t);
    t += beatSecs(b, wpm);
  }
  return at;
}

/** how far into a step's line `at` comes, in seconds at this pace (null: it isn't in the line) */
export function saidAt(say: string, at: string, wpm: number): number | null {
  const line = plain(say).toLowerCase();
  const k = line.indexOf(at.toLowerCase());
  if (k < 0) return null;
  return (words(line.slice(0, k)) / wpm) * 60;
}

/** every `at` a card waits for, so a test can check each one is in its step's line */
export function cardCues(c: Card | undefined): string[] {
  if (!c) return [];
  const of = (xs: { at?: string }[]) => xs.flatMap((x) => (x.at ? [x.at] : []));
  switch (c.kind) {
    case "bars":
      return c.rows.flatMap((r) => r.bars.map((b) => b.at));
    case "me":
      return [c.at, ...(c.qr ? [c.qr] : [])];
    case "title":
      return of(c.steps);
    case "panel":
      return [...of(c.rows), ...(c.strip?.at ? [c.strip.at] : []), ...of(c.strip?.items ?? [])];
    case "facts":
      return of(c.items);
    case "table":
      return [...of(c.rows), ...of(c.foot ? [c.foot] : [])];
    case "pairs":
      return of(c.rows);
    case "compare":
      return [...of(c.rows), ...of(c.foot ? [c.foot] : [])];
    case "system":
      // in the order you say them: the guest's side, what counts, the reef, then home
      return [c.cols[0].at, c.cols[1].at, c.hub.at, c.cols[2].at, c.loop.at];
    case "statement":
      return [...of(c.items), ...of(c.foot ? [c.foot] : [])];
    case "kit":
      return [...of(c.roles), ...(c.at ? [c.at] : [])];
    case "strips":
      return c.strips.flatMap((s) => of(s.rows));
    case "end":
      return [];
  }
}
