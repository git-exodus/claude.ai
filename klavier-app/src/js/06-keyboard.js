// ---------------------------------------------------------------------------
// Keyboard: all 88 keys (A0 to C8). Struck keys are filled in the hand's color
// (right = blue, left = green), held keys get a lighter shade of it.
// Below the keyboard a small "^" in the hand's color points at the keys of the NEXT step.
// Zoom 1x/2x/3x widens the keyboard; it then follows the played keys by itself. Moving it
// by finger stops the following until "Mitlaufen" is tapped or the zoom is changed.
// ---------------------------------------------------------------------------

const ZOOMS = [1, 2, 3];
const WHITE_COUNT = 52;     // white keys on an 88-key piano
/** White key length : width, as on the 3x view (a real piano is about 6.4). Keeps keys looking like keys at every zoom. */
const KEY_RATIO = 5;
/** Height in px of the strip below the keys that holds the "^" marks of the next step (see #marks in style.css). */
const MARK_STRIP = 14;

const keyboard = {
  scroller: null,           // #kbd-scroll: the visible window
  inner: null,              // #kbd: the full keyboard, width = zoom * 100 %
  keys: new Map(),          // midi -> key element
  marks: null,              // #marks: strip below the keys for the next-step "^" marks
  zoomIndex: 0,
  /**
   * True after the player moved the keyboard by hand (swipe or mouse wheel): automatic
   * following stops until "Mitlaufen" is tapped or the zoom is changed.
   */
  manual: false,
  onManualChange: null,     // set by the app: called with the new `manual` value

  /** Creates the 88 key elements inside #kbd. */
  build() {
    this.scroller = document.getElementById('kbd-scroll');
    this.inner = document.getElementById('kbd');
    // A swipe or wheel on the keyboard (only possible when zoomed in) means "let me look myself".
    const byHand = () => { if (this.zoom() > 1) this.setManual(true); };
    this.scroller.addEventListener('touchmove', byHand, { passive: true });
    this.scroller.addEventListener('wheel', byHand, { passive: true });
    const w = 100 / WHITE_COUNT;
    let white = 0;
    for (let m = KEY_LOW; m <= KEY_HIGH; m++) {
      const k = document.createElement('div');
      k.dataset.midi = m;
      const label = document.createElement('span');
      label.className = 'lbl';
      k.appendChild(label);
      if (isBlack(m)) {
        k.className = 'key black';
        k.style.left = (white * w - w * 0.3) + '%';    // centered on the gap between two white keys
        k.style.width = (w * 0.6) + '%';
      } else {
        k.className = 'key white';
        k.style.left = (white * w) + '%';
        k.style.width = w + '%';
        // Every C carries its octave name in grey, as orientation on the long keyboard.
        if (m % 12 === 0) { const c = document.createElement('span'); c.className = 'cmark'; c.textContent = noteName(m); k.appendChild(c); }
        white++;
      }
      this.inner.appendChild(k);
      this.keys.set(m, k);
    }
    this.marks = document.createElement('div');
    this.marks.id = 'marks';
    this.inner.appendChild(this.marks);
    this.applyZoom();
    window.addEventListener('resize', () => this.fitHeight());
  },

  /**
   * Shows one step: its new notes struck, its held notes lighter, and a "^" below every key
   * of the `next` step. `step` / `next` may be null (clears / no marks, e.g. at the last step).
   */
  show(step, next = null) {
    this.marks.innerHTML = '';
    if (next) {
      for (const n of next.notes) {
        const k = this.keys.get(n.midi);
        if (!k) continue;
        const m = document.createElement('div');
        m.className = 'mark ' + n.hand;
        m.dataset.midi = n.midi;
        // Centered under the key: left edge + half the width (both in % of the keyboard).
        m.style.left = (parseFloat(k.style.left) + parseFloat(k.style.width) / 2) + '%';
        m.innerHTML = '<svg viewBox="0 0 12 8"><polyline points="1.5,7 6,1.5 10.5,7"/></svg>';
        this.marks.appendChild(m);
      }
    }
    for (const k of this.keys.values()) {
      if (k.className.includes(' on') || k.className.includes(' held')) {
        k.classList.remove('on', 'held', 'R', 'L');
        k.firstChild.textContent = '';
      }
    }
    if (!step) return;
    const mark = (n, cls) => {
      const k = this.keys.get(n.midi);
      if (!k || k.classList.contains('on')) return;     // a struck key wins over a held one
      k.classList.remove('held', 'R', 'L');
      k.classList.add(cls, n.hand);
      k.firstChild.textContent = noteName(n.midi, false);
    };
    step.notes.forEach(n => mark(n, 'on'));
    step.held.forEach(n => mark(n, 'held'));
    this.follow(step);
  },

  /**
   * When zoomed in, scrolls so the keys of the step are in view (centered if they were not).
   * If struck and held keys do not fit together, the struck keys win; if even those do not
   * fit, the right hand's struck keys.
   */
  follow(step) {
    if (!step || this.zoom() === 1 || this.manual) return;
    const vw = this.scroller.clientWidth;
    const span = notes => {
      const ks = notes.map(n => this.keys.get(n.midi)).filter(Boolean);
      if (!ks.length) return null;
      const l = Math.min(...ks.map(k => k.offsetLeft)), r = Math.max(...ks.map(k => k.offsetLeft + k.offsetWidth));
      return { l, r, fits: r - l <= vw };
    };
    const tries = [step.notes.concat(step.held), step.notes, step.notes.filter(n => n.hand === 'R'), step.notes];
    let pick = null;
    for (const t of tries) { pick = span(t); if (pick && pick.fits) break; }
    if (!pick) return;
    const view = this.scroller.scrollLeft;
    if (pick.l >= view && pick.r <= view + vw) return;
    this.scroller.scrollTo({ left: (pick.l + pick.r) / 2 - vw / 2, behavior: 'smooth' });
  },

  zoom() { return ZOOMS[this.zoomIndex]; },

  /** Switches hand-moved mode on/off and tells the app (which shows or hides "Mitlaufen"). */
  setManual(on) {
    if (this.manual === on) return;
    this.manual = on;
    if (this.onManualChange) this.onManualChange(on);
  },

  /**
   * Sets the keyboard height from the width of one white key (KEY_RATIO), so keys keep
   * piano proportions; never taller than the space below the controls.
   */
  fitHeight() {
    const whiteW = this.scroller.clientWidth * this.zoom() / WHITE_COUNT;
    // Leave room for the "^" strip and, when zoomed, the scrollbar.
    const room = this.scroller.clientHeight - MARK_STRIP - (this.zoom() > 1 ? 8 : 0);
    this.inner.style.height = Math.round(Math.min(room, whiteW * KEY_RATIO)) + 'px';
  },

  /** Changes the zoom by +1/-1 step, keeping the middle of the view in place. */
  changeZoom(delta) {
    const next = Math.max(0, Math.min(ZOOMS.length - 1, this.zoomIndex + delta));
    if (next === this.zoomIndex) return;
    this.setManual(false);                              // a new zoom level follows the keys again
    const s = this.scroller;
    const center = (s.scrollLeft + s.clientWidth / 2) / s.scrollWidth;
    this.zoomIndex = next;
    this.applyZoom();
    s.scrollLeft = center * s.scrollWidth - s.clientWidth / 2;
  },

  applyZoom() {
    this.inner.style.width = (this.zoom() * 100) + '%';
    this.fitHeight();
    document.getElementById('zoom-val').textContent = this.zoom() + '×';
    document.getElementById('zoom-out').disabled = this.zoomIndex === 0;
    document.getElementById('zoom-in').disabled = this.zoomIndex === ZOOMS.length - 1;
  },
};
