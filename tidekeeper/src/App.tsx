import { Component, lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { usePath, Link } from "./lib/router.tsx";
import { GuestApp } from "./guest/GuestApp.tsx";
import { loadCoralPage } from "./after/load.ts";

// Guest routes load with the page. The wall screen, staff tools and print card
// load on their own so a guest's phone downloads only what it needs.
const Lobby = lazy(() => import("./lobby/Lobby.tsx").then((m) => ({ default: m.Lobby })));
const Staff = lazy(() => import("./staff/Staff.tsx").then((m) => ({ default: m.Staff })));
const CoralPage = lazy(() => loadCoralPage().then((m) => ({ default: m.CoralPage })));
const RoomCard = lazy(() => import("./card/RoomCard.tsx").then((m) => ({ default: m.RoomCard })));
const Styleguide = lazy(() => import("./styleguide/Styleguide.tsx").then((m) => ({ default: m.Styleguide })));
const loadStudio = () => import("./studio/Studio.tsx");
const Studio = lazy(() => loadStudio().then((m) => ({ default: m.Studio })));
// Dev-only 3D bench; the import is dropped from production builds.
const Lab = import.meta.env.DEV ? lazy(() => import("./lab/Lab.tsx").then((m) => ({ default: m.Lab }))) : null;

function NotFound() {
  return (
    <main className="notfound">
      <p className="eyebrow">Six Senses · La Sagesse</p>
      <h1 className="g-title">This page isn't here</h1>
      <Link to="/" className="btn btn-primary">
        Go to Today
      </Link>
    </main>
  );
}

/** the coral page's own backdrop (the painted water), while its code arrives */
function CoralWaiting() {
  return (
    <div className="g-app a-page">
      <div className="g-stage">
        <div className="g-poster" />
      </div>
    </div>
  );
}

const CALM: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 2147483646,
  display: "grid",
  placeContent: "center",
  justifyItems: "center",
  gap: 18,
  padding: 24,
  background: "#071a33",
  color: "rgb(255 255 255 / 0.82)",
  textAlign: "center",
  font: "500 17px/1.4 system-ui, sans-serif",
};

/** A quiet dark screen, with whatever it needs to say. */
function Calm({ children }: { children?: ReactNode }) {
  return (
    <div style={CALM} role="status">
      {children}
    </div>
  );
}

/**
 * If a screen breaks, it goes quietly dark and tries again a second later; if it breaks
 * again, it offers a reload. (A missing chunk after a redeploy ends up here too.)
 */
class Steady extends Component<{ children: ReactNode; path: string }, { error: boolean; tries: number }> {
  state = { error: false, tries: 0 };
  private timer = 0;

  static getDerivedStateFromError() {
    return { error: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
    window.clearTimeout(this.timer);
    if (this.state.tries > 0) return;
    this.timer = window.setTimeout(() => {
      this.setState({ error: false, tries: 1 });
      // a screen that then runs fine for a while earns another quiet retry
      this.timer = window.setTimeout(() => this.setState({ tries: 0 }), 10_000);
    }, 1000);
  }

  componentDidUpdate(prev: { path: string }) {
    // another page gets its own chance
    if (prev.path !== this.props.path && this.state.error) {
      window.clearTimeout(this.timer);
      this.setState({ error: false, tries: 0 });
    }
  }

  componentWillUnmount() {
    window.clearTimeout(this.timer);
  }

  render() {
    if (!this.state.error) return this.props.children;
    if (this.state.tries === 0) return <Calm />;
    return (
      <Calm>
        <p>This screen stopped.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Reload
        </button>
      </Calm>
    );
  }
}

/**
 * One studio at a time: a second tab would fight the first over the resort and the
 * frames. A new tab asks on a channel whether a studio is open; if one answers, it waits
 * until you choose to use it instead, and the take (its step, what's set up) moves over.
 */
function OneStudio({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<"asking" | "here" | "elsewhere">(() => (typeof BroadcastChannel === "undefined" ? "here" : "asking"));
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const id = useRef(Math.random().toString(36).slice(2));
  const chan = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    void loadStudio().catch(() => {});
    const ch = new BroadcastChannel("tk-studio");
    chan.current = ch;
    ch.onmessage = (e: MessageEvent) => {
      const m = e.data as { t?: string; id?: string; to?: string; keep?: Record<string, string> };
      if (!m || m.id === id.current) return;
      if (m.t === "hello" && modeRef.current === "here") ch.postMessage({ t: "here", id: id.current });
      else if (m.t === "here" && modeRef.current === "asking") setMode("elsewhere");
      else if (m.t === "take" && modeRef.current === "here") {
        // hand the take over, then step aside
        ch.postMessage({ t: "handover", id: id.current, to: m.id, keep: studioSession() });
        setMode("elsewhere");
      } else if (m.t === "handover" && m.to === id.current && m.keep) {
        for (const [k, v] of Object.entries(m.keep)) sessionStorage.setItem(k, v);
      }
    };
    ch.postMessage({ t: "hello", id: id.current });
    const t = window.setTimeout(() => setMode((x) => (x === "asking" ? "here" : x)), 400);
    return () => {
      window.clearTimeout(t);
      ch.close();
      chan.current = null;
    };
  }, []);

