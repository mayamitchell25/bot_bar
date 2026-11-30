// Frame strip, reference clip vs mock, for a hover turn (in and out), 10fps.
// node scripts/turn-strip.mjs <url> <out.png> <label> <refY> <refT0,refT1,...> <botIndex>
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import { slowInit, setSlow } from "./slowmo.mjs";
const [url, out, label, refY, refTimes, botIndex] = process.argv.slice(2);
const SLOW = 5;
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await page.addInitScript(slowInit);
const cdp = await page.context().newCDPSession(page); await cdp.send("Animation.enable");
await page.goto(url); await page.waitForTimeout(800);
const c = await page.evaluate((i) => { const r = document.querySelectorAll("#sb .sbrow .av")[i].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, +botIndex);
const clip = { x: c.x - 28, y: c.y - 28, width: 56, height: 56 };
await page.mouse.move(c.x + 60, c.y - 60); await page.waitForTimeout(300);
await setSlow(page, cdp, SLOW);
const mock = [];
const snap = async (tag) => mock.push([tag, (await page.screenshot({ clip })).toString("base64")]);
await snap("rest");
await page.mouse.move(c.x, c.y + 14); // cursor just below the centre, as in the clip
for (let k = 1; k <= 4; k++) { await page.waitForTimeout(100 * SLOW / 2); await snap(`+${k * 50}ms`); }
await page.waitForTimeout(400 * SLOW / 2); await snap("held");
await page.mouse.move(c.x + 60, c.y + 200);
for (let k = 1; k <= 3; k++) { await page.waitForTimeout(100 * SLOW / 2); await snap(`out +${k * 50}ms`); }
const refs = refTimes.split(",").map((t) => [t, readFileSync(`recordings/eyeref/f${(+t).toFixed(1).padStart(5, "0")}.png`).toString("base64")]);
const p2 = await browser.newPage({ viewport: { width: 1200, height: 300 } });
const cell = (tag, src, style = "") => `<div class=c><i>${tag}</i><div class=f style="${style}"><img src="data:image/png;base64,${src}"></div></div>`;
await p2.setContent(`<body style="margin:0;padding:8px;background:#444;color:#eee;font:11px sans-serif"><b>${label}: clip (top) vs mock (bottom)</b>
<div class=r>${refs.map(([t, d]) => cell(t + "s", d, `--y:${-(+refY - 56)}px`)).join("")}</div><div class=r>${mock.map(([t, d]) => cell(t, d)).join("")}</div>
<style>.r{display:flex;gap:6px;margin:6px 0}.c{display:flex;flex-direction:column}.f{width:112px;height:112px;overflow:hidden;position:relative}.r:first-of-type .f img{position:absolute;left:-29px;top:var(--y)}.r:last-of-type .f img{width:112px;height:112px}</style></body>`);
await p2.screenshot({ path: out, fullPage: true });
await browser.close();
