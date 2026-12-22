/* Pattern engine for the herringbone dog sweater ("Hundepulli Fischgrät").
 * Pure functions, no DOM: compute(input) turns body measurements + gauge into a complete,
 * stitch-exact pattern (sections with texts + a numbered plan of every round/row).
 * Used by the app (app.js) and by the Node tests (tests/test-pattern.js).
 *
 * Construction (top-down, from the collar to the tail):
 *   1. Collar: tube in 2x2 rib.
 *   2. Shoulder: worked in the round. Three stockinette gussets grow by 2 sts per increase round:
 *      the chest wedge (centre of the belly) and one side gusset on each side.
 *      Round order: [belly side A][chest wedge][belly side B][side gusset R][back][side gusset L].
 *      The round starts at the beginning of belly side A (underside).
 *   3. Leg holes: the side gussets are bound off in one round and replaced by new cast-on sts.
 *   4. Body in the round, herringbone panel in the middle of the back, leash hole.
 *   5. Belly end: the belly panel is bound off, the back is continued flat and rounded off.
 *   6. Finishing: rib edges around the leg holes and the rear opening, leash hole edge.
 * Base pattern ("Grundmuster") is a 3 knit / 1 purl rib whose columns stay fixed, so apart from
 * the herringbone panel every stitch is worked "as it appears".
 */
