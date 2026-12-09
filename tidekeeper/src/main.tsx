import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/ui.css";
import "./styles/reef.css";
import { App } from "./App.tsx";
import { sceneMode } from "./reef3d/support.ts";
import { embed } from "./lib/mode.ts";

// Inside the studio's frames: the phone leaves room for its notch and home bar, and no
// frame shows a scrollbar.
if (embed) {
  const root = document.documentElement;
  root.dataset.embed = embed;
  if (embed === "phone") {
    root.style.setProperty("--safe-top", "50px");
    root.style.setProperty("--safe-bottom", "22px");
  }
  void import("./studio/frame.ts").then((m) => m.startFrame(embed!));
}

// The reef is the slowest thing on the page, so start it at once on the screens that show
// it, alongside React, instead of after the first render asks for it.
const path = window.location.pathname;
if (!/^\/(staff|card|studio)(\/|$)/.test(path) && sceneMode() !== "poster") {
  void import("./reef3d/engine.ts").then((m) => m.loadEngine());
  void import("./reef3d/ReefView.tsx");
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
