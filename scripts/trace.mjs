// Like quick.mjs but dumps per-frame samples of given ids around a mark.
import { chromium } from "playwright-core";
const [stepsJson, markPrefix, idsCsv] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => console.log("pageerror:", e.message));
await page.goto(process.env.URL ?? "http://localhost:5174/?probe");
await page.waitForTimeout(800);
await page.evaluate(() => __probe.reset());
for (const s of JSON.parse(stepsJson)) {
  if (s.click) await page.evaluate((sel) => document.querySelector(sel).click(), s.click);
  if (s.mouse) await page.mouse.move(...s.mouse, { steps: s.steps ?? 1 });
  if (s.down) await page.mouse.down();
  if (s.up) await page.mouse.up();
  await page.waitForTimeout(s.wait ?? 0);
}
await page.evaluate(([a,b]) => { globalThis.FROM = a; globalThis.TO = b; }, [process.env.FROM ?? -50, process.env.TO ?? 500]);
const rows = await page.evaluate(([prefix, ids]) => {
  const m = __probe.marks.find((m) => m.label.startsWith(prefix));
  return __probe.frames
    .filter((f) => f.t > m.t + (+(globalThis.FROM ?? -50)) && f.t < m.t + (+(globalThis.TO ?? 500)))
    .map((f) => [Math.round(f.t - m.t), ...ids.map((id) => { const s = f.s[id]; return s ? `${s.x.toFixed(0)},${s.y.toFixed(0)} ${s.w.toFixed(0)}x${s.h.toFixed(0)} o${s.o.toFixed(2)}` : "-"; })].join(" | "));
}, [markPrefix, idsCsv.split(",")]);
console.log(rows.join("\n"));
await browser.close();
