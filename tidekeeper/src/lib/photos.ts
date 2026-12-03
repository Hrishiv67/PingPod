// Proof photos. A guest's photo is shrunk on the phone to about 480 px and kept under its
// own storage key, so the shared demo state stays small and every tab can still show it.
// A live build would upload the same small JPEG to storage and keep only its id.

const PREFIX = "tidekeeper-photo-";
const INDEX = "tidekeeper-photos";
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

/** Where to show a photo from: a kept data URL, or a sample shipped with the app. */
export function photoSrc(id: string | undefined): string | null {
  if (!id) return null;
  if (id.startsWith("sample:")) return `/proofs/${id.slice(7)}.jpg`;
  const s = storage();
  if (!s) return memory.get(id) ?? null;
  try {
    return s.getItem(PREFIX + id);
  } catch {
    return null;
  }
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
