// Proof photos. A guest's photo is shrunk on the phone to about 480 px and kept under its
// own storage key, so the shared demo state stays small and every tab can still show it.
// With live sync on, the same small JPEG is uploaded so the other screens can show it.

import { sharedPhotoUrl } from "./sync.ts";
import { keyed } from "./mode.ts";

const PREFIX = keyed("tidekeeper-photo") + "-";
const INDEX = keyed("tidekeeper-photos");
export const MAX_SIDE = 480;
export const MAX_PHOTOS = 40;
/** a 480 px JPEG is 20–60 KB; anything far bigger isn't one of ours */
export const MAX_BYTES = 200_000;

const memory = new Map<string, string>();
let memoryIndex: string[] = [];

function storage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function readIndex(): string[] {
  const s = storage();
  if (!s) return memoryIndex;
  try {
    const list = JSON.parse(s.getItem(INDEX) ?? "[]");
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeIndex(list: string[]) {
  memoryIndex = list;
  try {
    storage()?.setItem(INDEX, JSON.stringify(list));
  } catch {
    // keep the in-memory copy
  }
}

/** The size to draw a w×h image at so its longest side is at most `max`. */
export function fitWithin(w: number, h: number, max = MAX_SIDE): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h, 1));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/**
 * Keep a photo (a JPEG data URL). Oldest photos make room when there are too many or
 * the browser's storage is full. Returns false if it can't be kept at all.
 */
export function keepPhoto(id: string, dataUrl: string): boolean {
  if (!dataUrl.startsWith("data:image/") || dataUrl.length > MAX_BYTES) return false;
  let list = readIndex().filter((x) => x !== id);
  while (list.length >= MAX_PHOTOS) dropPhoto(list.shift()!, false);
  const s = storage();
  if (s) {
    for (;;) {
      try {
        s.setItem(PREFIX + id, dataUrl);
        break;
      } catch {
        // full: drop the oldest and try again
        if (!list.length) return false;
        dropPhoto(list.shift()!, false);
      }
    }
  } else memory.set(id, dataUrl);
  list = [...list, id];
  writeIndex(list);
  return true;
}

/**
 * Where to show a photo from: a sample shipped with the app, the copy kept on this phone,
 * or (on the other screens, with live sync) the copy uploaded to the shared bucket.
 */
export function photoSrc(id: string | undefined): string | null {
  if (!id) return null;
  if (id.startsWith("sample:")) return `/proofs/${id.slice(7)}.jpg`;
  const s = storage();
  let local: string | null = null;
  if (!s) local = memory.get(id) ?? null;
  else {
    try {
      local = s.getItem(PREFIX + id);
    } catch {
      local = null;
    }
  }
  return local ?? sharedPhotoUrl(id);
}

function dropPhoto(id: string, updateIndex = true) {
  memory.delete(id);
  try {
    storage()?.removeItem(PREFIX + id);
  } catch {
    // ignore
  }
  if (updateIndex) writeIndex(readIndex().filter((x) => x !== id));
}

export const deletePhoto = (id: string) => dropPhoto(id);

export function clearPhotos() {
  for (const id of readIndex()) dropPhoto(id, false);
  writeIndex([]);
}

export const photoCount = () => readIndex().length;

/** Shrink a camera photo to a small JPEG data URL (browser only). */
export async function shrinkPhoto(file: Blob, max = MAX_SIDE, quality = 0.74): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const { w, h } = fitWithin(bitmap.width, bitmap.height, max);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  let out = canvas.toDataURL("image/jpeg", quality);
  // a very detailed photo can still come out large: try once more, softer
  if (out.length > MAX_BYTES) out = canvas.toDataURL("image/jpeg", 0.55);
  return out;
}

// ------------------------------------------------------------------ checks on the phone
// Before a photo goes to the reef team, the phone looks at it: is there enough light to
// see anything, is it sharp, and is it a photo someone has sent before. No AI, no
// network: a few sums over a small grey copy of the picture.

/** Below this average brightness (0–255) a photo is too dark to judge. */
export const DARK = 38;
/** Below this edge strength a photo is too blurry (or blank) to judge. */
export const BLURRY = 7;
/** Hashes this close (bits out of 64) are the same photo. */
export const SAME = 6;

/** Average brightness of a grey image (0–255). */
export const meanLuma = (gray: ArrayLike<number>) => {
  let t = 0;
  for (let i = 0; i < gray.length; i++) t += gray[i];
  return gray.length ? t / gray.length : 0;
};

/** How sharp a grey image is: the variance of its Laplacian (edges). */
export function sharpness(gray: ArrayLike<number>, w: number, h: number) {
  let n = 0, sum = 0, sq = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = gray[i - w] + gray[i + w] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      sum += v;
      sq += v * v;
      n++;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  return sq / n - mean * mean;
}

/**
 * A 64-bit difference hash as 16 hex digits: the image squeezed to 9×8, each bit saying
 * whether a cell is brighter than the one to its right. Re-saved, resized or lightly
 * edited copies of a photo come out within a few bits of each other.
 */
export function dHash(gray: ArrayLike<number>, w: number, h: number) {
  const cells: number[] = [];
  for (let cy = 0; cy < 8; cy++) {
    for (let cx = 0; cx < 9; cx++) {
      const x0 = Math.floor((cx * w) / 9), x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * w) / 9));
      const y0 = Math.floor((cy * h) / 8), y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * h) / 8));
      let t = 0, k = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        t += gray[y * w + x];
        k++;
      }
      cells.push(t / k);
    }
  }
  let hex = "";
  for (let row = 0; row < 8; row++) {
    let byte = 0;
    for (let c = 0; c < 8; c++) byte = (byte << 1) | (cells[row * 9 + c] > cells[row * 9 + c + 1] ? 1 : 0);
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

/** How many bits two hashes differ by. */
export function hamming(a: string, b: string) {
  let d = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 2) {
    let x = parseInt(a.slice(i, i + 2), 16) ^ parseInt(b.slice(i, i + 2), 16);
    while (x) {
      d += x & 1;
      x >>= 1;
    }
  }
  return d;
}

export type PhotoVerdict = { ok: true; hash: string } | { ok: false; hash: string; reason: string };

/** The three checks on a grey image, against the hashes of photos already sent. */
export function judge(gray: ArrayLike<number>, w: number, h: number, earlier: string[]): PhotoVerdict {
  const hash = dHash(gray, w, h);
  if (meanLuma(gray) < DARK) return { ok: false, hash, reason: "Too dark to see. Try again in the light." };
  if (sharpness(gray, w, h) < BLURRY) return { ok: false, hash, reason: "That one's blurry. Hold still and try again." };
  if (earlier.some((e) => hamming(e, hash) <= SAME)) return { ok: false, hash, reason: "This photo has been sent before. Take a new one." };
  return { ok: true, hash };
}

/** Check a shrunk photo (a JPEG data URL) on the phone (browser only). */
export async function checkPhoto(dataUrl: string, earlier: string[]): Promise<PhotoVerdict> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const { w, h } = fitWithin(img.naturalWidth, img.naturalHeight, 200);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Float32Array(w * h);
  for (let i = 0; i < gray.length; i++) gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  return judge(gray, w, h, earlier);
}
