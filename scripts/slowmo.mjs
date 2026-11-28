// Page-side slow motion: scales the JS clock (performance.now, rAF timestamps, setTimeout)
// and, via CDP, compositor animations. Lets screenshots land on in-between frames.
export const slowInit = () => {
  const rn = performance.now.bind(performance);
  let factor = 1;
  let baseReal = rn();
  let baseVirt = baseReal;
  const vnow = () => baseVirt + (rn() - baseReal) / factor;
  performance.now = vnow;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => cb(baseVirt + (t - baseReal) / factor));
  const st = window.setTimeout.bind(window);
  window.setTimeout = (f, d, ...a) => st(f, (d || 0) * factor, ...a);
  window.__setSlow = (f) => {
    baseVirt = vnow();
    baseReal = rn();
    factor = f;
  };
};

export async function setSlow(page, cdp, f) {
  await page.evaluate((f) => window.__setSlow(f), f);
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / f });
}
