# Tidekeeper · Six Senses South Carolina Islands

A guest sustainability program, built as a working prototype for the DECA × EHL Hospitality Sustainability Innovation Challenge.

Everything a guest chooses to do during their stay adds to a real oyster reef in Calibogue Sound. The resort's own oyster shell goes into the reef through South Carolina's SCORE program. One unit runs through all of it: **square feet of reef**. About 3 bushels of shell build 10 sq ft.

> A student concept. Not affiliated with or endorsed by Six Senses or IHG.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # impact maths, tide clock, demo rules
npm run build      # typecheck + production build
```

## The four surfaces

| Route | Who | What |
| --- | --- | --- |
| `/` `/reef` `/stay` | Guest, on their phone | Arrival → your shell → your pace → Today (three things, one tap each) → the reef → My stay and the tide card at checkout |
| `/lobby` | Lobby TV or iPad, landscape | The reef filling in live, this week's shared goal, recent marks, a QR code to join. Needs no interaction. |
| `/staff` | Tide Hosts and managers | Confirm hands-on sessions (with a bushel count for shell bagging), the Impact numbers, Who it helps, and Demo controls |
| `/reef/0417` | Guest, after they leave | Where their shell is in the season, the whole reef, and a return walk saved for a direct booking |

Also: `/card` (the A6 room card, print-ready) and `/styleguide` (the rules, and every component in every state).

## Filming the demo

Open two windows in the **same browser**:
- Window 1: `/` at phone size.
- Window 2: `/lobby`.

Each action on the phone lands on the lobby screen in a few milliseconds. The lobby also adds another guest's action every 8–14 seconds. Under `/staff` → Demo you can:
- move the resort clock (morning, before low tide, evening)
- preview a turtle night (Lights Out mode, amber on near-black)
- reset everything

All data is demo data in `localStorage` (`src/lib/demo.ts`). A live build would swap that file for Supabase calls with the same function names.

## Design rules

These are the measured Six Senses rules. `/styleguide` has the full list.
- **Color:** plum `#6D2158` and grey `#5D5E5E` from the brand. Plum is the one action on each screen.
- **Type:** Canto, Avenir Next and Avenir Next Condensed, with open stand-ins behind three CSS variables (Marcellus, Nunito Sans, Barlow Condensed).
- **Shape:** radius 2px, hairline rules, no shadows except the bottom sheet.
- **Imagery:** real Lowcountry photographs, credited.
- **Motion:** interface motion is 0.2–0.45 s with no bounce. Cinematic motion appears only three times: the arrival, a mark joining the reef, and the lobby. Every animation has a reduced-motion version.

## Sources

Every fact the app states is cited on its "How we count" sheet and in `/staff` → Impact:
- SCDNR SCORE (shell-to-reef rate, program scale)
- the Town of Hilton Head Island (Lights Out)
- Six Senses (Earth Lab, Regenerative Impact Fund)

Photographs come from Wikimedia Commons, credited on each image.

The rates per action are **proposed pilot rates**, labelled as such everywhere they appear.
