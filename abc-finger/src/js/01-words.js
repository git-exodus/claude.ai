/*
 * 01-words.js – word collection and letter data (no side effects).
 *
 * WORDS        the 300 picture words for the gap game ("Buchstabe fehlt") and the
 *              word gallery on the tracing screen, grouped by first letter.
 *              Each entry: [word, emoji]. Words are stored in normal German
 *              spelling (nouns capitalised). An emoji may appear twice.
 *              X has no word of its own: Taxi, Hexe and Axt carry it.
 * BASE_LETTERS A–Z, always active.
 * UMLAUTS      Ä Ö Ü ß, active when the parent switch "Umlaute" is on.
 * DIGRAPHS     Au Ei Eu Sch Ch, active when the parent switch "Doppellaute" is on.
 * LETTER_WORD  which word belongs to a symbol on the tracing screen
 *              ("A wie Apfel"); `inside: true` means the symbol is not at the
 *              start of the word ("X wie in Taxi").
 */

const VERSION = '0.3';

const WORDS = [
  // A
  ['Apfel', '🍎'], ['Auto', '🚗'], ['Affe', '🐒'], ['Ameise', '🐜'], ['Ananas', '🍍'], ['Anker', '⚓'],
  ['Arm', '💪'], ['Auge', '👁️'], ['Avocado', '🥑'], ['Ampel', '🚦'], ['Angel', '🎣'], ['Adler', '🦅'],
  ['Axt', '🪓'], ['Astronaut', '🧑‍🚀'],
  // B
  ['Ball', '⚽'], ['Baum', '🌳'], ['Banane', '🍌'], ['Bär', '🐻'], ['Biene', '🐝'], ['Buch', '📖'], ['Brot', '🍞'],
  ['Blume', '🌸'], ['Baby', '👶'], ['Bus', '🚌'], ['Boot', '⛵'], ['Brille', '👓'], ['Birne', '🍐'],
  ['Berg', '⛰️'], ['Brezel', '🥨'], ['Burg', '🏰'], ['Bett', '🛏️'], ['Ballon', '🎈'], ['Bonbon', '🍬'],
  ['Blitz', '⚡'], ['Besen', '🧹'], ['Badewanne', '🛁'], ['Brücke', '🌉'],
  // C
  ['Clown', '🤡'], ['Cowboy', '🤠'], ['Computer', '💻'], ['Croissant', '🥐'],
  // D
  ['Dino', '🦕'], ['Delfin', '🐬'], ['Drache', '🐉'], ['Dose', '🥫'], ['Daumen', '👍'], ['Donut', '🍩'],
  ['Dusche', '🚿'], ['Diamant', '💎'], ['Dromedar', '🐪'], ['Detektiv', '🕵️'],
  // E
  ['Ente', '🦆'], ['Ei', '🥚'], ['Eis', '🍦'], ['Eule', '🦉'], ['Elefant', '🐘'], ['Erdbeere', '🍓'],
  ['Eichhörnchen', '🐿️'], ['Eimer', '🪣'], ['Engel', '👼'], ['Erde', '🌍'], ['Eisbär', '🐻‍❄️'],
  ['Einhorn', '🦄'], ['Eidechse', '🦎'],
  // F
  ['Fisch', '🐟'], ['Frosch', '🐸'], ['Fuchs', '🦊'], ['Feuer', '🔥'], ['Fahrrad', '🚲'], ['Fuß', '🦶'],
  ['Flugzeug', '✈️'], ['Fee', '🧚'], ['Feder', '🪶'], ['Fenster', '🪟'], ['Fahne', '🚩'], ['Fledermaus', '🦇'],
  ['Feuerwehr', '🚒'], ['Flamingo', '🦩'], ['Fallschirm', '🪂'], ['Feuerwerk', '🎆'], ['Fernseher', '📺'],
  // G
  ['Giraffe', '🦒'], ['Gabel', '🍴'], ['Geschenk', '🎁'], ['Gurke', '🥒'], ['Gespenst', '👻'], ['Gitarre', '🎸'],
  ['Glocke', '🔔'], ['Gorilla', '🦍'], ['Geld', '💰'], ['Gewitter', '⛈️'], ['Grille', '🦗'],
  ['Gänseblümchen', '🌼'],
  // H
  ['Hund', '🐕'], ['Haus', '🏠'], ['Hase', '🐰'], ['Herz', '❤️'], ['Hut', '🎩'], ['Huhn', '🐔'], ['Hexe', '🧙‍♀️'],
  ['Hand', '✋'], ['Hammer', '🔨'], ['Hai', '🦈'], ['Hubschrauber', '🚁'], ['Honig', '🍯'], ['Hamster', '🐹'],
  ['Hahn', '🐓'], ['Handy', '📱'], ['Hirsch', '🦌'], ['Hotel', '🏨'], ['Hummer', '🦞'],
  // I
  ['Igel', '🦔'], ['Insel', '🏝️'], ['Insekt', '🐛'],
  // J
  ['Jacke', '🧥'], ['Jojo', '🪀'], ['Junge', '👦'], ['Jeans', '👖'], ['Jongleur', '🤹'],
  // K
  ['Katze', '🐱'], ['Kuh', '🐄'], ['Käse', '🧀'], ['Kuchen', '🍰'], ['Krone', '👑'], ['Kerze', '🕯️'],
  ['Kamel', '🐫'], ['Känguru', '🦘'], ['Kirsche', '🍒'], ['Kiwi', '🥝'], ['Koala', '🐨'], ['Krokodil', '🐊'],
  ['Kürbis', '🎃'], ['Kamera', '📷'], ['Kaktus', '🌵'], ['Keks', '🍪'], ['Knochen', '🦴'], ['Kartoffel', '🥔'],
  ['Kleid', '👗'], ['Krake', '🐙'], ['Krebs', '🦀'], ['Kran', '🏗️'], ['Kanu', '🛶'], ['Krankenwagen', '🚑'],
  // L
  ['Löwe', '🦁'], ['Lama', '🦙'], ['Lampe', '💡'], ['Leiter', '🪜'], ['Lutscher', '🍭'], ['Löffel', '🥄'],
  ['Lastwagen', '🚚'], ['Lupe', '🔍'], ['Laub', '🍂'], ['Leopard', '🐆'], ['Laterne', '🏮'], ['Lineal', '📏'],
  // M
  ['Maus', '🐭'], ['Mond', '🌙'], ['Milch', '🥛'], ['Möhre', '🥕'], ['Mütze', '🧢'], ['Marienkäfer', '🐞'],
  ['Melone', '🍉'], ['Mais', '🌽'], ['Muschel', '🐚'], ['Motorrad', '🏍️'], ['Mädchen', '👧'], ['Mann', '👨'],
  ['Mund', '👄'], ['Magnet', '🧲'], ['Mango', '🥭'], ['Meer', '🌊'], ['Medaille', '🏅'], ['Mikrofon', '🎤'],
  ['Muffin', '🧁'],
  // N
  ['Nase', '👃'], ['Nudel', '🍝'], ['Nuss', '🥜'], ['Nashorn', '🦏'], ['Nadel', '🪡'], ['Nikolaus', '🎅'],
  ['Nilpferd', '🦛'], ['Nacht', '🌃'],
  // O
  ['Oma', '👵'], ['Opa', '👴'], ['Ohr', '👂'], ['Orange', '🍊'], ['Olive', '🫒'], ['Otter', '🦦'],
  ['Osterhase', '🐇'],
  // P
  ['Pferd', '🐴'], ['Pilz', '🍄'], ['Pizza', '🍕'], ['Pinguin', '🐧'], ['Pommes', '🍟'], ['Panda', '🐼'],
  ['Papagei', '🦜'], ['Pfau', '🦚'], ['Pflaster', '🩹'], ['Pinsel', '🖌️'], ['Pirat', '🏴‍☠️'], ['Polizei', '🚓'],
  ['Popcorn', '🍿'], ['Puzzle', '🧩'], ['Paket', '📦'], ['Pfirsich', '🍑'], ['Prinzessin', '👸'], ['Pony', '🐎'],
  ['Paprika', '🫑'], ['Palme', '🌴'], ['Pfanne', '🍳'],
  // Q
  ['Qualle', '🪼'], ['Quadrat', '🟦'],
  // R
  ['Rakete', '🚀'], ['Regen', '🌧️'], ['Ring', '💍'], ['Rose', '🌹'], ['Roboter', '🤖'], ['Regenbogen', '🌈'],
  ['Regenschirm', '☂️'], ['Ratte', '🐀'], ['Rucksack', '🎒'], ['Roller', '🛴'], ['Radio', '📻'],
  ['Rennauto', '🏎️'], ['Reis', '🍚'],
  // S
  ['Sonne', '☀️'], ['Stern', '⭐'], ['Schaf', '🐑'], ['Schiff', '🚢'], ['Schnecke', '🐌'], ['Socke', '🧦'],
  ['Schuh', '👟'], ['Schlange', '🐍'], ['Schmetterling', '🦋'], ['Schildkröte', '🐢'], ['Schere', '✂️'],
  ['Schlüssel', '🔑'], ['Schneemann', '☃️'], ['Schwein', '🐷'], ['Spinne', '🕷️'], ['Salat', '🥗'],
  ['Seife', '🧼'], ['Stuhl', '🪑'], ['Schokolade', '🍫'], ['Sofa', '🛋️'], ['Schwan', '🦢'], ['Stift', '✏️'],
  ['Säge', '🪚'], ['Schlitten', '🛷'], ['Ski', '🎿'], ['Skorpion', '🦂'], ['Spiegel', '🪞'],
  // T
  ['Tiger', '🐯'], ['Tomate', '🍅'], ['Torte', '🎂'], ['Taxi', '🚕'], ['Teddy', '🧸'], ['Tasse', '☕'],
  ['Teller', '🍽️'], ['Telefon', '☎️'], ['Traktor', '🚜'], ['Trommel', '🥁'], ['Trompete', '🎺'], ['Tür', '🚪'],
  ['Tannenbaum', '🎄'], ['Taube', '🕊️'], ['Trauben', '🍇'], ['Taschenlampe', '🔦'], ['Tulpe', '🌷'],
  ['Tor', '🥅'], ['Tennisball', '🎾'],
  // U
  ['Uhr', '⌚'], ['Ufo', '🛸'], ['Unterhose', '🩲'],
  // V
  ['Vogel', '🐦'], ['Vulkan', '🌋'], ['Violine', '🎻'], ['Vampir', '🧛'],
  // W
  ['Wal', '🐳'], ['Wurm', '🪱'], ['Wolke', '☁️'], ['Wolf', '🐺'], ['Wurst', '🌭'], ['Waffel', '🧇'],
  ['Wecker', '⏰'], ['Würfel', '🎲'], ['Wald', '🌲'], ['Wasser', '💧'], ['Wolle', '🧶'],
  // Y
  ['Yoga', '🧘'],
  // Z
  ['Zebra', '🦓'], ['Zug', '🚂'], ['Zahn', '🦷'], ['Zitrone', '🍋'], ['Zelt', '⛺'], ['Zauberstab', '🪄'],
  ['Ziege', '🐐'], ['Zwiebel', '🧅'], ['Zirkus', '🎪'], ['Zeitung', '📰'],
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
  X: { word: 'Taxi', inside: true }, Y: { word: 'Yoga' }, Z: { word: 'Zebra' },
  'Ä': { word: 'Bär', inside: true }, 'Ö': { word: 'Löwe', inside: true },
  'Ü': { word: 'Mütze', inside: true }, 'ß': { word: 'Fuß', inside: true },
  Au: { word: 'Auto' }, Ei: { word: 'Eis' }, Eu: { word: 'Eule' }, Sch: { word: 'Schaf' },
  Ch: { word: 'Buch', inside: true },
};

