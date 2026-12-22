/*
 * 99-debug.js – hooks for the automated tests (tests/*.js). Not used by the app.
 *
 * window.__abc gives the tests access to the app's data and lets them drive
 * screens without guessing pixel positions.
 */
window.__abc = {
  DB, WORDS, LETTER_WORD, UPPER, LOWER, trace, gap,
  activeSymbols, glyphOf, resample, tokenize, spell, spellWord, unitAllowed,
  openTrace, openGap, openLetters, goHome, newGapRound, changeSetting, openSettings,
  renderHome, openPick, pickAll, pickNone, togglePick, selectedSymbols, allSelected, wordPlaces, wordsFor,
  tracePhrase, openQuiz, newQuizRound, quiz, QUIZ_GAMES, anlautWords, firstSound, openCount, newCountRound, count,
  openMemory, newMemoryGame, memory, openMenu, openName, toggleNumber, pickNumbers, selectedNumbers, cleanName,
  shapeGlyph, NUMBERS, backTarget,
  screen: () => screen,
  spoken: () => lastSpoken,
  /** Current stroke checkpoints of the tracing screen in CSS pixels, relative to the canvas. */
  strokesPx: () => trace.cps.map(cps => cps.map(toPx)),
};
