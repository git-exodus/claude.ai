/*
 * 05-ui.js – shared drawing and screen helpers.
 *
 * Letters are never drawn with a font: everything uses the stroke shapes from
 * 02-glyphs.js, so the letters in words, buttons and the tracing area all look
 * the same (single-storey "a", school-style "t" and so on).
 *
 *   colorOf(symbol)        fixed colour of a symbol (neighbouring letters differ)
 *   textSVG(text, opts)    SVG markup of a string drawn with the stroke shapes
 *   wordSVG(units, opts)   like textSVG, but per unit, with an optional gap box
 *   shapeSVG(key, color)   a filled shape
 *   showScreen(id)         switches between the screens (one <section> each)
 *   confetti()             a burst of confetti over the whole screen
 */

const $ = id => document.getElementById(id);

const PALETTE = ['#e63946', '#f77f00', '#d4a000', '#2a9d38', '#1d8fe1', '#7b3fe4', '#e0409a', '#00a3a3'];
const ALL_SYMBOLS = [...BASE_LETTERS, ...UMLAUTS, ...DIGRAPHS];

function colorOf(symbol) {
  const i = ALL_SYMBOLS.indexOf(canonical(symbol));
  return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
}

/** Vertical frame (glyph units) used for words, so all words line up the same way. */
function frameOf() {
  return DB.settings.upper ? [-30, 106] : [4, 140];
}

const STROKE_W = 13;

/** SVG path markup for a list of strokes, shifted by dx. Single points become dots. */
function strokePaths(strokes, dx, color) {
  return strokes.map(st => {
    if (st.length === 1) {
      return `<circle cx="${(st[0][0] + dx).toFixed(1)}" cy="${st[0][1].toFixed(1)}" r="${STROKE_W * 0.62}" fill="${color}"/>`;
    }
    const d = st.map((p, i) => (i ? 'L' : 'M') + (p[0] + dx).toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    return `<path d="${d}" stroke="${color}"/>`;
  }).join('');
}

/**
 * SVG of `text` (already spelled for the current mode).
 *   color   colour of the whole text
 *   height  CSS height in px (width follows from the shape)
 */
function textSVG(text, { color = '#333', height = 60 } = {}) {
  return wordSVG([text], { colors: [color], height });
}

/**
 * SVG of a word made of units (['M', 'a', 'u', 's'] or ['Sch', 'a', 'f']).
 *   colors     colour per unit (array), missing entries are dark grey
 *   gap        index of the missing unit, or -1
 *   gapWidth   width of the gap box in glyph units
 *   height     CSS height in px
 */
function wordSVG(units, { colors = [], gap = -1, gapWidth = 60, height = 60 } = {}) {
  const [top, bottom] = frameOf();
  const pad = STROKE_W;
  let x = pad, body = '';
  units.forEach((u, i) => {
    if (i === gap) {
      body += `<rect class="gapbox" x="${x}" y="${top + 6}" width="${gapWidth}" height="${bottom - top - 12}" rx="14"/>` +
        `<text class="gapq" x="${x + gapWidth / 2}" y="${(top + bottom) / 2 + 22}">?</text>`;
      x += gapWidth + LETTER_GAP;
      return;
    }
    const g = glyphOf(u);
    body += strokePaths(g.strokes, x, colors[i] || '#3a3a4a');
    x += g.width + LETTER_GAP;
  });
  const w = x - LETTER_GAP + pad;
  const h = bottom - top;
  return `<svg class="glyph" viewBox="0 ${top} ${w.toFixed(1)} ${h}" style="height:${height}px;width:${(height * w / h).toFixed(1)}px" ` +
    `fill="none" stroke-width="${STROKE_W}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

/**
 * A shape (02-glyphs.js SHAPE_STROKES) as a filled SVG, `size` px high.
 * Used on tiles, the picture card and in the shape game.
 */
function shapeSVG(key, color, size = 60) {
  const pts = SHAPE_STROKES[key].flat();
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs) - 6, y0 = Math.min(...ys) - 6;
  const w = Math.max(...xs) - x0 + 6, h = Math.max(...ys) - y0 + 6;
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('') + 'Z';
  const stroke = color === '#ffffff' ? '#c9cede' : 'rgba(0,0,0,.18)';
  return `<svg class="shape" viewBox="${x0} ${y0} ${w} ${h}" style="height:${size}px;width:${(size * w / h).toFixed(1)}px">` +
    `<path d="${d}" fill="${color}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round"/></svg>`;
}

/** Name of the screen on display: 'home', 'menu', 'pick', 'letters', 'trace', 'gap', 'quiz', 'count' or 'memory'. */
let screen = 'home';

function showScreen(id) {
  screen = id;
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
  if (id === 'trace') resizeTrace();
}

/* ---------- confetti ---------- */

const fx = { canvas: null, ctx: null, parts: [], running: false };

function confetti(amount = 90) {
  const c = fx.canvas;
  const w = c.width, h = c.height;
  for (let i = 0; i < amount; i++) {
    fx.parts.push({
      x: w * (0.2 + Math.random() * 0.6), y: h * 0.45,
      vx: (Math.random() - 0.5) * w * 1.4, vy: -h * (0.6 + Math.random() * 0.7),
      r: (6 + Math.random() * 8) * (window.devicePixelRatio || 1),
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
      color: PALETTE[i % PALETTE.length], life: 2.2 + Math.random(),
      round: Math.random() < 0.3,
    });
  }
  if (!fx.running) { fx.running = true; fx.last = performance.now(); requestAnimationFrame(fxFrame); }
}

function fxFrame(now) {
  const dt = Math.min(0.05, (now - fx.last) / 1000);
  fx.last = now;
  const { ctx, canvas } = fx;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const p of fx.parts) {
    p.vy += canvas.height * 1.3 * dt;
    p.vx *= 1 - 1.2 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.rot += p.vr * dt; p.life -= dt;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.r * 0.6, 0, Math.PI * 2); ctx.fill(); }
    else ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
    ctx.restore();
  }
  fx.parts = fx.parts.filter(p => p.life > 0 && p.y < canvas.height + 50);
  if (fx.parts.length) requestAnimationFrame(fxFrame);
  else { fx.running = false; ctx.clearRect(0, 0, canvas.width, canvas.height); }
}

function resizeFx() {
  const dpr = window.devicePixelRatio || 1;
  fx.canvas.width = innerWidth * dpr;
  fx.canvas.height = innerHeight * dpr;
}
