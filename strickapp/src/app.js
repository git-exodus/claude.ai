/* App shell: renders the pattern from Pattern.compute(), keeps ticks, counter position and
 * measurements in localStorage, and handles the three tabs (Anleitung, Zähler, Maße). */
(() => {
  'use strict';
  const KEY = 'hundepulli.v1';
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ----- saved state -----
  let state = { input: {}, done: {}, pos: 0, open: {} };
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* fresh start */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ } };

  let pat = null;     // current Pattern.compute() result
  let steps = [];     // counter entries: knitting plan + finishing steps

  // ----- form (Maße tab) -----
  const GROUPS = [
    ['Maschenprobe', ['stitches10', 'rows10', 'needle']],
    ['Maße vom Hund / Pulli', ['neck', 'chest', 'back', 'collar', 'neckToLeg', 'chestWidth', 'legHole', 'legToBellyEnd']],
  ];
  const HINTS = {
    stitches10: 'im Grundmuster 3 re, 1 li gemessen', rows10: 'auf 10 cm Höhe', needle: 'die Nadel deiner Maschenprobe',
    neck: 'rund um den Hals', chest: 'breiteste Stelle hinter den Vorderbeinen', back: 'Kragenende bis Schwanzansatz',
    collar: 'Höhe des Rippenkragens', neckToLeg: 'Kragenende bis Vorderkante Beinloch', chestWidth: 'Bauch zwischen den Vorderbeinen',
    legHole: 'Länge des Schlitzes, etwa halber Beinumfang', legToBellyEnd: 'Länge des Bauchteils hinter den Beinen',
  };
  const UNITS = { stitches10: 'M', rows10: 'R', needle: 'mm' };

  function buildForm() {
    const f = $('#form');
    f.innerHTML = GROUPS.map(([title, keys]) => '<div class="grp">' + title + '</div>' + keys.map(k => {
      const [lo, hi, label] = Pattern.FIELDS[k];
      const val = state.input[k] !== undefined ? state.input[k] : Pattern.DEFAULTS[k];
      return '<label><span>' + label + '<small>' + HINTS[k] + '</small></span>' +
        '<input name="' + k + '" inputmode="decimal" value="' + esc(String(val).replace('.', ',')) + '" data-lo="' + lo + '" data-hi="' + hi + '">' +
        '<em>' + (UNITS[k] || 'cm') + '</em></label>';
    }).join('')).join('');
    f.addEventListener('input', e => {
      if (!e.target.name) return;
      state.input[e.target.name] = e.target.value;
      save(); recompute();
    });
  }

  // ----- schematic drawing of the sweater (top view) -----
  function schema(v, n) {
    const W = 340, s = 220 / (v.collar + v.back);           // px per cm along the length
    const neckW = v.neck / 2 * 3.2, chestW = v.chest / 2 * 3.2;
    const x0 = 40, cx = x0 + v.collar * s, lx = cx + v.neckToLeg * s, bx = lx + v.legToBellyEnd * s, ex = x0 + (v.collar + v.back) * s;
    const hc = Math.min(neckW, 70) / 2, hb = Math.min(chestW, 140) / 2, mid = 44 + hb, H = mid + hb + 34;
    const body = 'M' + cx + ',' + (mid - hc * 1.1) + ' C' + (lx - 10) + ',' + (mid - hb) + ' ' + (lx) + ',' + (mid - hb) + ' ' + (bx) + ',' + (mid - hb) +
      ' L' + (ex - 30) + ',' + (mid - hb) + ' Q' + ex + ',' + (mid - hb) + ' ' + ex + ',' + mid + ' Q' + ex + ',' + (mid + hb) + ' ' + (ex - 30) + ',' + (mid + hb) +
      ' L' + bx + ',' + (mid + hb) + ' C' + lx + ',' + (mid + hb) + ' ' + (lx - 10) + ',' + (mid + hb) + ' ' + cx + ',' + (mid + hc * 1.1) + ' Z';
    const dim = (xa, xb, y, t) => '<line x1="' + xa + '" y1="' + y + '" x2="' + xb + '" y2="' + y + '" stroke="#b45f3c" stroke-width="1.2" marker-start="url(#a)" marker-end="url(#a)"/>' +
      '<text x="' + (xa + xb) / 2 + '" y="' + (y - 4) + '" text-anchor="middle">' + t + '</text>';
    const pw = (n.Pw / n.B) * hb * 2 * 0.9;
    return '<svg class="schema" viewBox="0 0 ' + W + ' ' + H + '" font-size="10" fill="#3b3530">' +
      '<defs><marker id="a" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L6,3 L0,6 Z" fill="#b45f3c"/></marker>' +
      '<pattern id="hb" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0,8 L8,0" stroke="#c9bcae" stroke-width="1.6"/></pattern></defs>' +
      '<rect x="' + x0 + '" y="' + (mid - hc) + '" width="' + (cx - x0) + '" height="' + (hc * 2) + '" rx="4" fill="#ece4d8" stroke="#a89b8c"/>' +
      '<path d="' + body + '" fill="#f1ebe2" stroke="#a89b8c"/>' +
      '<rect x="' + (cx + (v.neckToLeg - 3) * s) + '" y="' + (mid - pw / 2) + '" width="' + ((v.back - v.neckToLeg + 3 - 0.2 * v.back - 2.5) * s) + '" height="' + pw + '" fill="url(#hb)" stroke="#c9bcae"/>' +
      '<circle cx="' + (lx + 2 * s + 6) + '" cy="' + mid + '" r="5" fill="#fff" stroke="#a89b8c"/>' +
      '<line x1="' + lx + '" y1="' + (mid - hb) + '" x2="' + (lx + v.legHole * s * 0.6) + '" y2="' + (mid - hb) + '" stroke="#3b3530" stroke-width="3"/>' +
      '<line x1="' + lx + '" y1="' + (mid + hb) + '" x2="' + (lx + v.legHole * s * 0.6) + '" y2="' + (mid + hb) + '" stroke="#3b3530" stroke-width="3"/>' +
      dim(x0, cx, 14, 'Kragen ' + fmt(v.collar)) + dim(cx, lx, 28, fmt(v.neckToLeg)) + dim(lx, bx, 14, fmt(v.legToBellyEnd) + ' Bauch') +
      dim(cx, ex, H - 8, 'Rückenlänge ' + fmt(v.back) + ' cm') +
      '<text x="' + (lx + 2) + '" y="' + (mid - hb - 6) + '">Beinloch</text>' +
      '<text x="' + (lx + 2 * s + 6) + '" y="' + (mid + 16) + '" text-anchor="middle">Leinenloch</text>' +
      '<text x="' + ((lx + ex) / 2 + 20) + '" y="' + (mid - pw / 2 - 4) + '" text-anchor="middle">Fischgrät-Feld</text>' +
      '</svg>';
  }

  // ----- herringbone chart: one cell per stitch, 8 pattern rows; row 1 at the bottom -----
  function chartSvg(chart) {
    const cols = chart[0].length, cell = 9, w = cols * cell + 24, h = 8 * cell + 2;
    let out = '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '">';
    chart.forEach((row, r) => {
      const y = (7 - r) * cell + 1;
      out += '<text x="2" y="' + (y + 7.5) + '" font-size="7" fill="#857a70">' + (r + 1) + '</text>';
      row.forEach((st, c) => {
        // Written left to right in knitting order (as in the text instructions).
        const x = 14 + c * cell;
        out += '<rect x="' + x + '" y="' + y + '" width="' + cell + '" height="' + cell + '" fill="' + (st === 'k' ? '#fffdf9' : '#6d625a') + '" stroke="#e4dbcf" stroke-width=".5"/>';
      });
    });
    return out + '</svg>';
  }

  // ----- Anleitung tab -----
  function renderGuide() {
    const { v, n } = pat;
    const warn = (pat.errors.length ? '<div class="warn"><b>Bitte die Maße prüfen:</b><br>' + pat.errors.map(esc).join('<br>') + '</div>' : '') +
      (pat.warnings.length ? '<div class="warn">' + pat.warnings.map(esc).join('<br>') + '</div>' : '');
    $('#summary').innerHTML = '<h2>Dein Pulli auf einen Blick</h2>' +
      '<div class="facts">' +
      '<div><b>' + n.N + ' M</b><span>Anschlag Kragen</span></div>' +
      '<div><b>' + n.C + ' M</b><span>Brustumfang (≈ ' + fmt(v.chest) + ' cm)</span></div>' +
      '<div><b>' + fmt(v.back) + ' cm</b><span>Rückenlänge</span></div>' +
      '<div><b>≈ ' + n.grams + ' g</b><span>Wolle, Nadel ' + fmt(v.needle) + ' mm</span></div>' +
      '</div>' + schema(v, n) + warn;

    const html = pat.sections.map(sec => {
      const doneCount = sec.steps.filter((_, i) => state.done[sec.id + ':' + i]).length;
      const all = doneCount === sec.steps.length;
      const open = state.open[sec.id] ? ' open' : '';
      let body = '<ul class="steps">' + sec.steps.map((t, i) => {
        const id = sec.id + ':' + i, d = state.done[id];
        return '<li class="step' + (d ? ' done' : '') + '" data-step="' + id + '"><span class="box">' + (d ? '✓' : '') + '</span><span class="txt">' + esc(t) + '</span></li>';
      }).join('') + '</ul>';
      if (sec.id === 'herring') body += '<div class="chart-wrap">' + chartSvg(pat.chart) + '<p>Diagramm des ganzen Feldes (' + n.Pw + ' M), Musterreihe 1 unten. Hell = rechte M, dunkel = linke M. Von links nach rechts gelesen, in der Reihenfolge, in der du strickst.</p></div>';
      return '<details class="sec' + (all ? ' done' : '') + '" data-sec="' + sec.id + '"' + open + '><summary><span class="chev">›</span>' + esc(sec.title) +
        '<span class="count">' + doneCount + '/' + sec.steps.length + '</span></summary>' + body + '</details>';
    }).join('');
    // Full round plan as the last, collapsible section.
    const planHtml = '<details class="sec" data-sec="plan"' + (state.open.plan ? ' open' : '') + '><summary><span class="chev">›</span>Rundenplan (alle ' + steps.length + ' Schritte)<span class="count">' +
      Math.min(state.pos, steps.length) + '/' + steps.length + '</span></summary><ul class="plan">' +
      steps.map((p, i) => '<li class="' + (i === state.pos ? 'cur' : i < state.pos ? 'past' : '') + '"><b>' + esc(p.part + ' · ' + p.label) + '</b>' + esc(p.text) + (p.sts ? ' <i>(' + p.sts + ' M)</i>' : '') + '</li>').join('') +
      '</ul></details>';
    $('#sections').innerHTML = html + planHtml;
  }

  // ----- Zähler tab -----
  function renderCounter() {
    if (state.pos > steps.length) state.pos = steps.length;
    const done = state.pos >= steps.length;
    const p = steps[Math.min(state.pos, steps.length - 1)];
    $('#bar').style.width = (100 * state.pos / steps.length) + '%';
    $('#c-pos').textContent = 'Schritt ' + Math.min(state.pos + 1, steps.length) + ' von ' + steps.length;
    $('#c-part').textContent = done ? 'Fertig' : p.part;
    $('#c-label').textContent = done ? 'Der Pulli ist fertig! 🎉' : p.label;
    $('#c-text').textContent = done ? 'Alle Schritte sind abgehakt. Viel Freude damit!' : p.text;
    $('#c-sts').textContent = done || !p.sts ? '' : 'Danach auf der Nadel: ' + p.sts + ' M';
    $('#c-next').disabled = done;
    $('#c-prev').disabled = state.pos === 0;
    $('#c-next-list').innerHTML = steps.slice(state.pos + 1, state.pos + 4)
      .map(q => '<div class="next-item"><b>' + esc(q.label) + '</b>' + esc(q.text) + '</div>').join('');
    const sel = $('#c-jump');
    // Jump targets: first step of each part.
    const starts = [];
    steps.forEach((q, i) => { if (!i || steps[i - 1].part !== q.part) starts.push([i, q.part]); });
    sel.innerHTML = '<option value="">– Abschnitt wählen –</option>' + starts.map(([i, part]) => '<option value="' + i + '">' + esc(part) + ' (Schritt ' + (i + 1) + ')</option>').join('');
  }

  function recompute() {
    pat = Pattern.compute(state.input);
    const errBox = $('#errors');
    errBox.hidden = !pat.errors.length;
    errBox.innerHTML = pat.errors.map(esc).join('<br>');
    const finish = pat.sections.find(s => s.id === 'finish').steps.map((t, i) => ({ id: 'F' + i, part: 'Fertigstellen', label: 'Schritt ' + (i + 1), text: t }));
    steps = pat.plan.concat(finish);
    renderGuide();
    renderCounter();
  }

  function fmt(x) { return String(x).replace('.', ','); }

  // ----- events -----
  $('#sections').addEventListener('click', e => {
    const li = e.target.closest('.step');
    if (!li) return;
    const id = li.dataset.step;
    if (state.done[id]) delete state.done[id]; else state.done[id] = true;
    save(); renderGuide();
  });
  $('#sections').addEventListener('toggle', e => {
    const sec = e.target.dataset && e.target.dataset.sec;
    if (sec) { state.open[sec] = e.target.open; save(); }
  }, true);
  $('#c-next').addEventListener('click', () => { state.pos = Math.min(steps.length, state.pos + 1); save(); renderCounter(); if (navigator.vibrate) navigator.vibrate(15); });
  $('#c-prev').addEventListener('click', () => { state.pos = Math.max(0, state.pos - 1); save(); renderCounter(); });
  $('#c-jump').addEventListener('change', e => {
    if (e.target.value === '') return;
    if (confirm('Zum gewählten Abschnitt springen?')) { state.pos = Number(e.target.value); save(); }
    renderCounter();
  });
  $('#reset').addEventListener('click', () => {
    if (!confirm('Alle Maße auf die Startwerte zurücksetzen?')) return;
    state.input = {}; save(); buildForm(); recompute();
  });

  let tab = 'guide';
  function showTab(name) {
    tab = name;
    document.querySelectorAll('.tab').forEach(t => { t.hidden = t.id !== 'tab-' + name; });
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
    if (name === 'guide') renderGuide();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // Android back button: from the other tabs go back to the pattern; on the pattern tab close the app.
  window.__back = () => { if (tab !== 'guide') { showTab('guide'); return true; } return false; };

  buildForm();
  recompute();
})();
