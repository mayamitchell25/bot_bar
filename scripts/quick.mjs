// Run a scripted interaction with the frame probe on and print per-transition reports.
// node scripts/quick.mjs '<steps json>'   (steps: click|key|hover|mouse:[x,y]+steps|down|up, wait ms)
import { chromium } from "playwright-core";
const steps = JSON.parse(process.argv[2] ?? "[]");
const URL = process.env.URL ?? "http://localhost:5173/?probe";
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
page.on("pageerror", (e) => console.log("pageerror:", e.message));
await page.goto(URL);
await page.waitForTimeout(800);
await page.evaluate(() => __probe.reset());
for (const s of steps) {
  if (s.click) await page.evaluate((sel) => document.querySelector(sel).click(), s.click);
  if (s.key) await page.keyboard.press(s.key);
  if (s.hover) await page.hover(s.hover);
  if (s.mouse) await page.mouse.move(...s.mouse, { steps: s.steps ?? 1 });
  if (s.down) await page.mouse.down();
  if (s.up) await page.mouse.up();
  await page.waitForTimeout(s.wait ?? 0);
}
const out = await page.evaluate(() => ({ report: __probe.report(), frames: __probe.frames.length }));
const verbose = process.env.V;
for (const r of out.report) {
  const shares = Object.values(r.motion).map((v) => v.maxShare);
  console.log(`${r.label.padEnd(28)} frames=${r.frames} issues=${r.issues.length} maxShare=${shares.length ? Math.max(...shares) : "-"}`);
  for (const i of r.issues) console.log("   ISSUE", i.id, i.kind, i.detail);
  if (verbose) for (const [k, v] of Object.entries(r.motion)) console.log("     ", k, JSON.stringify(v));
}
await browser.close();
