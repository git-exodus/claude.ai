// ---------------------------------------------------------------------------
// Song library: built-in songs (songs/*.mid, embedded by build.py as BUILTIN_SONGS)
// plus imported MIDI files, which are kept in localStorage as base64.
// ---------------------------------------------------------------------------

const STORE_KEY = 'klavierherz.songs';

const library = {
  /** [{ name, data: base64, builtin }] in display order: built-in first, then imports in load order. */
  list: [],

  load() {
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch (e) { saved = []; }
    this.list = BUILTIN_SONGS.map(s => ({ ...s, builtin: true }))
      .concat(saved.filter(s => s && s.name && s.data).map(s => ({ name: s.name, data: s.data, builtin: false })));
  },

  save() {
    const own = this.list.filter(s => !s.builtin).map(s => ({ name: s.name, data: s.data }));
    localStorage.setItem(STORE_KEY, JSON.stringify(own));
  },

  /** Parses a song entry into { song, steps }. Throws on broken data. */
  open(entry) {
    const song = songFromMidi(parseMidi(fromBase64(entry.data)), entry.name);
    return { song, steps: buildSteps(song) };
  },

  /**
   * Imports a file's bytes. The name comes from the file name without ".mid"/".midi";
   * a name already in the list gets " (2)", " (3)" ... appended.
   * Checks the file first and throws a German error message if it cannot be used.
   * Returns the index of the new entry.
   */
  add(fileName, bytes) {
    songFromMidi(parseMidi(bytes), fileName);           // validates; throws on a bad file
    let base = fileName.replace(/\.(mid|midi|kar)$/i, '').trim() || 'Stück';
    let name = base, i = 2;
    while (this.list.some(s => s.name === name)) name = base + ' (' + (i++) + ')';
    this.list.push({ name, data: toBase64(bytes), builtin: false });
    this.save();
    return this.list.length - 1;
  },
};

function toBase64(bytes) {
  let s = '';
  const d = new Uint8Array(bytes);
  for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(b64) {
  const s = atob(b64), d = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) d[i] = s.charCodeAt(i);
  return d;
}
