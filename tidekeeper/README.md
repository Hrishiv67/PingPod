# Tidekeeper · Six Senses La Sagesse, Grenada

A guest sustainability program, built as a working prototype for the DECA × EHL Hospitality Sustainability Innovation Challenge.

Every guest grows their own coral. On arrival you're given a real staghorn fragment on a coral tree in La Sagesse bay. You name it and pick its colour. The good things you do on the island grow it: refilling your bottle, wearing reef-safe sunscreen, snorkelling the nursery, planting mangroves. When you check out, the marine team plants it on the reef. Together, everyone's good things bring sea life back to the reef each week: blue tang, then parrotfish, a hawksbill, a spotted eagle ray, and finally a night when the corals spawn.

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
| `/` `/reef` `/stay` | Guest, on their phone | Dive in → what it is → name your coral and pick its colour → how much you want to do → Today (three cards, one tap each) → the Reef tab → My stay and checkout |
| `/s/POOL` (also BEACH, SPA, LOBBY) | Guest, at a water station | The station's QR code. Scanning it counts a refill straight away, once a day. |
| `/lobby` | Lobby TV, landscape | The live 3D reef. The camera cuts to a coral when it grows and meets sea life as it comes back. Needs no interaction. |
| `/staff` | Reef team | Check photo proofs, confirm sessions, Impact, Who it helps, Program (the research), and Demo controls |
| `/coral/0417` | Guest, after they leave | Their coral on the reef, grown by the months since the stay, and a reason to come back |

Also: `/card` (the room card with its QR code, print-ready) and `/styleguide` (the rules, and the pieces in their states).

## How a coral grows

Each thing to do is proved the way that fits it, so nobody can just tap "done":

| Proof | For | How |
| --- | --- | --- |
| A photo | Reef-safe sunscreen, finishing your plate, buying from Grenadian makers | Snap it; the reef team approves it or asks for a retake |
| A station code | Refilling your bottle | Scan the code on a water station at the pool bar, beach hut, spa or reception |
| A person | Keeping your towels, Earth Lab, the nursery dive, the sculpture park, mangroves, the beach clean, turtle watch | Housekeeping, a Reef Host, the Earth Lab team or Ocean Spirits confirm it |

Stages: Fragment → Sprouting (1) → Branching (3) → Thriving (6) → Ready for the reef (10). Habits grow it by 1, outings by 2.

## Filming the demo

Open two windows in the **same browser**:
- Window 1: `/` at phone size.
- Window 2: `/lobby`.

What you do on the phone shows on the lobby within a second. The lobby also adds another guest's action every 7–12 seconds. Under `/staff` → Demo you can:
- approve your own photos after 5 seconds, so one person can film a coral growing
- move the resort clock (morning, sunset, night)
- switch on nesting season (turtle watch)
- bring back the next sea life
- print the water-station codes
- reset everything

All data is demo data in `localStorage` (`src/lib/store.ts`). A live build would swap that file for a backend with the same function names.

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
