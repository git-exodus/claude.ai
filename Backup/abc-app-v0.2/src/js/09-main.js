/*
 * 09-main.js – home screen, parent settings, back button, main loop, start.
 *
 * Parent settings open only after holding the gear for HOLD_MS, so a child
 * does not change them by accident. Every change is saved at once.
 *
 * window.__back() is called by MainActivity for the Android back button.
 * It returns true if it handled the press and false if the app should close.
 */

const HOLD_MS = 1200;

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
}

function changeSetting(key, value) {
  DB.settings[key] = value;
  save();
  renderSettings();
}

/* ---------- navigation ---------- */

/** Android back button: settings -> close, trace -> letters, letters/gap/pick -> home. */
window.__back = () => {
  if (!$('settings').hidden) { closeSettings(); return true; }
  if (screen === 'trace') { openLetters(); return true; }
  if (screen === 'letters' || screen === 'gap' || screen === 'pick') { goHome(); return true; }
  return false;
};

function goHome() {
  clearTimeout(gap.timer);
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

  $('go-trace').onclick = () => { SFX.pop(); openLetters(); };
  $('go-gap').onclick = () => { SFX.pop(); openGap(); };
  $('go-pick').onclick = () => { SFX.pop(); openPick(); };
  $('pick-all').onclick = () => { SFX.pop(); pickAll(); };
  $('pick-none').onclick = () => { SFX.pop(); pickNone(); };
  for (const b of document.querySelectorAll('[data-home]')) b.onclick = () => { SFX.pop(); goHome(); };
  $('trace-back').onclick = () => { SFX.pop(); openLetters(); };

  setupSettings();
  setupTraceInput();
  setupGap();
  renderHome();
  showScreen('home');
  requestAnimationFrame(frame);
}

start();
