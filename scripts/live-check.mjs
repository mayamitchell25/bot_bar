// Drives the live index.html with real mouse input in headless Chrome and checks the rules:
// no single-frame cuts, flicks land on the projected edge, no orientation flicker near a
// corner, the bar never leaves the visible desktop (drag past every edge, both orientations,
// every frame of the drop and the morph), grabbing mid-animation doesn't jump, small jiggles
// don't start drags, reduced motion has no travel, eye-follow and row hover set and clear.
//   npm run dev  ->  node scripts/live-check.mjs [url] [outDir]
import { chromium } from "playwright-core";
const URL = process.argv[2] ?? "http://localhost:5173/";
const OUT = process.argv[3] ?? "recordings";
const VIS = { x0: 0, y0: 33, x1: 1440, y1: 809 };
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--window-size=1440,900"] });
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`); };

async function newPage(opts = {}, query = "") {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: opts.reduced ? "reduce" : "no-preference" });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.addInitScript(() => {
    const F = (window.__frames = []);
    const M = (window.__marks = []);
    window.__mark = (l) => M.push({ t: performance.now(), l });
    const vis = (el) => { let o = 1; for (let n = el; n && n !== document.body; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === "none") return 0; o *= +cs.opacity; } return o; };
    const loop = (t) => {
      const s = {};
      const add = (id, el) => { if (!el) return; const r = el.getBoundingClientRect(); s[id] = { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, l: r.left, t: r.top, r: r.right, b: r.bottom, o: vis(el) }; };
      add("app", document.getElementById("app"));
      add("panel", document.querySelector("#fp .surf"));
      document.querySelectorAll("#cells .cell").forEach((c, i) => { add("cell" + i, c.querySelector(".av")); add("badge" + i, c.querySelector(".badge")); });
      document.querySelectorAll(".tip").forEach((el, i) => add("tip" + i, el));
      F.push({ t, s, bar: window.__bar ? { ...window.__bar, R: { ...window.__bar.R } } : null, appT: document.getElementById("app").style.transform });
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.goto(URL + query);
  await page.waitForTimeout(700);
  return page;
}
const mark = (page, l) => page.evaluate((l) => window.__mark(l), l);
const barState = (page) => page.evaluate(() => ({ ...window.__bar, R: { ...window.__bar.R } }));
const frames = (page) => page.evaluate(() => window.__frames.map((f) => ({ t: f.t, s: f.s, bar: f.bar, appT: f.appT })));
const marks = (page) => page.evaluate(() => window.__marks);
const handlePt = async (page) => { const b = await barState(page), R = b.R, v = b.mm < 0.5; return v ? { x: R.x + R.w / 2, y: R.y + 13 } : { x: R.x + 13, y: R.y + R.h / 2 }; };
const cellPt = async (page, i) => page.evaluate((i) => { const r = document.querySelectorAll("#cells .cell .av")[i].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, i);
const settle = (page, ms = 700) => page.waitForTimeout(ms);
async function collapseApp(page) { await page.mouse.move(1300, 600); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(1500); }

// single-frame cut analysis (same rule as before)
function cuts(fs) {
  const issues = [], ids = new Set(); fs.forEach((f) => Object.keys(f.s).forEach((k) => ids.add(k)));
  for (const id of ids) {
    if (id === "app") continue; // window focus changes are instant by design (checked separately)
    const st = [];
    for (let i = 1; i < fs.length; i++) {
      const p = fs[i - 1].s[id], q = fs[i].s[id], dt = fs[i].t - fs[i - 1].t;
      if (dt > 40 || !p || !q) continue;
      if (p.o < 0.02 && q.o > 0.5) issues.push(`${id} pops in`);
      if (p.o > 0.5 && q.o < 0.02) issues.push(`${id} pops out`);
      const v = Math.max(p.o, q.o) > 0.15;
      st.push({ d: v ? Math.hypot(q.x - p.x, q.y - p.y) : 0, ds: v ? Math.max(Math.abs(q.w - p.w), Math.abs(q.h - p.h)) : 0, dop: Math.abs(q.o - p.o) });
    }
    const T = st.reduce((a, s) => ({ d: a.d + s.d, ds: a.ds + s.ds, dop: a.dop + s.dop }), { d: 0, ds: 0, dop: 0 });
    for (const s of st) {
      if (s.d > 30 && s.d > 0.4 * T.d) issues.push(`${id} jumps ${s.d.toFixed(0)}px of ${T.d.toFixed(0)}`);
      if (s.ds > 30 && s.ds > 0.4 * T.ds) issues.push(`${id} resizes ${s.ds.toFixed(0)}px of ${T.ds.toFixed(0)}`);
      if (s.dop > 0.35 && s.dop > 0.4 * T.dop) issues.push(`${id} opacity ${s.dop.toFixed(2)} of ${T.dop.toFixed(2)}`);
    }
  }
  return issues;
}
const outside = (s) => s && s.o > 0.01 && (s.l < VIS.x0 - 0.5 || s.t < VIS.y0 - 0.5 || s.r > VIS.x1 + 0.5 || s.b > VIS.y1 + 0.5);

// one avatar's pose: unit rotation (deg) and eye offset in the face frame (pt); `screen` = the eye
// offset rotated into screen space
const avPose = (page, sel) => page.evaluate((sel) => {
  const s = document.querySelector(sel), u = /rotate\(([-\d.]+)/.exec(s.querySelector(".unit").getAttribute("transform")), f = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(s.querySelector(".face").getAttribute("transform"));
  const t = +u[1], x = +f[1], y = +f[2], a = t * Math.PI / 180;
  return { bot: s.dataset.bot, tilt: t, fx: x, fy: y, sx: x * Math.cos(a) - y * Math.sin(a), sy: x * Math.sin(a) + y * Math.cos(a) };
}, sel);
const REST = { research: -24.6, inbox: -14.2, design: -15.0, support: -14.9, calendar: -14.7, writer: -13.9 };
const TURN = { writer: 21.25, support: 17.5, inbox: 15.5, research: 15.3, design: 15.3, calendar: 15.3 };

/* ---------- 1. motion has no cuts; stills of each state ---------- */
{
  const page = await newPage();
  await page.screenshot({ path: `${OUT}/live-app.png` });
  await page.mouse.move(1300, 600); await mark(page, "click-away"); await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(3600); await page.screenshot({ path: `${OUT}/live-vbar.png` });
  let c = await cellPt(page, 3); await mark(page, "hover"); await page.mouse.move(c.x + 7, c.y + 8, { steps: 6 }); await settle(page, 500);
  await page.screenshot({ path: `${OUT}/live-vtip.png` });
  const h = await handlePt(page); await page.mouse.move(h.x, h.y, { steps: 4 }); await page.mouse.down();
  await page.mouse.move(1000, 600, { steps: 12 }); await page.mouse.move(760, 740, { steps: 12 }); await mark(page, "drop"); await page.mouse.up();
  await settle(page, 900); await page.mouse.move(600, 500);
  await page.screenshot({ path: `${OUT}/live-hbar.png` });
  c = await cellPt(page, 3); await page.mouse.move(c.x + 7, c.y + 8, { steps: 6 }); await settle(page, 500); await page.screenshot({ path: `${OUT}/live-htip-concierge.png` });
  c = await cellPt(page, 2); await page.mouse.move(c.x + 7, c.y + 8, { steps: 6 }); await settle(page, 500); await page.screenshot({ path: `${OUT}/live-htip-design.png` });
  await mark(page, "open"); await page.mouse.down(); await page.mouse.up(); await settle(page, 1000);
  await page.screenshot({ path: `${OUT}/live-app-design.png` });
  const fs = await frames(page), ms = await marks(page);
  for (const m of ms) { const is = cuts(fs.filter((f) => f.t >= m.t && f.t <= m.t + 1200)); check(`no cuts: ${m.l}`, !is.length, is.slice(0, 4).join("; ")); }
  // drop timing: settled within 300ms of release
  const rel = ms.find((m) => m.l === "drop").t, after = fs.filter((f) => f.t >= rel && f.bar);
  const restAt = after.find((f) => f.bar.mode === "rest");
  const fin = after[after.length - 1].bar.R;
  const near = after.find((f) => Math.abs(f.bar.R.x - fin.x) < 2 && Math.abs(f.bar.R.y - fin.y) < 2 && Math.abs(f.bar.R.w - fin.w) < 1 && Math.abs(f.bar.R.h - fin.h) < 1);
  check("drop + orientation flip settle under 300ms", near && near.t - rel < 300, `within 2px at ${near ? (near.t - rel).toFixed(0) : "?"}ms, spring fully at rest at ${restAt ? (restAt.t - rel).toFixed(0) : "?"}ms`);
  check("no page errors", !page.errors.length, page.errors.join("; "));
  await page.context().close();
}

/* ---------- 2. a fast flick lands on the projected edge, not the nearest one ---------- */
{
  const page = await newPage(); await collapseApp(page);
  const h = await handlePt(page); await page.mouse.move(h.x, h.y); await page.mouse.down();
  // move a little left of the right dock, then flick downwards fast; at release the right edge is nearest
  await page.mouse.move(h.x - 60, h.y + 20, { steps: 6 }); await page.waitForTimeout(80);
  const t0 = Date.now(); for (let k = 1; k <= 4; k++) await page.mouse.move(h.x - 60, h.y + 20 + 22 * k);
  await page.mouse.up(); const ms = Date.now() - t0;
  const lr = await page.evaluate(() => window.__lastRelease);
  await settle(page, 700); const b = await barState(page);
  const C = lr.C, nearest = Object.entries({ left: C.x - VIS.x0, right: VIS.x1 - C.x, top: C.y - VIS.y0, bottom: VIS.y1 - C.y }).sort((a, b) => a[1] - b[1])[0][0];
  check("fast flick lands on the projected edge", b.zone === "bottom" && nearest === "right", `release v=(${lr.v.x.toFixed(0)}, ${lr.v.y.toFixed(0)}) px/s over ${ms}ms, nearest at release: ${nearest}, projected (${lr.Pj.x.toFixed(0)}, ${lr.Pj.y.toFixed(0)}) -> ${b.zone}`);
  await page.context().close();
}

/* ---------- 3. a slow drag near a corner doesn't flicker (and the hysteresis value) ---------- */
async function cornerFlips(hyst) {
  const page = await newPage({}, `?hyst=${hyst}`); await collapseApp(page);
  const h = await handlePt(page); await page.mouse.move(h.x, h.y); await page.mouse.down();
  await page.mouse.move(1340, 700, { steps: 30 });
  // wander slowly back and forth across the corner's diagonal (dV == dH), +-18px
  for (let k = 0; k < 10; k++) { const s = k % 2 ? 1 : -1; await page.mouse.move(1440 - 70 - s * 18, 809 - 70 + s * 18, { steps: 12 }); await page.waitForTimeout(40); }
  const fs = await frames(page); let flips = 0, prev = null;
  for (const f of fs) { if (!f.bar || f.bar.mode !== "drag") continue; if (prev !== null && f.bar.vert !== prev) flips++; prev = f.bar.vert; }
  await page.mouse.up(); await page.context().close();
  return flips;
}
{
  const tried = {};
  for (const hv of [0, 20, 40]) tried[hv] = await cornerFlips(hv);
  check("slow drag near a corner doesn't flicker (hyst 40)", tried[40] <= 1, `orientation changes while wandering +-18px across the diagonal: ${JSON.stringify(tried)} (by hysteresis px)`);
}

/* ---------- 4. never leaves the visible desktop: past every edge, both orientations ---------- */
{
  const page = await newPage(); await collapseApp(page);
  const targets = { left: [-400, 420], right: [1840, 420], top: [720, -300], bottom: [720, 1250] };
  let bad = [];
  for (const start of ["right", "bottom"]) {
    for (const [edge, [x, y]] of Object.entries(targets)) {
      // put the bar on the starting dock
      let b = await barState(page);
      if (b.zone !== start) { const h = await handlePt(page); await page.mouse.move(h.x, h.y); await page.mouse.down(); await page.mouse.move(start === "right" ? 1380 : 720, start === "right" ? 420 : 790, { steps: 20 }); await page.mouse.up(); await settle(page, 700); }
      await page.evaluate(() => (window.__frames.length = 0));
      const h = await handlePt(page); await page.mouse.move(h.x, h.y); await page.mouse.down();
      await page.mouse.move(x, y, { steps: 25 }); await page.waitForTimeout(300); await page.mouse.up(); await settle(page, 700);
      const fs = await frames(page);
      const out = fs.filter((f) => outside(f.s.panel));
      if (out.length) bad.push(`${start}->${edge}: ${out.length} frames, e.g. ${JSON.stringify((({ l, t, r, b }) => ({ l, t, r, b }))(out[0].s.panel))} mode=${out[0].bar && out[0].bar.mode}`);
      b = await barState(page);
      const R = b.R; if (R.x < M_(0) || R.y < 33 || R.x + R.w > 1440 || R.y + R.h > 809) bad.push(`${start}->${edge}: rest outside`);
    }
  }
  check("bar stays inside the visible desktop on every frame (8 drags past edges)", !bad.length, bad.slice(0, 4).join("; "));
  await page.context().close();
}
function M_(v) { return v; }

/* ---------- 5. grabbing mid-animation doesn't jump ---------- */
{
  const page = await newPage(); await collapseApp(page);
  const h = await handlePt(page); await page.mouse.move(h.x, h.y); await page.mouse.down();
  await page.mouse.move(900, 500, { steps: 8 }); await page.mouse.up(); // released mid-screen: springs to a dock
  await page.waitForTimeout(150); // late in the spring, still moving
  const b = await barState(page); const p = b.mm < 0.5 ? { x: b.R.x + b.R.w / 2, y: b.R.y + 40 } : { x: b.R.x + 40, y: b.R.y + b.R.h / 2 };
  await page.mouse.move(p.x, p.y); await mark(page, "catch"); await page.mouse.down();
  await page.mouse.move(p.x + 30, p.y - 30, { steps: 6 }); const grabbed = (await barState(page)).mode; await page.waitForTimeout(150); await page.mouse.up(); await settle(page, 700);
  const fs = await frames(page), m = (await marks(page)).find((x) => x.l === "catch").t;
  // the step across the catch must be no bigger than the spring's own last step (it stops where
  // it is), and once held it only moves as far as the pointer does
  const fsP = fs.filter((f) => f.s.panel), k = fsP.findIndex((f) => f.t >= m)
  const step = (i) => Math.hypot(fsP[i].s.panel.x - fsP[i - 1].s.panel.x, fsP[i].s.panel.y - fsP[i - 1].s.panel.y)
  const before = step(k - 1), across = step(k), after = Math.max(...[1, 2, 3, 4, 5, 6].map((j) => step(k + j)))
  check("grabbing mid-animation doesn't jump", across <= before + 1 && after < 16 && b.mode === "spring" && grabbed === "drag", `caught while ${b.mode}, then ${grabbed}; spring step before ${before.toFixed(1)}px, across the catch ${across.toFixed(1)}px, largest held step ${after.toFixed(1)}px`);
  await page.context().close();
}

/* ---------- 6. jiggles under the thresholds don't start drags ---------- */
{
  const page = await newPage(); await collapseApp(page);
  const before = (await barState(page)).R;
  let h = await handlePt(page); await page.mouse.move(h.x, h.y); await page.mouse.down(); await page.mouse.move(h.x + 2.5, h.y + 2.5, { steps: 3 }); // 3.5px
  const m1 = (await barState(page)).mode; await page.mouse.up(); await settle(page, 200);
  check("handle: a 3.5px jiggle is not a drag", m1 !== "drag" && Math.abs((await barState(page)).R.x - before.x) < 0.5, `mode while held: ${m1}`);
  h = await handlePt(page); await page.mouse.move(h.x, h.y); await page.mouse.down(); await page.mouse.move(h.x + 3.6, h.y + 3.6, { steps: 3 }); // 5.1px
  const m2 = (await barState(page)).mode; await page.mouse.up(); await settle(page, 800);
  check("handle: 5px is a drag", m2 === "drag", `mode: ${m2}`);
  let c = await cellPt(page, 1); await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 5, c.y + 5, { steps: 3 }); // 7.1px
  const m3 = (await barState(page)).mode; await page.mouse.up(); await settle(page, 900);
  const opened = await page.evaluate(() => +document.getElementById("app").style.opacity > 0.5);
  check("avatar: a 7px wobble is still a click (opens the app), not a drag", m3 !== "drag" && opened, `mode while held: ${m3}, app opened: ${opened}`);
  await collapseApp(page);
  c = await cellPt(page, 1); await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 6.5, c.y + 6.5, { steps: 3 }); // 9.2px
  const m4 = (await barState(page)).mode; await page.mouse.up(); await settle(page, 800);
  check("avatar: 9px is a drag", m4 === "drag", `mode: ${m4}`);
  // hit areas: the handle's invisible extension above the column catches a press
  h = await handlePt(page); const b = await barState(page);
  const ext = b.mm < 0.5 ? { x: h.x, y: b.R.y - 15 } : { x: b.R.x - 15, y: h.y };
  const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id || document.elementFromPoint(x, y)?.className, ext);
  check("handle hit area extends outside the bar (44x44)", hit === "griphit", `element 15px beyond the leading edge: ${hit}`);
  await page.context().close();
}

/* ---------- 7. reduced motion: no travel, a fade or an instant change ---------- */
{
  const page = await newPage({ reduced: true });
  await page.mouse.move(1300, 600); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(1500);
  const appScaled = (await frames(page)).some((f) => f.appT && f.appT !== "scale(1.0000)" && f.appT !== "scale(1)");
  const h = await handlePt(page); await page.mouse.move(h.x, h.y); await page.mouse.down(); await page.mouse.move(700, 700, { steps: 15 });
  await mark(page, "drop"); await page.mouse.up(); await settle(page, 600);
  const fs = await frames(page), m = (await marks(page)).find((x) => x.l === "drop").t;
  const after = fs.filter((f) => f.t >= m && f.s.panel && f.s.panel.o > 0.02);
  const positions = []; for (const f of after) { const k = `${Math.round(f.s.panel.l)},${Math.round(f.s.panel.t)}`; if (positions[positions.length - 1] !== k) positions.push(k); }
  check("reduced motion: app never scales, the drop is fade-out / jump / fade-in", !appScaled && positions.length <= 2, `distinct visible positions after release: ${positions.length} (${positions.join(" -> ")}); app scaled: ${appScaled}`);
  await page.context().close();
}

/* ---------- 8. head-turn follows the cursor; sidebar row hover sets and clears ---------- */
{
  const page = await newPage();
  const rowAv = async (i) => page.evaluate((i) => { const r = document.querySelectorAll("#sb .sbrow")[i].querySelector(".av").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, i);
  const rowBg = (i) => page.evaluate((i) => document.querySelectorAll("#sb .sbrow")[i].style.background, i);
  const a = await rowAv(1); await page.mouse.move(a.x + 120, a.y + 10, { steps: 5 }); await page.waitForTimeout(400);
  const on = await avPose(page, "#sb .sbrow:nth-child(2) .av"), bgOn = await rowBg(1);
  await page.mouse.move(700, 450, { steps: 5 }); await page.waitForTimeout(500);
  const off = await avPose(page, "#sb .sbrow:nth-child(2) .av"), bgOff = await rowBg(1);
  check("sidebar row: the bot turns and looks at the cursor, then returns to rest", on.sx > 2.5 && Math.abs(on.tilt - (REST.inbox + TURN.inbox)) < 1 && Math.abs(off.tilt - REST.inbox) < 0.3 && Math.abs(off.fx - 2.9) < 0.2, `hovered: tilt ${on.tilt}, eyes on screen (${on.sx.toFixed(1)}, ${on.sy.toFixed(1)}); after leave: tilt ${off.tilt}, eyes (${off.fx}, ${off.fy})`);
  check("sidebar row: hover fill #202020 on, then off", /^rgb\(32, 32, 32\)$|rgba\(32, 32, 32, 1\)/.test(bgOn) && /, 0\)$/.test(bgOff), `hovered ${bgOn}, after leave ${bgOff}`);
  await collapseApp(page);
  const c = await cellPt(page, 1); await page.mouse.move(c.x, c.y - 40, { steps: 3 }); await page.mouse.move(c.x - 5, c.y + 15, { steps: 3 }); await page.waitForTimeout(400);
  const bOn = await avPose(page, "#cells .cell:nth-child(2) .av"); await page.mouse.move(700, 450, { steps: 5 }); await page.waitForTimeout(500);
  const bOff = await avPose(page, "#cells .cell:nth-child(2) .av");
  check("bar avatar: the bot turns and looks at the cursor, then returns to rest", bOn.sy > 2.5 && Math.abs(bOn.tilt - (REST.inbox + TURN.inbox)) < 1 && Math.abs(bOff.tilt - REST.inbox) < 0.3, `hovered: tilt ${bOn.tilt}, eyes on screen (${bOn.sx.toFixed(1)}, ${bOn.sy.toFixed(1)}); after leave: tilt ${bOff.tilt}`);
  await page.context().close();
}

/* ---------- 9. (a) after a drag and a morph, no tooltip until the pointer actually moves ---------- */
{
  const page = await newPage(); await collapseApp(page);
  // grab avatar 2 and drag it to the bottom (orientation morph); the pointer ends over an avatar
  let c = await cellPt(page, 2); await page.mouse.move(c.x, c.y); await page.mouse.down();
  await page.mouse.move(c.x - 200, c.y + 150, { steps: 10 }); await page.mouse.move(700, 770, { steps: 14 });
  await mark(page, "release"); await page.mouse.up();
  await page.waitForTimeout(900); // spring + morph done, pointer has not moved
  const st = await barState(page);
  const under = await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); return !!el && !!el.closest("#fp"); }, { x: 700, y: 770 });
  const fs = await frames(page), m = (await marks(page)).find((x) => x.l === "release").t;
  const tipShown = fs.filter((f) => f.t >= m).some((f) => Object.keys(f.s).some((k) => k.startsWith("tip") && f.s[k].o > 0.01));
  const fillShown = await page.evaluate(() => [...document.querySelectorAll("#cells .cell")].some((c) => c.style.background && !/, 0\)$/.test(c.style.background)));
  const cellNow = await page.evaluate(() => { const r = document.querySelector("#fp .surf").getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
  check("(a) no tooltip or hover during drag, morph and settle", st.mode === "rest" && !tipShown && !fillShown, `pointer over the bar after settling: ${under}; tooltip shown: ${tipShown}; hover fill: ${fillShown}`);
  await page.mouse.move(701.5, 770.5); await page.waitForTimeout(300);
  const tipAfter = await page.evaluate(() => [...document.querySelectorAll(".tip")].some((el) => el.style.display === "block" && +el.style.opacity > 0.5));
  check("(a) ...and the tooltip appears once the pointer moves over an avatar", !under || tipAfter, `tooltip after a 2px move: ${tipAfter}`);
  await page.context().close();
}

/* ---------- 10. (b) head-turn: still at rest, turns + looks on hover (~0.15s), others hold still ---------- */
{
  const page = await newPage();
  const sel = "#sb .sbrow:nth-child(6) .av", other = "#sb .sbrow:nth-child(5) .av"; // Movies (cone), Calendar
  const rest = []; for (let k = 0; k < 5; k++) { rest.push(JSON.stringify(await avPose(page, sel))); await page.waitForTimeout(60); }
  const c = await page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  const otherBefore = JSON.stringify(await avPose(page, other));
  await page.mouse.move(c.x, c.y + 14);
  const t0 = Date.now(); let settledAt = null;
  for (let k = 0; k < 20; k++) { const p = await avPose(page, sel); if (settledAt === null && Math.abs(p.tilt - (REST.writer + TURN.writer)) < 0.4) settledAt = Date.now() - t0; await page.waitForTimeout(15); }
  const held = await avPose(page, sel), otherDuring = JSON.stringify(await avPose(page, other));
  await page.mouse.move(c.x + 300, c.y + 300); await page.waitForTimeout(400);
  const back = await avPose(page, sel);
  const ok = new Set(rest).size === 1 && Math.abs(held.tilt - (REST.writer + TURN.writer)) < 0.3 && held.sy > 2.5 && otherBefore === otherDuring && Math.abs(back.tilt - REST.writer) < 0.2 && settledAt !== null && settledAt < 250;
  check("(b) head-turn: still at rest; the hovered bot turns upright and looks at the cursor; others hold still; back to rest on leave", ok, `rest static: ${new Set(rest).size === 1}; hover tilt ${held.tilt} (rest ${REST.writer} + turn ${TURN.writer}), eyes on screen (${held.sx.toFixed(1)}, ${held.sy.toFixed(1)}); settled ~${settledAt}ms (incl. polling latency); neighbour unchanged: ${otherBefore === otherDuring}; after leave tilt ${back.tilt}`);
  await page.context().close();
}

/* ---------- 11. (c) app <-> browser switching is instant ---------- */
{
  const page = await newPage();
  await page.mouse.move(1300, 600); await mark(page, "away"); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(1500);
  const c = await cellPt(page, 1); await page.mouse.move(c.x, c.y); await mark(page, "back"); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(600);
  const fs = await frames(page), ms = await marks(page);
  const at = (l) => ms.find((x) => x.l === l).t;
  const gone = fs.find((f) => f.t >= at("away") && f.s.app.o < 0.05), back = fs.find((f) => f.t >= at("back") && f.s.app.o > 0.95);
  const dGone = gone.t - at("away"), dBack = back.t - at("back");
  check("(c) app/browser switch completes in under 100ms", dGone < 100 && dBack < 100, `hide ${dGone.toFixed(0)}ms, show ${dBack.toFixed(0)}ms (first frame after the click)`);
  await page.context().close();
}

/* ---------- 12. (d) bar and sidebar avatars are the same component, with identical colours ---------- */
{
  const page = await newPage();
  const side = await page.evaluate(() => [...document.querySelectorAll("#sb .sbrow .av")].map((s) => ({ bot: s.dataset.bot, fill: s.querySelector(".unit path").getAttribute("fill"), d: s.querySelector(".unit path").getAttribute("d").length })));
  await collapseApp(page);
  const bar = await page.evaluate(() => [...document.querySelectorAll("#cells .cell .av")].map((s) => ({ bot: s.dataset.bot, fill: s.querySelector(".unit path").getAttribute("fill"), d: s.querySelector(".unit path").getAttribute("d").length, op: getComputedStyle(s).opacity, filter: getComputedStyle(s).filter, blend: getComputedStyle(s).mixBlendMode })));
  const same = side.every((v, i) => v.fill === bar[i].fill && v.d === bar[i].d);
  const clean = bar.every((v) => v.op === "1" && v.filter === "none" && v.blend === "normal");
  check("(d) bar avatars = sidebar avatars (same shape, same P3 fill, no opacity/filter/blend)", same && clean, side.map((v, i) => `${v.bot}:${v.fill === bar[i].fill ? "same" : "DIFF"}`).join(" "));
  await page.context().close();
}

/* ---------- 13. (e) every bot looks at the cursor (eyes in screen space, any shape, any tilt) ---------- */
{
  const page = await newPage(); await collapseApp(page);
  const errs = [], bad = [];
  for (let i = 0; i < 6; i++) {
    for (const ang of [0, 90, 180, 270]) {
      const c = await cellPt(page, i), rad = ang * Math.PI / 180;
      await page.mouse.move(c.x, c.y); await page.waitForTimeout(80);
      await page.mouse.move(c.x + Math.cos(rad) * 16, c.y + Math.sin(rad) * 16, { steps: 3 }); await page.waitForTimeout(350);
      const p = await avPose(page, `#cells .cell:nth-child(${i + 1}) .av`);
      let d = Math.atan2(p.sy, p.sx) * 180 / Math.PI - ang; d = ((d + 540) % 360) - 180;
      errs.push(Math.abs(d)); if (Math.abs(d) > 20) bad.push(`${p.bot} at ${ang}deg looks ${(Math.atan2(p.sy, p.sx) * 180 / Math.PI).toFixed(0)}deg`);
    }
  }
  check("(e) every bar avatar's eyes point at the cursor (4 directions x 6 bots)", !bad.length, bad.length ? bad.join("; ") : `largest angle error ${Math.max(...errs).toFixed(1)}deg`);
  await page.context().close();
}

