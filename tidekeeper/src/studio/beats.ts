import type { ReefShot, SwimmerId, TourStop } from "../reef3d/shot.ts";

/**
 * The video, one beat at a time. Each beat is a line or two of the narration (from
 * VIDEO_SCRIPT.md) and what the stage shows while you say it: a slide, the phone, the
 * reef team's laptop, the lobby screen, or two of them at once.
 *
 * Layouts:
 * - card: a slide over the live reef (or a full-screen photograph)
 * - phone: the guest's phone, big, with a caption beside it
 * - duo: the phone and the laptop side by side
 * - tv: the lobby screen, full frame
 * - pip: the lobby screen with the phone standing over its right side
 * - laptop: the reef team's laptop, big
 *
 * In slide words, **two stars** mark the one word that lands in colour.
 */
export type Layout = "card" | "phone" | "duo" | "tv" | "pip" | "laptop";

export type SlidePhoto = "molinere" | "sagesse" | "split" | "market" | "nesting" | "mangroves" | "nursery";

export type Card =
  | { kind: "title" }
  /** a full-screen photograph, slowly pushing in, with one huge line */
  | { kind: "photo"; photo: SlidePhoto; title: string; line?: string }
  /** a giant figure that counts up, and one short line */
  | { kind: "number"; value: number; prefix?: string; suffix?: string; line: string }
  /** one huge phrase, rising word by word */
  | { kind: "words"; text: string }
  /** huge words over the live reef, the camera drifting */
  | { kind: "reef"; text: string }
  /** a few huge items, arriving one after another */
  | { kind: "sequence"; items: string[] }
  /** where Grenada is, and where its visitors come from */
  | { kind: "map" }
  | { kind: "end" };

/** Things a beat sets up as you arrive at it (going forward, once a take; or with Redo). */
export type Setup = "prepare" | "ray" | "lapse";

/** A button (and key) for something to happen on cue, while you talk. */
export type Cue = "lapse" | "ray" | "till";

/** A tour of the lobby's reef: the camera goes from one thing to the next and opens its card. */
export type Tour = "bay" | "life";

export interface Beat {
  id: string;
  section: number;
  layout: Layout;
  card?: Card;
  /** what the lobby screen shows: a held shot, or null for its own view */
  tv?: ReefShot | null;
  /** hide the lobby screen's clock, code and feed (cued moments still show) */
  clean?: boolean;
  laptop?: "feed" | "impact" | "people" | "program" | "demo";
  /** send the phone to a page as you arrive */
  phone?: string;
  /** the caption on screen: one plain line */
  lower?: string;
  /** the narration, as you'll say it */
  say: string;
  /** what to click while you say it */
  todo?: string;
  /** the least time the screen needs, in seconds (taps, scans, a shot playing), if longer than the words */
  hold?: number;
  setup?: Setup;
  cue?: { kind: Cue; label: string; key: string };
  /** tour the lobby's reef on this step (and let the mouse turn it and click on things) */
  tour?: Tour;
}

export const SECTIONS = [
  "",
  "Tidekeeper",
  "The brand and its guests",
  "Environmental issues in hospitality and tourism",
  "Issues and trends in hotels",
  "The experience and its objective",
  "Impact on stakeholders",
  "Research, what's new, and the brand",
  "Delivery and feasibility",
];

const shot = (name: "above" | "nursery" | "reef" | "outplant"): ReefShot => ({ kind: "shot", name });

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
  return [...coral(2400, false), ...LIFE.map((step, n): TourStop => ({ info: { id: step, swimmer: step }, shot: { kind: "follow", step }, ms: n === 0 ? 3600 : 3200 }))];
}

