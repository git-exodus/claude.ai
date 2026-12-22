// ---------------------------------------------------------------------------
// Sound: a simple synthesized piano-like tone (a few harmonics, fading out).
// No sound files; everything is made with the Web Audio API.
// ---------------------------------------------------------------------------

const audio = {
  ctx: null,
  master: null,
  wave: null,
  voices: new Set(),     // currently sounding tones, so "Zurück" and "Stopp" can silence them

  /** Creates the audio context. Must run inside a tap (browsers block sound before one). */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.25;
      this.master.connect(this.ctx.destination);
      // Harmonic mix of the tone: fundamental plus 3 overtones.
      this.wave = this.ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.45, 0.2, 0.1]));
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },

  /** Plays one key for `seconds` (the tone fades on its own, then is released). */
  play(midi, seconds, loud = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const f = 440 * 2 ** ((midi - 69) / 12);
    const osc = c.createOscillator(), g = c.createGain();
    osc.setPeriodicWave(this.wave);
    osc.frequency.value = f;
    const len = Math.max(0.12, seconds);
    // Fast attack, exponential fade (higher notes fade faster), short release at the end.
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.6 * loud, t + 0.006);
    g.gain.setTargetAtTime(0.0001, t + 0.006, 1 / (1.2 + f / 900));
    g.gain.setTargetAtTime(0.0001, t + len, 0.05);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + len + 0.4);
    const v = { osc, g };
    this.voices.add(v);
    osc.onended = () => this.voices.delete(v);
  },

  /** Silences every sounding tone quickly. */
  stopAll() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const v of this.voices) {
      v.g.gain.cancelScheduledValues(t);
      v.g.gain.setTargetAtTime(0.0001, t, 0.03);
      try { v.osc.stop(t + 0.2); } catch (e) { /* already stopped */ }
    }
    this.voices.clear();
  },
};
