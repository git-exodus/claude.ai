// ---------------------------------------------------------------------------
// MIDI reading: Standard MIDI File (format 0 and 1) -> song with notes per hand.
// ---------------------------------------------------------------------------

const VERSION = '1.0.0';

/** Lowest and highest key of an 88-key piano (A0 and C8) as MIDI numbers. */
const KEY_LOW = 21, KEY_HIGH = 108;
/** Middle C. Single-track files are split here: from C4 up = right hand. */
const MIDDLE_C = 60;

/**
 * Parses the bytes of a .mid file.
 * Returns { tpq, tempos: [{tick, usPerQuarter}], timeSig: {num, den}, tracks: [{name, notes: [{tick, end, midi}]}] }.
 * Throws an Error with a German message if the file is no usable MIDI file.
 */
function parseMidi(bytes) {
  const d = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let p = 0;
  const need = n => { if (p + n > d.length) throw new Error('Die Datei ist unvollständig.'); };
  const u32 = () => { need(4); const v = (d[p] << 24 | d[p + 1] << 16 | d[p + 2] << 8 | d[p + 3]) >>> 0; p += 4; return v; };
  const u16 = () => { need(2); const v = d[p] << 8 | d[p + 1]; p += 2; return v; };
  const tag = () => { need(4); const s = String.fromCharCode(d[p], d[p + 1], d[p + 2], d[p + 3]); p += 4; return s; };
  const vlq = () => { let v = 0, b; do { need(1); b = d[p++]; v = v * 128 + (b & 0x7f); } while (b & 0x80); return v; };

  if (d.length < 14 || tag() !== 'MThd') throw new Error('Das ist keine MIDI-Datei.');
  const hdrLen = u32();
  const format = u16(), ntracks = u16(), division = u16();
  p = 8 + hdrLen;
  if (format > 1) throw new Error('Dieses MIDI-Format (Typ 2) wird nicht unterstützt.');
  if (division & 0x8000) throw new Error('MIDI-Dateien mit SMPTE-Zeitangabe werden nicht unterstützt.');

  const tempos = [], tracks = [];
  let timeSig = null;
  for (let t = 0; t < ntracks && p < d.length; t++) {
    const id = tag(), len = u32(), endPos = p + len;
    if (id !== 'MTrk') { p = endPos; continue; }       // skip unknown chunks
    const track = { name: '', notes: [] };
    const open = new Map();                             // "channel:key" -> list of open notes (oldest first)
    let tick = 0, status = 0;
    while (p < endPos) {
      tick += vlq();
      need(1);
      let b = d[p];
      if (b & 0x80) { status = b; p++; }                // new status byte; otherwise running status
      else if (!status) throw new Error('Die MIDI-Datei ist beschädigt.');
      const type = status & 0xf0, ch = status & 0x0f;
      if (status === 0xff) {                            // meta event
        need(1); const mt = d[p++]; const ml = vlq(); need(ml);
        const m = d.subarray(p, p + ml); p += ml;
        if (mt === 0x51 && ml === 3) tempos.push({ tick, usPerQuarter: m[0] << 16 | m[1] << 8 | m[2] });
        else if (mt === 0x58 && ml >= 2 && !timeSig) timeSig = { num: m[0], den: 2 ** m[1] };
        else if (mt === 0x03 && !track.name) track.name = new TextDecoder('latin1').decode(m);
        else if (mt === 0x2f) break;
        status = 0;
      } else if (status === 0xf0 || status === 0xf7) {  // sysex
        const sl = vlq(); p += sl; status = 0;
      } else if (type === 0xc0 || type === 0xd0) {
        p += 1;
      } else {
        need(2); const k = d[p], v = d[p + 1]; p += 2;
        const key = ch + ':' + k;
        if (type === 0x90 && v > 0) {
          const n = { tick, end: tick, midi: k };
          track.notes.push(n);
          if (!open.has(key)) open.set(key, []);
          open.get(key).push(n);
        } else if (type === 0x80 || type === 0x90) {      // note off (or note on with velocity 0)
          const list = open.get(key);
          if (list && list.length) list.shift().end = tick;
        }
      }
    }
    for (const list of open.values()) for (const n of list) n.end = Math.max(n.tick, tick);  // never closed
    p = endPos;
    if (track.notes.length) tracks.push(track);
  }
  if (!tracks.length) throw new Error('In der MIDI-Datei sind keine Noten.');
  tempos.sort((a, b) => a.tick - b.tick);
  return { tpq: division, tempos, timeSig: timeSig || { num: 4, den: 4 }, tracks };
}

/**
 * Turns a parsed MIDI file into a song:
 *   track 1 with notes = right hand, every further track = left hand;
 *   a file with only one track is split at middle C (C4 and up = right hand).
 * Each note gets sec/endSec (seconds at 100 % speed) and hand 'R' or 'L'.
 */
function songFromMidi(midi, name) {
  const notes = [];
  midi.tracks.forEach((tr, i) => {
    for (const n of tr.notes) {
      if (n.midi < KEY_LOW || n.midi > KEY_HIGH) continue;   // not on an 88-key piano
      const hand = midi.tracks.length === 1 ? (n.midi >= MIDDLE_C ? 'R' : 'L') : (i === 0 ? 'R' : 'L');
      notes.push({ tick: n.tick, end: Math.max(n.end, n.tick + 1), midi: n.midi, hand });
    }
  });
  if (!notes.length) throw new Error('Keine Noten im Tastenbereich des Klaviers.');
  notes.sort((a, b) => a.tick - b.tick || a.midi - b.midi);
  const toSec = tickToSeconds(midi.tpq, midi.tempos);
  for (const n of notes) { n.sec = toSec(n.tick); n.endSec = toSec(n.end); }
  const ticksPerBar = midi.tpq * 4 * midi.timeSig.num / midi.timeSig.den;
  return { name, notes, tpq: midi.tpq, ticksPerBar, timeSig: midi.timeSig };
}

/** Returns a function tick -> seconds that follows the tempo map (default 120 BPM). */
function tickToSeconds(tpq, tempos) {
  const segs = [{ tick: 0, us: 500000, sec: 0 }];
  for (const t of tempos) {
    const last = segs[segs.length - 1];
    const sec = last.sec + (t.tick - last.tick) * last.us / tpq / 1e6;
    if (t.tick === last.tick) last.us = t.usPerQuarter;
    else segs.push({ tick: t.tick, us: t.usPerQuarter, sec });
  }
  return tick => {
    let s = segs[0];
    for (const x of segs) { if (x.tick <= tick) s = x; else break; }
    return s.sec + (tick - s.tick) * s.us / tpq / 1e6;
  };
}
