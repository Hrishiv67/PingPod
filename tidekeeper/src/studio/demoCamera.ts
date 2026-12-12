import QRCode from "qrcode";

/** how long the sticker or card takes to drift in and come into focus */
const SETTLE_S = 2.2;
/** when the camera finds the code: a green frame locks onto it */
const LOCK_S = 2.35;
/** when it counts as read: a beat after the lock, so you see it find the code first */
export const FRAMED_MS = 2900;

/**
 * The studio phone's camera. A computer can't point a phone at a sticker, so this films
 * one: a water-station sticker or a host's card drifts into view, wobbles a little in a
 * hand, and comes into focus. It's a real video stream with a real code on it; the studio's
 * phone already knows the code it's filming, so it counts the scan once the code is in
 * frame (FRAMED_MS) instead of decoding it.
 */
export async function demoCamera(code: string, kind: "station" | "card", host?: string): Promise<{ stream: MediaStream; stop: () => void }> {
  const S = 720;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext("2d")!;

  const qr = QRCode.create(`${window.location.origin}/s/${code}`, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const bits = qr.modules.data;

  // the backdrop, painted once: a soft, out-of-focus wall or table with light on it
  const back = document.createElement("canvas");
  back.width = back.height = S;
  const b = back.getContext("2d")!;
  const g = b.createLinearGradient(0, 0, S, S);
  if (kind === "station") {
    g.addColorStop(0, "#d9e7e4");
    g.addColorStop(1, "#7fa7a3");
  } else {
    g.addColorStop(0, "#c89b6d");
    g.addColorStop(1, "#6e4a2e");
  }
  b.fillStyle = g;
  b.fillRect(0, 0, S, S);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  b.filter = "blur(18px)";
  for (let i = 0; i < 14; i++) {
    b.fillStyle = `rgba(255, 255, 255, ${0.08 + rnd() * 0.18})`;
    b.beginPath();
    b.arc(rnd() * S, rnd() * S, 30 + rnd() * 90, 0, Math.PI * 2);
    b.fill();
  }
  b.filter = "none";

  const W = 380;
  const H = kind === "station" ? 470 : 500;
  const cell = Math.floor(280 / n);
  const side = cell * n;

  const drawThing = () => {
    // the sticker or card
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    round(ctx, -W / 2 + 10, -H / 2 + 14, W, H, 26);
    ctx.fill();
    ctx.fillStyle = kind === "station" ? "#ffffff" : "#fffaf2";
    round(ctx, -W / 2, -H / 2, W, H, 26);
    ctx.fill();
    ctx.fillStyle = kind === "station" ? "#0e7c86" : "#c2502f";
    round(ctx, -W / 2, -H / 2, W, 64, 26);
    ctx.fill();
    ctx.fillRect(-W / 2, -H / 2 + 38, W, 26);
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 24px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(kind === "station" ? "Tidekeeper · Refill here" : `Tidekeeper · ${host ?? "Reef Host"}`, 0, -H / 2 + 33);

    // the code, with its quiet zone
    const top = -H / 2 + 86;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-side / 2 - 14, top - 14, side + 28, side + 28);
    ctx.fillStyle = "#1f1d1b";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (bits[y * n + x]) ctx.fillRect(-side / 2 + x * cell, top + y * cell, cell, cell);

    ctx.fillStyle = "#1f1d1b";
    ctx.font = "700 44px system-ui, sans-serif";
    ctx.fillText(code, 0, top + side + 52);
    ctx.fillStyle = "#6b6460";
    ctx.font = "500 19px system-ui, sans-serif";
    ctx.fillText(kind === "station" ? "Scan to grow your coral" : "Scan me at the end", 0, top + side + 90);
  };

  const start = performance.now();
  let raf = 0;
  const frame = (now: number) => {
    const t = (now - start) / 1000;
    const k = ease(Math.min(1, t / SETTLE_S));
    ctx.drawImage(back, 0, 0);
    ctx.save();
    // a hand: drifts in, settles, never quite still
    const wob = Math.min(1, t / SETTLE_S);
    const x = S / 2 + (1 - k) * 150 + Math.sin(t * 1.7) * 6 * wob;
    const y = S / 2 + (1 - k) * 90 + Math.sin(t * 2.3 + 1) * 5 * wob;
    ctx.translate(x, y);
    ctx.rotate(((-14 + k * 11) * Math.PI) / 180 + Math.sin(t * 1.1) * 0.012);
    const s = 0.55 + k * 0.4;
    ctx.scale(s, s);
    ctx.filter = k < 0.97 ? `blur(${((1 - k) * 7).toFixed(1)}px)` : "none";
    drawThing();
    ctx.filter = "none";
    // found it: green corners close in on the code
    if (t > LOCK_S) {
      const p = ease(Math.min(1, (t - LOCK_S) / 0.3));
      const pad = 14 + (1 - p) * 40;
      const top = -H / 2 + 86;
      const x0 = -side / 2 - pad, y0 = top - pad, x1 = side / 2 + pad, y1 = top + side + pad;
      const arm = 46;
      ctx.globalAlpha = p;
      ctx.strokeStyle = "#3ddc84";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as const) {
        ctx.moveTo(cx, cy + dy * arm);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + dx * arm, cy);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    ctx.filter = "none";
    // the lens: a soft vignette
    const v = ctx.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.35)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, S, S);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  const stream = canvas.captureStream(30);
  return {
    stream,
    stop: () => {
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((tr) => tr.stop());
    },
  };
}

const ease = (x: number) => 1 - Math.pow(1 - x, 3);

function round(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}
