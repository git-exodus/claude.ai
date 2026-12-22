/*
 * 10-quiz.js – one screen for all "tap the right one" games.
 *
 * Every game in QUIZ_GAMES builds rounds. A round is
 *   { prompt, options, answer, say, win, reveal }
 *     prompt   HTML shown at the top (a big letter, a shadow, pictures to count …)
 *     options  HTML of the three choices (buttons at the bottom)
 *     answer   index of the right choice
 *     say      spoken question ("Was fängt mit M an?"); also on the 🔊 button
 *     win      spoken after the right choice
 *     reveal   optional HTML that replaces the prompt after the right choice
 * The screen works like the gap game: right -> confetti, star, next round
 * after QUIZ_NEXT ms; wrong -> the button shakes and greys out, no penalty.
 *
 * Games: anlaut (first sound), shadow (silhouette), howmany (count and pick
 * the number), case (capital <-> small letter), colors (balloons), shapes
 * (find the shape).
 */

const QUIZ_NEXT = 2300;

const quiz = { game: 'anlaut', round: null, solved: false, timer: 0, last: '' };

/** Letters that sound alike at the start of a word; never used as each other's wrong choice. */
const SOUND_ALIKE = [['F', 'V'], ['C', 'K', 'Z'], ['I', 'Y'], ['E', 'Ä']];

function soundAlike(a, b) {
  return a === b || SOUND_ALIKE.some(g => g.includes(a) && g.includes(b));
}

/** First unit of a word with digraphs always counted ("Schaf" -> 'Sch', "Auto" -> 'Au'). */
function firstSound(word) {
  const low = word.toLowerCase();
  const d = ['sch', 'ch', 'au', 'ei', 'eu'].find(x => low.startsWith(x));
  return canonical(d ? word.slice(0, d.length) : word[0]);
}

/** Words that start with the sound of `symbol` (S-words without Sch, A-words without Au …). */
function anlautWords(symbol) {
  return WORDS.filter(w => firstSound(w[0]) === symbol);
}

/** n different random items of a list. */
function sample(list, n) {
  return shuffle(list.slice()).slice(0, n);
}

/** Puts the right option among two wrong ones at a random place. */
function withAnswer(right, wrongs) {
  const options = shuffle([right, ...wrongs]);
  return { options, answer: options.indexOf(right) };
}

const bigEmoji = e => `<span class="quiz-emoji">${e}</span>`;
const nameOf = s => SPOKEN_NAME[s] || upper(s);

/** SVG balloon in the given colour. */
function balloonSVG(css) {
  const edge = css === '#ffffff' ? '#c9cede' : 'rgba(0,0,0,.2)';
  return `<svg class="balloon" viewBox="0 0 60 96" style="height:96px;width:60px">` +
    `<path d="M30 70 Q28 82 32 94" stroke="#888" stroke-width="2" fill="none"/>` +
    `<path d="M26 72 L34 72 L30 66 Z" fill="${css}" stroke="${edge}" stroke-width="2"/>` +
    `<ellipse cx="30" cy="36" rx="26" ry="32" fill="${css}" stroke="${edge}" stroke-width="2"/>` +
    `<ellipse cx="20" cy="24" rx="6" ry="10" fill="rgba(255,255,255,.45)"/></svg>`;
}

