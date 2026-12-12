// Tiny synthesized soundscape: no audio files, everything is WebAudio
// oscillators shaped into bells, splashes and card flicks. Sound only
// starts after the first user gesture, as browsers require.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}
export function isMuted() {
  return muted;
}

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const now = ac.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

export const sfx = {
  card() { tone(520, 0.12, 'triangle', 0.08, 780); },
  hit() { tone(160, 0.18, 'sawtooth', 0.1, 70); },
  block() { tone(240, 0.16, 'sine', 0.1, 180); },
  hurt() { tone(110, 0.3, 'square', 0.07, 60); },
  coin() { tone(1180, 0.14, 'sine', 0.07, 1560); },
  heal() { tone(440, 0.35, 'sine', 0.08, 660); },
  turn() { tone(330, 0.15, 'triangle', 0.06, 330); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.09), i * 130)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'sine', 0.09), i * 170)); },
  select() { tone(700, 0.08, 'sine', 0.05, 900); },
};
