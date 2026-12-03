import "../styles/card.css";
import { useQr, useTitle } from "../lib/hooks.ts";
import { Link } from "../lib/router.tsx";
import { Button, Icon, Photo, Wordmark } from "../components/ui.tsx";

// The card on the desk in every room (A6, printed in-house). Its QR code is the
// whole sign-up: in a live build it carries the room, so the stay opens directly.

export function RoomCard() {
  useTitle("Room card · Tidekeeper");
  const url = `${window.location.origin}/`;
  const qr = useQr(url, 720);

  return (
    <div className="cardpage">
      <div className="cardpage-bar">
        <Link to="/staff" className="link">
          Back to staff
        </Link>
        <Button kind="secondary" onClick={() => window.print()}>
          <Icon name="print" size={18} />
          Print
        </Button>
      </div>

      <article className="roomcard" aria-label="Room card">
        <Wordmark />
        <Photo name="marsh" credit="none" className="roomcard-photo" />
        <h1 className="roomcard-title">Leave the coast a little stronger than you found it.</h1>
        <p className="roomcard-line">
          Everything you choose to do here adds to a real oyster reef in Calibogue Sound. It takes a minute a day, if you want it to.
        </p>
        <div className="roomcard-scan">
          {qr ? <img src={qr} alt={`QR code for ${url}`} /> : <span className="roomcard-qr-blank" />}
          <p>
            <strong>Point your phone camera here.</strong>
            <br />
            No app to download, no account.
          </p>
        </div>
        <footer className="roomcard-foot">
          <span>Marsh Cottage 12</span>
          <span>Your numbered shell is at the front desk</span>
        </footer>
      </article>

      <p className="fine cardpage-note">Prints at A6 (105 × 148 mm). Photo: O. McCrosson, CC BY-SA 4.0.</p>
    </div>
  );
}
