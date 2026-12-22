/*
 * 08-gap.js – the gap game "Welcher Buchstabe fehlt?".
 *
 * A round: a picture (emoji), its word with one unit missing, and three big
 * letter buttons. The child taps one:
 *   right -> the letter appears in the gap, confetti, a star, the word is spoken,
 *            and the next round starts after NEXT_DELAY ms
 *   wrong -> the button shakes and greys out; no penalty, the child tries again
 *
 * Two ways of choosing the word:
 *   all letters chosen ("Alle")  -> any word, any allowed unit may be missing;
 *                                   the last RECENT words are not repeated
 *   some letters chosen (A, B …) -> only words of these letters (wordPlaces in
 *                                   03-state.js), the chosen letter is missing,
 *                                   usually at the start ("_NTE"). The words go
 *                                   round as a shuffled deck: every word once,
 *                                   then the deck is shuffled again.
 *
 * Which unit may be missing also follows the parent switches (see unitAllowed
 * and tokenize in 03-state.js): umlauts only with "Umlaute" on, Sch/Ch/Au/Ei/Eu
 * as one unit only with "Doppellaute" on.
 */

const NEXT_DELAY = 2300;
const RECENT = 20;   // words not repeated in "Alle" mode

const gap = {
  word: '', emoji: '', units: [], index: 0, answer: '', options: [],
  solved: false, recent: [], timer: 0,
  deck: [], deckKey: '',   // shuffled word places for the chosen letters
};

/** Next place from the deck of the chosen letters; rebuilds the deck when it is empty or the choice changed. */
function nextFromDeck() {
  const key = selectedSymbols().join(',') + '|' + DB.settings.upper + DB.settings.digraph;
  if (key !== gap.deckKey || !gap.deck.length) {
    const last = gap.deckKey === key ? gap.recent[gap.recent.length - 1] : null;
    gap.deck = shuffle(selectedSymbols().flatMap(wordPlaces));
    // Do not start the new round of the deck with the word just played.
    if (gap.deck.length > 1 && gap.deck[gap.deck.length - 1].entry[0] === last) gap.deck.unshift(gap.deck.pop());
    gap.deckKey = key;
  }
  return gap.deck.pop();
}

function openGap() {
  showScreen('gap');
  newGapRound();
}

function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Starts a new round. `forceWord` (canonical word) is used by the tests. */
function newGapRound(forceWord) {
  clearTimeout(gap.timer);
  let entry, index = -1;
  if (forceWord) {
    entry = WORDS.find(w => w[0] === forceWord);
  } else if (allSelected()) {
    const fresh = WORDS.filter(w => !gap.recent.includes(w[0]));
    entry = pick(fresh.length ? fresh : WORDS);
  } else {
    const place = nextFromDeck();
    entry = place.entry;
    index = place.index;
  }
  gap.recent = [...gap.recent, entry[0]].slice(-RECENT);
  gap.word = spellWord(entry[0]);
  gap.emoji = entry[1];
  gap.units = tokenize(gap.word);
  if (index < 0) {
    const allowed = gap.units.map((u, i) => (unitAllowed(u) ? i : -1)).filter(i => i >= 0);
    index = pick(allowed);
  }
  gap.index = index;
  gap.answer = gap.units[gap.index].text;
  gap.options = gapOptions(gap.answer, gap.index === 0);
  gap.solved = false;
  renderGap();
  setTimeout(() => { if (screen === 'gap' && !gap.solved) speak(entry[0]); }, 300);
}

/**
 * The answer plus two different wrong choices, shuffled. All three are written
 * the same way as the gap (capital at the start of a word in small mode).
 * A missing Sch/Ch/Au/Ei/Eu gets one other digraph among the wrong choices.
 */
function gapOptions(answer, first) {
  const ans = canonical(answer);
  const pool = activeSymbols().filter(s => s !== ans);
  const wrong = [];
  if (DIGRAPHS.includes(ans)) wrong.push(pick(pool.filter(s => DIGRAPHS.includes(s))));
  while (wrong.length < 2) {
    const s = pick(pool.filter(x => !DIGRAPHS.includes(x)));
    if (!wrong.includes(s)) wrong.push(s);
  }
  return shuffle([answer, ...wrong.map(s => spell(s, first))]);
}

function renderGap() {
  $('gap-pic').textContent = gap.emoji;
  $('gap-pic').classList.remove('pop');
  $('gap-stars').textContent = '⭐ ' + DB.stars;
  renderGapWord();
  const box = $('gap-options');
  box.innerHTML = '';
  gap.options.forEach((opt, i) => {
    const b = document.createElement('button');
    b.className = 'opt';
    b.id = 'opt-' + i;
    b.innerHTML = textSVG(opt, { color: colorOf(opt), height: 64 });
    b.onclick = () => chooseGap(i);
    box.appendChild(b);
  });
}

function renderGapWord() {
  const texts = gap.units.map(u => u.text);
  const colors = texts.map((t, i) => (i === gap.index ? colorOf(gap.answer) : '#3a3a4a'));
  const gw = Math.max(62, glyphOf(gap.answer).width + 26);
  // Scale long words down so they fit the screen width.
  const height = Math.min(78, Math.max(40, 560 / Math.max(4, gap.word.length)));
  $('gap-word').innerHTML = wordSVG(texts, { colors, gap: gap.solved ? -1 : gap.index, gapWidth: gw, height });
}

function chooseGap(i) {
  if (gap.solved) return;
  const b = $('opt-' + i);
  if (gap.options[i] === gap.answer) {
    gap.solved = true;
    b.classList.add('right');
    renderGapWord();
    $('gap-pic').classList.add('pop');
    DB.stars++;
    save();
    $('gap-stars').textContent = '⭐ ' + DB.stars;
    SFX.win();
    confetti(70);
    speak('Super! ' + canonicalWord());
    gap.timer = setTimeout(() => { if (screen === 'gap') newGapRound(); }, NEXT_DELAY);
  } else if (!b.disabled) {
    b.disabled = true;
    b.classList.add('wrong');
    SFX.wrong();
  }
}

/** The word in normal spelling (for speech, which would spell out "MAUS"). */
function canonicalWord() {
  const entry = WORDS.find(w => spellWord(w[0]) === gap.word);
  return entry ? entry[0] : gap.word;
}

function setupGap() {
  $('gap-pic').onclick = () => speak(canonicalWord());
  $('gap-say').onclick = () => speak(canonicalWord());
}