/**
 * Symbols that may be missing anywhere in a word, not only at its start,
 * because (almost) no word starts with them: X in Taxi, Y in Teddy, ä in Bär,
 * ch in Buch. All other symbols are practised as the first letter ("_NTE").
 */
const INSIDE_OK = ['X', 'Y', 'Ä', 'Ö', 'Ü', 'ß', 'Ch'];

/** What the speech output says for a symbol (letter names, not sounds). */
const SPOKEN_NAME = { 'ß': 'Eszett', Y: 'Ypsilon', Sch: 'Sch', Ch: 'Ch' };

/** Emoji of a word, or '' if the word is unknown. */
function emojiOf(word) {
  const entry = WORDS.find(w => w[0] === word);
  return entry ? entry[1] : '';
}

/* ---------- numbers, colours, shapes (added in 0.3) ---------- */

/** Spoken number words, index = number (1–20). */
const NUMBER_WORDS = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn',
  'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn', 'zwanzig'];

/** Numbers 1–20 as strings (they are traced and chosen like letters). */
const NUMBERS = Array.from({ length: 20 }, (_, i) => String(i + 1));

/** Things that are counted in the number games (easy to tell apart, look nice in a group). */
const COUNT_EMOJIS = ['🍎', '🐥', '⭐', '🎈', '🐞', '🍓', '🐟', '🌸', '🚗', '🦆', '🍪', '🐸', '🍌', '🐱', '⚽'];

