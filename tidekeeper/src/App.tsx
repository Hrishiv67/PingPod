import { lazy, Suspense, useEffect } from "react";
import { usePath, Link } from "./lib/router.tsx";
import { GuestApp } from "./guest/GuestApp.tsx";

// Guest routes load with the page. The wall screen, staff tools and print card
// load on their own so a guest's phone downloads only what it needs.
const Lobby = lazy(() => import("./lobby/Lobby.tsx").then((m) => ({ default: m.Lobby })));
const Staff = lazy(() => import("./staff/Staff.tsx").then((m) => ({ default: m.Staff })));
const CoralPage = lazy(() => import("./after/CoralPage.tsx").then((m) => ({ default: m.CoralPage })));
const RoomCard = lazy(() => import("./card/RoomCard.tsx").then((m) => ({ default: m.RoomCard })));
const Styleguide = lazy(() => import("./styleguide/Styleguide.tsx").then((m) => ({ default: m.Styleguide })));
const Studio = lazy(() => import("./studio/Studio.tsx").then((m) => ({ default: m.Studio })));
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

export function App() {
  const path = usePath();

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

  // /reef/0417 is the old card's link; it now opens the coral page
  const coral = path.match(/^\/(?:coral|reef)\/(\d{1,5})$/);
  let view;
  if (path === "/" || path === "/reef" || path === "/stay") view = <GuestApp path={path} />;
  else if (station) view = <GuestApp path="/" scan={station[1]} />;
  else if (path === "/lobby") view = <Lobby />;
  else if (path === "/staff") view = <Staff />;
  else if (path === "/card") view = <RoomCard />;
  else if (path === "/styleguide") view = <Styleguide />;
  else if (path === "/studio") view = <Studio />;
  else if (coral) view = <CoralPage tag={Number(coral[1])} />;
  else if (path === "/lab" && Lab) view = <Lab />;
  else view = <NotFound />;

  // No spinner: lazy surfaces are small and appear when ready.
  return <Suspense fallback={null}>{view}</Suspense>;
}
