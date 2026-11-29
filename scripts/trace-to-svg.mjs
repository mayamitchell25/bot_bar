// Turns traced outlines (scripts/measure.mjs avatars output) into smooth SVG paths, eyes as cutouts.
// node scripts/trace-to-svg.mjs recordings/avatars.json [scale units/px] -> JSON { name: { d, eyes:[{x,y,w,h,rot}], gaze:{x,y} } }
import { readFileSync } from "node:fs";
const data = JSON.parse(readFileSync(process.argv[2], "utf8"));
const S = +(process.argv[3] ?? 26 / 66); // demo's circle is 26 units across; the real edm circle is 66px (2x)
const out = {};
for (const [name, a] of Object.entries(data)) {
  // light smoothing of the radius around the ring (3-tap) to remove pixel noise, keep shape
  const ring = a.ring, n = ring.length;
  const pol = ring.map(([x, y]) => [Math.atan2(y, x), Math.hypot(x, y)]);
  const sm = pol.map(([t], i) => [t, (pol[(i - 1 + n) % n][1] + 2 * pol[i][1] + pol[(i + 1) % n][1]) / 4]);
  const P = sm.map(([t, r]) => [20 + Math.cos(t) * r * S, 20 + Math.sin(t) * r * S]);
  // Catmull-Rom -> cubic Bezier (closed)
  let d = `M${P[0][0].toFixed(2)} ${P[0][1].toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(2)} ${c1[1].toFixed(2)} ${c2[0].toFixed(2)} ${c2[1].toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  d += "Z";
  // eyes: capsules from the ellipse-equivalent axes; the pair sits on the body centroid at rest,
  // and the measured offset of the pair from the centroid is the gaze (the real bots were all
  // looking up-right at the cursor when the screenshot was taken)
  const e = a.eyes.slice(0, 2), mid = { x: (e[0].cx + e[1].cx) / 2, y: (e[0].cy + e[1].cy) / 2 };
  const eyes = e.map((v) => ({ x: +(20 + (v.cx - mid.x) * S).toFixed(2), y: +(20 + (v.cy - mid.y) * S).toFixed(2), w: +(v.short * S).toFixed(2), h: +(v.long * S).toFixed(2), rot: +(v.axisDeg - 90).toFixed(1) }));
  out[name] = { d, eyes, gaze: { x: +(mid.x * S).toFixed(2), y: +(mid.y * S).toFixed(2) }, body: a.body, bbox: a.bbox.map((v) => +(v * S).toFixed(2)) };
}
console.log(JSON.stringify(out));
