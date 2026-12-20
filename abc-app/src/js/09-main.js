/*
 * 09-main.js – home screen, sub-menus, parent settings, back button, main loop, start.
 *
 * Parent settings open only after holding the gear for HOLD_MS, so a child
 * does not change them by accident. Every change is saved at once.
 *
 * Home tiles open the games; "Zahlen" and "Formen" open a sub-menu (MENUS).
 * window.__back() is called by MainActivity for the Android back button.
 * It returns true if it handled the press and false if the app should close.
 */

const HOLD_MS = 1200;

/** Sub-menus of the home tiles "Zahlen" and "Formen": [icon, label, action]. */
const MENUS = {
  numbers: { icon: '🔢', items: [
    ['✍️', 'Zahlen malen', () => openLetters('numbers')],
    ['👆', 'Zählen', () => openCount()],
    ['🤔', 'Wie viele?', () => openQuiz('howmany')],
  ] },
  shapes: { icon: '🔷', items: [
    ['✍️', 'Formen malen', () => openLetters('shapes')],
    ['🔍', 'Formen finden', () => openQuiz('shapes')],
  ] },
};

/** Which sub-menu is open (for the back button). */
let menuOpen = '';

function openMenu(id) {
  menuOpen = id;
  const m = MENUS[id];
  $('menu-title').textContent = m.icon;
  $('menu-list').innerHTML = '';
  m.items.forEach(([icon, label, action], i) => {
    const b = document.createElement('button');
    b.className = 'card menu-item c' + (i + 2);
    b.id = 'menu-' + i;
    b.innerHTML = `<span class="card-icon">${icon}</span><span class="card-label">${label}</span>`;
    b.onclick = () => { SFX.pop(); action(); };
    $('menu-list').appendChild(b);
  });
  showScreen('menu');
}

/** "Mein Name": traces the name, or asks the parents to enter one first. */
function openName() {
  if (!DB.name) { showNote('Für Eltern: Bitte zuerst den Namen des Kindes eintragen. Dazu das Zahnrad ⚙️ oben rechts gedrückt halten.'); return; }
  openTrace(0, 'name');
}

function showNote(text) {
  $('note-text').textContent = text;
  $('note').hidden = false;
}

/** Where "back" goes from a screen: games inside a sub-menu return to it, the rest to home. */
function backTarget() {
  if (screen === 'trace') return trace.mode === 'name' ? 'home' : 'letters';
  if (screen === 'letters') return overviewMode === 'letters' ? 'home' : 'menu';
  if (screen === 'count') return 'menu';
  if (screen === 'quiz') return (quiz.game === 'howmany' || quiz.game === 'shapes') ? 'menu' : 'home';
  return 'home';
}

function goBack() {
  const t = backTarget();
  stopTimers();
  if (t === 'letters') openLetters(trace.mode);
  else if (t === 'menu') openMenu(menuOpen || 'numbers');
  else goHome();
}

/** Stops pending round timers of all games when leaving a screen. */
function stopTimers() {
  clearTimeout(gap.timer); clearTimeout(quiz.timer); clearTimeout(count.timer); clearTimeout(memory.timer);
  stopTraceTimers();
}

function renderHome() {
  // Not .map(spell): map would pass the index as spell's `first` argument.
  const word = ['A', 'B', 'C'].map(s => spell(s));
  $('home-title').innerHTML = wordSVG(word, { colors: word.map(colorOf), height: 96 });
  $('home-trace-icon').innerHTML = wordSVG(['A', 'b'], { colors: ['#e63946', '#1d8fe1'], height: 54 });
  renderPickPreview();
}

/* ---------- parent settings ---------- */

