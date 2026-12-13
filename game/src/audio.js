// Ember Pact — procedural sound.
// One job: tiny WebAudio bleeps for play, hit, turn and victory. No
// audio files, no network: every sound is an oscillator shaped in code.
// Audio starts only after a user gesture (the browser requires it), and
// every call is guarded so a headless run without audio never errors.

let audioCtx = null;
let muted = false;

function ctx() {
  if (audioCtx) {
    // Browsers start the context suspended until a gesture; resume it
    // on first use so the first click can actually be heard.
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  } catch {
    return null;
  }
  return audioCtx;
}

function tone(freq, durMs, type, gain, when = 0, slideTo = null) {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  try {
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + durMs / 1000);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + durMs / 1000);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + durMs / 1000 + 0.02);
  } catch {
    // Sound is garnish; a failure here must never break the game.
  }
}

export const sfx = {
  click() { tone(660, 60, 'sine', 0.06); },
  play() { tone(440, 90, 'triangle', 0.09, 0, 660); },
  hit() { tone(180, 140, 'sawtooth', 0.1, 0, 90); },
  turn() { tone(330, 120, 'sine', 0.07, 0, 220); },
  victory() {
    tone(523, 160, 'triangle', 0.1);
    tone(659, 160, 'triangle', 0.1, 0.14);
    tone(784, 260, 'triangle', 0.1, 0.28);
  },
  defeat() {
    tone(330, 220, 'sine', 0.09, 0, 165);
    tone(220, 320, 'sine', 0.09, 0.2, 110);
  },
  mute() { muted = true; },
  unmute() { muted = false; },
};
