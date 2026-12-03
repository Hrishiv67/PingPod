import { useEffect, useRef, useState } from "react";
import { STATIONS } from "../lib/actions.ts";
import { scanStation, type ScanResult } from "../lib/store.ts";
import { Button, Icon, Sheet } from "../components/ui.tsx";

// Refills are proved by being at a water station. Each station has a QR code with a word
// printed under it. The phone's own camera app opens the code's link (/s/POOL), which
// counts it; this sheet scans it in the app where the browser can, or takes the word.

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorCtor = new (o: { formats: string[] }) => Detector;

const Ctor = () => (typeof window !== "undefined" ? ((window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector ?? null) : null);

/** The station word in a scanned code: its /s/WORD link, or the word itself. */
export function codeFrom(raw: string) {
  const m = raw.match(/\/s\/([A-Za-z]+)/);
  return (m ? m[1] : raw).trim().toUpperCase();
}

export const scanMessage = (r: ScanResult) =>
  r.ok ? "" : r.why === "done" ? "You've refilled today already. Back tomorrow." : r.why === "unknown" ? "That word isn't on a station. Check the sticker." : "Open the app from your room card first.";

const placeList = STATIONS.map((s) => s.name).join(", ").replace(/, ([^,]*)$/, " or $1");

export function ScanSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState(false);
  const [word, setWord] = useState("");
  const [error, setError] = useState("");
  const canScan = !!Ctor() && typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

  const finish = (code: string) => {
    const r = scanStation(code);
    if (r.ok) {
      setCamera(false);
      onClose();
    } else setError(scanMessage(r));
  };

  useEffect(() => {
    if (!open) {
      setCamera(false);
      setWord("");
      setError("");
    }
  }, [open]);

  // the in-app scanner: camera on, look for a code every few frames
  useEffect(() => {
    if (!camera) return;
    const D = Ctor();
    if (!D) return;
    let stream: MediaStream | null = null;
    let stop = false;
    const detector = new D({ formats: ["qr_code"] });
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stop || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        while (!stop) {
          const found = await detector.detect(video.current).catch(() => []);
          if (found[0]?.rawValue) {
            finish(codeFrom(found[0].rawValue));
            return;
          }
          await new Promise((r) => setTimeout(r, 250));
        }
      } catch {
        setError("The camera didn't open. Type the word instead.");
        setCamera(false);
      }
    })();
    return () => {
      stop = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [camera]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet open={open} onClose={onClose} title="Scan a water station">
      <div className="g-proof s-scan">
        {camera ? (
          <div className="s-view">
            <video ref={video} muted playsInline />
            <span className="s-aim" aria-hidden="true" />
          </div>
        ) : (
          <div className="s-how">
            <span className="s-icon" aria-hidden="true">
              <Icon name="qr" size={40} />
            </span>
            <p>Find the code on the water station at {placeList}, and point your camera at it.</p>
          </div>
        )}
        {canScan && !camera && (
          <Button kind="tone" wide onClick={() => setCamera(true)}>
            <Icon name="camera" size={18} /> Open camera
          </Button>
        )}
        <form
          className="s-word"
          onSubmit={(e) => {
            e.preventDefault();
            if (word.trim()) finish(word);
          }}
        >
          <label className="g-field">
            <span className="s-word-label">Or type the word under the code</span>
            <input
              value={word}
              onChange={(e) => {
                setWord(e.target.value);
                setError("");
              }}
              placeholder="POOL"
              autoCapitalize="characters"
              autoComplete="off"
              maxLength={12}
              enterKeyHint="done"
            />
          </label>
          <Button type="submit" kind={canScan ? "secondary" : "tone"} wide disabled={!word.trim()}>
            Done
          </Button>
        </form>
        {error && (
          <p className="g-proof-note" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}
