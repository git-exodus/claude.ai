# ABC-Finger

Eine Lern-App für Kinder von 3 bis 5 Jahren (Android, Hochformat): Buchstaben mit dem Finger
nachmalen und in einem Bilderrätsel den fehlenden Buchstaben eines Wortes finden. Unter
„Meine Buchstaben“ wählt man, welche Buchstaben geübt werden (alle oder z. B. nur A, B, C).

**Stand: Version 0.2.** Die App ist eine einzige HTML-Seite ohne Bilder, Schriften oder Töne von außen
(Buchstaben werden aus Strichdaten gezeichnet, Bilder sind Emojis, Töne werden per Code erzeugt) und
wird als Android-APK ausgeliefert. Sie braucht kein Internet.

Diese Datei soll jeder späteren Sitzung reichen, um ohne Vorwissen weiterzuarbeiten.
**Wer etwas ändert, hält diese Datei aktuell.** Die Regeln für die Zusammenarbeit mit dem Auftraggeber
stehen in `CLAUDE.md` im Repo-Wurzelordner und in `burgwacht/README.md` Abschnitt 2 – sie gelten hier genauso.

---

## 1. Schnellstart

```bash
cd abc-app && python3 build.py                       # baut die App-Seite aus src/
```

```bash
cd "$(mktemp -d)" && /pfad/zum/repo/abc-app/tests/run.sh   # alle Prüfungen (erwartet: 76 passed, 0 failed)
```

```bash
cd abc-app && ./build-apk.sh                         # baut ABC-Finger.apk (Android-SDK nötig, siehe burgwacht/README.md 4.3)
```

APK kurz prüfen:

```bash
/opt/android-sdk/build-tools/34.0.0/aapt2 dump badging ABC-Finger.apk | head -1
/opt/android-sdk/build-tools/34.0.0/apksigner verify --verbose ABC-Finger.apk | head -1   # "Verifies"
```

Ausliefern: `ABC-Finger.apk` mit SendUserFile an den Auftraggeber schicken. Ein Artefakt (Browser-Link)
gibt es für diese App **nicht** – der Auftraggeber wollte nur die APK.

---

## 2. Ordnerstruktur

```
abc-app/
├── README.md              diese Datei
├── build.py               setzt src/ zur fertigen Seite zusammen
├── build-apk.sh           build.py + Gradle-Build + Kopie nach ABC-Finger.apk
├── ABC-Finger.apk         ERZEUGT: Debug-signierte Android-App (wird mit eingecheckt)
├── src/
│   ├── page.html          Markup: Start, Meine Buchstaben, Übersicht, Nachmalen, Lückenspiel, Einstellungen
│   ├── style.css          alle Styles
│   └── js/                App-Code, siehe Abschnitt 3
├── android/               minimales Android-Projekt (WebView + Sprachausgabe)
│   └── app/src/main/
│       ├── assets/index.html                     ERZEUGT: die fertige Seite
│       ├── java/com/abcfinger/app/MainActivity.java
│       └── res/           App-Symbol (mipmap-xxxhdpi, 192 px), Theme
└── tests/
    ├── run.sh             baut und führt die Prüfungen aus
    └── suite.js           alle Prüfungen (Playwright, headless Chromium)
```

`android/app/src/main/assets/index.html` nie von Hand ändern – immer `src/` bearbeiten und neu bauen.

---

## 3. Code

Alle Dateien in `src/js/` werden in Namensreihenfolge in **einen** Funktionsrumpf geklebt (wie bei
Burgwacht): Was eine Datei oben deklariert, ist in allen späteren sichtbar.

