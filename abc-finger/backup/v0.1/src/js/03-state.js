/*
 * 03-state.js – settings, progress, and spelling helpers.
 *
 * DB is saved in localStorage under SAVE_KEY:
 *   settings.upper    true = capital letters, false = small letters
 *   settings.umlaut   Ä Ö Ü ß switched on
 *   settings.digraph  Au Ei Eu Sch Ch switched on
 *   settings.sound    speech and sounds on
 *   traced            { 'A': true, 'a': true, 'Sch': true, … } letters traced at least once
 *   stars             stars collected in the gap game
 */

const SAVE_KEY = 'abc-finger-v1';

function blankDB() {
  return {
    settings: { upper: true, umlaut: false, digraph: false, sound: true },
    traced: {},
    stars: 0,
  };
}

/** Loads the saved data and repairs anything missing or broken. */
function loadDB() {
  const db = blankDB();
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      for (const k of Object.keys(db.settings)) {
        if (raw.settings && typeof raw.settings[k] === 'boolean') db.settings[k] = raw.settings[k];
      }
      if (raw.traced && typeof raw.traced === 'object') {
        for (const k of Object.keys(raw.traced)) if (raw.traced[k] === true) db.traced[k] = true;
      }
      if (Number.isFinite(raw.stars) && raw.stars >= 0) db.stars = Math.floor(raw.stars);
    }
  } catch (e) { /* broken save: start fresh */ }
  return db;
}

const DB = loadDB();

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(DB)); } catch (e) { /* storage full or blocked */ }
}

/** Upper case that keeps ß (JavaScript would turn it into "SS"). */
function upper(s) {
  return s.split('ß').map(p => p.toUpperCase()).join('ß');
}

/**
 * How a symbol or word is written in the current mode.
 *   capital mode: everything in capitals ("MAUS", "SCH")
 *   small mode:   nouns keep their capital first letter ("Maus"); single
 *                 symbols are written small ("a", "sch") unless `first` is set
 *                 (the symbol starts a word, so it is written "Sch").
 */
function spell(text, first = false) {
  if (DB.settings.upper) return upper(text);
  const low = text.toLowerCase();
  return first ? upper(low[0]) + low.slice(1) : low;
}

/** Writes a word in the current mode. */
function spellWord(word) {
  return DB.settings.upper ? upper(word) : word;
}

/** Symbols in canonical spelling ('A', 'Ä', 'Sch') that are active right now. */
function activeSymbols() {
  return [
    ...BASE_LETTERS,
    ...(DB.settings.umlaut ? UMLAUTS : []),
    ...(DB.settings.digraph ? DIGRAPHS : []),
  ];
}

/** Canonical symbol of a written unit ('a' -> 'A', 'sch' -> 'Sch', 'ß' -> 'ß'). */
function canonical(unit) {
  if (unit === 'ß') return 'ß';
  const low = unit.toLowerCase();
  return upper(low[0]) + low.slice(1);
}

/** Key under which tracing progress is stored: the symbol as shown in the current mode. */
function tracedKey(symbol) {
  return spell(symbol);
}

/**
 * Splits a word into the units the gap game can leave out.
 * With digraphs on, "sch", "ch", "au", "ei", "eu" count as one unit
 * ("Schaf" -> Sch, a, f); otherwise every character is a unit.
 * Returns [{ text, start }] with `text` in the word's own spelling.
 */
function tokenize(word) {
  const units = [];
  const low = word.toLowerCase();
  const multi = DB.settings.digraph ? ['sch', 'ch', 'au', 'ei', 'eu'] : [];
  let i = 0;
  while (i < word.length) {
    const m = multi.find(d => low.startsWith(d, i));
    const len = m ? m.length : 1;
    units.push({ text: word.slice(i, i + len), start: i });
    i += len;
  }
  return units;
}

/** True if this unit may be the missing piece with the current switches. */
function unitAllowed(unit) {
  const c = canonical(unit.text);
  if (UMLAUTS.includes(c)) return DB.settings.umlaut;
  return BASE_LETTERS.includes(c) || DIGRAPHS.includes(c);
}
