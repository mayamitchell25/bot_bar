import { AnimatePresence, LayoutGroup, MotionConfig, useMotionValue } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BotId } from "./data/bots";
import type { BadgeKind, Badges, ClearMode, Point, Zone } from "./lib/types";
import { iconCenter, zoneAnchor } from "./lib/dock";
import { mark } from "./lib/probe";
import { useViewport } from "./hooks/useViewport";
import { Desktop } from "./components/Desktop";
import { AppWindow } from "./components/AppWindow";
import { Bar } from "./components/Bar";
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
  const [zone] = useState<Zone>("right");
  const [badges, setBadges] = useState<Badges>({});
  const [glowKey, setGlowKey] = useState(0);
  const [conciergeConfirmed] = useState(false);
  const [origin, setOrigin] = useState<Point>(() => zoneAnchor("right", vp));
  const [hasCollapsed, setHasCollapsed] = useState(false);

  const start = zoneAnchor(zone, vp);
  const x = useMotionValue(start.x);
  const y = useMotionValue(start.y);

  /** Bots whose notification already fired (so the timeline never repeats them). */
  const fired = useRef(new Set<BotId>());
  const timers = useRef<number[]>([]);

  // Keep the bar glued to its dock when the viewport changes.
  useEffect(() => {
    const a = zoneAnchor(zone, vp);
    x.set(a.x);
    y.set(a.y);
    if (mode === "app") setOrigin(a);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vp.w, vp.h, zone]);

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

  const open = useCallback(
    (id: BotId, index: number) => {
      mark(`expand:${id}`);
      setOrigin(iconCenter(zone, { x: x.get(), y: y.get() }, index));
      setSelected(id);
      setMode("app");
      // Let the icon land in the sidebar first, then its badge shrinks away there.
      window.setTimeout(() => clearBadge(id, "shrink"), 450);
    },
    [zone, x, y, clearBadge],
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
            <Bar key="bar" zone={zone} x={x} y={y} badges={badges} glowKey={glowKey} onOpen={open} />
          )}
        </AnimatePresence>
      </LayoutGroup>
    </MotionConfig>
  );
}
