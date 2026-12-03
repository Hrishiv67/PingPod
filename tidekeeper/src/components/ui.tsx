import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { RESORT } from "../lib/actions.ts";
import { PHOTOS, type PhotoKey } from "../lib/places.ts";

// ------------------------------------------------------------------ icons
// A small drawn set at one weight (1.8px, round ends), sized for where they sit.

export type IconName =
  | "check"
  | "close"
  | "back"
  | "chevron"
  | "share"
  | "info"
  | "tide-up"
  | "tide-down"
  | "external"
  | "today"
  | "reef"
  | "stay"
  | "minus"
  | "plus"
  | "print"
  | "coral"
  | "camera"
  | "bottle"
  | "towel"
  | "sun"
  | "plate"
  | "leaf"
  | "qr"
  | "fish"
  | "turtle"
  | "sparkle"
  | "bag"
  | "sprout"
  | "mask"
  | "ray";

const PATHS: Record<IconName, ReactNode> = {
  // Sun on the horizon line
  today: (
    <>
      <path d="M3.5 17.5h17" />
      <path d="M7.5 17.5a4.5 4.5 0 0 1 9 0" />
      <path d="M12 6.5v2M5.6 9.6l1.3 1.3M18.4 9.6l-1.3 1.3" />
    </>
  ),
  // A mound of marks under a waterline
  reef: (
    <>
      <path d="M3.5 7c2.2-1.4 3.9-1.4 5.7 0s3.5 1.4 5.6 0 3.6-1.4 5.7 0" />
      <circle cx="8" cy="17.5" r="1.4" />
      <circle cx="12" cy="17.5" r="1.4" />
      <circle cx="16" cy="17.5" r="1.4" />
      <circle cx="10" cy="13.6" r="1.4" />
      <circle cx="14" cy="13.6" r="1.4" />
    </>
  ),
  // A room key tag
  stay: (
    <>
      <path d="M8.5 4.5h7l1.5 2.5v12.5H7V7z" />
      <circle cx="12" cy="9" r="1.3" />
      <path d="M10 14h4M10 16.5h4" />
    </>
  ),
  // A staghorn branch
  coral: (
    <>
      <path d="M12 20.5V12" />
      <path d="M12 14.5L8 10.5V6.5" />
      <path d="M12 12.5l4-4V4.5" />
      <path d="M8 10.5L5.5 8.5" />
      <path d="M16 8.5l2.5-1.5" />
      <path d="M9 20.5h6" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.5h3.5L9 6h6l1.5 2.5H20v10H4z" />
      <circle cx="12" cy="13" r="3.2" />
    </>
  ),
  minus: <path d="M6 12h12" />,
  plus: <path d="M6 12h12M12 6v12" />,
  print: (
    <>
      <path d="M7 9V4.5h10V9" />
      <path d="M7 16H4.5V9h15v7H17" />
      <path d="M7 13.5h10v6H7z" />
    </>
  ),
  check: <path d="M4.5 12.5l5 5 10-11" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  chevron: <path d="M9 5l7 7-7 7" />,
  share: (
    <>
      <path d="M12 15V4" />
      <path d="M7.5 8.5L12 4l4.5 4.5" />
      <path d="M5 13v6h14v-6" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5" />
      <path d="M12 7.6v.2" />
    </>
  ),
  bottle: (
    <>
      <path d="M10 3.5h4M10.5 3.5v3L9 8.5V20.5h6V8.5l-1.5-2v-3" />
      <path d="M9 12.5h6" />
    </>
  ),
  towel: (
    <>
      <path d="M3.5 6h17" />
      <path d="M6.5 6v13h11V6" />
      <path d="M6.5 15.5h11" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="3.6" />
      <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M6 18l1.4-1.4M16.6 7.4L18 6" />
    </>
  ),
  plate: (
    <>
      <circle cx="14" cy="12.5" r="6.5" />
      <circle cx="14" cy="12.5" r="3.4" />
      <path d="M3.5 4.5v4a1.5 1.5 0 0 0 3 0v-4M5 10v9.5" />
    </>
  ),
  leaf: (
    <>
      <path d="M5 19.5C5 11 10 5.5 19.5 4.5 19 13.5 13.5 19.5 5 19.5z" />
      <path d="M5 19.5l7.5-7.5" />
    </>
  ),
  qr: (
    <>
      <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
      <path d="M8.5 8.5h3v3h-3zM14 10h1.5M12.5 14h3v1.5M8.5 15h1.5" />
    </>
  ),
  fish: (
    <>
      <path d="M3.5 12c3-4.5 9-6 13.5-2l3.5-3v10l-3.5-3c-4.5 4-10.5 2.5-13.5-2z" />
      <circle cx="8" cy="11.2" r="0.6" />
    </>
  ),
  turtle: (
    <>
      <ellipse cx="12" cy="12.5" rx="5" ry="6" />
      <path d="M12 6.5V4.5" />
      <path d="M7.5 9L4.5 7M16.5 9l3-2M7.5 16l-3 2M16.5 16l3 2" />
      <path d="M9.5 10.5h5M9.5 14.5h5M12 10.5v4" />
    </>
  ),
  sparkle: <path d="M12 3.5l1.9 6.6 6.6 1.9-6.6 1.9-1.9 6.6-1.9-6.6-6.6-1.9 6.6-1.9z" />,
  bag: (
    <>
      <path d="M5 8.5h14l-1 11.5H6z" />
      <path d="M9 10.5V7a3 3 0 0 1 6 0v3.5" />
    </>
  ),
  sprout: (
    <>
      <path d="M12 20.5v-9" />
      <path d="M12 13.5c0-4-2.5-6-7-6 0 4 2.5 6 7 6zM12 11.5c0-3.5 2.2-5.5 6.5-5.5 0 3.5-2.2 5.5-6.5 5.5z" />
      <path d="M7 20.5h10" />
    </>
  ),
  mask: (
    <>
      <path d="M3.5 9.5h17v4.5a2.5 2.5 0 0 1-2.5 2.5h-3l-1.5-2h-3l-1.5 2H6a2.5 2.5 0 0 1-2.5-2.5z" />
      <path d="M20.5 11.5V5" />
    </>
  ),
  ray: (
    <>
      <path d="M12 6.5c2.6 2.3 5.4 3.4 8.5 3.8-3 1.2-6 3-8.5 5.7-2.5-2.7-5.5-4.5-8.5-5.7 3.1-.4 5.9-1.5 8.5-3.8z" />
      <path d="M12 16v4.5" />
    </>
  ),
  "tide-up": <path d="M12 19V6M6.5 11.5L12 6l5.5 5.5" />,
  "tide-down": <path d="M12 5v13M6.5 12.5L12 18l5.5-5.5" />,
  external: (
    <>
      <path d="M13 5h6v6" />
      <path d="M19 5l-8 8" />
      <path d="M17 13.5V19H5V7h5.5" />
    </>
  ),
};

