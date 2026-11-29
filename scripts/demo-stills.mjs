// Freeze demo.html at given times (#t=) and screenshot: node scripts/demo-stills.mjs url outDir name=t ...
import { chromium } from "playwright-core";
const [url, out, ...pairs] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
for (const p of pairs) {
  const [n, t] = p.split("=");
  await page.goto(`${url}#t=${t}`); await page.reload(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/demo-${n}.png` });
}
await browser.close();
