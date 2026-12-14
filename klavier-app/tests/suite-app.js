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
  const HB = await kh(() => __kh.library.list.findIndex(e => e.name === 'Herbstliebe'));   // index of Herbstliebe
  ok(await page.$eval('#song', s => s.selectedOptions[0].textContent) === '★★½☆☆ Herbstliebe' && await kh(() => __kh.app.steps.length) === 549,
    'app starts with Herbstliebe (2½ stars), not with the first exercise', await page.$eval('#song', s => s.selectedOptions[0].textContent));
  ok(await page.$eval('#song optgroup', g => g.label) === 'Lernen', 'group Lernen comes first in the list');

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
  ok(await page.textContent('#names') === 'Rechts: A3Links: F#1 F#2', 'note names of step 1', await page.textContent('#names'));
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
  // Moved by hand (wheel / swipe): no more following, "Mitlaufen" appears; tapping it follows again.
  ok(await page.isHidden('#follow'), '"Mitlaufen" hidden while the keyboard follows');
  await page.mouse.move(400, 250); await page.mouse.wheel(-3000, 0); await page.waitForTimeout(400);
  const handLeft = await kh(() => document.getElementById('kbd-scroll').scrollLeft);
  ok(await page.isVisible('#follow') && await kh(() => __kh.keyboard.manual), 'moving the keyboard by hand shows "Mitlaufen"');
  await kh(() => __kh.app.go(__kh.app.steps.findIndex(s => s.bar === 99) + 1));
  await page.waitForTimeout(900);
  ok(await kh(() => document.getElementById('kbd-scroll').scrollLeft) === handLeft, 'moved by hand: the keyboard stays where it was put', handLeft);
  await page.click('#follow');
  await page.waitForTimeout(900);
  ok(await page.isHidden('#follow') && await kh(() => document.getElementById('kbd-scroll').scrollLeft) > handLeft, '"Mitlaufen" follows the keys again and hides');
  await page.mouse.wheel(-3000, 0); await page.waitForTimeout(300);
  await page.click('#zoom-out');
  ok(await page.isHidden('#follow') && await kh(() => !__kh.keyboard.manual), 'changing the zoom follows again');
  await page.click('#zoom-in');
  await page.click('#zoom-out'); await page.click('#zoom-out');
  ok(await page.textContent('#zoom-val') === '1×' && await page.isDisabled('#zoom-out'), 'zoom back to 1x');

  // --- auto play and speed ---
  await kh(() => __kh.app.go(0));
  const slider = await page.$eval('#speed', e => [e.min, e.max, e.step, e.value].join(','));
  ok(slider === '20,150,10,100', 'tempo slider: 20 to 150 % in steps of 10', slider);
  await page.fill('#speed', '150');
  await page.dispatchEvent('#speed', 'input');
  ok(await page.textContent('#speed-val') === '150 %', 'speed shows 150 %');
  // The tempo number sits right next to the slider and is not covered (also on a narrow phone).
  for (const w of [780, 640]) {
    await page.setViewportSize({ width: w, height: 360 });
    const t = await kh(() => {
      const r = id => document.getElementById(id).getBoundingClientRect();
      const v = r('speed-val'), sl = r('speed'), snd = r('zoom-out'), el = document.getElementById('speed-val');
      return { gap: v.left - sl.right, free: snd.left - v.right, fits: el.scrollWidth <= el.clientWidth, oneRow: r('start').top === r('zoom-in').top };
    });
    ok(t.gap >= 0 && t.gap <= 8 && t.free >= 0 && t.fits && t.oneRow, 'tempo number next to the slider, fully visible, one control row at ' + w + ' px', JSON.stringify(t));
  }
  await page.setViewportSize({ width: 780, height: 360 });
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
  // --- options window (⚙️): sound and loop pause, kept after a restart ---
  ok(await page.isHidden('#opts-panel') && await page.isHidden('#sound'), 'options window closed at start; no sound button in the control row');
  await page.click('#opts');
  ok(await page.isVisible('#opts-panel') && await page.isChecked('#opt-sound') && await page.isChecked('#opt-loop-pause'),
    'options window opens; sound and loop pause on by default');
  await page.click('#opt-sound');
  ok(await kh(() => !__kh.app.sound), 'sound can be switched off in the options');
  ok(await page.evaluate(() => window.__back()) === true && await page.isHidden('#opts-panel'), 'Android back closes the options window');
  await page.click('#opts');
  await page.click('#opts-panel', { position: { x: 5, y: 5 } });
  ok(await page.isHidden('#opts-panel'), 'tap beside the box closes the options window');
  ok(JSON.parse(await page.evaluate(() => localStorage.getItem('klavierherz.settings'))).sound === false, 'sound choice is stored');
  await page.click('#opts'); await page.click('#opt-sound'); await page.click('#opts-close');
  ok(await kh(() => __kh.app.sound) && await page.isHidden('#opts-panel'), 'sound on again; Schließen closes the window');
  ok(await kh(() => [61, 63, 66, 68, 70, 71].map(m => __kh.noteName(m)).join(' ')) === 'C#4 D#4 F#4 G#4 A#4 B4',
    'note names are American (C#, D#, F#, G#, A#, B)');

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

  // --- built-in songs: count, titles, order, groups, every one opens with steps ---
  // allOpts(): shown names without the star prefix; rawOpts(): the texts as shown.
  const rawOpts = async () => page.$$eval('#song option', o => o.map(x => x.textContent));
  const unstar = t => t.replace(/^[★½☆]+ /, '');
  const allOpts = async () => (await rawOpts()).map(unstar);
  const selText = async () => unstar(await page.$eval('#song', s => s.selectedOptions[0].textContent));
  const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'songs/songs.json'), 'utf8'));
  const titles = index.map(e => e.title);
  // origin: the former group of a song (its kind: short melody, melody, epic ...); 'voll' = fuller version
  const origins = index.map(e => e.origin);
  const count = o => index.filter(e => e.origin === o).length;
  const NB = titles.length, NL = count('lernen'), NV = count('voll');
  ok(NL === 14 && index.slice(0, NL).every(e => e.group === 'lernen'), '14 exercises in group Lernen, at the top of songs.json', NL);
  const byKind = ['main', 'extra', 'melodie', 'episch', 'spiele', 'fortgeschritten', 'schwer', 'sehrschwer', 'stimmung', 'schoen', 'bekannt'].map(count);
  ok(NB === 605 && NV === 115 && byKind.join(',') === '26,30,50,20,30,30,20,20,20,30,200',
    '605 built-in songs: 14 exercises, 426 songs (26/30/50/20/30/30/20/20/20 by kind, 30 new melodies, 200 well-known songs), 115 full versions', [NB, NV, byKind.join(',')].join(' / '));
  // Groups by stars: Leicht ½-1½, Mittel 2-2½, Fortgeschritten 3-3½, Schwer 4-5; sorted by stars inside a group.
  const level = st => st <= 1.5 ? 'leicht' : st <= 2.5 ? 'mittel' : st <= 3.5 ? 'fortgeschritten' : 'schwer';
  ok(index.every(e => e.group === 'lernen' || e.group === level(e.stars)), 'every song is in the group of its stars',
    JSON.stringify(index.filter(e => e.group !== 'lernen' && e.group !== level(e.stars)).map(e => e.title).slice(0, 5)));
  const gorder = ['lernen', 'leicht', 'mittel', 'fortgeschritten', 'schwer'];
  ok(index.every((e, k) => !k || gorder.indexOf(e.group) > gorder.indexOf(index[k - 1].group) ||
    (e.group === index[k - 1].group && (e.group === 'lernen' || e.stars >= index[k - 1].stars))), 'groups in order, stars rising inside each group');
  ok(new Set(titles).size === NB, 'no song title twice', NB - new Set(titles).size);
  ok(JSON.stringify((await allOpts()).slice(0, NB)) === JSON.stringify(titles), 'built-in songs shown in songs.json order with their titles');
  const groups = await page.$$eval('#song optgroup', g => g.map(x => x.label + ':' + x.children.length).join(' | '));
  const expect = gorder.map(g => ({ lernen: 'Lernen', leicht: 'Leicht', mittel: 'Mittel', fortgeschritten: 'Fortgeschritten', schwer: 'Schwer' })[g] + ':' + index.filter(e => e.group === g).length).join(' | ');
  ok(groups === expect && groups.startsWith('Lernen:14 | Leicht:'), 'song list grouped: Lernen, Leicht, Mittel, Fortgeschritten, Schwer', groups);
  const songCheck = await kh(([n, hb, origins]) => {
    const white = m => Math.floor(m / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][m % 12];
    const broken = [], wide = [], short = [], wide6 = [], fast = [], cross = [];
    for (let i = 0; i < n; i++) {
      __kh.app.openSong(i);
      const st = __kh.app.steps, g = origins[i], extra = g === 'extra', lern = g === 'lernen';
      const has = h => st.some(x => x.notes.some(m => m.hand === h));
      // short melodies: right hand only allowed; exercises: either hand alone allowed (one is left hand only)
      if (!st || !(has('R') || has('L')) || (!lern && !has('R')) || (!extra && !lern && (st.length < 8 || !has('L')))) broken.push(i);
      if (lern && (st.length < 4 || st.length > 40)) short.push(i + ':' + st.length);
      if (g === 'schoen' && (st.length < 30 || st.length > 200)) short.push(i + ':' + st.length);
      // well-known songs (0.14.0+): 15-400 steps, both hands, left hand always below the right hand
      if (g === 'bekannt') {
        if (st.length < 15 || st.length > 400 || !has('L')) short.push(i + ':' + st.length);
        st.forEach((x, k) => {
          const all = x.notes.concat(x.held), r = all.filter(m => m.hand === 'R').map(m => m.midi), l = all.filter(m => m.hand === 'L').map(m => m.midi);
          if (r.length && l.length && Math.max(...l) >= Math.min(...r)) cross.push(i + '/' + (k + 1));
        });
      }
      if (extra && (st.length < 8 || st.length > 25)) short.push(i + ':' + st.length);
      if (g === 'melodie' && (st.length < 15 || st.length > 50)) short.push(i + ':' + st.length);
      if ((g === 'episch' || g === 'spiele') && (st.length < 25 || st.length > 120 || !has('L'))) short.push(i + ':' + st.length);
      // advanced groups and moods: pieces with both hands (steps: very advanced 100-450, hard 50-300, very hard 50-450, moods 50-400)
      const bounds = { fortgeschritten: [100, 450], schwer: [50, 300], sehrschwer: [50, 450], stimmung: [50, 400] }[g];
      if (bounds && (st.length < bounds[0] || st.length > bounds[1] || !has('L'))) short.push(i + ':' + st.length);
      // no very fast passages there: at most 7 new keys per hand within any second
      if (bounds) for (const h of ['R', 'L']) {
        const t = st.filter(x => x.notes.some(m => m.hand === h)).map(x => x.sec);
        for (let a = 0, b = 0; b < t.length; b++) { while (t[b] - t[a] >= 1) a++; if (b - a + 1 > 7) { fast.push(i + h); break; } }
      }
      // Hand span: struck plus still held keys of one hand within 8 white keys (one octave).
      st.forEach((x, k) => { for (const h of ['R', 'L']) {
        const ms = x.notes.concat(x.held).filter(m => m.hand === h).map(m => m.midi);
        const span = ms.length > 1 ? white(Math.max(...ms)) - white(Math.min(...ms)) + 1 : 1;
        if (span > 8) wide.push(i + '/' + (k + 1) + h);
        if (g === 'fortgeschritten' && span > 6) wide6.push(i + '/' + (k + 1) + h);   // 'Sehr fortgeschritten': at most 6
      } });
    }
    __kh.app.openSong(hb);
    return { broken, wide, short, wide6, fast, cross };
  }, [NB, HB, origins]);
  ok(songCheck.cross.length === 0, 'well-known songs: left hand always below the right hand', JSON.stringify(songCheck.cross.slice(0, 10)));
  ok(songCheck.broken.length === 0, 'every built-in song opens; full pieces have both hands', JSON.stringify(songCheck.broken));
  ok(songCheck.short.length === 0, 'step counts: exercises 4-40, new melodies 30-200, well-known songs 15-400, short 8-25, melodies 15-50, epic/game 25-120, very advanced 100-450, hard 50-300, very hard 50-450, moods 50-400', JSON.stringify(songCheck.short));
  ok(songCheck.wide.length === 0, 'no built-in chord wider than 8 white keys for one hand', JSON.stringify(songCheck.wide.slice(0, 10)));
  ok(songCheck.fast.length === 0, 'advanced and mood pieces: no hand faster than 7 keys per second', JSON.stringify(songCheck.fast));
  ok(songCheck.wide6.length === 0, "'Sehr fortgeschritten': no chord wider than 6 white keys for one hand", JSON.stringify(songCheck.wide6.slice(0, 10)));
  // New melodies (0.12.0): 15 in Leicht, 15 in Mittel
  const sc = index.filter(e => e.origin === 'schoen');
  ok(sc.filter(e => e.group === 'leicht').length === 15 && sc.filter(e => e.group === 'mittel').length === 15,
    'new melodies: 15 in Leicht and 15 in Mittel', sc.map(e => e.group).join(','));
  // Full versions ("(voll)"): same melody on top, more keys per strike, more stars than the original.
  const fullCheck = await kh(([pairs, hb]) => {
    const bad = [];
    let fuller = 0;
    const keys = st => st.reduce((a, x) => a + x.notes.length, 0) / st.length;
    const top = song => { const m = new Map(); for (const n of song.notes) if (n.hand === 'R') m.set(n.tick, Math.max(m.get(n.tick) || 0, n.midi)); return m; };
    for (const [f, b] of pairs) {
      const F = __kh.library.open(__kh.library.list[f]), B = __kh.library.open(__kh.library.list[b]);
      const tf = top(F.song), tb = top(B.song);
      if ([...tb].some(([t, m]) => tf.get(t) !== m) || tf.size !== tb.size) bad.push(__kh.library.list[f].name);
      if (keys(F.steps) > keys(B.steps) + 0.25) fuller++;
    }
    __kh.app.openSong(hb);
    return { bad, fuller };
  }, [index.map((e, k) => [k, e]).filter(([k, e]) => e.origin === 'voll').map(([k, e]) => [k, titles.indexOf(e.base)]), HB]);
  const fulls = index.filter(e => e.origin === 'voll');
  ok(fulls.every(e => e.title === e.base + ' (voll)' && index.some(o => o.title === e.base && o.stars >= 1 && o.stars <= 2)) &&
    index.filter(e => e.origin !== 'voll' && e.origin !== 'lernen' && e.origin !== 'schoen' && e.origin !== 'bekannt' && e.stars >= 1 && e.stars <= 2).every(e => fulls.some(f => f.base === e.title)),
    'every song with 1 to 2 stars (not the new melodies of 0.12.0 and the well-known songs of 0.14.0+) has a full version named "<song> (voll)"');
  ok(fullCheck.bad.length === 0, 'full versions keep the melody as the top voice of the right hand', JSON.stringify(fullCheck.bad.slice(0, 5)));
  ok(fullCheck.fuller === NV, 'full versions strike clearly more keys per step (at least 0.25 more on average)', fullCheck.fuller + ' / ' + NV);
  ok(fulls.every(e => { const b = index.find(o => o.title === e.base); return e.stars >= b.stars + 0.5 && e.stars <= b.stars + 1.5; }),
    'full versions have ½ to 1½ stars more than the original');
  const tempoChange = await kh(hb => {
    const i = __kh.library.list.findIndex(e => e.name === 'Sturm auf das Tor');
    __kh.app.openSong(i);
    const st = __kh.app.steps, gap = bar => { const k = st.findIndex(x => x.bar === bar); return st[k + 1].sec - st[k].sec; };
    const r = gap(1) / gap(9);
    __kh.app.openSong(hb);
    return r;
  }, HB);
  ok(Math.abs(tempoChange - 144 / 132) < 0.01, 'tempo change inside a song is used (Sturm auf das Tor: 132 -> 144 at bar 9)', tempoChange.toFixed(3));

  // --- difficulty stars in the list ---
  ok(await kh(() => [__kh.starText(0), __kh.starText(0.5), __kh.starText(2.5), __kh.starText(5)].join(' ')) === '☆☆☆☆☆ ½☆☆☆☆ ★★½☆☆ ★★★★★',
    'star text: 0, ½, 2½ and 5 stars, always five places');
  ok(index.every(e => typeof e.stars === 'number' && e.stars >= 0 && e.stars <= 5 && e.stars * 2 === Math.round(e.stars * 2)),
    'every built-in song has stars 0-5 in half steps in songs.json', JSON.stringify(index.filter(e => typeof e.stars !== 'number').map(e => e.title).slice(0, 5)));
  const raw = (await rawOpts()).slice(0, NB);
  const shownStars = await kh(() => __kh.library.list.map(e => __kh.starText(e.stars)));
  ok(raw.every((t, i) => t === shownStars[i] + ' ' + titles[i]), 'every built-in name is shown with its stars in front', raw.find((t, i) => t !== shownStars[i] + ' ' + titles[i]));
  ok(index.filter(e => e.group === 'lernen').every(e => e.stars <= 0.5), 'all Lernen exercises have 0 or ½ stars');
  const mean = o => { const v = index.filter(e => e.origin === o).map(e => e.stars); return v.reduce((a, b) => a + b, 0) / v.length; };
  const order = ['lernen', 'extra', 'melodie', 'fortgeschritten', 'schwer', 'sehrschwer'].map(mean);
  ok(order.every((m, k) => !k || m > order[k - 1]), 'average stars rise: Lernen < short melodies < melodies < very advanced < hard < very hard', order.map(m => m.toFixed(2)).join(' < '));
  ok(index.filter(e => e.origin === 'sehrschwer').every(e => e.stars >= 4.5), "'Sehr schwer' pieces have 4½ or 5 stars");
  const est = await kh(names => names.map(n => { const e = __kh.library.list.find(x => x.name === n); return __kh.estimateStars(__kh.songFromScore(e.score, e.name, e.hands)); }),
    ['1 · Das mittlere C', 'Herbstliebe', index.filter(e => e.origin === 'sehrschwer').pop().title]);
  ok(est[0] === 0.5 && est[1] >= 1.5 && est[1] <= 3.5 && est[2] >= 3.5, 'estimate: first exercise ½, Herbstliebe middle, a very hard piece high', est.join(' / '));
  // Lernen: slow (no two steps closer than 0.8 s, i.e. quarter notes at most 72 bpm) and in the middle of the keyboard
  const lern = await kh(([nl, hb]) => {
    const bad = [];
    for (let i = 0; i < nl; i++) {
      __kh.app.openSong(i);
      const st = __kh.app.steps;
      st.forEach((x, k) => {
        if (k && x.sec - st[k - 1].sec < 0.79) bad.push(i + ':fast' + (k + 1));
        if (x.notes.some(m => m.midi < 48 || m.midi > 74)) bad.push(i + ':range' + (k + 1));
      });
    }
    __kh.app.openSong(hb);
    return bad;
  }, [NL, HB]);
  ok(lern.length === 0, 'Lernen exercises: slow (steps at least 0.8 s apart) and between C3 and D5', JSON.stringify(lern.slice(0, 10)));
  await page.selectOption('#song', String(HB));

  // --- Anfang ---
  await kh(() => __kh.app.go(0));
  ok(await page.isDisabled('#start'), 'Anfang disabled on step 1');
  await kh(() => __kh.app.go(40));
  await page.click('#play');
  await page.click('#start');
  ok(await kh(() => __kh.app.cur === 0 && !__kh.app.playing) && await page.textContent('#pos') === 'Takt 1 · Schritt 1 von 549', 'Anfang stops and jumps to step 1');

  // --- loop ---
  ok(await page.isVisible('#loop') && await page.isVisible('#loop-from') && await page.isVisible('#loop-to'), 'loop button and two fields shown on the screen');
  await kh(() => __kh.app.go(4));
  await page.click('#loop');           // empty fields: current step and 10 further
  ok(await page.inputValue('#loop-from') === '5' && await page.inputValue('#loop-to') === '15' && await kh(() => __kh.app.loopOn),
    'loop on with empty fields: from current step to 10 steps further');
  const look = await page.$eval('#loop', b => ({ on: b.classList.contains('on'), anim: getComputedStyle(b).animationName, spin: getComputedStyle(b.querySelector('.loop-icon')).animationName }));
  ok(look.on && look.anim === 'loop-glow' && look.spin === 'loop-spin', 'loop on: button glows and the loop sign turns', JSON.stringify(look));
  await page.click('#loop');
  ok(await kh(() => !__kh.app.loopOn) && await page.$eval('#loop', b => !b.classList.contains('on')), 'loop off again');
  await page.fill('#loop-from', '22'); await page.fill('#loop-to', '20'); await page.dispatchEvent('#loop-to', 'change');
  await page.click('#loop');           // reversed numbers are swapped; current step 5 is outside -> jump to 20
  ok(await page.inputValue('#loop-from') === '20' && await page.inputValue('#loop-to') === '22' && await kh(() => __kh.app.cur) === 19,
    'reversed loop numbers are swapped, outside the loop it jumps to its first step', await kh(() => __kh.app.cur));
  await page.click('#next'); await page.click('#next');
  ok(await kh(() => __kh.app.cur) === 21 && await page.isEnabled('#next'), 'Weiter inside the loop');
  await page.click('#next');
  ok(await kh(() => __kh.app.cur) === 19, 'Weiter after the loop end goes back to the loop start');
  // Auto play stays inside the loop (bar 6 eighths: 3 steps take about 0.6 s at 150 %).
  await page.click('#play');
  const seen = new Set();
  for (let k = 0; k < 20; k++) { seen.add(await kh(() => __kh.app.cur)); await page.waitForTimeout(100); }
  await page.click('#play');
  ok([...seen].every(c => c >= 19 && c <= 21) && seen.has(19) && seen.has(21) && seen.size === 3, 'auto play repeats the loop', JSON.stringify([...seen]));
  // Pause after the loop: the wait from the last loop step back to the first is 1 s longer when on.
  const wrapWait = async on => {
    await kh(p => { __kh.app.loopPause = p; }, on);
    await kh(() => __kh.app.go(21));
    await page.click('#play');
    const t0 = Date.now();
    await page.waitForFunction(() => __kh.app.cur === 19, null, { timeout: 5000, polling: 20 });
    const ms = Date.now() - t0;
    await page.click('#play');
    return ms;
  };
  const wOff = await wrapWait(false), wOn = await wrapWait(true);
  ok(wOn - wOff >= 850 && wOn - wOff <= 1300, 'pause after the loop: about 1 s longer before it starts over (option on)', wOff + ' / ' + wOn + ' ms');
  await kh(() => { __kh.app.loopPause = true; });
  // Loop at the song's end: Weiter on the last step goes back instead of being disabled.
  const last = await kh(() => __kh.app.steps.length);
  await page.fill('#loop-from', String(last - 1)); await page.fill('#loop-to', String(last + 50)); await page.dispatchEvent('#loop-to', 'change');
  ok(await page.inputValue('#loop-from') === String(last - 1) && await page.inputValue('#loop-to') === String(last), 'loop numbers past the end are cut to the last step');
  await kh(n => __kh.app.go(n - 1), last);
  ok(await page.isEnabled('#next'), 'loop at the end: Weiter stays usable on the last step');
  await page.click('#next');
  ok(await kh(() => __kh.app.cur) === last - 2, 'loop at the end: Weiter goes back to the loop start', await kh(() => __kh.app.cur + ' ' + JSON.stringify(__kh.app.loopRange())));
  await page.fill('#loop-from', ''); await page.dispatchEvent('#loop-from', 'change');
  ok(await kh(() => !__kh.app.loopOn), 'emptying a loop field switches the loop off');
  await page.fill('#loop-from', '3'); await page.fill('#loop-to', '4'); await page.click('#loop');
  await page.selectOption('#song', String(HB + 1));
  ok(await kh(() => !__kh.app.loopOn) && await page.inputValue('#loop-from') === '', 'another song: loop off and fields cleared');
  await page.selectOption('#song', String(HB));

  // --- import ---
  // opts(): only the imported songs (the built-ins come first in the list).
  const opts = async () => (await allOpts()).slice(NB);
  const sel = i => page.selectOption('#song', String(NB + i));
  const pick = async (name, buffer) => { await page.setInputFiles('#file', { name, mimeType: 'application/octet-stream', buffer }); await page.waitForTimeout(300); };
  await pick('Mein Stück.mid', fs.readFileSync(MID));
  ok(JSON.stringify(await opts()) === '["Mein Stück"]', 'imported song appears in the list', JSON.stringify(await opts()));
  const impStars = await kh(() => __kh.library.list[__kh.library.list.length - 1].stars);
  ok(typeof impStars === 'number' && impStars >= 0.5 && impStars <= 5 && (await rawOpts())[NB].startsWith(await kh(s => __kh.starText(s), impStars) + ' '),
    'imported song gets estimated stars in front of its name', impStars + ' ' + (await rawOpts())[NB]);
  ok(await selText() === 'Mein Stück', 'imported song is opened');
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
  ok((await opts()).includes('Geteilt') && await selText() === 'Geteilt', 'shared file is imported and opened');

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

  await page.click('#opts'); await page.click('#opt-loop-pause'); await page.click('#opts-close');
  await page.reload();
  ok(!(await page.isChecked('#opt-loop-pause')) && await page.isChecked('#opt-sound') && await kh(() => !__kh.app.loopPause && __kh.app.sound),
    'options are kept after a restart (loop pause off, sound on)');
  await page.click('#opts'); await page.click('#opt-loop-pause'); await page.click('#opts-close');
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

  await page.selectOption('#song', String(HB));
  await page.click('#next'); await page.click('#next'); await page.click('#next');
  await page.screenshot({ path: 'app.png' });
  ok(errors.length === 0, 'no script errors', errors.join(' | '));

  await browser.close();
  console.log(fails ? 'FEHLER: ' + fails : 'ALLE TESTS BESTANDEN');
})().catch(e => { console.log('FAIL crashed: ' + e.message); console.log('FEHLER: crash'); process.exit(1); });
