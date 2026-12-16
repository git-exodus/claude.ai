/* Checks the pattern engine: every stitch count must add up, for the default size and a grid of
 * other dog sizes and gauges. Run: node tests/test-pattern.js  (exit code 1 on failure) */
'use strict';
const path = require('path');
const Pattern = require(path.join(__dirname, '..', 'src', 'pattern.js'));
const Draw = require(path.join(__dirname, '..', 'src', 'draw.js'));

let checks = 0, fails = 0;
function ok(cond, msg) { checks++; if (!cond) { fails++; if (fails <= 40) console.log('FAIL: ' + msg); } }

/** Counts the stitches in a text like "(3 re, 1 li) × 4, 2 re". */
function countText(t) {
  let total = 0;
  const re = /\(([^)]*)\) × (\d+)|(\d+) (re|li)/g;
  let m;
  while ((m = re.exec(t))) {
    if (m[1]) total += countText(m[1]) * Number(m[2]);
    else total += Number(m[3]);
  }
  return total;
}
const stepOf = (r, id, start) => r.sections.find(s => s.id === id).steps.find(t => t.startsWith(start));
const seqText = t => t.slice(t.indexOf('): ') + 3).replace(/\.$/, '');

function checkPattern(input, tag) {
  const r = Pattern.compute(input);
  const n = r.n;
  ok(r.ok, tag + ': errors ' + r.errors.join(' | '));
  if (!r.ok) return r;

  // --- basic geometry ---
  ok(n.N % 4 === 0, tag + ': collar multiple of 4');
  ok(n.P === 2 * n.S + n.W, tag + ': belly = sides + wedge');
  ok(n.W % 2 === 1 && n.L % 2 === 1, tag + ': wedge and gusset odd');
  ok(n.N === n.B + 2 * n.S + 3, tag + ': neck split');
  ok(n.C === n.B + n.P + 2 * n.X && n.F === n.B + 2 * n.X, tag + ': body counts');
  ok(Math.abs(n.C / (r.v.stitches10 / 10) - r.v.chest) < 0.6, tag + ': chest within 0.6 cm (' + n.C + ' M)');
  ok(n.pl >= 2 && n.pr >= 2 && n.pl + n.Pw + n.pr === n.B, tag + ': panel fits the back');
  ok(n.strips % 2 === 0 && n.Pw === n.strips * 9 + 1, tag + ': panel strips');
  ok(n.legPick % 4 === 0 && n.rearPick % 4 === 0, tag + ': pick-ups multiple of 4');

  // --- increases ---
  ok(n.incW.length === n.kW && new Set(n.incW).size === n.kW, tag + ': wedge increase rounds distinct');
  ok(n.incG.length === n.kG && new Set(n.incG).size === n.kG, tag + ': gusset increase rounds distinct');
  ok([...n.incW, ...n.incG].every(x => x >= 1 && x <= n.Ar), tag + ': increases inside the shoulder');

  // --- plan: stitch counts round by round ---
  const body = r.plan.filter(p => p.idx);
  ok(body.length === n.T && body[0].idx === 1 && body[body.length - 1].idx === n.T, tag + ': plan covers every row');
  ok(r.plan.filter(p => !p.idx).length === n.K, tag + ': collar rounds');
  let sts = n.N, gw = 1, gg = 1;
  for (const p of body) {
    const i = p.idx;
    let exp = sts;
    if (i <= n.Ar) { if (n.incW.includes(i)) gw += 2; if (n.incG.includes(i)) gg += 2; exp = n.B + 2 * n.S + gw + 2 * gg; }
    else if (i === n.legOff) exp = n.B + n.P;
    else if (i === n.legOn) exp = n.C;
    else if (i === n.flat1) exp = n.F;
    else if (i >= n.rStart) exp = sts - n.rounding[i - n.rStart];
    if (i === n.hIdx) exp -= n.H;
    if (i === n.hIdx + 1) exp += n.H;
    ok(p.sts === exp, tag + ': row ' + i + ' has ' + p.sts + ' M, expected ' + exp);
    sts = exp;
  }
  ok(sts === 0, tag + ': everything bound off at the end');
  ok(gw === n.W && gg === n.L, tag + ': gussets reach their width');
  ok(n.rounding.reduce((a, b) => a + b, 0) === n.F, tag + ': rounding binds off all flat sts');
  ok(n.rounding.length === n.Er + 1 && n.Er % 2 === 0, tag + ': rounding rows in pairs + last row');
  // both sides lose the same number of stitches before the last row
  const sideA = n.rounding.slice(0, -1).filter((_, j) => j % 2 === 0).reduce((a, b) => a + b, 0);
  const sideB = n.rounding.slice(0, -1).filter((_, j) => j % 2 === 1).reduce((a, b) => a + b, 0);
  ok(sideA === sideB, tag + ': rounding symmetric (' + sideA + '/' + sideB + ')');
  ok(n.rounding[n.rounding.length - 1] >= 4, tag + ': last row keeps at least 4 sts');

  // --- herringbone panel ---
  ok(n.fs >= 1 && n.fs < n.fe, tag + ': panel has rows');
  for (const p of body) if (p.flat && p.idx <= n.fe) {
    const fr = p.idx - n.flat1 + 1, prow = ((p.idx - n.fs) % 8 + 8) % 8 + 1;
    ok((fr % 2 === 1) === (prow % 2 === 1), tag + ': shift rows are right-side rows (row ' + fr + ')');
  }
  ok(body.filter(p => p.idx >= n.fs && p.idx <= n.fe).every(p => /Fischgrät-Musterreihe [1-8]/.test(p.label)), tag + ': panel rows labelled');
  ok(body.filter(p => p.idx < n.fs || p.idx > n.fe).every(p => !/Fischgrät/.test(p.label)), tag + ': no label outside the panel');

  // --- leash hole ---
  ok(n.holeStart >= n.pl && n.holeStart + n.H <= n.pl + n.Pw, tag + ': hole inside the panel');
  ok(Math.abs((n.holeStart + n.H / 2) - n.B / 2) <= 1, tag + ': hole centred');
  ok(![n.legOff, n.legOn, n.flat1].includes(n.hIdx) && ![n.legOff, n.legOn, n.flat1].includes(n.hIdx + 1), tag + ': hole away from special rows');
  ok(n.hIdx + 1 < n.rStart, tag + ': hole before the rounding');
  if (n.holeFlat) ok((n.hIdx - n.flat1) % 2 === 0, tag + ': flat hole on a right-side row');

  // --- written texts add up ---
  ok(countText(seqText(stepOf(r, 'setup', 'Bauchseite A'))) === n.S, tag + ': text belly side A');
  ok(countText(seqText(stepOf(r, 'setup', 'Bauchseite B'))) === n.S, tag + ': text belly side B');
  ok(countText(seqText(stepOf(r, 'setup', 'Rücken'))) === n.B, tag + ': text back = ' + n.B);
  const legs = stepOf(r, 'legs', 'Rd ' + n.legOn);
  ok(countText(legs.slice(legs.indexOf('Grundmuster über: ') + 18, legs.indexOf('), über der ersten'))) === n.P, tag + ': text belly panel');
  ok(countText(seqText(stepOf(r, 'legs', 'Die neuen'))) === n.X, tag + ': text cast-on part');
  for (const t of r.sections.find(s => s.id === 'herring').steps.filter(t => t.startsWith('Musterreihe '))) {
    const [a, b] = t.split(' · ');
    ok(countText(a.split(' = ')[1]) === 8 && countText(b.split(' = ')[1]) === 8, tag + ': strip texts have 8 M');
  }
  // chart: each strip moves by one stitch every two rows, A and B in opposite directions
  for (let p = 0; p < 8; p += 2) {
    ok(r.chart[p].join('') === r.chart[p + 1].join(''), tag + ': even rows repeat odd rows');
    const a = r.chart[p].slice(1, 9).join(''), a2 = r.chart[(p + 2) % 8].slice(1, 9).join('');
    const b = r.chart[p].slice(10, 18).join(''), b2 = r.chart[(p + 2) % 8].slice(10, 18).join('');
    ok(a2 === (a + a).slice(7, 15) && b2 === (b + b).slice(1, 9), tag + ': diagonal shift A/B');
  }
  ok(r.chart.every(row => row.length === n.Pw), tag + ': chart width');

  // --- drawing layout matches the plan ---
  for (const p of body) {
    const l = r.layout(p.idx);
    const live = l.parts.filter(x => !x.off).reduce((a, x) => a + x.n, 0) - l.cutA - l.cutB - (l.hole ? l.hole.n : 0);
    ok(live === p.sts, tag + ': layout row ' + p.idx + ' has ' + live + ' M, plan ' + p.sts);
  }
  ok(r.layout(0).parts[0].n === n.N, tag + ': layout collar');

  // --- drawings: no negative sizes, no NaN, for every round ---
  const svgs = [Draw.schematic(r), Draw.map(r, 1), Draw.map(r, n.T, { small: true }), Draw.rounding(r), Draw.chart(r, 3)];
  for (let i = 0; i <= n.T; i++) svgs.push(Draw.band(r, i));
  const badSvg = svgs.findIndex(t => /NaN|undefined|Infinity|(width|height|rx|ry|r)="-/.test(t));
  ok(badSvg < 0, tag + ': drawing ' + badSvg + ' is broken');

  // --- no broken text ---
  const all = JSON.stringify(r.sections) + JSON.stringify(r.plan);
  ok(!/undefined|NaN|null|Infinity/.test(all), tag + ': clean texts');
  return r;
}

// 1) Defaults (estimated from the photos)
const def = checkPattern({}, 'default');
console.log('default: ' + JSON.stringify({ N: def.n.N, C: def.n.C, B: def.n.B, rows: def.n.T, collar: def.n.K, grams: def.n.grams }));

// 2) A grid of dog sizes and gauges
let sizes = 0;
for (const g of [[20, 28], [24, 32], [28, 38], [32, 44]])
  for (const neck of [20, 26, 30, 36, 44])
    for (const ratio of [1.4, 1.6, 1.8]) {
      const chest = Math.round(neck * ratio);
      const back = Math.round(chest * 0.8);
      const input = { stitches10: g[0], rows10: g[1], neck, chest, back, collar: Math.round(neck * 0.4),
        neckToLeg: Math.round(back * 0.3), chestWidth: Math.round(chest * 0.21), legHole: Math.round(chest * 0.14 * 2) / 2,
        legToBellyEnd: Math.round(back * 0.24) };
      checkPattern(input, 'g' + g[0] + ' neck' + neck + ' chest' + chest);
      sizes++;
    }
// 3) Decimal comma input from the form
checkPattern({ neck: '30,5', chest: '47,5' }, 'comma');
// 4) Nonsense input gives errors, no crash
const bad = Pattern.compute({ neck: 'abc', chest: 500 });
ok(bad.errors.length >= 2, 'nonsense input is reported');
const tight = Pattern.compute({ neck: 40, chest: 30 });
ok(!tight.ok, 'chest smaller than neck is reported');

// 5) Text compression
ok(Pattern.describe(['k', 'k', 'k', 'p', 'k', 'k', 'k', 'p', 'k']) === '(3 re, 1 li) × 2, 1 re', 'describe');

console.log(sizes + ' sizes + specials, ' + checks + ' checks, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
