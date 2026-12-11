// ---------------------------------------------------------------------------
// Start-up, plus a small hook for the automated tests (window.__kh).
// ---------------------------------------------------------------------------

app.init();

window.__kh = {
  app, keyboard, library, parseMidi, songFromMidi, buildSteps, noteName, VERSION,
  /** Classes of the key `midi`, e.g. "key white on R". */
  keyClass: midi => keyboard.keys.get(midi).className,
};
