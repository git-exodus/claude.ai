# ABC-Finger

Eine Lern-App für Kinder von 3 bis 5 Jahren (Android, Hochformat, auch als Claude-Artefakt). Spiele:
Buchstaben nachmalen, Buchstabe fehlt, Anlaute, Groß & klein, Mein Name (nachmalen), Zahlen
(nachmalen, zählen, „Wie viele?“), Formen (nachmalen, finden), Farben, Schatten-Rätsel, Memory.
Unter „Meine Auswahl“ wählt man, welche Buchstaben und Zahlen geübt werden.

**Stand: Version 0.3.** Die App ist eine einzige HTML-Seite ohne Bilder, Schriften oder Töne von außen
(Buchstaben werden aus Strichdaten gezeichnet, Bilder sind Emojis, Töne werden per Code erzeugt) und
wird als Android-APK und als Claude-Artefakt ausgeliefert. Sie braucht kein Internet.

Diese Datei soll jeder späteren Sitzung reichen, um ohne Vorwissen weiterzuarbeiten.
**Wer etwas ändert, hält diese Datei aktuell.** Die Regeln für die Zusammenarbeit mit dem Auftraggeber
stehen in `CLAUDE.md` im Repo-Wurzelordner.

---

## 1. Schnellstart

```bash
cd abc-finger && python3 build.py                    # baut die App-Seite aus src/
```

```bash
cd "$(mktemp -d)" && /pfad/zum/repo/abc-finger/tests/run.sh   # alle Prüfungen (erwartet: 130 passed, 0 failed)
```

```bash
cd abc-finger && ./build-apk.sh                      # baut ABC-Finger.apk (Android-SDK nötig, siehe burgwacht/README.md 4.3)
```

APK kurz prüfen:

```bash
/opt/android-sdk/build-tools/34.0.0/aapt2 dump badging ABC-Finger.apk | head -1
/opt/android-sdk/build-tools/34.0.0/apksigner verify --verbose ABC-Finger.apk | head -1   # "Verifies"
```

Ausliefern:
- `ABC-Finger.apk` mit SendUserFile an den Auftraggeber schicken.
- `abc-finger.html` (von `build.py` erzeugt) als `index.html` auf das **bestehende** Artefakt
  **https://claude.ai/artifact/Jhh4qRKBn8hE1owkC54c8u** (Slug `8f59ccb5-56d0-4f65-82d7-361c3d05b40e`)
  veröffentlichen – mit `slug` und aktueller `base_version`, sonst entsteht ein neuer Link. Seit 0.2
  gewünscht (anfangs war nur die APK vereinbart).

---

## 2. Ordnerstruktur