/**
 * Colours for the colour game: name, CSS colour, and the adjective form after
 * "den" ("Tippe auf den roten Ballon"). lila and rosa do not change.
 */
const COLORS = [
  { name: 'Rot', css: '#e8312f', adj: 'roten' },
  { name: 'Blau', css: '#2f6fe8', adj: 'blauen' },
  { name: 'Gelb', css: '#ffd21f', adj: 'gelben' },
  { name: 'Grün', css: '#2fb344', adj: 'grünen' },
  { name: 'Orange', css: '#ff8a1f', adj: 'orangen' },
  { name: 'Lila', css: '#8e44d6', adj: 'lila' },
  { name: 'Rosa', css: '#ff8fc8', adj: 'rosa' },
  { name: 'Braun', css: '#8b5a2b', adj: 'braunen' },
  { name: 'Schwarz', css: '#222222', adj: 'schwarzen' },
  { name: 'Weiß', css: '#ffffff', adj: 'weißen' },
];

/** Shapes: key, name with article (for "Wo ist der Kreis?"). Their strokes are in 02-glyphs.js. */
const SHAPES = [
  { key: 'kreis', name: 'Kreis', art: 'der' },
  { key: 'quadrat', name: 'Quadrat', art: 'das' },
  { key: 'dreieck', name: 'Dreieck', art: 'das' },
  { key: 'rechteck', name: 'Rechteck', art: 'das' },
  { key: 'stern', name: 'Stern', art: 'der' },
  { key: 'herz', name: 'Herz', art: 'das' },
  { key: 'raute', name: 'Raute', art: 'die' },
];
