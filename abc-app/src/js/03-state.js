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
 *   selected          symbols chosen on the "Meine Auswahl" screen (canonical
 *                     spelling: 'A', 'Ä', 'Sch'), or null for "all letters"
 *   numbers           numbers chosen there ('1' … '20'), or null for all
 *   name              the child's name for "Mein Name" (entered by parents)
 *   memoryPairs       pairs in the next memory game (grows after each win)
 */

const SAVE_KEY = 'abc-finger-v1';
const NAME_MAX = 12;
const MEMORY_MIN = 3, MEMORY_MAX = 6;   // memory: 6 to 12 cards

/** Keeps only letters the app can draw, at most NAME_MAX, first letter capital ("max" -> "Max"). */
function cleanName(raw) {
  const ok = [...String(raw)].filter(ch => /[A-Za-zÄÖÜäöüß]/.test(ch)).join('').slice(0, NAME_MAX);
  if (!ok) return '';
  const low = ok.toLowerCase();
  return (low[0] === 'ß' ? 'ß' : low[0].toUpperCase()) + low.slice(1);
}

function blankDB() {
  return {
    settings: { upper: true, umlaut: false, digraph: false, sound: true },
    traced: {},
    stars: 0,
    selected: null,
    numbers: null,
    name: '',
    memoryPairs: 3,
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
      if (Array.isArray(raw.selected)) {
        const known = [...BASE_LETTERS, ...UMLAUTS, ...DIGRAPHS];
        db.selected = known.filter(k => raw.selected.includes(k));
      }
      if (Array.isArray(raw.numbers)) db.numbers = NUMBERS.filter(n => raw.numbers.includes(n));
      if (typeof raw.name === 'string') db.name = cleanName(raw.name);
      if (Number.isInteger(raw.memoryPairs)) db.memoryPairs = Math.max(MEMORY_MIN, Math.min(MEMORY_MAX, raw.memoryPairs));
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

/**
 * Active symbols the child chose to practise. With nothing chosen (or only
 * symbols whose switch is off) all active symbols count.
 */
function selectedSymbols() {
  const active = activeSymbols();
  if (!DB.selected) return active;
  const chosen = active.filter(s => DB.selected.includes(s));
  return chosen.length ? chosen : active;
}

/** Numbers chosen to practise ('1' … '20'); with none chosen all count. */
function selectedNumbers() {
  if (!DB.numbers || !DB.numbers.length) return NUMBERS.slice();
  return NUMBERS.filter(n => DB.numbers.includes(n));
}

/** True if every active symbol is chosen ("Alle"). */
function allSelected() {
  return selectedSymbols().length === activeSymbols().length;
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

/**
 * Places in words where `symbol` can be the missing piece, as
 * [{ entry: [word, emoji], index }] with `index` = unit index in tokenize().
 * Symbols are practised at the start of a word; those in INSIDE_OK may also
 * sit inside (first occurrence per word). Uses the current switches, so with
 * Doppellaute on "Schaf" belongs to Sch, not to S.
 */
function wordPlaces(symbol) {
  const places = [];
  for (const entry of WORDS) {
    const units = tokenize(spellWord(entry[0]));
    const index = INSIDE_OK.includes(symbol)
      ? units.findIndex(u => canonical(u.text) === symbol)
      : (canonical(units[0].text) === symbol ? 0 : -1);
    if (index >= 0) places.push({ entry, index });
  }
  return places;
}

/** Words of a symbol for the gallery, its picture word (LETTER_WORD) first. */
function wordsFor(symbol) {
  const words = wordPlaces(symbol).map(p => p.entry);
  const main = LETTER_WORD[symbol] && LETTER_WORD[symbol].word;
  const i = words.findIndex(w => w[0] === main);
  if (i > 0) words.unshift(words.splice(i, 1)[0]);
  return words;
}