| Datei | Inhalt |
|---|---|
| `01-words.js` | `VERSION`, die 300 Wörter mit Emoji (`WORDS`, nach Anfangsbuchstaben), Buchstabenlisten, Bildwort je Buchstabe (`LETTER_WORD`), `INSIDE_OK`, Sprechnamen |
| `02-glyphs.js` | Buchstabenformen als Striche (`UPPER`, `LOWER`), Helfer `P/A/S`, `glyphOf(text)`, `resample()` |
| `03-state.js` | Speicherstand `DB` (Einstellungen, nachgemalte Buchstaben, Sterne, Auswahl), Schreibweise (`spell`, `spellWord`), `tokenize`, `unitAllowed`, Auswahl (`selectedSymbols`, `allSelected`), Wortlisten je Buchstabe (`wordPlaces`, `wordsFor`) |
| `04-audio.js` | Sprachausgabe `speak()` (Android-Brücke oder Web Speech), Töne `SFX` per WebAudio |
| `05-ui.js` | Farben je Buchstabe, `wordSVG`/`textSVG` (Buchstaben als SVG aus den Strichen), Bildschirmwechsel, Konfetti |
| `06-letters.js` | Buchstaben-Übersicht (nur gewählte Buchstaben, Kacheln mit Stern) |
| `06-pick.js` | „Meine Buchstaben“: Auswahl, Alle/Keine, Vorschau auf der Startkarte |
| `07-trace.js` | Nachmalen: Zeichnen, Fingerverfolgung, Abschluss, Wortgalerie |
| `08-gap.js` | Lückenspiel: Runde bauen, Auswahl, Sterne |
| `09-main.js` | Startseite, Eltern-Einstellungen, Zurück-Taste, Hauptschleife, Start |
| `99-debug.js` | `window.__abc` für die Tests |

### 3.1 Buchstabenformen

Koordinaten in „Glyph-Einheiten“: y = 0 obere Linie, 45 Mittellinie, 100 Grundlinie, 135 Unterlänge.
Ein Buchstabe ist eine Liste von Strichen **in Schreibreihenfolge**, jeder Strich eine Punktliste **in
Schreibrichtung**. Ein Strich mit nur einem Punkt ist ein Tupfen (i-Punkt, Umlaut-Punkte). Umlaute
entstehen aus dem Grundbuchstaben plus zwei Punkten (`withDots`). Doppellaute (Au, Sch …) und Wörter
setzt `glyphOf` aus Einzelbuchstaben zusammen. Neue oder geänderte Formen immer mit einem Übersichtsbild
prüfen (Startpunkt, Richtung, Reihenfolge) – Buchstaben werden nirgends mit einer Schrift gezeichnet.

### 3.2 Nachmalen (`07-trace.js`)

| Wert | Bedeutung |
|---|---|
| `CP_STEP = 4` | Abstand der Prüfpunkte auf einem Strich (Glyph-Einheiten) |
| `TOLERANCE = 21` | so weit darf der Finger neben der Linie sein (Großbuchstabe ist 100 hoch) |
| `MIN_TOL_PX = 30` | Toleranz mindestens 30 CSS-Pixel |
| `LOOKAHEAD = 9` | so viele Prüfpunkte darf der Finger vorausspringen (verhindert Abkürzungen) |
| `IDLE_DEMO = 2.5` | nach so vielen Sekunden ohne Berührung zeigt ein gelber Punkt den Weg |

Ein Strich beginnt nur am nummerierten Startpunkt (1,3 × Toleranz). Finger heben behält den
Fortschritt. Kritzeln über das Feld bewirkt nichts. Fertig → Konfetti, Stern in der Übersicht,
unten erscheint die **Wortgalerie** mit allen Wörtern des Buchstabens (antippen = vorlesen), und die
Sprachausgabe sagt „E wie Ente, Ei, Eis, Eule, Elefant, Erdbeere“ (höchstens `SPOKEN_WORDS = 6`
Wörter, das Bildwort zuerst) bzw. „X, wie in Taxi, Axt, Hexe“.

### 3.3 Lückenspiel (`08-gap.js`)

