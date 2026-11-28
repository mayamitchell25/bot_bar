import { AnimatePresence, motion } from "motion/react";
import { botById, type BotId } from "../data/bots";
import { BotGlyph } from "./BotIcon";
import { Lantern } from "./Lantern";

export function ChatPane({ selected, conciergeConfirmed }: { selected: BotId; conciergeConfirmed: boolean }) {
  const bot = botById(selected);
  const messages =
    bot.id === "concierge" && conciergeConfirmed
      ? [...bot.messages, { from: "bot" as const, text: "Confirmed. Table for 2 at Union Larder, 7:30 tonight. It's on your calendar." }]
      : bot.messages;

  return (
    <div className="chat" style={{ ["--accent" as string]: bot.color }}>
      <div className="chat-header">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={bot.id}
            className="chat-title"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: "spring", visualDuration: 0.2, bounce: 0 }}
          >
            <span className="chat-title-icon">
              <BotGlyph shape={bot.shape} color={bot.color} />
            </span>
            {bot.name}
          </motion.div>
        </AnimatePresence>
        <div className="private-pill">
          <svg width="11" height="13" viewBox="0 0 10 12"><rect x="1" y="5" width="8" height="6.5" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.2" /><path d="M3 5V3.5a2 2 0 0 1 4 0V5" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
          Private
        </div>
      </div>

      <div className="chat-scroll">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={bot.id}
            className="chat-thread"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ type: "spring", visualDuration: 0.24, bounce: 0 }}
          >
            <div className="chat-time">{bot.time}</div>
            {messages.map((m, i) =>
              m.from === "divider" ? (
                <div key={i} className="chat-divider">
                  <span>{m.text}</span>
                </div>
              ) : (
                <div key={i} className={`bubble ${m.from}`}>
                  {m.text}
                </div>
              ),
            )}
            {bot.attachments && (
              <div className="attachments">
                {bot.attachments.map((name, i) => (
                  <figure key={name} className="attachment">
                    <div className="attachment-img" data-probe={`mockup:${name}`}>
                      <Lantern variant={i === 0 ? "pleated" : "ribbed"} />
                    </div>
                    <figcaption>{name}</figcaption>
                  </figure>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="composer">
        <span className="composer-plus">
          <svg width="14" height="14" viewBox="0 0 14 14"><path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </span>
        <span className="composer-placeholder">Message {bot.name}</span>
        <svg className="composer-mic" width="16" height="16" viewBox="0 0 16 16"><rect x="5.5" y="1.5" width="5" height="9" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M3 8a5 5 0 0 0 10 0M8 13v2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
        <motion.span className="composer-send" animate={{ backgroundColor: bot.color }} transition={{ duration: 0.25 }}>
          <svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 6.5v3M5.5 4v8M8 2.5v11M10.5 4.5v7M13 6.5v3" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </motion.span>
      </div>
    </div>
  );
}