```
abc-finger/
├── README.md              diese Datei
├── build.py               setzt src/ zur fertigen Seite zusammen (APK-Seite + abc-finger.html)
├── abc-finger.html        ERZEUGT: Seite für das Claude-Artefakt (wie die APK-Seite + Suchbeschreibung)
├── build-apk.sh           build.py + Gradle-Build + Kopie nach ABC-Finger.apk
├── ABC-Finger.apk         ERZEUGT: Debug-signierte Android-App (wird mit eingecheckt)
├── src/
│   ├── page.html          Markup: Start, Untermenü, Auswahl, Übersicht, Nachmalen, Lückenspiel, Rätsel, Zählen, Memory, Einstellungen
│   ├── style.css          alle Styles
│   └── js/                App-Code, siehe Abschnitt 3
├── android/               minimales Android-Projekt (WebView + Sprachausgabe)
│   └── app/src/main/
│       ├── assets/index.html                     ERZEUGT: die fertige Seite
│       ├── java/com/abcfinger/app/MainActivity.java
│       └── res/           App-Symbol (mipmap-xxxhdpi, 192 px), Theme
├── backup/                Kopien früherer Versionen (v0.1, v0.2)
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
| `01-words.js` | `VERSION`, die 300 Wörter mit Emoji (`WORDS`, nach Anfangsbuchstaben), Buchstabenlisten, Bildwort je Buchstabe (`LETTER_WORD`), `INSIDE_OK`, Sprechnamen, Zahlwörter (`NUMBER_WORDS`), Zählbilder, Farben (`COLORS`), Formen (`SHAPES`) |
| `02-glyphs.js` | Buchstabenformen als Striche (`UPPER`, `LOWER`), Ziffern (`DIGITS`), Formen (`SHAPE_STROKES`, `shapeGlyph`), Helfer `P/A/S`, `glyphOf(text)`, `resample()` |
| `03-state.js` | Speicherstand `DB` (Einstellungen, nachgemalte Buchstaben, Sterne, Auswahl, Zahlen, Name, Memory-Größe), `cleanName`, `selectedNumbers`, Schreibweise (`spell`, `spellWord`), `tokenize`, `unitAllowed`, Auswahl (`selectedSymbols`, `allSelected`), Wortlisten je Buchstabe (`wordPlaces`, `wordsFor`) |
| `04-audio.js` | Sprachausgabe `speak()` (Android-Brücke oder Web Speech), Töne `SFX` per WebAudio |
| `05-ui.js` | Farben je Buchstabe, `wordSVG`/`textSVG` (Buchstaben als SVG aus den Strichen), `shapeSVG`, Bildschirmwechsel, Konfetti |
| `06-letters.js` | Übersicht zum Nachmalen: Buchstaben, Zahlen oder Formen (`overviewMode`), Kacheln mit Stern |
| `06-pick.js` | „Meine Auswahl“: Buchstaben und Zahlen 1–20, je Alle/Keine, Vorschau auf der Startkarte |
| `07-trace.js` | Nachmalen in vier Modi (`TRACE_MODES`: letters, numbers, shapes, name): Zeichnen, Fingerverfolgung, Abschluss, Wortgalerie bzw. Zählen der Bilder |
| `08-gap.js` | Lückenspiel: Runde bauen, Auswahl, Sterne |
| `09-main.js` | Startseite, Untermenüs (`MENUS`), „Mein Name“, Hinweis-Fenster, Eltern-Einstellungen, Zurück (`backTarget`, `goBack`), Hauptschleife |
| `10-quiz.js` | Ein Bildschirm für alle Antipp-Rätsel (`QUIZ_GAMES`): anlaut, shadow, howmany, case, colors, shapes |
| `11-count.js` | Zählen durch Antippen |
| `12-memory.js` | Memory |
| `98-start.js` | ruft `start()` auf – als letzte App-Datei, damit alle Spiele vorher ihren Zustand angelegt haben |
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

### 3.5 Meine Auswahl (`06-pick.js`)

Breite Karte unten auf der Startseite, für das Kind frei bedienbar. Oben die Buchstaben, darunter die
Zahlen 1–20 (`DB.numbers`, gilt für Zahlen malen, Zählen, Wie viele?), je mit „Alle“/„Keine“. Kacheln an/aus tippen, „Alle“ und
„Keine“. Gilt für Übersicht, Nachmalen (Weiter/Zurück laufen nur durch die gewählten) und Lückenspiel.
Ist nichts gewählt (oder nur Buchstaben, deren Schalter aus ist), gelten alle. Die Startkarte zeigt
„Alle“ oder die ersten vier gewählten Buchstaben.

### 3.6 Wörter je Buchstabe

`wordPlaces(symbol)` liefert alle Wörter eines Buchstabens samt Stelle der Lücke: normalerweise
Wörter, die damit anfangen; bei `INSIDE_OK` auch solche, in denen er steckt (erstes Vorkommen).
Mit Doppellauten an gehören Sch-Wörter zu Sch, nicht zu S (ebenso Au/Ei/Eu). Anzahl ohne Umlaute
und Doppellaute: A14 B23 C4 D10 E13 F17 G12 H18 I3 J5 K24 L12 M19 N8 O7 P21 Q2 R13 S27 T19 U3 V4
W11 X3 Y6 Z10. Emojis dürfen doppelt vorkommen (Wunsch des Auftraggebers), müssen aber zum Wort passen.

### 3.7 Spiele aus 0.3

Startseite: 2 Spalten mit 10 Spielkacheln + „Meine Auswahl“. „Zahlen“ und „Formen“ öffnen ein Untermenü.
Alle Spiele geben Sterne (gemeinsamer Zähler `DB.stars`). 🏠 führt immer zur Startseite, die
Android-Zurück-Taste einen Schritt hoch (`backTarget`): Nachmalen → Übersicht → Untermenü/Start,
Zählen und „Wie viele?“/„Formen finden“ → Untermenü, andere Spiele → Start.

| Spiel | Ablauf | Werte |
|---|---|---|
| Zahlen malen | wie Buchstaben; 10–20 aus zwei Ziffern. Fertig → so viele Bilder, die nacheinander aufleuchten, während „eins, zwei, …“ gesagt wird, dann „sieben!“ | `COUNT_STEP = 850` ms |
| Zählen | n Bilder (gewählte Zahlen) locker im Raster; jedes Antippen zählt laut weiter, dann große Zahl + Stern, neue Runde | `COUNT_NEXT = 2600` ms |
| Wie viele? | n Bilder, drei Zahlen zur Wahl (falsche liegen nahe bei n) | |
| Anlaute | großer Buchstabe, „Was fängt mit M an?“, drei Bilder. Zählt der **Anlaut**: Schaf ist kein S-Wort, Auto kein A-Wort (`firstSound`). Falsche Bilder fangen nie mit dem Buchstaben oder einem ähnlich klingenden an (`SOUND_ALIKE`: F/V, C/K/Z, I/Y, E/Ä). Nutzt die gewählten Buchstaben, die Anlaut-Wörter haben (nicht X, Ä, Ö, Ü, ß, Ch) | |
| Groß & klein | großer Buchstabe → kleinen finden oder umgekehrt („Wo ist das kleine A?“); ohne ß | |
| Mein Name | Name aus den Einstellungen (nur Buchstaben, max. 12, erster groß, `cleanName`) als ein Stück nachmalen, „Super, Max!“. Ohne Namen: Hinweis für die Eltern | `NAME_MAX = 12` |
| Formen malen | Kreis, Quadrat, Dreieck, Rechteck, Stern, Herz, Raute (je ein Strich, ohne Schreiblinien); Abkürzen geht nicht | |
| Formen finden | „Wo ist der Kreis?“, drei Formen in zufälligen Farben | |
| Farben | „Tippe auf den roten Ballon!“, drei Ballons; 10 Farben (`COLORS` mit gebeugter Form) | |
| Schatten | Bild als schwarzer Schatten (CSS `brightness(0)`), drei Bilder; richtig → Bild wird farbig | |
| Memory | Paare finden; Start 3 Paare, nach jedem Sieg +1 bis 6 (6–12 Karten, `DB.memoryPairs`); falsches Paar dreht nach 1 s zurück | `MEMORY_MIN/MAX` |

Alle Antipp-Rätsel laufen über `10-quiz.js` (falsch → Knopf wackelt und wird blass, richtig →
Konfetti, Stern, nach 2,3 s neue Runde, nie zweimal dieselbe Runde hintereinander).

### 3.8 Speicher

`localStorage['abc-finger-v1']`: `settings`, `traced` (Schlüssel = Buchstabe wie angezeigt, also „A“
und „a“ getrennt, ß nur einmal; Zahlen `#7`, Formen `form:kreis`, Name `name`), `stars`, `selected`
(gewählte Buchstaben oder `null` = alle), `numbers` (gewählte Zahlen oder `null`), `name`,
`memoryPairs`. `loadDB()` prüft jedes Feld; Spielstände aus 0.1 und 0.2 laden weiter.

