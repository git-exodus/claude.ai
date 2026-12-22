/*
 * 01-words.js – word collection and letter data (no side effects).
 *
 * WORDS        the picture words for the gap game ("Buchstabe fehlt") and the
 *              picture card on the tracing screen. Each entry: [word, emoji].
 *              Words are stored in normal German spelling (nouns capitalised).
 * BASE_LETTERS A–Z, always active.
 * UMLAUTS      Ä Ö Ü ß, active when the parent switch "Umlaute" is on.
 * DIGRAPHS     Au Ei Eu Sch Ch, active when the parent switch "Doppellaute" is on.
 * LETTER_WORD  which word belongs to a symbol on the tracing screen
 *              ("A wie Apfel"); `inside: true` means the symbol is not at the
 *              start of the word ("X wie in Taxi").
 */

const VERSION = '0.1';

const WORDS = [
  ['Apfel', '🍎'], ['Auto', '🚗'], ['Affe', '🐒'], ['Ameise', '🐜'], ['Ananas', '🍍'],
  ['Ball', '⚽'], ['Baum', '🌳'], ['Banane', '🍌'], ['Bär', '🐻'], ['Biene', '🐝'],
  ['Buch', '📖'], ['Brot', '🍞'], ['Blume', '🌸'],
  ['Clown', '🤡'],
  ['Dino', '🦕'], ['Delfin', '🐬'], ['Drache', '🐉'],
  ['Ente', '🦆'], ['Ei', '🥚'], ['Eis', '🍦'], ['Esel', '🫏'], ['Eule', '🦉'], ['Elefant', '🐘'],
  ['Fisch', '🐟'], ['Frosch', '🐸'], ['Fuchs', '🦊'], ['Feuer', '🔥'], ['Fahrrad', '🚲'],
  ['Giraffe', '🦒'], ['Gabel', '🍴'], ['Geschenk', '🎁'], ['Gurke', '🥒'],
  ['Hund', '🐕'], ['Haus', '🏠'], ['Hase', '🐰'], ['Herz', '❤️'], ['Hut', '🎩'], ['Huhn', '🐔'],
  ['Igel', '🦔'], ['Insel', '🏝️'],
  ['Jacke', '🧥'],
  ['Katze', '🐱'], ['Kuh', '🐄'], ['Käse', '🧀'], ['Kuchen', '🍰'], ['Krone', '👑'], ['Kerze', '🕯️'],
  ['Löwe', '🦁'], ['Lama', '🦙'], ['Lampe', '💡'],
  ['Maus', '🐭'], ['Mond', '🌙'], ['Milch', '🥛'], ['Möhre', '🥕'], ['Mütze', '🧢'],
  ['Nase', '👃'], ['Nest', '🪺'], ['Nudel', '🍝'],
  ['Oma', '👵'], ['Opa', '👴'], ['Ohr', '👂'], ['Orange', '🍊'],
  ['Pferd', '🐴'], ['Pilz', '🍄'], ['Pizza', '🍕'], ['Pinguin', '🐧'], ['Pommes', '🍟'],
  ['Qualle', '🪼'],
  ['Rakete', '🚀'], ['Regen', '🌧️'], ['Ring', '💍'], ['Rose', '🌹'], ['Roboter', '🤖'],
  ['Sonne', '☀️'], ['Stern', '⭐'], ['Schaf', '🐑'], ['Schiff', '🚢'], ['Schnecke', '🐌'],
  ['Socke', '🧦'], ['Schuh', '👟'],
  ['Tiger', '🐯'], ['Tomate', '🍅'], ['Torte', '🎂'], ['Taxi', '🚕'], ['Teddy', '🧸'],
  ['Uhr', '⏰'], ['Ufo', '🛸'],
  ['Vogel', '🐦'], ['Vulkan', '🌋'],
  ['Wal', '🐳'], ['Wurm', '🪱'], ['Wolke', '☁️'], ['Wolf', '🐺'], ['Wurst', '🌭'],
  ['Hexe', '🧙‍♀️'],
  ['Zebra', '🦓'], ['Zug', '🚂'], ['Zahn', '🦷'], ['Zitrone', '🍋'],
  // Word 100: the list shown to the client had 99 words and none with ß,
  // so this one completes the 100 and gives the ß switch a word.
  ['Fuß', '🦶'],
];

const BASE_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const UMLAUTS = ['Ä', 'Ö', 'Ü', 'ß'];
const DIGRAPHS = ['Au', 'Ei', 'Eu', 'Sch', 'Ch'];

/** Symbol (canonical spelling as above) -> picture word for the tracing screen. */
const LETTER_WORD = {
  A: { word: 'Apfel' }, B: { word: 'Ball' }, C: { word: 'Clown' }, D: { word: 'Dino' },
  E: { word: 'Ente' }, F: { word: 'Fisch' }, G: { word: 'Giraffe' }, H: { word: 'Hund' },
  I: { word: 'Igel' }, J: { word: 'Jacke' }, K: { word: 'Katze' }, L: { word: 'Lama' },
  M: { word: 'Maus' }, N: { word: 'Nase' }, O: { word: 'Oma' }, P: { word: 'Pilz' },
  Q: { word: 'Qualle' }, R: { word: 'Rakete' }, S: { word: 'Sonne' }, T: { word: 'Tiger' },
  U: { word: 'Uhr' }, V: { word: 'Vogel' }, W: { word: 'Wal' },
  X: { word: 'Taxi', inside: true }, Y: { word: 'Teddy', inside: true }, Z: { word: 'Zebra' },
  'Ä': { word: 'Bär', inside: true }, 'Ö': { word: 'Löwe', inside: true },
  'Ü': { word: 'Mütze', inside: true }, 'ß': { word: 'Fuß', inside: true },
  Au: { word: 'Auto' }, Ei: { word: 'Eis' }, Eu: { word: 'Eule' }, Sch: { word: 'Schaf' },
  Ch: { word: 'Buch', inside: true },
};

/** What the speech output says for a symbol (letter names, not sounds). */
const SPOKEN_NAME = { 'ß': 'Eszett', Y: 'Ypsilon', Sch: 'Sch', Ch: 'Ch' };

/** Emoji of a word, or '' if the word is unknown. */
function emojiOf(word) {
  const entry = WORDS.find(w => w[0] === word);
  return entry ? entry[1] : '';
}