Bild + Wort mit Lücke + drei Buchstaben zum Antippen. Richtig → Buchstabe erscheint, Konfetti,
Stern, „Super! Maus“, nach 2,3 s neue Runde. Falsch → Knopf wackelt und wird blass, keine Strafe.

- **Alle Buchstaben gewählt:** beliebiges Wort, beliebige erlaubte Stelle fehlt; die letzten 20
  Wörter kommen nicht wieder.
- **Einige gewählt (z. B. nur E oder A, B, C):** nur Wörter dieser Buchstaben, es fehlt der gewählte
  Buchstabe am Wortanfang („_NTE“). Die Wörter laufen als gemischter Stapel: jedes einmal, dann neu
  gemischt, nie dasselbe Wort zweimal hintereinander. Ausnahmen (`INSIDE_OK`): X, Y, Ä, Ö, Ü, ß und
  Ch dürfen auch mitten im Wort fehlen (TA_I, BA_Y, B_R, BU_), weil kaum ein Wort damit anfängt.

Welche Stelle fehlen darf, regeln außerdem die Schalter:
Umlaute (Ä Ö Ü ß) nur mit „Umlaute“, Sch/Ch/Au/Ei/Eu als ein Stück nur mit „Doppellaute“; ein
fehlender Doppellaut hat immer einen anderen Doppellaut unter den falschen Antworten.

### 3.4 Einstellungen für Eltern

Zahnrad auf der Startseite **1,2 s gedrückt halten** (damit das Kind nichts verstellt).
Schalter: Groß/Klein (ABC/abc), Umlaute, Doppellaute, Ton und Sprache. Start: ABC, Umlaute aus,
Doppellaute aus, Ton an. Im Kleinmodus behalten Nomen ihren großen Anfangsbuchstaben („Maus“),
einzelne Buchstaben sind klein; fehlt der erste Buchstabe, sind alle drei Antworten groß.

### 3.5 Meine Buchstaben (`06-pick.js`)

Dritte Karte auf der Startseite, für das Kind frei bedienbar. Kacheln an/aus tippen, „Alle“ und
„Keine“. Gilt für Übersicht, Nachmalen (Weiter/Zurück laufen nur durch die gewählten) und Lückenspiel.
Ist nichts gewählt (oder nur Buchstaben, deren Schalter aus ist), gelten alle. Die Startkarte zeigt
„Alle“ oder die ersten vier gewählten Buchstaben.

### 3.6 Wörter je Buchstabe

`wordPlaces(symbol)` liefert alle Wörter eines Buchstabens samt Stelle der Lücke: normalerweise
Wörter, die damit anfangen; bei `INSIDE_OK` auch solche, in denen er steckt (erstes Vorkommen).
Mit Doppellauten an gehören Sch-Wörter zu Sch, nicht zu S (ebenso Au/Ei/Eu). Anzahl ohne Umlaute
und Doppellaute: A14 B23 C4 D10 E13 F17 G12 H18 I3 J5 K24 L12 M19 N8 O7 P21 Q2 R13 S27 T19 U3 V4
W11 X3 Y6 Z10. Emojis dürfen doppelt vorkommen (Wunsch des Auftraggebers), müssen aber zum Wort passen.

### 3.7 Speicher

`localStorage['abc-finger-v1']`: `settings`, `traced` (Schlüssel = Buchstabe wie angezeigt, also „A“
und „a“ getrennt; ß nur einmal), `stars`, `selected` (Liste der gewählten Buchstaben oder `null` =
alle). `loadDB()` prüft jedes Feld; Spielstände aus 0.1 laden weiter.

### 3.8 Android

`MainActivity` zeigt `assets/index.html` in einer WebView. Weil die WebView kein `speechSynthesis`
hat, gibt es die Brücke `window.Android.speak(text)` mit der Android-Sprachausgabe (Deutsch, Tempo 0,85).
Das Manifest braucht dafür den `<queries>`-Eintrag für `TTS_SERVICE` (Android 11+). Die Zurück-Taste
ruft `window.__back()`: Einstellungen schließen → Nachmalen zur Übersicht → Übersicht/Rätsel/
Auswahl zum Start → App beenden. Paket `com.abcfinger.app`, minSdk 24, Hochformat.

