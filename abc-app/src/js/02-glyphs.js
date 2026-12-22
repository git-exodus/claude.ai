/*
 * 02-glyphs.js – the letter shapes, written as finger strokes.
 *
 * Every letter is a list of strokes in the order a child writes them. A stroke
 * is a list of points [x, y] in "glyph units":
 *   y = 0    top line (capital height / ascender)
 *   y = 45   middle line (height of small letters)
 *   y = 100  base line
 *   y = 135  descender line (g, j, p, q, y)
 * Dots (ä, i, j …) are strokes with a single point: the child taps them.
 *
 * Helpers:
 *   P(...points)                    a polyline
 *   A(cx, cy, rx, ry, from, to)     an elliptic arc, angles in degrees, screen
 *                                   orientation (0 = right, 90 = down, -90 = up);
 *                                   from > to runs counter-clockwise on screen
 *   S(...parts)                     joins polylines/arcs into one stroke
 *
 * glyphOf(symbol) returns { strokes, width } with x shifted so the letter starts
 * at x = 0. Digraphs (Au, Sch …), numbers (12) and words are composed from their
 * characters. DIGITS holds 0–9, SHAPE_STROKES the shapes (see shapeGlyph).
 */

const P = (...pts) => pts;

function A(cx, cy, rx, ry, from, to) {
  const n = Math.max(2, Math.ceil(Math.abs(to - from) / 8));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (from + (to - from) * i / n) * Math.PI / 180;
    pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return pts;
}

function S(...parts) {
  const out = [];
  for (const part of parts) {
    for (const p of part) {
      const last = out[out.length - 1];
      if (!last || Math.hypot(last[0] - p[0], last[1] - p[1]) > 0.01) out.push(p);
    }
  }
  return out;
}

/** Capital letters. Height 0..100. */
const UPPER = {
  A: [P([40, 0], [0, 100]), P([40, 0], [80, 100]), P([16, 62], [64, 62])],
  B: [P([0, 0], [0, 100]), S(P([0, 0], [32, 0]), A(32, 25, 25, 25, -90, 90), P([0, 50])),
      S(P([0, 50], [36, 50]), A(36, 75, 26, 25, -90, 90), P([0, 100]))],
  C: [A(50, 50, 46, 50, -40, -320)],
  D: [P([0, 0], [0, 100]), S(P([0, 0], [28, 0]), A(28, 50, 44, 50, -90, 90), P([0, 100]))],
  E: [P([0, 0], [0, 100]), P([0, 0], [58, 0]), P([0, 50], [48, 50]), P([0, 100], [58, 100])],
  F: [P([0, 0], [0, 100]), P([0, 0], [58, 0]), P([0, 50], [48, 50])],
  G: [S(A(50, 50, 46, 50, -40, -360), P([58, 50]))],
  H: [P([0, 0], [0, 100]), P([68, 0], [68, 100]), P([0, 50], [68, 50])],
  I: [P([0, 0], [0, 100])],
  J: [S(P([48, 0], [48, 70]), A(24, 70, 24, 30, 0, 180))],
  K: [P([0, 0], [0, 100]), P([62, 0], [0, 58]), P([22, 40], [64, 100])],
  L: [P([0, 0], [0, 100], [56, 100])],
  M: [P([0, 100], [0, 0], [45, 62], [90, 0], [90, 100])],
  N: [P([0, 100], [0, 0], [70, 100], [70, 0])],
  O: [A(46, 50, 46, 50, -90, -450)],
  P: [P([0, 0], [0, 100]), S(P([0, 0], [32, 0]), A(32, 27, 27, 27, -90, 90), P([0, 54]))],
  Q: [A(46, 50, 46, 50, -90, -450), P([52, 68], [94, 106])],
  R: [P([0, 0], [0, 100]), S(P([0, 0], [32, 0]), A(32, 27, 27, 27, -90, 90), P([0, 54])),
      P([28, 54], [64, 100])],
  S: [S(A(34, 25, 32, 25, -30, -270), A(34, 75, 34, 25, -90, 150))],
  T: [P([0, 0], [70, 0]), P([35, 0], [35, 100])],
  U: [S(P([0, 0], [0, 64]), A(34, 64, 34, 36, 180, 0), P([68, 0]))],
  V: [P([0, 0], [36, 100], [72, 0])],
  W: [P([0, 0], [22, 100], [50, 30], [78, 100], [100, 0])],
  X: [P([0, 0], [68, 100]), P([68, 0], [0, 100])],
  Y: [P([0, 0], [36, 50]), P([72, 0], [36, 50], [36, 100])],
  Z: [P([0, 0], [68, 0], [0, 100], [70, 100])],
};

