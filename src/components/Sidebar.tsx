import { motion } from "motion/react";
import { BOTS, type BotId } from "../data/bots";
import type { Badges } from "../lib/types";
import { BotGlyph, BotIcon } from "./BotIcon";
import { Badge } from "./Badge";
import { springs } from "../lib/springs";

interface Props {
  selected: BotId;
  onSelect: (id: BotId) => void;
  badges: Badges;
  /**
   * The sidebar renders twice with identical layout: "chrome" (everything but the icons,
   * faded with the window as one group) and "icons" (only the shared icons, never faded,
   * so they can fly to and from the bar at full opacity).
   */
  layer: "chrome" | "icons";
}

export function Sidebar({ selected, onSelect, badges, layer }: Props) {
  const icons = layer === "icons";
  return (
    <div className={`sidebar ${icons ? "icons-only" : "chrome-only"}`} aria-hidden={icons || undefined}>
      <div className="sidebar-top">
        <div className="lights">
          <i />
          <i />
          <i />
        </div>
        <div className="sidebar-actions">
          <button className="round-btn" aria-label="Search">
            <svg width="16" height="16" viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
          <button className="round-btn" aria-label="New chat">
            <svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>
      </div>

      <div className="brand">
        <div className="brand-avatar">
          <BotGlyph shape="circle" color="#f4f4f5" />
          <span className="brand-star">
            <svg width="10" height="10" viewBox="0 0 10 10"><path d="m5 .8 1.2 2.6 2.8.3-2.1 1.9.6 2.8L5 7 2.5 8.4l.6-2.8L1 3.7l2.8-.3z" fill="#fff" /></svg>
          </span>
        </div>
        <div className="brand-name">Grok Bot</div>
      </div>

      <div className="bot-list">
        {BOTS.map((bot) => {
          const active = bot.id === selected;
          return (
            <button
              key={bot.id}
              className="bot-row"
              onClick={() => onSelect(bot.id)}
              data-row={icons ? undefined : bot.id}
              tabIndex={icons ? -1 : undefined}
            >
              <motion.span
                className="bot-row-bg"
                initial={false}
                animate={{ backgroundColor: active ? "rgba(255,255,255,0.075)" : "rgba(255,255,255,0)" }}
                transition={springs.snappy}
              />
              {icons ? (
                <BotIcon bot={bot} size={34} layoutId={bot.id} layoutTransition={springs.smooth} probe="side">
                  <Badge badge={badges[bot.id]} botId={bot.id} />
                </BotIcon>
              ) : (
                <span className="bot-icon-slot" />
              )}
              <span className="bot-row-text">
                <b>{bot.name}</b>
                <span>{bot.preview}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="sidebar-footer">
        <span className="me-avatar">MM</span>
        <span className="me-name">Maya Mitchell</span>
        <button className="round-btn small" aria-label="Apps">
          <svg width="14" height="14" viewBox="0 0 14 14"><g fill="none" stroke="currentColor" strokeWidth="1.3"><rect x="1.5" y="1.5" width="4" height="4" rx="1" /><rect x="8.5" y="1.5" width="4" height="4" rx="1" /><rect x="1.5" y="8.5" width="4" height="4" rx="1" /><path d="M10.5 8.5v4M8.5 10.5h4" strokeLinecap="round" /></g></svg>
        </button>
      </div>
    </div>
  );
}
