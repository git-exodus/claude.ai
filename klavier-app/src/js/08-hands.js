// ---------------------------------------------------------------------------
// Hand dialog: asked on import when the hands are not obvious (one track, more
// than two tracks, or drums). Per track: right / left / both (split) / leave out,
// plus the split key when any track is split.
// ---------------------------------------------------------------------------

const handsDialog = {
  resolve: null,          // pending promise's resolve while the dialog is open

  isOpen() { return !$('dlg').hidden; },

  /** Opens the dialog for `score` with `hands` preselected. Resolves to the chosen hands, or null on cancel. */
  ask(score, hands, title) {
    if (this.resolve) this.close(null);
    $('dlg-title').textContent = title;
    const rows = $('dlg-rows');
    rows.innerHTML = '';
    score.tracks.forEach((t, i) => {
      const row = document.createElement('div');
      row.className = 'dlg-row';
      const info = document.createElement('div');
      info.className = 'dlg-info';
      const name = document.createElement('b');
      name.textContent = t.name || 'Spur ' + (i + 1);
      const sum = document.createElement('small');
      sum.textContent = trackSummary(t);
      info.append(name, sum);
      const sel = document.createElement('select');
      sel.dataset.track = i;
      for (const [v, label] of HAND_CHOICES) {
        const o = document.createElement('option');
        o.value = v; o.textContent = label;
        sel.appendChild(o);
      }
      sel.value = hands.assign[i] || 'X';
      sel.addEventListener('change', () => this.update());
      row.append(info, sel);
      rows.appendChild(row);
    });
    const split = $('dlg-split');
    split.innerHTML = '';
    for (let m = 36; m <= 84; m++) {                 // C2 .. C6
      const o = document.createElement('option');
      o.value = m; o.textContent = noteName(m) + (m === MIDDLE_C ? ' (mittleres C)' : '');
      split.appendChild(o);
    }
    split.value = Math.min(84, Math.max(36, hands.split || MIDDLE_C));
    $('dlg').hidden = false;
    this.update();
    return new Promise(res => { this.resolve = res; });
  },

  /** Current choice from the form. */
  read() {
    const assign = [...$('dlg-rows').querySelectorAll('select')].map(s => s.value);
    return { assign, split: +$('dlg-split').value };
  },

  /** Shows the split row only when needed; OK only when at least one track is played. */
  update() {
    const h = this.read();
    $('dlg-split-row').hidden = !h.assign.includes('S');
    $('dlg-ok').disabled = h.assign.every(a => a === 'X');
  },

  close(result) {
    $('dlg').hidden = true;
    const r = this.resolve;
    this.resolve = null;
    if (r) r(result);
  },

  init() {
    $('dlg-ok').addEventListener('click', () => this.close(this.read()));
    $('dlg-cancel').addEventListener('click', () => this.close(null));
    $('dlg-split').addEventListener('change', () => this.update());
  },
};
