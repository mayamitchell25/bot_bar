/**
 * Frame probe for the self-check (enable with ?probe).
 * Samples every [data-probe] element each animation frame and flags anything
 * that moves, resizes or changes opacity too far in one frame, or pops in/out.
 */
type Sample = { x: number; y: number; w: number; h: number; o: number };
type Frame = { t: number; s: Record<string, Sample> };

export interface Issue {
  t: number;
  id: string;
  kind: string;
  detail: string;
}

const frames: Frame[] = [];
const marks: { t: number; label: string }[] = [];

function effectiveOpacity(el: Element): number {
  // visibility is inherited (and can be overridden by a child), so only the element's own computed value counts.
  if (getComputedStyle(el).visibility === "hidden") return 0;
  let o = 1;
  for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (cs.display === "none") return 0;
    o *= parseFloat(cs.opacity);
    if (o < 0.01) return 0;
  }
  return o;
}

function sample(t: number) {
  const s: Record<string, Sample> = {};
  document.querySelectorAll<HTMLElement>("[data-probe]").forEach((el) => {
    const id = el.dataset.probe!;
    const r = el.getBoundingClientRect();
    const smp = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, o: effectiveOpacity(el) };
    // A group is "the thing the eye follows": the most visible member (e.g. a bot's icon,
    // whether it currently lives in the sidebar or in the bar).
    const g = el.dataset.probeGroup;
    if (!g) s[id] = smp;
    else if (smp.o > 0.05 && (!s[g] || s[g].o < smp.o)) s[g] = smp;
  });
  frames.push({ t, s });
  if (frames.length > 3600) frames.shift();
}

/**
 * A "cut" is a frame that covers most of a change on its own. Springs spread a
 * change over many frames (each frame is a small share of the total), so we flag
 * any single frame that does more than 40% of the element's total travel, resize
 * or opacity change within the analysed window, or that pops an element in/out.
 */
export function analyse(from = 0, to = Infinity): Issue[] {
  const issues: Issue[] = [];
  const fs = frames.filter((f) => f.t >= from && f.t <= to);
  const ids = new Set<string>();
  fs.forEach((f) => Object.keys(f.s).forEach((k) => ids.add(k)));
  for (const id of ids) {
    type Step = { t: number; dt: number; d: number; ds: number; dop: number };
    const steps: Step[] = [];
    for (let i = 1; i < fs.length; i++) {
      const a = fs[i - 1];
      const b = fs[i];
      const p = a.s[id];
      const q = b.s[id];
      if (b.t - a.t > 40) continue; // dropped frame, not a cut in the animation
      if (!p && q && q.o > 0.5 && q.w > 2) issues.push({ t: b.t, id, kind: "pop-in", detail: `appeared at opacity ${q.o.toFixed(2)}` });
      if (p && !q && p.o > 0.5 && p.w > 2) issues.push({ t: b.t, id, kind: "pop-out", detail: `vanished from opacity ${p.o.toFixed(2)}` });
      if (!p || !q) continue;
      const vis = Math.max(p.o, q.o) > 0.15;
      steps.push({
        t: b.t,
        dt: b.t - a.t,
        d: vis ? Math.hypot(q.x - p.x, q.y - p.y) : 0,
        ds: vis ? Math.max(Math.abs(q.w - p.w), Math.abs(q.h - p.h)) : 0,
        dop: Math.abs(q.o - p.o),
      });
    }
    const total = { d: 0, ds: 0, dop: 0 };
    steps.forEach((st) => {
      total.d += st.d;
      total.ds += st.ds;
      total.dop += st.dop;
    });
    for (const st of steps) {
      if (st.d > 30 && st.d > 0.4 * total.d) issues.push({ t: st.t, id, kind: "jump", detail: `moved ${st.d.toFixed(0)}px of ${total.d.toFixed(0)}px in one frame (${st.dt.toFixed(0)}ms)` });
      if (st.ds > 30 && st.ds > 0.4 * total.ds) issues.push({ t: st.t, id, kind: "resize", detail: `resized ${st.ds.toFixed(0)}px of ${total.ds.toFixed(0)}px in one frame (${st.dt.toFixed(0)}ms)` });
      if (st.dop > 0.35 && st.dop > 0.4 * total.dop) issues.push({ t: st.t, id, kind: "opacity", detail: `opacity changed ${st.dop.toFixed(2)} of ${total.dop.toFixed(2)} in one frame` });
    }
  }
  return issues.sort((a, b) => a.t - b.t);
}

/** Per-id motion summary between two times: frames with change, total travel, max single-frame share. */
export function summary(from: number, to: number) {
  const fs = frames.filter((f) => f.t >= from && f.t <= to);
  const out: Record<string, { moving: number; travel: number; maxShare: number; opacity: [number, number] }> = {};
  const ids = new Set<string>();
  fs.forEach((f) => Object.keys(f.s).forEach((k) => ids.add(k)));
  for (const id of ids) {
    const ds: number[] = [];
    let first: number | undefined;
    let last = 0;
    for (let i = 1; i < fs.length; i++) {
      const p = fs[i - 1].s[id];
      const q = fs[i].s[id];
      if (q) {
        first ??= q.o;
        last = q.o;
      }
      if (p && q) ds.push(Math.hypot(q.x - p.x, q.y - p.y) + Math.abs(q.w - p.w) + Math.abs(q.o - p.o) * 100);
    }
    const travel = ds.reduce((a, b) => a + b, 0);
    if (travel < 1) continue;
    out[id] = {
      moving: ds.filter((d) => d > 0.5).length,
      travel: Math.round(travel),
      maxShare: +(Math.max(...ds) / travel).toFixed(2),
      opacity: [+(first ?? 0).toFixed(2), +last.toFixed(2)],
    };
  }
  return out;
}

export function mark(label: string) {
  marks.push({ t: performance.now(), label });
}

export function installProbe() {
  if (!new URLSearchParams(location.search).has("probe")) return;
  const loop = (t: number) => {
    sample(t);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  Object.assign(window, {
    __probe: {
      frames,
      marks,
      analyse,
      reset: () => {
        frames.length = 0;
        marks.length = 0;
      },
      /** Per-mark summary: frames sampled in the 1.2s after each mark, and issues found. */
      report: () =>
        marks.map((m) => {
          const fs = frames.filter((f) => f.t >= m.t && f.t <= m.t + 1200);
          return { label: m.label, frames: fs.length, issues: analyse(m.t, m.t + 1200), motion: summary(m.t, m.t + 1200) };
        }),
    },
  });
}
