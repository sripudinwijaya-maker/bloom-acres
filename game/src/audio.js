// Synthesized sounds: a tiny WebAudio kit, no audio files. Every effect is a
// few oscillators with an envelope, made on the first user gesture (browsers
// only allow audio after one), and silent when the player mutes with M.
export function createAudio() {
  return { ctx: null, muted: false };
}

/** Open the audio context on a user gesture; safe to call more than once. */
export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
  } catch {
    audio.ctx = null;
  }
}

/** One short tone: frequency, seconds, wave shape and loudness. */
function tone(audio, freq, dur, type, gain, when = 0, slideTo = 0) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const amp = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(amp).connect(audio.ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

/** A soft thup when a seed goes into the soil. */
export function soundPlant(audio) {
  tone(audio, 220, 0.12, 'sine', 0.18, 0, 140);
}

/** A splashy pour: a falling tone over a short noise-like wobble. */
export function soundWater(audio) {
  tone(audio, 900, 0.25, 'sine', 0.1, 0, 300);
  tone(audio, 1400, 0.18, 'triangle', 0.05, 0.05, 500);
}

/** A happy two-note pluck when a crop is harvested. */
export function soundHarvest(audio) {
  tone(audio, 660, 0.1, 'triangle', 0.16);
  tone(audio, 880, 0.14, 'triangle', 0.16, 0.08);
}

/** A bright coin ding when money lands. */
export function soundCoin(audio) {
  tone(audio, 1320, 0.09, 'sine', 0.12);
  tone(audio, 1760, 0.12, 'sine', 0.1, 0.07);
}

/** A low buzz when an action cannot happen (no seeds, empty can, no coins). */
export function soundError(audio) {
  tone(audio, 140, 0.16, 'sawtooth', 0.08, 0, 90);
}

/** A gentle chime when the day ends. */
export function soundDayEnd(audio) {
  tone(audio, 523, 0.16, 'sine', 0.12);
  tone(audio, 659, 0.16, 'sine', 0.12, 0.12);
  tone(audio, 784, 0.26, 'sine', 0.12, 0.24);
}

/** A little fanfare for the Harvest Festival win. */
export function soundWin(audio) {
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => tone(audio, n, 0.2, 'triangle', 0.14, i * 0.11));
}

/** Flip the mute on or off. */
export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
