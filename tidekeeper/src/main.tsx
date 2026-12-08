import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/tokens.css";
import "./styles/ui.css";
import "./styles/reef.css";
import { App } from "./App.tsx";
import { sceneMode } from "./reef3d/support.ts";

// The reef is the slowest thing on the page, so start it at once on the screens that show
// it, alongside React, instead of after the first render asks for it.
const path = window.location.pathname;
if (!/^\/(staff|card)(\/|$)/.test(path) && sceneMode() !== "poster") {
  void import("./reef3d/engine.ts").then((m) => m.loadEngine());
  void import("./reef3d/ReefView.tsx");
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
