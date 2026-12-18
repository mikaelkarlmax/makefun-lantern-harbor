// Synthesized WebAudio sounds. No assets, no network.
let ctx = null;
let muted = false;

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  return muted;
}

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.12, delay = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sounds = {
  select: () => tone(660, 0.08, "triangle", 0.06),
  play: () => { tone(392, 0.12, "triangle", 0.1); tone(587, 0.16, "sine", 0.1, 0.07); },
  keeper: () => { tone(330, 0.12, "triangle", 0.09); tone(262, 0.16, "sine", 0.09, 0.07); },
  clash: () => { tone(98, 0.35, "sawtooth", 0.14); tone(147, 0.3, "square", 0.06, 0.03); },
  hurt: () => tone(196, 0.25, "sawtooth", 0.1),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, "triangle", 0.11, i * 0.13)),
  loss: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, "sine", 0.11, i * 0.16)),
  bell: () => tone(880, 0.5, "sine", 0.08),
};