---

## 4. Version erhöhen

| Stelle | Beispiel |
|---|---|
| `src/js/01-words.js` → `VERSION` | `const VERSION = '0.2';` (erscheint in den Einstellungen) |
| `android/app/build.gradle` → `versionCode` (+1) und `versionName` | `versionCode 2`, `versionName '0.2'` |

Vor größeren Runden ein Backup nach `Backup/abc-app-v<Version>/` als eigenen Commit (wie bei Burgwacht).

---

## 5. Tests

`tests/run.sh` aus einem Scratch-Ordner (Bilder landen im aktuellen Ordner). 76 Prüfungen, u. a.:
300 Wörter mit Bild, jedes Wort in der Liste seines Anfangsbuchstabens, jede Liste fehlt wirklich an
diesem Buchstaben, X/Y-Listen, jeder Buchstabe hat Wörter, alle Formen in beiden Modi, Kachelzahl je Schalter (26/30/31/35), **alle 35
Buchstaben in beiden Modi echt mit der Maus nachgemalt**, Kritzeln/Abkürzung/falsche Reihenfolge
zählen nicht, Finger heben, Tupfen, Knöpfe, 1.500 Zufallsrunden im Lückenspiel (Antwort dabei, drei
verschiedene, Schalter und Schreibweise beachtet), richtige/falsche Antwort, Zahnrad halten,
Einstellungen bleiben nach Neustart, Zurück-Taste, „Meine Buchstaben“ (Alle/Keine/Antippen,
Vorschau, bleibt nach Neustart, Übersicht und Weiter nur durch die Auswahl), nur E gewählt → alle
E-Wörter einmal, dann wieder, nie zweimal hintereinander, A+B+C gemischt, X mitten im Wort, Sch,
Wortgalerie mit Vorlesen, keine Skriptfehler.

---

## 6. Bekannte Grenzen

- **Nur im Browser-Emulator getestet**, nie auf einem echten Handy. Die Sprachausgabe der APK
  (Android-Brücke) ist ungetestet; sie braucht eine installierte deutsche Stimme. Wie die
  Stimme „Sch“, „Ch“ oder „Eu“ ausspricht, ist offen.
- **Qualle 🪼** ist ein neues Emoji (2022) und fehlt auf älteren Android-Versionen eventuell. Alle
  anderen gibt es seit 2020 oder länger (Esel und Nest wurden in 0.2 deshalb entfernt).
- Für **X** gibt es kein Wort, das damit anfängt („X, wie in Taxi“); **Q** hat nur 2 Wörter,
  **I** und **U** je 3, **C** und **V** je 4.
- Die APK ist ein Debug-Build (zum Installieren „Unbekannte Apps installieren“ erlauben).

---

## 7. Versionsgeschichte

| Version | Inhalt |
|---|---|
| 0.1 | Erste Fassung: Nachmalen (A–Z, Umlaute, Doppellaute, groß/klein), Lückenspiel mit 100 Wörtern, Eltern-Einstellungen, Sprachausgabe, APK |
| 0.2 | „Meine Buchstaben“ (Auswahl), Üben aller Wörter eines Buchstabens im Lückenspiel, Wortgalerie nach dem Nachmalen, 300 Wörter |

## 8. Offene Punkte und Ideen

- Rückmeldung des Auftraggebers vom echten Handy (Größe, Toleranz, Stimme) steht aus.
- Seltene Buchstaben (C, I, Q, U, V) könnten mit doppelt genutzten Emojis mehr Wörter bekommen
  (z. B. Uhu 🦉, Quietscheente 🦆) – nur nach Zustimmung.
