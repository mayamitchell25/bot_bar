// Verification grid: each bot's sidebar avatar at rest and with the cursor left/right/up/down,
// next to the matching avatar cropped from assets/ref-sidebar.png. 2x render.
// node scripts/gaze-grid.mjs <url> <out.png>
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
const [url, out] = process.argv.slice(2);
const REF = { research: [76, 712], inbox: [76, 944], design: [72, 1522], support: [76, 1176], calendar: [76, 480], writer: [85, 834] };
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await page.goto(url); await page.waitForTimeout(800);
const shots = {};
const bots = await page.evaluate(() => [...document.querySelectorAll("#sb .sbrow .av")].map((s) => s.dataset.bot));
for (let i = 0; i < bots.length; i++) {
  const c = await page.evaluate((i) => { const r = document.querySelectorAll("#sb .sbrow .av")[i].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, i);
  const clip = { x: c.x - 24, y: c.y - 24, width: 48, height: 48 };
  shots[bots[i]] = [];
  await page.mouse.move(700, 600); await page.waitForTimeout(500);
  shots[bots[i]].push(["rest", (await page.screenshot({ clip })).toString("base64")]);
  for (const [name, dx, dy] of [["left", -21, 0], ["right", 40, 0], ["up", 0, -22], ["down", 0, 22]]) {
    await page.mouse.move(c.x, c.y, { steps: 2 }); await page.mouse.move(c.x + dx, c.y + dy, { steps: 2 }); await page.waitForTimeout(400);
    shots[bots[i]].push([name, (await page.screenshot({ clip })).toString("base64")]);
  }
}
const ref = readFileSync("assets/ref-sidebar.png").toString("base64");
const rows = bots.map((b) => `<div class=r><b>${b}</b><div class=c><i>ref</i><div class=ref style="background-position:${-(REF[b][0] - 48)}px ${-(REF[b][1] - 48)}px"></div></div>${shots[b].map(([n, d]) => `<div class=c><i>${n}</i><img src="data:image/png;base64,${d}"></div>`).join("")}</div>`).join("");
const p2 = await browser.newPage({ viewport: { width: 900, height: 400 } });
await p2.setContent(`<body style="margin:0;padding:8px;background:#333;color:#ddd;font:11px sans-serif">${rows}<style>.r{display:flex;gap:6px;align-items:flex-end;margin-bottom:6px}.r>b{width:64px}.c{display:flex;flex-direction:column;gap:2px}img,.ref{width:96px;height:96px;display:block}.ref{background-image:url(data:image/png;base64,${ref});background-repeat:no-repeat}</style></body>`);
await p2.screenshot({ path: out, fullPage: true });
await browser.close();
