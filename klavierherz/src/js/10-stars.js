// ---------------------------------------------------------------------------
// Difficulty in stars (0 to 5 in half steps), shown in front of every name in the song list.
// Built-in songs carry a hand-checked value from songs.json ("stars"); imported songs, and a
// built-in without a value, get the estimate below.
// ---------------------------------------------------------------------------

/**
 * Measures what makes a song hard to play: { rate, both, chord, span, leaps, secs }.
 *   rate   busiest hand: most key strikes (onsets) per second in a 2-second window
 *   both   share of the onsets where the other hand is sounding at the same time (0..1)
 *   chord  average number of keys struck together per onset
 *   span   widest chord of one hand, in semitones
 *   leaps  quick jumps (more than an octave within 0.4 s) per minute
 *   secs   length in seconds
 */
function difficultyFeatures(song) {
  const notes = song.notes;
  const secs = notes.length ? Math.max(...notes.map(n => n.endSec)) : 0;
  const hands = { L: [], R: [] };
  for (const n of notes) hands[n.hand === 'L' ? 'L' : 'R'].push(n);
  let rate = 0, chordSum = 0, onsetCount = 0, span = 0, leaps = 0, together = 0;
  for (const h of ['L', 'R']) {
    // Group the hand's notes into onsets (notes starting within 30 ms count as one strike).
    const list = hands[h].slice().sort((a, b) => a.sec - b.sec);
    const onsets = [];
    for (const n of list) {
      const last = onsets[onsets.length - 1];
      if (last && n.sec - last.sec < 0.03) last.keys.push(n.midi);
      else onsets.push({ sec: n.sec, keys: [n.midi] });
    }
    // Peak density in a 2-second sliding window.
    for (let i = 0, j = 0; i < onsets.length; i++) {
      while (onsets[i].sec - onsets[j].sec >= 2) j++;
      rate = Math.max(rate, (i - j + 1) / 2);
    }
    const other = hands[h === 'L' ? 'R' : 'L'];
    onsets.forEach((o, i) => {
      chordSum += o.keys.length;
      onsetCount++;
      span = Math.max(span, Math.max(...o.keys) - Math.min(...o.keys));
      if (other.some(n => n.sec <= o.sec + 0.03 && n.endSec > o.sec + 0.03)) together++;
      const prev = onsets[i - 1];
      if (prev && o.sec - prev.sec < 0.4) {
        const a = h === 'R' ? Math.max(...prev.keys) : Math.min(...prev.keys);
        const b = h === 'R' ? Math.max(...o.keys) : Math.min(...o.keys);
        if (Math.abs(a - b) > 12) leaps++;
      }
    });
  }
  return {
    rate, both: onsetCount ? together / onsetCount : 0, chord: onsetCount ? chordSum / onsetCount : 0,
    span, leaps: secs ? leaps / (secs / 60) : 0, secs,
  };
}

/** Estimated stars (0.5 .. 5 in half steps) from difficultyFeatures. */
function estimateStars(song) {
  const f = difficultyFeatures(song);
  const s = Math.max(0, f.rate - 1) * 0.4     // speed: the main factor
    + f.both * 0.8                              // both hands at once
    + Math.max(0, f.chord - 1) * 1.0            // chords
    + Math.max(0, f.span - 7) * 0.08            // stretches beyond a fifth
    + Math.min(f.leaps, 30) * 0.03              // jumps across the keyboard
    + Math.min(Math.max(0, f.secs - 30), 120) / 120 * 0.3;  // stamina for long pieces
  return Math.min(5, Math.max(0.5, Math.round(s * 2) / 2));
}

/** Text stars for the song list: ★ full, ½ half, ☆ empty; always five places, e.g. "★★½☆☆". */
function starText(stars) {
  const n = Math.max(0, Math.min(5, Math.round((stars || 0) * 2) / 2));
  const full = Math.floor(n), half = n - full >= 0.5 ? 1 : 0;
  return '★'.repeat(full) + (half ? '½' : '') + '☆'.repeat(5 - full - half);
}

/** Stars of a library entry: the stored value, else an estimate (kept on the entry). */
function starsOf(entry) {
  if (typeof entry.stars !== 'number') {
    try { entry.stars = estimateStars(songFromScore(entry.score, entry.name, entry.hands)); }
    catch (e) { entry.stars = 0; }
  }
  return entry.stars;
}
