/*
 * 12-memory.js – picture memory.
 *
 * DB.memoryPairs pairs (3 to 6, i.e. 6 to 12 cards) lie face down. Two cards
 * are turned per try: a pair stays open and its word is spoken; otherwise
 * both turn back after MEMORY_BACK ms. When all pairs are found there is
 * confetti and a star, the next game gets one pair more (up to MEMORY_MAX),
 * and it starts after MEMORY_NEXT ms.
 */

const MEMORY_BACK = 1000;
const MEMORY_NEXT = 2800;

const memory = { cards: [], open: [], found: 0, busy: false, timer: 0 };

function openMemory() {
  showScreen('memory');
  newMemoryGame();
}

function newMemoryGame() {
  clearTimeout(memory.timer);
  const pairs = DB.memoryPairs;
  // Different pictures only (some words share an emoji).
  const words = [];
  for (const w of shuffle(WORDS.slice())) {
    if (!words.some(x => x[1] === w[1])) words.push(w);
    if (words.length === pairs) break;
  }
  memory.cards = shuffle([...words, ...words].map(w => ({ word: w[0], emoji: w[1], done: false })));
  memory.open = [];
  memory.found = 0;
  memory.busy = false;
  $('memory-stars').textContent = '⭐ ' + DB.stars;
  const grid = $('memory-grid');
  grid.style.setProperty('--cols', pairs <= 3 ? 3 : 4);
  grid.innerHTML = '';
  memory.cards.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'mcard';
    b.id = 'mc-' + i;
    b.innerHTML = `<span class="mback">?</span><span class="mface">${c.emoji}</span>`;
    b.onclick = () => flipCard(i);
    grid.appendChild(b);
  });
}

function flipCard(i) {
  const c = memory.cards[i];
  if (memory.busy || c.done || memory.open.includes(i)) return;
  $('mc-' + i).classList.add('up');
  SFX.pop();
  memory.open.push(i);
  if (memory.open.length < 2) return;
  const [a, b] = memory.open;
  if (memory.cards[a].emoji === memory.cards[b].emoji) {
    memory.cards[a].done = memory.cards[b].done = true;
    $('mc-' + a).classList.add('found');
    $('mc-' + b).classList.add('found');
    memory.open = [];
    memory.found++;
    speak(memory.cards[a].word);
    if (memory.found === memory.cards.length / 2) winMemory();
  } else {
    memory.busy = true;
    memory.timer = setTimeout(() => {
      $('mc-' + a).classList.remove('up');
      $('mc-' + b).classList.remove('up');
      memory.open = [];
      memory.busy = false;
    }, MEMORY_BACK);
  }
}

function winMemory() {
  DB.stars++;
  DB.memoryPairs = Math.min(MEMORY_MAX, DB.memoryPairs + 1);
  save();
  $('memory-stars').textContent = '⭐ ' + DB.stars;
  setTimeout(() => { SFX.win(); confetti(); speak('Super! Alle Paare gefunden!'); }, 600);
  memory.timer = setTimeout(() => { if (screen === 'memory') newMemoryGame(); }, MEMORY_NEXT);
}
