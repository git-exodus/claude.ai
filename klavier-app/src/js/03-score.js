// ---------------------------------------------------------------------------
// Score -> song. A score is the neutral form every import is turned into:
//   { tpq, tempos: [{tick, usPerQuarter}], timeSig: {num, den},
//     tracks: [{ name, drum, notes: [{tick, end, midi, bar?}] }] }
// The hand assignment says per track: 'R' right, 'L' left, 'S' split at `split`
// (from the split key up = right), 'X' leave out.
// ---------------------------------------------------------------------------

/** Labels of the assignment choices, as shown in the hand dialog. */
const HAND_CHOICES = [['R', 'Rechte Hand'], ['L', 'Linke Hand'], ['S', 'Beide (teilen)'], ['X', 'Weglassen']];

/**
 * Default assignment: one track -> split at middle C; otherwise the first non-drum track
 * right, every further one left; drum tracks left out.
 */
function defaultHands(score) {
  if (score.tracks.length === 1) return { assign: ['S'], split: MIDDLE_C };
  let right = false;
  const assign = score.tracks.map(t => {
    if (t.drum) return 'X';
    if (!right) { right = true; return 'R'; }
    return 'L';
  });
  return { assign, split: MIDDLE_C };
}

/** True when the hands are obvious (exactly two tracks, no drums): then the import asks nothing. */
function handsAreClear(score) {
  return score.tracks.length === 2 && !score.tracks.some(t => t.drum);
}

/**
 * Makes the playable song from a score and an assignment. Each note gets hand, sec and endSec
 * (seconds at 100 % speed). Notes outside the 88 keys are dropped.
 */
function songFromScore(score, name, hands) {
  const notes = [];
  score.tracks.forEach((tr, i) => {
    const a = hands.assign[i] || 'X';
    if (a === 'X') return;
    for (const n of tr.notes) {
      if (n.midi < KEY_LOW || n.midi > KEY_HIGH) continue;
      const hand = a === 'S' ? (n.midi >= hands.split ? 'R' : 'L') : a;
      notes.push({ tick: n.tick, end: Math.max(n.end, n.tick + 1), midi: n.midi, hand, bar: n.bar });
    }
  });
  if (!notes.length) throw new Error('Keine Noten zum Spielen (alle Spuren weggelassen oder außerhalb der Klaviatur).');
  notes.sort((a, b) => a.tick - b.tick || a.midi - b.midi);
  const toSec = tickToSeconds(score.tpq, score.tempos);
  for (const n of notes) { n.sec = toSec(n.tick); n.endSec = toSec(n.end); }
  const ticksPerBar = score.tpq * 4 * score.timeSig.num / score.timeSig.den;
  return { name, notes, tpq: score.tpq, ticksPerBar, timeSig: score.timeSig };
}

/** Returns a function tick -> seconds that follows the tempo map (default 120 quarters per minute). */
function tickToSeconds(tpq, tempos) {
  const segs = [{ tick: 0, us: 500000, sec: 0 }];
  for (const t of tempos) {
    const last = segs[segs.length - 1];
    if (t.tick === last.tick) { last.us = t.usPerQuarter; continue; }
    segs.push({ tick: t.tick, us: t.usPerQuarter, sec: last.sec + (t.tick - last.tick) * last.us / tpq / 1e6 });
  }
  return tick => {
    let s = segs[0];
    for (const x of segs) { if (x.tick <= tick) s = x; else break; }
    return s.sec + (tick - s.tick) * s.us / tpq / 1e6;
  };
}

/** Short summary of a track for the hand dialog, e.g. "123 Noten · C3 bis G5". */
function trackSummary(t) {
  if (!t.notes.length) return 'keine Noten';
  let lo = 127, hi = 0;
  for (const n of t.notes) { lo = Math.min(lo, n.midi); hi = Math.max(hi, n.midi); }
  return t.notes.length + ' Noten · ' + noteName(lo) + ' bis ' + noteName(hi) + (t.drum ? ' · Schlagzeug' : '');
}

/** Compact form of a score for storage: notes as flat number arrays [tick, end, midi, bar(-1 = none), ...]. */
function packScore(s) {
  return {
    tpq: s.tpq, tempos: s.tempos, timeSig: s.timeSig,
    tracks: s.tracks.map(t => ({ name: t.name, drum: t.drum, n: t.notes.flatMap(n => [n.tick, n.end, n.midi, n.bar ?? -1]) })),
  };
}

function unpackScore(p) {
  return {
    tpq: p.tpq, tempos: p.tempos || [], timeSig: p.timeSig || { num: 4, den: 4 },
    tracks: p.tracks.map(t => {
      const notes = [];
      for (let i = 0; i + 3 < t.n.length; i += 4) {
        const n = { tick: t.n[i], end: t.n[i + 1], midi: t.n[i + 2] };
        if (t.n[i + 3] >= 0) n.bar = t.n[i + 3];
        notes.push(n);
      }
      return { name: t.name, drum: !!t.drum, notes };
    }),
  };
}
