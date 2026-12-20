/* =============================================================
   QuizMaster — js/audio.js
   Tiny Web Audio sound effects — no audio files, no dependencies.
   ============================================================= */

import { store } from "./store.js";

let context = null;
let enabled = store.settings().sound !== false;

function ensureContext() {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!context) {
    try {
      context = new Ctx();
    } catch (error) {
      return null;
    }
  }
  if (context.state === "suspended") context.resume().catch(() => {});
  return context;
}

function tone({ freq = 440, duration = 0.12, type = "sine", delay = 0, gain = 0.06, slideTo = 0 }) {
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);

  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

const EFFECTS = {
  click: () => tone({ freq: 520, duration: 0.07, type: "triangle", gain: 0.05 }),
  select: () => tone({ freq: 640, duration: 0.1, type: "square", gain: 0.035 }),
  correct: () => {
    tone({ freq: 660, duration: 0.12, type: "sine", gain: 0.07 });
    tone({ freq: 990, duration: 0.18, type: "sine", delay: 0.1, gain: 0.07 });
  },
  wrong: () => tone({ freq: 240, duration: 0.24, type: "sawtooth", gain: 0.045, slideTo: 150 }),
  tick: () => tone({ freq: 880, duration: 0.05, type: "square", gain: 0.03 }),
  finish: () => {
    tone({ freq: 523, duration: 0.14, type: "triangle", gain: 0.06 });
    tone({ freq: 659, duration: 0.14, type: "triangle", delay: 0.12, gain: 0.06 });
    tone({ freq: 784, duration: 0.26, type: "triangle", delay: 0.24, gain: 0.06 });
  },
  achievement: () => {
    tone({ freq: 784, duration: 0.12, type: "sine", gain: 0.06 });
    tone({ freq: 1046, duration: 0.22, type: "sine", delay: 0.1, gain: 0.06 });
  },
  pause: () => tone({ freq: 420, duration: 0.14, type: "sine", gain: 0.05, slideTo: 300 }),
};

export function isSoundEnabled() {
  return enabled;
}

export function setSoundEnabled(value) {
  enabled = Boolean(value);
  store.setSetting("sound", enabled);
  return enabled;
}

export function toggleSound() {
  return setSoundEnabled(!enabled);
}

/** Plays a named effect. Never throws. */
export function playSound(name) {
  if (!enabled) return;
  const effect = EFFECTS[name];
  if (!effect) return;
  try {
    effect();
  } catch (error) {
    /* audio is a nice-to-have */
  }
}
