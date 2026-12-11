# Klavierherz

Android-App zum Klavierlernen. Sie zeigt eine Klaviatur mit allen 88 Tasten und markiert für jede Note,
welche Taste gespielt wird: **rechte Hand blau, linke Hand grün**, gehaltene Töne heller.
Stücke werden als MIDI- oder MusicXML-Dateien importiert und bleiben in der App gespeichert.

Aktuelle Version: **1.2.0**

## 1. Bedienung

| Element | Funktion |
|---|---|
| Auswahlfeld oben | Stück wählen (eingebaute Stücke zuerst, dann die importierten) |
| 📂 Stück laden | MIDI- oder MusicXML-Datei vom Handy wählen; sie wird geprüft, gespeichert und geöffnet |
| ◀ Zurück / Weiter ▶ | einen Schritt zurück / vor; die neuen Töne erklingen kurz (höchstens 3 s) |
| ▶ Start / ⏸ Stopp | automatisch abspielen ab dem aktuellen Schritt; am Ende wieder von vorn |
| Tempo | 20 % bis 150 % in 10er-Schritten für das automatische Abspielen und die Tonlänge |
| 🔊 Ton an / 🔇 Ton aus | Klang ein-/ausschalten |
| − 1× + | Zoom der Klaviatur: 1× (alle 88 Tasten), 2×, 3×; vergrößert seitlich mit dem Finger verschiebbar |

- **Ein Schritt** ist jeder Moment, in dem mindestens eine neue Taste angeschlagen wird – beide Hände
  zusammen. Töne, die innerhalb einer 1/32-Note beginnen, zählen als gleichzeitig.
- **Anzeige oben:** „Takt x · Schritt y von n“ und die Namen der neuen Töne je Hand (z. B. „Rechts: Cis4“).
  Deutsche Notennamen (H statt B, Cis, Fis …), C4 = eingestrichenes c (mittleres C).
- **Auf der Taste** steht der Notenname als kleines Schild in der Farbe der Hand; bei schwarzen Tasten
  direkt unter der Taste. Jedes C trägt grau seinen Namen (C1 … C8) zur Orientierung.
- **Nächster Schritt:** Unter der Klaviatur zeigt ein kleines „^“ in der Farbe der Hand auf jede Taste,
  die im nächsten Schritt angeschlagen wird (Streifen von 14 px unter den Tasten). Beim letzten Schritt
  gibt es keins.
- **Zoom folgt:** Ist die Klaviatur vergrößert, rollt sie beim Weiterschalten und Abspielen von selbst zu
  den gespielten Tasten. Passen angeschlagene und gehaltene Tasten nicht zusammen ins Bild, gehen die
  angeschlagenen vor; passen auch die nicht, die der rechten Hand.
- **Tastenform:** Die Höhe der Klaviatur richtet sich nach der Tastenbreite (weiße Taste 5-mal so lang
  wie breit, schwarze 62 % so lang wie weiße), damit sie bei jedem Zoom wie ein Klavier aussieht. Bei 1×
  ist die Klaviatur deshalb flach und steht senkrecht mittig.
- Die App läuft nur **quer**. Der Bildschirm bleibt an, solange sie offen ist.

## 2. Import

**Drei Wege, ein Ablauf.** Eine Datei kommt über **„Stück laden“** (Dateiauswahl), über **„Öffnen mit
Klavierherz“** (Dateimanager, Downloads, Mail …) oder über **„Teilen → Klavierherz“** (z. B. WhatsApp).
Bei den beiden letzten liest die Android-Hülle (`MainActivity`) die Datei und übergibt sie der Seite
(`window.__importShared(name, base64)`, höchstens 8 MB). Läuft die App schon, kommt die Datei in dieselbe
App (`singleTask`). Danach:

1. **Format am Inhalt erkennen** (nicht an der Endung): `MThd` = MIDI, `PK` = MXL (gepacktes MusicXML),
   `<?xml`/`<score-partwise` = MusicXML (UTF-8 oder UTF-16). Sonst Fehlermeldung.
