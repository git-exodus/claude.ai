/*
 * 06-pick.js – "Meine Buchstaben": the child chooses which letters to practise.
 *
 * All active letters are shown as tiles; tapping one switches it on or off.
 * "Alle" chooses every letter, "Keine" clears the choice so single letters can
 * be tapped (leaving with nothing chosen counts as "all"). The choice is saved
 * in DB.selected and used by the letter overview, tracing and the gap game.
 */

/** Symbols chosen on this screen right now (canonical spelling). */
function pickedSet() {
  return new Set(DB.selected ? DB.selected : activeSymbols());
}

function renderPick() {
  const chosen = pickedSet();
  const grid = $('pick-grid');
  grid.innerHTML = '';
  activeSymbols().forEach((sym, i) => {
    const on = chosen.has(sym);
    const b = document.createElement('button');
    b.className = 'tile' + (on ? ' picked' : ' unpicked');
    b.id = 'pick-' + i;
    b.innerHTML = textSVG(spell(sym), { color: on ? colorOf(sym) : '#c3c7d6', height: 58 }) +
      (on ? '<span class="tile-check">✔</span>' : '');
    b.onclick = () => { SFX.pop(); togglePick(sym); };
    grid.appendChild(b);
  });
  const n = activeSymbols().filter(s => chosen.has(s)).length;
  $('pick-count').textContent = n === activeSymbols().length ? 'Alle' : String(n);
}

function togglePick(sym) {
  const chosen = pickedSet();
  if (chosen.has(sym)) chosen.delete(sym); else chosen.add(sym);
  DB.selected = [...chosen];
  save();
  renderPick();
}

function pickAll() {
  DB.selected = null;
  save();
  renderPick();
}

function pickNone() {
  DB.selected = [];
  save();
  renderPick();
}

function openPick() {
  renderPick();
  showScreen('pick');
}

/** Small preview of the choice for the home card: "Alle" or the first letters. */
function renderPickPreview() {
  const box = $('home-pick-icon');
  if (allSelected()) { box.innerHTML = '<span class="pick-all">Alle</span>'; return; }
  const syms = selectedSymbols();
  const shown = syms.slice(0, 4).map(s => spell(s));
  box.innerHTML = wordSVG(shown, { colors: syms.slice(0, 4).map(colorOf), height: 46 }) +
    (syms.length > 4 ? '<span class="pick-more">…</span>' : '');
}