function setupSettings() {
  const gear = $('gear');
  let holdTimer = 0;
  const start = e => {
    e.preventDefault();
    gear.classList.add('holding');
    holdTimer = setTimeout(() => { gear.classList.remove('holding'); openSettings(); }, HOLD_MS);
  };
  const stop = () => { clearTimeout(holdTimer); gear.classList.remove('holding'); };
  gear.addEventListener('pointerdown', start);
  gear.addEventListener('pointerup', stop);
  gear.addEventListener('pointerleave', stop);
  gear.addEventListener('pointercancel', stop);

  $('set-upper').onclick = () => changeSetting('upper', true);
  $('set-lower').onclick = () => changeSetting('upper', false);
  for (const k of ['umlaut', 'digraph', 'sound']) {
    $('set-' + k).onchange = e => changeSetting(k, e.target.checked);
  }
  $('set-close').onclick = closeSettings;
  $('set-name').oninput = e => { DB.name = cleanName(e.target.value); save(); };
  $('set-name').onchange = e => { e.target.value = DB.name; };
  $('version').textContent = 'ABC-Finger · Version ' + VERSION;
}

function openSettings() {
  renderSettings();
  $('settings').hidden = false;
}

function closeSettings() {
  $('settings').hidden = true;
  renderHome();
}

function renderSettings() {
  $('set-upper').classList.toggle('on', DB.settings.upper);
  $('set-lower').classList.toggle('on', !DB.settings.upper);
  for (const k of ['umlaut', 'digraph', 'sound']) $('set-' + k).checked = DB.settings[k];
  $('set-name').value = DB.name;
}

function changeSetting(key, value) {
  DB.settings[key] = value;
  save();
  renderSettings();
}

/* ---------- navigation ---------- */

/**
 * Android back button: closes a note or the settings, otherwise goes one step
 * up (trace -> overview -> menu/home, games -> menu/home). On home: false = exit.
 */
window.__back = () => {
  if (!$('note').hidden) { $('note').hidden = true; return true; }
  if (!$('settings').hidden) { closeSettings(); return true; }
  if (screen === 'home') return false;
  goBack();
  return true;
};

function goHome() {
  stopTimers();
  renderHome();
  showScreen('home');
}

/* ---------- loop and start ---------- */

let lastFrame = performance.now();

function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (screen === 'trace') {
    trace.time += dt;
    if (!trace.down) trace.idle += dt;
    drawTrace(dt);
  }
  requestAnimationFrame(frame);
}

function unlockAudio() {
  getAudio();
}

function start() {
  fx.canvas = $('fx');
  fx.ctx = fx.canvas.getContext('2d');
  resizeFx();
  addEventListener('resize', () => { resizeFx(); if (screen === 'trace') resizeTrace(); });
  addEventListener('pointerdown', unlockAudio, { once: true });

  const tiles = {
    'go-trace': () => openLetters('letters'), 'go-gap': openGap, 'go-anlaut': () => openQuiz('anlaut'),
    'go-case': () => openQuiz('case'), 'go-name': openName, 'go-numbers': () => openMenu('numbers'),
    'go-shapes': () => openMenu('shapes'), 'go-colors': () => openQuiz('colors'),
    'go-shadow': () => openQuiz('shadow'), 'go-memory': openMemory, 'go-pick': openPick,
  };
  for (const id in tiles) $(id).onclick = () => { SFX.pop(); tiles[id](); };
  $('pick-all').onclick = () => { SFX.pop(); pickAll(); };
  $('pick-none').onclick = () => { SFX.pop(); pickNone(); };
  $('pick-num-all').onclick = () => { SFX.pop(); pickNumbers(true); };
  $('pick-num-none').onclick = () => { SFX.pop(); pickNumbers(false); };
  $('note-ok').onclick = () => { $('note').hidden = true; };
  // The 🏠 button always goes home; the back button of the trace screen goes up one step.
  for (const b of document.querySelectorAll('[data-home]')) b.onclick = () => { SFX.pop(); goHome(); };
  $('trace-back').onclick = () => { SFX.pop(); goBack(); };

  setupSettings();
  setupTraceInput();
  setupGap();
  setupQuiz();
  setupCount();
  renderHome();
  showScreen('home');
  requestAnimationFrame(frame);
}
