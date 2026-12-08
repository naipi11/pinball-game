// Neon Comet Pinball — all sound is synthesized with WebAudio: no
// audio files, no network. Every effect is a short oscillator or
// noise burst. The context is created on the first user gesture; if
// the browser refuses it, the game plays silent and carries on.

let ctx = null;
let muted = false;

function audioContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

export function setMuted(value) {
  muted = value;
}

export function unlockAudio() {
  const c = audioContext();
  if (c && c.state === 'suspended') {
    c.resume().catch(() => {});
  }
}

function tone(freq, durMs, type, gain, slideTo) {
  if (muted) return;
  const c = audioContext();
  if (!c) return;
  try {
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + durMs / 1000);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + durMs / 1000);
    osc.connect(amp);
    amp.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + durMs / 1000 + 0.02);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

function noiseBurst(durMs, gain, lowpassHz) {
  if (muted) return;
  const c = audioContext();
  if (!c) return;
  try {
    const t0 = c.currentTime;
    const len = Math.max(1, Math.floor((c.sampleRate * durMs) / 1000));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpassHz;
    const amp = c.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + durMs / 1000);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(c.destination);
    src.start(t0);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

export const sfx = {
  flipper() { tone(180, 60, 'square', 0.12, 320); },
  bumper() { tone(220, 110, 'sine', 0.25, 90); noiseBurst(60, 0.08, 2400); },
  sling() { tone(140, 70, 'square', 0.14, 260); },
  rollover() { tone(880, 90, 'sine', 0.16); },
  ramp() { tone(440, 220, 'triangle', 0.2, 990); },
  target() { tone(520, 90, 'square', 0.14, 700); },
  spinner() { tone(660, 60, 'triangle', 0.12, 880); },
  launch() { tone(160, 300, 'sawtooth', 0.12, 640); },
  drain() { tone(320, 500, 'sine', 0.2, 70); },
  saved() { tone(520, 160, 'sine', 0.18, 780); },
  fanfare() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      setTimeout(() => tone(f, 180, 'triangle', 0.2), i * 90);
    });
  },
  gameOver() {
    const notes = [392, 330, 262, 196];
    notes.forEach((f, i) => {
      setTimeout(() => tone(f, 240, 'triangle', 0.16), i * 160);
    });
  },
};
