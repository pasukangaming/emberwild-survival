// Emberwild — tiny WebAudio sound effects, synthesised on the spot.
// No audio files: every blip is an oscillator, so the game stays
// offline and the dossier stays small. M toggles mute.

let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function audio() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

// One short tone: frequency slides from `from` to `to` over `seconds`.
function blip(from, to, seconds, type, gainValue) {
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const now = ac.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

// A short burst of filtered noise, for chops and thuds.
function thud(seconds, gainValue, cutoff) {
  const ac = audio();
  if (!ac) return;
  try {
    const length = Math.max(1, Math.floor(ac.sampleRate * seconds));
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ac.createGain();
    gain.gain.value = gainValue;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start();
  } catch {
    // See blip: sound must never break the game.
  }
}

export const sfx = {
  chop() {
    thud(0.09, 0.5, 900);
    blip(190, 90, 0.08, 'square', 0.12);
  },
  pickup() {
    blip(620, 940, 0.12, 'sine', 0.2);
  },
  eat() {
    blip(300, 520, 0.14, 'triangle', 0.22);
  },
  craft() {
    blip(420, 420, 0.07, 'triangle', 0.2);
    setTimeout(() => blip(560, 560, 0.07, 'triangle', 0.2), 80);
    setTimeout(() => blip(760, 760, 0.1, 'triangle', 0.2), 160);
  },
  hurt() {
    blip(220, 70, 0.25, 'sawtooth', 0.25);
  },
  wolfDie() {
    blip(320, 50, 0.4, 'sawtooth', 0.2);
  },
  howl() {
    blip(500, 820, 0.9, 'sine', 0.08);
    setTimeout(() => blip(620, 940, 0.7, 'sine', 0.06), 250);
  },
  denied() {
    blip(160, 120, 0.15, 'square', 0.14);
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, f, 0.22, 'triangle', 0.2), i * 140));
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, f * 0.9, 0.3, 'triangle', 0.18), i * 180));
  },
};