export function Icon({ name, size = 20, title }: { name: IconName; size?: number; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      className="icon"
    >
      {title && <title>{title}</title>}
      {PATHS[name]}
    </svg>
  );
}

// ------------------------------------------------------------------ buttons

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: "primary" | "secondary" | "quiet" | "tone";
  wide?: boolean;
};

/** primary: the screen's main action · tone: wears its card's reef colour (--tone) */
export function Button({ kind = "primary", wide, className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={`btn btn-${kind}${wide ? " btn-wide" : ""}${className ? ` ${className}` : ""}`} {...rest} />;
}

export function Eyebrow({ children, as: Tag = "p" }: { children: ReactNode; as?: "p" | "h2" | "h3" | "span" }) {
  return <Tag className="eyebrow">{children}</Tag>;
}

// ------------------------------------------------------------------ brand

/** Brand lockup: Six Senses, the resort under it, and who the screen is for. */
export function Wordmark({ role, invert }: { role?: string; invert?: boolean }) {
  return (
    <div className={`wordmark${invert ? " wordmark-invert" : ""}`}>
      <span className="wordmark-brand">{RESORT.brand}</span>
      <span className="wordmark-place">
        {RESORT.property} · {RESORT.place}
      </span>
      {role && <span className="wordmark-program">{role}</span>}
    </div>
  );
}

// ------------------------------------------------------------------ photography

export function Photo({
  name,
  className,
  credit = "corner",
  eager,
}: {
  name: PhotoKey;
  className?: string;
  credit?: "corner" | "none";
  eager?: boolean;
}) {
  const p = PHOTOS[name];
  return (
    <figure className={`photo${className ? ` ${className}` : ""}`}>
      <img src={p.src} alt={p.alt} loading={eager ? "eager" : "lazy"} decoding="async" />
      {credit === "corner" && (
        <figcaption className="photo-credit">
          {p.place} · {p.credit}
        </figcaption>
      )}
    </figure>
  );
}

// ------------------------------------------------------------------ count-up

export const reduced = () =>
  typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/** Animates a number from its previous value (used on totals that just changed). */
export function CountUp({ value, format, duration = 700 }: { value: number; format: (n: number) => string; duration?: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reduced() || from.current === value) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(a + (value - a) * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value, duration]);
  return <span className="num">{format(shown)}</span>;
}

// ------------------------------------------------------------------ bottom sheet

/** The one surface with a shadow. Esc and the scrim close it; focus moves in and back. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  label,
  tall,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  label?: string;
  children: ReactNode;
  tall?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [mounted, setMounted] = useState(open);
  const [leaving, setLeaving] = useState(false);
  // Callers pass inline closures; keep the latest without re-running the focus effect.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (open) {
      setMounted(true);
      setLeaving(false);
    } else if (mounted) {
      setLeaving(true);
      const t = window.setTimeout(() => {
        setMounted(false);
        setLeaving(false);
      }, reduced() ? 0 : 260);
      return () => window.clearTimeout(t);
    }
  }, [open, mounted]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => ref.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previous?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!mounted) return null;
  // Portalled to <body> so no screen's stacking context (or the tab bar) can sit over it.
  return createPortal(
    <div className={`sheet-layer${leaving ? " is-leaving" : ""}`}>
      <div className="sheet-scrim" onClick={onClose} aria-hidden="true" />
      <div
        className={`sheet${tall ? " sheet-tall" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : label}
        tabIndex={-1}
        ref={ref}
      >
        <div className="sheet-head">
          {title ? (
            <h2 id={titleId} className="sheet-title">
              {title}
            </h2>
          ) : (
            <span />
          )}
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" size={22} />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Disclosure() {
  return <p className="disclosure">{RESORT.disclosure}</p>;
}
