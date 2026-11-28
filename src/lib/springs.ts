import type { Transition } from "motion/react";

/** One place to tune every spring in the prototype. */
export const springs = {
  /** Hover magnify, card swaps: quick and tight. */
  snappy: { type: "spring", visualDuration: 0.18, bounce: 0.15 },
  /** App <-> bar collapse/expand: soft and continuous. */
  smooth: { type: "spring", visualDuration: 0.42, bounce: 0.14 },
  /** Orientation morph of the bar and icon reflow. */
  morph: { type: "spring", visualDuration: 0.42, bounce: 0.18 },
  /** Badges: overshoot on the way in. */
  badge: { type: "spring", visualDuration: 0.34, bounce: 0.5 },
  /** Dock release: physical, so it can carry the throw velocity. */
  dock: { type: "spring", stiffness: 420, damping: 34, mass: 1 },
} satisfies Record<string, Transition>;

export const fadeOnly: Transition = { duration: 0.2, ease: "easeOut" };
