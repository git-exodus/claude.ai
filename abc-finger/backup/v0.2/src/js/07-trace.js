/*
 * 07-trace.js – tracing a letter with the finger.
 *
 * The letter is drawn as a wide light "road" with a dashed middle line. The
 * stroke to do next shows a numbered start dot and an arrow. While the finger
 * follows the stroke, the road fills with the letter's colour.
 *
 * How following works (kept forgiving for 3–5 year olds):
 *   - Each stroke is resampled into checkpoints CP_STEP glyph units apart.
 *   - A stroke starts when the finger touches near its first checkpoint.
 *   - Then the finger only has to come within TOLERANCE of one of the next
 *     LOOKAHEAD checkpoints; progress jumps to the farthest one reached.
 *     The lookahead stops shortcuts across the letter (e.g. closing an O at once).
 *   - Lifting the finger keeps the progress; the child continues where it stopped.
 *   - Dots (i, j, ä …) are done by tapping near them.
 *   - When the finger rests for IDLE_DEMO seconds, a glowing dot shows the way.
 */

const CP_STEP = 4;          // glyph units between checkpoints
const TOLERANCE = 21;       // glyph units the finger may be off the line
const MIN_TOL_PX = 30;      // …but never less than this many CSS pixels
const LOOKAHEAD = 9;        // checkpoints the finger may skip ahead
const IDLE_DEMO = 2.5;      // seconds without touch before the hint dot runs

const trace = {
  list: [], index: 0, symbol: 'A', text: 'A',
  glyph: null, cps: [],          // checkpoints per stroke
  stroke: 0, pos: 0, started: false, done: false,
  view: { s: 1, ox: 0, oy: 0, w: 0, h: 0, top: 0, bottom: 0 },
  finger: null, down: false, idle: 0, time: 0,
};

/** Opens the tracing screen on the chosen symbol with the given index. */
function openTrace(index) {
  trace.list = selectedSymbols();
  trace.index = (index + trace.list.length) % trace.list.length;
  trace.symbol = trace.list[trace.index];
  trace.text = spell(trace.symbol);
  trace.glyph = glyphOf(trace.text);
  trace.cps = trace.glyph.strokes.map(st => resample(st, CP_STEP));
  resetTrace();
  renderTraceCard();
  showScreen('trace');
  speak(SPOKEN_NAME[trace.symbol] || upper(trace.symbol));
}

function resetTrace() {
  trace.stroke = 0; trace.pos = 0; trace.started = false; trace.done = false;
  trace.idle = 0; trace.finger = null;
  $('trace').classList.remove('done');
  $('trace-gallery').hidden = true;
}

/**
 * Splits a written word so that `symbol` is one unit and can be coloured:
 * returns { units, colors } for wordSVG. `inside` looks for the symbol after
 * the first letter first ("X wie in Taxi").
 */
function splitWordFor(word, symbol, inside = false) {
  const low = word.toLowerCase(), key = symbol.toLowerCase();
  let at = inside ? low.indexOf(key, 1) : low.indexOf(key);
  if (at < 0) at = low.indexOf(key);
  const units = [], colors = [];
  for (let i = 0; i < word.length;) {
    if (i === at) { units.push(word.slice(i, i + key.length)); colors.push(colorOf(symbol)); i += key.length; }
    else { units.push(word[i]); colors.push('#9aa0b4'); i++; }
  }
  return { units, colors };
}

/** Picture card above the letter: emoji and the word with the letter in colour. */
function renderTraceCard() {
  const info = LETTER_WORD[trace.symbol];
  const word = spellWord(info.word);
  $('trace-pic').textContent = emojiOf(info.word);
  const { units, colors } = splitWordFor(word, trace.symbol, info.inside);
  $('trace-word').innerHTML = wordSVG(units, { colors, height: 46 });
}

/**
 * Sentence for the finished letter: "A wie Apfel" or "X, wie in Taxi".
 * With `all` set, the other words of the letter follow, at most SPOKEN_WORDS
 * in total ("E wie Ente, Ei, Eis, Eule, Elefant, Erdbeere"); the gallery shows all.
 */
const SPOKEN_WORDS = 6;

function tracePhrase(all = false) {
  const info = LETTER_WORD[trace.symbol];
  const name = SPOKEN_NAME[trace.symbol] || upper(trace.symbol);
  const words = all ? wordsFor(trace.symbol).map(w => w[0]).slice(0, SPOKEN_WORDS) : [info.word];
  if (!words.includes(info.word)) words.unshift(info.word);
  return (info.inside ? `${name}, wie in ` : `${name} wie `) + words.join(', ');
}

