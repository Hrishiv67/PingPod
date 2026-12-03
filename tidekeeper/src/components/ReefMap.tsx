import { memo, useEffect, useMemo, useState } from "react";
import { RESORT } from "../lib/data.ts";

// The reef, drawn like a survey chart: one mark for every thing a guest did.
// Marks fill from the middle of the bed outward, the way shell is laid on a reef.
// Solid hairlines only (no dashed "blueprint" graphics), no illustration.

export interface Mark {
  id: string;
  sqft: number;
  tone: "mine" | "pod" | "guest";
}

const W = 400;
const H = 240;
const CX = 200;
const CY = 136;
const RX = 156;
const RY = 80;

function shape(theta: number): number {
  return 1 + 0.14 * Math.sin(2 * theta + 0.8) + 0.08 * Math.sin(3 * theta + 2.1) + 0.05 * Math.sin(5 * theta + 0.3);
}

function point(theta: number, scale: number): [number, number] {
  const f = shape(theta) * scale;
  return [CX + RX * f * Math.cos(theta), CY + RY * f * Math.sin(theta)];
}

function outline(scale: number): string {
  const pts: string[] = [];
  for (let i = 0; i <= 120; i++) {
    const [x, y] = point((i / 120) * Math.PI * 2, scale);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every place a mark can go, ordered from the middle of the bed outward. */
const SLOTS: [number, number][] = (() => {
  const r = rng(417);
  const out: { x: number; y: number; k: number }[] = [];
  const step = 5.8;
  for (let y = CY - RY * 1.4; y <= CY + RY * 1.4; y += step * 0.88) {
    for (let x = CX - RX * 1.4; x <= CX + RX * 1.4; x += step) {
      const jx = x + (r() - 0.5) * step * 0.9;
      const jy = y + (r() - 0.5) * step * 0.9;
      const dx = (jx - CX) / RX;
      const dy = (jy - CY) / RY;
      const theta = Math.atan2(dy, dx);
      const norm = Math.hypot(dx, dy) / shape(theta);
      if (norm > 0.96) continue;
      out.push({ x: jx, y: jy, k: norm + r() * 0.22 });
    }
  }
  return out.sort((a, b) => a.k - b.k).map((p) => [p.x, p.y]);
})();

export const REEF_CAPACITY = SLOTS.length;

const SHORE =
  "M-10,46 C40,30 78,58 126,44 C170,31 204,22 246,36 C292,50 330,28 372,34 C392,37 404,44 412,46";

interface Props {
  marks: Mark[];
  baseMarks: number;
  tide: number; // 0 low … 1 high
  newestId?: string;
  focusId?: string; // zoom to this mark
  focusLabel?: string; // written beside the focused mark once the camera arrives
  chrome?: boolean; // survey labels, scale bar, north
  className?: string;
  label?: string;
}

const FULL = [0, 0, W, H] as const;
const reducedMotion = () => typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/** 0 → 1 over the camera move into a focused mark (instant with reduced motion). */
function useZoom(focusId?: string): number {
  const [z, setZ] = useState(focusId && !reducedMotion() ? 0 : 1);
  useEffect(() => {
    if (!focusId || reducedMotion()) {
      setZ(1);
      return;
    }
    setZ(0);
    let raf = 0;
    const start = performance.now() + 220;
    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - start) / 1150));
      // ease in-out: a camera, not a bounce
      setZ(t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [focusId]);
  return z;
}

function ReefMapInner({ marks, baseMarks, tide, newestId, focusId, focusLabel, chrome = true, className, label }: Props) {
  const zoom = useZoom(focusId);
  const placed = useMemo(() => {
    const out: { id: string; x: number; y: number; r: number; tone: Mark["tone"] }[] = [];
    marks.forEach((m, i) => {
      const slot = SLOTS[(baseMarks + i) % SLOTS.length];
      const r = 1.25 + Math.min(1.5, Math.sqrt(m.sqft) * 0.85);
      out.push({ id: m.id, x: slot[0], y: slot[1], r: m.tone === "mine" ? r + 0.6 : r, tone: m.tone });
    });
    return out;
  }, [marks, baseMarks]);

  const base = useMemo(() => SLOTS.slice(0, Math.min(baseMarks, SLOTS.length)), [baseMarks]);
  const focus = focusId ? placed.find((p) => p.id === focusId) : undefined;
  // A 2× view: close enough to find your mark, wide enough to see it is part of a reef.
  const target = focus ? [focus.x - 100, focus.y - 60, 200, 120] : FULL;
  const viewBox = target.map((v, i) => (FULL[i] + (v - FULL[i]) * zoom).toFixed(2)).join(" ");
  // Water covers the bed as the tide comes in; at low water the reef stands clear.
  const waterOpacity = 0.15 + tide * 0.55;
  const mine = placed.filter((p) => p.tone === "mine");
  const others = placed.filter((p) => p.tone !== "mine");

  return (
    <svg
      className={`reefmap ${className ?? ""}`}
      viewBox={viewBox}
      role="img"
      aria-label={label ?? `${RESORT.reefName}: ${baseMarks + marks.length} marks, one for each thing a guest did`}
      preserveAspectRatio="xMidYMid meet"
    >
      <rect x={-20} y={-20} width={W + 40} height={H + 40} className="reefmap-water" />
      <path d={`${SHORE} L412,-20 L-10,-20 Z`} className="reefmap-marsh" />
      <path d={SHORE} className="reefmap-shore" />
      <path d={outline(1.24)} className="reefmap-contour" />
      <path d={outline(1.1)} className="reefmap-contour" />
      <path d={outline(1)} className="reefmap-bed" />
      <g className="reefmap-old">
        {base.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={1.35} />
        ))}
      </g>
      <g className="reefmap-marks">
        {others.map((p) =>
          p.id === newestId ? (
            <g key={p.id}>
              <circle cx={p.x} cy={p.y} r={p.r} className="mk-ring mk-ring-ink" />
              <circle cx={p.x} cy={p.y} r={p.r} className={`mk mk-${p.tone} mk-new`} />
            </g>
          ) : (
            <circle key={p.id} cx={p.x} cy={p.y} r={p.r} className={`mk mk-${p.tone}`} />
          ),
        )}
      </g>
      <rect x={-20} y={-20} width={W + 40} height={H + 40} className="reefmap-tide" style={{ opacity: waterOpacity }} />
      <g className="reefmap-mine">
        {mine.map((p) => (
          <g key={p.id}>
            {p.id === newestId && <circle cx={p.x} cy={p.y} r={p.r} className="mk-ring" />}
            <circle cx={p.x} cy={p.y} r={p.r} className={`mk mk-mine${p.id === newestId ? " mk-new" : ""}`} />
          </g>
        ))}
      </g>
      {focus && focusLabel && (
        <g className="reefmap-focus-label" aria-hidden="true">
          <line x1={focus.x + focus.r + 1.5} y1={focus.y} x2={focus.x + focus.r + 9} y2={focus.y - 7} />
          <text x={focus.x + focus.r + 10.5} y={focus.y - 7.5}>
            {focusLabel}
          </text>
        </g>
      )}
      {chrome && !focus && (
        <g className="reefmap-chrome" aria-hidden="true">
          <text x={14} y={20}>SALT MARSH</text>
          <text x={14} y={H - 14}>{RESORT.coords}</text>
          <text x={W - 14} y={H - 14} textAnchor="end">CALIBOGUE SOUND</text>
          <g transform={`translate(${W - 114} 20)`}>
            <line x1={0} y1={0} x2={100} y2={0} />
            <line x1={0} y1={-3} x2={0} y2={3} />
            <line x1={100} y1={-3} x2={100} y2={3} />
            <text x={50} y={12} textAnchor="middle">
              20 FT
            </text>
          </g>
        </g>
      )}
    </svg>
  );
}

export const ReefMap = memo(ReefMapInner);