### 3.9 Android

`MainActivity` zeigt `assets/index.html` in einer WebView. Weil die WebView kein `speechSynthesis`
hat, gibt es die Brücke `window.Android.speak(text)` mit der Android-Sprachausgabe (Deutsch, Tempo 0,85).
Das Manifest braucht dafür den `<queries>`-Eintrag für `TTS_SERVICE` (Android 11+). Die Zurück-Taste
ruft `window.__back()`: Hinweis/Einstellungen schließen, sonst einen Schritt hoch (siehe 3.7), auf der
Startseite App beenden. Paket `com.abcfinger.app`, minSdk 24, Hochformat.

---

## 4. Version erhöhen

| Stelle | Beispiel |
|---|---|
| `src/js/01-words.js` → `VERSION` | `const VERSION = '0.3';` (erscheint in den Einstellungen) |
| `android/app/build.gradle` → `versionCode` (+1) und `versionName` | `versionCode 3`, `versionName '0.3'` |

Vor größeren Runden ein Backup nach `backup/v<Version>/` als eigenen Commit (Befehl in `../CLAUDE.md`).

---

## 5. Tests

`tests/run.sh` aus einem Scratch-Ordner (Bilder landen im aktuellen Ordner). 130 Prüfungen, u. a.:
300 Wörter mit Bild, jedes Wort in der Liste seines Anfangsbuchstabens, jede Liste fehlt wirklich an
diesem Buchstaben, X/Y-Listen, jeder Buchstabe hat Wörter, alle Formen in beiden Modi, Kachelzahl je Schalter (26/30/31/35), **alle 35
Buchstaben in beiden Modi echt mit der Maus nachgemalt**, Kritzeln/Abkürzung/falsche Reihenfolge
zählen nicht, Finger heben, Tupfen, Knöpfe, 1.500 Zufallsrunden im Lückenspiel (Antwort dabei, drei
verschiedene, Schalter und Schreibweise beachtet), richtige/falsche Antwort, Zahnrad halten,
Einstellungen bleiben nach Neustart, Zurück-Taste, „Meine Buchstaben“ (Alle/Keine/Antippen,
Vorschau, bleibt nach Neustart, Übersicht und Weiter nur durch die Auswahl), nur E gewählt → alle
E-Wörter einmal, dann wieder, nie zweimal hintereinander, A+B+C gemischt, X mitten im Wort, Sch,
Wortgalerie mit Vorlesen; seit 0.3: alter Spielstand lädt, alle 20 Zahlen und 7 Formen nachgemalt,
Zählen der Bilder nach dem Nachmalen, Name (bereinigt, groß/klein, Hinweis ohne Namen), Zahlen-Auswahl,
Zählspiel, je 150 Zufallsrunden aller 6 Rätsel, Anlaut-Regeln, Ablauf richtig/falsch, gesprochene
Fragen, Zurück-Ziele, Memory (Paare, Zurückdrehen, Sieg, 6/8/12 Karten), keine Skriptfehler.

