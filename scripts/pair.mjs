// node scripts/pair.mjs out.png "label|a.png|b.png|x,y,w,h|scale[|x,y,w,h for b]" ...  (a = demo, b = live)
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
const [out, ...rows] = process.argv.slice(2);
const crop = (f, [x, y, w, h], s) => `<div style="width:${w * s}px;height:${h * s}px;overflow:hidden;position:relative"><img src="data:image/png;base64,${readFileSync(f).toString("base64")}" style="position:absolute;left:${-x * s}px;top:${-y * s}px;width:${1440 * s}px"></div>`;
const html = rows.map((r) => { const [l, a, b, box, s, boxB] = r.split("|"); const bx = box.split(",").map(Number), by = (boxB || box).split(",").map(Number); return `<div class=r><b>${l}</b><div><i>demo.html</i>${crop(a, bx, +s)}</div><div><i>index.html (live)</i>${crop(b, by, +s)}</div></div>`; }).join("");
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 400 } });
await page.setContent(`<body style="margin:0;padding:8px;background:#777;font:12px sans-serif;color:#fff">${html}<style>.r{display:flex;gap:10px;margin-bottom:10px}.r>b{width:60px}i{display:block}</style></body>`);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