/* ---------- 15. each avatar is one unit: eyes inside the rotating body; no blink or squash ---------- */
{
  const page = await newPage(); await collapseApp(page);
  const bad = [];
  for (let k = 0; k < 30; k++) {
    const i = k % 6, c = await cellPt(page, i);
    await page.mouse.move(c.x + Math.cos(k) * 15, c.y + Math.sin(k) * 15); await page.waitForTimeout(50);
    const r = await page.evaluate(() => [...document.querySelectorAll(".av")].filter((s) => s.querySelector(".unit")).map((s) => {
      const face = s.querySelector(".face"), unit = s.querySelector(".unit");
      return { inUnit: unit.contains(face), rectT: [...face.querySelectorAll("rect")].map((r) => r.style.transform).join(""), faceT: face.getAttribute("transform") };
    }));
    for (const e of r) {
      if (!e.inUnit) bad.push("eyes outside the rotating unit");
      if (e.rectT) bad.push(`eye scale/blink "${e.rectT}"`);
      if (!/^translate\([-\d.]+ [-\d.]+\)$/.test(e.faceT)) bad.push(`face transform "${e.faceT}"`);
    }
  }
  check("avatar = one unit: eyes rotate with the body, move by translation, no blink/squash", !bad.length, bad.slice(0, 3).join("; ") || "30 samples across all bots");
  await page.context().close();
}

