/**
 * The studio (/studio) films the whole demo on one computer: the guest's phone, the
 * reef team's laptop and the lobby screen side by side, each in its own frame (?embed).
 * It runs on this browser alone, never the shared live demo, so a take can't be spoiled
 * by anyone else and nothing waits on the network. Its saved state lives under keys of
 * its own, so filming never disturbs the ordinary demo in the same browser.
 */
const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;

type Embed = "phone" | "laptop" | "tv";
const asEmbed = (e: string | null | undefined): Embed | null => (e === "phone" || e === "laptop" || e === "tv" ? e : null);
/**
 * A frame remembers what it is in its own window name: that survives a reload and every
 * navigation inside the frame, and (unlike sessionStorage, which a tab's frames share)
 * belongs to this frame alone.
 */
const NAME = "tk-embed:";

/** which frame of the studio this page is, if any */
export const embed: Embed | null = (() => {
  if (typeof window === "undefined") return null;
  const fromUrl = asEmbed(params?.get("embed"));
  let framed = false;
  try {
    framed = window.parent !== window;
  } catch {
    framed = true;
  }
  if (!framed) return fromUrl;
  const kept = window.name.startsWith(NAME) ? asEmbed(window.name.slice(NAME.length)) : null;
  const e = fromUrl ?? kept;
  if (e) window.name = NAME + e;
  return e;
})();

export const inStudio = typeof window !== "undefined" && (window.location.pathname.replace(/\/+$/, "") === "/studio" || embed !== null);

/** a storage key, kept apart in the studio */
export const keyed = (key: string) => (inStudio ? `${key}:studio` : key);

/** a link inside a studio frame keeps the frame's ?embed, so a reload there stays in the studio */
export function withEmbed(to: string): string {
  if (!embed || typeof window === "undefined") return to;
  const u = new URL(to, window.location.origin);
  if (u.origin !== window.location.origin) return to;
  u.searchParams.set("embed", embed);
  return u.pathname + u.search + u.hash;
}
