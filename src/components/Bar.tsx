import { animate, motion, useMotionValue, usePresence, useReducedMotion, type MotionValue } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { BOTS, type BotId } from "../data/bots";
import type { Badges, Point, Zone } from "../lib/types";
import { ALONG, CROSS, isVertical, RADIUS } from "../lib/dock";
import { springs } from "../lib/springs";
import { BarIcon } from "./BarIcon";

export interface DragHandlers {
  onDragStart: (p: Point) => void;
  onDragMove: (p: Point) => void;
  onDragEnd: (p: Point) => void;
}

interface Props extends DragHandlers {
  zone: Zone;
  x: MotionValue<number>;
  y: MotionValue<number>;
  opacity: MotionValue<number>;
  badges: Badges;
  dragging: boolean;
  /** Per-icon delay for the orientation morph reflow (stagger from the end nearest the pointer). */
  layoutDelays: number[];
  /** Changes whenever a new badge arrives: drives a brief edge glow. */
  glowKey: number;
  hovered: BotId | null;
  onIconEnter: (id: BotId) => void;
  onIconLeave: () => void;
  onOpen: (id: BotId, index: number) => void;
  /** The hover card, rendered inside the anchor so it rides along with the bar. */
  children?: ReactNode;
}

const DRAG_THRESHOLD = 4;

const dims = (z: Zone) => (isVertical(z) ? { w: CROSS, h: ALONG } : { w: ALONG, h: CROSS });

/**
 * Layers: an anchor (0x0, positioned at the bar centre with x/y) > lift wrapper > a flex
 * row/column of icons. The glass is a sibling layer behind the icons, so it can fade in/out
 * on its own while the icons (shared with the sidebar) fly in at full opacity. The anchor
 * moves with plain transforms (1:1 drag, velocity spring); inside it the glass springs its
 * width/height and the icons reflow as shared layout elements (measured in the anchor's
 * local space), so the morph and the travel never fight.
 */
export function Bar(props: Props) {
  const { zone, x, y, opacity, badges, dragging, layoutDelays, glowKey, hovered, onIconEnter, onIconLeave, onOpen, children } = props;
  const vertical = isVertical(zone);
  const [isPresent, safeToRemove] = usePresence();
  const handlers = useRef<DragHandlers>(props);
  handlers.current = props;
  /** Set once a press turns into a drag, so the click that follows doesn't open an app. */
  const didDrag = useRef(false);
  const reduced = useReducedMotion();

  // The glass morphs width and height as two springs. The axis that shrinks waits for the
  // icon stagger, so the trailing icons never poke out of the pill mid-morph; the axis that
  // grows leads, so the leading icons always have room.
  const gw = useMotionValue(dims(zone).w);
  const gh = useMotionValue(dims(zone).h);
  const lastZone = useRef(zone);
  useEffect(() => {
    if (lastZone.current === zone) return;
    lastZone.current = zone;
    const d = dims(zone);
    if (reduced) {
      gw.set(d.w);
      gh.set(d.h);
      return;
    }
    const lag = Math.max(0, ...layoutDelays);
    animate(gw, d.w, { ...springs.morph, delay: d.w < gw.get() ? lag : 0 });
    animate(gh, d.h, { ...springs.morph, delay: d.h < gh.get() ? lag : 0 });
  }, [zone, layoutDelays, reduced, gw, gh]);
  const glassBox = { width: gw, height: gh, x: "-50%", y: "-50%", borderRadius: RADIUS };

  useEffect(() => {
    if (!isPresent) {
      const t = setTimeout(() => safeToRemove?.(), 380);
      return () => clearTimeout(t);
    }
  }, [isPresent, safeToRemove]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || !isPresent) return;
    didDrag.current = false;
    const start = { x: e.clientX, y: e.clientY };
    let active = false;
    const move = (ev: PointerEvent) => {
      const p = { x: ev.clientX, y: ev.clientY };
      if (!active) {
        if (Math.hypot(p.x - start.x, p.y - start.y) < DRAG_THRESHOLD) return;
        active = true;
        didDrag.current = true;
        handlers.current.onDragStart(start);
      }
      handlers.current.onDragMove(p);
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (active) handlers.current.onDragEnd({ x: ev.clientX, y: ev.clientY });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const hoveredIndex = hovered ? BOTS.findIndex((b) => b.id === hovered) : -1;

  return (
    <motion.div className="bar-anchor" style={{ x, y, opacity, pointerEvents: isPresent ? "auto" : "none" }}>
      <motion.div
        className="bar-lift"
        initial={false}
        animate={{ scale: dragging ? 1.03 : 1 }}
        transition={springs.snappy}
      >
        <div className={`bar ${vertical ? "v" : "h"} ${dragging ? "dragging" : ""}`} data-zone={zone} onPointerDown={onPointerDown}>
          <motion.div
            className="bar-shadow"
            style={glassBox}
            initial={{ opacity: 0 }}
            animate={{ opacity: dragging ? 1 : 0 }}
            transition={{ opacity: { duration: 0.2 } }}
          />
          <motion.div
            className="bar-glass"
            data-probe="bar"
            style={glassBox}
            initial={{ opacity: 0, scale: reduced ? 1 : 0.8 }}
            animate={isPresent ? { opacity: 1, scale: 1 } : { opacity: 0, scale: reduced ? 1 : 0.8 }}
            transition={{ default: springs.smooth, opacity: { duration: 0.24, ease: "easeOut" } }}
          />
          {/* A 1px brighter edge for ~600ms when something new arrives: peripheral-vision cue. */}
          <motion.div
            key={glowKey}
            className="bar-glow"
            style={glassBox}
            initial={{ opacity: 0 }}
            animate={glowKey ? { opacity: [0, 1, 0] } : { opacity: 0 }}
            transition={{ opacity: { duration: 0.65, times: [0, 0.22, 1], ease: "easeOut" } }}
          />
          <motion.div
            className="bar-grip"
            layout
            initial={{ opacity: 0 }}
            animate={{ opacity: isPresent ? 1 : 0 }}
            transition={{ layout: { ...springs.morph, delay: layoutDelays[0] ?? 0 }, opacity: { duration: 0.2 } }}
            style={{ borderRadius: 2 }}
          />
          {BOTS.map((bot, i) => (
            <BarIcon
              key={bot.id}
              bot={bot}
              badge={badges[bot.id]}
              vertical={vertical}
              hoverDistance={hoveredIndex >= 0 && !dragging ? i - hoveredIndex : null}
              layoutDelay={layoutDelays[i + 1] ?? 0}
              onPointerEnter={() => !dragging && onIconEnter(bot.id)}
              onPointerLeave={onIconLeave}
              onClick={() => {
                if (didDrag.current) {
                  didDrag.current = false;
                  return;
                }
                onOpen(bot.id, i);
              }}
            />
          ))}
        </div>
      </motion.div>
      {children}
    </motion.div>
  );
}
