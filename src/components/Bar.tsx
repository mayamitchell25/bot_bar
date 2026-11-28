import { motion, usePresence, type MotionValue } from "motion/react";
import { useEffect } from "react";
import { BOTS, type BotId } from "../data/bots";
import type { Badges, Zone } from "../lib/types";
import { isVertical, RADIUS } from "../lib/dock";
import { springs } from "../lib/springs";
import { BarIcon } from "./BarIcon";

interface Props {
  zone: Zone;
  x: MotionValue<number>;
  y: MotionValue<number>;
  badges: Badges;
  /** Changes whenever a new badge arrives: drives a brief edge glow. */
  glowKey: number;
  onOpen: (id: BotId, index: number) => void;
}

/**
 * Layers: an anchor (0x0, positioned at the bar centre with x/y) > a flex row/column of
 * icons. The glass is a sibling layer behind the icons, so it can fade in/out on its own
 * while the icons (shared with the sidebar) fly in at full opacity.
 */
export function Bar({ zone, x, y, badges, glowKey, onOpen }: Props) {
  const vertical = isVertical(zone);
  const [isPresent, safeToRemove] = usePresence();

  useEffect(() => {
    if (!isPresent) {
      const t = setTimeout(() => safeToRemove?.(), 380);
      return () => clearTimeout(t);
    }
  }, [isPresent, safeToRemove]);

  return (
    <motion.div className="bar-anchor" style={{ x, y, pointerEvents: isPresent ? "auto" : "none" }}>
      <div className={`bar ${vertical ? "v" : "h"}`} data-zone={zone}>
        <motion.div
          className="bar-glass"
          data-probe="bar"
          layout
          style={{ borderRadius: RADIUS }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={isPresent ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.8 }}
          transition={{ layout: springs.morph, default: springs.smooth, opacity: { duration: 0.24, ease: "easeOut" } }}
        />
        {/* A 1px brighter edge for ~600ms when something new arrives: peripheral-vision cue. */}
        <motion.div
          key={glowKey}
          className="bar-glow"
          layout
          style={{ borderRadius: RADIUS }}
          initial={{ opacity: 0 }}
          animate={glowKey ? { opacity: [0, 1, 0] } : { opacity: 0 }}
          transition={{ opacity: { duration: 0.65, times: [0, 0.22, 1], ease: "easeOut" }, layout: springs.morph }}
        />
        <motion.div
          className="bar-grip"
          layout
          initial={{ opacity: 0 }}
          animate={{ opacity: isPresent ? 1 : 0 }}
          transition={{ layout: springs.morph, opacity: { duration: 0.2 } }}
          style={{ borderRadius: 2 }}
        />
        {BOTS.map((bot, i) => (
          <BarIcon
            key={bot.id}
            bot={bot}
            badge={badges[bot.id]}
            vertical={vertical}
            hoverDistance={null}
            layoutDelay={0}
            onPointerEnter={() => {}}
            onPointerLeave={() => {}}
            onClick={() => onOpen(bot.id, i)}
          />
        ))}
      </div>
    </motion.div>
  );
}