2. **Einlesen** in eine neutrale „Partitur“ aus Spuren (Spur = Name + Noten).
3. **Hände:** Sind es genau zwei Spuren ohne Schlagzeug, gilt 1. Spur = rechts, 2. Spur = links, ohne Rückfrage.
   Sonst öffnet sich der **Hände-Dialog**: je Spur Name, Notenzahl, Tonumfang und Auswahl
   *Rechte Hand / Linke Hand / Beide (teilen) / Weglassen*; bei „Beide“ zusätzlich der Teilungspunkt
   (C2 bis C6, vorbelegt mittleres C: ab dieser Taste rechts). Vorbelegung: 1 Spur = teilen;
   sonst erste Spur rechts, weitere links, Schlagzeug weglassen. „Übernehmen“ ist gesperrt, solange
   alle Spuren weggelassen sind. „Abbrechen“ oder die Zurück-Taste speichern nichts.
4. **Speichern** unter dem Dateinamen ohne Endung (doppelte Namen bekommen „ (2)“ …) und öffnen.

**MIDI** (`.mid`, `.midi`, `.kar`; Typ 0 und 1):
- Eine Spur mit mehreren Kanälen (typisch für Typ 0) wird je Kanal zu einer eigenen Spur
  („Name · Kanal n“). Kanal 10 = Schlagzeug.
- Tempowechsel werden beachtet (ohne Angabe 120 Viertel/min); Taktart = die erste (ohne Angabe 4/4),
  sie bestimmt nur die Taktnummer.
- Eine Note ohne passendes „Aus“ klingt eine Viertel lang (nicht bis zum Ende der Spur).
- Abgelehnt mit Meldung: Typ 2, SMPTE-Zeit, Dateien ohne Noten.

**MusicXML** (`.musicxml`, `.xml`, `.mxl`; Format *partwise*, wie es MuseScore, Finale, Sibelius … speichern):
- Jedes System jeder Stimme wird eine Spur: Klavier mit zwei Systemen = „Klavier · oben“ (rechts) und
  „Klavier · unten“ (links), also ohne Rückfrage.
- Beachtet: Akkorde, Haltebögen (auch wenn das Bogen-Ende in der Datei fehlt), mehrere Stimmen
  (`backup`/`forward`), Triolen, Wechsel der `divisions`, Tempo aus `<sound tempo>`, erste Taktart.
- Taktnummer kommt aus der Datei: ein unvollständiger erster Takt (Auftakt) ist Takt 0.
- Nicht beachtet: Wiederholungen und Sprünge (gespielt wird wie notiert, ohne Wiederholung);
  Vorschlagsnoten und Stichnoten werden übersprungen; Schlagzeug-Noten ohne Tonhöhe ebenso.
- `.mxl` wird in der App entpackt (`DecompressionStream`, ab Android-WebView/Chrome 103). Auf älteren
  Handys kommt die Meldung, die Datei als unkomprimiertes `.musicxml` zu speichern.

**Gespeichert** wird nicht die Originaldatei, sondern die eingelesene Partitur in kompakter Form samt
Hände-Wahl (`localStorage`, Schlüssel `klavierherz.songs`: `[{name, score, hands}]`). So belegt auch eine
große MusicXML-Datei wenig Platz. Einträge von Version 1.0 (`{name, data}` = MIDI als Base64) werden
weiter gelesen. Ist der Speicher voll, kommt eine Meldung und nichts wird gespeichert.
Löschen der App-Daten löscht auch die importierten Stücke.

**Nicht unterstützt** (bewusst): Fotos/PDF von Noten und Audio (MP3/WAV) – automatische Erkennung wäre
ungenau; solche Stücke werden von Hand übertragen (wie „Herbstliebe“).

## 3. Eingebaute Stücke

Reihenfolge und angezeigte Namen stehen in `songs/songs.json` (`[{"file": "x.mid", "title": "X"}]`).
Eine `.mid` in `songs/`, die dort fehlt, kommt ans Ende; ihr Name ist der Dateiname mit großem
Anfangsbuchstaben.

