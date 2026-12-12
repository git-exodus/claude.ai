// ---------------------------------------------------------------------------
// MIDI reading: Standard MIDI File (format 0 and 1) -> score (see 03-score.js).
// ---------------------------------------------------------------------------

const VERSION = '0.10.0';

/** Lowest and highest key of an 88-key piano (A0 and C8) as MIDI numbers. */
const KEY_LOW = 21, KEY_HIGH = 108;
/** Middle C; default split point when one track holds both hands. */
const MIDDLE_C = 60;
/** MIDI channel 10 (index 9) is reserved for drums. */
const DRUM_CHANNEL = 9;

/**
 * Parses the bytes of a .mid file into a score:
 *   { tpq, tempos: [{tick, usPerQuarter}], timeSig: {num, den}, tracks: [{name, drum, notes: [{tick, end, midi}]}] }
 * A track that uses several channels (typical for format 0) becomes one score track per channel,
 * so the hands can be told apart. Tracks without notes are dropped.
 * Throws an Error with a German message if the file is no usable MIDI file.
 */
function parseMidi(bytes) {
  const d = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let p = 0;
  const need = n => { if (p + n > d.length) throw new Error('Die Datei ist unvollständig.'); };
  const u32 = () => { need(4); const v = (d[p] << 24 | d[p + 1] << 16 | d[p + 2] << 8 | d[p + 3]) >>> 0; p += 4; return v; };
  const u16 = () => { need(2); const v = d[p] << 8 | d[p + 1]; p += 2; return v; };
  const tag = () => { need(4); const s = String.fromCharCode(d[p], d[p + 1], d[p + 2], d[p + 3]); p += 4; return s; };
  const vlq = () => { let v = 0, b, i = 0; do { need(1); b = d[p++]; v = v * 128 + (b & 0x7f); } while ((b & 0x80) && ++i < 4); return v; };

  if (d.length < 14 || tag() !== 'MThd') throw new Error('Das ist keine MIDI-Datei.');
  const hdrLen = u32();
  const format = u16(), ntracks = u16(), division = u16();
  p = 8 + Math.max(6, hdrLen);
  if (format > 1) throw new Error('Dieses MIDI-Format (Typ 2) wird nicht unterstützt.');
  if (division & 0x8000) throw new Error('MIDI-Dateien mit SMPTE-Zeitangabe werden nicht unterstützt.');
  if (!division) throw new Error('Die MIDI-Datei ist beschädigt.');

  const tempos = [], tracks = [];
  let timeSig = null;
  for (let t = 0; t < ntracks && p + 8 <= d.length; t++) {
    const id = tag(), len = u32(), endPos = Math.min(d.length, p + len);   // tolerate a too-long length
    if (id !== 'MTrk') { p = endPos; continue; }                         // skip unknown chunks
    let name = '';
    const byChannel = new Map();                       // channel -> notes
    const open = new Map();                            // "channel:key" -> open notes (oldest first)
    let tick = 0, status = 0;
    while (p < endPos) {
      tick += vlq();
      need(1);
      const b = d[p];
      if (b & 0x80) { status = b; p++; }               // new status byte; otherwise running status
      else if (!status) throw new Error('Die MIDI-Datei ist beschädigt.');
      const type = status & 0xf0, ch = status & 0x0f;
      if (status === 0xff) {                           // meta event (cancels running status)
        need(1); const mt = d[p++]; const ml = vlq(); need(ml);
        const m = d.subarray(p, p + ml); p += ml;
        if (mt === 0x51 && ml === 3) tempos.push({ tick, usPerQuarter: m[0] << 16 | m[1] << 8 | m[2] });
        else if (mt === 0x58 && ml >= 2 && !timeSig && m[0]) timeSig = { num: m[0], den: 2 ** m[1] };
        else if (mt === 0x03 && !name) name = new TextDecoder('latin1').decode(m).trim();
        else if (mt === 0x2f) break;
        status = 0;
      } else if (status === 0xf0 || status === 0xf7) { // sysex
        const sl = vlq(); need(sl); p += sl; status = 0;
      } else if (type === 0xc0 || type === 0xd0) {     // program change, channel pressure: 1 data byte
        need(1); p += 1;
      } else {                                         // all other channel messages: 2 data bytes
        need(2); const k = d[p], v = d[p + 1]; p += 2;
        const key = ch + ':' + k;
        if (type === 0x90 && v > 0) {
          const n = { tick, end: tick, midi: k };
          if (!byChannel.has(ch)) byChannel.set(ch, []);
          byChannel.get(ch).push(n);
          if (!open.has(key)) open.set(key, []);
          open.get(key).push(n);
        } else if (type === 0x80 || type === 0x90) {     // note off (or note on with velocity 0)
          const list = open.get(key);
          if (list && list.length) list.shift().end = tick;
        }
      }
    }
    // Notes never closed (missing note off, or a zero-length note written as "off" before "on")
    // get one quarter, not the rest of the track.
    for (const list of open.values()) for (const n of list) n.end = Math.min(Math.max(n.tick, tick), n.tick + division);
    p = endPos;
    const chans = [...byChannel.keys()].sort((a, b) => a - b);
    for (const ch of chans) {
      const label = (name || 'Spur ' + (t + 1)) + (chans.length > 1 ? ' · Kanal ' + (ch + 1) : '');
      tracks.push({ name: label, drum: ch === DRUM_CHANNEL, notes: byChannel.get(ch) });
    }
  }
  if (!tracks.length) throw new Error('In der MIDI-Datei sind keine Noten.');
  tempos.sort((a, b) => a.tick - b.tick);
  return { tpq: division, tempos, timeSig: timeSig || { num: 4, den: 4 }, tracks };
}
