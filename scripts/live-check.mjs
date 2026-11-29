// Drives the live index.html with real mouse input in headless Chrome, samples every animated
// element each frame, and reports any single-frame cut. Also saves a still of each state.
//   npm run dev  ->  node scripts/live-check.mjs [url] [outDir]
import { chromium } from "playwright-core";
const URL = process.argv[2] ?? "http://localhost:5173/";
const OUT = process.argv[3] ?? "recordings";
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--window-size=1440,900"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => {
  const F = (window.__frames = []);
  const M = (window.__marks = []);
  window.__mark = (l) => M.push({ t: performance.now(), l });
  const vis = (el) => { let o = 1; for (let n = el; n && n !== document.body; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === "none") return 0; o *= +cs.opacity; } return o; };
  const loop = (t) => {
    const s = {};
    const add = (id, el) => { if (!el) return; const r = el.getBoundingClientRect(); s[id] = { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, o: vis(el) }; };
    add("app", document.getElementById("app"));
    add("panel", document.querySelector("#fp .surf"));
    add("handle", document.getElementById("handle"));
    document.querySelectorAll("#cells .cell").forEach((c, i) => { add("cell" + i, c.querySelector(".av")); add("badge" + i, c.querySelector(".badge")); });
    document.querySelectorAll(".tip").forEach((el, i) => add("tip" + i, el));
    F.push({ t, s });
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
await page.goto(URL);
await page.waitForTimeout(800);
const mark = (l) => page.evaluate((l) => window.__mark(l), l);
const shot = (n) => page.screenshot({ path: `${OUT}/live-${n}.png` });
const center = (sel) => page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
const cell = (i) => center(`#cells .cell:nth-child(${i + 1}) .av`);
await shot("app");

await page.mouse.move(760, 610);
await page.mouse.move(1262, 452, { steps: 20 });
await mark("click-away"); await page.mouse.down(); await page.mouse.up();
await page.waitForTimeout(3600);
await shot("vbar");
let c = await cell(3);
await mark("hover-concierge"); await page.mouse.move(c.x, c.y, { steps: 8 });
await page.waitForTimeout(500); await shot("vtip");
c = await cell(2);
await mark("hover-design"); await page.mouse.move(c.x, c.y, { steps: 6 });
await page.waitForTimeout(500);
const h = await center("#handle");
await page.mouse.move(h.x, h.y, { steps: 6 }); await page.waitForTimeout(200);
await mark("grab"); await page.mouse.down();
await page.mouse.move(1100, 520, { steps: 15 }); await page.mouse.move(930, 760, { steps: 15 });
await mark("release"); await page.mouse.up();
await page.waitForTimeout(1300);
await page.mouse.move(700, 600, { steps: 5 });
await shot("hbar");
c = await cell(3);
await mark("hover-concierge-h"); await page.mouse.move(c.x + 7, c.y + 8, { steps: 8 });
await page.waitForTimeout(500); await shot("htip-concierge");
c = await cell(2);
await mark("hover-design-h"); await page.mouse.move(c.x + 7, c.y + 8, { steps: 6 });
await page.waitForTimeout(500); await shot("htip-design");
await mark("click-design"); await page.mouse.down(); await page.mouse.up();
await page.waitForTimeout(1200); await shot("app-design");
// throw it back to the right, then to the left and top
for (const [label, to] of [["throw-right", [1350, 420]], ["throw-left", [80, 450]], ["throw-top", [720, 90]]]) {
  if (label === "throw-right") { await page.mouse.move(400, 300); await mark("click-away-2"); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(1400); }
  const g = await center("#handle");
  await page.mouse.move(g.x, g.y, { steps: 4 }); await page.mouse.down();
  await page.mouse.move(to[0], to[1], { steps: 20 }); await mark(label); await page.mouse.up();
  await page.waitForTimeout(1300);
}
await shot("top");

const { frames, marks } = await page.evaluate(() => ({ frames: window.__frames, marks: window.__marks }));
await browser.close();

// A cut = one frame doing >40% of an element's total change in a window, or a visible pop in/out.
function analyse(fs) {
  const issues = [], ids = new Set(); fs.forEach((f) => Object.keys(f.s).forEach((k) => ids.add(k)));
  for (const id of ids) {
    const st = [];
    for (let i = 1; i < fs.length; i++) {
      const p = fs[i - 1].s[id], q = fs[i].s[id], dt = fs[i].t - fs[i - 1].t;
      if (dt > 40 || !p || !q) continue;
      if (p.o < 0.02 && q.o > 0.5) issues.push(`${id} pops in (${q.o.toFixed(2)})`);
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
let total = 0;
for (const m of marks) {
  const fs = frames.filter((f) => f.t >= m.t && f.t <= m.t + 1300);
  const pointerDriven = m.l === "grab"; // the panel follows the mouse 1:1 while held
  const issues = pointerDriven ? [] : analyse(fs);
  total += issues.length;
  console.log(`${m.l.padEnd(20)} frames=${fs.length} cuts=${issues.length}${issues.length ? "\n   " + issues.join("\n   ") : ""}`);
}
if (errors.length) console.log("page errors:", errors);
console.log(total || errors.length ? `FAIL (${total})` : "PASS: no single-frame cuts");
