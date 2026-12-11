// ---------------------------------------------------------------------------
// The app screen: song choice + import, step position, Weiter/Zurück,
// auto play with speed control, sound on/off, keyboard zoom.
// ---------------------------------------------------------------------------

const $ = id => document.getElementById(id);

const app = {
  steps: [],
  cur: 0,              // index of the shown step
  playing: false,
  timer: 0,
  nextAt: 0,           // performance.now() time the next auto-play step is due
  sound: true,

  init() {
    keyboard.build();
    library.load();
    this.fillSongs(0);
    this.openSong(0);

    $('song').addEventListener('change', e => this.openSong(+e.target.value));
    $('load').addEventListener('click', () => $('file').click());
    $('file').addEventListener('change', e => this.importFile(e.target.files[0]));
    $('prev').addEventListener('click', () => { audio.unlock(); this.stop(); this.go(this.cur - 1, true); });
    $('next').addEventListener('click', () => { audio.unlock(); this.stop(); this.go(this.cur + 1, false); });
    $('play').addEventListener('click', () => { audio.unlock(); this.playing ? this.stop() : this.play(); });
    $('speed').addEventListener('input', () => this.showSpeed());
    $('sound').addEventListener('click', () => {
      this.sound = !this.sound;
      if (!this.sound) audio.stopAll();
      $('sound').textContent = this.sound ? '🔊 Ton an' : '🔇 Ton aus';
      $('sound').classList.toggle('off', !this.sound);
    });
    $('zoom-in').addEventListener('click', () => { keyboard.changeZoom(1); keyboard.follow(this.steps[this.cur]); });
    $('zoom-out').addEventListener('click', () => keyboard.changeZoom(-1));
    this.showSpeed();
  },

  /** Rebuilds the song dropdown and selects entry `sel`. */
  fillSongs(sel) {
    const s = $('song');
    s.innerHTML = '';
    library.list.forEach((e, i) => {
      const o = document.createElement('option');
      o.value = i;
      o.textContent = e.name;
      s.appendChild(o);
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
    this.render();
  },

  /** Reads a picked file, adds it to the library and opens it. */
  importFile(file) {
    $('file').value = '';                                // allows picking the same file again
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const i = library.add(file.name, new Uint8Array(r.result));
        this.fillSongs(i);
        this.openSong(i);
        this.toast('„' + library.list[i].name + '“ geladen.');
      } catch (e) {
        this.toast('Laden fehlgeschlagen: ' + e.message);
      }
    };
    r.onerror = () => this.toast('Die Datei konnte nicht gelesen werden.');
    r.readAsArrayBuffer(file);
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

  speed() { return +$('speed').value / 100; },
  showSpeed() { $('speed-val').textContent = $('speed').value + ' %'; },

  play() {
    if (!this.steps.length) return;
    if (this.cur >= this.steps.length - 1) this.cur = 0;  // at the end: start again from the beginning
    this.playing = true;
    $('play').textContent = '⏸ Stopp';
    $('play').classList.add('active');
    this.nextAt = performance.now();
    this.tick();
  },

  /** Auto play: shows and sounds the current step, then waits for the next one. */
  tick() {
    const s = this.steps[this.cur];
    this.render();
    this.sing(s);
    const next = this.steps[this.cur + 1];
    if (!next) { this.timer = setTimeout(() => this.stop(), 300); return; }
    this.nextAt += (next.sec - s.sec) / this.speed() * 1000;
    this.timer = setTimeout(() => { this.cur++; this.tick(); }, Math.max(0, this.nextAt - performance.now()));
  },

  stop() {
    clearTimeout(this.timer);
    if (!this.playing) return;
    this.playing = false;
    audio.stopAll();
    $('play').textContent = '▶ Start';
    $('play').classList.remove('active');
  },

  /** Updates position text, note names and keyboard for the current step. */
  render() {
    this.rendered = true;
    const s = this.steps[this.cur];
    keyboard.show(s || null);
    if (!s) { $('pos').textContent = 'Kein Stück'; $('names').innerHTML = ''; return; }
    $('pos').textContent = 'Takt ' + s.bar + ' · Schritt ' + (this.cur + 1) + ' von ' + this.steps.length;
    const names = hand => s.notes.filter(n => n.hand === hand).map(n => noteName(n.midi)).join(' ');
    const r = names('R'), l = names('L');
    $('names').innerHTML = (r ? '<b class="R">Rechts: ' + r + '</b>' : '') + (l ? '<b class="L">Links: ' + l + '</b>' : '');
    $('prev').disabled = this.cur === 0;
    $('next').disabled = this.cur === this.steps.length - 1;
  },

  toast(text) {
    const t = $('msg');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
  },
};
