import { lazy, Suspense, useEffect } from "react";
import { usePath, Link } from "./lib/router.tsx";
import { GuestApp } from "./guest/GuestApp.tsx";

// Guest routes load with the page. The wall screen, staff tools and print card
// load on their own so a guest's phone downloads only what it needs.
const Lobby = lazy(() => import("./lobby/Lobby.tsx").then((m) => ({ default: m.Lobby })));
const Staff = lazy(() => import("./staff/Staff.tsx").then((m) => ({ default: m.Staff })));
const ReefNow = lazy(() => import("./reef/ReefNow.tsx").then((m) => ({ default: m.ReefNow })));
const RoomCard = lazy(() => import("./card/RoomCard.tsx").then((m) => ({ default: m.RoomCard })));
const Styleguide = lazy(() => import("./styleguide/Styleguide.tsx").then((m) => ({ default: m.Styleguide })));
// Dev-only 3D bench; the import is dropped from production builds.
const Lab = import.meta.env.DEV ? lazy(() => import("./lab/Lab.tsx").then((m) => ({ default: m.Lab }))) : null;

function NotFound() {
  return (
    <main className="notfound">
      <p className="eyebrow">Six Senses · South Carolina Islands</p>
      <h1 className="screen-title">This page is not here</h1>
      <p>The link may be from an older card.</p>
      <Link to="/" className="btn btn-primary">
        Go to Today
      </Link>
    </main>
  );
}

export function App() {
  const path = usePath();

  const surface = path === "/" || path === "/reef" || path === "/stay" ? "guest" : path.split("/")[1] || "guest";

  // Guests and the lobby follow turtle nights (they set the theme themselves).
  // Staff tools, the post-stay page and the print card stay in day.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.surface = surface;
    if (surface !== "guest" && surface !== "lobby" && surface !== "styleguide") {
      root.classList.remove("night");
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#f7f4ef");
    }
  }, [surface]);

  const shell = path.match(/^\/reef\/(\d{1,5})$/);
  let view;
  if (path === "/" || path === "/reef" || path === "/stay") view = <GuestApp path={path} />;
  else if (path === "/lobby") view = <Lobby />;
  else if (path === "/staff") view = <Staff />;
  else if (path === "/card") view = <RoomCard />;
  else if (path === "/styleguide") view = <Styleguide />;
  else if (shell) view = <ReefNow shell={Number(shell[1])} />;
  else if (path === "/lab" && Lab) view = <Lab />;
  else view = <NotFound />;

  // No spinner: lazy surfaces are small and appear when ready.
  return <Suspense fallback={null}>{view}</Suspense>;
}
