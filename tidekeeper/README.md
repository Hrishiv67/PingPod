# Tidekeeper · Six Senses La Sagesse, Grenada

A guest sustainability program, built as a working prototype for the DECA × EHL Hospitality Sustainability Innovation Challenge.

Every room grows its own coral. The card in your room reserves a real staghorn fragment in a licensed reef partner's nursery, and your first green choice makes it yours. You name it and pick its colour. The green choices everyone in the room makes on the island grow it: refilling your bottle, wearing reef-safe sunscreen, snorkelling the nursery, planting mangroves. A fragment needs months on the tree, so when it's big enough the marine team plants it on the reef and sends you its photo. Together, everyone's good things bring sea life back to the reef each week: blue tang, then parrotfish, a hawksbill, a spotted eagle ray, and finally a night when the corals spawn.

The reef builds over the year too. A restoration site of storm rubble fills with planted colonies (186 of this year's 300 so far), the colonies grow into a thicket, juvenile fish move in, and grazers clean the algae off the rock. "Watch it build" on the Reef tab (and the lobby, every few minutes) plays January to today in eleven seconds.

Two honesty rules hold everywhere: a guest's coral is planted only when it's big enough, and the fish on screen show the week's shared goal, not a fish count.

> A student concept. Not affiliated with or endorsed by Six Senses or IHG.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # growth, proofs, scans, sea life, demo rules
npm run build      # typecheck + production build
```

## The surfaces

| Route | Who | What |
| --- | --- | --- |
| `/` `/reef` `/stay` | Guest, on their phone | Dive in → what it is → name your coral and pick its colour → how much you want to do → Today (three cards, one tap each) → the Reef tab → My stay and checkout, with a receipt of every good thing and what proved it |
| `/s/POOL` (also BEACH, SPA, LOBBY) | Guest, at a water station | The station's QR code. Scanning it counts a refill straight away, once a day. |
| `/s/NURSERY` (also MOLINERE, EARTHLAB, MANGROVES, CLEANUP, TURTLES) | Guest, at an outing | The host's card. Scanning it counts that outing and credits the host. |
| `/lobby` | Lobby TV, landscape | The live 3D reef. The camera cuts to a coral when it grows and meets sea life as it comes back. Needs no interaction. |
| `/staff` | Reef team | Today (a live feed of what counted, and what counted it), Impact, Who it helps, Program (the research), and Demo controls |
| `/coral/1104` | Guest, after they leave | Their coral on the reef, grown by the months since the stay, and a reason to come back |

Also: `/studio` (film the whole demo on one computer, below), `/card` (the room card with its QR code, print-ready) and `/styleguide` (the rules, and the pieces in their states).

## How a coral grows

Every good thing counts itself through something the resort already runs. Nobody can just tap "done", and nobody on the team approves anything:

| Counted by | For | How |
| --- | --- | --- |
| A station code | Refilling your bottle | Scan the code on a water station at the pool bar, beach hut, spa or reception |
| A host's card | Earth Lab, the nursery dive, the sculpture park, mangroves, the beach clean, turtle watch | Scan the card the host carries, there. The host gets the credit. A real build would change the card's word each day |
| Housekeeping's round | Keeping your towels | Tap "Keep them"; it counts when the round marks the room (room status the hotel already keeps) |
| The till | Reef-safe sunscreen from the boutique, a lionfish dish, a Grenadian maker's piece | Charged to the villa, it counts once a day |

The scanner uses the browser's own QR reader where there is one and [jsQR](https://github.com/cozmo/jsQR) on iPhone.

Stages: Fragment → Sprouting (1) → Branching (3) → Thriving (6) → Ready for the reef (10). Habits grow it by 1, outings by 2.

## Live sync

With `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set (see `.env.example`), every screen shares one reef through Supabase: the phone, the reef team's laptop and the lobby TV can be different devices. The resort's state is one table of JSON rows (a row per stay, party, host and log) that each screen updates and listens to over realtime. The SQL is in `supabase/tidekeeper.sql`. Without the variables each browser keeps its own copy in `localStorage`, and tabs in the same browser still sync.

## Filming the demo

The full script and the recording guide are in [`VIDEO_SCRIPT.md`](VIDEO_SCRIPT.md).

**The studio (`/studio`)** films the whole video on one computer. A 1920×1080 stage holds the guest's phone, the reef team's laptop and the lobby screen. Each is the real app in its own frame (`?embed=phone|laptop|tv`), and they share one resort. The stage also holds the slides over the live reef: big words only, with every source on the end slide. The arrow keys step through the narration (`src/studio/beats.ts`): the screens glide into place and set themselves up. One step starts a fresh guest; another leaves the eagle ray four good things away, so it comes back on the guest's third (with another guest's lionfish at the till, on **T**, in between). The script runs down a tall column on the right, in big type, with what to click under each line. **Record** films just the stage with the mic, using Element Capture in Chrome and Edge (Region Capture, or the whole tab, elsewhere). A stand-in replaces the phone's camera:
- **Scanning** films a drawn sticker or host card that drifts into focus. The app reads it with its real QR reader.

The studio keeps its own copy of the resort under separate storage keys and never touches live sync, so a take can't be spoiled and the shared demo isn't touched.

With live sync on, open the phone, `/staff` and `/lobby` on any devices. Without it, open them as windows in the **same browser**. What you do on the phone shows on the other screens within a second. The lobby also adds another guest's action every 7–12 seconds. Under `/staff` → Demo you can:
- let housekeeping's round reach a towel request a few seconds later, so one person can film it counting
- move the resort clock (morning, sunset, night)
- switch on nesting season (turtle watch)
- bring back the next sea life
- set how full the restoration site is this year, and how many good things this week (presets: start of week, ray 3 away, everything back)
- print the water-station codes and the host cards
- reset everything (on every screen)

All guests and actions are demo data (`src/lib/store.ts`).

## Design

- **The reef** is three.js, all procedural: staghorn grown from a seed, elkhorn, brain and star coral, sea fans, sponges, fish schools, a hawksbill and an eagle ray. One canvas serves the page and pauses when it's out of sight. Reduced motion gets a still frame.
- **Colour:** deep-water navy underneath, reef colour on top. Each thing to do wears one colour (coral, lagoon, sun, seagrass, sea fan or mango) and one icon everywhere it appears.
- **Type:** Six Senses' own, Canto for headings and Avenir Next for text, with Marcellus and Nunito Sans as stand-ins where they aren't installed.
- **Photos:** only real places in Grenada (and the Caribbean), from Wikimedia Commons, credited in `/staff` → Program.
- **Night** is resort time in Grenada: moonlight on the reef, amber on near-black, the light a nesting turtle can't see.

## Sources

The research lives in `/staff` → Program, not in the guest app:
- IUCN Red List and NOAA Fisheries (staghorn and elkhorn status)
- IW:LEARN (Grenada's coral nursery)
- PADI (coral restoration trees on the island)
- Six Senses (La Sagesse, its Earth Lab and mangrove plans; Laamu's coral program)
- Pure Grenada, on Ocean Spirits (leatherback nesting in Grenada)
