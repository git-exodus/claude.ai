// ---------------------------------------------------------------------------
// MusicXML reading: .musicxml/.xml (plain) and .mxl (zip-compressed) -> score.
// Each staff of each part becomes one score track; for a piano part with two
// staves that is "oben" (right hand) and "unten" (left hand).
// ---------------------------------------------------------------------------

/** Ticks per quarter used for scores made from MusicXML. */
const XML_TPQ = 480;

/** Tells the file kind from its first bytes: 'midi', 'mxl', 'xml' or null. */
function detectKind(bytes) {
  const d = bytes;
  if (d.length >= 4 && d[0] === 0x4d && d[1] === 0x54 && d[2] === 0x68 && d[3] === 0x64) return 'midi';   // "MThd"
  if (d.length >= 4 && d[0] === 0x50 && d[1] === 0x4b && d[2] === 3 && d[3] === 4) return 'mxl';           // "PK\3\4"
  const head = decodeXml(d.subarray(0, 4096));                                   // UTF-8 or UTF-16
  if (/<score-(partwise|timewise)/.test(head) || /^\s*(﻿)?<\?xml/.test(head)) return 'xml';
  return null;
}

/** Reads any supported file into a score. Async because .mxl needs unzipping. */
async function parseAny(bytes) {
  const kind = detectKind(bytes);
  if (kind === 'midi') return parseMidi(bytes);
  if (kind === 'mxl') return parseMusicXml(await mxlToXml(bytes));
  if (kind === 'xml') return parseMusicXml(decodeXml(bytes));
  throw new Error('Unbekanntes Dateiformat. Möglich sind MIDI (.mid) und MusicXML (.musicxml, .mxl).');
}

/** Decodes XML bytes: UTF-16 if it starts with a byte order mark, else UTF-8. */
function decodeXml(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  return new TextDecoder('utf-8').decode(bytes);
}

/**
 * Unpacks an .mxl (zip) file and returns the text of its score.
 * The score file is named in META-INF/container.xml; without it, the first .xml/.musicxml outside META-INF.
 */
async function mxlToXml(bytes) {
  const files = readZip(bytes);
  let path = null;
  const container = files.get('META-INF/container.xml');
  if (container) {
    const doc = new DOMParser().parseFromString(decodeXml(await unzipEntry(bytes, container)), 'application/xml');
    const rf = doc.getElementsByTagName('rootfile')[0];
    if (rf) path = rf.getAttribute('full-path');
  }
  if (!path || !files.has(path)) path = [...files.keys()].find(n => /\.(xml|musicxml)$/i.test(n) && !n.startsWith('META-INF/'));
  if (!path) throw new Error('In der .mxl-Datei ist keine Partitur.');
  return decodeXml(await unzipEntry(bytes, files.get(path)));
}

