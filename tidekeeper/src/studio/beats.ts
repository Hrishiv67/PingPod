import type { ReefShot } from "../reef3d/shot.ts";

/**
 * The video, one beat at a time. Each beat is a line or two of the narration (from
 * VIDEO_SCRIPT.md) and what the stage shows while you say it: a card, the phone, the
 * reef team's laptop, the lobby screen, or two of them at once.
 *
 * Layouts:
 * - card: a page: words on the left, the live reef (or a photograph) on the right
 * - phone: the guest's phone, big, with a caption beside it
 * - duo: the phone and the laptop side by side
 * - tv: the lobby screen, full frame
 * - pip: the lobby screen with the phone in the corner
 * - laptop: the reef team's laptop, big
 */
export type Layout = "card" | "phone" | "duo" | "tv" | "pip" | "laptop";

export type Card =
  | { kind: "title" }
  | { kind: "stat"; big: string; line: string; source: string; small?: string }
  | { kind: "quote"; eyebrow?: string; text: string }
  | { kind: "list"; title: string; items: { head: string; text?: string }[]; foot?: string }
  | { kind: "photo"; photo: "sagesse" | "nursery" | "market" | "split" | "molinere"; title: string; line: string }
  | { kind: "end" };

/** Things a beat sets up as you arrive at it (going forward only, or with Redo). */
export type Setup = "prepare" | "ray3" | "lapse";

/** A button (and key) for something to happen on cue, while you talk. */
export type Cue = "hook" | "lapse" | "ray";

export interface Beat {
  id: string;
  section: number;
  layout: Layout;
  card?: Card;
  /** what the lobby screen shows: a held shot, or null to let it drift */
  tv?: ReefShot | null;
  /** hide the lobby screen's own words (for cards over it, and clean shots) */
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
  setup?: Setup;
  cue?: { kind: Cue; label: string; key: string };
}

/**
 * The chapters, named after the judging rubric's rows, so a judge can tick each one off
 * as the video goes. The running header on the stage shows the chapter you're in.
 */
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

