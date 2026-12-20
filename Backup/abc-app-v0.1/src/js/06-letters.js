/*
 * 06-letters.js – the letter overview (grid of all active letters).
 *
 * Each tile shows the letter in its colour; letters traced at least once in
 * the current mode get a star. Tapping a tile opens the tracing screen.
 */

function renderLetters() {
  const grid = $('letter-grid');
  grid.innerHTML = '';
  activeSymbols().forEach((sym, i) => {
    const b = document.createElement('button');
    b.className = 'tile';
    b.id = 'tile-' + i;
    b.innerHTML = textSVG(spell(sym), { color: colorOf(sym), height: 58 }) +
      (DB.traced[tracedKey(sym)] ? '<span class="tile-star">⭐</span>' : '');
    b.onclick = () => { SFX.pop(); openTrace(i); };
    grid.appendChild(b);
  });
}

function openLetters() {
  renderLetters();
  showScreen('letters');
}
