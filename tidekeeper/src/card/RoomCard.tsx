import "../styles/card.css";
import { useQr, useTitle } from "../lib/hooks.ts";
import { Link } from "../lib/router.tsx";
import { Button, Icon, Wordmark } from "../components/ui.tsx";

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
          <img src="/renders/coral.jpg" alt="A young staghorn coral hanging in the nursery" />
          <Wordmark invert />
        </div>
        <div className="roomcard-body">
          <h1 className="roomcard-title">Grow your own coral</h1>
          <p className="roomcard-line">Scan to name it. What you do here this week grows it, and the marine team plants it on the reef.</p>
          <div className="roomcard-scan">{qr ? <img src={qr} alt={`QR code for ${url}`} /> : <span className="roomcard-qr-blank" />}</div>
        </div>
        <footer className="roomcard-foot">
          <span>Ocean Suite 12</span>
          <span>La Sagesse bay nursery</span>
        </footer>
      </article>

      <p className="fine cardpage-note">Prints at A6 (105 × 148 mm).</p>
    </div>
  );
}
