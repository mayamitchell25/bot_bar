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
  /** Where the window collapses to / grows from (the bar). */
  origin: Point;
  /** Grow out of the bar on mount (false on first load). */
  enter: boolean;
}

const COLLAPSED_SCALE = 0.42;

/**
 * The window never fades as a whole: its chrome fades while the sidebar icons stay
 * opaque, so they can fly to/from the bar as shared layout elements.
 */
export function AppWindow({ selected, onSelect, badges, conciergeConfirmed, origin, enter }: Props) {
  const [isPresent, safeToRemove] = usePresence();
  const reduced = useReducedMotion();
  const vp = useViewport();
  const rect = windowRect(vp.w, vp.h);

  const startCollapsed = enter;
  const scale = useMotionValue(startCollapsed && !reduced ? COLLAPSED_SCALE : 1);
  const fade = useMotionValue(startCollapsed ? 0 : 1);

  // Scale around the bar, so the window visibly shrinks into / grows out of it.
  const { originX, originY } = useMemo(() => {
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
      style={{ ...rect, scale, originX, originY, pointerEvents: isPresent ? "auto" : "none" }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* One group fade for all chrome: no double-exposed layers mid-transition. */}
      <motion.div className="app-window-fade" style={{ opacity: fade }} data-probe="window">
        <div className="app-window-bg">
          <div className="app-window-sidebar-bg" />
        </div>
        <Sidebar selected={selected} onSelect={onSelect} badges={badges} layer="chrome" />
        <div className="app-window-main">
          <ChatPane selected={selected} conciergeConfirmed={conciergeConfirmed} />
        </div>
        {/* Reduced motion: no flight, so the icons simply fade with the window. */}
        {reduced && <Sidebar selected={selected} onSelect={onSelect} badges={badges} layer="icons" />}
      </motion.div>
      {!reduced && <Sidebar selected={selected} onSelect={onSelect} badges={badges} layer="icons" />}
    </motion.div>
  );
}
