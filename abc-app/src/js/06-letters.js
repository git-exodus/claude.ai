/*
 * 06-letters.js – overview grids for tracing: letters, numbers or shapes.
 *
 * Letters and numbers show the ones chosen on "Meine Auswahl" (all by default).
 * Each tile shows the item in its colour; items traced at least once get a star
 * (for letters per writing mode). Tapping a tile opens the tracing screen.
 */

/** Which grid is shown: 'letters', 'numbers' or 'shapes' (same as trace modes). */
let overviewMode = 'letters';

function renderLetters() {
  const m = TRACE_MODES[overviewMode];
  const grid = $('letter-grid');
  grid.innerHTML = '';
  grid.dataset.mode = overviewMode;
  $('letters-title').textContent = { letters: '✍️', numbers: '🔢', shapes: '🔷' }[overviewMode];
  m.list().forEach((item, i) => {
    const b = document.createElement('button');
    b.className = 'tile';
    b.id = 'tile-' + i;
    const art = overviewMode === 'shapes'
      ? shapeSVG(item, m.color(item), 52)
      : textSVG(m.text(item), { color: m.color(item), height: 58 });
    b.innerHTML = art + (DB.traced[m.key(item)] ? '<span class="tile-star">⭐</span>' : '');
    b.onclick = () => { SFX.pop(); openTrace(i, overviewMode); };
    grid.appendChild(b);
  });
}

function openLetters(mode = overviewMode) {
  overviewMode = mode;
  renderLetters();
  showScreen('letters');
}
