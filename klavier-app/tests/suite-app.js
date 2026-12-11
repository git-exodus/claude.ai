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
const FIX = path.join(__dirname, 'fixtures');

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

/** Format-0 MIDI, one track using 3 channels: C3 on channel 1, C5 on channel 2, a drum on channel 10. */
function channelsMidi() {
  const ev = [
    0x00, 0xff, 0x03, 0x05, 0x41, 0x6c, 0x6c, 0x65, 0x73,   // track name "Alles"
    0x00, 0x90, 48, 80, 0x00, 0x91, 72, 80, 0x00, 0x99, 36, 100,
    0x83, 0x60, 0x80, 48, 0, 0x00, 0x81, 72, 0, 0x00, 0x89, 36, 0,
    0x00, 0xff, 0x2f, 0x00,
  ];
  const hdr = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0];
  return Buffer.from(hdr.concat([0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, ev.length], ev));
}

/** MIDI where the first note's "off" comes before its "on" at the same tick (zero length), then a normal note at 960, track ends at 4800. */
function hangingMidi() {
  const ev = [0x00, 0x80, 60, 0, 0x00, 0x90, 60, 80, 0x87, 0x40, 0x90, 62, 80, 0x83, 0x60, 0x80, 62, 0, 0xa5, 0x00, 0xff, 0x2f, 0x00];
  const hdr = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0];
  return Buffer.from(hdr.concat([0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, ev.length], ev));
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

  // "^" marks below the keyboard: the keys of the NEXT step, in the hand's color.
  const marks = async () => page.$$eval('#marks .mark', m => m.map(x => x.className.split(' ')[1] + x.dataset.midi).join(' '));
  ok(await marks() === 'R61', 'step 1: "^" under C#4 (next step, right hand)', await marks());
  await kh(() => __kh.app.go(__kh.app.steps.map(s => s.bar).lastIndexOf(4)));       // last step of bar 4; next: bar 5 = F#1+F#2 left, A3 right
  ok(await marks() === 'L30 L42 R57', 'before bar 5: "^" under F#1, F#2 (left) and A3 (right)', await marks());
  const under = await kh(() => {
    const m = document.querySelector('#marks .mark[data-midi="57"]').getBoundingClientRect(), k = __kh.keyboard.keys.get(57).getBoundingClientRect();
    return Math.abs((m.left + m.right) / 2 - (k.left + k.right) / 2) < 1 && m.top >= k.bottom;
  });
  ok(under, '"^" sits centered below its key');
  await kh(() => __kh.app.go(__kh.app.steps.length - 1));
  ok(await marks() === '', 'last step: no "^"');
  await kh(() => __kh.app.go(0));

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
  const slider = await page.$eval('#speed', e => [e.min, e.max, e.step, e.value].join(','));
  ok(slider === '20,150,10,100', 'tempo slider: 20 to 150 % in steps of 10', slider);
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

  // --- end of auto play: last notes ring out, button back to Start ---
  await kh(() => __kh.app.go(__kh.app.steps.length - 2));
  await page.click('#play');
  await page.waitForTimeout(1500);   // last step comes after 0.6 s at 150 %, then 0.3 s until "Start"
  const end = await kh(() => ({ playing: __kh.app.playing, cur: __kh.app.cur, n: __kh.app.steps.length,
    button: document.querySelector('#play').textContent, voices: __kh.audio.voices.size }));
  ok(!end.playing && end.cur === end.n - 1 && end.button === '▶ Start', 'auto play stops by itself at the last step', JSON.stringify(end));
  ok(end.voices > 0, 'last notes keep sounding after the end (not cut off)', end.voices);

  // --- app sent to the background stops auto play ---
  await kh(() => __kh.app.go(0));
  await page.click('#play');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok(await kh(() => !__kh.app.playing), 'auto play stops when the app goes to the background');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); });

  // --- MIDI reading ---
  const single = await kh(b64 => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const score = __kh.parseMidi(bytes);
    const song = __kh.songFromScore(score, 'x', __kh.defaultHands(score));
    const steps = __kh.buildSteps(song);
    return { notes: song.notes.map(n => n.hand + n.midi + '@' + n.sec.toFixed(2) + '-' + n.endSec.toFixed(2)).join(' '), steps: steps.length, clear: __kh.handsAreClear(score) };
  }, singleTrackMidi().toString('base64'));
  ok(single.notes === 'L48@0.00-0.50 R64@0.00-0.50 R60@0.50-1.00', 'single track: split at middle C, running status, velocity-0 off, tempo', single.notes);
  ok(single.steps === 2, 'single track: two steps', single.steps);
  ok(single.clear === false, 'single track: hands count as unclear (dialog)');
  const multi = await kh(b64 => {
    const score = __kh.parseMidi(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
    return { names: score.tracks.map(t => t.name).join('|'), drum: score.tracks.map(t => t.drum).join(','), hands: __kh.defaultHands(score).assign.join('') };
  }, channelsMidi().toString('base64'));
  ok(multi.names === 'Alles · Kanal 1|Alles · Kanal 2|Alles · Kanal 10', 'one track with 3 channels becomes 3 tracks', multi.names);
  ok(multi.drum === 'false,false,true' && multi.hands === 'RLX', 'channel 10 = drums, left out by default', multi.drum + ' ' + multi.hands);
  const hang = await kh(b64 => __kh.parseMidi(Uint8Array.from(atob(b64), c => c.charCodeAt(0))).tracks[0].notes.map(n => n.tick + '-' + n.end).join(' '), hangingMidi().toString('base64'));
  ok(hang === '0-480 960-1440', 'note without matching off lasts one quarter, not to the end', hang);
  const bad = await kh(() => { try { __kh.parseMidi(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])); return 'no error'; } catch (e) { return e.message; } });
  ok(bad === 'Das ist keine MIDI-Datei.', 'non-MIDI data gives a German error', bad);
  const cut = await kh(b64 => { try { __kh.parseMidi(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).subarray(0, 30)); return 'no error'; } catch (e) { return e.message; } },
    fs.readFileSync(MID).toString('base64'));
  ok(cut === 'Die Datei ist unvollständig.' || cut === 'In der MIDI-Datei sind keine Noten.', 'truncated MIDI gives a German error', cut);

  // --- MusicXML reading ---
  const xmlExpect = 'R76@0-480b0 L45@480-1920b1 R69@480-1440b1 R73@480-1440b1 R76@1440-2400b1 L40@1920-2880b2 R74@2400-2640b2 R73@2640-2880b2 R71@2880-3360b2';
  const readXml = async (file) => kh(async b64 => {
    const score = await __kh.parseAny(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
    const song = __kh.songFromScore(score, 'x', __kh.defaultHands(score));
    const steps = __kh.buildSteps(song);
    return {
      notes: song.notes.map(n => n.hand + n.midi + '@' + n.tick + '-' + n.end + 'b' + n.bar).join(' '),
      names: score.tracks.map(t => t.name).join('|'), clear: __kh.handsAreClear(score),
      bars: steps.map(s => s.bar).join(','), sec: song.notes[1].sec.toFixed(3), sig: score.timeSig.num + '/' + score.timeSig.den,
    };
  }, fs.readFileSync(path.join(FIX, file)).toString('base64'));
  const x1 = await readXml('piano.musicxml');
  ok(x1.notes === xmlExpect, 'MusicXML: pitches, chord, tie over bar line, grace skipped, backup/forward', x1.notes);
  ok(x1.names === 'Klavier · oben|Klavier · unten' && x1.clear, 'MusicXML: two staves = two hands, no dialog needed', x1.names);
  ok(x1.bars === '0,1,1,2,2,2,2', 'MusicXML: bar numbers incl. pickup bar 0', x1.bars);
  ok(x1.sec === '0.667' && x1.sig === '3/4', 'MusicXML: tempo 90 and 3/4 read', x1.sec + ' ' + x1.sig);
  const x2 = await readXml('piano.mxl');
  ok(x2.notes === xmlExpect, 'MXL (zipped MusicXML) gives the same notes', x2.notes);
  // Variants found with real scores: UTF-16 file, tie start without a "stop" mark, triplets.
  const xmlText = fs.readFileSync(path.join(FIX, 'piano.musicxml'), 'utf8');
  const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(xmlText.replace('encoding="UTF-8"', 'encoding="UTF-16"'), 'utf16le')]);
  const x3 = await kh(async b64 => {
    const score = await __kh.parseAny(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
    return score.tracks.flatMap(t => t.notes).length;
  }, utf16.toString('base64'));
  ok(x3 === 9, 'MusicXML in UTF-16 is read', x3);
  const noStop = xmlText.replace('<tie type="stop"/>', '').replace('<tied type="stop"/>', '');
  const x4 = await kh(t => __kh.parseMusicXml(t).tracks[0].notes.filter(n => n.midi === 76).map(n => n.tick + '-' + n.end).join(' '), noStop);
  ok(x4 === '0-480 1440-2400', 'tie without "stop" mark still joins the notes', x4);
  const triplets = `<score-partwise><part-list><score-part id="P"><part-name>T</part-name></score-part></part-list><part id="P"><measure number="1">
    <attributes><divisions>3</divisions></attributes>` +
    [60, 62, 64].map(m => `<note><pitch><step>${'CDE'[(m - 60) / 2]}</step><octave>4</octave></pitch><duration>1</duration><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification></note>`).join('') +
    `<note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration></note></measure></part></score-partwise>`;
  const x5 = await kh(t => __kh.parseMusicXml(t).tracks[0].notes.map(n => n.tick).join(','), triplets);
  ok(x5 === '0,160,320,480', 'triplets land on the right ticks', x5);
  const kinds = await kh(() => [
    __kh.detectKind(new TextEncoder().encode('MThd')), __kh.detectKind(new Uint8Array([0x50, 0x4b, 3, 4])),
    __kh.detectKind(new TextEncoder().encode('<?xml version="1.0"?><score-partwise>')), __kh.detectKind(new TextEncoder().encode('hallo')),
  ].join(','));
  ok(kinds === 'midi,mxl,xml,', 'file kind detected from content', kinds);
  const pack = await kh(async b64 => {
    const score = await __kh.parseAny(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
    return JSON.stringify(__kh.unpackScore(JSON.parse(JSON.stringify(__kh.packScore(score))))) === JSON.stringify(score);
  }, fs.readFileSync(path.join(FIX, 'piano.musicxml')).toString('base64'));
  ok(pack, 'stored (packed) score unpacks to the same score');

  // --- built-in songs: count, titles, order, every one opens with steps ---
  const allOpts = async () => page.$$eval('#song option', o => o.map(x => x.textContent));
  const titles = JSON.parse(fs.readFileSync(path.join(ROOT, 'songs/songs.json'), 'utf8')).map(e => e.title);
  const NB = titles.length;
  ok(NB === 26, '26 built-in songs listed in songs.json', NB);
  ok(JSON.stringify((await allOpts()).slice(0, NB)) === JSON.stringify(titles), 'built-in songs shown in songs.json order with their titles');
  const brokenSongs = await kh(n => {
    const out = [];
    for (let i = 0; i < n; i++) {
      __kh.app.openSong(i);
      const st = __kh.app.steps;
      if (!st || st.length < 8 || !st.some(x => x.notes.some(m => m.hand === 'R')) || !st.some(x => x.notes.some(m => m.hand === 'L'))) out.push(i);
    }
    __kh.app.openSong(0);
    return out;
  }, NB);
  ok(brokenSongs.length === 0, 'every built-in song opens with steps for both hands', JSON.stringify(brokenSongs));
  await page.selectOption('#song', '0');

  // --- import ---
  // opts(): only the imported songs (the built-ins come first in the list).
  const opts = async () => (await allOpts()).slice(NB);
  const sel = i => page.selectOption('#song', String(NB + i));
  const pick = async (name, buffer) => { await page.setInputFiles('#file', { name, mimeType: 'application/octet-stream', buffer }); await page.waitForTimeout(300); };
  await pick('Mein Stück.mid', fs.readFileSync(MID));
  ok(JSON.stringify(await opts()) === '["Mein Stück"]', 'imported song appears in the list', JSON.stringify(await opts()));
  ok(await page.$eval('#song', s => s.selectedOptions[0].textContent) === 'Mein Stück', 'imported song is opened');
  ok(await page.textContent('#pos') === 'Takt 1 · Schritt 1 von 549', 'imported song has its steps');
  ok((await page.textContent('#msg')).includes('geladen'), 'import shows a message');
  ok(await page.isHidden('#dlg'), 'two-track MIDI: no hand dialog');
  await pick('Mein Stück.mid', fs.readFileSync(MID));
  ok((await opts())[1] === 'Mein Stück (2)', 'same name again gets "(2)"', (await opts())[1]);
  await pick('kaputt.mid', Buffer.from('hallo welt, keine midi'));
  ok((await opts()).length === 2, 'broken file is not added');
  ok((await page.textContent('#msg')).startsWith('Laden fehlgeschlagen: Unbekanntes Dateiformat'), 'broken file shows an error message', await page.textContent('#msg'));

  await pick('Übung.mxl', fs.readFileSync(path.join(FIX, 'piano.mxl')));
  ok((await opts())[2] === 'Übung' && await page.textContent('#pos') === 'Takt 0 · Schritt 1 von 7', 'MXL import: added and opened, pickup shown as bar 0', await page.textContent('#pos'));
  await pick('Übung2.musicxml', fs.readFileSync(path.join(FIX, 'piano.musicxml')));
  ok((await opts())[3] === 'Übung2', 'MusicXML import works', (await opts())[3]);

  // Hand dialog: single-track MIDI -> asked, split row shown, cancel adds nothing.
  await pick('Einspurig.mid', singleTrackMidi());
  ok(await page.isVisible('#dlg'), 'single-track MIDI: hand dialog opens');
  ok(await page.isVisible('#dlg-split-row') && await page.$eval('#dlg-split', s => s.value) === '60', 'split row shown, preset to middle C');
  ok((await page.textContent('#dlg-title')).includes('Einspurig.mid'), 'dialog names the file');
  await page.click('#dlg-cancel');
  ok(await page.isHidden('#dlg') && (await opts()).length === 4, 'Abbrechen closes the dialog and adds nothing');
  // Again, split at C5 instead: then E4 (64) and C4 (60) are left hand too.
  await pick('Einspurig.mid', singleTrackMidi());
  await page.selectOption('#dlg-split', '72');
  await page.click('#dlg-ok');
  await page.waitForTimeout(200);
  const sp = await kh(() => __kh.app.steps.flatMap(s => s.notes).map(n => n.hand + n.midi).join(' '));
  ok((await opts())[4] === 'Einspurig' && sp === 'L48 L64 L60', 'chosen split point is used', sp);
  // 3 channels: rows preset R / L / leave out; all "leave out" disables OK; Android back closes.
  await pick('Band.mid', channelsMidi());
  const pre = await page.$$eval('#dlg-rows select', s => s.map(x => x.value).join(''));
  ok(pre === 'RLX', 'dialog preset: right, left, drums left out', pre);
  ok(await page.isHidden('#dlg-split-row'), 'no split row when nothing is split');
  for (const sel of await page.$$('#dlg-rows select')) await sel.selectOption('X');
  ok(await page.isDisabled('#dlg-ok'), 'OK disabled when every track is left out');
  ok(await page.evaluate(() => window.__back()) === true && await page.isHidden('#dlg'), 'Android back closes the dialog');
  ok(await page.evaluate(() => window.__back()) === false, 'Android back without dialog is left to the app (closes it)');
  await pick('Band.mid', channelsMidi());
  const rows = await page.$$('#dlg-rows select');
  await rows[0].selectOption('L'); await rows[1].selectOption('R');
  await page.click('#dlg-ok');
  await page.waitForTimeout(200);
  const sw = await kh(() => __kh.app.steps[0].notes.map(n => n.hand + n.midi).join(' '));
  ok(sw === 'L48 R72', 'swapped hands are used, drums left out', sw);

  // "Öffnen mit" / "Teilen": the Android app calls window.__importShared(name, base64).
  await page.evaluate(b64 => window.__importShared('Geteilt.mid', b64), fs.readFileSync(MID).toString('base64'));
  await page.waitForTimeout(300);
  ok((await opts()).includes('Geteilt') && await page.$eval('#song', s => s.selectedOptions[0].textContent) === 'Geteilt', 'shared file is imported and opened');

  // Storage full: nothing is added, German message.
  const before = (await opts()).length;
  await page.evaluate(() => { window.__realSet = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('QuotaExceededError'); }; });
  await pick('Zuviel.mid', fs.readFileSync(MID));
  ok((await opts()).length === before && (await page.textContent('#msg')).includes('Speicher der App ist voll'), 'full storage: not added, clear message', await page.textContent('#msg'));
  await page.evaluate(() => { Storage.prototype.setItem = window.__realSet; });

  // A song that cannot be opened: message, buttons disabled.
  await kh(() => { __kh.library.list.push({ name: 'Leer', builtin: false, score: { tpq: 480, tempos: [], timeSig: { num: 4, den: 4 }, tracks: [{ name: 'x', drum: false, notes: [] }] }, hands: { assign: ['R'], split: 60 } }); __kh.app.fillSongs(__kh.library.list.length - 1); __kh.app.openSong(__kh.library.list.length - 1); });
  ok(await page.textContent('#pos') === 'Kein Stück' && await page.isDisabled('#play') && await page.isDisabled('#next') && await page.isDisabled('#prev'),
    'unplayable song: "Kein Stück", buttons disabled');
  ok((await page.textContent('#msg')).startsWith('Stück kann nicht geöffnet werden'), 'unplayable song: message');
  await kh(() => { __kh.library.list.pop(); });

  await page.reload();
  const kept = await opts();
  ok(JSON.stringify(kept) === '["Mein Stück","Mein Stück (2)","Übung","Übung2","Einspurig","Band","Geteilt"]', 'imported songs are kept after restart', JSON.stringify(kept));
  await sel(0);
  ok(await page.textContent('#pos') === 'Takt 1 · Schritt 1 von 549', 'kept MIDI song opens after restart');
  await sel(2);
  ok(await page.textContent('#pos') === 'Takt 0 · Schritt 1 von 7', 'kept MusicXML song opens after restart (bars kept)');
  await sel(5);
  ok(await kh(() => __kh.app.steps[0].notes.map(n => n.hand + n.midi).join(' ')) === 'L48 R72', 'kept hand choice after restart');

  // Songs stored by version 1.0 ({name, data: base64 MIDI}) still load.
  await page.evaluate(b64 => localStorage.setItem('klavierherz.songs', JSON.stringify([{ name: 'Alt', data: b64 }])), fs.readFileSync(MID).toString('base64'));
  await page.reload();
  ok(JSON.stringify(await opts()) === '["Alt"]', 'songs saved by version 1.0 still load');
  await sel(0);
  ok(await page.textContent('#pos') === 'Takt 1 · Schritt 1 von 549', 'old song opens');

  await page.selectOption('#song', '0');
  await page.click('#next'); await page.click('#next'); await page.click('#next');
  await page.screenshot({ path: 'app.png' });
  ok(errors.length === 0, 'no script errors', errors.join(' | '));

  await browser.close();
  console.log(fails ? 'FEHLER: ' + fails : 'ALLE TESTS BESTANDEN');
})().catch(e => { console.log('FAIL crashed: ' + e.message); console.log('FEHLER: crash'); process.exit(1); });