| Stück | Schritte | Herkunft |
|---|---|---|
| Herbstliebe | 549 | Übertragen aus den Notenbildern des Auftraggebers (A-Dur, 3/4, 100 Viertel/min); linke Hand wegen „8ba“ eine Oktave tiefer als geschrieben. Per Anhören (WAV) als richtig bestätigt. |
| Nebelmorgen | 129 | eigenes Stück, a-Moll, ruhig, gebrochene Akkorde |
| Stille Felder | 37 | eigenes Stück, G-Dur, weite offene Akkorde, ruhige Spielmusik-Stimmung (keine Kopie) |
| Regen am Fenster | 49 | eigenes Stück, d-Moll, 3/4 |
| Abschied | 129 | eigenes Stück, e-Moll |
| Laternen im Schnee | 97 | eigenes Stück, g-Moll, 6/8 |
| Alle meine Entchen | 27 | Volkslied, einfach |
| Hänschen klein | 49 | Volkslied, einfach |
| Bruder Jakob | 32 | Volkslied, einfach |
| Morgen kommt der Weihnachtsmann | 42 | Volkslied, einfach |
| Happy Birthday | 29 | einfach |
| Ode an die Freude | 62 | Beethoven, einfach |
| We Wish You a Merry Christmas | 32 | Volkslied, einfach |
| Stille Nacht | 139 | Gruber, einfach |
| Jingle Bells | 66 | Pierpont, einfach |
| Oh When the Saints | 60 | Spiritual, einfach |
| Amazing Grace | 51 | leicht fortgeschritten |
| Auld Lang Syne | 58 | leicht fortgeschritten |
| Greensleeves | 109 | leicht fortgeschritten |
| Guten Abend, gut’ Nacht (Brahms) | 60 | leicht fortgeschritten |
| Menuett G-Dur (Petzold) | 67 | leicht fortgeschritten |
| Eine kleine Nachtmusik (Thema) | 37 | Mozart, leicht fortgeschritten |
| Kanon in D (Pachelbel) | 81 | leicht fortgeschritten |
| Morgenstimmung (Grieg) | 56 | leicht fortgeschritten |
| In der Halle des Bergkönigs (Grieg) | 163 | leicht fortgeschritten, wird schneller |
| Für Elise (Anfang) | 92 | Beethoven, leicht fortgeschritten |

Alle Stücke außer Herbstliebe sind zweistimmige Klavier-Bearbeitungen (Spur 1 rechte Hand, Spur 2 linke Hand),
vereinfacht und aus dem Gedächtnis geschrieben, nicht aus einer Notenausgabe: Melodie und Harmonien können
in Einzelheiten vom Original abweichen. Die Melodien sind gemeinfrei; die Bearbeitungen sind eigene.
Die Skripte, die die MIDI-Dateien erzeugt haben, liegen nicht im Repository. Herbstliebe stammt aus den
Noten des Auftraggebers; die Rechte daran sind nicht geprüft.

## 4. Aufbau

```
klavier-app/
  src/page.html        Bildschirm (Markup)
  src/style.css        alle Stile
  src/js/*.js          Code, in Namensreihenfolge zu EINEM Funktionsbereich verbunden
    01-midi.js         MIDI lesen -> Partitur (VERSION steht hier)
    02-musicxml.js     Format erkennen, MusicXML/MXL lesen (inkl. Entpacken) -> Partitur
    03-score.js        Partitur + Hände-Wahl -> Stück (Sekunden), Vorbelegung, kompakt speichern
    04-steps.js        Schritte bilden, gehaltene Töne, Notennamen
    05-audio.js        Klang (Web Audio, synthetischer Klavierton, keine Klangdateien)
    06-keyboard.js     88 Tasten, Markierung, Zoom, Mitlaufen, Tastenproportionen
    07-library.js      eingebaute + importierte Stücke, Speichern
    08-hands.js        Hände-Dialog beim Import
    09-app.js          Bedienung: Auswahl, Import, Weiter/Zurück, Abspielen, Tempo, Ton
    99-main.js         Start, Übergabe von Android (__importShared, __back), Test-Zugang window.__kh
  songs/*.mid          eingebaute Stücke (build.py bettet sie ein)
  songs/songs.json     Reihenfolge und Namen der eingebauten Stücke
  build.py             src/ + songs/ -> android/app/src/main/assets/index.html (erzeugt, nicht bearbeiten)
  build-apk.sh         build.py + Gradle -> Klavierherz.apk
  android/             Android-Hülle: WebView, die index.html lädt; MainActivity öffnet die Dateiauswahl,
                       nimmt „Öffnen mit“/„Teilen“ entgegen und leitet die Zurück-Taste an die Seite
  tests/run.sh         baut und prüft alles (Playwright, Chromium im Querformat 780×360)
  tests/fixtures/      Testdateien: piano.musicxml (Klavier, 2 Systeme, Auftakt, Akkord, Bogen …) und piano.mxl
  Klavierherz.apk      fertige App (Debug-signiert)
```

