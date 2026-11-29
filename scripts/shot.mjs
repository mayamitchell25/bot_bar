// node scripts/shot.mjs url out.png [clickAway] [waitMs]
import { chromium } from "playwright-core";
const [url, out, click, wait = "600"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => console.log("pageerror:", e.message));
await page.goto(url); await page.waitForTimeout(500);
if (click) { await page.mouse.click(1300, 600); }
await page.waitForTimeout(+wait);
await page.screenshot({ path: out });
await browser.close();
