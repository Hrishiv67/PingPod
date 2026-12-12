import "../styles/card.css";
import { useQr, useTitle } from "../lib/hooks.ts";
import { Link } from "../lib/router.tsx";
import { Button, Icon, Wordmark } from "../components/ui.tsx";
import { ROOMCARD } from "./words.ts";

// The card on the desk in every room (A6, printed in-house). Its QR code is the whole
// sign-up: in a live build it carries the room, so the stay opens directly. The coral on
// it is rendered by the app's own reef, not photographed.

export function RoomCard() {
  useTitle("Room card · Six Senses La Sagesse");
  const url = `${window.location.origin}/`;
  const qr = useQr(url, 720);

  return (
    <div className="cardpage">
      <div className="cardpage-bar">
        <Link to="/staff" className="link">
          Reef team
        </Link>
        <Button kind="secondary" onClick={() => window.print()}>
          <Icon name="print" size={18} />
          Print
        </Button>
      </div>

      <article className="roomcard" aria-label="Room card">
        <div className="roomcard-art">
          <img src={ROOMCARD.art} alt="Young staghorn corals growing on a nursery tree" />
          <Wordmark invert />
        </div>
        <div className="roomcard-body">
          <h1 className="roomcard-title">{ROOMCARD.title}</h1>
          <p className="roomcard-line">{ROOMCARD.line}</p>
          <div className="roomcard-scan">{qr ? <img src={qr} alt={`QR code for ${url}`} /> : <span className="roomcard-qr-blank" />}</div>
        </div>
        <footer className="roomcard-foot">
          <span>Ocean Suite 12</span>
          <span>One coral per room</span>
        </footer>
      </article>

      <p className="fine cardpage-note">Prints at A6 (105 × 148 mm).</p>
    </div>
  );
}
