/*
 * 07-trace.js – tracing a letter, number, shape or the child's name with the finger.
 *
 * What is traced depends on trace.mode (see TRACE_MODES below):
 *   letters  the chosen letters; afterwards the word gallery and "E wie Ente, …"
 *   numbers  the chosen numbers 1–20; afterwards as many pictures as the number,
 *            counted aloud one by one ("eins, zwei, drei")
 *   shapes   Kreis, Quadrat, Dreieck …; afterwards the name is spoken
 *   name     the child's name from the parent settings, letter after letter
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

const COUNT_STEP = 850;     // ms between two numbers when counting the pictures

const trace = {
  mode: 'letters', list: [], index: 0, symbol: 'A', text: 'A', color: '#e63946',
  timers: [],                    // pending timeouts of the counting animation
  glyph: null, cps: [],          // checkpoints per stroke
  stroke: 0, pos: 0, started: false, done: false,
  view: { s: 1, ox: 0, oy: 0, w: 0, h: 0, top: 0, bottom: 0 },
  finger: null, down: false, idle: 0, time: 0,
};

/**
 * Per mode: the list to go through, how an item is written and shaped, its
 * colour, the key for the star in the overview, what is said at the start,
 * the picture card, and what happens when it is finished.
 */
const TRACE_MODES = {
  letters: {
    list: () => selectedSymbols(),
    text: s => spell(s),
    glyph: t => glyphOf(t),
    color: s => colorOf(s),
    key: s => tracedKey(s),
    sayStart: s => SPOKEN_NAME[s] || upper(s),
    card: () => renderTraceCard(),
    done: () => { showTraceGallery(); return tracePhrase(true); },
    say: () => tracePhrase(trace.done),
  },
  numbers: {
    list: () => selectedNumbers(),
    text: n => n,
    glyph: t => glyphOf(t),
    color: n => PALETTE[(Number(n) - 1) % PALETTE.length],
    key: n => '#' + n,
    sayStart: n => NUMBER_WORDS[Number(n)],
    card: () => renderNumberCard(),
    done: () => { showCountGallery(); return ''; },
    say: () => NUMBER_WORDS[Number(trace.symbol)],
  },
  shapes: {
    list: () => SHAPES.map(sh => sh.key),
    text: k => k,
    glyph: k => shapeGlyph(k),
    color: k => PALETTE[SHAPES.findIndex(sh => sh.key === k) % PALETTE.length],
    key: k => 'form:' + k,
    sayStart: k => shapeInfo(k).name,
    card: () => renderShapeCard(),
    done: () => shapeInfo(trace.symbol).name + '! Super!',
    say: () => shapeInfo(trace.symbol).name,
  },
  name: {
    list: () => [DB.name],
    text: n => spellWord(n),
    glyph: t => glyphOf(t),
    color: () => '#e0409a',
    key: () => 'name',
    sayStart: n => n,
    card: () => renderNameCard(),
    done: () => `Super, ${DB.name}!`,
    say: () => DB.name,
  },
};

function shapeInfo(key) { return SHAPES.find(sh => sh.key === key); }

/** Opens the tracing screen on item `index` of the list of `mode` (default: the current mode). */
function openTrace(index, mode = trace.mode) {
  const m = TRACE_MODES[mode];
  trace.mode = mode;
  trace.list = m.list();
  trace.index = (index + trace.list.length) % trace.list.length;
  trace.symbol = trace.list[trace.index];
  trace.text = m.text(trace.symbol);
  trace.color = m.color(trace.symbol);
  trace.glyph = m.glyph(trace.text);
  trace.cps = trace.glyph.strokes.map(st => resample(st, CP_STEP));
  resetTrace();
  m.card();
  $('trace').dataset.mode = mode;
  showScreen('trace');
  speak(m.sayStart(trace.symbol));
}

function resetTrace() {
  trace.stroke = 0; trace.pos = 0; trace.started = false; trace.done = false;
  trace.idle = 0; trace.finger = null;
  stopTraceTimers();
  $('trace').classList.remove('done');
  $('trace-gallery').hidden = true;
}

