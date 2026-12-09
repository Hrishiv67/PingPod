import { useEffect, useRef, useState } from "react";
import { cardFor, STATIONS, type Action } from "../lib/actions.ts";
import { sessionLabel } from "../lib/clock.ts";
import { useResort } from "../lib/live.ts";
import { scanCode, type ScanResult, type State } from "../lib/store.ts";
import { Button, Icon, Sheet } from "../components/ui.tsx";
import { embed } from "../lib/mode.ts";

// Being somewhere is the proof for two things. Refills: each water station has a QR code
// with a word printed under it. Outings: the host who leads it carries a card the same
// way. The phone's own camera app opens the code's link (/s/POOL), which counts it; this
// sheet scans it in the app (BarcodeDetector where the browser has it, jsQR on iPhone),
// or takes the word.

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorCtor = new (o: { formats: string[] }) => Detector;

const Native = () => (typeof window !== "undefined" ? ((window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector ?? null) : null);
const hasCamera = () => embed === "phone" || (typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia);

/** The word in a scanned code: its /s/WORD link, or the word itself. */
export function codeFrom(raw: string) {
  const m = raw.match(/\/s\/([A-Za-z]+)/);
  return (m ? m[1] : raw).trim().toUpperCase();
}

/** A host's first name, from the reef team list. */
export const hostFirst = (s: State, hostId?: string) => s.hosts.find((h) => h.id === hostId)?.name.split(" ")[0] ?? "the host";

export function scanMessage(r: ScanResult, host = "the host") {
  if (r.ok) return "";
  switch (r.why) {
    case "done":
      return "That one's counted already. Nice.";
    case "unknown":
      return "That word isn't on a station or a card. Check the code.";
    case "wrong-card":
      return `That code is for something else. Scan ${host}'s card for this one.`;
    default:
      return "Open the app from your room card first.";
  }
}

const placeList = STATIONS.map((s) => s.name).join(", ").replace(/, ([^,]*)$/, " or $1");

/** Look for a QR code in the camera's picture: the browser's own detector, or jsQR. */
async function makeReader(): Promise<(v: HTMLVideoElement) => Promise<string | null>> {
  const D = Native();
  if (D) {
    const detector = new D({ formats: ["qr_code"] });
    return async (v) => (await detector.detect(v).catch(() => []))[0]?.rawValue ?? null;
  }
  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  return async (v) => {
    if (!v.videoWidth) return null;
    const k = Math.min(1, 640 / v.videoWidth);
    canvas.width = Math.round(v.videoWidth * k);
    canvas.height = Math.round(v.videoHeight * k);
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" })?.data ?? null;
  };
}

/** Scan a water station (no action) or, for an outing, its host's card. */
export function ScanSheet({ open, action, onClose }: { open: boolean; action?: Action | null; onClose: () => void }) {
  const { state } = useResort();
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState(false);
  const [word, setWord] = useState("");
  const [error, setError] = useState("");
  const card = action ? cardFor(action.id) : undefined;
  const host = hostFirst(state, card?.hostId);
  const canScan = hasCamera();

  const finish = (code: string) => {
    const r = scanCode(code, card ? action!.id : undefined);
    if (r.ok) {
      setCamera(false);
      onClose();
    } else setError(scanMessage(r, host));
  };

  useEffect(() => {
    if (!open) {
      setCamera(false);
      setWord("");
      setError("");
    }
  }, [open]);

  // the in-app scanner: camera on, look for a code a few times a second
  useEffect(() => {
    if (!camera) return;
    let stream: MediaStream | null = null;
    let stop = false;
    let film: (() => void) | undefined;
    (async () => {
      try {
        if (embed === "phone") {
          // the studio's phone films the sticker or card it would be pointed at, and knows
          // what it filmed: once it's in frame and the camera has locked onto it (about 3 s),
          // that's the scan (no decoding on the one computer that's also drawing three screens)
          const code = card?.code ?? "POOL";
          const { demoCamera, FRAMED_MS } = await import("../studio/demoCamera.ts");
          const cam = await demoCamera(code, card ? "card" : "station", card ? host : undefined);
          stream = cam.stream;
          film = cam.stop;
          if (stop || !video.current) return;
          video.current.srcObject = stream;
          const playing = video.current.play().catch(() => {});
          await new Promise((r) => setTimeout(r, FRAMED_MS));
          // and it's on screen (a busy computer can take a moment to show the first picture)
          await Promise.race([playing, new Promise((r) => setTimeout(r, 3000))]);
          if (!stop) finish(code);
          return;
        }
        const read = await makeReader();
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (stop || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        while (!stop) {
          const raw = await read(video.current).catch(() => null);
          if (raw) {
            finish(codeFrom(raw));
            return;
          }
          await new Promise((r) => setTimeout(r, 200));
        }
      } catch {
        setError("The camera didn't open. Type the word instead.");
        setCamera(false);
      }
    })();
    return () => {
      stop = true;
      film?.();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [camera]); // eslint-disable-line react-hooks/exhaustive-deps

  const title = card ? `Scan ${host}'s card` : "Scan a water station";
  const how = card
    ? `${host} brings a Tidekeeper card to ${action!.where ?? "the session"}${action!.session ? ` at ${sessionLabel(action!.session)}` : ""}. Scan it there, with your camera.`
    : `Find the code on the water station at ${placeList}, and point your camera at it.`;

  return (
    <Sheet open={open} onClose={onClose} title={title}>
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
            <p>{how}</p>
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
              placeholder={card?.code ?? "POOL"}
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
