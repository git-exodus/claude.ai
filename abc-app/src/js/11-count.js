/*
 * 11-count.js – "Zählen": tap every picture, the app counts along.
 *
 * A round shows n pictures (n from the chosen numbers) spread over a grid.
 * Each tap on a picture not yet counted marks it with its number and speaks
 * the number ("eins", "zwei" …). After the last one the big number appears,
 * is spoken ("Fünf!"), and the next round starts after COUNT_NEXT ms.
 */

const COUNT_NEXT = 2600;

const count = { n: 0, done: 0, emoji: '', timer: 0, last: 0 };

function openCount() {
  showScreen('count');
  newCountRound();
}

function newCountRound() {
  clearTimeout(count.timer);
  const nums = selectedNumbers().map(Number);
  let n = pick(nums);
  if (nums.length > 1 && n === count.last) n = pick(nums.filter(k => k !== n));
  count.n = count.last = n;
  count.done = 0;
  count.emoji = pick(COUNT_EMOJIS);
  $('count-stars').textContent = '⭐ ' + DB.stars;
  $('count-big').hidden = true;
  // Spread the pictures over a grid with a few free cells, so it looks loose.
  const cols = n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : 5;
  const rows = Math.ceil((n + Math.ceil(n / 4)) / cols);
  const cells = shuffle([...Array(cols * rows).keys()]).slice(0, n).sort((a, b) => a - b);
  const field = $('count-field');
  field.style.setProperty('--cols', cols);
  field.style.setProperty('--rows', rows);
  field.innerHTML = '';
  cells.forEach((cell, i) => {
    const b = document.createElement('button');
    b.className = 'count-thing';
    b.id = 'cnt-' + i;
    b.style.gridColumn = (cell % cols) + 1;
    b.style.gridRow = Math.floor(cell / cols) + 1;
    b.style.setProperty('--tilt', (Math.random() * 24 - 12).toFixed(0) + 'deg');
    b.textContent = count.emoji;
    b.onclick = () => tapCount(b);
    field.appendChild(b);
  });
  setTimeout(() => { if (screen === 'count' && count.done === 0) speak('Zähl mal mit!'); }, 300);
}

function tapCount(b) {
  if (b.classList.contains('counted') || count.done >= count.n) return;
  count.done++;
  b.classList.add('counted');
  b.dataset.num = count.done;
  speak(NUMBER_WORDS[count.done]);
  SFX.pop();
  if (count.done === count.n) {
    DB.stars++;
    save();
    $('count-stars').textContent = '⭐ ' + DB.stars;
    count.timer = setTimeout(() => {
      $('count-big').innerHTML = textSVG(String(count.n), { color: PALETTE[(count.n - 1) % PALETTE.length], height: 160 });
      $('count-big').hidden = false;
      SFX.win();
      confetti(70);
      speak(NUMBER_WORDS[count.n] + '!');
      count.timer = setTimeout(() => { if (screen === 'count') newCountRound(); }, COUNT_NEXT);
    }, 700);
  }
}

function setupCount() {
  $('count-say').onclick = () => speak(count.done ? NUMBER_WORDS[count.done] : 'Zähl mal mit!');
  $('count-big').onclick = () => speak(NUMBER_WORDS[count.n]);
}
