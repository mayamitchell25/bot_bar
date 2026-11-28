import { BOTS } from "../data/bots";
import { MENUBAR_H } from "../hooks/useViewport";
import type { Point, Zone } from "./types";

export const ICON = 28;
export const GAP = 8;
export const PAD = 6;
/** Grab handle at the leading end of the bar. */
export const GRIP = 10;
export const N = BOTS.length;
/** Length along the bar's main axis. */
export const ALONG = PAD * 2 + GRIP + GAP + N * ICON + (N - 1) * GAP;
/** Thickness across the bar. */
export const CROSS = ICON + PAD * 2;
export const RADIUS = CROSS / 2;
const EDGE = 14;

export const ZONES: Zone[] = ["right", "bottom", "left", "top"];
export const isVertical = (z: Zone) => z === "left" || z === "right";

export function zoneAnchor(z: Zone, vp: { w: number; h: number }): Point {
  const midY = (MENUBAR_H + vp.h) / 2;
  switch (z) {
    case "right":
      return { x: vp.w - EDGE - CROSS / 2, y: midY };
    case "left":
      return { x: EDGE + CROSS / 2, y: midY };
    case "bottom":
      return { x: vp.w / 2, y: vp.h - EDGE - CROSS / 2 };
    case "top":
      return { x: vp.w / 2, y: MENUBAR_H + EDGE + CROSS / 2 };
  }
}

/** Offset of icon i's centre from the bar centre, along the main axis. */
export const iconOffset = (i: number) => -ALONG / 2 + PAD + GRIP + GAP + i * (ICON + GAP) + ICON / 2;

export function iconCenter(z: Zone, barCenter: Point, i: number): Point {
  const o = iconOffset(i);
  return isVertical(z) ? { x: barCenter.x, y: barCenter.y + o } : { x: barCenter.x + o, y: barCenter.y };
}

/** Nearest zone to where a throw would land (position + velocity projection). */
export function nearestZone(p: Point, v: Point, vp: { w: number; h: number }): Zone {
  const proj = { x: p.x + v.x * 0.12, y: p.y + v.y * 0.12 };
  let best: Zone = "right";
  let bestD = Infinity;
  for (const z of ZONES) {
    const a = zoneAnchor(z, vp);
    // Edges are long, so weigh the distance to the edge more than the distance along it.
    const d = isVertical(z)
      ? Math.abs(proj.x - a.x) * 1 + Math.abs(proj.y - a.y) * 0.35
      : Math.abs(proj.y - a.y) * 1 + Math.abs(proj.x - a.x) * 0.35;
    if (d < bestD) {
      bestD = d;
      best = z;
    }
  }
  return best;
}

/** Distance from p to the zone anchor, for the "you're near a dock" glow. */
export function zoneDistance(z: Zone, p: Point, vp: { w: number; h: number }) {
  const a = zoneAnchor(z, vp);
  return Math.hypot(p.x - a.x, p.y - a.y);
}
