// Self-check: plays the demo (press D) in headless Chrome with the frame probe on,
// records every rendered frame (Chrome screencast -> recordings/demo-<ts>/NNNN.jpg), and fails if any transition contains a single-frame cut.
//   npm run dev   (in another terminal)
//   node scripts/selfcheck.mjs [url]   -> recordings/demo-<ts>.webm + report
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";

const URL = process.argv[2] ?? process.env.URL ?? "http://localhost:5173/";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const REDUCED = !!process.env.REDUCED;
mkdirSync("recordings", { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--window-size=1440,900"] });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: REDUCED ? "reduce" : "no-preference",
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(URL + (URL.includes("?") ? "&" : "?") + "probe");
await page.waitForTimeout(1000);

const dir = `recordings/demo-${REDUCED ? "reduced-" : ""}${new Date().toISOString().replace(/[:.]/g, "-")}`;
mkdirSync(dir, { recursive: true });
const cdp = await context.newCDPSession(page);
let n = 0;
const t0 = Date.now();
const index = [];
cdp.on("Page.screencastFrame", async ({ data, sessionId }) => {
  const name = `${String(++n).padStart(4, "0")}.jpg`;
  writeFileSync(`${dir}/${name}`, Buffer.from(data, "base64"));
  index.push(`${name}\t${Date.now() - t0}ms`);
  await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 70, everyNthFrame: 1, maxWidth: 1440, maxHeight: 900 });

await page.evaluate(() => __probe.reset());
await page.keyboard.press("d");
await page.waitForFunction(() => __probe.marks.some((m) => m.label === "demo:end"), null, { timeout: 40000 });
await page.waitForTimeout(500);
const report = await page.evaluate(() => __probe.report());
const marks = await page.evaluate(() => __probe.marks);
await cdp.send("Page.stopScreencast").catch(() => {});
await context.close();
await browser.close();
writeFileSync(`${dir}/index.tsv`, index.join("\n"));
writeFileSync(`${dir}/report.json`, JSON.stringify({ marks, report }, null, 1));
console.log(`recording: ${dir} (${n} frames)`);

let total = 0;
for (const r of report) {
  const shares = Object.values(r.motion).map((v) => v.maxShare);
  const moving = Object.entries(r.motion).filter(([, v]) => v.moving > 0).map(([k, v]) => `${k}(${v.moving}f)`);
  console.log(`${r.label.padEnd(24)} frames=${String(r.frames).padEnd(3)} cuts=${r.issues.length} maxShare=${shares.length ? Math.max(...shares).toFixed(2) : "-"}  ${process.env.V ? moving.join(" ") : ""}`);
  for (const i of r.issues) console.log("    CUT", i.id, i.kind, i.detail);
  if (process.env.V) for (const [k, v] of Object.entries(r.motion)) if (v.maxShare > 0.3) console.log("      ", k, JSON.stringify(v));
  total += r.issues.length;
}
if (errors.length) console.log("page errors:", errors);
console.log(total || errors.length ? `FAIL: ${total} cut(s)` : "PASS: no single-frame cuts");
process.exit(total || errors.length ? 1 : 0);
