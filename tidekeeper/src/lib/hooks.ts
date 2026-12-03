import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** A QR code as a data URL, drawn in ink on paper (dark-on-light so every phone camera reads it). */
export function useQr(url: string, size = 640): string {
  const [qr, setQr] = useState("");
  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, { width: size, margin: 1, errorCorrectionLevel: "M", color: { dark: "#1f1d1b", light: "#ffffff" } })
      .then((src) => {
        if (!cancelled) setQr(src);
      })
      .catch(() => {
        if (!cancelled) setQr("");
      });
    return () => {
      cancelled = true;
    };
  }, [url, size]);
  return qr;
}

/** Keep a wall screen on while it is visible (re-acquired when the tab comes back). */
export function useWakeLock() {
  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let disposed = false;
    const acquire = async () => {
      if (document.visibilityState !== "visible" || (sentinel && !sentinel.released)) return;
      try {
        sentinel = await navigator.wakeLock.request("screen");
        if (disposed) void sentinel.release().catch(() => {});
      } catch {
        // Not allowed (low battery mode); the screen's own settings cover it.
      }
    };
    void acquire();
    const onVisible = () => void acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel?.release().catch(() => {});
    };
  }, []);
}

/** Set the page title for a surface. */
export function useTitle(title: string) {
  useEffect(() => {
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);
}