export const BEATS: Beat[] = [
  // 1. Who's talking, and the idea ------------------------------------------------------
  {
    id: "intro",
    section: 1,
    layout: "card",
    card: { kind: "title" },
    clean: true,
    tv: shot("nursery"),
    say: "Hello judges, I'm [Your name]. This is **Tidekeeper**, an app I designed for Six Senses La Sagesse, a resort on the Caribbean island of **Grenada**.",
  },
  {
    id: "how",
    section: 1,
    layout: "card",
    card: { kind: "sequence", items: ["A real coral in the bay", "Its 3D twin in the app", "Green choices grow it", "Divers plant it on the reef"] },
    clean: true,
    tv: shot("nursery"),
    say: "Guests' everyday green choices earn them a **real** baby coral, tagged on a nursery tree in the bay. Its **3D twin** in the app grows with every choice, and later, divers plant the real one on the reef.",
  },

  // 2. The brand and its guests -------------------------------------------------------
  {
    id: "sagesse",
    section: 2,
    layout: "card",
    card: { kind: "photo", photo: "sagesse", title: "Six Senses La Sagesse", line: "Grenada · the brand's first in the Caribbean" },
    say: "First, **the hospitality brand I selected, and its guests' profile**. Six Senses is IHG's wellness brand, built to help people reconnect with the world around them, with an Earth Lab at every resort.",
  },
  {
    id: "guests",
    section: 2,
    layout: "card",
    card: { kind: "map" },
    clean: true,
    tv: shot("reef"),
    say: "La Sagesse opened in 2024, the brand's first Caribbean resort. Guests are couples and families seeking wellness and nature; over **half** of Grenada's visitors are American. They want to do good, with **proof**.",
  },

  // 3. Environmental sustainability issues in hospitality and tourism ------------------------
  {
    id: "issues",
    section: 3,
    layout: "card",
    card: { kind: "photo", photo: "split", title: "Everything up here ends up **down there**" },
    say: "Next, **the environmental sustainability issues in hospitality and tourism**. My focus is **marine conservation**: on an island, a resort's plastic and laundry water end up on the reef guests came to see.",
  },
  {
    id: "lost",
    section: 3,
    layout: "card",
    card: { kind: "number", value: 97, suffix: "%", line: "of staghorn coral lost since the 1980s" },
    clean: true,
    tv: shot("outplant"),
    say: "NOAA says staghorn coral, a key reef builder, has crashed **97 percent** since the 1980s; **warming** seas are its greatest threat. That's a **business** risk: reefs bring tourism 36 billion dollars a year.",
  },
  {
    id: "molinere",
    section: 3,
    layout: "card",
    card: { kind: "photo", photo: "molinere", title: "Molinere Bay, Grenada", line: "The world's first underwater sculpture park" },
    say: "Grenada is fighting back. After Hurricane **Ivan** wrecked its reefs in 2004, it built the world's first underwater sculpture park, and divers now grow corals on underwater **trees**. But hotel guests **rarely get to help**.",
  },

  // 4. Current issues and trends in the hotel and lodging industry ------------------------
  {
    id: "trend-want",
    section: 4,
    layout: "card",
    card: { kind: "number", value: 93, suffix: "%", line: "of travellers want more sustainable choices" },
    clean: true,
    tv: shot("above"),
    say: "Now, **current issues and trends in the hotel and lodging industry**. Booking.com found 93 percent of travellers want more sustainable choices, but the EU now bans green claims a business can't **prove**.",
  },
  {
    id: "trend-ehl",
    section: 4,
    layout: "card",
    card: { kind: "reef", text: "Take part. Leave it **better**." },
    clean: true,
    tv: shot("reef"),
    say: "EHL's 2026 Outlook says guests now want to **take part**, not just watch, and hotels aim for **net positive**.",
  },
  {
    id: "trend-staff",
    section: 4,
    layout: "card",
    card: { kind: "words", text: "Prove it. Add **zero** work." },
    clean: true,
    tv: shot("nursery"),
    say: "And over half of US hoteliers are **understaffed**. So Tidekeeper has two rules: every choice proves itself, and staff get **zero** extra work.",
  },

  // 5. The proposed experience and its underlying objective ---------------------------------
  {
    id: "objective",
    section: 5,
    layout: "card",
    card: { kind: "sequence", items: ["Raise awareness", "Involve every guest", "Change behaviour"] },
    clean: true,
    tv: shot("outplant"),
    setup: "prepare",
    say: "Here's **the proposed experience and its underlying objective**: raise awareness of the reef, involve **every** guest, not just divers, and change behaviour. Here it is, live.",
    todo: "Arriving here starts a fresh guest on the phone, ready for check-in.",
  },
  {
    id: "checkin",
    section: 5,
    layout: "pip",
    tv: null,
    hold: 16,
    lower: "Scan the card. Name your coral.",
    say: "At check-in, I scan the QR card in my room, and the Tidekeeper **app** opens. Taking part earns me a real staghorn fragment, tag 0417, on the reef partner's nursery tree. I name it **Mango**, and pick how much I'll do.",
    todo: "Dive in → What is it? → Next… → Name your coral → type Mango, pick a colour → Next → Some → Start.",
  },
  {
    id: "refill",
    section: 5,
    layout: "pip",
    tv: null,
    hold: 12,
    lower: "A few easy things a day",
    say: "Each day brings a few easy green choices. I refill at the pool and scan the sticker. Being there **is** the proof: Mango grows, in the app and the lobby.",
    todo: "Scan → Open camera. The phone films the POOL sticker, finds the code, and counts it. The lobby cuts to Mango as it grows.",
  },
  {
    id: "towels",
    section: 5,
    layout: "pip",
    tv: null,
    hold: 12,
    lower: "Counted by what the resort already runs",
    say: "Some choices **count themselves**. Housekeeping's normal round records that I kept my towels. Another guest orders lionfish, an invasive species, and the restaurant till counts it. **Nobody** approves anything.",
    todo: "Phone: Keep your towels → Keep them. A few seconds later the round reaches the room: Mango grows, and the lobby shows Housekeeping. The lionfish lands on the till 3 seconds after that, or press T on “the restaurant till counts it”.",
    cue: { kind: "till", label: "Another guest's lionfish at the till", key: "t" },
  },
  {
    id: "host",
    section: 5,
    layout: "pip",
    tv: null,
    setup: "ray",
    hold: 14,
    say: "At the Earth Lab, I scan the host's card. **Everyone's** choices add up and bring sea life back, like the **eagle ray**, in the app and the lobby. Shared on purpose: studies show guests copy guests.",
    todo: "Phone: Make something at Earth Lab → Scan card → Open camera. It grows, and the ray comes back on both screens. Press R only if it hasn't.",
    cue: { kind: "ray", label: "Bring the ray back now", key: "r" },
  },
  {
    id: "bay",
    section: 5,
    layout: "tv",
    tv: shot("above"),
    clean: true,
    tour: "bay",
    hold: 14,
    lower: "Every real coral has a 3D twin here",
    say: "This is the live **3D** bay. Every real coral in the nursery has a twin here, like **Mango**. It grows a stage with each proven choice; real nursery corals here grow about **15 centimetres** a year.",
    todo: "The camera goes to the nursery, then Mango, by itself. You can also drag the screen to turn the reef, or click anything.",
  },
  {
    id: "after",
    section: 5,
    layout: "phone",
    hold: 9,
    lower: "A photo every month. Then the reef.",
    say: "At checkout, I get Mango's **receipt**. Every month, the reef partner's divers **photograph each tagged coral**, so I watch Mango grow, then see it **planted** after about six months.",
    todo: "My stay → Check out → Check out again on the card that slides up → Follow Mango.",
  },

  // 6. Its impact amongst stakeholders -------------------------------------------------------
  {
    id: "stake-guests",
    section: 6,
    layout: "tv",
    tv: null,
    clean: true,
    setup: "lapse",
    hold: 12,
    lower: "A pilot year, sped up: guests' corals planted, rubble becoming reef",
    say: "Now for **its impact amongst stakeholders**. Here's a pilot year, simulated and sped up. **Guests** get proof their holiday did good, and a coral to follow home.",
    todo: "The year plays by itself, about 11 seconds. Press L to play it again.",
    cue: { kind: "lapse", label: "Play the year again", key: "l" },
  },
  {
    id: "stake-staff",
    section: 6,
    layout: "laptop",
    laptop: "people",
    lower: "Named credit. No new task.",
    say: "**Hotel employees** get named credit on the lobby screen, and fewer laundry loads for a **stretched** team.",
  },
  {
    id: "stake-grenada",
    section: 6,
    layout: "card",
    card: { kind: "photo", photo: "market", title: "Every coral pays **local** partners", line: "Regenerative Impact Fund · 0.5% of revenue" },
    say: "And **the wider community**: Six Senses' Impact Fund pays local reef partners for every coral, and healthier reefs feed **fishers**.",
  },
  {
    id: "targets",
    section: 6,
    layout: "laptop",
    laptop: "impact",
    hold: 10,
    lower: "Measured live. Published either way.",
    say: "We **measure** it live on the reef team's dashboard. Year-one targets: **half** of stays taking part, seven in ten corals alive a year after planting, and more **direct** bookings.",
  },

  // 7. Research, what's new, and the brand ------------------------------------------------------
  {
    id: "research",
    section: 7,
    layout: "card",
    card: { kind: "sequence", items: ["Four Seasons: buy a coral", "Six Senses Laamu: dive to plant one", "Tidekeeper: every guest earns one"] },
    clean: true,
    tv: shot("reef"),
    say: "My **research into hospitality sustainability practices** found a gap: Four Seasons Maldives sells coral sponsorships, and Six Senses Laamu has guests **dive** to plant coral.",
  },
  {
    id: "new",
    section: 7,
    layout: "card",
    card: { kind: "words", text: "You can't buy it. You **earn** it." },
    clean: true,
    tv: shot("outplant"),
    say: "So what's **creative and innovative**: you can't buy a coral, or need to dive. You **earn** one, with choices that prove themselves.",
  },
  {
    id: "brandfit",
    section: 7,
    layout: "card",
    card: { kind: "reef", text: "Six Senses' own ideas, for **every** guest" },
    clean: true,
    tv: shot("nursery"),
    say: "And it **authentically reflects the brand's identity**: wellness, nature, and Six Senses' own Earth Labs and Impact Fund. It **encourages guest participation**: anyone can join in seconds.",
  },

  // 8. Delivery and feasibility, and the close ---------------------------------------------------
  {
    id: "takes",
    section: 8,
    layout: "card",
    card: { kind: "sequence", items: ["One owner", "One reef partner", "One app", "Zero new tasks"] },
    clean: true,
    tv: shot("nursery"),
    say: "Finally, **the design of its delivery, and its feasibility**. The Sustainability Manager owns it, a licensed reef partner grows and plants the corals, the Impact Fund pays, and staff get **zero** new tasks.",
  },
  {
    id: "callback",
    section: 8,
    layout: "card",
    card: { kind: "photo", photo: "molinere", title: "Now every guest gets to **help**", line: "Tidekeeper · Six Senses La Sagesse" },
    say: "Twenty years ago, Grenada grew a reef on statues. Now every guest can **help** it grow. Thank you!",
  },
  {
    id: "end",
    section: 8,
    layout: "card",
    card: { kind: "end" },
    clean: true,
    tv: shot("above"),
    hold: 5,
    say: "(Smile. Hold for 5 seconds, then stop.)",
  },
];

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
export const words = (s: string) => s.replace(/\*\*|\(.*?\)/g, "").split(/\s+/).filter(Boolean).length;

/** about how long a beat runs on camera: the words at a speaking pace, or what the screen needs */
export const beatSecs = (b: Beat, wpm: number) => Math.max((words(b.say) / wpm) * 60, b.hold ?? 0);