  const useThis = () => {
    chan.current?.postMessage({ t: "take", id: id.current });
    setMode("asking");
    // the other tab hands over its take within a moment, or it has gone
    window.setTimeout(() => setMode("here"), 400);
  };

  if (mode === "here") return children;
  if (mode === "asking") return <Calm />;
  return (
    <Calm>
      <p>The studio is open in another tab.</p>
      <button type="button" className="btn btn-primary" onClick={useThis}>
        Use this tab
      </button>
    </Calm>
  );
}

/** the studio's own entries in this tab's session (its step, what the take has set up) */
function studioSession(): Record<string, string> {
  const keep: Record<string, string> = {};
  try {
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k?.startsWith("tk-studio-")) keep[k] = sessionStorage.getItem(k) ?? "";
    }
  } catch {
    // nothing to hand over
  }
  return keep;
}

export function App() {
  const path = usePath();
  // the studio's phone starts over in place for a new guest (see studio/frame.ts)
  const [fresh, setFresh] = useState(0);
  useEffect(() => {
    const again = () => setFresh((n) => n + 1);
    window.addEventListener("tk:reset", again);
    return () => window.removeEventListener("tk:reset", again);
  }, []);

  // /s/POOL is a water station's QR code: it counts the refill and opens Today
  const station = path.match(/^\/s\/([A-Za-z]{2,12})$/);
  const surface = path === "/" || path === "/reef" || path === "/stay" || station ? "guest" : path.split("/")[1] || "guest";

  // Guests and the lobby follow the resort's night (they set the theme themselves).
  // Staff tools, the after-stay page and the print card stay in day colours.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.surface = surface;
    if (surface !== "guest" && surface !== "lobby" && surface !== "styleguide" && surface !== "studio") {
      root.classList.remove("night");
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#071a33");
    }
  }, [surface]);

  // /reef/1104 is the old card's link; it now opens the coral page
  const coral = path.match(/^\/(?:coral|reef)\/(\d{1,5})$/);
  let view;
  if (path === "/" || path === "/reef" || path === "/stay") view = <GuestApp key={fresh} path={path} />;
  else if (station) view = <GuestApp key={fresh} path="/" scan={station[1]} />;
  else if (path === "/lobby") view = <Lobby />;
  else if (path === "/staff") view = <Staff />;
  else if (path === "/card") view = <RoomCard />;
  else if (path === "/styleguide") view = <Styleguide />;
  else if (path === "/studio")
    view = (
      <OneStudio>
        <Studio />
      </OneStudio>
    );
  else if (coral)
    view = (
      <Suspense fallback={<CoralWaiting />}>
        <CoralPage tag={Number(coral[1])} />
      </Suspense>
    );
  else if (path === "/lab" && Lab) view = <Lab />;
  else view = <NotFound />;

  // No spinner: lazy surfaces are small and appear when ready.
  return (
    <Steady path={path}>
      <Suspense fallback={null}>{view}</Suspense>
    </Steady>
  );
}