function stopTraceTimers() {
  trace.timers.forEach(clearTimeout);
  trace.timers = [];
}

/** Card for a number: the number word under as many small pictures as the number. */
function renderNumberCard() {
  const n = Number(trace.symbol);
  trace.countEmoji = COUNT_EMOJIS[(n - 1) % COUNT_EMOJIS.length];
  $('trace-pic').textContent = '';
  $('trace-word').innerHTML = `<span class="mini-count" style="--n:${Math.min(n, 10)}">${trace.countEmoji.repeat(n)}</span>`;
}

/** Card for a shape: a small filled shape and its name. */
function renderShapeCard() {
  const info = shapeInfo(trace.symbol);
  $('trace-pic').innerHTML = shapeSVG(trace.symbol, trace.color, 40);
  $('trace-word').innerHTML = textSVG(spellWord(info.name), { color: '#3a3a4a', height: 36 });
}

/** Card for the name. */
function renderNameCard() {
  $('trace-pic').textContent = '📛';
  $('trace-word').innerHTML = textSVG(spellWord(DB.name), { color: trace.color, height: 40 });
}

/**
 * After finishing a number: that many pictures; each lights up in turn while
 * its number is spoken ("eins", "zwei", …), then the number is said once more.
 */
function showCountGallery() {
  const n = Number(trace.symbol);
  const box = $('trace-gallery');
  box.innerHTML = '';
  box.classList.add('count');
  for (let i = 1; i <= n; i++) {
    const el = document.createElement('span');
    el.className = 'count-item';
    el.innerHTML = `${trace.countEmoji}<b>${i}</b>`;
    box.appendChild(el);
  }
  box.hidden = false;
  const items = [...box.children];
  items.forEach((el, i) => {
    trace.timers.push(setTimeout(() => {
      el.classList.add('lit');
      speak(NUMBER_WORDS[i + 1]);
    }, 600 + i * COUNT_STEP));
  });
  trace.timers.push(setTimeout(() => speak(NUMBER_WORDS[n] + '!'), 600 + n * COUNT_STEP + 300));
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
  box.classList.remove('count');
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
  // Fixed school lines: capitals and numbers use 0..100 (+ room for umlaut
  // dots), small letters use 0..135 so ascenders and descenders are visible.
  // Shapes have no lines and are fitted to their own size.
  let top, bottom;
  if (trace.mode === 'shapes') {
    const ys = trace.glyph.strokes.flat().map(p => p[1]);
    top = Math.min(...ys) - 22; bottom = Math.max(...ys) + 22;
  } else if (trace.mode === 'numbers' || DB.settings.upper) {
    top = -32; bottom = 114;
  } else {
    top = -12; bottom = 148;
  }
  const gw = trace.glyph.width + 70;
  const s = Math.min(box.height * 0.96 / (bottom - top), box.width * 0.94 / gw);
  trace.top = top;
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
  const m = TRACE_MODES[trace.mode];
  trace.done = true;
  DB.traced[m.key(trace.symbol)] = true;
  save();
  $('trace').classList.add('done');
  SFX.win();
  confetti();
  const phrase = m.done();
  if (phrase) setTimeout(() => { if (trace.done && screen === 'trace') speak(phrase); }, 500);
}

/* ---------- drawing ---------- */

function drawTrace(dt) {
  const c = $('trace-canvas');
  const ctx = c.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const v = trace.view, s = v.s;
  const color = trace.color;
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
  if (trace.mode !== 'shapes') {
    line(0, [], 0.25);
    line(100, [], 0.45);
    if (trace.top > -20) { line(45, [10, 8], 0.3); line(135, [], 0.2); }
  }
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
  $('tr-say').onclick = () => speak(TRACE_MODES[trace.mode].say());
  $('trace-card').onclick = () => speak(TRACE_MODES[trace.mode].say());
}
