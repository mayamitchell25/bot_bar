import { animate, AnimatePresence, LayoutGroup, MotionConfig, useMotionValue, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BotId } from "./data/bots";
import type { BadgeKind, Badges, ClearMode, Point, Zone } from "./lib/types";
import { ALONG, GRIP, iconCenter, iconOffset, isVertical, N, nearestZone, PAD, zoneAnchor, zoneDistance } from "./lib/dock";
import { chime, tick } from "./lib/sound";
import { springs } from "./lib/springs";
import { mark } from "./lib/probe";
import { useViewport, windowRect } from "./hooks/useViewport";
import { Desktop } from "./components/Desktop";
import { AppWindow } from "./components/AppWindow";
import { Bar } from "./components/Bar";
import { DockTargets } from "./components/DockTargets";
import { PreviewCard } from "./components/PreviewCard";
import { clearModes } from "./components/Badge";
import { SoundToggle } from "./components/SoundToggle";
import { DemoCursor } from "./components/DemoCursor";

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
  const modeRef = useRef(mode);
  modeRef.current = mode;
  /** While the scripted demo runs, it drives notifications itself. */
  const demoMode = useRef(false);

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
    chime();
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
    if (reduced) {
      // Reduced motion: the bar simply fades in where it lives.
      barOpacity.set(0);
      animate(barOpacity, 1, { duration: 0.22, ease: "easeOut" });
    } else barOpacity.set(1);
    if (demoMode.current) return;
    for (const step of TIMELINE) {
      if (fired.current.has(step.id)) continue;
      fired.current.add(step.id);
      timers.current.push(window.setTimeout(() => addBadge(step.id, step.kind), step.at));
    }
  }, [mode, addBadge, reduced, barOpacity]);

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
      if (reduced) animate(barOpacity, 0, { duration: 0.18, ease: "easeOut" });
      // Let the icon land in the sidebar first, then its badge shrinks away there.
      window.setTimeout(() => clearBadge(id, "shrink"), 450);
    },
    [zone, x, y, clearBadge, closeCard, reduced, barOpacity],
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
      setDragging(false);
      if (reduced) {
        // Reduced motion: no travel or morph. Fade out, re-dock while invisible, fade in.
        animate(barOpacity, 0, { duration: 0.12, ease: "easeOut" }).then(() => {
          x.set(a.x);
          y.set(a.y);
          setZone(to);
          window.setTimeout(() => animate(barOpacity, 1, { duration: 0.18, ease: "easeOut" }), 34);
        });
        window.setTimeout(tick, 120);
      } else {
        animate(x, a.x, { ...springs.dock, velocity: v.x });
        animate(y, a.y, { ...springs.dock, velocity: v.y });
        window.setTimeout(tick, 170);
        setZone(to);
      }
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

  // ---------- Demo mode (press D): auto-plays the whole story for recording ----------
  const api = useRef({ collapse, open, addBadge, onIconEnter, onIconLeave, onCardEnter, onDragStart, onDragMove, onDragEnd });
  api.current = { collapse, open, addBadge, onIconEnter, onIconLeave, onCardEnter, onDragStart, onDragMove, onDragEnd };
  const cx = useMotionValue(0);
  const cy = useMotionValue(0);
  const [cursor, setCursor] = useState({ visible: false, pressed: false, click: 0 });
  const demoRun = useRef(0);

  const runDemo = useCallback(async () => {
    const run = ++demoRun.current;
    const alive = () => demoRun.current === run;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const ease = [0.45, 0, 0.2, 1] as const;
    const moveTo = (p: Point, duration = 0.6) =>
      Promise.all([animate(cx, p.x, { duration, ease }), animate(cy, p.y, { duration, ease })]);
    const press = async () => {
      setCursor((c) => ({ ...c, pressed: true, click: c.click + 1 }));
      await sleep(110);
      setCursor((c) => ({ ...c, pressed: false }));
    };
    const vpNow = vpRef.current;
    mark("demo:start");
    demoMode.current = true;
    timers.current.forEach(clearTimeout);
    timers.current = [];

    // 0. Back to the opening shot: app open on Shopping, bar docked right, no badges.
    if (modeRef.current === "bar") {
      api.current.open("shopping", 0);
      await sleep(800);
    }
    closeCard();
    setSelected("shopping");
    setConciergeConfirmed(false);
    setBadges((b) => {
      (Object.keys(b) as BotId[]).forEach((id) => (clearModes[id] = "fade"));
      return {};
    });
    fired.current.clear();
    setZone("right");
    const right = zoneAnchor("right", vpNow);
    x.set(right.x);
    y.set(right.y);
    setOrigin(right);
    cx.set(vpNow.w * 0.6);
    cy.set(vpNow.h * 0.62);
    setCursor({ visible: true, pressed: false, click: 0 });
    await sleep(1000);
    if (!alive()) return;

    // 1. Click away to the browser: the app collapses into the bar.
    const r = windowRect(vpNow.w, vpNow.h);
    const away = { x: r.left + r.width + (vpNow.w - r.left - r.width) * 0.45, y: r.top + r.height * 0.28 };
    await moveTo(away, 0.75);
    await press();
    api.current.collapse();
    await sleep(2200);
    if (!alive()) return;

    // 2. Concierge needs approval.
    api.current.addBadge("concierge", "approval");
    await sleep(1300);
    if (!alive()) return;

    // 3. Grab the bar by its handle and throw it to the bottom.
    const c0 = { x: x.get(), y: y.get() };
    const grip = { x: c0.x, y: c0.y - ALONG / 2 + PAD + GRIP / 2 };
    await moveTo(grip, 0.7);
    setCursor((c) => ({ ...c, pressed: true }));
    await sleep(140);
    api.current.onDragStart(grip);
    const end = { x: vpNow.w / 2 - 30, y: vpNow.h - 175 };
    const ctrl = { x: end.x + 340, y: grip.y + 260 };
    await animate(0, 1, {
      duration: 0.9,
      ease: [0.5, 0, 0.6, 1],
      onUpdate: (t) => {
        const u = 1 - t;
        const p = {
          x: u * u * grip.x + 2 * u * t * ctrl.x + t * t * end.x,
          y: u * u * grip.y + 2 * u * t * ctrl.y + t * t * end.y,
        };
        cx.set(p.x);
        cy.set(p.y);
        api.current.onDragMove(p);
      },
    });
    api.current.onDragEnd(end);
    setCursor((c) => ({ ...c, pressed: false }));
    await sleep(1200);
    if (!alive()) return;

    // 4. Hover Concierge: the card grows out of the icon.
    const bottom = zoneAnchor("bottom", vpNow);
    await moveTo(iconCenter("bottom", bottom, 3), 0.75);
    api.current.onIconEnter("concierge");
    await sleep(1300);
    if (!alive()) return;

    // 5. Approve from the card.
    const btn = document.querySelector("[data-approve]") as HTMLButtonElement | null;
    if (btn) {
      const br = btn.getBoundingClientRect();
      api.current.onIconLeave();
      setTimeout(() => api.current.onCardEnter(), 60);
      await moveTo({ x: br.left + br.width / 2, y: br.top + br.height / 2 }, 0.6);
      await sleep(250);
      await press();
      btn.click();
    }
    await sleep(1500);
    if (!alive()) return;

    // 6. Design's mockups are ready.
    api.current.addBadge("design", "ready");
    await sleep(1300);
    if (!alive()) return;

    // 7. Hover Design.
    await moveTo(iconCenter("bottom", bottom, 2), 0.6);
    api.current.onIconEnter("design");
    await sleep(1500);
    if (!alive()) return;

    // 8. Click it: the app grows back out of the icon, straight into the Design chat.
    await press();
    api.current.onIconLeave();
    api.current.open("design", 2);
    await sleep(1600);
    if (!alive()) return;
    setCursor((c) => ({ ...c, visible: false }));
    demoMode.current = false;
    mark("demo:end");
  }, [closeCard, cx, cy, x, y]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.key === "d" || e.key === "D") runDemo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [runDemo]);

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
        <SoundToggle />
        <DemoCursor x={cx} y={cy} visible={cursor.visible} pressed={cursor.pressed} clickKey={cursor.click} />
      </LayoutGroup>
    </MotionConfig>
  );
}
