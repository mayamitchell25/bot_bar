import type { BotId } from "../data/bots";

export type BadgeKind = "approval" | "ready";
export interface BadgeState {
  kind: BadgeKind;
  /** performance.now() when it arrived; only fresh badges animate in. */
  at: number;
}
export type Badges = Partial<Record<BotId, BadgeState>>;
export type ClearMode = "shrink" | "fade";

export type Zone = "left" | "right" | "top" | "bottom";
export interface Point {
  x: number;
  y: number;
}
