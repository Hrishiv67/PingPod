import type { CSSProperties } from "react";
import type { Action } from "../lib/actions.ts";
import type { IconName } from "../components/ui.tsx";

// Each thing to do wears one reef colour and one drawn icon, everywhere it appears.

const TONE: Record<string, string> = {
  refill: "var(--cyan)",
  towels: "var(--violet)",
  sunscreen: "var(--gold)",
  plate: "var(--mango)",
  market: "var(--coral)",
  nursery: "var(--cyan)",
  "earth-lab": "var(--lime)",
  sculptures: "var(--violet)",
  mangroves: "var(--lime)",
  "beach-clean": "var(--gold)",
  turtles: "var(--mango)",
};

const ICON: Record<string, IconName> = {
  refill: "bottle",
  towels: "towel",
  sunscreen: "sun",
  plate: "plate",
  market: "bag",
  nursery: "mask",
  "earth-lab": "leaf",
  sculptures: "mask",
  mangroves: "sprout",
  "beach-clean": "sparkle",
  turtles: "turtle",
};

export const toneOf = (a: Action) => TONE[a.id] ?? "var(--coral)";
export const iconOf = (a: Action): IconName => ICON[a.id] ?? "coral";
export const toneStyle = (a: Action) => ({ "--tone": toneOf(a) }) as CSSProperties;

/** The colours a guest can pick for their coral (index 0 is staghorn's own). */
export const CORAL_COLOURS = [
  { name: "Natural", css: "#c99a5b" },
  { name: "Coral pink", css: "#ff5d8f" },
  { name: "Sunset", css: "#ff9d4d" },
  { name: "Gold", css: "#ffcb4f" },
  { name: "Lime", css: "#a8f06c" },
  { name: "Lagoon", css: "#3ee6e0" },
  { name: "Violet", css: "#b49bff" },
] as const;