/** After finishing: all words of the letter as picture chips; tapping one says it. */
function showTraceGallery() {
  const box = $('trace-gallery');
  box.innerHTML = '';
  for (const [word, emoji] of wordsFor(trace.symbol)) {
    const chip = document.createElement('button');
    chip.className = 'chip';
    const { units, colors } = splitWordFor(spellWord(word), trace.symbol);
    chip.innerHTML = `<span class="chip-pic">${emoji}</span>` + wordSVG(units, { colors, height: 26 });
    chip.onclick = () => speak(word);
    box.appendChild(chip);
  }
  box.hidden = false;
  box.scrollLeft = 0;
}

/** Fits the letter into the canvas. Called on open and on resize. */
function resizeTrace() {
  const c = $('trace-canvas');
  const box = $('trace-area').getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.max(1, box.width * dpr);
  c.height = Math.max(1, box.height * dpr);
  c.style.width = box.width + 'px';
  c.style.height = box.height + 'px';
  if (!trace.glyph) return;
  // Fixed school lines: capitals use 0..100 (+ room for umlaut dots),
  // small letters use 0..135 so ascenders and descenders are visible.
  const top = DB.settings.upper ? -32 : -12;
  const bottom = DB.settings.upper ? 114 : 148;
  const gw = trace.glyph.width + 70;
  const s = Math.min(box.height * 0.96 / (bottom - top), box.width * 0.94 / gw);
  trace.view = {
    s, w: box.width, h: box.height, top, bottom,
    ox: (box.width - trace.glyph.width * s) / 2,
    oy: (box.height - (bottom - top) * s) / 2 - top * s,
  };
}

/** Glyph units -> CSS pixels. */
function toPx(p) {
  const v = trace.view;
  return [v.ox + p[0] * v.s, v.oy + p[1] * v.s];
}

/** Finger position (CSS pixels) -> glyph units. */
function toGlyph(x, y) {
  const v = trace.view;
  return [(x - v.ox) / v.s, (y - v.oy) / v.s];
}

function tolerance() {
  return Math.max(TOLERANCE, MIN_TOL_PX / trace.view.s);
}

/** Moves the progress along the current stroke for a finger at glyph point g. */
function feedTrace(g) {
  if (trace.done) return;
  const cps = trace.cps[trace.stroke];
  const tol = tolerance();
  const near = p => Math.hypot(p[0] - g[0], p[1] - g[1]) <= tol;
  if (!trace.started) {
    // Starting is a little easier than following: 1.3 × the tolerance.
    if (Math.hypot(cps[0][0] - g[0], cps[0][1] - g[1]) > tol * 1.3) return;
    trace.started = true;
    trace.pos = 0;
  }
  for (let j = Math.min(cps.length - 1, trace.pos + LOOKAHEAD); j > trace.pos; j--) {
    if (near(cps[j])) { trace.pos = j; break; }
  }
  if (trace.pos >= cps.length - 1) finishStroke();
}

function finishStroke() {
  trace.stroke++;
  trace.pos = 0;
  trace.started = false;
  if (trace.stroke >= trace.cps.length) finishLetter();
  else SFX.stroke();
}

function finishLetter() {
  trace.done = true;
  DB.traced[tracedKey(trace.symbol)] = true;
  save();
  $('trace').classList.add('done');
  SFX.win();
  confetti();
  showTraceGallery();
  setTimeout(() => { if (trace.done && screen === 'trace') speak(tracePhrase(true)); }, 500);
}

/* ---------- drawing ---------- */

