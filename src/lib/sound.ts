/** Tiny synthesized UI sounds (no audio files). Muted by default. */
let ctx: AudioContext | null = null;
let enabled = false;

export const setSoundEnabled = (on: boolean) => {
  enabled = on;
  if (on) ctx ??= new AudioContext();
  if (on && ctx?.state === "suspended") ctx.resume();
};

function tone(freq: number, start: number, dur: number, peak: number, type: OscillatorType = "sine") {
  if (!ctx) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Dock settle. */
export function tick() {
  if (!enabled) return;
  tone(1900, 0, 0.045, 0.05, "triangle");
  tone(820, 0, 0.06, 0.03, "sine");
}

/** New badge. */
export function chime() {
  if (!enabled) return;
  tone(1318.5, 0, 0.55, 0.035);
  tone(1975.5, 0.07, 0.7, 0.028);
}
