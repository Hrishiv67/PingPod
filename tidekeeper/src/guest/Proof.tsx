import { useEffect, useRef, useState } from "react";
import type { Action } from "../lib/actions.ts";
import { checkPhoto, keepPhoto, shrinkPhoto } from "../lib/photos.ts";
import { getSnapshot, sendProof, sentHashes, type Log } from "../lib/store.ts";
import { liveSync, uploadPhoto } from "../lib/sync.ts";
import { Button, Icon, Sheet } from "../components/ui.tsx";
import { toneStyle } from "./look.ts";
import { embed } from "../lib/mode.ts";

/** A computer (or the studio's phone): no camera app to hand off to, so use the webcam here. */
const onComputer = () => embed === "phone" || (typeof matchMedia !== "undefined" && matchMedia("(pointer: fine)").matches && !matchMedia("(pointer: coarse)").matches);
const canFilm = () => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Wait for a promise, but never longer than ms. */
const within = <T,>(p: Promise<T>, ms: number, fallback: T) => Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);

type Picked = { url: string; hash: string; problem: string };

/**
 * Snap a photo (only for things nobody else could see). The phone checks it first (light,
 * focus, not sent before) so a bad one gets a retake line straight away, then it goes to
 * the reef team, who look at it and approve it.
 */
export function ProofSheet({ action, log, onClose }: { action: Action | null; log?: Log; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [busy, setBusy] = useState<"" | "opening" | "sending">("");
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);
  const [flash, setFlash] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const webcam = onComputer() && canFilm();

  useEffect(() => {
    if (!action) {
      setPhoto(null);
      setError("");
      setBusy("");
      setLive(false);
    }
  }, [action]);

  // the webcam, while it's open
  useEffect(() => {
    if (!live) return;
    let stream: MediaStream | null = null;
    let stop = false;
    navigator.mediaDevices
      .getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      .then(async (s) => {
        stream = s;
        if (stop || !video.current) return s.getTracks().forEach((t) => t.stop());
        video.current.srcObject = s;
        await video.current.play().catch(() => {});
      })
      .catch(() => {
        setLive(false);
        setError(embed ? "The webcam didn't open. Use the sample photo instead." : "The camera didn't open. Choose a photo instead.");
      });
    return () => {
      stop = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [live]);

  const snap = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    setFlash(Date.now());
    c.toBlob((b) => {
      setLive(false);
      if (b) void pick(b);
    }, "image/jpeg", 0.9);
  };

  /** the studio's stand-in: the same sample photo the seeded guests sent */
  const sample = async () => {
    if (!action) return;
    setLive(false);
    const r = await fetch(`/proofs/${action.id}.jpg`).catch(() => null);
    if (r?.ok) await pick(await r.blob());
    else setError("There's no sample photo for this one.");
  };

  const pick = async (file: Blob | undefined) => {
    if (!file) return;
    setBusy("opening");
    setError("");
    try {
      const url = await shrinkPhoto(file);
      const verdict = await checkPhoto(url, sentHashes(getSnapshot().state)).catch(() => ({ ok: true as const, hash: "" }));
      setPhoto({ url, hash: verdict.hash, problem: verdict.ok ? "" : verdict.reason });
    } catch {
      setError("That photo didn't open. Try another.");
    } finally {
      setBusy("");
      if (input.current) input.current.value = "";
    }
  };

  const send = async () => {
    if (!action || !photo || photo.problem) return;
    const id = newId();
    if (!keepPhoto(id, photo.url)) {
      setError("This phone is out of room for photos.");
      return;
    }
    if (liveSync) {
      // Upload first so the reef team's screen can show it the moment it arrives.
      setBusy("sending");
      await within(uploadPhoto(id, photo.url), 6000, false);
      setBusy("");
    }
    sendProof(action.id, id, photo.hash || undefined);
    onClose();
  };

  const choose = () => input.current?.click();
  const open = () => {
    if (!webcam) return choose();
    setError("");
    setPhoto(null);
    setLive(true);
  };

  return (
    <Sheet open={!!action} onClose={onClose} title={action?.title}>
      <div className="g-proof" style={action ? toneStyle(action) : undefined}>
        {live ? (
          <div className="g-proof-live">
            <video ref={video} muted playsInline />
            <span className="g-proof-corners" aria-hidden="true" />
          </div>
        ) : photo ? (
          <img key={flash} className={"g-proof-photo" + (photo.problem ? " is-off" : "") + (flash ? " is-new" : "")} src={photo.url} alt="Your photo" />
        ) : (
          <button type="button" className="g-proof-frame" onClick={open} disabled={!!busy}>
            <span className="g-proof-icon">
              <Icon name="camera" size={34} />
            </span>
            <span>{action?.snap}</span>
          </button>
        )}
        {log?.status === "retake" && log.reason && !photo && <p className="g-proof-note">{log.reason}</p>}
        {photo?.problem && (
          <p className="g-proof-note" role="alert">
            {photo.problem}
          </p>
        )}
        {photo && !photo.problem && (
          <p className="g-proof-ok">
            <Icon name="check" size={15} /> Bright, sharp and new. The reef team will take a look.
          </p>
        )}
        {error && (
          <p className="g-proof-note" role="alert">
            {error}
          </p>
        )}
        <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pick(e.target.files?.[0])} />
        {live ? (
          <div className="g-proof-acts">
            <Button kind="tone" wide onClick={snap}>
              <Icon name="camera" size={18} /> Take the photo
            </Button>
            <Button kind="quiet" wide onClick={() => setLive(false)}>
              Cancel
            </Button>
          </div>
        ) : photo && !photo.problem ? (
          <div className="g-proof-acts">
            <Button kind="tone" wide onClick={send} disabled={!!busy}>
              {busy === "sending" ? "Sending…" : "Send to the reef team"}
            </Button>
            <Button kind="quiet" wide onClick={open} disabled={!!busy}>
              Take another
            </Button>
          </div>
        ) : (
          <Button kind="tone" wide onClick={open} disabled={!!busy}>
            <Icon name="camera" size={18} /> {busy === "opening" ? "Checking…" : photo ? "Take another" : "Take photo"}
          </Button>
        )}
        {webcam && !live && !(photo && !photo.problem) && (
          <p className="g-proof-alt">
            {embed === "phone" ? (
              <button type="button" onClick={sample} disabled={!!busy}>
                Use the sample photo
              </button>
            ) : (
              <button type="button" onClick={choose} disabled={!!busy}>
                Choose a photo instead
              </button>
            )}
          </p>
        )}
      </div>
    </Sheet>
  );
}
