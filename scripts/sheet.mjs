// Contact sheet: node scripts/sheet.mjs out.png zoom img1.png img2.png ...
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
const [out, zoom, ...files] = process.argv.slice(2);
const imgs = files
  .map((f, i) => `<figure><img src="data:image/${f.endsWith(".jpg") ? "jpeg" : "png"};base64,${readFileSync(f).toString("base64")}" style="zoom:${zoom}"><figcaption>${i}</figcaption></figure>`)
  .join("");
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 400 } });
await page.setContent(`<body style="margin:0;background:#888;display:flex;flex-wrap:wrap;gap:6px;padding:6px;font:12px sans-serif">${imgs}<style>figure{margin:0;text-align:center}img{display:block;image-rendering:pixelated}</style></body>`);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
