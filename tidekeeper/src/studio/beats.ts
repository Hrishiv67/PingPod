import type { ReefShot } from "../reef3d/shot.ts";

/**
 * The video, one beat at a time. Each beat is a line or two of the narration (from
 * VIDEO_SCRIPT.md) and what the stage shows while you say it: a card, the phone, the
 * reef team's laptop, the lobby screen, or two of them at once.
 *
 * Layouts:
 * - card: a title, stat, list or photo card, full frame, over the live reef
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
  laptop?: "queue" | "impact" | "people" | "program" | "demo";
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

export const SECTIONS = ["", "Hook", "Brand and guest", "The environmental issue", "Industry trends", "The concept, live", "Stakeholders", "Feasibility and close"];

export const BEATS: Beat[] = [
  // 1. Hook ----------------------------------------------------------------------
  {
    id: "hook",
    section: 1,
    layout: "tv",
    tv: null,
    say: "This is what happens at Six Senses La Sagesse when a guest refills a water bottle. One scan, and a coral they named grows a little. And the whole resort **sees it**.",
    todo: "Press G as you say “refills a water bottle”. A guest refills at the pool, and the lobby cuts to their coral.",
    cue: { kind: "hook", label: "A guest refills at the pool", key: "g" },
  },

  // 2. Brand and guest -----------------------------------------------------------
  {
    id: "title",
    section: 2,
    layout: "card",
    card: { kind: "title" },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "I'm [Your name], and this is **Tidekeeper**.",
  },
  {
    id: "sagesse",
    section: 2,
    layout: "card",
    card: { kind: "photo", photo: "sagesse", title: "Six Senses La Sagesse", line: "Grenada · opened 2024 · the brand's first resort in the Caribbean" },
    say: "La Sagesse opened in 2024 as Six Senses' **first resort in the Caribbean**, on a quiet bay in Grenada. People choose Six Senses for wellness, and for a brand that acts on sustainability.",
  },
  {
    id: "fund",
    section: 2,
    layout: "card",
    card: { kind: "stat", big: "0.5%", line: "of every resort's revenue goes to its Regenerative Impact Fund", source: "Six Senses", small: "And an Earth Lab at every resort" },
    clean: true,
    tv: { kind: "shot", name: "reef" },
    say: "Every resort has an Earth Lab, where guests make things from what would be thrown away. And half a percent of every resort's revenue goes to its Regenerative Impact Fund.",
  },
  {
    id: "gap",
    section: 2,
    layout: "card",
    card: { kind: "quote", eyebrow: "The gap", text: "A guest sees the hour they spent in Earth Lab. Never what it all adds up to." },
    clean: true,
    tv: { kind: "shot", name: "reef" },
    say: "But a guest only sees the hour they spent in Earth Lab. They never see what all of it **adds up to**. That's the gap.",
  },

  // 3. The environmental issue ------------------------------------------------------
  {
    id: "reef",
    section: 3,
    layout: "tv",
    tv: null,
    clean: true,
    lower: { label: "Off the beach", line: "The reef at La Sagesse, drawn live" },
    say: "The reef right off La Sagesse is why that matters. Staghorn coral is one of the Caribbean's great reef builders…",
    todo: "Drag the reef to look around. Click a fish or a coral and it tells you what it is.",
  },
  {
    id: "lost",
    section: 3,
    layout: "card",
    card: { kind: "stat", big: "~97%", line: "of staghorn coral lost since the 1980s", source: "NOAA Fisheries" },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    say: "…and it has lost about **97 percent** of its population since the 1980s.",
  },
  {
    id: "listed",
    section: 3,
    layout: "card",
    card: { kind: "stat", big: "2024", line: "Staghorn and elkhorn coral listed Critically Endangered", source: "IUCN Red List, November 2024" },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    say: "In 2024 it was listed as **Critically Endangered**.",
  },
  {
    id: "nursery",
    section: 3,
    layout: "card",
    card: { kind: "photo", photo: "nursery", title: "Grenada grows it back", line: "Fragments grow on underwater trees, then go out onto storm rubble" },
    say: "Grenada is fighting back. Its coral nurseries grow staghorn fragments on underwater “trees”, then plant them on storm rubble, where they grow into thickets that shelter fish.",
  },
  {
    id: "habits",
    section: 3,
    layout: "card",
    card: {
      kind: "list",
      title: "Everyday resort habits land in the same water",
      items: [{ head: "Plastic bottles" }, { head: "Daily laundry" }, { head: "The wrong sunscreen" }, { head: "Food waste" }],
      foot: "Guests want to help. They can't see how it connects.",
    },
    clean: true,
    tv: { kind: "shot", name: "reef" },
    say: "Meanwhile, everyday resort habits land in that same water: plastic bottles, daily laundry, the wrong sunscreen, food waste. Guests want to help. They just can't see how their small choices **connect to the reef**.",
  },

  // 4. Industry trends --------------------------------------------------------------
  {
    id: "trend-1",
    section: 4,
    layout: "card",
    card: { kind: "stat", big: "76%", line: "of travellers say they want to travel more sustainably", source: "Booking.com Sustainable Travel Report 2023", small: "49% think it costs too much" },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "Three trends point the same way. One: **76 percent** of travellers say they want to travel more sustainably, according to Booking.com. But almost half think it costs too much, and they've learned to doubt claims they can't check.",
  },
  {
    id: "trend-2",
    section: 4,
    layout: "card",
    card: { kind: "stat", big: "60% vs 19%", line: "most influenced by other travellers' content, against brand photos", source: "Stackla consumer study, 2019" },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "Two: travellers trust each other. In one study, 60 percent were most influenced by other travellers' content. Brand photos? **19 percent**.",
  },
  {
    id: "trend-3",
    section: 4,
    layout: "card",
    card: { kind: "stat", big: "71%", line: "of customers expect personal experiences", source: "McKinsey, The value of getting personalization right", small: "And every hotel wants more guests booking direct" },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "Three: **71 percent** of customers expect personal experiences, McKinsey found. And every hotel wants more guests booking direct.",
  },
  {
    id: "answer",
    section: 4,
    layout: "card",
    card: { kind: "list", title: "So the answer is", items: [{ head: "Proof", text: "instead of claims" }, { head: "Something personal", text: "guests want to share" }, { head: "A reason", text: "to come back direct" }] },
    clean: true,
    tv: { kind: "shot", name: "reef" },
    say: "So the answer is: **proof instead of claims**, something personal guests want to share, and a reason to come back direct.",
  },

  // 5. The concept, live ------------------------------------------------------------
  {
    id: "objective",
    section: 5,
    layout: "card",
    card: { kind: "quote", eyebrow: "The objective", text: "Turn each guest's everyday choices into a coral they watch grow, and a reef the whole resort builds together. Checked by real staff, so it stays honest." },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    setup: "prepare",
    say: "Here's Tidekeeper. **The objective**: turn each guest's everyday choices into a coral they watch grow, and a reef the whole resort builds together, checked by real staff so it stays honest.",
    todo: "Arriving here starts a fresh guest on the phone, ready for check-in.",
  },
  {
    id: "checkin",
    section: 5,
    layout: "phone",
    lower: { label: "Check-in", line: "No download. The room card opens it in the browser." },
    say: "At check-in, the room card opens it in the browser. **No download.** You get a real staghorn fragment on the nursery tree, and you name it. This is Mango.",
    todo: "Dive in → What is it? → Next… → Name your coral → type Mango, pick a colour → Next → Some → Start.",
  },
  {
    id: "today",
    section: 5,
    layout: "phone",
    lower: { label: "Today", line: "Three easy things a day, at your pace" },
    say: "Each day, Today offers three easy things, at the pace you choose.",
    todo: "Scroll the three cards slowly.",
  },
  {
    id: "refill",
    section: 5,
    layout: "phone",
    setup: "ray3",
    lower: { label: "Refill", line: "Scan the code at a water station. Being there is the proof." },
    say: "A refill: scan the code at any water station. Being there is the proof.",
    todo: "Scan → Open camera. The phone films the POOL sticker and reads it. (The eagle ray is now three good things away.)",
  },
  {
    id: "snap",
    section: 5,
    layout: "duo",
    laptop: "queue",
    lower: { label: "A photo, checked twice", line: "The phone checks it first. The reef team approves it." },
    say: "Things nobody else can see, like reef-safe sunscreen, get a photo. The phone checks it first. Too dark, blurry, or sent before, and it asks for another. Then Kerry-Ann on the reef team **approves it in two taps**.",
    todo: "Phone: the sunscreen card → Take photo → hold a bottle up to your webcam (or Use the sample photo) → Send. Laptop: Approve.",
  },
  {
    id: "host",
    section: 5,
    layout: "pip",
    tv: null,
    say: "Outings are confirmed by scanning the host's card, so the coral grows, and Nadine gets the credit. And every good thing, from every guest, brings more fish to the live reef in the lobby. That was the third today… and the **spotted eagle ray** is back.",
    todo: "Phone: scroll to Make something at Earth Lab → Scan card → Open camera. It grows, and the ray comes back on both screens.",
    cue: { kind: "ray", label: "Bring the ray back now", key: "r" },
  },
  {
    id: "lapse",
    section: 5,
    layout: "tv",
    tv: null,
    setup: "lapse",
    say: "Over the year, guests' corals fill a restoration site. Storm rubble in January. A thicket today. **186 corals** and counting.",
    todo: "The build plays by itself, about 11 seconds. Press L to play it again.",
    cue: { kind: "lapse", label: "Play the build again", key: "l" },
  },
  {
    id: "after",
    section: 5,
    layout: "phone",
    lower: { label: "After the stay", line: "Your coral stays on the tree until it's planted. To see it on the reef, book direct." },
    say: "When you leave, your coral stays on the tree until it's big enough. Then the marine team plants it and sends you its photo. Want to see it on the reef? You **book direct**.",
    todo: "My stay → Check out → Follow your coral.",
  },

  // 6. Stakeholders -----------------------------------------------------------------
  {
    id: "guests",
    section: 6,
    layout: "card",
    card: {
      kind: "list",
      title: "Who it helps",
      items: [
        { head: "Guests", text: "something meaningful every day, proof it mattered, a reason to return" },
        { head: "Staff", text: "named credit on the lobby screen, two taps to check, fewer towel loads" },
        { head: "Grenada", text: "part of the fund for coral nurseries and turtle monitoring" },
      ],
    },
    clean: true,
    tv: { kind: "shot", name: "outplant" },
    say: "**Guests** get something meaningful to do every day, proof that it mattered, and a reason to come back.",
  },
  {
    id: "staff",
    section: 6,
    layout: "laptop",
    laptop: "people",
    lower: { label: "Staff", line: "Named credit for the dive they led, or the towels they saw hung up" },
    say: "**Staff** get named credit, on the lobby screen, for the dive they led or the towels they saw hung up. A photo takes two taps to check, and fewer towel loads means less work.",
  },
  {
    id: "grenada",
    section: 6,
    layout: "card",
    card: { kind: "photo", photo: "market", title: "Grenada gains the most", line: "Coral nurseries, turtle monitoring, and local makers at St George's market" },
    say: "And **Grenada** gains the most. The pilot directs part of the existing fund to the island's coral nurseries and turtle monitoring, and sends guests to local makers at St George's market.",
  },

  // 7. Feasibility and close ----------------------------------------------------------
  {
    id: "takes",
    section: 7,
    layout: "card",
    card: {
      kind: "list",
      title: "What it takes",
      items: [{ head: "A web app", text: "no download" }, { head: "4 stickers", text: "on the water stations" }, { head: "6 host cards" }, { head: "1 lobby screen" }],
      foot: "Run by the Earth Lab team that's already there. Pilot for a year: refills, towel reuse, guests who join, direct bookings.",
    },
    clean: true,
    tv: { kind: "shot", name: "nursery" },
    say: "It could start next month: a web app, four water-station stickers, six host cards and one lobby screen, run by the Earth Lab team that's already there. Pilot it for a year, and measure refills, towel reuse, how many guests join, and how many book direct to come back.",
  },
  {
    id: "close",
    section: 7,
    layout: "phone",
    lower: { label: "And Mango?", line: "Still on the nursery tree" },
    say: "And Mango? Still on the nursery tree. They'll send me a photo when it's planted.",
  },
  {
    id: "end",
    section: 7,
    layout: "card",
    card: { kind: "end" },
    clean: true,
    tv: { kind: "shot", name: "above" },
    say: "(Silence. Let the music play out for 4 seconds, then stop.)",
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
