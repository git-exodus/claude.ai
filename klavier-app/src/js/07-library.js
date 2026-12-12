// ---------------------------------------------------------------------------
// Song library: built-in songs (songs/*.mid, embedded by build.py as BUILTIN_SONGS)
// plus imported songs, kept in localStorage.
//
// Stored form (key klavierherz.songs): [{ name, score: packScore(...), hands: {assign, split} }].
// Version 1.0 stored [{ name, data: base64 MIDI }]; such entries are still read.
// Imports are stored as the compact score (not the original file), so a large
// MusicXML file takes little space.
// ---------------------------------------------------------------------------

const STORE_KEY = 'klavierherz.songs';

const library = {
  /**
   * [{ name, builtin, group, stars, score, hands }] in display order: built-in first (songs.json order:
   * group 'lernen', 'main', 'extra', 'melodie', 'episch', 'spiele', 'fortgeschritten', 'schwer', 'sehrschwer', 'stimmung'), then imports (group 'import') in load order.
   * stars: difficulty from songs.json; null for imports (estimated on first use, see starsOf).
   */
  list: [],

  load() {
    this.list = [];
    for (const s of BUILTIN_SONGS) {
      try {
        const score = parseMidi(fromBase64(s.data));
        this.list.push({ name: s.name, builtin: true, group: s.group || 'main', stars: typeof s.stars === 'number' ? s.stars : null, score, hands: defaultHands(score) });
      } catch (e) { /* a broken built-in file is skipped; the tests catch this */ }
    }
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch (e) { saved = []; }
    if (!Array.isArray(saved)) saved = [];
    for (const s of saved) {
      try {
        if (s.score) this.list.push({ name: s.name, builtin: false, group: 'import', stars: null, score: unpackScore(s.score), hands: s.hands });
        else if (s.data) { const score = parseMidi(fromBase64(s.data)); this.list.push({ name: s.name, builtin: false, group: 'import', stars: null, score, hands: defaultHands(score) }); }
      } catch (e) { /* unreadable entry: skipped, the rest still loads */ }
    }
  },

  save() {
    const own = this.list.filter(s => !s.builtin).map(s => ({ name: s.name, score: packScore(s.score), hands: s.hands }));
    localStorage.setItem(STORE_KEY, JSON.stringify(own));
  },

  /** Makes the playable { song, steps } of an entry. Throws on unusable data. */
  open(entry) {
    const song = songFromScore(entry.score, entry.name, entry.hands);
    return { song, steps: buildSteps(song) };
  },

  /**
   * Adds an imported score under the file name without its extension; a name already in the
   * list gets " (2)", " (3)" ... appended. Checks that it gives a playable song first.
   * Returns the index of the new entry. Throws a German message if it cannot be used or saved.
   */
  add(fileName, score, hands) {
    songFromScore(score, fileName, hands);                       // validates; throws if nothing playable
    const base = fileName.replace(/\.(mid|midi|kar|musicxml|xml|mxl)$/i, '').trim() || 'Stück';
    let name = base, i = 2;
    while (this.list.some(s => s.name === name)) name = base + ' (' + (i++) + ')';
    this.list.push({ name, builtin: false, group: 'import', stars: null, score, hands });
    try {
      this.save();
    } catch (e) {
      this.list.pop();
      throw new Error('Der Speicher der App ist voll. Das Stück wurde nicht gespeichert.');
    }
    return this.list.length - 1;
  },
};

function fromBase64(b64) {
  const s = atob(b64), d = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) d[i] = s.charCodeAt(i);
  return d;
}
