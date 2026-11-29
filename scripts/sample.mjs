// Sample pixel colours from images in a common colour space (Display P3), averaging a small patch.
// node scripts/sample.mjs "path|x|y|r" ...  (paths relative to the dev server root; BASE env to override)
import { chromium } from "playwright-core";
const specs = process.argv.slice(2).map((s) => { const [f, x, y, r = "3"] = s.split("|"); return { f, x: +x, y: +y, r: +r }; });
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage();
await page.goto(process.env.BASE ?? "http://localhost:5173/demo.html");
for (const s of specs) {
  const url = "/" + s.f.replace(/^\//, "");
  const out = await page.evaluate(async ({ url, x, y, r }) => {
    const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error("load failed " + url)); img.src = url; });
    const read = (space) => {
      const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const g = c.getContext("2d", { colorSpace: space }); g.drawImage(img, 0, 0);
      const d = g.getImageData(x - r, y - r, 2 * r + 1, 2 * r + 1, { colorSpace: space }).data;
      let R = 0, G = 0, B = 0, n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 250) continue; R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; }
      const h = (v) => Math.round(v / n).toString(16).padStart(2, "0"); return n ? `#${h(R)}${h(G)}${h(B)}` : "transparent";
    };
    return { w: img.naturalWidth, p3: read("display-p3"), srgb: read("srgb") };
  }, { ...s, url });
  console.log(`${s.f.split("/").pop()} @${s.x},${s.y}  p3 ${out.p3}  srgb ${out.srgb}  (${out.w}px)`);
}
await browser.close();
