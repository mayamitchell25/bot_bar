// Fits font size + weight to measured ink widths (pt): node scripts/fit-type.mjs "label|text1:w1,text2:w2" ...
import { chromium } from "playwright-core";
// optional third field: "cap:9.5" (cap height, pt) or "x:6.5" (x-height, pt) as a second constraint
const specs = process.argv.slice(2).map((s) => { const [label, list, h] = s.split("|"); return { label, h: h ? { k: h.split(":")[0], v: +h.split(":")[1] } : null, words: list.split(",").map((p) => { const i = p.lastIndexOf(":"); return [p.slice(0, i), +p.slice(i + 1)]; }) }; });
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage();
const res = await page.evaluate((specs) => {
  const g = document.createElement("canvas").getContext("2d");
  return specs.map(({ label, words, h }) => {
    let best = null;
    for (const w of [300, 400, 500, 590, 600, 700]) for (let s = 9; s <= 18; s += 0.25) {
      g.font = `${w} ${s}px -apple-system, system-ui, sans-serif`;
      let err = 0; for (const [t, target] of words) { const m = g.measureText(t); const ink = m.actualBoundingBoxLeft + m.actualBoundingBoxRight; err += ((ink - target) / target) ** 2; }
      let n = words.length
      if (h) { const m = g.measureText(h.k === "cap" ? "H" : "x"); err += ((m.actualBoundingBoxAscent - h.v) / h.v) ** 2; n++ }
      err = Math.sqrt(err / n);
      if (!best || err < best.err) best = { w, s, err };
    }
    // also the best size per weight, to see how distinct the weights are
    const per = {}; for (const w of [400, 500, 590, 600, 700]) { let b = null; for (let s = 9; s <= 18; s += 0.25) { g.font = `${w} ${s}px -apple-system, system-ui, sans-serif`; let err = 0; for (const [t, target] of words) { const m = g.measureText(t); err += (((m.actualBoundingBoxLeft + m.actualBoundingBoxRight) - target) / target) ** 2; } let n = words.length; if (h) { const m = g.measureText(h.k === "cap" ? "H" : "x"); err += ((m.actualBoundingBoxAscent - h.v) / h.v) ** 2; n++ } err = Math.sqrt(err / n); if (!b || err < b.err) b = { s, err: +err.toFixed(4) }; } per[w] = b; }
    return { label, best: { ...best, err: +best.err.toFixed(4) }, per };
  });
}, specs);
for (const r of res) console.log(r.label.padEnd(14), JSON.stringify(r.best), " per weight:", JSON.stringify(r.per));
await browser.close();
