import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { BOTS, botById, type BotId } from "../data/bots";
import type { BadgeState, Zone } from "../lib/types";
import { CROSS, iconOffset } from "../lib/dock";
import { springs } from "../lib/springs";
import { useMeasuredHeight } from "../hooks/useMeasuredHeight";
import { BotGlyph } from "./BotIcon";

const GAP = 12;

interface Props {
  botId: BotId | null;
  zone: Zone;
  badge?: BadgeState;
  conciergeConfirmed: boolean;
  onApprove: () => void;
  onDismiss: () => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}

/** Where the card's anchor point sits relative to the bar centre, for icon i. */
function slotFor(zone: Zone, i: number) {
  const o = iconOffset(i);
  const d = CROSS / 2 + GAP;
  switch (zone) {
    case "right":
      return { x: -d, y: o };
    case "left":
      return { x: d, y: o };
    case "bottom":
      return { x: o, y: -d };
    case "top":
      return { x: o, y: d };
  }
}

// The card grows out of its icon: origin on the edge facing the bar.
const ORIGIN: Record<Zone, { originX: number; originY: number }> = {
  right: { originX: 1, originY: 0.5 },
  left: { originX: 0, originY: 0.5 },
  bottom: { originX: 0.5, originY: 1 },
  top: { originX: 0.5, originY: 0 },
};

/**
 * One card that stays mounted while you move between icons: its slot springs to the
 * new icon and the contents cross-fade in place (no close + reopen).
 */
export function PreviewCard(props: Props) {
  const { botId, zone } = props;
  const reduced = useReducedMotion();
  const index = botId ? BOTS.findIndex((b) => b.id === botId) : -1;
  const sx = useMotionValue(0);
  const sy = useMotionValue(0);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (index < 0) {
      wasOpen.current = false;
      return;
    }
    const s = slotFor(zone, index);
    if (!wasOpen.current || reduced) {
      sx.set(s.x);
      sy.set(s.y);
    } else {
      animate(sx, s.x, springs.snappy);
      animate(sy, s.y, springs.snappy);
    }
    wasOpen.current = true;
  }, [index, zone, reduced, sx, sy]);

  return (
    <AnimatePresence>
      {botId && (
        <motion.div key="card" className={`card-slot ${zone}`} style={{ x: sx, y: sy }}>
          <CardBody {...props} botId={botId} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function CardBody({ botId, zone, badge, conciergeConfirmed, onApprove, onDismiss, onPointerEnter, onPointerLeave }: Props & { botId: BotId }) {
  const [contentRef, height] = useMeasuredHeight<HTMLDivElement>();
  // Height is pinned in px from the first measure on, so a content swap animates from the
  // old height instead of snapping to the new one.
  const h = useMotionValue<number | "auto">("auto");
  useEffect(() => {
    if (height === null) return;
    if (h.get() === "auto") h.set(height);
    else animate(h, height, springs.snappy);
  }, [height, h]);
  return (
    <motion.div
      className="card"
      data-probe="card"
      style={ORIGIN[zone]}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.14, ease: "easeOut" } }}
      transition={{ ...springs.snappy, opacity: { duration: 0.14, ease: "easeOut" } }}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <motion.div className="card-sizer" style={{ height: h }}>
        <div ref={contentRef}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={botId}
              className="card-content"
              initial={{ opacity: 0, filter: "blur(2px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, filter: "blur(2px)" }}
              transition={{ duration: 0.14, ease: "easeOut" }}
            >
              <CardContent
                botId={botId}
                badge={badge}
                conciergeConfirmed={conciergeConfirmed}
                onApprove={onApprove}
                onDismiss={onDismiss}
              />
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
}

function CardContent({
  botId,
  badge,
  conciergeConfirmed,
  onApprove,
  onDismiss,
}: {
  botId: BotId;
  badge?: BadgeState;
  conciergeConfirmed: boolean;
  onApprove: () => void;
  onDismiss: () => void;
}) {
  const bot = botById(botId);
  const [approved, setApproved] = useState(false);
  const needsApproval = botId === "concierge" && badge?.kind === "approval";

  let text = bot.preview;
  if (botId === "concierge") {
    text = needsApproval || approved
      ? "Can you confirm a table at Union Larder for Maya +1 tonight at 7:30?"
      : conciergeConfirmed
        ? "Table for 2 at Union Larder is confirmed for 7:30."
        : bot.preview;
  }
  if (botId === "design") text = "Two 3D print mockups are ready";

  return (
    <>
      <div className="card-head">
        <span className="card-icon">
          <BotGlyph shape={bot.shape} color={bot.color} />
        </span>
        <b>{bot.name}</b>
      </div>
      <p className="card-text">{text}</p>
      {(needsApproval || approved) && (
        <div className="card-actions">
          <motion.button
            className="card-btn dismiss"
            data-dismiss
            aria-label="Dismiss"
            title="Dismiss"
            whileTap={{ scale: 0.92 }}
            onClick={(e) => {
              e.stopPropagation();
              if (!approved) onDismiss();
            }}
          >
            <svg width="12" height="12" viewBox="0 0 12 12"><path d="m3 3 6 6M9 3 3 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          </motion.button>
          <motion.button
            className="card-btn approve"
            data-approve
            aria-label="Approve"
            title="Approve"
            initial={false}
            animate={approved ? { backgroundColor: "#3b82f6", color: "#ffffff", scale: [1, 1.14, 1] } : { backgroundColor: "rgba(59,130,246,0.18)", color: "#5b9bff", scale: 1 }}
            transition={{ duration: 0.32, ease: [0.3, 0.9, 0.4, 1], scale: { duration: 0.34, times: [0, 0.4, 1] } }}
            whileTap={approved ? undefined : { scale: 0.92 }}
            onClick={(e) => {
              e.stopPropagation();
              if (approved) return;
              setApproved(true);
              onApprove();
            }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14">
              <motion.path
                d="M3.2 7.4 5.9 10 10.9 4.4"
                fill="none"
                stroke="currentColor"
                strokeWidth={approved ? 2.1 : 1.7}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </motion.button>
        </div>
      )}
    </>
  );
}
