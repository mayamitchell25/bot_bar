import { animate, motion, useMotionValue, usePresence, useReducedMotion } from "motion/react";
import { useEffect, useMemo } from "react";
import type { BotId } from "../data/bots";
import type { Badges, Point } from "../lib/types";
import { springs } from "../lib/springs";
import { useViewport, windowRect } from "../hooks/useViewport";
import { Sidebar } from "./Sidebar";
import { ChatPane } from "./ChatPane";

interface Props {
  selected: BotId;
  onSelect: (id: BotId) => void;
  badges: Badges;
  conciergeConfirmed: boolean;
  /** Where the window collapses to / grows from (the bar). null = first load, no entrance. */
  origin: Point | null;
}

const COLLAPSED_SCALE = 0.42;

/**
 * The window never fades as a whole: its chrome fades while the sidebar icons stay
 * opaque, so they can fly to/from the bar as shared layout elements.
 */
export function AppWindow({ selected, onSelect, badges, conciergeConfirmed, origin }: Props) {
  const [isPresent, safeToRemove] = usePresence();
  const reduced = useReducedMotion();
  const vp = useViewport();
  const rect = windowRect(vp.w, vp.h);

  const startCollapsed = origin !== null;
  const scale = useMotionValue(startCollapsed && !reduced ? COLLAPSED_SCALE : 1);
  const fade = useMotionValue(startCollapsed ? 0 : 1);

  // Scale around the bar, so the window visibly shrinks into / grows out of it.
  const { originX, originY } = useMemo(() => {
    if (!origin) return { originX: 0.5, originY: 0.5 };
    return {
      originX: (origin.x - rect.left) / rect.width,
      originY: (origin.y - rect.top) / rect.height,
    };
  }, [origin, rect.left, rect.top, rect.width, rect.height]);

  useEffect(() => {
    if (isPresent) {
      if (!reduced) animate(scale, 1, springs.smooth);
      animate(fade, 1, { duration: reduced ? 0.2 : 0.26, ease: [0.2, 0.6, 0.35, 1] });
    } else {
      const anims = [animate(fade, 0, { duration: reduced ? 0.2 : 0.24, ease: [0.4, 0, 0.8, 0.6] })];
      if (!reduced) anims.push(animate(scale, COLLAPSED_SCALE, springs.smooth));
      Promise.all(anims).then(() => safeToRemove?.());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPresent]);

  return (
    <motion.div
      className="app-window"
      data-probe="window"
      style={{ ...rect, scale, originX, originY, pointerEvents: isPresent ? "auto" : "none" }}
      onClick={(e) => e.stopPropagation()}
    >
      <motion.div className="app-window-bg" style={{ opacity: fade }}>
        <div className="app-window-sidebar-bg" />
      </motion.div>
      <Sidebar selected={selected} onSelect={onSelect} badges={badges} fade={fade} />
      <motion.div className="app-window-main" style={{ opacity: fade }}>
        <ChatPane selected={selected} conciergeConfirmed={conciergeConfirmed} />
      </motion.div>
    </motion.div>
  );
}
