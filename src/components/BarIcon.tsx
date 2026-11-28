import { motion } from "motion/react";
import type { Bot } from "../data/bots";
import type { BadgeState } from "../lib/types";
import { springs } from "../lib/springs";
import { BotIcon } from "./BotIcon";
import { Badge } from "./Badge";

interface Props {
  bot: Bot;
  badge?: BadgeState;
  vertical: boolean;
  /** 0 = hovered, 1 = neighbour, otherwise rest. Signed: which side of the hovered icon we're on. */
  hoverDistance: number | null;
  /** Delay for this icon's reflow when the bar changes orientation. */
  layoutDelay: number;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onClick: () => void;
}

export function BarIcon({ bot, badge, vertical, hoverDistance, layoutDelay, onPointerEnter, onPointerLeave, onClick }: Props) {
  // Dock-like magnify: the hovered icon grows, its neighbours grow a little and nudge away.
  let scale = 1;
  let nudge = 0;
  if (hoverDistance !== null) {
    const d = Math.abs(hoverDistance);
    if (d === 0) scale = 1.15;
    else if (d === 1) {
      scale = 1.05;
      nudge = Math.sign(hoverDistance) * 2.5;
    } else if (d === 2) nudge = Math.sign(hoverDistance) * 1;
  }
  return (
    <button
      className="bar-icon"
      data-bot={bot.id}
      aria-label={`Open ${bot.name}`}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onClick={onClick}
    >
      <motion.span
        className="bar-icon-mag"
        initial={false}
        animate={{ scale, x: vertical ? 0 : nudge, y: vertical ? nudge : 0 }}
        transition={springs.snappy}
      >
        <BotIcon bot={bot} size={28} layoutId={bot.id} layoutTransition={{ ...springs.morph, delay: layoutDelay }} probe="bar">
          <Badge badge={badge} botId={bot.id} />
        </BotIcon>
      </motion.span>
    </button>
  );
}
