import type { ReefShot } from "../reef3d/shot.ts";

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
  /** the caption on screen: a small label and a line */
  lower?: { label: string; line: string };
  /** the narration, as you'll say it */
  say: string;
  /** what to click while you say it */
  todo?: string;
  /** the least time the screen needs, in seconds (taps, scans, a shot playing), if longer than the words */
  hold?: number;
  setup?: Setup;
  cue?: { kind: Cue; label: string; key: string };
}

/**
 * The chapters, named after the judging rubric's rows, so a judge can tick each one off
 * as the video goes.
 */
/** each chapter's name on its first slide, short enough to read at a glance */
export const CHAPTERS = ["", "", "The brand and its guests", "Environmental issues", "Trends in hotels", "The experience", "Impact on stakeholders", "Feasibility"];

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

export const BEATS: Beat[] = [
  // 1. Grenada's comeback, and the hook -----------------------------------------------
  {
    id: "molinere",
    section: 1,
    layout: "card",
    card: { kind: "photo", photo: "molinere", title: "Molinere Bay, Grenada", line: "The world's first underwater sculpture park" },
    say: "September 2004. Hurricane **Ivan** hits Grenada, and its reefs take a beating. In 2006, the world's first underwater sculpture park opens right here. Statues, made for coral to grow on. Grenada knows how to grow a reef back. But most visitors **never get to help**.",
  },
  {
    id: "hook",
    section: 1,
    layout: "tv",
    tv: null,
    clean: true,
    hold: 13,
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
    say: "I'm [Your name], and this is **Tidekeeper**.",
  },

  // 2. The brand and its guests --------------------------------------------------
  {
    id: "sagesse",
    section: 2,
    layout: "card",
    card: { kind: "photo", photo: "sagesse", title: "Six Senses La Sagesse", line: "Grenada · the brand's first in the Caribbean" },
    say: "First, the **brand**. Six Senses is IHG's wellness brand, built to reconnect people with the world around them. Every resort has an Earth Lab. La Sagesse opened in 2024, the brand's **first** in the Caribbean.",
  },
  {
    id: "guests",
    section: 2,
    layout: "card",
    card: { kind: "number", value: 54, suffix: "%", line: "of Grenada's visitors come from the US" },
    clean: true,
    tv: shot("reef"),
    say: "Its **guests** are couples and families, here for wellness and nature. Over half of Grenada's visitors are American. Nobody wants a lecture on holiday. They'd rather see **their own** impact.",
  },

  // 3. Sustainability issues in hospitality and tourism -------------------------------
  {
    id: "issues",
    section: 3,
    layout: "card",
    card: { kind: "photo", photo: "split", title: "Everything up here ends up **down there**" },
    say: "Second, tourism's **environmental** problem. Resorts can hurt the very reef guests fly in for. On an island, plastic and laundry water end up in the **sea**.",
  },
  {
    id: "lost",
    section: 3,
    layout: "card",
    card: { kind: "number", value: 97, suffix: "%", line: "of staghorn coral lost since the 1980s" },
    clean: true,
    tv: shot("outplant"),
    say: "NOAA says staghorn coral has crashed **97 percent** since the 1980s, mostly from disease. Now its biggest threat is **warming** seas. Storms like Ivan pass. Heat doesn't.",
  },
  {
    id: "worth",
    section: 3,
    layout: "card",
    card: { kind: "number", value: 36, prefix: "$", suffix: "bn", line: "a year, from reef tourism worldwide" },
    clean: true,
    tv: shot("reef"),
    say: "That's a **business** risk too. Worldwide, reefs bring tourism nearly **36 billion dollars** a year.",
  },
  {
    id: "nursery",
    section: 3,
    layout: "card",
    card: { kind: "reef", text: "Grenada grows it **back**" },
    clean: true,
    tv: shot("nursery"),
    say: "But Grenada's fighting back. Divers here grow staghorn on underwater **coral trees**, then plant it back on the reef.",
  },

  // 4. Issues and trends in hotels ----------------------------------------------------
  {
    id: "trend-want",
    section: 4,
    layout: "card",
    card: { kind: "number", value: 93, suffix: "%", line: "of travellers want more sustainable choices" },
    clean: true,
    tv: shot("above"),
    say: "Third, the big **trends** in hotels. Booking.com says **93 percent** of travellers want to make more sustainable choices.",
  },
  {
    id: "trend-law",
    section: 4,
    layout: "card",
    card: { kind: "words", text: "Green claims now need **proof**" },
    clean: true,
    tv: shot("outplant"),
    say: "And since September, the EU bans green claims a business can't **prove**. UK regulators can fine them too.",
  },
  {
    id: "trend-ehl",
    section: 4,
    layout: "card",
    card: { kind: "reef", text: "From net zero to net **positive**" },
    clean: true,
    tv: shot("reef"),
    say: "EHL's 2026 Outlook says hotels are moving from net zero to **net positive**. Leave places better than you found them.",
  },
  {
    id: "trend-staff",
    section: 4,
    layout: "card",
    card: { kind: "words", text: "Prove it. Add **zero** work." },
    clean: true,
    tv: shot("nursery"),
    say: "Meanwhile, over half of US hoteliers say they're **understaffed**. So my idea has two rules. Prove every choice. Add **zero** work.",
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
    say: "Fourth, the **experience**. Tidekeeper's objective is to raise awareness, involve **every** guest, and change behaviour. Let me check in.",
    todo: "Arriving here starts a fresh guest on the phone, ready for check-in.",
  },
  {
    id: "checkin",
    section: 5,
    layout: "phone",
    hold: 16,
    lower: { label: "Check-in", line: "No app. No download. Name your coral." },
    say: "At check-in, my Guest Experience Maker hands me a card. **No app, no download.** Taking part earns me a real piece of staghorn, on a licensed partner's coral tree. I name it. Mine's **Mango**.",
    todo: "Dive in → What is it? → Next… → Name your coral → type Mango, pick a colour → Next → Some → Start.",
  },
  {
    id: "refill",
    section: 5,
    layout: "phone",
    hold: 10,
    lower: { label: "Today", line: "A few easy things a day." },
    say: "Each day, a few easy things. I refill at the pool and scan the sticker. Being there **is** the proof. Mango grows!",
    todo: "Scan → Open camera. The phone films the POOL sticker and reads it.",
  },
  {
    id: "towels",
    section: 5,
    layout: "duo",
    laptop: "feed",
    hold: 12,
    lower: { label: "Counted", line: "Counted by what the resort already runs" },
    say: "I keep my towels, and housekeeping's round counts it. Another guest orders invasive **lionfish**. The bill counts it. It all comes from systems the resort **already runs**. Zero extra work.",
    todo: "Phone: Keep your towels → Keep them. A few seconds later the round reaches the room: Mango grows, and the laptop shows Housekeeping. The lionfish lands on the bill 3 seconds after that, or press T on “The bill counts it”.",
    cue: { kind: "till", label: "A guest's dinner bill counts the lionfish", key: "t" },
  },
  {
    id: "host",
    section: 5,
    layout: "pip",
    tv: null,
    setup: "ray",
    hold: 15,
    say: "At Earth Lab, I scan the host's card, and it counts. A 2008 hotel study found guests reuse towels more when told other guests do. So the lobby shows everyone's choices. And look! The **eagle ray**'s back!",
    todo: "Phone: Make something at Earth Lab → Scan card → Open camera. It grows, and the ray comes back on both screens. Press R only if it hasn't.",
    cue: { kind: "ray", label: "Bring the ray back now", key: "r" },
  },
  {
    id: "lapse",
    section: 5,
    layout: "tv",
    tv: null,
    clean: true,
    setup: "lapse",
    hold: 12,
    say: "Now jump ahead a whole pilot year. It's **simulated**, and sped up. Guests' corals go out onto the restoration site. And rubble grows back into a **thicket**.",
    todo: "The build plays by itself, about 11 seconds. Press L to play it again.",
    cue: { kind: "lapse", label: "Play the build again", key: "l" },
  },
  {
    id: "after",
    section: 5,
    layout: "phone",
    hold: 9,
    lower: { label: "After the stay", line: "Every choice, and what proved it." },
    say: "At checkout, I get Mango's **receipt**. Every choice, and what proved it. Mango's planted when it's strong. I get its photo, or an honest update. To see it, I **book direct**.",
    todo: "My stay → Check out → Check out again on the card that slides up → Follow Mango.",
  },
  {
    id: "new",
    section: 5,
    layout: "card",
    card: { kind: "words", text: "You can't buy it. You **earn** it." },
    clean: true,
    tv: shot("reef"),
    say: "At Four Seasons Maldives, guests can sponsor a coral frame. Here, you can't buy one. You **earn** it.",
  },

  // 6. Impact on stakeholders ---------------------------------------------------------------
  {
    id: "stake-guests",
    section: 6,
    layout: "card",
    card: { kind: "reef", text: "**Proof** your holiday did good" },
    clean: true,
    tv: shot("outplant"),
    say: "Fifth, the **impact**. **Guests** get proof their holiday did some good, plus a coral to follow from home.",
  },
  {
    id: "stake-staff",
    section: 6,
    layout: "laptop",
    laptop: "people",
    lower: { label: "Employees", line: "Named credit. No new task." },
    say: "**Employees** get named credit on the lobby screen. And kept towels mean fewer laundry loads for a **stretched** team.",
  },
  {
    id: "stake-grenada",
    section: 6,
    layout: "card",
    card: { kind: "photo", photo: "market", title: "Every coral pays **local** partners", line: "Regenerative Impact Fund · 0.5% of revenue" },
    say: "And **Grenada's** community. The Regenerative Impact Fund, half a percent of revenue, pays local partners for every coral. And a healthy reef feeds local **fishers**.",
  },

  // 7. Feasibility and close ------------------------------------------------------------------
  {
    id: "takes",
    section: 7,
    layout: "card",
    card: { kind: "sequence", items: ["One owner", "One web page", "One lobby screen", "Zero new tasks"] },
    clean: true,
    tv: shot("nursery"),
    say: "Last, **feasibility**. It's ready to pilot, owned by the Sustainability Manager. It's one web page and the lobby screen, plugged into the till and housekeeping.",
  },
  {
    id: "targets",
    section: 7,
    layout: "card",
    card: { kind: "number", value: 50, suffix: "%", line: "of stays taking part in year one" },
    clean: true,
    tv: shot("outplant"),
    say: "Year one, I'm aiming for **half** of stays taking part. Seven in ten corals still alive a year after planting, published either way. And more guests booking **direct**.",
  },
  {
    id: "close",
    section: 7,
    layout: "phone",
    lower: { label: "Mango", line: "Still growing. Photo on the way." },
    say: "Mango's still growing, by the way. Photo coming soon.",
  },
  {
    id: "callback",
    section: 7,
    layout: "card",
    card: { kind: "photo", photo: "molinere", title: "Now every guest gets to **help**", line: "Tidekeeper · Six Senses La Sagesse" },
    say: "Twenty years ago, Grenada grew a reef on statues. Now it can grow one on good choices. And this time, every guest gets to **help**. Thank you!",
  },
  {
    id: "end",
    section: 7,
    layout: "card",
    card: { kind: "end" },
    clean: true,
    tv: shot("above"),
    hold: 6,
    say: "(Smile. Hold for 6 seconds, then stop.)",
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
