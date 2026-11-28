import { AnimatePresence, LayoutGroup, MotionConfig, useMotionValue } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BotId } from "./data/bots";
import type { Badges, Point, Zone } from "./lib/types";
import { iconCenter, zoneAnchor } from "./lib/dock";
import { mark } from "./lib/probe";
import { useViewport } from "./hooks/useViewport";
import { Desktop } from "./components/Desktop";
import { AppWindow } from "./components/AppWindow";
import { Bar } from "./components/Bar";

type Mode = "app" | "bar";

export default function App() {
  const vp = useViewport();
  const [mode, setMode] = useState<Mode>("app");
  const [selected, setSelected] = useState<BotId>("shopping");
  const [zone] = useState<Zone>("right");
  const [badges] = useState<Badges>({});
  const [origin, setOrigin] = useState<Point>(() => zoneAnchor("right", vp));
  const [hasCollapsed, setHasCollapsed] = useState(false);

  const start = zoneAnchor(zone, vp);
  const x = useMotionValue(start.x);
  const y = useMotionValue(start.y);
  const vpRef = useRef(vp);
  vpRef.current = vp;

  // Keep the bar glued to its dock when the viewport changes.
  useEffect(() => {
    const a = zoneAnchor(zone, vp);
    x.set(a.x);
    y.set(a.y);
    if (mode === "app") setOrigin(a);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vp.w, vp.h, zone]);

  const collapse = useCallback(() => {
    if (mode !== "app") return;
    mark("collapse");
    setHasCollapsed(true);
    setMode("bar");
  }, [mode]);

  const open = useCallback(
    (id: BotId, index: number) => {
      mark(`expand:${id}`);
      setOrigin(iconCenter(zone, { x: x.get(), y: y.get() }, index));
      setSelected(id);
      setMode("app");
    },
    [zone, x, y],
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
              onSelect={setSelected}
              badges={badges}
              conciergeConfirmed={false}
              origin={origin}
              enter={hasCollapsed}
            />
          )}
        </AnimatePresence>
        <AnimatePresence>
          {mode === "bar" && <Bar key="bar" zone={zone} x={x} y={y} badges={badges} onOpen={open} />}
        </AnimatePresence>
      </LayoutGroup>
    </MotionConfig>
  );
}
