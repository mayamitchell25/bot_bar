import { animate, AnimatePresence, LayoutGroup, MotionConfig, useMotionValue, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BotId } from "./data/bots";
import type { BadgeKind, Badges, ClearMode, Point, Zone } from "./lib/types";
import { iconCenter, iconOffset, isVertical, N, nearestZone, zoneAnchor, zoneDistance } from "./lib/dock";
import { springs } from "./lib/springs";
import { mark } from "./lib/probe";
import { useViewport } from "./hooks/useViewport";
import { Desktop } from "./components/Desktop";
import { AppWindow } from "./components/AppWindow";
import { Bar } from "./components/Bar";
import { DockTargets } from "./components/DockTargets";
import { PreviewCard } from "./components/PreviewCard";
import { clearModes } from "./components/Badge";

type Mode = "app" | "bar";

/** Scripted notifications, relative to the first collapse. */
const TIMELINE: { at: number; id: BotId; kind: BadgeKind }[] = [
  { at: 3000, id: "concierge", kind: "approval" },
  { at: 6000, id: "design", kind: "ready" },
];

export default function App() {
  const vp = useViewport();
  const [mode, setMode] = useState<Mode>("app");
  const [selected, setSelected] = useState<BotId>("shopping");
  const [zone, setZone] = useState<Zone>("right");
  const [dragging, setDragging] = useState(false);
  const [nearZone, setNearZone] = useState<Zone | null>(null);
  const [layoutDelays, setLayoutDelays] = useState<number[]>(() => Array(N + 1).fill(0));
  const [hovered, setHovered] = useState<BotId | null>(null);
  const [cardFor, setCardFor] = useState<BotId | null>(null);
  const reduced = useReducedMotion();
  const [badges, setBadges] = useState<Badges>({});
  const [glowKey, setGlowKey] = useState(0);
  const [conciergeConfirmed, setConciergeConfirmed] = useState(false);
  const [origin, setOrigin] = useState<Point>(() => zoneAnchor("right", vp));
  const [hasCollapsed, setHasCollapsed] = useState(false);

  const start = zoneAnchor(zone, vp);
  const x = useMotionValue(start.x);
  const y = useMotionValue(start.y);
  const barOpacity = useMotionValue(1);
  const vpRef = useRef(vp);
  vpRef.current = vp;
  const zoneRef = useRef(zone);
  zoneRef.current = zone;

  /** Bots whose notification already fired (so the timeline never repeats them). */
  const fired = useRef(new Set<BotId>());
  const timers = useRef<number[]>([]);

  // Keep the bar glued to its dock when the viewport changes.
  useEffect(() => {
    const a = zoneAnchor(zoneRef.current, vp);
    if (!x.isAnimating()) x.set(a.x);
    if (!y.isAnimating()) y.set(a.y);
    if (mode === "app") setOrigin(a);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vp.w, vp.h]);

  const addBadge = useCallback((id: BotId, kind: BadgeKind) => {
    fired.current.add(id);
    mark(`badge:${id}`);
    setBadges((b) => ({ ...b, [id]: { kind, at: performance.now() } }));
    setGlowKey((k) => k + 1);
  }, []);

  const clearBadge = useCallback((id: BotId, how: ClearMode) => {
    clearModes[id] = how;
    setBadges((b) => {
      if (!b[id]) return b;
      const next = { ...b };
      delete next[id];
      return next;
    });
  }, []);

  const collapse = useCallback(() => {
    if (mode !== "app") return;
    mark("collapse");
    setHasCollapsed(true);
    setMode("bar");
    for (const step of TIMELINE) {
      if (fired.current.has(step.id)) continue;
      fired.current.add(step.id);
      timers.current.push(window.setTimeout(() => addBadge(step.id, step.kind), step.at));
    }
  }, [mode, addBadge]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // ---------- Hover card (120ms intent to open, 150ms grace to close) ----------
  const openTimer = useRef<number>(0);
  const closeTimer = useRef<number>(0);
  const cardRef = useRef<BotId | null>(null);
  cardRef.current = cardFor;

  const closeCard = useCallback(() => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
    setCardFor(null);
    setHovered(null);
  }, []);

  const onIconEnter = useCallback((id: BotId) => {
    clearTimeout(closeTimer.current);
    clearTimeout(openTimer.current);
    setHovered(id);
    if (cardRef.current) {
      // Already open: slide the same card over to this icon and swap its contents.
      setCardFor(id);
    } else {
      openTimer.current = window.setTimeout(() => {
        mark(`card-open:${id}`);
        setCardFor(id);
      }, 120);
    }
  }, []);

  const scheduleClose = useCallback(() => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      mark("card-close");
      setCardFor(null);
    }, 150);
  }, []);

  const onIconLeave = useCallback(() => {
    setHovered(null);
    scheduleClose();
  }, [scheduleClose]);

  const onCardEnter = useCallback(() => clearTimeout(closeTimer.current), []);

  const approve = useCallback(() => {
    mark("approve");
    // Check fills first, then the dot shrinks away, then the card closes.
    window.setTimeout(() => clearBadge("concierge", "shrink"), 260);
    window.setTimeout(() => {
      setConciergeConfirmed(true);
      closeCard();
    }, 520);
  }, [clearBadge, closeCard]);

  const dismiss = useCallback(() => {
    mark("dismiss");
    clearBadge("concierge", "fade");
    window.setTimeout(closeCard, 120);
  }, [clearBadge, closeCard]);

  const open = useCallback(
    (id: BotId, index: number) => {
      mark(`expand:${id}`);
      closeCard();
      setOrigin(iconCenter(zone, { x: x.get(), y: y.get() }, index));
      setSelected(id);
      setMode("app");
      // Let the icon land in the sidebar first, then its badge shrinks away there.
      window.setTimeout(() => clearBadge(id, "shrink"), 450);
    },
    [zone, x, y, clearBadge, closeCard],
  );

  // ---------- Drag + dock ----------
  const grab = useRef<Point>({ x: 0, y: 0 });
  const nearRef = useRef<Zone | null>(null);

  const onDragStart = useCallback(
    (p: Point) => {
      x.stop();
      y.stop();
      grab.current = { x: p.x - x.get(), y: p.y - y.get() };
      closeCard();
      setDragging(true);
      mark("drag-start");
    },
    [x, y, closeCard],
  );

  const onDragMove = useCallback(
    (p: Point) => {
      // 1:1 with the pointer: no easing while the finger is down.
      x.set(p.x - grab.current.x);
      y.set(p.y - grab.current.y);
      const c = { x: x.get(), y: y.get() };
      const z = nearestZone(c, { x: 0, y: 0 }, vpRef.current);
      const near = zoneDistance(z, c, vpRef.current) < 240 ? z : null;
      if (near !== nearRef.current) {
        nearRef.current = near;
        setNearZone(near);
      }
    },
    [x, y],
  );

  const onDragEnd = useCallback(
    (p: Point) => {
      const v = { x: x.getVelocity(), y: y.getVelocity() };
      const c = { x: x.get(), y: y.get() };
      const from = zoneRef.current;
      const to = nearestZone(c, v, vpRef.current);
      mark(`dock:${from}->${to}`);

      // Orientation change: reflow icons with a ~15ms stagger, starting nearest the pointer.
      if (isVertical(from) !== isVertical(to)) {
        const along = isVertical(from) ? p.y - c.y : p.x - c.x;
        let nearest = 0;
        for (let i = 1; i < N; i++) if (Math.abs(iconOffset(i) - along) < Math.abs(iconOffset(nearest) - along)) nearest = i;
        setLayoutDelays(Array.from({ length: N + 1 }, (_, k) => Math.abs(k - 1 - nearest) * 0.015));
        window.setTimeout(() => setLayoutDelays(Array(N + 1).fill(0)), 900);
      }

      const a = zoneAnchor(to, vpRef.current);
      if (reduced) {
        // Reduced motion: no travel, just a quick fade to the dock.
        animate(barOpacity, 0, { duration: 0.12 }).then(() => {
          x.set(a.x);
          y.set(a.y);
          animate(barOpacity, 1, { duration: 0.18 });
        });
      } else {
        animate(x, a.x, { ...springs.dock, velocity: v.x });
        animate(y, a.y, { ...springs.dock, velocity: v.y });
      }
      setZone(to);
      setDragging(false);
      nearRef.current = null;
      setNearZone(null);
    },
    [x, y, barOpacity, reduced],
  );

  const select = useCallback(
    (id: BotId) => {
      setSelected(id);
      clearBadge(id, "shrink");
    },
    [clearBadge],
  );

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <Desktop appFocused={mode === "app"} onClickAway={collapse} />
        <AnimatePresence>
          {mode === "app" && (
            <AppWindow
              key="window"
              selected={selected}
              onSelect={select}
              badges={badges}
              conciergeConfirmed={conciergeConfirmed}
              origin={origin}
              enter={hasCollapsed}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {mode === "bar" && (
            <Bar
              key="bar"
              zone={zone}
              x={x}
              y={y}
              opacity={barOpacity}
              badges={badges}
              dragging={dragging}
              layoutDelays={layoutDelays}
              glowKey={glowKey}
              hovered={hovered ?? cardFor}
              onIconEnter={onIconEnter}
              onIconLeave={onIconLeave}
              onOpen={open}
              onDragStart={onDragStart}
              onDragMove={onDragMove}
              onDragEnd={onDragEnd}
            >
              <PreviewCard
                botId={dragging ? null : cardFor}
                zone={zone}
                badge={cardFor ? badges[cardFor] : undefined}
                conciergeConfirmed={conciergeConfirmed}
                onApprove={approve}
                onDismiss={dismiss}
                onPointerEnter={onCardEnter}
                onPointerLeave={scheduleClose}
              />
            </Bar>
          )}
        </AnimatePresence>
        <DockTargets near={dragging ? nearZone : null} />
      </LayoutGroup>
    </MotionConfig>
  );
}
