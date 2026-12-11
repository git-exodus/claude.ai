/*
 * Test suite for Klavierherz. Drives the real app page (the one that goes into the APK)
 * in headless Chromium on a landscape phone viewport (780x360).
 * Output: one "PASS ..." / "FAIL ..." line per check, then "ALLE TESTS BESTANDEN" or "FEHLER: <n>".
 * Run through tests/run.sh (it builds the page first). Writes app.png into the current directory.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const URL = 'file://' + path.join(ROOT, 'android/app/src/main/assets/index.html');
const MID = path.join(ROOT, 'songs/herbstliebe.mid');

let fails = 0;
function ok(cond, msg, detail = '') {
  console.log((cond ? 'PASS ' : 'FAIL ') + msg + (detail !== '' ? '  [' + detail + ']' : ''));
  if (!cond) fails++;
}

/** Builds a small single-track MIDI file (format 0) with running status and a note-on velocity 0 as note off. */
function singleTrackMidi() {
  const ev = [
    0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20,           // tempo 500000 us = 120 BPM
    0x00, 0x90, 48, 80,                                 // C3 on (left: below middle C)
    0x00, 64, 80,                                       // E4 on, running status (right)
    0x83, 0x60, 48, 0,                                  // after 480 ticks: C3 off (velocity 0)
    0x00, 64, 0,                                        // E4 off
    0x00, 0x90, 60, 90,                                 // C4 on (middle C -> right)
    0x83, 0x60, 0x80, 60, 0,                            // C4 off
    0x00, 0xff, 0x2f, 0x00,
  ];
  const hdr = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0];
  const trk = [0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, ev.length];
  return Buffer.from(hdr.concat(trk, ev));
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 780, height: 360 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL);
  const kh = (fn, arg) => page.evaluate(fn, arg);

  // --- start-up and version ---
  const version = await kh(() => __kh.VERSION);
  const credit = await page.textContent('#credit');
  const gradle = fs.readFileSync(path.join(ROOT, 'android/app/build.gradle'), 'utf8');
  ok(credit === 'v' + version, 'version in footer matches VERSION', credit + ' / ' + version);
  ok(gradle.includes("versionName '" + version + "'"), 'version in build.gradle matches VERSION');
  ok(await page.textContent('#song option') === 'Herbstliebe', 'built-in song Herbstliebe is listed first');

  // --- Herbstliebe steps ---
  const info = await kh(() => {
    const st = __kh.app.steps;
    const sig = s => s.notes.map(n => n.hand + n.midi).join(',');
    return { n: st.length, first: sig(st[0]), lastBar: st[st.length - 1].bar, bar17: st.findIndex(s => s.bar === 17) };
  });
  ok(info.n === 549, 'Herbstliebe has 549 steps', info.n);
  ok(info.first === 'L30,L42,R57', 'step 1 = left F#1+F#2, right A3', info.first);
  ok(info.lastBar === 155, 'last step is in bar 155 (the final A is tied into bar 156)', info.lastBar);
  ok(await page.textContent('#pos') === 'Takt 1 · Schritt 1 von 549', 'position text at start');
  ok(await page.textContent('#names') === 'Rechts: A3Links: Fis1 Fis2', 'note names of step 1', await page.textContent('#names'));
  ok(await page.isDisabled('#prev'), 'Zurück is disabled on step 1');

  // --- keyboard ---
  const kb = await kh(() => ({ keys: document.querySelectorAll('.key').length, white: document.querySelectorAll('.key.white').length }));
  ok(kb.keys === 88 && kb.white === 52, 'keyboard has 88 keys, 52 white', JSON.stringify(kb));
  ok((await kh(() => __kh.keyClass(57))).includes('on R'), 'A3 struck by right hand (blue)');
  ok((await kh(() => __kh.keyClass(30))).includes('on L'), 'F#1 struck by left hand (green)');

  await page.click('#next');
  ok((await kh(() => __kh.keyClass(61))).includes('on R'), 'step 2: C#4 struck');
  ok((await kh(() => __kh.keyClass(30))).includes('held L'), 'step 2: F#1 still held (lighter)');
  ok(!(await kh(() => __kh.keyClass(57))).includes(' on'), 'step 2: A3 no longer marked');
  ok(await page.textContent('#pos') === 'Takt 1 · Schritt 2 von 549', 'Weiter moves to step 2');
  await page.click('#prev');
  ok(await page.textContent('#pos') === 'Takt 1 · Schritt 1 von 549', 'Zurück moves back to step 1');

  // A tied over two bars: in bar 4 (first note C#4 on beat 2) the left hand A1/A2 is held.
  const bar4 = await kh(() => {
    const i = __kh.app.steps.findIndex(s => s.bar === 4);
    __kh.app.go(i);
    return { i, cls: __kh.keyClass(33), held: __kh.app.steps[i].held.map(n => n.midi).sort().join(',') };
  });
  ok(bar4.cls.includes('held L') && bar4.held === '33,45', 'bar 4: tied A1+A2 shown as held', JSON.stringify(bar4));

  // Key proportions: white key length = 5 x width at every zoom.
  const prop = async () => kh(() => { const k = document.querySelector('.key.white').getBoundingClientRect(); return k.height / k.width; });
  const r1 = await prop();
  ok(Math.abs(r1 - 5) < 0.3, 'key proportions at 1x (length:width = 5)', r1.toFixed(2));
  await page.click('#zoom-in');
  const r2 = await prop();
  ok(Math.abs(r2 - 5) < 0.3, 'key proportions at 2x', r2.toFixed(2));
  await page.click('#zoom-in');
  const z3 = await kh(() => ({ w: document.getElementById('kbd').offsetWidth, v: document.getElementById('kbd-scroll').clientWidth }));
  ok(Math.abs(z3.w / z3.v - 3) < 0.01, 'zoom 3x makes the keyboard 3 times as wide', JSON.stringify(z3));
  ok(await page.isDisabled('#zoom-in') && await page.textContent('#zoom-val') === '3×', 'zoom stops at 3x');
  ok(await kh(() => { const k = document.querySelector('.key.white').getBoundingClientRect(); return k.height <= document.getElementById('kbd-scroll').clientHeight; }),
    'at 3x the keyboard fits the height');

  // Follow: jump to bar 99 (high A6/E6/C#6) at 3x, the struck key must be scrolled into view.
  await kh(() => __kh.app.go(__kh.app.steps.findIndex(s => s.bar === 99)));
  await page.waitForTimeout(900);
  const vis = await kh(() => {
    const s = document.getElementById('kbd-scroll'), k = __kh.keyboard.keys.get(93);
    return k.offsetLeft >= s.scrollLeft && k.offsetLeft + k.offsetWidth <= s.scrollLeft + s.clientWidth;
  });
  ok(vis, 'zoomed in: keyboard follows to the struck key A6');
  await page.click('#zoom-out'); await page.click('#zoom-out');
  ok(await page.textContent('#zoom-val') === '1×' && await page.isDisabled('#zoom-out'), 'zoom back to 1x');

  // --- auto play and speed ---
  await kh(() => __kh.app.go(0));
  await page.fill('#speed', '150');
  await page.dispatchEvent('#speed', 'input');
  ok(await page.textContent('#speed-val') === '150 %', 'speed shows 150 %');
  await page.click('#play');
  ok(await page.textContent('#play') === '⏸ Stopp', 'Start turns into Stopp');
  await page.waitForTimeout(1500);
  const cur = await kh(() => __kh.app.cur);
  // Bar 1 is six eighths of 0.3 s; at 150 % 0.2 s each -> about 7 steps in 1.5 s.
  ok(cur >= 5 && cur <= 9, 'auto play advances in time at 150 %', cur);
  await page.click('#play');
  const stopped = await kh(() => __kh.app.cur);
  await page.waitForTimeout(500);
  ok(await kh(() => __kh.app.cur) === stopped && await page.textContent('#play') === '▶ Start', 'Stopp halts auto play');
  await page.click('#next');
  ok(await kh(() => __kh.app.cur) === stopped + 1, 'Weiter works after auto play');
  await page.click('#sound');
  ok(await page.textContent('#sound') === '🔇 Ton aus', 'sound can be switched off');
  await page.click('#sound');

  // --- MIDI reading ---
  const single = await kh(b64 => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const song = __kh.songFromMidi(__kh.parseMidi(bytes), 'x');
    const steps = __kh.buildSteps(song);
    return { notes: song.notes.map(n => n.hand + n.midi + '@' + n.sec.toFixed(2) + '-' + n.endSec.toFixed(2)).join(' '), steps: steps.length };
  }, singleTrackMidi().toString('base64'));
  ok(single.notes === 'L48@0.00-0.50 R64@0.00-0.50 R60@0.50-1.00', 'single track: split at middle C, running status, velocity-0 off, tempo', single.notes);
  ok(single.steps === 2, 'single track: two steps', single.steps);
  const bad = await kh(() => { try { __kh.parseMidi(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])); return 'no error'; } catch (e) { return e.message; } });
  ok(bad === 'Das ist keine MIDI-Datei.', 'non-MIDI data gives a German error', bad);

  // --- import ---
  await page.setInputFiles('#file', { name: 'Mein Stück.mid', mimeType: 'audio/midi', buffer: fs.readFileSync(MID) });
  await page.waitForTimeout(300);
  const opts = async () => page.$$eval('#song option', o => o.map(x => x.textContent));
  ok(JSON.stringify(await opts()) === '["Herbstliebe","Mein Stück"]', 'imported song appears in the list', JSON.stringify(await opts()));
  ok(await page.$eval('#song', s => s.selectedOptions[0].textContent) === 'Mein Stück', 'imported song is opened');
  ok(await page.textContent('#pos') === 'Takt 1 · Schritt 1 von 549', 'imported song has its steps');
  ok((await page.textContent('#msg')).includes('geladen'), 'import shows a message');
  await page.setInputFiles('#file', { name: 'Mein Stück.mid', mimeType: 'audio/midi', buffer: fs.readFileSync(MID) });
  await page.waitForTimeout(300);
  ok((await opts())[2] === 'Mein Stück (2)', 'same name again gets "(2)"', (await opts())[2]);
  await page.setInputFiles('#file', { name: 'kaputt.mid', mimeType: 'audio/midi', buffer: Buffer.from('hallo welt, keine midi') });
  await page.waitForTimeout(300);
  ok((await opts()).length === 3, 'broken file is not added');
  ok((await page.textContent('#msg')).startsWith('Laden fehlgeschlagen'), 'broken file shows an error message', await page.textContent('#msg'));

  await page.reload();
  ok(JSON.stringify(await opts()) === '["Herbstliebe","Mein Stück","Mein Stück (2)"]', 'imported songs are kept after restart');
  await page.selectOption('#song', '1');
  ok(await page.textContent('#pos') === 'Takt 1 · Schritt 1 von 549', 'kept song opens after restart');

  await page.selectOption('#song', '0');
  await page.click('#next'); await page.click('#next'); await page.click('#next');
  await page.screenshot({ path: 'app.png' });
  ok(errors.length === 0, 'no script errors', errors.join(' | '));

  await browser.close();
  console.log(fails ? 'FEHLER: ' + fails : 'ALLE TESTS BESTANDEN');
})().catch(e => { console.log('FAIL crashed: ' + e.message); console.log('FEHLER: crash'); process.exit(1); });
