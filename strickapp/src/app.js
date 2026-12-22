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

  /** Pictures shown under the steps of a section. */
  function figures(id) {
    if (!pat.ok) return '';   // no drawings while the measurements do not fit together
    const n = pat.n, fig = (title, svg, cap) => '<div class="fig-wrap"><h3 class="fig">' + title + '</h3>' + svg + (cap ? '<p class="cap">' + cap + '</p>' : '') + '</div>';
    switch (id) {
      case 'setup': return fig('Einteilung der Runde', Draw.band(pat, 1), 'Zahlen = Maschen. Die roten Fähnchen sind die Maschenmarkierer. Gestrickt wird von links nach rechts in diesem Bild, beginnend am Rundenbeginn (Bauch).') + Draw.legend();
      case 'shoulder': return fig('Runde 1 (Anfang)', Draw.band(pat, 1)) + fig('Runde ' + n.Ar + ' (nach allen Zunahmen)', Draw.band(pat, n.Ar),
        'Brustkeil und Seitenkeile sind gewachsen, Bauchseiten und Rücken bleiben gleich breit.');
      case 'herring': return '<div class="fig-wrap"><h3 class="fig">Strickschrift Fischgrät-Feld (' + n.Pw + ' M)</h3><div class="scroll">' + Draw.chart(pat) + '</div>' + Draw.chartLegend() +
        '<p class="cap">Standard-Strickschrift: jede Runde von rechts nach links lesen, Reihe 1 unten. Leeres Kästchen = rechte M, Strich = linke M. Die schrägen Rippen wandern alle 2 Reihen um 1 M, in Streifen A nach links, in Streifen B nach rechts: so entsteht das Fischgrät.</p></div>';
      case 'legs': return fig('Rd ' + n.legOff + ': Beinlöcher abketten', Draw.band(pat, n.legOff)) + fig('Rd ' + n.legOn + ': neue Maschen über den Beinlöchern', Draw.band(pat, n.legOn));
      case 'body': return fig('Runde im Körper', Draw.band(pat, n.legOn + 2), 'Ab hier bleibt die Einteilung gleich bis zum Bauchende.');
      case 'flat': return fig('Reihe 1: Bauchteil abketten', Draw.band(pat, n.flat1)) + fig('Ab Reihe 2: nur noch der Rücken', Draw.band(pat, n.flat1 + 1));
      case 'round': return fig('Rundung hinten', Draw.rounding(pat), 'Jeder Balken ist eine Reihe. Rot und die Zahl daneben: so viele M am Anfang der Reihe abketten.');
      default: return '';
    }
  }

  /** Map position of the counter: collar rounds as -K..-1, body rows as 1..T, nothing for finishing. */
  function curIndex() {
    const p = steps[state.pos];
    if (!p) return null;
    if (p.idx) return p.idx;
    if (p.id[0] === 'K') return Number(p.id.slice(1)) - 1 - pat.n.K;
    return null;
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
      '</div>' + warn + (!pat.ok ? '' : '<h3 class="fig">Schnittzeichnung</h3>' + Draw.schematic(pat) +
      '<p class="cap">Maße in cm, Maschenzahlen in M. Oberseite: der Rücken mit Fischgrät-Feld und Leinenloch. Unterseite: der Brustkeil läuft vom Kragen bis zwischen die Vorderbeine; hinter dem Bauchende ist der Pulli unten offen.</p>');

    const html = pat.sections.map(sec => {
      const doneCount = sec.steps.filter((_, i) => state.done[sec.id + ':' + i]).length;
      const all = doneCount === sec.steps.length;
      const open = state.open[sec.id] ? ' open' : '';
      let body = '<ul class="steps">' + sec.steps.map((t, i) => {
        const id = sec.id + ':' + i, d = state.done[id];
        return '<li class="step' + (d ? ' done' : '') + '" data-step="' + id + '"><span class="box">' + (d ? '✓' : '') + '</span><span class="txt">' + esc(t) + '</span></li>';
      }).join('') + '</ul>';
      body += figures(sec.id);
      return '<details class="sec' + (all ? ' done' : '') + '" data-sec="' + sec.id + '"' + open + '><summary><span class="chev">›</span>' + esc(sec.title) +
        '<span class="count">' + doneCount + '/' + sec.steps.length + '</span></summary>' + body + '</details>';
    }).join('');
    // Round map (all rounds unrolled) before the round plan.
    const mapHtml = !pat.ok ? '' : '<details class="sec" data-sec="map"' + (state.open.map ? ' open' : '') + '><summary><span class="chev">›</span>Rundenkarte (alle Runden als Bild)</summary>' +
      '<div class="fig-wrap">' + Draw.map(pat, curIndex()) + Draw.legend() +
      '<p class="cap">Der ganze Pulli aufgeschnitten an der Bauchmitte und flach ausgebreitet, von außen gesehen. Oben der Kragen, unten das Schwanzende. Jede Zeile ist eine Runde bzw. Reihe, die Breite ist die Maschenzahl. Man sieht, wie Brustkeil und Seitenkeile wachsen, wo die Beinlöcher abgekettet werden und wie der Rücken ab dem Bauchende allein weiterläuft. Die dünnen Linien zwischen den Teilen sind die Maschenmarkierer.</p></div></details>';
    // Full round plan as the last, collapsible section.
    const planHtml = '<details class="sec" data-sec="plan"' + (state.open.plan ? ' open' : '') + '><summary><span class="chev">›</span>Rundenplan (alle ' + steps.length + ' Schritte)<span class="count">' +
      Math.min(state.pos, steps.length) + '/' + steps.length + '</span></summary><ul class="plan">' +
      steps.map((p, i) => '<li class="' + (i === state.pos ? 'cur' : i < state.pos ? 'past' : '') + '"><b>' + esc(p.part + ' · ' + p.label) + '</b>' + esc(p.text) + (p.sts ? ' <i>(' + p.sts + ' M)</i>' : '') + '</li>').join('') +
      '</ul></details>';
    $('#sections').innerHTML = html + mapHtml + planHtml;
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
    // Pictures for the current step: division of the round, where am I, chart row.
    let pics = '';
    const ci = done ? null : curIndex();
    if (ci !== null && pat.ok) {
      pics += '<h3 class="fig">So ist die ' + (p.flat ? 'Reihe' : 'Runde') + ' eingeteilt</h3>' + Draw.band(pat, ci < 1 ? 0 : ci);
      const m = /Fischgrät-Musterreihe (\d)/.exec(p.label);
      if (m) pics += '<h3 class="fig">Fischgrät: Reihe ' + m[1] + ' der Strickschrift</h3><div class="scroll">' + Draw.chart(pat, Number(m[1])) + '</div>';
      pics += '<h3 class="fig">Wo bin ich?</h3><div class="where">' + Draw.map(pat, ci, { small: true }) + '</div>';
    }
    $('#c-pics').innerHTML = pics;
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
    if (!$('#defs').innerHTML) $('#defs').innerHTML = Draw.defs();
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