/** Small letters. Body 45..100, ascenders from 0, descenders to 135. */
const LOWER = {
  a: [A(26, 72.5, 26, 27.5, -15, -375), P([52, 45], [52, 100])],
  b: [P([0, 0], [0, 100]), A(26, 72.5, 26, 27.5, 180, 540)],
  c: [A(27, 72.5, 27, 27.5, -40, -320)],
  d: [A(26, 72.5, 26, 27.5, -15, -375), P([52, 0], [52, 100])],
  e: [S(P([0, 72.5], [52, 72.5]), A(26, 72.5, 26, 27.5, 0, -320))],
  f: [S(A(38, 16, 16, 16, -20, -180), P([22, 100])), P([4, 45], [44, 45])],
  g: [A(26, 72.5, 26, 27.5, -15, -375), S(P([52, 45], [52, 108]), A(27, 108, 25, 27, 0, 160))],
  h: [P([0, 0], [0, 100]), S(A(25, 70, 25, 25, 180, 360), P([50, 100]))],
  i: [P([0, 45], [0, 100]), P([0, 22])],
  j: [S(P([24, 45], [24, 110]), A(4, 110, 20, 25, 0, 160)), P([24, 22])],
  k: [P([0, 0], [0, 100]), P([44, 45], [0, 80]), P([14, 69], [48, 100])],
  l: [P([0, 0], [0, 100])],
  m: [P([0, 45], [0, 100]), S(A(20, 68, 20, 23, 180, 360), P([40, 100])),
      S(A(60, 68, 20, 23, 180, 360), P([80, 100]))],
  n: [P([0, 45], [0, 100]), S(A(25, 70, 25, 25, 180, 360), P([50, 100]))],
  o: [A(28, 72.5, 28, 27.5, -90, -450)],
  p: [P([0, 45], [0, 135]), A(26, 72.5, 26, 27.5, 180, 540)],
  q: [A(26, 72.5, 26, 27.5, -15, -375), P([52, 45], [52, 135])],
  r: [P([0, 45], [0, 100]), A(26, 72, 26, 25, 180, 305)],
  s: [S(A(22, 58.75, 21, 13.75, -30, -270), A(22, 86.25, 23, 13.75, -90, 150))],
  t: [P([16, 12], [16, 100]), P([0, 45], [36, 45])],
  u: [S(P([0, 45], [0, 75]), A(25, 75, 25, 25, 180, 0), P([50, 45])), P([50, 45], [50, 100])],
  v: [P([0, 45], [26, 100], [52, 45])],
  w: [P([0, 45], [17, 100], [35, 60], [53, 100], [70, 45])],
  x: [P([0, 45], [46, 100]), P([46, 45], [0, 100])],
  y: [P([0, 45], [26, 100]), P([52, 45], [12, 135])],
  z: [P([0, 45], [46, 45], [0, 100], [48, 100])],
  // ß is the same in both modes (it has no common capital form).
  'ß': [S(P([0, 100], [0, 25]), A(22, 25, 22, 22, 180, 360), P([26, 50]),
          A(26, 75, 24, 25, -90, 150))],
};

// Umlauts = base letter + two dots above it.
function withDots(strokes, y) {
  const xs = strokes.flat().map(p => p[0]);
  const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  return [...strokes, P([mid - 16, y]), P([mid + 16, y])];
}
UPPER['Ä'] = withDots(UPPER.A, -20);
UPPER['Ö'] = withDots(UPPER.O, -20);
UPPER['Ü'] = withDots(UPPER.U, -20);
UPPER['ß'] = LOWER['ß'];
LOWER['ä'] = withDots(LOWER.a, 22);
LOWER['ö'] = withDots(LOWER.o, 22);
LOWER['ü'] = withDots(LOWER.u, 22);