Nur `src/`, `songs/`, `android/app/src/main/java` und `android/app/src/main/res` von Hand bearbeiten.

## 5. Bauen, Testen, Ausliefern

```bash
cd /tmp/irgendwo && /home/user/claude.ai/klavier-app/tests/run.sh    # erwartet: 92 passed, 0 failed
/home/user/claude.ai/klavier-app/build-apk.sh                          # baut Klavierherz.apk
```

- Android-SDK wie bei Burgwacht (`/opt/android-sdk`, Gradle 8.14.3, AGP 8.7.3, Plattform 34),
  siehe `burgwacht/README.md` Abschnitt 4.3. Bricht Gradle beim ersten Lauf ab, einmal wiederholen
  (beim ersten Mal werden Bausteine geladen).
- **Version** an drei Stellen gemeinsam ändern: `src/js/01-midi.js` (`VERSION`), `src/page.html`
  (`#credit`), `android/app/build.gradle` (`versionName`, `versionCode` +1). Der Test prüft das.
- Neue Funktionen bekommen eigene Prüfungen in `tests/suite-app.js`.

## 6. Versionsgeschichte

- **1.3.0** – 25 neue eingebaute Stücke: 5 eigene, eher melancholische Stücke und 20 gemeinfreie Lieder
  (einfach bis leicht fortgeschritten), siehe Abschnitt 3. `build.py` liest Reihenfolge und Namen aus
  `songs/songs.json`. Neue Tests: Anzahl, Namen und Reihenfolge der eingebauten Stücke; jedes öffnet sich
  mit Schritten für beide Hände.

- **1.2.0** – Tempo-Regler in 10er-Schritten (20–150 %, vorher 25–150 % in 5er-Schritten);
  „^“ unter der Klaviatur zeigt die Tasten des nächsten Schritts.

- **1.1.0** – Import erweitert: MusicXML (`.musicxml`, `.xml`, `.mxl`), Hände-Dialog (je Spur rechts/links/
  teilen/weglassen, Teilungspunkt wählbar), MIDI-Kanäle als eigene Spuren, „Öffnen mit“ und „Teilen“ aus
  anderen Apps, Zurück-Taste schließt den Dialog. Fehler behoben: letzter Ton wurde am Ende des Abspielens
  abgeschnitten; Abspielen lief im Hintergrund weiter; nach einem Hänger wurden verpasste Schritte im
  Schnelldurchlauf nachgeholt; volle Speicher führten zu halb gespeicherten Stücken; MIDI-Noten ohne „Aus“
  klangen bis zum Ende; Knöpfe blieben aktiv, wenn ein Stück nicht zu öffnen war.
  Geprüft zusätzlich (nicht Teil von `run.sh`) gegen 150 echte Partituren aus der music21-Sammlung:
  131 stimmen exakt mit music21 überein, die übrigen Abweichungen liegen an Eigenheiten von music21
  (Takte durch verschobene Tempoangaben verlängert, Noten der Länge 0) oder an Haltebögen in der Datei.

- **1.0.0** – erste Version: 88 Tasten mit Handfarben und gehaltenen Tönen, Schritt für Schritt
  Weiter/Zurück, automatisches Abspielen, Tempo 25–150 %, Ton an/aus, Zoom 1×/2×/3× mit Mitlaufen,
  Tastenproportionen wie beim Klavier, MIDI-Import mit Speicherung, eingebautes Stück „Herbstliebe“.

## 7. Offene Punkte / Ideen (nicht umgesetzt, nur nach Zustimmung)

- Importierte Stücke wieder löschen oder umbenennen.
- Hände eines schon importierten Stücks nachträglich ändern (bisher nur beim Import).
- Wiederholungen in MusicXML ausschreiben.
- Schneller springen (z. B. zu einem Takt), da ein Stück Hunderte Schritte hat.
- Nicht getestet: echtes Handy (Dateiauswahl, „Öffnen mit“/„Teilen“, Klang, Lesbarkeit der Tasten bei 1×).