function drawTrace(dt) {
  const c = $('trace-canvas');
  const ctx = c.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const v = trace.view, s = v.s;
  const color = colorOf(trace.symbol);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, v.w, v.h);
  if (!trace.glyph) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // School lines.
  const line = (y, dash, alpha) => {
    const py = v.oy + y * s;
    ctx.setLineDash(dash);
    ctx.strokeStyle = `rgba(90,110,160,${alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(8, py); ctx.lineTo(v.w - 8, py); ctx.stroke();
  };
  line(0, [], 0.25);
  line(100, [], 0.45);
  if (!DB.settings.upper) { line(45, [10, 8], 0.3); line(135, [], 0.2); }
  ctx.setLineDash([]);

  const pathOf = pts => {
    ctx.beginPath();
    pts.forEach((p, i) => { const [x, y] = toPx(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  };
  const dot = (p, r) => { const [x, y] = toPx(p); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); };

  // The road: outline, then white.
  for (const [w, col] of [[34, '#d5dbee'], [28, '#ffffff']]) {
    for (const st of trace.glyph.strokes) {
      if (st.length === 1) { dot(st[0], w * s * 0.62); ctx.fillStyle = col; ctx.fill(); }
      else { pathOf(st); ctx.strokeStyle = col; ctx.lineWidth = w * s; ctx.stroke(); }
    }
  }

  // Dashed middle line on strokes not yet done.
  ctx.setLineDash([3 * s, 6 * s]);
  ctx.strokeStyle = color + '88';
  ctx.lineWidth = Math.max(2, 2.5 * s);
  trace.glyph.strokes.forEach((st, i) => {
    if (i < trace.stroke || st.length === 1) return;
    pathOf(st); ctx.stroke();
  });
  ctx.setLineDash([]);

  // Filled part: finished strokes plus progress on the current one.
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  trace.cps.forEach((cps, i) => {
    let pts = null;
    if (i < trace.stroke || trace.done) pts = cps;
    else if (i === trace.stroke && trace.started) pts = cps.slice(0, trace.pos + 1);
    if (!pts) return;
    if (cps.length === 1 || pts.length === 1) { dot(pts[0], 22 * s * 0.6); ctx.fill(); }
    else { pathOf(pts); ctx.lineWidth = 22 * s; ctx.stroke(); }
  });

  if (!trace.done) {
    const cps = trace.cps[trace.stroke];
    const pulse = 1 + 0.12 * Math.sin(trace.time * 6);
    // Arrow showing the direction of the current stroke.
    if (cps.length > 1 && !trace.started) {
      const a = toPx(cps[0]), b = toPx(cps[Math.min(cps.length - 1, 7)]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const tip = [a[0] + Math.cos(ang) * 34 * s, a[1] + Math.sin(ang) * 34 * s];
      ctx.fillStyle = '#ffb703';
      ctx.beginPath();
      ctx.moveTo(tip[0] + Math.cos(ang) * 10 * s, tip[1] + Math.sin(ang) * 10 * s);
      ctx.lineTo(tip[0] + Math.cos(ang + 2.4) * 11 * s, tip[1] + Math.sin(ang + 2.4) * 11 * s);
      ctx.lineTo(tip[0] + Math.cos(ang - 2.4) * 11 * s, tip[1] + Math.sin(ang - 2.4) * 11 * s);
      ctx.closePath(); ctx.fill();
    }
    // Numbered start dot (or the tap target for a dot).
    const start = trace.started ? cps[trace.pos] : cps[0];
    dot(start, 15 * s * (trace.started ? 1 : pulse));
    ctx.fillStyle = trace.started ? '#ffffff' : color;
    ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.stroke();
    if (!trace.started) {
      const [x, y] = toPx(start);
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${Math.round(17 * s)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(trace.stroke + 1), x, y + 1);
    }
    // Hint dot running along the rest of the stroke after a pause.
    if (trace.idle > IDLE_DEMO && cps.length > 1) {
      const rest = cps.slice(trace.started ? trace.pos : 0);
      const k = Math.floor(((trace.idle - IDLE_DEMO) % 1.8) / 1.8 * rest.length);
      dot(rest[Math.min(rest.length - 1, k)], 11 * s);
      ctx.fillStyle = 'rgba(255,183,3,0.9)'; ctx.fill();
    }
  }

  // Sparkle under the finger.
  if (trace.down && trace.finger) {
    ctx.beginPath(); ctx.arc(trace.finger[0], trace.finger[1], 14, 0, Math.PI * 2);
    ctx.fillStyle = color + '55'; ctx.fill();
  }
}

/* ---------- input ---------- */

function setupTraceInput() {
  const c = $('trace-canvas');
  const at = e => {
    const r = c.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  c.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { c.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
    trace.down = true; trace.idle = 0;
    trace.finger = at(e);
    feedTrace(toGlyph(...trace.finger));
  });
  c.addEventListener('pointermove', e => {
    if (!trace.down) return;
    trace.finger = at(e); trace.idle = 0;
    feedTrace(toGlyph(...trace.finger));
  });
  const up = () => { trace.down = false; trace.idle = 0; };
  c.addEventListener('pointerup', up);
  c.addEventListener('pointercancel', up);

  $('tr-prev').onclick = () => { SFX.pop(); openTrace(trace.index - 1); };
  $('tr-next').onclick = () => { SFX.pop(); openTrace(trace.index + 1); };
  $('tr-again').onclick = () => { SFX.pop(); resetTrace(); };
  $('tr-say').onclick = () => speak(tracePhrase(trace.done));
  $('trace-card').onclick = () => speak(tracePhrase(trace.done));
}