---

## 6. Bekannte Grenzen

- **Nur im Browser-Emulator getestet**, nie auf einem echten Handy. Die Sprachausgabe der APK
  (Android-Brücke) ist ungetestet; sie braucht eine installierte deutsche Stimme. Wie die
  Stimme „Sch“, „Ch“ oder „Eu“ ausspricht, ist offen.
- **Qualle 🪼** ist ein neues Emoji (2022) und fehlt auf älteren Android-Versionen eventuell. Alle
  anderen gibt es seit 2020 oder länger (Esel und Nest wurden in 0.2 deshalb entfernt).
- **Ton im Artefakt:** Die Browser-Sprachausgabe hängt vom Gerät ab; ungetestet.
- **Zahl 1 beim Zählen:** Die große Zahl am Ende verdeckt bei wenigen Bildern kurz die Bilder (gewollt, verschwindet mit der neuen Runde).
- Für **X** gibt es kein Wort, das damit anfängt („X, wie in Taxi“); **Q** hat nur 2 Wörter,
  **I** und **U** je 3, **C** und **V** je 4.
- Die APK ist ein Debug-Build (zum Installieren „Unbekannte Apps installieren“ erlauben).

---

## 7. Versionsgeschichte

| Version | Inhalt |
|---|---|
| 0.1 | Erste Fassung: Nachmalen (A–Z, Umlaute, Doppellaute, groß/klein), Lückenspiel mit 100 Wörtern, Eltern-Einstellungen, Sprachausgabe, APK |
| 0.2 | „Meine Buchstaben“ (Auswahl), Üben aller Wörter eines Buchstabens im Lückenspiel, Wortgalerie nach dem Nachmalen, 300 Wörter |
| 0.3 | Zahlen 1–20 (nachmalen, zählen, Wie viele?), Anlaute, Groß & klein, Mein Name, Formen (malen, finden), Farben, Schatten, Memory, „Meine Auswahl“ mit Zahlen, neue Startseite, Claude-Artefakt; behoben: Zahnrad war von der Überschrift verdeckt |

## 8. Offene Punkte und Ideen

- Rückmeldung des Auftraggebers vom echten Handy (Größe, Toleranz, Stimme) steht aus.
- Seltene Buchstaben (C, I, Q, U, V) könnten mit doppelt genutzten Emojis mehr Wörter bekommen
  (z. B. Uhu 🦉, Quietscheente 🦆) – nur nach Zustimmung.
