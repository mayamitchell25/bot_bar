import { AnimatePresence, motion, useReducedMotion, type Variants } from "motion/react";
import type { BotId } from "../data/bots";
import type { BadgeState, ClearMode } from "../lib/types";
import { springs } from "../lib/springs";

/** How each bot's badge should leave next time it is cleared (set just before clearing). */
export const clearModes: Partial<Record<BotId, ClearMode>> = {};

const FRESH_MS = 700;

const variants: Variants = {
  exit: (mode: ClearMode) =>
    mode === "fade"
      ? { opacity: 0, transition: { duration: 0.28, ease: "easeOut" } }
      : { scale: 0, opacity: 0, transition: { ...springs.snappy, opacity: { duration: 0.16, delay: 0.06 } } },
};

export function Badge({ badge, botId }: { badge?: BadgeState; botId?: BotId; size?: number }) {
  const reduced = useReducedMotion();
  const mode: ClearMode = (botId && clearModes[botId]) || "shrink";
  return (
    <AnimatePresence custom={reduced ? "fade" : mode}>
      {badge && <BadgeMark key={`${badge.kind}-${badge.at}`} badge={badge} reduced={!!reduced} />}
    </AnimatePresence>
  );
}

function BadgeMark({ badge, reduced }: { badge: BadgeState; reduced: boolean }) {
  const fresh = performance.now() - badge.at < FRESH_MS;
  const isDot = badge.kind === "approval";
  const color = isDot ? "var(--blue)" : "var(--green)";
  return (
    <motion.span
      className={`badge ${isDot ? "dot" : "check"}`}
      data-probe={`badge:${badge.kind}`}
      variants={variants}
      initial={fresh ? (reduced ? { opacity: 0 } : { scale: 0 }) : false}
      animate={{ scale: 1, opacity: 1 }}
      exit="exit"
      transition={reduced ? { duration: 0.2 } : springs.badge}
      style={{ backgroundColor: color }}
    >
      {!isDot && (
        <svg viewBox="0 0 12 12" width="100%" height="100%">
          <path d="M3.2 6.3 5.1 8.1 8.9 4.2" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {fresh && !reduced && (
        <motion.span
          className="badge-pulse"
          style={{ borderColor: color }}
          initial={{ scale: 1, opacity: 0.75 }}
          animate={{ scale: 2.6, opacity: 0 }}
          transition={{ duration: 0.9, ease: [0.2, 0.7, 0.3, 1], delay: 0.08 }}
        />
      )}
    </motion.span>
  );
}
