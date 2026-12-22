/*
 * 06-pick.js – "Meine Auswahl": the child chooses which letters and numbers to practise.
 *
 * All active letters are shown as tiles; tapping one switches it on or off.
 * "Alle" chooses every letter, "Keine" clears the choice so single letters can
 * be tapped (leaving with nothing chosen counts as "all"). The choice is saved
 * in DB.selected and used by the letter overview, tracing, the gap game, the
 * first-sound game and "Groß & klein".
 * Below, the numbers 1–20 work the same way (DB.numbers): they are used by
 * "Zahlen malen", "Zählen" and "Wie viele?".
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

  const nums = new Set(DB.numbers ? DB.numbers : NUMBERS);
  const ngrid = $('pick-num-grid');
  ngrid.innerHTML = '';
  NUMBERS.forEach((num, i) => {
    const on = nums.has(num);
    const b = document.createElement('button');
    b.className = 'tile' + (on ? ' picked' : ' unpicked');
    b.id = 'pnum-' + i;
    b.innerHTML = textSVG(num, { color: on ? PALETTE[i % PALETTE.length] : '#c3c7d6', height: 50 }) +
      (on ? '<span class="tile-check">✔</span>' : '');
    b.onclick = () => { SFX.pop(); toggleNumber(num); };
    ngrid.appendChild(b);
  });
  $('pick-num-count').textContent = nums.size === NUMBERS.length ? 'Alle' : String(nums.size);
}

function toggleNumber(num) {
  const nums = new Set(DB.numbers ? DB.numbers : NUMBERS);
  if (nums.has(num)) nums.delete(num); else nums.add(num);
  DB.numbers = NUMBERS.filter(n => nums.has(n));
  save();
  renderPick();
}

function pickNumbers(all) {
  DB.numbers = all ? null : [];
  save();
  renderPick();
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

/** Small preview of the choice for the home card: "Alle" or the first letters, then the numbers. */
function renderPickPreview() {
  const box = $('home-pick-icon');
  const nums = selectedNumbers();
  const numText = nums.length === NUMBERS.length ? '1–20' : nums.slice(0, 4).join(' ') + (nums.length > 4 ? ' …' : '');
  const tail = `<span class="pick-nums">${numText}</span>`;
  if (allSelected()) { box.innerHTML = '<span class="pick-all">ABC</span>' + tail; return; }
  const syms = selectedSymbols();
  const shown = syms.slice(0, 4).map(s => spell(s));
  box.innerHTML = wordSVG(shown, { colors: syms.slice(0, 4).map(colorOf), height: 40 }) +
    (syms.length > 4 ? '<span class="pick-more">…</span>' : '') + tail;
}