const QUIZ_GAMES = {
  /** "Was fängt mit M an?" – big letter, three pictures. */
  anlaut: {
    icon: '👂',
    round() {
      const syms = selectedSymbols().filter(s => anlautWords(s).length);
      const pool = syms.length ? syms : BASE_LETTERS.filter(s => anlautWords(s).length);
      const sym = pick(pool);
      const right = pick(anlautWords(sym));
      const wrongPool = WORDS.filter(w => !soundAlike(upper(w[0][0]), upper(sym[0])) && w[1] !== right[1]);
      const wrongs = [];
      while (wrongs.length < 2) {
        const w = pick(wrongPool);
        if (!wrongs.some(x => x[1] === w[1])) wrongs.push(w);
      }
      const { options, answer } = withAnswer(right, wrongs);
      return {
        prompt: textSVG(spell(sym), { color: colorOf(sym), height: 130 }),
        options: options.map(w => bigEmoji(w[1])),
        answer,
        say: `Was fängt mit ${nameOf(sym)} an?`,
        win: `${right[0]}! ${nameOf(sym)} wie ${right[0]}.`,
        reveal: textSVG(spell(sym), { color: colorOf(sym), height: 90 }) +
          `<div class="quiz-word">${bigEmoji(right[1])}${textSVG(spellWord(right[0]), { color: '#3a3a4a', height: 44 })}</div>`,
        key: sym + right[0],
      };
    },
  },

  /** "Welches Bild passt zum Schatten?" – black silhouette, three pictures. */
  shadow: {
    icon: '👤',
    round() {
      const [right, ...rest] = sample(WORDS, 12);
      const wrongs = [];
      for (const w of rest) if (wrongs.length < 2 && w[1] !== right[1] && !wrongs.some(x => x[1] === w[1])) wrongs.push(w);
      const { options, answer } = withAnswer(right, wrongs);
      return {
        prompt: `<span class="quiz-emoji huge silhouette">${right[1]}</span>`,
        options: options.map(w => bigEmoji(w[1])),
        answer,
        say: 'Welches Bild passt zum Schatten?',
        win: `${right[0]}!`,
        reveal: `<span class="quiz-emoji huge">${right[1]}</span>`,
        key: right[0],
      };
    },
  },

  /** "Wie viele sind es?" – pictures to count, three numbers. */
  howmany: {
    icon: '🤔',
    round() {
      const n = Number(pick(selectedNumbers()));
      const e = pick(COUNT_EMOJIS);
      const near = [];
      for (let d = 1; near.length < 6; d++) {
        if (n - d >= 1) near.push(n - d);
        if (n + d <= 20) near.push(n + d);
      }
      const { options, answer } = withAnswer(n, sample(near.slice(0, 4), 2));
      return {
        prompt: `<div class="count-grid" style="--n:${n}">${`<span>${e}</span>`.repeat(n)}</div>`,
        options: options.map(k => textSVG(String(k), { color: PALETTE[(k - 1) % PALETTE.length], height: 64 })),
        answer,
        say: 'Wie viele sind es?',
        win: `${NUMBER_WORDS[n]}! Super!`,
        key: n + e,
      };
    },
  },

  /** "Wo ist das kleine A?" – capital shown, find the small one (or the other way round). */
  case: {
    icon: '🔠',
    round() {
      const pool = selectedSymbols().filter(s => s !== 'ß');
      const sym = pick(pool.length ? pool : BASE_LETTERS);
      const toSmall = Math.random() < 0.5;
      const show = toSmall ? upper(sym) : sym.toLowerCase();
      const form = s => (toSmall ? s.toLowerCase() : upper(s));
      const others = sample(activeSymbols().filter(s => s !== sym && s !== 'ß'), 2);
      const { options, answer } = withAnswer(sym, others);
      return {
        prompt: textSVG(show, { color: colorOf(sym), height: 130 }),
        options: options.map(s => textSVG(form(s), { color: colorOf(s), height: 64 })),
        answer,
        say: `Wo ist das ${toSmall ? 'kleine' : 'große'} ${nameOf(sym)}?`,
        win: `${nameOf(sym)}! Super!`,
        key: sym + toSmall,
      };
    },
  },

  /** "Tippe auf den roten Ballon!" – three balloons. */
  colors: {
    icon: '🎨',
    round() {
      const [right, ...wrongs] = sample(COLORS, 3);
      const { options, answer } = withAnswer(right, wrongs);
      return {
        prompt: `<span class="quiz-emoji">🔊</span><span class="quiz-hint">${right.name}</span>`,
        options: options.map(c => balloonSVG(c.css)),
        answer,
        say: `Tippe auf den ${right.adj} Ballon!`,
        win: `${right.name}! Super!`,
        reveal: balloonSVG(right.css) + `<span class="quiz-hint">${right.name}</span>`,
        key: right.name,
      };
    },
  },

  /** "Wo ist der Kreis?" – three shapes in random colours. */
  shapes: {
    icon: '🔷',
    round() {
      const [right, ...wrongs] = sample(SHAPES, 3);
      const cols = sample(PALETTE, 3);
      const { options, answer } = withAnswer(right, wrongs);
      return {
        prompt: `<span class="quiz-emoji">🔊</span><span class="quiz-hint">${right.name}</span>`,
        options: options.map((sh, i) => shapeSVG(sh.key, cols[i], 70)),
        answer,
        say: `Wo ist ${right.art} ${right.name}?`,
        win: `${right.name}! Super!`,
        key: right.key,
      };
    },
  },
};

function openQuiz(game) {
  quiz.game = game;
  quiz.last = '';
  $('quiz').dataset.game = game;
  showScreen('quiz');
  newQuizRound();
}

/** Builds and shows a new round (never the same as the one before). */
function newQuizRound() {
  clearTimeout(quiz.timer);
  let r;
  for (let tries = 0; tries < 10; tries++) {
    r = QUIZ_GAMES[quiz.game].round();
    if (r.key !== quiz.last) break;
  }
  quiz.round = r;
  quiz.last = r.key;
  quiz.solved = false;
  $('quiz-prompt').innerHTML = r.prompt;
  $('quiz-stars').textContent = '⭐ ' + DB.stars;
  const box = $('quiz-options');
  box.innerHTML = '';
  r.options.forEach((html, i) => {
    const b = document.createElement('button');
    b.className = 'opt';
    b.id = 'qopt-' + i;
    b.innerHTML = html;
    b.onclick = () => chooseQuiz(i);
    box.appendChild(b);
  });
  setTimeout(() => { if (screen === 'quiz' && quiz.round === r && !quiz.solved) speak(r.say); }, 300);
}

function chooseQuiz(i) {
  if (quiz.solved) return;
  const b = $('qopt-' + i);
  if (i === quiz.round.answer) {
    quiz.solved = true;
    b.classList.add('right');
    if (quiz.round.reveal) $('quiz-prompt').innerHTML = quiz.round.reveal;
    $('quiz-prompt').classList.remove('pop'); void $('quiz-prompt').offsetWidth; $('quiz-prompt').classList.add('pop');
    DB.stars++;
    save();
    $('quiz-stars').textContent = '⭐ ' + DB.stars;
    SFX.win();
    confetti(70);
    speak(quiz.round.win);
    quiz.timer = setTimeout(() => { if (screen === 'quiz') newQuizRound(); }, QUIZ_NEXT);
  } else if (!b.disabled) {
    b.disabled = true;
    b.classList.add('wrong');
    SFX.wrong();
  }
}

function setupQuiz() {
  $('quiz-say').onclick = () => quiz.round && speak(quiz.round.say);
  $('quiz-prompt').onclick = () => quiz.round && speak(quiz.solved ? quiz.round.win : quiz.round.say);
}
