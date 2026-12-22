// ---------------------------------------------------------------------------
// The app screen: song choice (grouped) + import, step position, Anfang/Weiter/Zurück,
// auto play with speed control, loop between two steps (optional 1 s pause before it starts over),
// options window (sound, loop pause; kept in localStorage), keyboard zoom
// and "Mitlaufen" (follow the keys again after moving the keyboard by hand).
// Import paths: the "Stück laden" button (file picker) and "Öffnen mit"/"Teilen"
// from other apps (Android hands the file over via window.__importShared).
// ---------------------------------------------------------------------------

const $ = id => document.getElementById(id);
const SETTINGS_KEY = 'klavierherz.settings';
const LOOP_PAUSE_MS = 1000;   // pause after the loop's last step, so the new start is easy to hear

const app = {
  steps: [],
  cur: 0,              // index of the shown step
  playing: false,
  timer: 0,
  nextAt: 0,           // performance.now() time the next auto-play step is due
  sound: true,         // option "Ton"
  loopPause: true,     // option "Pause nach der Schleife"
  loopOn: false,       // repeat the steps in the "Schleife" fields (see loopRange)

  init() {
    keyboard.build();
    handsDialog.init();
    library.load();
    // Start with "Herbstliebe" (the "Lernen" exercises come before it in the list).
    const first = Math.max(0, library.list.findIndex(e => e.name === 'Herbstliebe'));
    this.fillSongs(first);
    this.openSong(first);

    $('song').addEventListener('change', e => this.openSong(+e.target.value));
    $('load').addEventListener('click', () => $('file').click());
    $('file').addEventListener('change', e => this.importFile(e.target.files[0]));
    $('start').addEventListener('click', () => { audio.unlock(); this.stop(); this.go(0, true); });
    $('prev').addEventListener('click', () => { audio.unlock(); this.stop(); this.go(this.cur - 1, true); });
    $('next').addEventListener('click', () => { audio.unlock(); this.stop(); this.go(this.nextIndex(), false); });
    $('play').addEventListener('click', () => { audio.unlock(); this.playing ? this.stop() : this.play(); });
    $('speed').addEventListener('input', () => this.showSpeed());
    // Options window: ⚙️ opens it; "Schließen" or a tap beside the box closes it.
    this.loadSettings();
    $('opts').addEventListener('click', () => this.openOptions());
    $('opts-close').addEventListener('click', () => this.closeOptions());
    $('opts-panel').addEventListener('click', e => { if (e.target === $('opts-panel')) this.closeOptions(); });
    $('opt-sound').addEventListener('change', e => {
      this.sound = e.target.checked;
      if (!this.sound) audio.stopAll();
      this.saveSettings();
    });
    $('opt-loop-pause').addEventListener('change', e => { this.loopPause = e.target.checked; this.saveSettings(); });
    $('zoom-in').addEventListener('click', () => { keyboard.changeZoom(1); keyboard.follow(this.steps[this.cur]); });
    $('zoom-out').addEventListener('click', () => keyboard.changeZoom(-1));
    // Keyboard moved by hand: show "Mitlaufen"; tapping it follows the current keys again.
    keyboard.onManualChange = on => { $('follow').hidden = !on; };
    $('follow').addEventListener('click', () => { keyboard.setManual(false); keyboard.follow(this.steps[this.cur]); });
    $('loop').addEventListener('click', () => this.toggleLoop());
    for (const id of ['loop-from', 'loop-to']) $(id).addEventListener('change', () => this.loopFieldsChanged());
    // App sent to the background (home button, screen off): stop auto play and sound.
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop(); });
    this.showSpeed();
  },

  /**
   * Rebuilds the song dropdown and selects entry `sel`. Entries are grouped by library group
   * (list order already keeps each group together); the option value is the library index.
   */
  fillSongs(sel) {
    const s = $('song');
    s.innerHTML = '';
    // Groups by difficulty (songs.json orders the built-in songs by stars inside each group).
    const labels = { lernen: 'Lernen', leicht: 'Leicht', mittel: 'Mittel', fortgeschritten: 'Fortgeschritten', schwer: 'Schwer',
      import: 'Geladene Stücke' };
    const groups = {};
    library.list.forEach((e, i) => {
      const g = e.group || 'main';
      if (!groups[g]) {
        groups[g] = document.createElement('optgroup');
        groups[g].label = labels[g] || g;
        s.appendChild(groups[g]);
      }
      const o = document.createElement('option');
      o.value = i;
      o.textContent = starText(starsOf(e)) + ' ' + e.name;   // difficulty first, e.g. "★★½☆☆ Name"
      groups[g].appendChild(o);
    });
    s.value = sel;
  },

  openSong(i) {
    this.stop();
    try {
      this.steps = library.open(library.list[i]).steps;
    } catch (e) {
      this.steps = [];
      this.toast('Stück kann nicht geöffnet werden: ' + e.message);
    }
    this.cur = 0;
    // A new song starts without a loop (the old step numbers would not fit).
    this.loopOn = false;
    $('loop-from').value = $('loop-to').value = '';
    this.showLoop();
    this.render();
  },

  /** Reads a picked file and imports it. */
  importFile(file) {
    $('file').value = '';                                // allows picking the same file again
    if (!file) return;
    const r = new FileReader();
    r.onload = () => this.importBytes(file.name, new Uint8Array(r.result));
    r.onerror = () => this.toast('Die Datei konnte nicht gelesen werden.');
    r.readAsArrayBuffer(file);
  },

  /**
   * Imports a file's bytes (MIDI or MusicXML): reads it, asks for the hands if they are not
   * obvious, stores and opens it. Errors end up as a message, nothing is stored then.
   */
  async importBytes(fileName, bytes) {
    if (this.importing) { this.toast('Bitte warten, es wird schon ein Stück geladen.'); return; }
    this.importing = true;
    try {
      const score = await parseAny(bytes);
      let hands = defaultHands(score);
      if (!handsAreClear(score)) {
        this.stop();
        hands = await handsDialog.ask(score, hands, 'Welche Spur spielt welche Hand? – ' + fileName);
        if (!hands) return;                              // cancelled
      }
      const i = library.add(fileName, score, hands);
      this.fillSongs(i);
      this.openSong(i);
      this.toast('„' + library.list[i].name + '“ geladen.');
    } catch (e) {
      this.toast('Laden fehlgeschlagen: ' + e.message);
    } finally {
      this.importing = false;
    }
  },

  /** Moves to step `i` (clamped). `back` = moving backwards: earlier tones are silenced first. */
  go(i, back) {
    if (!this.steps.length) return;
    i = Math.max(0, Math.min(this.steps.length - 1, i));
    if (i === this.cur && this.rendered) return;
    if (back) audio.stopAll();
    this.cur = i;
    this.render();
    this.sing(this.steps[i], 3);
  },

  /** Plays the new notes of a step at the current speed; `maxSec` caps the length (manual stepping). */
  sing(step, maxSec = Infinity) {
    if (!this.sound) return;
    for (const n of step.notes) {
      audio.play(n.midi, Math.min(maxSec, (n.endSec - n.sec) / this.speed()), n.hand === 'R' ? 1 : 0.7);
    }
  },

  /**
   * The loop as 0-based [from, to] from the two fields (step numbers from 1, clamped to the
   * song, swapped if reversed), or null when a field is empty or not a number.
   */
  loopRange() {
    const n = this.steps.length;
    let a = parseInt($('loop-from').value, 10), b = parseInt($('loop-to').value, 10);
    if (!n || isNaN(a) || isNaN(b)) return null;
    a = Math.max(1, Math.min(n, a)); b = Math.max(1, Math.min(n, b));
    if (a > b) [a, b] = [b, a];
    return [a - 1, b - 1];
  },

  /** Step after the current one: with the loop on, the end of the loop leads back to its start. */
  nextIndex() {
    const r = this.loopOn ? this.loopRange() : null;
    if (r && this.cur >= r[1]) return r[0];
    return this.cur + 1;
  },

  /**
   * Loop on/off. Switching on with empty fields takes the current step and 10 steps further.
   * If the current step is outside the loop, it jumps to the loop's first step.
   */
  toggleLoop() {
    audio.unlock();
    if (this.loopOn) { this.loopOn = false; this.showLoop(); this.render(); return; }
    if (!this.steps.length) return;
    if (!this.loopRange()) {
      $('loop-from').value = this.cur + 1;
      $('loop-to').value = Math.min(this.steps.length, this.cur + 11);
    }
    this.loopOn = true;
    this.normalizeLoopFields();
    this.showLoop();
    const r = this.loopRange();
    if (this.cur < r[0] || this.cur > r[1]) {
      if (this.playing) { this.stop(); this.go(r[0], true); this.play(); } else this.go(r[0], true);
    } else this.render();
  },

  /**
   * A loop field was edited: numbers are cut to the song (not swapped: the player may be about
   * to change the other field; loopRange orders them anyway). An emptied field switches it off.
   */
  loopFieldsChanged() {
    if (!this.loopOn) return;
    if (!this.loopRange()) { this.loopOn = false; this.showLoop(); this.render(); return; }
    const n = this.steps.length;
    for (const id of ['loop-from', 'loop-to']) $(id).value = Math.max(1, Math.min(n, parseInt($(id).value, 10)));
    this.render();
  },

  /** Writes the clamped, ordered loop numbers back into the fields (when the loop is switched on). */
  normalizeLoopFields() {
    const r = this.loopRange();
    if (!r) return;
    $('loop-from').value = r[0] + 1;
    $('loop-to').value = r[1] + 1;
  },

  /** Loop button look: glowing with a turning loop sign while on. */
  showLoop() {
    $('loop').classList.toggle('on', this.loopOn);
    $('loop-box').classList.toggle('on', this.loopOn);
  },

  /** Reads the options kept from the last run (missing or broken: the defaults, sound and pause on). */
  loadSettings() {
    let o = {};
    try { o = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch (e) { o = {}; }
    this.sound = o.sound !== false;
    this.loopPause = o.loopPause !== false;
    $('opt-sound').checked = this.sound;
    $('opt-loop-pause').checked = this.loopPause;
  },

  saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ sound: this.sound, loopPause: this.loopPause })); }
    catch (e) { /* storage full: the choice still holds until the app is closed */ }
  },

  openOptions() { $('opts-panel').hidden = false; },
  closeOptions() { $('opts-panel').hidden = true; },
  optionsOpen() { return !$('opts-panel').hidden; },

  speed() { return +$('speed').value / 100; },
  showSpeed() { $('speed-val').textContent = $('speed').value + ' %'; },

  play() {
    if (!this.steps.length) return;
    const r = this.loopOn ? this.loopRange() : null;
    if (r && (this.cur < r[0] || this.cur > r[1])) this.cur = r[0];  // loop on: play inside the loop
    else if (!r && this.cur >= this.steps.length - 1) this.cur = 0;   // at the end: start again from the beginning
    this.playing = true;
    $('play').textContent = '⏸ Stopp';
    $('play').classList.add('active');
    this.nextAt = performance.now();
    this.tick();
  },

  /**
   * Auto play: shows and sounds the current step, then waits for the next one. With the loop on,
   * the loop's last step is followed by its first; the wait is as long as the last step would
   * last in the song (its distance to the following step, or its longest note at the song's end),
   * plus LOOP_PAUSE_MS when the option "Pause nach der Schleife" is on (not scaled by the speed).
   */
  tick() {
    const s = this.steps[this.cur];
    this.render();
    this.sing(s);
    const ni = this.nextIndex();
    const wraps = ni <= this.cur;
    // At the end: switch back to "Start", but let the last notes ring out.
    if (!wraps && !this.steps[ni]) { this.timer = setTimeout(() => this.stop(false), 300); return; }
    const after = this.steps[this.cur + 1];
    const gap = after ? after.sec - s.sec : Math.max(0.3, ...s.notes.map(n => n.endSec - n.sec));
    // After a stall (e.g. the phone was busy) continue from now instead of rushing through missed steps.
    if (performance.now() - this.nextAt > 250) this.nextAt = performance.now();
    this.nextAt += gap / this.speed() * 1000 + (wraps && this.loopPause ? LOOP_PAUSE_MS : 0);
    this.timer = setTimeout(() => { this.cur = ni; this.tick(); }, Math.max(0, this.nextAt - performance.now()));
  },

  /** Ends auto play. `silence` false lets the sounding notes ring out (used at the end of the song). */
  stop(silence = true) {
    clearTimeout(this.timer);
    if (!this.playing) return;
    this.playing = false;
    if (silence) audio.stopAll();
    $('play').textContent = '▶ Start';
    $('play').classList.remove('active');
  },

  /** Updates position text, note names and keyboard for the current step. */
  render() {
    this.rendered = true;
    const s = this.steps[this.cur];
    keyboard.show(s || null, this.steps[this.cur + 1] || null);
    $('play').disabled = $('loop').disabled = !s;
    if (!s) {                                            // song could not be opened
      $('pos').textContent = 'Kein Stück';
      $('names').innerHTML = '';
      $('start').disabled = $('prev').disabled = $('next').disabled = true;
      return;
    }
    $('pos').textContent = 'Takt ' + s.bar + ' · Schritt ' + (this.cur + 1) + ' von ' + this.steps.length;
    const names = hand => s.notes.filter(n => n.hand === hand).map(n => noteName(n.midi)).join(' ');
    const r = names('R'), l = names('L');
    $('names').innerHTML = (r ? '<b class="R">Rechts: ' + r + '</b>' : '') + (l ? '<b class="L">Links: ' + l + '</b>' : '');
    $('start').disabled = $('prev').disabled = this.cur === 0;
    $('next').disabled = this.nextIndex() >= this.steps.length;   // at the end, unless the loop leads back
  },

  toast(text) {
    const t = $('msg');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
  },
};
