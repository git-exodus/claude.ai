/*
 * 04-audio.js – speech output and short sound effects.
 *
 * Speech: in the APK the page runs in an Android WebView, which has no
 * speechSynthesis. MainActivity therefore offers window.Android.speak(text),
 * which uses the phone's own text-to-speech in German. In a normal browser the
 * Web Speech API is used instead. Both are skipped when sound is switched off.
 *
 * Sounds are made with WebAudio (no sound files). Browsers only allow audio
 * after the first touch, so the context is created/resumed on the first
 * pointerdown (see unlockAudio in 09-main.js).
 */

let audioCtx = null;

function getAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

/** Last spoken text, read by the tests. */
let lastSpoken = '';

/** Says `text` in German (cancels whatever is being said). */
function speak(text) {
  lastSpoken = text;
  if (!DB.settings.sound) return;
  try {
    if (window.Android && window.Android.speak) { window.Android.speak(text); return; }
    if (window.speechSynthesis) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE';
      u.rate = 0.85;
      u.pitch = 1.1;
      speechSynthesis.speak(u);
    }
  } catch (e) { /* no speech available */ }
}

/** Plays a few sine/triangle notes: notes = [[frequency, start s, length s], …]. */
function tones(notes, type = 'triangle', volume = 0.18) {
  if (!DB.settings.sound) return;
  const ac = getAudio();
  if (!ac) return;
  const t0 = ac.currentTime + 0.02;
  for (const [f, start, len] of notes) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = f;
    gain.gain.setValueAtTime(0, t0 + start);
    gain.gain.linearRampToValueAtTime(volume, t0 + start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + start + len);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0 + start);
    osc.stop(t0 + start + len + 0.05);
  }
}

/** Named sound effects. */
const SFX = {
  pop: () => tones([[660, 0, 0.12]], 'sine', 0.15),
  stroke: () => tones([[784, 0, 0.15], [1047, 0.08, 0.2]], 'sine', 0.15),
  win: () => tones([[523, 0, 0.2], [659, 0.12, 0.2], [784, 0.24, 0.2], [1047, 0.36, 0.45]]),
  wrong: () => tones([[220, 0, 0.18], [196, 0.12, 0.25]], 'sine', 0.12),
};
