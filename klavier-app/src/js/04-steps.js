// ---------------------------------------------------------------------------
// Steps: the song cut into the moments where at least one new key is struck.
// "Weiter"/"Zurück" move from step to step; auto play walks through them in time.
// ---------------------------------------------------------------------------

/**
 * Builds the steps of a song. Notes starting within a 1/32 note of each other
 * (humanized MIDI files) count as struck together.
 * Each step: { tick, sec, bar, notes: [new notes], held: [notes still sounding from earlier steps] }.
 */
function buildSteps(song) {
  const tol = song.tpq / 8;
  const steps = [];
  for (const n of song.notes) {
    const last = steps[steps.length - 1];
    if (last && n.tick - last.tick <= tol) last.notes.push(n);
    else steps.push({ tick: n.tick, sec: n.sec, notes: [n], held: [] });
  }
  // Bar number: taken from the notes if the import knows it (MusicXML, also handles pickups),
  // else counted from the time signature.
  for (const s of steps) {
    const known = s.notes.find(n => n.bar !== undefined);
    s.bar = known ? known.bar : Math.floor(s.tick / song.ticksPerBar + 1e-9) + 1;
  }
  // A note is "held" in every later step that starts before the note ends.
  for (let i = 0; i < steps.length; i++) {
    for (const n of steps[i].notes) {
      for (let j = i + 1; j < steps.length && steps[j].tick < n.end; j++) steps[j].held.push(n);
    }
  }
  return steps;
}

/** American note name, e.g. 61 -> "C#4", 71 -> "B4" (octave numbers as in the usual C4 = middle C). */
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function noteName(midi, withOctave = true) {
  return NOTE_NAMES[midi % 12] + (withOctave ? Math.floor(midi / 12) - 1 : '');
}
/** True for the black keys. */
function isBlack(midi) { return [1, 3, 6, 8, 10].includes(midi % 12); }