export const BEATS: Beat[] = [
  // 1. Hook ----------------------------------------------------------------------
  {
    id: "hook",
    section: 1,
    layout: "tv",
    tv: null,
    say: "Picture this. A guest at Six Senses La Sagesse refills a water bottle… and a coral they named **grows**. Right there, on the lobby screen, for the whole resort to see.",
    todo: "Press G as you say “refills a water bottle”. A guest refills at the pool, and the lobby cuts to their coral.",
    cue: { kind: "hook", label: "A guest refills at the pool", key: "g" },
  },
  {
    id: "title",
    section: 1,
    layout: "card",
    card: { kind: "title" },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "I'm [Your name], and this is **Tidekeeper**: a stay where every good choice grows back the reef you came to see.",
  },

  // 2. The brand and its guests --------------------------------------------------
  {
    id: "sagesse",
    section: 2,
    layout: "card",
    card: { kind: "photo", photo: "sagesse", title: "Six Senses La Sagesse", line: "Grenada · the brand's first Caribbean resort" },
    say: "First, **the brand**. Six Senses is IHG's wellness and sustainability brand, with an Earth Lab at every resort. La Sagesse opened in Grenada in 2024: its **first resort in the Caribbean**.",
  },
  {
    id: "guests",
    section: 2,
    layout: "card",
    card: {
      kind: "list",
      title: "Who stays here",
      items: [{ head: "Well-travelled couples and families" }, { head: "Here for wellness" }, { head: "Chose a brand that cares" }],
    },
    clean: true,
    tv: { kind: "shot", name: "reef" },
    say: "And **the guests**: well-travelled couples, honeymooners and families, mostly from North America and the UK. They come for wellness, and chose Six Senses partly because it cares. But nobody wants a lecture on holiday, and an hour in Earth Lab never shows them **what it all adds up to**.",
  },

  // 3. Sustainability issues in hospitality and tourism -------------------------------
  {
    id: "issues",
    section: 3,
    layout: "card",
    card: {
      kind: "list",
      title: "What a resort puts into the bay",
      items: [{ head: "Single-use plastic" }, { head: "Daily laundry" }, { head: "Reef-harming sunscreen" }, { head: "Reef fish on the menu" }],
    },
    clean: true,
    tv: { kind: "shot", name: "reef" },
    say: "Second, **the environmental issue**. Resorts lean hard on the places they love: single-use plastic, daily laundry, coral-harming sunscreen, reef fish on the menu. On an island, it all lands in **the same water as the reef**.",
  },
  {
    id: "lost",
    section: 3,
    layout: "card",
    card: { kind: "stat", big: "97%", line: "of Caribbean staghorn coral lost since the 1980s", source: "NOAA Fisheries · IUCN Red List" },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    say: "And that reef is in trouble. NOAA says Caribbean staghorn coral has lost about **97 percent** since the 1980s. It's **Critically Endangered**.",
  },
  {
    id: "worth",
    section: 3,
    layout: "card",
    card: { kind: "stat", big: "$36bn", line: "a year: what coral reefs are worth to tourism", source: "Spalding et al., Marine Policy, 2017" },
    clean: true,
    tv: { kind: "shot", name: "reef" },
    say: "That's a **business risk** too: reefs are worth **36 billion dollars a year** to tourism. No reef, no reason to come.",
  },
  {
    id: "nursery",
    section: 3,
    layout: "card",
    card: { kind: "photo", photo: "nursery", title: "Grenada grows it back", line: "On underwater coral trees, then out onto the reef" },
    say: "The hope? Grenada already grows staghorn on underwater **coral trees** and plants it back on the reef. The science works. What it needs is **people**.",
  },

  // 4. Issues and trends in hotels ----------------------------------------------------
  {
    id: "trend-want",
    section: 4,
    layout: "card",
    card: { kind: "stat", big: "76%", line: "of travellers want to travel more sustainably", source: "Booking.com Sustainable Travel Report 2023" },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "Third, **what's changing in hotels**. Booking.com found **76 percent** of travellers want to travel more sustainably… but they're tired of claims they can't check. That towel card in the bathroom? Nobody believes it.",
  },
  {
    id: "trend-law",
    section: 4,
    layout: "card",
    card: { kind: "stat", big: "Sept 2026", line: "The EU bans green claims a business can't prove", source: "EU Directive 2024/825" },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "And since September, an EU directive bans green claims a business **can't prove**. Hotels have to **show, not tell**.",
  },
  {
    id: "trend-staff",
    section: 4,
    layout: "card",
    card: { kind: "stat", big: "65%", line: "of US hotels are short of staff", source: "American Hotel & Lodging Association, January 2025" },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "Meanwhile, the AHLA says **65 percent** of US hotels are short-staffed, so nothing new can land on the team. And every hotel wants guests to **book direct**.",
  },
  {
    id: "answer",
    section: 4,
    layout: "card",
    card: {
      kind: "list",
      title: "So the idea has to",
      items: [{ head: "Prove it" }, { head: "Add zero work" }, { head: "Bring guests back direct" }],
    },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    say: "So the idea has to do three things: **prove it**, add **zero work**, and bring guests **back direct**.",
  },

  // 5. The experience and its objective --------------------------------------------------
  {
    id: "objective",
    section: 5,
    layout: "card",
    card: { kind: "quote", eyebrow: "The objective", text: "Raise awareness. Involve every guest. Change behaviour." },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    setup: "prepare",
    say: "That's **Tidekeeper**. Its objective: **raise awareness, involve every guest, and change behaviour**. Every good choice grows a real coral the guest named, and together, they **rebuild the reef**. Let me show you.",
    todo: "Arriving here starts a fresh guest on the phone, ready for check-in.",
  },
  {
    id: "checkin",
    section: 5,
    layout: "phone",
    lower: { label: "Check-in", line: "No app. No download. Name your coral." },
    say: "At check-in, a card in the villa opens it in the browser. **No app, no download.** Each guest is matched to a real coral fragment on the nursery tree, and names it. Mine's **Mango**.",
    todo: "Dive in → What is it? → Next… → Name your coral → type Mango, pick a colour → Next → Some → Start.",
  },
  {
    id: "refill",
    section: 5,
    layout: "phone",
    setup: "ray3",
    lower: { label: "Today", line: "Three easy things a day." },
    say: "Every day: three easy things. I refill my bottle at the pool and scan the station. Being there **is the proof**… and Mango grows!",
    todo: "Scan → Open camera. The phone films the POOL sticker and reads it. (The eagle ray is now three good things away.)",
  },
  {
    id: "towels",
    section: 5,
    layout: "duo",
    laptop: "feed",
    lower: { label: "Counted", line: "Counted by what the resort already runs" },
    say: "Keep your towels, and housekeeping's round counts it. Lunch counts at the till. On the reef team's laptop, every line was counted by something the resort **already runs**. Nobody approves anything. **Zero extra work.**",
    todo: "Phone: Keep your towels → Keep them. About 4 seconds later the round reaches the room: it grows, and the laptop shows Housekeeping.",
  },
  {
    id: "host",
    section: 5,
    layout: "pip",
    tv: null,
    say: "Outings count when the host scans you in. And every good thing, from every guest, brings life back to the lobby reef. That's my third today… and look! The **spotted eagle ray** is back!",
    todo: "Phone: Make something at Earth Lab → Scan card → Open camera. It grows, and the ray comes back on both screens.",
    cue: { kind: "ray", label: "Bring the ray back now", key: "r" },
  },
  {
    id: "lapse",
    section: 5,
    layout: "tv",
    tv: null,
    setup: "lapse",
    say: "Zoom out to the year. Guests' corals are planted on a real restoration site. January: rubble. Today: a thicket. **186 corals**, and counting.",
    todo: "The build plays by itself, about 11 seconds. Press L to play it again.",
    cue: { kind: "lapse", label: "Play the build again", key: "l" },
  },
  {
    id: "after",
    section: 5,
    layout: "phone",
    lower: { label: "After the stay", line: "Planted when it's ready. Come back to see it." },
    say: "When I leave, Mango stays on the tree until it's strong, then it's planted and I get a photo. To dive down and see it? I **book direct**.",
    todo: "My stay → Check out → Follow Mango.",
  },

  // 6. Impact on stakeholders ---------------------------------------------------------------
  {
    id: "stake-guests",
    section: 6,
    layout: "card",
    card: {
      kind: "list",
      title: "Who wins",
      items: [{ head: "Guests" }, { head: "Employees" }, { head: "Grenada" }],
    },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    say: "So, **who wins**? **Guests** get something meaningful every day, proof it mattered, and a story worth sharing.",
  },
  {
    id: "stake-staff",
    section: 6,
    layout: "laptop",
    laptop: "people",
    lower: { label: "Employees", line: "Named credit. No new task." },
    say: "**Employees** get named credit on the lobby screen for the dive they led or the round they walked. No new task, and fewer towel loads.",
  },
  {
    id: "stake-grenada",
    section: 6,
    layout: "card",
    card: { kind: "photo", photo: "market", title: "The wider community", line: "Coral nurseries, turtle monitors, local makers" },
    say: "And **the wider community**: part of the resort's sustainability fund goes to Grenada's coral nurseries and turtle monitors, and guests are sent to local makers. A healthier reef means **more fish for fishers** and more divers for dive shops.",
  },

  // 7. Feasibility and close ------------------------------------------------------------------
  {
    id: "takes",
    section: 7,
    layout: "card",
    card: {
      kind: "list",
      title: "What it takes",
      items: [{ head: "One web page" }, { head: "4 stickers, 6 host cards" }, { head: "One lobby screen" }],
    },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "And it's **ready to pilot**: one web page, four stickers, six host cards, a lobby screen, and two links into systems La Sagesse already runs. Run it for a year, and measure refills, towels kept, guests taking part, and **direct bookings back**.",
  },
  {
    id: "close",
    section: 7,
    layout: "phone",
    lower: { label: "And Mango?", line: "Still growing. Photo on the way." },
    say: "And Mango? Still growing. They'll send me a photo when it's planted. Tidekeeper: **every good choice grows back the reef**. Thank you!",
  },
  {
    id: "end",
    section: 7,
    layout: "card",
    card: { kind: "end" },
    clean: true,
    tv: { kind: "shot", name: "above" },
    say: "(Smile. Hold for 4 seconds, then stop.)",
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
