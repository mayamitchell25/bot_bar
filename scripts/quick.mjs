import { chromium } from "playwright-core";
const url = process.argv[2] ?? "http://localhost:5174/?probe";
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
await page.goto(url);
await page.waitForTimeout(800);
const steps = JSON.parse(process.argv[3] ?? "[]");
const out = await page.evaluate(async (steps) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  __probe.reset();
  for (const s of steps) {
    if (s.click) document.querySelector(s.click).click();
    await wait(s.wait ?? 1300);
  }
  return { report: __probe.report(), frames: __probe.frames.length };
}, steps);
console.log(JSON.stringify(out, null, 1));
await browser.close();
