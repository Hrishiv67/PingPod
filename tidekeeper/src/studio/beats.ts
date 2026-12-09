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

/** Things a beat sets up as you arrive at it (going forward, once a take; or with Redo). */
export type Setup = "prepare" | "ray" | "lapse";

/** A button (and key) for something to happen on cue, while you talk. */
export type Cue = "hook" | "lapse" | "ray" | "till";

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
  /** the least time the screen needs, in seconds (taps, scans, a shot playing), if longer than the words */
  hold?: number;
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
    hold: 13,
    say: "Ninety-seven percent of the Caribbean's staghorn coral: **gone**. Now watch. A guest at Six Senses La Sagesse refills a water bottle… and the coral they named **grows**, right on the lobby screen.",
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
    say: "I'm [Your name], and this is **Tidekeeper**: where every good choice grows back the reef you came to see.",
  },

  // 2. The brand and its guests --------------------------------------------------
  {
    id: "sagesse",
    section: 2,
    layout: "card",
    card: { kind: "photo", photo: "sagesse", title: "Six Senses La Sagesse", line: "Grenada · the brand's first in the Caribbean" },
    say: "First, **the brand**. Six Senses, IHG's wellness and sustainability brand, helps people **reconnect** with the world around them, with an Earth Lab at every resort. La Sagesse is its **first in the Caribbean**.",
  },
  {
    id: "guests",
    section: 2,
    layout: "card",
    card: {
      kind: "list",
      title: "Who stays here",
      items: [{ head: "Well-travelled couples and families" }, { head: "Mostly from the US and UK" }, { head: "Here for wellness and nature" }],
    },
    clean: true,
    tv: { kind: "shot", name: "reef" },
    say: "Its **guests**: well-travelled couples and families from the US and UK, here for wellness and nature. No one wants a lecture on holiday, but they'd love to see **their own** impact.",
  },

  // 3. Sustainability issues in hospitality and tourism -------------------------------
  {
    id: "issues",
    section: 3,
    layout: "card",
    card: {
      kind: "list",
      title: "What a resort puts into the bay",
      items: [{ head: "Plastic bottles" }, { head: "Daily laundry" }, { head: "Sunscreen chemicals" }, { head: "Reef fish on the menu" }],
    },
    clean: true,
    tv: { kind: "shot", name: "reef" },
    say: "Second, **the environmental issue**. Resorts can harm what guests come for: plastic bottles, daily laundry, sunscreen chemicals, reef fish on the menu. On an island, it all reaches **the reef**.",
  },
  {
    id: "lost",
    section: 3,
    layout: "card",
    card: { kind: "stat", big: "97%", line: "of Caribbean staghorn coral lost since the 1980s", source: "NOAA Fisheries · IUCN Red List · GCRMN 2025" },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    say: "That ninety-seven percent? NOAA blames disease, and now **heat**. Caribbean coral cover has nearly **halved** since 1980. Staghorn is **Critically Endangered**.",
  },
  {
    id: "worth",
    section: 3,
    layout: "card",
    card: { kind: "stat", big: "$36bn", line: "a year: what coral reefs are worth to tourism worldwide", source: "Spalding et al., Marine Policy, 2017" },
    clean: true,
    tv: { kind: "shot", name: "reef" },
    say: "That's a **business risk**: worldwide, reefs bring tourism **36 billion dollars a year**. No reef, fewer reasons to come.",
  },
  {
    id: "nursery",
    section: 3,
    layout: "card",
    card: { kind: "photo", photo: "nursery", title: "Grenada grows it back", line: "On underwater coral trees, then out onto the reef" },
    say: "The hope? Grenada already grows staghorn on underwater **coral trees** and plants it back out. What it needs is **funding, and people**.",
  },

  // 4. Issues and trends in hotels ----------------------------------------------------
  {
    id: "trend-want",
    section: 4,
    layout: "card",
    card: { kind: "stat", big: "93%", line: "of travellers want to travel more sustainably", source: "Booking.com Sustainable Travel Research, 2025" },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "Third, **hotel trends**. Booking.com's 2025 survey: **93 percent** of travellers want to travel more sustainably, but they're tired of green claims **they can't check**.",
  },
  {
    id: "trend-law",
    section: 4,
    layout: "card",
    card: { kind: "stat", big: "Sept 2026", line: "The EU bans green claims a business can't prove", source: "EU Directive 2024/825 · UK DMCC Act 2024" },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "Since September, the EU bans green claims a business **can't prove**; the UK can fine them. **Show, don't tell.**",
  },
  {
    id: "trend-ehl",
    section: 4,
    layout: "card",
    card: { kind: "quote", eyebrow: "EHL Hospitality Outlook 2026", text: "From net zero to net positive." },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    say: "EHL's own Outlook names the next shift: from net zero to **net positive**. Not just less harm: **giving back**.",
  },
  {
    id: "trend-staff",
    section: 4,
    layout: "card",
    card: { kind: "stat", big: "Over half", line: "of US hotels are still short-staffed", source: "American Hotel & Lodging Association, March 2026" },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "Meanwhile, over half of US hotels are **still short-staffed**, says AHLA, so teams can't take on more. And every hotel wants **direct** bookings: no commission.",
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
    say: "Fourth, **the experience**: Tidekeeper. Its objective: **raise awareness**, with a lobby reef of every guest's impact; **involve every guest**, who each name a real coral; **change behaviour**, as good choices grow it. Watch.",
    todo: "Arriving here starts a fresh guest on the phone, ready for check-in.",
  },
  {
    id: "checkin",
    section: 5,
    layout: "phone",
    hold: 16,
    lower: { label: "Check-in", line: "No app. No download. Name your coral." },
    say: "At check-in, your Guest Experience Maker hands you a card. **No app, no download.** Taking part earns a real fragment on a partner's coral tree in the bay. You name it. Mine's **Mango**.",
    todo: "Dive in → What is it? → Next… → Name your coral → type Mango, pick a colour → Next → Some → Start.",
  },
  {
    id: "refill",
    section: 5,
    layout: "phone",
    hold: 10,
    lower: { label: "Today", line: "A few easy things a day." },
    say: "Each day, a few easy things. I refill at the pool and scan the station. Being there **is the proof**… and Mango grows!",
    todo: "Scan → Open camera. The phone films the POOL sticker and reads it. (The eagle ray is now four good things away: this refill, your towels, a guest's lionfish and your Earth Lab card.)",
  },
  {
    id: "towels",
    section: 5,
    layout: "duo",
    laptop: "feed",
    hold: 12,
    lower: { label: "Counted", line: "Counted by what the resort already runs" },
    say: "Keep your towels: housekeeping's round counts it. Order the invasive lionfish: the bill counts it. Every line here comes from a system the resort **already runs**. **Zero extra work.**",
    todo: "Phone: Keep your towels → Keep them. About 4 seconds later the round reaches the room: it grows, and the laptop shows Housekeeping. Press T on “the bill counts it” (or it happens by itself after 9 seconds).",
    cue: { kind: "till", label: "A guest's dinner bill counts the lionfish", key: "t" },
  },
  {
    id: "host",
    section: 5,
    layout: "pip",
    tv: null,
    setup: "ray",
    hold: 15,
    say: "Outings count with the host's card. Every guest's good choices bring life back to the lobby reef, and a famous hotel study showed **guests copy guests**. And look! The **eagle ray** is back!",
    todo: "Phone: Make something at Earth Lab → Scan card → Open camera. It grows, and the ray comes back on both screens.",
    cue: { kind: "ray", label: "Bring the ray back now", key: "r" },
  },
  {
    id: "lapse",
    section: 5,
    layout: "tv",
    tv: null,
    setup: "lapse",
    hold: 12,
    say: "Zoom out to a pilot year, simulated and sped up: guests' corals planted on a real restoration site. Rubble… becomes a **thicket**.",
    todo: "The build plays by itself, about 11 seconds. Press L to play it again.",
    cue: { kind: "lapse", label: "Play the build again", key: "l" },
  },
  {
    id: "after",
    section: 5,
    layout: "phone",
    hold: 9,
    lower: { label: "After the stay", line: "Every choice, and what proved it." },
    say: "When I leave, I get Mango's **receipt**: every choice, and what proved it. Mango's planted when it's strong, and I get its photo, or an honest update. To see it? I **book direct**.",
    todo: "My stay → Check out → Check out again on the card that slides up → Follow Mango.",
  },
  {
    id: "new",
    section: 5,
    layout: "card",
    card: { kind: "quote", eyebrow: "What's new", text: "You can't buy this coral. You earn it." },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    say: "What's new? Other resorts **sell** you a coral. Here, you can't buy one: you **earn** it, and the resort's own systems **prove** every choice.",
  },

  // 6. Impact on stakeholders ---------------------------------------------------------------
  {
    id: "stake-guests",
    section: 6,
    layout: "card",
    card: {
      kind: "list",
      title: "Who wins",
      items: [{ head: "Guests" }, { head: "Employees" }, { head: "Grenada's community" }],
    },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    say: "Fifth, **the impact**. **Guests** get a holiday that gives back, proof it mattered, and a story to share.",
  },
  {
    id: "stake-staff",
    section: 6,
    layout: "laptop",
    laptop: "people",
    lower: { label: "Employees", line: "Named credit. No new task." },
    say: "**Employees** get named credit on the lobby screen for their rounds and outings, and fewer laundry loads for a **stretched** team.",
  },
  {
    id: "stake-grenada",
    section: 6,
    layout: "card",
    card: { kind: "photo", photo: "market", title: "Grenada", line: "Paid nurseries · more fish for fishers" },
    say: "And **Grenada's community**: the **Regenerative Impact Fund**, half a percent of revenue, pays local nurseries for every coral, and a healthier reef means **more fish for fishers**.",
  },

  // 7. Feasibility and close ------------------------------------------------------------------
  {
    id: "takes",
    section: 7,
    layout: "card",
    card: {
      kind: "list",
      title: "What it takes",
      items: [{ head: "One web page" }, { head: "4 stickers, 6 host cards" }, { head: "One lobby screen" }, { head: "Links to the till and housekeeping" }],
    },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "It's **ready to pilot**, owned by the Sustainability Manager: one web page, four stickers, host cards and a screen.",
  },
  {
    id: "targets",
    section: 7,
    layout: "card",
    card: {
      kind: "list",
      title: "Year one",
      items: [{ head: "Half of stays take part" }, { head: "7 in 10 corals alive" }, { head: "More guests rebook direct" }],
    },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    say: "Year-one targets: half of stays taking part, seven in ten corals alive after a year, and more guests **rebooking direct**.",
  },
  {
    id: "close",
    section: 7,
    layout: "phone",
    lower: { label: "And Mango?", line: "Still growing. Photo on the way." },
    say: "And Mango? Still growing. Most guests leave with photos. Tidekeeper guests leave something **alive**, and a reason to come back. **Every good choice grows back the reef.** Thank you!",
  },
  {
    id: "end",
    section: 7,
    layout: "card",
    card: { kind: "end" },
    clean: true,
    tv: { kind: "shot", name: "above" },
    hold: 4,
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

/** about how long a beat runs on camera: the words at a speaking pace, or what the screen needs */
export const beatSecs = (b: Beat, wpm: number) => Math.max((words(b.say) / wpm) * 60, b.hold ?? 0);
