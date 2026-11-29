// Capture in-between frames of one transition in slow motion.
// node scripts/frames.mjs <name> '<setup steps json>' '<trigger json step>' [count] [gapMs]
import { chromium } from "playwright-core";
import { slowInit, setSlow } from "./slowmo.mjs";
const [name, setup = "[]", trigger = "{}", count = "8", gap = "120"] = process.argv.slice(2);
const URL = process.env.URL ?? "http://localhost:5173/";
const OUT = process.env.OUT ?? "/tmp";
const SLOW = +(process.env.SLOW ?? 10);
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(slowInit);
const cdp = await page.context().newCDPSession(page);
await cdp.send("Animation.enable");
await page.goto(URL);
await page.waitForTimeout(700);

async function run(s) {
  if (s.click) await page.evaluate((sel) => document.querySelector(sel).click(), s.click);
  if (s.key) await page.keyboard.press(s.key);
  if (s.hover) await page.hover(s.hover);
  if (s.mouse) await page.mouse.move(...s.mouse, { steps: s.steps ?? 1 });
  if (s.down) await page.mouse.down();
  if (s.up) await page.mouse.up();
  if (s.wait) await page.waitForTimeout(s.wait);
}
for (const s of JSON.parse(setup)) await run({ wait: 900, ...s });
await setSlow(page, cdp, SLOW);
const shots = [];
const t0 = Date.now();
await run(JSON.parse(trigger));
for (let i = 0; i < +count; i++) {
  const p = `${OUT}/${name}-${i}.png`;
  await page.screenshot({ path: p });
  shots.push(`${p}  ~${((Date.now() - t0) / SLOW).toFixed(0)}ms`);
  await page.waitForTimeout(+gap);
}
console.log(shots.join("\n"));
await browser.close();
