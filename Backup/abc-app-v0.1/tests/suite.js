/*
 * Test suite for ABC-Finger. Drives the real app page in headless Chromium.
 *
 *   - Loads the page that goes into the APK (android/app/src/main/assets/index.html),
 *     so build.py must have run first; tests/run.sh does that.
 *   - Talks to the app through window.__abc (src/js/99-debug.js) and uses real
 *     mouse/pointer input for tracing and buttons.
 *   - Prints one line per check, "PASS …" or "FAIL …", then
 *     "ALLE TESTS BESTANDEN" or "FEHLER: <n>".
 *   - Screenshots go into the current directory: run it from a scratch folder.
 */
const path = require('path');
const { chromium } = require('playwright');

const URL = 'file://' + path.resolve(__dirname, '../android/app/src/main/assets/index.html');
let fails = 0;
function ok(cond, msg, detail = '') {
  console.log((cond ? 'PASS ' : 'FAIL ') + msg + (detail !== '' ? '  [' + detail + ']' : ''));
  if (!cond) fails++;
}

/** Traces the open letter with the mouse along every stroke. `every` = use every n-th checkpoint. */
async function traceLetter(page, every = 2) {
  const box = await page.locator('#trace-canvas').boundingBox();
  const strokes = await page.evaluate(() => __abc.strokesPx());
  for (const st of strokes) {
    const pts = st.filter((_, i) => i % every === 0 || i === st.length - 1);
    await page.mouse.move(box.x + pts[0][0], box.y + pts[0][1]);
    await page.mouse.down();
    for (const [x, y] of pts.slice(1)) await page.mouse.move(box.x + x, box.y + y);
    await page.mouse.up();
  }
}

