import { AnimatePresence, motion } from "motion/react";
import type { Zone } from "../lib/types";
import { ALONG, CROSS, isVertical, RADIUS, zoneAnchor } from "../lib/dock";
import { useViewport } from "../hooks/useViewport";

/** Faint glow where the bar would dock, shown only for the zone you're near while dragging. */
export function DockTargets({ near }: { near: Zone | null }) {
  const vp = useViewport();
  return (
    <AnimatePresence>
      {near && (
        <motion.div
          key={near}
          className="dock-target"
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ type: "spring", visualDuration: 0.22, bounce: 0 }}
          style={(() => {
            const a = zoneAnchor(near, vp);
            const w = isVertical(near) ? CROSS : ALONG;
            const h = isVertical(near) ? ALONG : CROSS;
            return { left: a.x - w / 2, top: a.y - h / 2, width: w, height: h, borderRadius: RADIUS };
          })()}
        />
      )}
    </AnimatePresence>
  );
}
