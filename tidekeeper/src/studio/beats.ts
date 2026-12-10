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
 * - pip: the lobby screen with the phone in the corner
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
  | { kind: "end" };

/** Things a beat sets up as you arrive at it (going forward, once a take; or with Redo). */
export type Setup = "prepare" | "ray" | "lapse";

/** A button (and key) for something to happen on cue, while you talk. */
export type Cue = "hook" | "lapse" | "ray" | "till";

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
  "Sustainability issues in hospitality and tourism",
  "Issues and trends in hotels",
  "The experience and its objective",
  "Impact on stakeholders",
  "Feasibility",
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
  // 1. Grenada's comeback, the hook, and what Tidekeeper is ----------------------------
  {
    id: "molinere",
    section: 1,
    layout: "card",
    card: { kind: "photo", photo: "molinere", title: "Molinere Bay, Grenada", line: "The world's first underwater sculpture park" },
    say: "In 2004, Hurricane **Ivan** wrecked Grenada's reefs. In 2006, the world's first underwater sculpture park opened here, for coral to grow on. But its visitors **never get to help**.",
  },
  {
    id: "hook",
    section: 1,
    layout: "tv",
    tv: null,
    clean: true,
    hold: 12,
    say: "**Until now.** This is the lobby screen at Six Senses La Sagesse. A guest refills a bottle at the pool… and the coral they named **grows**. Live.",
    todo: "Press G as you say “refills a bottle”. A guest refills at the pool, and the lobby cuts to their coral.",
    cue: { kind: "hook", label: "A guest refills at the pool", key: "g" },
  },
  {
    id: "title",
    section: 1,
    layout: "card",
    card: { kind: "title" },
    clean: true,
    tv: shot("nursery"),
    say: "I'm [Your name], and this is **Tidekeeper**: easy green choices on holiday grow a real coral you name.",
  },
  {
    id: "how",
    section: 1,
    layout: "card",
    card: { kind: "sequence", items: ["A real coral in the bay", "Its 3D twin on your phone", "Green choices grow it", "Divers plant it on the reef"] },
    clean: true,
    tv: shot("nursery"),
    say: "Here's how it works. Each guest earns a **real** baby coral, tagged, on a nursery tree in the bay. Its **3D twin** on their phone grows with every green choice. Then divers plant the real one on the reef.",
  },

  // 2. The brand and its guests --------------------------------------------------
  {
    id: "sagesse",
    section: 2,
    layout: "card",
    card: { kind: "photo", photo: "sagesse", title: "Six Senses La Sagesse", line: "Grenada · the brand's first in the Caribbean" },
    say: "First, the **brand**. Six Senses is IHG's wellness brand, built to reconnect people with nature. Every resort has an Earth Lab, and at Six Senses Laamu, guests already help plant **coral**.",
  },
  {
    id: "guests",
    section: 2,
    layout: "card",
    card: { kind: "number", value: 54, suffix: "%", line: "of Grenada's visitors come from the US" },
    clean: true,
    tv: shot("reef"),
    say: "Its **guests** are couples and families, here for wellness and nature. Over half of Grenada's visitors are American. They want to see **their own** impact.",
  },

  // 3. Sustainability issues in hospitality and tourism -------------------------------
  {
    id: "issues",
    section: 3,
    layout: "card",
    card: { kind: "photo", photo: "split", title: "Everything up here ends up **down there**" },
    say: "Second, the **environment**, and our focus: **marine conservation**. On an island, a resort's plastic and laundry water end up on the reef guests came for.",
  },
  {
    id: "lost",
    section: 3,
    layout: "card",
    card: { kind: "number", value: 97, suffix: "%", line: "of staghorn coral lost since the 1980s" },
    clean: true,
    tv: shot("outplant"),
    say: "NOAA says staghorn coral has crashed **97 percent** since the 1980s. Storms pass. **Warming** seas don't. That's a **business** risk too: reefs bring tourism nearly 36 billion dollars a year.",
  },
  {
    id: "nursery",
    section: 3,
    layout: "card",
    card: { kind: "reef", text: "Grenada grows it **back**" },
    clean: true,
    tv: shot("nursery"),
    say: "Grenada's divers already grow coral on underwater **trees**, then plant it on the reef.",
  },

  // 4. Issues and trends in hotels ----------------------------------------------------
  {
    id: "trend-want",
    section: 4,
    layout: "card",
    card: { kind: "number", value: 93, suffix: "%", line: "of travellers want more sustainable choices" },
    clean: true,
    tv: shot("above"),
    say: "Third, hotel **trends**. Booking.com says **93 percent** of travellers want more sustainable choices.",
  },
  {
    id: "trend-law",
    section: 4,
    layout: "card",
    card: { kind: "words", text: "Green claims now need **proof**" },
    clean: true,
    tv: shot("outplant"),
    say: "Now the EU bans green claims a business can't **prove**, and the UK can fine them.",
  },
  {
    id: "trend-ehl",
    section: 4,
    layout: "card",
    card: { kind: "reef", text: "Take part. Leave it **better**." },
    clean: true,
    tv: shot("reef"),
    say: "EHL's 2026 Outlook: guests are moving from just watching to **taking part**, and hotels from net zero to **net positive**.",
  },
  {
    id: "trend-staff",
    section: 4,
    layout: "card",
    card: { kind: "words", text: "Prove it. Add **zero** work." },
    clean: true,
    tv: shot("nursery"),
    say: "And over half of US hoteliers are **understaffed**. So Tidekeeper has two rules: prove every choice, and add **zero** work.",
  },

  // 5. The experience and its objective --------------------------------------------------
  {
    id: "objective",
    section: 5,
    layout: "card",
    card: { kind: "sequence", items: ["Raise awareness", "Involve every guest", "Change behaviour"] },
    clean: true,
    tv: shot("outplant"),
    setup: "prepare",
    say: "Fourth, the **experience**. Its objective: raise awareness, involve **every** guest, and change behaviour.",
    todo: "Arriving here starts a fresh guest on the phone, ready for check-in.",
  },
  {
    id: "checkin",
    section: 5,
    layout: "phone",
    hold: 16,
    lower: "No app. No download. Name your coral.",
    say: "At check-in, I get a card with a QR code. **No app, no download**: it's a web page. Taking part earns me a real staghorn fragment, tagged and hung on a reef partner's nursery tree. I name it **Mango**.",
    todo: "Dive in → What is it? → Next… → Name your coral → type Mango, pick a colour → Next → Some → Start.",
  },
  {
    id: "refill",
    section: 5,
    layout: "phone",
    hold: 12,
    lower: "A few easy things a day.",
    say: "Each day, there are a few easy things to do. I refill at the pool and scan the sticker. Being there **is** the proof. Mango grows!",
    todo: "Scan → Open camera. The phone films the POOL sticker, finds the code, and counts it.",
  },
  {
    id: "towels",
    section: 5,
    layout: "duo",
    laptop: "feed",
    hold: 12,
    lower: "Counted by what the resort already runs",
    say: "I keep my towels, and housekeeping's normal round counts it. Another guest orders invasive **lionfish**. The bill counts it. Everything's counted by systems the resort **already runs**.",
    todo: "Phone: Keep your towels → Keep them. A few seconds later the round reaches the room: Mango grows, and the laptop shows Housekeeping. The lionfish lands on the bill 3 seconds after that, or press T on “The bill counts it”.",
    cue: { kind: "till", label: "A guest's dinner bill counts the lionfish", key: "t" },
  },
  {
    id: "host",
    section: 5,
    layout: "pip",
    tv: null,
    setup: "ray",
    hold: 14,
    say: "At Earth Lab, I scan the host's card. And look, the **eagle ray**'s back, on my phone and in the lobby!",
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
    say: "This is the live **3D** bay. Every real coral in the nursery has a twin here. There's **Mango**. It grows a stage with each proven choice. In Grenada's nursery, corals grow about **15 centimetres** a year.",
    todo: "The camera goes to the nursery, then Mango, by itself. You can also drag the screen to turn the reef, or click anything.",
  },
  {
    id: "life",
    section: 5,
    layout: "tv",
    tv: null,
    clean: true,
    tour: "life",
    hold: 15,
    lower: "Everyone's good choices bring the sea life back",
    say: "**Everyone's** choices bring back the sea life. Sixty good things in a week bring blue tangs. Then parrotfish, a turtle, the eagle ray. It's shared on purpose: guests reuse towels more when they know others do.",
    todo: "The camera visits each animal the week brought back, with its card. Drag or click to explore.",
  },
  {
    id: "lapse",
    section: 5,
    layout: "tv",
    tv: null,
    clean: true,
    setup: "lapse",
    hold: 12,
    say: "Now jump ahead a pilot year, **simulated** and sped up. After about six months on the tree, guests' corals are **planted** on the reef, and rubble grows into a **thicket**.",
    todo: "The build plays by itself, about 11 seconds. Press L to play it again.",
    cue: { kind: "lapse", label: "Play the build again", key: "l" },
  },
  {
    id: "after",
    section: 5,
    layout: "phone",
    hold: 9,
    lower: "A photo every month. Then the reef.",
    say: "At checkout, I get Mango's **receipt**. Every month, divers **photograph** each tagged coral, so I watch Mango grow and see it planted. To visit, I **book direct**.",
    todo: "My stay → Check out → Check out again on the card that slides up → Follow Mango.",
  },
  {
    id: "new",
    section: 5,
    layout: "card",
    card: { kind: "words", text: "You can't buy it. You **earn** it." },
    clean: true,
    tv: shot("reef"),
    say: "**What's new?** Four Seasons Maldives sells coral sponsorships. Here, you can't buy one. You **earn** it.",
  },

  // 6. Impact on stakeholders ---------------------------------------------------------------
  {
    id: "stake-guests",
    section: 6,
    layout: "card",
    card: { kind: "reef", text: "**Proof** your holiday did good" },
    clean: true,
    tv: shot("outplant"),
    say: "Fifth, the **impact**. **Guests** get proof their holiday did some good, and a coral to follow from home.",
  },
  {
    id: "stake-staff",
    section: 6,
    layout: "laptop",
    laptop: "people",
    lower: "Named credit. No new task.",
    say: "**Employees** get named credit on the lobby screen, and fewer laundry loads for a **stretched** team.",
  },
  {
    id: "stake-grenada",
    section: 6,
    layout: "card",
    card: { kind: "photo", photo: "market", title: "Every coral pays **local** partners", line: "Regenerative Impact Fund · 0.5% of revenue" },
    say: "And **Grenada's** community. Six Senses' Regenerative Impact Fund pays local partners for every coral. A healthy reef feeds local **fishers**.",
  },

  // 7. Feasibility and close ------------------------------------------------------------------
  {
    id: "takes",
    section: 7,
    layout: "card",
    card: { kind: "sequence", items: ["One owner", "One reef partner", "One web page", "Zero new tasks"] },
    clean: true,
    tv: shot("nursery"),
    say: "Last, **feasibility**. It's ready to pilot. The Sustainability Manager owns it, a licensed reef partner grows and plants the corals, and the Impact Fund pays.",
  },
  {
    id: "targets",
    section: 7,
    layout: "laptop",
    laptop: "impact",
    lower: "Measured live. Published either way.",
    say: "Year one targets, tracked live here: **half** of stays taking part, seven in ten corals alive a year after planting, published either way, and more **direct** bookings.",
  },
  {
    id: "callback",
    section: 7,
    layout: "card",
    card: { kind: "photo", photo: "molinere", title: "Now every guest gets to **help**", line: "Tidekeeper · Six Senses La Sagesse" },
    say: "Twenty years ago, Grenada grew a reef on statues. Now every guest can **help**. Thank you!",
  },
  {
    id: "end",
    section: 7,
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