const Pattern = (() => {
  'use strict';

  // Default values: estimated from the user's photos (pen ≈ 14 cm as scale). All in cm.
  const DEFAULTS = {
    stitches10: 28,   // gauge: stitches per 10 cm in base pattern
    rows10: 38,       // gauge: rows per 10 cm
    needle: 3,        // needle size in mm (only shown in the material list)
    neck: 30,         // neck circumference
    chest: 47,        // chest circumference (widest part behind the front legs)
    back: 37,         // back length: end of collar to base of tail, including the rear edge
    collar: 12,       // collar height
    neckToLeg: 11,    // end of collar to the front edge of the leg holes
    chestWidth: 10,   // belly width between the front legs
    legHole: 6.5,     // length of a leg hole slit (≈ half of the hole circumference)
    legToBellyEnd: 9, // leg holes to the end of the belly panel
  };

  // Allowed input ranges [min, max] and German labels (shown in the form and in errors).
  const FIELDS = {
    stitches10:    [12, 40, 'Maschen auf 10 cm'],
    rows10:        [16, 60, 'Reihen auf 10 cm'],
    needle:        [2, 8, 'Nadelstärke (mm)'],
    neck:          [16, 60, 'Halsumfang'],
    chest:         [25, 100, 'Brustumfang'],
    back:          [20, 80, 'Rückenlänge'],
    collar:        [3, 25, 'Kragenhöhe'],
    neckToLeg:     [4, 25, 'Kragen bis Beinloch'],
    chestWidth:    [4, 25, 'Brustbreite zwischen den Vorderbeinen'],
    legHole:       [3, 15, 'Beinloch-Länge'],
    legToBellyEnd: [3, 30, 'Beinloch bis Bauchende'],
  };

  const BORDER_CM = 2.5;   // rear rib edge, part of the back length
  const LEG_EDGE_CM = 2;   // rib edge around each leg hole
  const STRIP = 8;         // herringbone strip width (2x2 diagonal rib, repeat 4)
  const HOLE_CM = 2.5;     // leash hole width

  // ---------- small helpers ----------
  const roundTo = (n, m) => Math.max(m, Math.round(n / m) * m);
  const toOdd = n => { n = Math.round(n); return n % 2 ? n : n + 1; };
  const mod = (a, m) => ((a % m) + m) % m;
  /** Rounds (1..n) on which k evenly spread increases happen. Requires k <= n. */
  function spread(k, n) {
    const out = [];
    for (let i = 1; i <= k; i++) out.push(Math.round(i * n / k));
    return out;
  }

  /** Compresses a stitch list ('k'/'p') into German knitting text, e.g. "(3 re, 1 li) × 4, 2 re". */
  function describe(seq) {
    if (!seq.length) return '';
    const runs = [];
    for (const s of seq) {
      if (runs.length && runs[runs.length - 1][0] === s) runs[runs.length - 1][1]++;
      else runs.push([s, 1]);
    }
    const word = r => r[1] + (r[0] === 'k' ? ' re' : ' li');
    const parts = [];
    let i = 0;
    while (i < runs.length) {
      // Look for a repeating group of 2 or 4 runs (e.g. "3 re, 1 li") starting here; take the one covering most runs.
      let best = null;
      for (const q of [2, 4]) {
        let n = 1;
        const same = (x, y) => runs[x][0] === runs[y][0] && runs[x][1] === runs[y][1];
        while (i + q * (n + 1) <= runs.length && Array.from({ length: q }, (_, d) => same(i + d, i + q * n + d)).every(Boolean)) n++;
        if (n >= 2 && (!best || q * n > best.q * best.n)) best = { q, n };
      }
      if (best) {
        parts.push('(' + runs.slice(i, i + best.q).map(word).join(', ') + ') × ' + best.n);
        i += best.q * best.n;
        continue;
      }
      parts.push(word(runs[i]));
      i++;
    }
    return parts.join(', ');
  }

  /** Base pattern (3 re, 1 li) symmetric around the centre of a section of n sts: purl where |c-centre| ≡ 2 (mod 4). */
  function symmetricRib(n) {
    const out = [];
    const mid = (n - 1) / 2;
    for (let c = 0; c < n; c++) out.push(Math.round(Math.abs(c - mid)) % 4 === 2 ? 'p' : 'k');
    return out;
  }

  /** One herringbone strip in pattern row p (1..8). dir +1 = strip A, -1 = strip B (mirrored).
   *  Odd rows shift the 2x2 rib by one stitch every second row; even rows repeat the row before. */
  function stripRow(dir, p) {
    const t = Math.floor((p - 1) / 2);
    const out = [];
    for (let i = 0; i < STRIP; i++) out.push(mod(i - dir * t, 4) < 2 ? 'k' : 'p');
    return out;
  }

  /** Validates and clamps the input. Returns {values, errors}. */
  function readInput(input) {
    const values = {}, errors = [];
    for (const key of Object.keys(FIELDS)) {
      let v = input && input[key] !== undefined && input[key] !== '' ? Number(String(input[key]).replace(',', '.')) : DEFAULTS[key];
      const [lo, hi, label] = FIELDS[key];
      if (!isFinite(v)) { errors.push(label + ': keine Zahl.'); v = DEFAULTS[key]; }
      else if (v < lo || v > hi) { errors.push(label + ': erlaubt sind ' + lo + ' bis ' + hi + '.'); v = Math.min(hi, Math.max(lo, v)); }
      values[key] = v;
    }
    return { values, errors };
  }

  /** Main entry: builds the whole pattern. Returns {ok, errors, warnings, v, n, sections, plan, chart}. */
  function compute(input) {
    const { values: v, errors } = readInput(input);
    const warnings = [];
    const sc = v.stitches10 / 10, rc = v.rows10 / 10;   // stitches / rows per cm
    const cm = s => (s / sc).toFixed(1).replace('.', ',');

    // ----- stitch counts -----
    const N = roundTo(v.neck * sc, 4);                  // collar (2x2 rib needs a multiple of 4)
    let P = toOdd(v.chestWidth * sc);                   // belly panel between the legs (odd: wedge grows 1 -> odd)
    let S = Math.max(2, Math.round(P * 0.25));          // each belly side next to the wedge
    let W = P - 2 * S;                                  // final chest wedge width (odd)
    if (W < 3) { S = Math.floor((P - 3) / 2); W = P - 2 * S; }
    const L = toOdd(v.legHole * sc);                    // leg hole = final side gusset width (odd)
    const B = N - 2 * S - 3;                            // back: neck minus belly sides and the three 1-st gussets
    const X = Math.round((v.chest * sc - B - P) / 2);   // sts cast on over each leg hole
    const C = B + P + 2 * X;                            // body circumference after the leg holes
    const F = B + 2 * X;                                // width of the flat back part

    if (B < 20) errors.push('Der Hals ist im Verhältnis zur Brustbreite zu schmal (Rücken hätte nur ' + B + ' Maschen).');
    if (X < 2) errors.push('Brustumfang ist zu klein für Halsumfang und Brustbreite: über den Beinlöchern blieben nur ' + X + ' Maschen.');
    if (X > 3 * L) warnings.push('Der Brustumfang ist viel größer als der Hals: über den Beinlöchern werden ' + X + ' Maschen angeschlagen. Bitte die Maße prüfen.');

    // ----- row counts (indices count rounds/rows after the collar, starting at 1) -----
    const K = Math.max(2, Math.round(v.collar * rc));
    const Ar = Math.round(v.neckToLeg * rc);            // shoulder rounds (with increases)
    const kW = (W - 1) / 2, kG = (L - 1) / 2;           // increase rounds needed
    if (kW > Ar || kG > Ar) errors.push('Der Abschnitt Kragen bis Beinloch ist zu kurz für die nötigen Zunahmen. Bitte länger wählen.');
    const incW = new Set(spread(kW, Ar)), incG = new Set(spread(kG, Ar));
    const legOff = Ar + 1, legOn = Ar + 2;
    const Dr = Math.max(2, Math.round(v.legToBellyEnd * rc));
    const flat1 = legOn + Dr;                            // belly bound off, first flat row (right side)
    const T = Math.round((v.back - BORDER_CM) * rc);     // last row index (everything bound off)
    const flatRows = T - flat1 + 1;
    let Er = Math.round(Math.min(0.2 * v.back, 8) * rc); // rounding rows at the tail end
    if (flatRows < 6) errors.push('Die Rückenlänge ist zu kurz für Kragen bis Beinloch und Beinloch bis Bauchende. Bitte die Längen prüfen.');
    Er = Math.max(2, Math.min(Er, flatRows - 1));
    if (Er % 2) Er--;                                     // pairs of rows: every side gets each step
    const rStart = T - Er;                                // rows rStart..T-1 shape the end, row T binds off the rest

    // ----- herringbone panel on the back -----
    let strips = Math.max(2, Math.round((0.62 * B - 1) / (STRIP + 1)));
    if (strips % 2) strips--;
    if (strips < 2) strips = 2;
    while (strips > 2 && strips * (STRIP + 1) + 1 > B - 8) strips -= 2;
    const Pw = strips * (STRIP + 1) + 1;                 // strips + separators (knit) between and outside
    const pl = Math.floor((B - Pw) / 2), pr = B - Pw - pl;
    if (pl < 2) errors.push('Der Rücken ist zu schmal für das Fischgrät-Feld.');
    let fs = Math.max(1, Ar - Math.round(3 * rc));       // first panel round (≈ 3 cm before the leg holes)
    if ((flat1 - fs) % 2) fs = fs > 1 ? fs - 1 : fs + 1; // shift rows (odd pattern rows) must be right-side rows
    const fe = rStart - 1;                               // last panel row (rounding is plain base pattern)
    const pRow = i => mod(i - fs, 8) + 1;
    const inPanel = i => i >= fs && i <= fe;

    // ----- leash hole -----
    const H = toOdd(HOLE_CM * sc);
    let hIdx = legOn + Math.round(2 * rc);
    if (hIdx >= flat1 - 1 && hIdx <= flat1) hIdx = flat1 - 3;  // keep the hole off the belly bind-off row
    if (hIdx >= flat1 && (hIdx - flat1) % 2) hIdx++;           // flat: bind off on a right-side row
    if (hIdx + 1 >= rStart) hIdx = rStart - 3 - ((rStart - 3 - flat1) % 2 ? 1 : 0);  // hole must be done before the rounding
    const holeFlat = hIdx >= flat1;
    const holeStart = Math.floor((B - H) / 2);                 // sts of the back before the hole

    // ----- rounding: bind off at the start of rows, quarter-ellipse shape -----
    const half = F / 2, Hh = Er / 0.9;
    const cut = k => Math.round(half * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(2 * k / Hh, 2)))));
    const rounding = [];                                       // per rounding row: sts to bind off at row start
    { const done = { a: 0, b: 0 }; let left = F;
      for (let j = 1; j <= Er; j++) {
        const side = j % 2 ? 'a' : 'b';
        let off = Math.max(0, cut(Math.ceil(j / 2)) - done[side]);
        if (left - off < 4) off = Math.max(0, left - 4);
        done[side] += off; left -= off;
        rounding.push(off);
      }
      rounding.push(left); }                               // last row: bind off everything that is left

    // ----- base pattern columns -----
    const pCols = symmetricRib(P);                             // belly panel (also belly sides during the shoulder)
    const backBase = (() => {                                   // back: rib mirrored around the herringbone panel
      const out = [];
      for (let c = 0; c < B; c++) {
        if (c < pl) out.push((pl - c - 1) % 4 === 0 ? 'p' : 'k');
        else if (c >= pl + Pw) out.push((c - pl - Pw) % 4 === 0 ? 'p' : 'k');
        else { const q = (c - pl) % (STRIP + 1); out.push(q === 4 || q === 8 ? 'p' : 'k'); }  // inside the panel: separators knit
      }
      return out;
    })();
    const xCols = n => { const o = []; for (let c = 0; c < n; c++) o.push(c % 4 === 3 ? 'p' : 'k'); return o; };
    const panelSeq = p => { const o = ['k']; for (let s = 0; s < strips; s++) { o.push(...stripRow(s % 2 ? -1 : 1, p), 'k'); } return o; };
    const backSeq = i => inPanel(i) ? [...backBase.slice(0, pl), ...panelSeq(pRow(i)), ...backBase.slice(pl + Pw)] : backBase;

    // ----- the plan: one entry per round/row -----
    const plan = [];
    for (let r = 1; r <= K; r++) plan.push({ id: 'K' + r, part: 'Kragen', label: 'Kragen Rd ' + r + ' von ' + K,
      text: r === 1 ? N + ' M anschlagen, zur Runde schließen, Rundenbeginn markieren. Dann 2 re, 2 li.' : '2 re, 2 li (Maschen stricken, wie sie erscheinen).', sts: N });

    let gw = 1, gg = 1, sts = N;     // current wedge and gusset widths
    for (let i = 1; i <= T; i++) {
      const notes = [];
      let part, label, flat = i >= flat1;
      const pat = inPanel(i) ? ' · Fischgrät-Musterreihe ' + pRow(i) : '';
      if (i <= Ar) {
        part = 'Schulter';
        label = 'Rd ' + i + pat;
        if (i === 1) notes.push('Einteilungsrunde: Maschenmarkierer setzen wie in Abschnitt 3 beschrieben.');
        const w = incW.has(i), g = incG.has(i);
        if (w) { gw += 2; notes.push('Brustkeil: 2 M zunehmen (je 1 M nach und vor seinen Markierern).'); }
        if (g) { gg += 2; notes.push('Beide Seitenkeile: je 2 M zunehmen (zusammen 4 M).'); }
        if (!w && !g) notes.push('Ohne Zunahme: alle M stricken, wie sie erscheinen, Keile rechts.');
        if (i === fs) notes.push('Ab hier Fischgrät-Feld auf dem Rücken stricken (Abschnitt 4).');
        sts = B + 2 * S + gw + 2 * gg;
      } else if (i === legOff) {
        part = 'Beinlöcher'; label = 'Rd ' + i + pat;
        notes.push('Beinlöcher: Bauchteil (' + P + ' M) im Muster, ' + L + ' M abketten, Rücken (' + B + ' M) im Muster, ' + L + ' M abketten.');
        sts = B + P;
      } else if (i === legOn) {
        part = 'Beinlöcher'; label = 'Rd ' + i + pat;
        notes.push('Bauchteil (' + P + ' M) im Grundmuster, über der Lücke ' + X + ' M neu anschlagen, Rücken im Muster, über der Lücke ' + X + ' M neu anschlagen.');
        sts = C;
      } else if (i < flat1) {
        part = 'Körper'; label = 'Rd ' + i + pat;
        notes.push('Alle M im Muster.');
      } else if (i === flat1) {
        part = 'Bauchende'; label = 'Reihe 1 (Hinreihe)' + pat;
        notes.push('Am Rundenbeginn die ' + P + ' M des Bauchteils abketten. Dann ' + X + ' + ' + B + ' + ' + X + ' = ' + F + ' M im Muster bis zum Rundenende. Wenden. Ab jetzt in Reihen.');
        sts = F;
      } else {
        const fr = i - flat1 + 1, rs = fr % 2 === 1;
        part = i >= rStart ? 'Rundung' : 'Rücken';
        label = 'Reihe ' + fr + (rs ? ' (Hinreihe)' : ' (Rückreihe)') + pat;
        if (i >= rStart) {
          const off = rounding[i - rStart];   // rounding has Er + 1 entries, the last one is row T
          if (i === T) { notes.push('Alle restlichen ' + off + ' M locker abketten. Fertig gestrickt!'); }
          else if (off) notes.push('Zu Beginn der Reihe ' + off + ' M abketten, dann im Grundmuster bis zum Ende.');
          else notes.push('Ohne Abnahme im Grundmuster.');
          if (i === rStart) notes.push('Ab hier kein Fischgrät mehr: alle M im Grundmuster (stricken, wie sie erscheinen).');
          sts -= off;
        } else {
          notes.push(rs ? 'Randmasche re, im Muster bis zur letzten M, Randmasche re.' : 'Randmasche re, Maschen stricken, wie sie erscheinen, Randmasche re.');
        }
      }
      if (i === hIdx) {
        notes.push(holeFlat
          ? 'Leinenloch: ' + (X + holeStart) + ' M im Muster (Randmasche mitgezählt), dann ' + H + ' M abketten, im Muster weiter.'
          : 'Leinenloch: am Rücken ' + holeStart + ' M im Muster stricken, dann ' + H + ' M abketten, im Muster weiter.');
        sts -= H;
      }
      if (i === hIdx + 1) {
        notes.push('Leinenloch: über der Lücke ' + H + ' M neu anschlagen, im Muster weiter.');
        sts += H;
      }
      plan.push({ id: 'B' + i, idx: i, part, label, text: notes.join(' '), sts, flat });
    }

    // ----- pick-up counts for the finishing -----
    const legPick = roundTo((L + X + 2) * 0.95, 4);
    const sideRows = T - flat1 + 1;                     // rows along each flat side edge (incl. rounding)
    const ea = F / sc / 2, eb = (Er + 1) / rc;           // semi-axes of the rounded end in cm
    const rearCm = P / sc + 2 * ((rStart - flat1) / rc) + Math.PI / 2 * Math.sqrt(2 * (ea * ea + eb * eb));
    const rearPick = roundTo(rearCm * sc * 0.9, 4);
    const legRows = Math.max(2, Math.round(LEG_EDGE_CM * rc));
    const rearRows = Math.max(2, Math.round(BORDER_CM * rc));

    // ----- yarn estimate (rib in fingering weight ≈ 0.03 g per cm², scaled by gauge) -----
    const areaCm2 = v.neck * v.collar + (v.neck + v.chest) / 2 * v.neckToLeg + v.chest * v.legToBellyEnd
      + (F / sc) * (sideRows / rc) * 0.9 + 2 * (2 * v.legHole) * LEG_EDGE_CM + rearCm * BORDER_CM;
    const grams = Math.ceil(areaCm2 * 0.03 * (28 / v.stitches10) * 1.15 / 25) * 25;

    const n = { N, P, S, W, L, B, X, C, F, K, Ar, kW, kG, incW: [...incW], incG: [...incG], legOff, legOn, Dr, flat1, T, Er, rStart,
      strips, Pw, pl, pr, fs, fe, H, hIdx, holeFlat, holeStart, rounding, legPick, rearPick, legRows, rearRows, grams, sideRows };

    // ----- texts of the instruction sections -----
    const sCols = pCols.slice(0, S), sColsB = pCols.slice(P - S);
    const sections = [
      { id: 'basics', title: 'Abkürzungen und Techniken', steps: [
        'M = Masche(n) · Rd = Runde · R = Reihe · re = rechts · li = links · abk. = abketten · MM = Maschenmarkierer.',
        '„Stricken, wie sie erscheinen“: rechte M (glatt, V-förmig) rechts stricken, linke M (Knötchen) links stricken.',
        'Abketten mitten in der Runde/Reihe: Die eine M, die danach auf der rechten Nadel liegt, gehört schon zum nächsten Teil und zählt dort mit.',
        'Zunahme „aus dem Querfaden rechts verschränkt“: den Faden zwischen zwei M mit der linken Nadel aufnehmen und von hinten rechts abstricken (kein Loch).',
        'Gestrickt wird von oben nach unten: Kragen → Schulter → Beinlöcher → Körper → Rücken in Reihen → Rundung → Blenden.',
      ] },
      { id: 'material', title: '1. Material und Maschenprobe', steps: [
        'Wolle: ca. ' + grams + ' g (≈ ' + Math.ceil(grams / 50) + ' Knäuel à 50 g) Sockenwolle oder feine Merinowolle. Das ist eine Schätzung: lieber ein Knäuel mehr kaufen.',
        'Nadeln: Nadelspiel ' + fmt(v.needle) + ' mm (oder lange Rundnadel für Magic Loop) und Rundnadel ' + fmt(v.needle) + ' mm, 40 cm lang. ' +
          (v.neck < 42 ? 'Der Kragen (' + fmt(v.neck) + ' cm) ist für die 40-cm-Rundnadel zu eng: Kragen und Schulter auf dem Nadelspiel stricken und auf die Rundnadel wechseln, sobald die Maschen bequem reichen (ab ca. 42 cm Umfang). ' : '') +
          'Häkelnadel ' + fmt(v.needle) + ' mm für das Leinenloch.',
        'Außerdem: 8 Maschenmarkierer (1 andersfarbig für den Rundenbeginn), Wollnadel zum Vernähen, Maßband.',
        'Maschenprobe im Grundmuster (3 re, 1 li), leicht gedehnt: ' + fmt(v.stitches10) + ' M und ' + fmt(v.rows10) + ' R = 10 × 10 cm. Weicht deine Probe ab, trage sie unter „Maße“ ein: die App rechnet alles neu.',
      ] },
      { id: 'collar', title: '2. Kragen', steps: [
        N + ' M anschlagen (≈ ' + cm(N) + ' cm) und zur Runde schließen, ohne die Maschen zu verdrehen. Rundenbeginn markieren (andersfarbiger Markierer). Der Rundenbeginn liegt später an der Unterseite (Bauch).',
        K + ' Runden 2 re, 2 li stricken (≈ ' + fmt(v.collar) + ' cm).',
      ] },
      { id: 'setup', title: '3. Einteilungsrunde (Rd 1 nach dem Kragen)', steps: [
        'Ab jetzt zählen die Runden neu ab 1. Die Runde wird so eingeteilt (immer einen Markierer zwischen die Teile setzen):',
        'Bauchseite A (' + S + ' M): ' + describe(sCols) + '.',
        'Brustkeil (1 M): 1 re.',
        'Bauchseite B (' + S + ' M): ' + describe(sColsB) + '.',
        'Seitenkeil rechts (1 M): 1 re.',
        'Rücken (' + B + ' M): ' + describe(backBase) + '.',
        'Seitenkeil links (1 M): 1 re.',
        'Zusammen: ' + S + ' + 1 + ' + S + ' + 1 + ' + B + ' + 1 = ' + N + ' M. Alle Teile außer den Keilen heißen ab jetzt „Grundmuster“: in jeder Runde die Maschen stricken, wie sie erscheinen. Die Keil-Maschen werden immer rechts gestrickt.',
      ] },
      { id: 'shoulder', title: '4. Schulter mit Brustkeil und Seitenkeilen (Rd 1–' + Ar + ')', steps: [
        'Zunahme: direkt nach dem Markierer am Keil-Anfang 1 M aus dem Querfaden rechts verschränkt herausstricken, bis vor den Markierer am Keil-Ende stricken, wieder 1 M aus dem Querfaden rechts verschränkt. So wächst ein Keil pro Zunahmerunde um 2 M.',
        'Brustkeil: in den Runden ' + listRounds(n.incW) + ' zunehmen (' + kW + ' ×) → am Ende ' + W + ' M.',
        'Beide Seitenkeile: in den Runden ' + listRounds(n.incG) + ' zunehmen (' + kG + ' ×) → am Ende je ' + L + ' M.',
        'Fischgrät-Feld: ab Runde ' + fs + ' auf dem Rücken (siehe Abschnitt 5). Davor ist der ganze Rücken Grundmuster.',
        'Nach Runde ' + Ar + ': ' + (B + 2 * S + W + 2 * L) + ' M (Bauchseiten ' + S + ' + Brustkeil ' + W + ' + Bauchseite ' + S + ' + Seitenkeil ' + L + ' + Rücken ' + B + ' + Seitenkeil ' + L + ').',
        'Tipp: Der Zähler-Reiter zeigt für jede Runde, ob zugenommen wird.',
      ] },
      { id: 'herring', title: '5. Fischgrät-Feld (Rücken)', steps: [
        'Der Rücken (' + B + ' M) wird ab Runde ' + fs + ' so geteilt: ' + pl + ' M Grundmuster, Markierer, Fischgrät-Feld ' + Pw + ' M, Markierer, ' + pr + ' M Grundmuster.',
        'Das Feld besteht aus ' + strips + ' Streifen zu je ' + STRIP + ' M. Vor, zwischen und nach den Streifen liegt je 1 Trenn-M, die immer rechts gestrickt wird: Trenn-M, Streifen A, Trenn-M, Streifen B, Trenn-M, Streifen A … (abwechselnd A und B, ' + (strips + 1) + ' Trenn-M).',
        ...[1, 3, 5, 7].map(p => 'Musterreihe ' + p + ': Streifen A = ' + describe(stripRow(1, p)) + ' · Streifen B = ' + describe(stripRow(-1, p)) + '.'),
        'Musterreihen 2, 4, 6, 8: alle Maschen stricken, wie sie erscheinen (gilt in Runden und in Rückreihen).',
        'Die 8 Musterreihen immer wiederholen. Das Feld läuft bis Reihe ' + (fe - flat1 + 1) + ' des Rückenteils (Abschnitt 8), danach ist alles Grundmuster.',
        'Die Musterreihe steht im Zähler und im Rundenplan bei jeder Runde dabei. Das Diagramm unten zeigt eine Musterrunde über das ganze Feld.',
      ] },
      { id: 'legs', title: '6. Beinlöcher (Rd ' + legOff + ' und ' + legOn + ')', steps: [
        'Rd ' + legOff + ': Bauchteil (' + S + ' + ' + W + ' + ' + S + ' = ' + P + ' M) im Muster, die ' + L + ' M des rechten Seitenkeils abketten, Rücken (' + B + ' M) im Muster, die ' + L + ' M des linken Seitenkeils abketten. Es bleiben ' + (B + P) + ' M. Alle Markierer bleiben liegen: sie zeigen jetzt Rundenbeginn, Ende Bauchteil, Anfang und Ende Rücken.',
        'Rd ' + legOn + ': die beiden Brustkeil-Markierer beim Darüberstricken entfernen. Bauchteil im Grundmuster (die Brustkeil-M gehen ab jetzt ins Grundmuster über: ' + describe(pCols) + '), über der ersten Lücke ' + X + ' M neu anschlagen (Kabelanschlag oder Schlingenanschlag, beide gehen mitten in der Runde), Rücken im Muster, über der zweiten Lücke ' + X + ' M neu anschlagen. Jetzt ' + C + ' M (≈ ' + cm(C) + ' cm).',
        'Die neuen ' + X + ' M ab der nächsten Runde im Grundmuster: ' + describe(xCols(X)) + '.',
      ] },
      { id: 'body', title: '7. Körper und Leinenloch (bis Rd ' + (flat1 - 1) + ')', steps: [
        'Weiter in Runden: Grundmuster und Fischgrät-Feld wie gehabt, bis einschließlich Rd ' + (flat1 - 1) + ' (≈ ' + fmt(v.legToBellyEnd) + ' cm ab den Beinlöchern).',
        holeFlat ? 'Das Leinenloch kommt erst im Rückenteil, siehe Abschnitt 8.' :
          'Leinenloch in Rd ' + hIdx + ': im Muster bis zum Markierer am Rückenanfang, ' + holeStart + ' Rücken-M im Muster, ' + H + ' M abketten, im Muster zu Ende. Rd ' + (hIdx + 1) + ': über der Lücke ' + H + ' M neu anschlagen. Danach die neuen M im Fischgrät-Muster weiterstricken.',
      ] },
      { id: 'flat', title: '8. Bauchende und Rücken in Reihen', steps: [
        'Reihe 1 (Hinreihe, direkt nach Rd ' + (flat1 - 1) + '): am Rundenbeginn die ' + P + ' M des Bauchteils abketten. Dann über ' + X + ' + ' + B + ' + ' + X + ' = ' + F + ' M im Muster bis zum Rundenende stricken. Wenden.',
        'Ab jetzt in Hin- und Rückreihen. Die erste und letzte M jeder Reihe ist eine Randmasche und wird immer rechts gestrickt.',
        'Rückreihen: alle Maschen stricken, wie sie erscheinen (auch im Fischgrät-Feld). Die Fischgrät-Verschiebung passiert nur in den Hinreihen (ungerade Musterreihen).',
        holeFlat ? 'Leinenloch in Reihe ' + (hIdx - flat1 + 1) + ' (Hinreihe): ' + (holeStart + X) + ' M im Muster, ' + H + ' M abketten, im Muster zu Ende. In der Rückreihe danach über der Lücke ' + H + ' M neu anschlagen.' : 'Das Leinenloch ist schon gemacht.',
        'Gerade weiter bis Reihe ' + (rStart - flat1) + '.',
      ] },
      { id: 'round', title: '9. Rundung hinten (Reihe ' + (rStart - flat1 + 1) + '–' + (T - flat1 + 1) + ')', steps: [
        'Ab Reihe ' + (rStart - flat1 + 1) + ' nur noch Grundmuster. Zu Beginn jeder Reihe Maschen abketten, so wird das Rückenteil rund:',
        rounding.map((o, j) => 'R ' + (rStart - flat1 + 1 + j) + ': ' + (j === rounding.length - 1 ? 'alle ' + o + ' M abketten' : o ? o + ' M abk.' : '–')).join(' · '),
      ] },
      { id: 'finish', title: '10. Fertigstellen', steps: [
        'Beinloch-Blenden: mit dem Nadelspiel rund um jedes Beinloch ' + legPick + ' M aufnehmen (aus dem Abkett-Rand, dem Anschlag-Rand und je 1 M an den Ecken). ' + legRows + ' Runden 2 re, 2 li (≈ ' + LEG_EDGE_CM + ' cm), dann locker im Muster abketten.',
        'Hintere Blende: mit der Rundnadel rund um die ganze hintere Öffnung (Bauch-Abkettkante, Seitenränder, Rundung) ' + rearPick + ' M aufnehmen. An den Seitenrändern etwa 3 M aus 4 Reihen aufnehmen, aus Abkett-Kanten aus jeder M 1 M. ' + rearRows + ' Runden 2 re, 2 li (≈ ' + fmt(BORDER_CM) + ' cm), locker im Muster abketten.',
        'Leinenloch: mit der Häkelnadel 1 Runde feste Maschen um das Loch häkeln, dann 1 Runde Kettmaschen. Das macht den Rand fest.',
        'Alle Fäden auf der Innenseite vernähen.',
        'Den Pulli waschen (Wollwaschgang oder Handwäsche) und liegend trocknen. Dabei das Fischgrät-Feld glatt ziehen.',
        'Optional: ein eigenes Etikett hinten auf den Rücken nähen, wie beim Vorbild.',
      ] },
    ];

    // Chart of the whole herringbone panel, one row per pattern row (index 0 = row 1).
    const chart = [];
    for (let p = 1; p <= 8; p++) chart.push(panelSeq(p));

    /** Stitch layout of one round/row, for the drawings. i <= 0: collar; 1..T: rounds/rows after the collar.
     *  Returns the parts in knitting order: {key, n, off} (off = bound off in this row, not live),
     *  plus cutA/cutB = sts already bound off at the start/end of the flat back by the rounding (after this row)
     *  and hole = {at, n} when the leash hole is bound off in this row. */
    function layout(i) {
      if (i <= 0) return { parts: [{ key: 'collar', n: N }], cutA: 0, cutB: 0 };
      const parts = [];
      let cutA = 0, cutB = 0;
      if (i <= legOff) {
        const w = 1 + 2 * [...incW].filter(x => x <= i).length, g = 1 + 2 * [...incG].filter(x => x <= i).length;
        const off = i === legOff;
        parts.push({ key: 'S', n: S }, { key: 'W', n: w }, { key: 'S', n: S }, { key: 'G', n: g, off }, { key: 'B', n: B }, { key: 'G', n: g, off });
      } else {
        if (i <= flat1) parts.push({ key: 'P', n: P, off: i === flat1 });
        parts.push({ key: 'X', n: X }, { key: 'B', n: B }, { key: 'X', n: X });
        if (i >= rStart) for (let j = 0; j <= i - rStart && j < rounding.length - 1; j++) { if (j % 2) cutB += rounding[j]; else cutA += rounding[j]; }
        if (i === T) { cutA = F; cutB = 0; }
      }
      const hole = i === hIdx ? { at: holeStart, n: H } : null;
      return { parts, cutA, cutB, hole, flat: i >= flat1 };
    }

    return { ok: errors.length === 0, errors, warnings, v, n, sections, plan, chart, layout, total: { collar: N, final: sts } };
  }

  function fmt(x) { return String(x).replace('.', ','); }
  function listRounds(a) { return a.join(', '); }

  return { DEFAULTS, FIELDS, compute, describe, stripRow, symmetricRib, spread };
})();
if (typeof module !== 'undefined') module.exports = Pattern;
