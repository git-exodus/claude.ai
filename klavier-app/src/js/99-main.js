// ---------------------------------------------------------------------------
// Start-up, plus a small hook for the automated tests (window.__kh).
// ---------------------------------------------------------------------------

app.init();

/** Called by the Android app when a file arrives via "Öffnen mit" or "Teilen" (bytes as base64). */
window.__importShared = (fileName, b64) => app.importBytes(fileName, fromBase64(b64));

/** Android back button: closes the hand dialog or the options window if open. Returns true if it handled the press. */
window.__back = () => {
  if (handsDialog.isOpen()) { handsDialog.close(null); return true; }
  if (app.optionsOpen()) { app.closeOptions(); return true; }
  return false;
};

window.__kh = {
  app, audio, keyboard, library, handsDialog, parseMidi, parseMusicXml, parseAny, detectKind, songFromScore,
  defaultHands, handsAreClear, packScore, unpackScore, buildSteps, noteName, VERSION,
  difficultyFeatures, estimateStars, starText, starsOf,
  /** Classes of the key `midi`, e.g. "key white on R". */
  keyClass: midi => keyboard.keys.get(midi).className,
};
