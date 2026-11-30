// Measures the real app from a reference screenshot (2x). Modes:
//   avatars <png> "<name:cx:cy>" ...   trace each avatar: outline (sub-pixel, 0.5 coverage), tilt, eyes, colours
//   boxes <png> x0 y0 x1 y1 <fg-luma-min>  bounding boxes of bright items along x (menu bar items, text runs)
//   rows  <png> x0 y0 x1 y1 <fg-luma-min>  same, along y (text lines)
//   blobs <png> x0 y0 x1 y1 <min-dist>      runs along y of pixels differing from the region's background (any colour)
// Prints JSON. Colours are sampled in Display P3.
import { chromium } from "playwright-core";
const [mode, file, ...rest] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const page = await browser.newPage();
await page.goto(process.env.BASE ?? "http://localhost:5173/demo.html");
const out = await page.evaluate(async ({ mode, file, rest }) => {
  const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = "/" + file; });
  const W = img.naturalWidth, H = img.naturalHeight, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d", { colorSpace: "display-p3" }); g.drawImage(img, 0, 0);
  const D = g.getImageData(0, 0, W, H, { colorSpace: "display-p3" }).data;
  const px = (x, y) => { const i = (y * W + x) * 4; return [D[i], D[i + 1], D[i + 2]]; };
  const hex = ([r, g, b]) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const median = (arr) => { const s = [...arr].sort((a, b) => a - b); return s[s.length >> 1]; };
  if (mode === "blobs") {
    const [x0, y0, x1, y1, dmin] = rest.map(Number);
    const bgc = px(x0, y0), runs = []; let s = -1;
    for (let y = y0; y < y1; y++) { let any = false; for (let x = x0; x < x1; x++) if (dist(px(x, y), bgc) > dmin) { any = true; break; } if (any && s < 0) s = y; if (!any && s >= 0) { runs.push([s, y - 1]); s = -1; } }
    return runs.filter(([a, b]) => b - a > 8).map(([a, b]) => { let xa = 1e9, xb = -1; for (let y = a; y <= b; y++) for (let x = x0; x < x1; x++) if (dist(px(x, y), bgc) > dmin) { xa = Math.min(xa, x); xb = Math.max(xb, x); } return { y0: a, y1: b, x0: xa, x1: xb, cx: (xa + xb) / 2, cy: (a + b) / 2 }; });
  }
  if (mode === "boxes" || mode === "rows") {
    const [x0, y0, x1, y1, lmin] = rest.map(Number), along = mode === "boxes";
    const hit = []; for (let a = along ? x0 : y0; a < (along ? x1 : y1); a++) { let any = false; for (let b = along ? y0 : x0; b < (along ? y1 : x1); b++) { const p = along ? px(a, b) : px(b, a); if (luma(p) >= lmin) { any = true; break; } } hit.push(any); }
    const runs = []; let s = -1; hit.forEach((h, i) => { if (h && s < 0) s = i; if (!h && s >= 0) { runs.push([s, i - 1]); s = -1; } }); if (s >= 0) runs.push([s, hit.length - 1]);
    // merge runs closer than 6px (letters of one word)
    const m = []; for (const r of runs) { const last = m[m.length - 1]; if (last && r[0] - last[1] <= +(rest[5] ?? 6)) last[1] = r[1]; else m.push([...r]); }
    return m.map(([a, b]) => {
      const lo = (along ? x0 : y0) + a, hi = (along ? x0 : y0) + b;
      let c0 = 1e9, c1 = -1; for (let p = lo; p <= hi; p++) for (let q = along ? y0 : x0; q < (along ? y1 : x1); q++) { const v = along ? px(p, q) : px(q, p); if (luma(v) >= lmin) { c0 = Math.min(c0, q); c1 = Math.max(c1, q); } }
      return along ? { x0: lo, x1: hi, y0: c0, y1: c1, w: hi - lo + 1, h: c1 - c0 + 1 } : { y0: lo, y1: hi, x0: c0, x1: c1, h: hi - lo + 1, w: c1 - c0 + 1 };
    });
  }
  // ---- avatars ----
  const res = {};
  for (const spec of rest) {
    const [name, cxs, cys] = spec.split(":"), cx = +cxs, cy = +cys, R = 46;
    const X0 = cx - R, Y0 = cy - R, N = 2 * R;
    const border = []; for (let i = 0; i < N; i++) { border.push(px(X0 + i, Y0), px(X0 + i, Y0 + N - 1), px(X0, Y0 + i), px(X0 + N - 1, Y0 + i)); }
    const bg = [0, 1, 2].map((k) => median(border.map((p) => p[k])));
    // body colour: the most common bright, far-from-bg colour in the centre region
    const cand = []; for (let y = cy - 14; y <= cy + 14; y++) for (let x = cx - 14; x <= cx + 14; x++) { const p = px(x, y); if (dist(p, bg) > 80) cand.push(p); }
    cand.sort((a, b) => dist(b, bg) - dist(a, bg));
    const body = [0, 1, 2].map((k) => median(cand.slice(0, Math.max(1, cand.length >> 1)).map((p) => p[k])));
    // coverage of the silhouette: eyes count as body (they sit inside it)
    const full = dist(body, bg);
    const cov = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const p = px(X0 + x, Y0 + y); cov[y * N + x] = Math.min(1, dist(p, bg) / full); }
    // fill holes (eyes are dark: low coverage if the bg is dark) with a flood fill from the border
    const outside = new Uint8Array(N * N), st = [];
    for (let i = 0; i < N; i++) st.push([i, 0], [i, N - 1], [0, i], [N - 1, i]);
    while (st.length) { const [x, y] = st.pop(); if (x < 0 || y < 0 || x >= N || y >= N) continue; const k = y * N + x; if (outside[k] || cov[k] > 0.5) continue; outside[k] = 1; st.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
    const sil = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : outside[y * N + x] ? cov[y * N + x] : 1);
    // marching squares at 0.5 -> boundary points (sub-pixel)
    const pts = [];
    for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
      const a = sil(x, y), b = sil(x + 1, y), d = sil(x, y + 1);
      if ((a - 0.5) * (b - 0.5) < 0) pts.push([x + (0.5 - a) / (b - a), y]);
      if ((a - 0.5) * (d - 0.5) < 0) pts.push([x, y + (0.5 - a) / (d - a)]);
    }
    // centroid + principal axis of the silhouette
    let m = 0, mx = 0, my = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const w = sil(x, y) > 0.5 ? 1 : 0; m += w; mx += w * x; my += w * y; }
    mx /= m; my /= m;
    // order boundary points by angle around the centroid, then resample to 72 points
    pts.sort((p, q) => Math.atan2(p[1] - my, p[0] - mx) - Math.atan2(q[1] - my, q[0] - mx));
    const ring = []; const K = 72;
    for (let k = 0; k < K; k++) {
      const ang = -Math.PI + (k / K) * 2 * Math.PI; let best = null, bd = 1e9;
      for (const p of pts) { const a = Math.atan2(p[1] - my, p[0] - mx), d = Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang))); const r = Math.hypot(p[0] - mx, p[1] - my); if (d < 0.06 && (best === null || r > bd)) { best = p; bd = r; } }
      if (best) ring.push([+(best[0] - mx).toFixed(2), +(best[1] - my).toFixed(2)]);
    }
    // eyes: dark blobs inside the silhouette
    const eyeMask = new Uint8Array(N * N);
    // eyes are cut-outs: pixels inside the silhouette that look like the background (works in
    // dark mode, where they read dark, and in light mode, where they read light)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (outside[y * N + x]) continue; const p = px(X0 + x, Y0 + y); if (dist(p, bg) < 0.45 * full && dist(p, body) > 0.5 * full) eyeMask[y * N + x] = 1; }
    const seen = new Uint8Array(N * N), eyes = [];
    for (let i = 0; i < N * N; i++) {
      if (!eyeMask[i] || seen[i]) continue; const q = [i], blob = []; seen[i] = 1;
      while (q.length) { const k = q.pop(); blob.push(k); const x = k % N, y = (k / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy, kk = yy * N + xx; if (xx >= 0 && yy >= 0 && xx < N && yy < N && eyeMask[kk] && !seen[kk]) { seen[kk] = 1; q.push(kk); } } }
      if (blob.length < 6) continue;
      let ex = 0, ey = 0; blob.forEach((k) => { ex += k % N; ey += (k / N) | 0; }); ex /= blob.length; ey /= blob.length;
      let sxx = 0, syy = 0, sxy = 0; blob.forEach((k) => { const dx = (k % N) - ex, dy = ((k / N) | 0) - ey; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }); sxx /= blob.length; syy /= blob.length; sxy /= blob.length;
      const tr = sxx + syy, det = sxx * syy - sxy * sxy, l1 = tr / 2 + Math.sqrt(tr * tr / 4 - det), l2 = tr / 2 - Math.sqrt(tr * tr / 4 - det);
      const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy) * 180 / Math.PI;
      const col = [0, 1, 2].map((k) => median(blob.map((b) => px(X0 + (b % N), Y0 + ((b / N) | 0))[k])));
      // ellipse-equivalent axes (full lengths): 4*sqrt(lambda)
      eyes.push({ cx: +(ex - mx).toFixed(2), cy: +(ey - my).toFixed(2), long: +(4 * Math.sqrt(l1)).toFixed(2), short: +(4 * Math.sqrt(Math.max(l2, 0))).toFixed(2), axisDeg: +ang.toFixed(1), area: blob.length, color: hex(col) });
    }
    eyes.sort((a, b) => a.cx - b.cx);
    let sxx = 0, syy = 0, sxy = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (sil(x, y) <= 0.5) continue; const dx = x - mx, dy = y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
    res[name] = { centroid: [+(X0 + mx).toFixed(1), +(Y0 + my).toFixed(1)], area: m, bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((v) => +v.toFixed(1)), axisDeg: +(0.5 * Math.atan2(2 * sxy, sxx - syy) * 180 / Math.PI).toFixed(1), body: hex(body), bg: hex(bg), eyes, ring };
  }
  return res;
}, { mode, file, rest });
console.log(JSON.stringify(out, null, mode === "avatars" ? 0 : 1));
await browser.close();