/** Reads the zip's central directory: Map name -> { method, size, offset }. */
function readZip(d) {
  const u16 = i => d[i] | d[i + 1] << 8;
  const u32 = i => (d[i] | d[i + 1] << 8 | d[i + 2] << 16 | d[i + 3] << 24) >>> 0;
  let eocd = -1;
  for (let i = d.length - 22; i >= Math.max(0, d.length - 65557); i--) {
    if (u32(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Die .mxl-Datei ist beschädigt.');
  const files = new Map();
  let p = u32(eocd + 16);
  for (let n = u16(eocd + 10); n > 0 && p + 46 <= d.length && u32(p) === 0x02014b50; n--) {
    const nameLen = u16(p + 28), extra = u16(p + 30), comment = u16(p + 32);
    const name = new TextDecoder('utf-8').decode(d.subarray(p + 46, p + 46 + nameLen));
    files.set(name, { method: u16(p + 10), size: u32(p + 20), offset: u32(p + 42) });
    p += 46 + nameLen + extra + comment;
  }
  return files;
}

/** Returns the uncompressed bytes of one zip entry (stored or deflated). */
async function unzipEntry(d, f) {
  const u16 = i => d[i] | d[i + 1] << 8;
  const start = f.offset + 30 + u16(f.offset + 26) + u16(f.offset + 28);
  const raw = d.subarray(start, start + f.size);
  if (f.method === 0) return raw;
  if (f.method !== 8) throw new Error('Die .mxl-Datei ist mit einem unbekannten Verfahren gepackt.');
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Dieses Handy kann .mxl nicht entpacken. Bitte als unkomprimiertes MusicXML (.musicxml) speichern.');
  }
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Parses MusicXML text (score-partwise) into a score. Notes carry `bar` (the measure's
 * position in the file, 1-based; an incomplete first measure – pickup – is bar 0).
 * Handled: chords, ties, several voices (backup/forward), several staves and parts,
 * changes of divisions, tempo from <sound tempo>, first time signature.
 * Not handled (played as written): repeats and jumps; grace and cue notes are skipped.
 */
function parseMusicXml(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Die MusicXML-Datei ist beschädigt.');
  const root = doc.documentElement;
  if (root.nodeName === 'score-timewise') throw new Error('MusicXML im Format „timewise“ wird nicht unterstützt.');
  if (root.nodeName !== 'score-partwise') throw new Error('Das ist keine MusicXML-Partitur.');

  const kids = (el, name) => [...el.children].filter(c => c.nodeName === name);
  const kid = (el, name) => kids(el, name)[0];
  const num = (el, name, def) => { const c = el && kid(el, name); const v = c ? parseFloat(c.textContent) : NaN; return isNaN(v) ? def : v; };
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  const partNames = new Map();
  for (const sp of doc.getElementsByTagName('score-part')) {
    const pn = kid(sp, 'part-name');
    partNames.set(sp.getAttribute('id'), pn ? pn.textContent.trim() : '');
  }

  const tempos = new Map();          // tick -> usPerQuarter (first part that sets it wins)
  let timeSig = null;
  const tracks = [];
  const parts = kids(root, 'part');
  parts.forEach((part, pi) => {
    const partName = partNames.get(part.getAttribute('id')) || (parts.length > 1 ? 'Stimme ' + (pi + 1) : 'Klavier');
    const staves = new Map();        // staff number -> notes
    const open = new Map();          // "staff:midi" -> note waiting for its tie stop
    // Positions are kept unrounded (tuplets give fractions of a tick); notes get rounded ticks.
    let divisions = 1, pos = 0, staffCount = 1;
    const ticks = dur => dur * XML_TPQ / divisions;
    const measures = kids(part, 'measure');
    let bar = measures[0] && measures[0].getAttribute('implicit') === 'yes' ? 0 : 1;
    for (const m of measures) {
      let maxPos = pos, lastStart = pos;
      const addTempo = s => {
        const bpm = parseFloat(s.getAttribute('tempo'));
        const at = Math.round(pos);
        if (bpm > 0 && !tempos.has(at)) tempos.set(at, Math.round(60e6 / bpm));
      };
      for (const el of m.children) {
        switch (el.nodeName) {
          case 'attributes': {
            divisions = num(el, 'divisions', divisions) || divisions;
            staffCount = num(el, 'staves', staffCount);
            const t = kid(el, 'time');
            if (t && !timeSig) {
              const beats = parseInt(num(t, 'beats', 0)), type = num(t, 'beat-type', 0);
              if (beats > 0 && type > 0) timeSig = { num: beats, den: type };
            }
            break;
          }
          case 'direction': for (const s of el.getElementsByTagName('sound')) addTempo(s); break;
          case 'sound': addTempo(el); break;
          case 'backup': pos -= ticks(num(el, 'duration', 0)); break;
          case 'forward': pos += ticks(num(el, 'duration', 0)); maxPos = Math.max(maxPos, pos); break;
          case 'note': {
            if (kid(el, 'grace') || kid(el, 'cue')) break;          // no own time; not played
            const dur = ticks(num(el, 'duration', 0));
            const chord = !!kid(el, 'chord');
            const start = chord ? lastStart : pos;
            if (!chord) lastStart = pos;
            const pitch = kid(el, 'pitch');
            if (pitch && !kid(el, 'rest')) {
              const step = STEP[(kid(pitch, 'step') || {}).textContent];
              const midi = 12 * (num(pitch, 'octave', 4) + 1) + (step ?? 0) + Math.round(num(pitch, 'alter', 0));
              const staff = num(el, 'staff', 1);
              const types = [...el.getElementsByTagName('tie'), ...el.getElementsByTagName('tied')].map(t => t.getAttribute('type'));
              const key = staff + ':' + midi;
              // A tie started on the same key that ends exactly here continues into this note.
              // The tie's "stop" mark is not required: some files leave it out.
              const o = open.get(key);
              let n;
              if (o && Math.abs(o.endRaw - start) < 0.5) {
                n = o.n;
                o.endRaw = start + dur;
                n.end = Math.round(o.endRaw);
              } else {
                n = { tick: Math.round(start), end: Math.round(start + dur), midi, bar };
                if (!staves.has(staff)) staves.set(staff, []);
                staves.get(staff).push(n);
              }
              if (types.includes('start')) open.set(key, { n, endRaw: start + dur }); else open.delete(key);
            }
            if (!chord) pos += dur;
            maxPos = Math.max(maxPos, pos, start + dur);
            break;
          }
        }
      }
      pos = maxPos;                                               // next measure starts after the longest voice
      bar++;
    }
    const nums = [...staves.keys()].sort((a, b) => a - b);
    for (const s of nums) {
      let label = partName;
      if (staffCount > 1 || nums.length > 1) label += nums.length === 2 ? (s === nums[0] ? ' · oben' : ' · unten') : ' · System ' + s;
      tracks.push({ name: label, drum: false, notes: staves.get(s) });
    }
  });
  if (!tracks.length) throw new Error('In der MusicXML-Datei sind keine Noten.');
  return {
    tpq: XML_TPQ,
    tempos: [...tempos].sort((a, b) => a[0] - b[0]).map(([tick, usPerQuarter]) => ({ tick, usPerQuarter })),
    timeSig: timeSig || { num: 4, den: 4 },
    tracks,
  };
}
