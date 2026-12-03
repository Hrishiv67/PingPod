import { useEffect, useRef, useState } from "react";
import type { Action } from "../lib/actions.ts";
import { keepPhoto, shrinkPhoto } from "../lib/photos.ts";
import { sendProof, type Log } from "../lib/store.ts";
import { Button, Icon, Sheet } from "../components/ui.tsx";
import { toneStyle } from "./look.ts";

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Snap a photo (only for things nobody else could see), check it, send it to the reef team. */
export function ProofSheet({ action, log, onClose }: { action: Action | null; log?: Log; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!action) {
      setPhoto(null);
      setError("");
    }
  }, [action]);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      setPhoto(await shrinkPhoto(file));
    } catch {
      setError("That photo didn't open. Try another.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const send = () => {
    if (!action || !photo) return;
    const id = newId();
    if (!keepPhoto(id, photo)) {
      setError("This phone is out of room for photos.");
      return;
    }
    sendProof(action.id, id);
    onClose();
  };

  const open = () => input.current?.click();

  return (
    <Sheet open={!!action} onClose={onClose} title={action?.title}>
      <div className="g-proof" style={action ? toneStyle(action) : undefined}>
        {photo ? (
          <img className="g-proof-photo" src={photo} alt="Your photo" />
        ) : (
          <button type="button" className="g-proof-frame" onClick={open} disabled={busy}>
            <span className="g-proof-icon">
              <Icon name="camera" size={34} />
            </span>
            <span>{action?.snap}</span>
          </button>
        )}
        {log?.status === "retake" && log.reason && !photo && <p className="g-proof-note">{log.reason}</p>}
        {error && (
          <p className="g-proof-note" role="alert">
            {error}
          </p>
        )}
        <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e.target.files?.[0])} />
        {photo ? (
          <div className="g-proof-acts">
            <Button kind="tone" wide onClick={send}>
              Send to the reef team
            </Button>
            <Button kind="quiet" wide onClick={open}>
              Take another
            </Button>
          </div>
        ) : (
          <Button kind="tone" wide onClick={open} disabled={busy}>
            <Icon name="camera" size={18} /> {busy ? "Opening…" : "Take photo"}
          </Button>
        )}
      </div>
    </Sheet>
  );
}