/** Digits 0–9, same height as capitals (0..100). Numbers 10–20 are composed by glyphOf. */
const DIGITS = {
  '0': [A(34, 50, 34, 50, -90, -450)],
  '1': [P([8, 24], [40, 0], [40, 100])],
  '2': [S(A(32, 30, 32, 30, -165, 30), P([0, 100], [66, 100]))],
  '3': [S(A(30, 25, 30, 25, -160, 90), A(30, 75, 32, 25, -90, 160))],
  '4': [P([40, 0], [0, 66], [68, 66]), P([52, 30], [52, 100])],
  '5': [S(P([8, 0], [5, 45]), A(30, 68, 34, 32, -135, 150)), P([8, 0], [60, 0])],
  '6': [S(A(60, 70, 56, 68, -95, -180), A(34, 70, 30, 30, 180, -180))],
  '7': [P([0, 0], [66, 0], [22, 100])],
  '8': [S(A(34, 25, 26, 25, -90, -270), A(34, 75, 30, 25, -90, 270), A(34, 25, 26, 25, 90, -90))],
  '9': [S(A(32, 30, 30, 30, -10, -360), P([62, 100]))],
};

/** Shapes for tracing and the shape game (traced like letters, one or more strokes). */
function starPoints() {
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const r = i % 2 ? 22 : 55, a = (-90 + i * 36) * Math.PI / 180;
    pts.push([55 + r * Math.cos(a), 55 + r * Math.sin(a)]);
  }
  return pts;
}
const SHAPE_STROKES = {
  kreis: [A(50, 50, 50, 50, -90, -450)],
  quadrat: [P([0, 0], [0, 100], [100, 100], [100, 0], [0, 0])],
  dreieck: [P([55, 0], [0, 100], [110, 100], [55, 0])],
  rechteck: [P([0, 20], [0, 90], [150, 90], [150, 20], [0, 20])],
  stern: [starPoints()],
  herz: [S(P([50, 100], [5.2, 42]), A(26, 30, 24, 24, 150, 360), A(74, 30, 24, 24, 180, 390), P([50, 100]))],
  raute: [P([45, 0], [0, 55], [45, 110], [90, 55], [45, 0])],
};

/** Gap between two letters inside a word or digraph, in glyph units. */
const LETTER_GAP = 22;
/** Smallest width a letter takes in a word (so I and l are not squeezed). */
const MIN_ADVANCE = 14;

const glyphCache = new Map();

/**
 * Shape of one character or of a whole string (digraphs, words).
 * Returns { strokes, width, letters: [{ ch, x0, x1 }] } with x starting at 0.
 * Characters are looked up as written: 'A' uses UPPER, 'a' uses LOWER.
 */
function glyphOf(text) {
  if (glyphCache.has(text)) return glyphCache.get(text);
  const strokes = [];
  const letters = [];
  let x = 0;
  for (const ch of text) {
    const src = UPPER[ch] || LOWER[ch] || DIGITS[ch];
    if (!src) throw new Error('No glyph for ' + ch);
    const xs = src.flat().map(p => p[0]);
    const minX = Math.min(...xs), w = Math.max(...xs) - minX;
    const pad = Math.max(0, (MIN_ADVANCE - w) / 2);
    for (const st of src) strokes.push(st.map(p => [p[0] - minX + x + pad, p[1]]));
    letters.push({ ch, x0: x, x1: x + w + 2 * pad });
    x += w + 2 * pad + LETTER_GAP;
  }
  const g = { strokes, width: x - LETTER_GAP, letters };
  glyphCache.set(text, g);
  return g;
}

/** Points along a polyline, `step` glyph units apart (first and last point included). */
function resample(points, step) {
  if (points.length === 1) return [points[0].slice()];
  const out = [points[0].slice()];
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    const len = Math.hypot(x1 - x0, y1 - y0);
    let d = step - carry;
    while (d <= len) {
      out.push([x0 + (x1 - x0) * d / len, y0 + (y1 - y0) * d / len]);
      d += step;
    }
    carry = len - (d - step);
  }
  const last = points[points.length - 1];
  const end = out[out.length - 1];
  if (Math.hypot(end[0] - last[0], end[1] - last[1]) > step * 0.3) out.push(last.slice());
  else out[out.length - 1] = last.slice();
  return out;
}

/** Shape as a glyph-like object { strokes, width } with x starting at 0. */
function shapeGlyph(key) {
  const strokes = SHAPE_STROKES[key];
  const xs = strokes.flat().map(p => p[0]);
  return { strokes, width: Math.max(...xs) - Math.min(...xs), letters: [] };
}
