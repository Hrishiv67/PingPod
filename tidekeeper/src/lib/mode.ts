/**
 * The studio (/studio) films the whole demo on one computer: the guest's phone, the
 * reef team's laptop and the lobby screen side by side, each in its own frame (?embed).
 * It runs on this browser alone, never the shared live demo, so a take can't be spoiled
 * by anyone else and nothing waits on the network. Its saved state lives under keys of
 * its own, so filming never disturbs the ordinary demo in the same browser.
 */
const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;

/** which frame of the studio this page is, if any */
export const embed: "phone" | "laptop" | "tv" | null = (() => {
  const e = params?.get("embed");
  return e === "phone" || e === "laptop" || e === "tv" ? e : null;
})();

export const inStudio = typeof window !== "undefined" && (window.location.pathname.replace(/\/+$/, "") === "/studio" || embed !== null);

/** a storage key, kept apart in the studio */
export const keyed = (key: string) => (inStudio ? `${key}:studio` : key);