/* ---------- 16. layering: wallpaper < windows (+ shadows) < Dock < menu bar < bot bar ---------- */
{
  const page = await newPage();
  const z = await page.evaluate(() => { const zi = (s) => +getComputedStyle(document.querySelector(s)).zIndex; return { cr: zi("#browser"), app: zi("#app"), dock: zi("#dock"), mb: zi("#mb"), bar: zi("#fp") }; });
  const order = z.cr < z.app && z.app < z.dock && z.dock < z.mb && z.mb < z.bar;
  // the Dock's opaque icons look the same whether or not the Grok Bot window is open: a shadow
  // drawn above the Dock would darken them (its translucent glass may show a shadow beneath it)
  const icon = await page.evaluate(() => { const r = document.querySelectorAll("#dock .ti img")[2].getBoundingClientRect(); return { x: Math.round(r.x + r.width * 0.3), y: Math.round(r.y + r.height * 0.3), width: Math.round(r.width * 0.4), height: Math.round(r.height * 0.4) }; });
  const dockPx = async () => { await page.screenshot({ path: `${OUT}/z-tmp.png`, clip: icon }); return (await import("node:fs")).readFileSync(`${OUT}/z-tmp.png`).toString("base64"); };
  const withApp = await dockPx(); await collapseApp(page); const noApp = await dockPx();
  const shadows = await page.evaluate(() => ["#browser", "#app"].map((s) => (getComputedStyle(document.querySelector(s)).boxShadow.match(/rgba?\(/g) || []).length));
  check("layering: windows < Dock < menu bar < bar; no window shadow over the Dock; every window has its own shadow", order && withApp === noApp && shadows.every((n) => n >= 4), `z ${JSON.stringify(z)}, Dock identical with/without the app window: ${withApp === noApp}, shadow layers ${shadows}`);
  await page.context().close();
}

/* ---------- 17. stage scales to fit (16:10, centred, never cropped), wallpaper all around ---------- */
{
  const res = [];
  for (const [name, w, h] of [["wide", 1920, 820], ["tall", 1000, 1200], ["laptop", 1366, 768]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } }); const page = await ctx.newPage();
    await page.goto(URL); await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/stage-${name}-${w}x${h}.png` });
    const r = await page.evaluate(() => {
      const d = document.getElementById("desk").getBoundingClientRect(), dock = document.getElementById("dock").getBoundingClientRect();
      return { d: [d.left, d.top, d.right, d.bottom], dockGap: d.bottom - dock.bottom, bg: getComputedStyle(document.body).backgroundImage };
    });
    const [l, t, rr, bb] = r.d, sw = rr - l, sh = bb - t, s = Math.min(w / 1440, h / 900);
    const ok = Math.abs(sw / sh - 1.6) < 0.002 && l >= -0.5 && t >= -0.5 && rr <= w + 0.5 && bb <= h + 0.5 // whole stage visible, 16:10
      && (Math.abs(sw - w) < 1 || Math.abs(sh - h) < 1) // fits the limiting direction
      && Math.abs(l - (w - rr)) < 1 && Math.abs(t - (h - bb)) < 1 // centred
      && Math.abs(r.dockGap - 5 * s) < 1 // Dock on the stage's bottom
      && /tahoe\.jpg/.test(r.bg); // letterbox shows the wallpaper, not a plain colour
    res.push({ name, w, h, ok, stage: [Math.round(l), Math.round(t), Math.round(sw), Math.round(sh)] });
    await ctx.close();
  }
  check("stage: 16:10, scaled to fit, centred, never cropped; wallpaper all around (wide, tall, laptop)", res.every((r) => r.ok), JSON.stringify(res));
}

/* ---------- 14. (f) the bar leaves quickly when you click back to the app ---------- */
{
  const page = await newPage(); await collapseApp(page);
  const c = await cellPt(page, 1); await page.mouse.move(c.x, c.y); await mark(page, "back"); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(500);
  const fs = await frames(page), m = (await marks(page)).find((x) => x.l === "back").t;
  const gone = fs.find((f) => f.t >= m && (!f.s.panel || f.s.panel.o < 0.02));
  const dt = gone ? gone.t - m : 999;
  check("(f) bar fade-out on return to the app takes 100-150ms", dt <= 170, `bar gone ${dt.toFixed(0)}ms after the click (120ms ease-out + frame latency)`);
  await page.context().close();
}

await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\nFAIL: ${failed} of ${results.length} checks` : `\nPASS: all ${results.length} checks`);
process.exit(failed ? 1 : 0);