async function setSettings(page, s) {
  await page.evaluate(s => { for (const k in s) __abc.changeSetting(k, s[k]); }, s);
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL);
  await page.waitForTimeout(200);

  /* ---------- start and data ---------- */
  ok(await page.isVisible('#home') && await page.isVisible('#go-trace') && await page.isVisible('#go-gap'), 'home screen with two cards');
  await page.screenshot({ path: 'home.png' });

  const data = await page.evaluate(() => {
    const W = __abc.WORDS;
    const names = W.map(w => w[0]);
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    return {
      count: W.length, unique: new Set(names).size,
      noEmoji: W.filter(w => !w[1]).map(w => w[0]),
      uncovered: letters.filter(l => !names.some(n => n.toUpperCase().includes(l))),
      noWordFor: Object.keys(__abc.LETTER_WORD).filter(k => !names.includes(__abc.LETTER_WORD[k].word)),
    };
  });
  ok(data.count === 100 && data.unique === 100, '100 different words', data.count + '/' + data.unique);
  ok(data.noEmoji.length === 0, 'every word has a picture', data.noEmoji.join(','));
  ok(data.uncovered.length === 0, 'every letter A–Z appears in some word', data.uncovered.join(','));
  ok(data.noWordFor.length === 0, 'every tracing word is in the word list', data.noWordFor.join(','));

  const glyphErrors = await page.evaluate(() => {
    const bad = [];
    for (const upper of [true, false]) {
      __abc.changeSetting('upper', upper);
      for (const w of __abc.WORDS) { try { __abc.glyphOf(__abc.spellWord(w[0])); } catch (e) { bad.push(w[0]); } }
      for (const s of ['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z','Ä','Ö','Ü','ß','Au','Ei','Eu','Sch','Ch']) {
        try { __abc.glyphOf(__abc.spell(s)); } catch (e) { bad.push(s); }
      }
    }
    __abc.changeSetting('upper', true);
    return bad;
  });
  ok(glyphErrors.length === 0, 'shapes exist for all letters and words in both modes', glyphErrors.join(','));

  const spelling = await page.evaluate(() => {
    const r = {};
    __abc.changeSetting('upper', true); r.up = __abc.spellWord('Fuß') + ' ' + __abc.spell('Sch');
    __abc.changeSetting('upper', false); r.low = __abc.spellWord('Maus') + ' ' + __abc.spell('Sch') + ' ' + __abc.spell('Sch', true);
    __abc.changeSetting('upper', true);
    return r;
  });
  ok(spelling.up === 'FUß SCH', 'capital mode keeps ß and writes SCH', spelling.up);
  ok(spelling.low === 'Maus sch Sch', 'small mode: nouns capitalised, symbols small', spelling.low);

  /* ---------- switches and letter overview ---------- */
  const counts = [];
  for (const [umlaut, digraph, want] of [[false, false, 26], [true, false, 30], [false, true, 31], [true, true, 35]]) {
    await setSettings(page, { umlaut, digraph });
    await page.evaluate(() => __abc.openLetters());
    const tiles = await page.locator('#letter-grid .tile').count();
    counts.push(tiles);
    ok(tiles === want, `letter overview shows ${want} letters (Umlaute ${umlaut ? 'an' : 'aus'}, Doppellaute ${digraph ? 'an' : 'aus'})`, tiles);
  }
  await page.screenshot({ path: 'letters-all.png' });

  const tokens = await page.evaluate(() => {
    __abc.changeSetting('digraph', true);
    const on = __abc.tokenize('Schaf').map(u => u.text).join('|') + ' ' + __abc.tokenize('Feuer').map(u => u.text).join('|');
    __abc.changeSetting('digraph', false);
    const off = __abc.tokenize('Schaf').map(u => u.text).join('|');
    return { on, off };
  });
  ok(tokens.on === 'Sch|a|f F|eu|e|r', 'Doppellaute on: Sch and eu are one piece', tokens.on);
  ok(tokens.off === 'S|c|h|a|f', 'Doppellaute off: single letters', tokens.off);

  /* ---------- tracing ---------- */
  await setSettings(page, { umlaut: true, digraph: true });
  for (const upper of [true, false]) {
    await setSettings(page, { upper });
    const symbols = await page.evaluate(() => __abc.activeSymbols());
    const notDone = [];
    for (let i = 0; i < symbols.length; i++) {
      await page.evaluate(i => __abc.openTrace(i), i);
      await traceLetter(page);
      if (!(await page.evaluate(() => __abc.trace.done))) notDone.push(symbols[i]);
    }
    ok(notDone.length === 0, `all ${symbols.length} letters can be traced along their strokes (${upper ? 'ABC' : 'abc'})`, notDone.join(','));
  }
  await setSettings(page, { upper: true });
  const traced = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('abc-finger-v1')).traced).length);
  // ß looks the same in both modes, so it is stored once: 35 + 34.
  ok(traced === 69, 'traced letters are saved for both modes (35 + 34, ß once)', traced);
  await page.evaluate(() => __abc.openLetters());
  ok(await page.locator('#letter-grid .tile-star').count() === 35, 'finished letters show a star in the overview');

  // Phrase after finishing.
  await page.evaluate(() => __abc.openTrace(0));
  await traceLetter(page);
  await page.waitForTimeout(700);
  ok(await page.evaluate(() => __abc.spoken()) === 'A wie Apfel', 'speech after A: "A wie Apfel"', await page.evaluate(() => __abc.spoken()));
  await page.screenshot({ path: 'trace-done.png' });
  await page.evaluate(() => __abc.openTrace(23));
  await traceLetter(page);
  await page.waitForTimeout(700);
  ok(await page.evaluate(() => __abc.spoken()) === 'X, wie in Taxi', 'speech after X: "X, wie in Taxi"', await page.evaluate(() => __abc.spoken()));

  // Scribbling must not finish a letter.
  const box = await page.locator('#trace-canvas').boundingBox();
  await page.evaluate(() => __abc.openTrace(14)); // O
  await page.mouse.move(box.x + 10, box.y + 10); await page.mouse.down();
  for (let k = 0; k < 60; k++) await page.mouse.move(box.x + (k % 2 ? box.width - 10 : 10), box.y + 10 + k * (box.height - 20) / 60);
  await page.mouse.up();
  ok(!(await page.evaluate(() => __abc.trace.started || __abc.trace.done)), 'zigzag scribble over the canvas does nothing');

  // Shortcut: touch the start of O, then jump straight to its end -> not finished.
  let pts = await page.evaluate(() => __abc.strokesPx()[0]);
  await page.mouse.move(box.x + pts[0][0], box.y + pts[0][1]); await page.mouse.down();
  await page.mouse.move(box.x + pts[pts.length - 1][0], box.y + pts[pts.length - 1][1]); await page.mouse.up();
  ok(!(await page.evaluate(() => __abc.trace.done)), 'O cannot be closed by a shortcut');

  // Lifting the finger in the middle keeps the progress.
  await page.evaluate(() => __abc.openTrace(14));
  pts = await page.evaluate(() => __abc.strokesPx()[0]);
  const half = Math.floor(pts.length / 2);
  await page.mouse.move(box.x + pts[0][0], box.y + pts[0][1]); await page.mouse.down();
  for (const [x, y] of pts.slice(1, half)) await page.mouse.move(box.x + x, box.y + y);
  await page.mouse.up();
  const mid = await page.evaluate(() => __abc.trace.pos);
  await page.mouse.move(box.x + pts[half - 1][0], box.y + pts[half - 1][1]); await page.mouse.down();
  for (const [x, y] of pts.slice(half)) await page.mouse.move(box.x + x, box.y + y);
  await page.mouse.up();
  ok(mid > 10 && await page.evaluate(() => __abc.trace.done), 'lifting the finger halfway keeps the progress', mid);

  // Wrong stroke order: starting at stroke 2 of A does nothing.
  await page.evaluate(() => __abc.openTrace(0));
  const s2 = await page.evaluate(() => __abc.strokesPx()[1]);
  await page.mouse.move(box.x + s2[0][0] + 60, box.y + s2[0][1] + 80); await page.mouse.down();
  await page.mouse.move(box.x + s2[s2.length - 1][0], box.y + s2[s2.length - 1][1]); await page.mouse.up();
  ok(await page.evaluate(() => __abc.trace.stroke === 0 && __abc.trace.pos === 0), 'a stroke only starts at its numbered start dot');

  // Dots of ä: tapped one after the other.
  await setSettings(page, { upper: false });
  await page.evaluate(() => __abc.openTrace(26)); // ä
  ok(await page.evaluate(() => __abc.trace.text) === 'ä', 'small mode traces ä');
  await traceLetter(page);
  ok(await page.evaluate(() => __abc.trace.done), 'ä with both dots tapped is finished');
  await page.evaluate(() => __abc.openTrace(1));
  await page.waitForTimeout(100);
  await page.screenshot({ path: 'trace-b.png' });
  await setSettings(page, { upper: true });

  // Buttons: next, previous, again.
  await page.evaluate(() => __abc.openTrace(0));
  await page.click('#tr-next');
  ok(await page.evaluate(() => __abc.trace.text) === 'B', 'next button goes to B');
  await page.click('#tr-prev'); await page.click('#tr-prev');
  ok(await page.evaluate(() => __abc.trace.symbol) === 'Ch', 'previous from A wraps to the last letter', await page.evaluate(() => __abc.trace.symbol));
  await traceLetter(page);
  await page.click('#tr-again');
  ok(await page.evaluate(() => !__abc.trace.done && __abc.trace.stroke === 0), 'again button clears the letter');

  /* ---------- gap game ---------- */
  await page.evaluate(() => __abc.openGap());
  const rounds = await page.evaluate(() => {
    const problems = [];
    const combos = [[true, false, false], [false, false, false], [true, true, false], [true, false, true], [false, true, true]];
    for (const [upper, umlaut, digraph] of combos) {
      __abc.changeSetting('upper', upper); __abc.changeSetting('umlaut', umlaut); __abc.changeSetting('digraph', digraph);
      for (let r = 0; r < 300; r++) {
        __abc.newGapRound();
        const g = __abc.gap;
        const tag = `${g.word}/${g.answer}/${g.options.join(',')}`;
        if (!g.options.includes(g.answer)) problems.push('no answer ' + tag);
        if (new Set(g.options.map(o => o.toLowerCase())).size !== 3) problems.push('double ' + tag);
        if (!umlaut && /[äöüß]/i.test(g.answer)) problems.push('umlaut ' + tag);
        if (!digraph && g.answer.length > 1) problems.push('digraph ' + tag);
        if (upper && g.options.some(o => o !== o.toUpperCase().replace('SS', 'ß'))) problems.push('case ' + tag);
        if (!upper && g.index > 0 && g.options.some(o => o !== o.toLowerCase())) problems.push('case ' + tag);
      }
    }
    __abc.changeSetting('upper', true); __abc.changeSetting('umlaut', false); __abc.changeSetting('digraph', false);
    return problems;
  });
  ok(rounds.length === 0, '1500 random rounds: answer offered, 3 different choices, switches and case respected', rounds.slice(0, 5).join(' ; '));

  const seen = await page.evaluate(() => {
    const words = new Set();
    for (let r = 0; r < 20; r++) { __abc.newGapRound(); words.add(__abc.gap.word); }
    return words.size;
  });
  ok(seen === 20, 'no word repeats within 20 rounds', seen);

  const digraphSeen = await page.evaluate(() => {
    __abc.changeSetting('digraph', true);
    let n = 0;
    for (let r = 0; r < 300; r++) { __abc.newGapRound('Schaf'); if (__abc.gap.answer === 'SCH') n++; }
    __abc.changeSetting('digraph', false);
    return n;
  });
  ok(digraphSeen > 50, 'with Doppellaute on, SCH can be the missing piece in SCHAF', digraphSeen);

  await page.evaluate(() => __abc.newGapRound('Maus'));
  await page.waitForTimeout(100);
  await page.screenshot({ path: 'gap.png' });
  const g = await page.evaluate(() => ({ options: __abc.gap.options, answer: __abc.gap.answer, stars: __abc.DB.stars }));
  const wrongIdx = g.options.findIndex(o => o !== g.answer);
  await page.click('#opt-' + wrongIdx);
  ok(await page.evaluate(i => document.getElementById('opt-' + i).disabled, wrongIdx) &&
     await page.evaluate(() => __abc.DB.stars) === g.stars && !(await page.evaluate(() => __abc.gap.solved)),
     'wrong choice greys out, no star, round goes on');
  await page.click('#opt-' + g.options.indexOf(g.answer));
  ok(await page.evaluate(() => __abc.gap.solved) && await page.evaluate(() => __abc.DB.stars) === g.stars + 1, 'right choice solves the round and gives a star');
  ok(await page.evaluate(() => __abc.spoken()) === 'Super! Maus', 'speech after the right choice', await page.evaluate(() => __abc.spoken()));
  ok(await page.locator('#gap-word .gapbox').count() === 0, 'the gap is filled after solving');
  await page.screenshot({ path: 'gap-solved.png' });
  await page.waitForTimeout(2600);
  ok(await page.evaluate(() => !__abc.gap.solved && __abc.gap.word !== 'MAUS'), 'next round starts by itself');

  /* ---------- settings and back button ---------- */
  await page.evaluate(() => __abc.goHome());
  const gear = await page.locator('#gear').boundingBox();
  await page.mouse.move(gear.x + 20, gear.y + 20);
  await page.mouse.down(); await page.waitForTimeout(300); await page.mouse.up();
  ok(await page.isHidden('#settings'), 'a short tap on the gear does not open the parent settings');
  await page.mouse.down(); await page.waitForTimeout(1400); await page.mouse.up();
  ok(await page.isVisible('#settings'), 'holding the gear opens the parent settings');
  await page.screenshot({ path: 'settings.png' });
  await page.click('#set-lower');
  await page.click('label:has(#set-umlaut)');
  await page.click('label:has(#set-sound)');
  await page.click('#set-close');
  await page.goto(URL);
  await page.waitForTimeout(200);
  const st = await page.evaluate(() => __abc.DB.settings);
  ok(!st.upper && st.umlaut && !st.digraph && !st.sound, 'settings are saved and survive a restart', JSON.stringify(st));
  await page.screenshot({ path: 'home-small.png' });
  // The home title must be "abc" in small mode (it once showed "aBC").
  const titlePaths = await page.evaluate(() => document.querySelectorAll('#home-title path').length);
  const smallPaths = await page.evaluate(() => ['a', 'b', 'c'].reduce((n, c) => n + __abc.glyphOf(c).strokes.length, 0));
  ok(titlePaths === smallPaths, 'home title is drawn in small letters in small mode', titlePaths + '/' + smallPaths);
  await setSettings(page, { upper: true, umlaut: false, sound: true });

  const back = await page.evaluate(() => {
    const r = [];
    __abc.openTrace(3);
    r.push(window.__back(), __abc.screen());
    r.push(window.__back(), __abc.screen());
    r.push(window.__back());
    __abc.openGap(); r.push(window.__back(), __abc.screen());
    __abc.openSettings(); r.push(window.__back(), document.getElementById('settings').hidden);
    return r.join(',');
  });
  ok(back === 'true,letters,true,home,false,true,home,true,true', 'back button: trace -> letters -> home -> exit; gap -> home; closes settings', back);

  ok(errors.length === 0, 'no script errors', errors.join(' | '));
  await browser.close();
  console.log(fails ? 'FEHLER: ' + fails : 'ALLE TESTS BESTANDEN');
  process.exit(fails ? 1 : 0);
})();
