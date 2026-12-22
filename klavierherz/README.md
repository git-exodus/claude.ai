# Klavierherz

Android-App zum Klavierlernen. Sie zeigt eine Klaviatur mit allen 88 Tasten und markiert für jede Note,
welche Taste gespielt wird: **rechte Hand blau, linke Hand grün**, gehaltene Töne heller.
Stücke werden als MIDI- oder MusicXML-Dateien importiert und bleiben in der App gespeichert.

Aktuelle Version: **0.19.0**

## 1. Bedienung

| Element | Funktion |
|---|---|
| Auswahlfeld oben | Stück wählen; vor jedem Namen die Schwierigkeit als Sterne (siehe Abschnitt 3). Gruppen nach Schwierigkeit: „Lernen“, „Leicht“, „Mittel“, „Fortgeschritten“, „Schwer“, dazu „Geladene Stücke“ (importierte) |
| 📂 Stück laden | MIDI- oder MusicXML-Datei vom Handy wählen; sie wird geprüft, gespeichert und geöffnet |
| ⏮ Anfang | Abspielen anhalten und zu Schritt 1 springen (auf schmalen Handys unter 720 px nur ⏮; dort fehlt auch das Wort „Tempo“) |
| ◀ Zurück / Weiter ▶ | einen Schritt zurück / vor; die neuen Töne erklingen kurz (höchstens 3 s) |
| ▶ Start / ⏸ Stopp | automatisch abspielen ab dem aktuellen Schritt; am Ende wieder von vorn |
| Tempo | 20 % bis 150 % in 10er-Schritten für das automatische Abspielen und die Tonlänge |
| ⚙️ | oben rechts: Klappfenster „Optionen“ mit zwei Schaltern: **Ton** (Klavierklang an/aus) und **Pause nach der Schleife** (1 s). Schließen mit „Schließen“, Tippen neben das Fenster oder der Android-Zurück-Taste. Beide Einstellungen bleiben nach einem Neustart erhalten (localStorage `klavierherz.settings`). |
| − 1× + | Zoom der Klaviatur: 1× (alle 88 Tasten), 2×, 3×; vergrößert seitlich mit dem Finger verschiebbar |
| 🔁 Schleife [von] bis [bis] | rechts in der Infozeile: Schritte von … bis … immer wiederholen (siehe unten) |
| 🎯 Mitlaufen | erscheint, wenn die vergrößerte Klaviatur von Hand verschoben wurde; schaltet das Mitlaufen wieder ein |

- **Ein Schritt** ist jeder Moment, in dem mindestens eine neue Taste angeschlagen wird – beide Hände
  zusammen. Töne, die innerhalb einer 1/32-Note beginnen, zählen als gleichzeitig.
- **Anzeige oben:** „Takt x · Schritt y von n“ und die Namen der neuen Töne je Hand (z. B. „Rechts: C#4“).
  Amerikanische Notennamen (seit 0.13.0): C, C#, D, D#, E, F, F#, G, G#, A, A#, B (B = deutsches H); C4 = mittleres C.
- **Auf der Taste** steht der Notenname als kleines Schild in der Farbe der Hand; bei schwarzen Tasten
  direkt unter der Taste. Jedes C trägt grau seinen Namen (C1 … C8) zur Orientierung.
- **Nächster Schritt:** Unter der Klaviatur zeigt ein kleines „^“ in der Farbe der Hand auf jede Taste,
  die im nächsten Schritt angeschlagen wird (Streifen von 14 px unter den Tasten). Beim letzten Schritt
  gibt es keins.
- **Zoom folgt:** Ist die Klaviatur vergrößert, rollt sie beim Weiterschalten und Abspielen von selbst zu
  den gespielten Tasten. Passen angeschlagene und gehaltene Tasten nicht zusammen ins Bild, gehen die
  angeschlagenen vor; passen auch die nicht, die der rechten Hand.
- **Schleife:** In die zwei Felder kommen Schrittnummern (wie in „Schritt y von n“). Sind sie beim
  Einschalten leer, trägt die App den aktuellen Schritt und 10 Schritte weiter ein. Liegt der aktuelle
  Schritt außerhalb, springt sie zum ersten Schritt der Schleife. Abspielen und „Weiter“ gehen nach dem
  Bis-Schritt zum Von-Schritt zurück, endlos bis Stopp; die Pause dazwischen ist so lang wie der Bis-Schritt
  im Stück, beim Abspielen plus 1 Sekunde, wenn die Option „Pause nach der Schleife“ an ist (Vorgabe: an;
  die Sekunde hängt nicht vom Tempo-Regler ab). Zahlen über dem Ende werden auf den letzten Schritt gekürzt; vertauschte Zahlen gelten richtig
  herum (beim Einschalten werden sie in den Feldern getauscht, beim Tippen nicht). Ein leeres Feld oder ein
  anderes Stück schaltet die Schleife aus. Ist sie an, leuchtet der Knopf und das 🔁 dreht sich.
- **Von Hand verschieben:** Wischt man die vergrößerte Klaviatur zur Seite (oder Mausrad), läuft sie nicht
  mehr von selbst mit, bis man „🎯 Mitlaufen“ tippt oder die Zoomstufe ändert.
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

Reihenfolge, angezeigte Namen, Gruppe und Sterne stehen in `songs/songs.json`
(`[{"file": "x.mid", "title": "X", "group": "leicht", "stars": 1.5, "origin": "extra"}]`).

**Gruppen (seit 0.11.0) nur nach Sternen:** „Lernen“ (die 14 Übungen, 0–½) ganz oben, dann
„Leicht“ ½–1½, „Mittel“ 2–2½, „Fortgeschritten“ 3–3½, „Schwer“ 4–5. Innerhalb einer Gruppe
aufsteigend nach Sternen, bei gleichen Sternen in der früheren Reihenfolge. Die früheren Gruppen
(Stücke, Kurze Melodien, Melodien, Episch, Spielmusik, Sehr fortgeschritten, Schwer, Sehr schwer,
Stimmungen) stehen nur noch als `"origin"` in `songs.json` (`"main"`, `"extra"`, `"melodie"`,
`"episch"`, `"spiele"`, `"fortgeschritten"`, `"schwer"`, `"sehrschwer"`, `"stimmung"`); die Tests
prüfen danach Länge, Tempo und Griffweite je Art. Unten in diesem Abschnitt heißen sie weiter „Art“.
Volle Fassungen haben `"origin": "voll"` und `"base"` (Name des Originals).
Eine `.mid` in `songs/`, die dort fehlt, kommt ans Ende; ihr Name ist der Dateiname mit großem
Anfangsbuchstaben. Die App startet trotz der Übungen davor mit „Herbstliebe“ (Suche nach dem Namen).

### Schwierigkeit in Sternen (seit 0.10.0)

Vor jedem Namen in der Liste stehen fünf Sternplätze als Text, weil das Auswahlfeld des Handys keine
Farben oder Bilder in Einträgen erlaubt: `★` voll, `½` halber Stern, `☆` leer (ausgegraut wirkt nur der
leere Stern). Beispiel: „★★½☆☆ Herbstliebe“. 0 Sterne = „☆☆☆☆☆“.

- Eingebaute Stücke: Wert `"stars"` in `songs/songs.json` (0 bis 5 in halben Schritten).
- Geladene Stücke (und eine eingebaute `.mid` ohne Wert): Schätzung in `src/js/10-stars.js`
  (`estimateStars`), beim ersten Anzeigen berechnet. Sie misst: dichteste Stelle (Anschläge pro
  Sekunde in einer Hand, 2-s-Fenster), Anteil gleichzeitig spielender Hände, Akkordgröße, weiteste
  Griffweite, schnelle Sprünge über eine Oktave, Länge. Formel: 0,4 × (Rate − 1) + 0,8 × beide Hände
  + 1,0 × (Akkordgröße − 1) + 0,08 × (Griff − 7 Halbtöne) + 0,03 × Sprünge/min (höchstens 30)
  + bis 0,3 für Länge über 30 s; gerundet auf halbe Sterne, ½ bis 5.
- So entstanden die Werte der eingebauten Stücke: Schätzung für jedes Stück, dann je Gruppe auf einen
  Bereich begrenzt (Kurze Melodien ½–1½, Stücke 1–3, Melodien 1–2½, Episch und Spielmusik 1–3½,
  Sehr fortgeschritten 3–4, Schwer 3½–4½, Stimmungen 2½–4, Sehr schwer +½ und dann 4½–5).
  Lernen von Hand: 0 für die ersten sieben Übungen, ½ ab dem ersten kleinen Lied.
  Die Bereiche und die Formel sind eigene Festlegungen.
- Volle Fassungen: Unterschied der Schätzung zwischen voller Fassung und Original, zum Original
  addiert, mindestens +½ und höchstens +1½.

Aktuelle Werte der Originale, nach Art (die vollen Fassungen stehen im nächsten Abschnitt):

**Lernen:** 0: 1 · Das mittlere C, 2 · C, D und E, 3 · Fünf Finger: C bis G, 4 · Linke Hand: C bis G, 5 · Lange und kurze Töne, 6 · Pausen zählen, 7 · Hände abwechselnd; ½: 8 · Mein erstes Lied, 9 · Im Dreivierteltakt, 10 · Melodie und Bass, 11 · Beide Hände zusammen, 12 · Erste Akkorde: C, F, G, 13 · Fünf Finger in G, 14 · Kleines Abschlussstück

**Stücke:** 1: Alle meine Entchen, Hänschen klein, Morgen kommt der Weihnachtsmann; 1½: Laternen im Schnee, Stille Nacht, Kanon in D (Pachelbel); 2: Nebelmorgen, Stille Felder, Regen am Fenster, Abschied, Bruder Jakob, Happy Birthday, Ode an die Freude, Oh When the Saints, Amazing Grace, Auld Lang Syne, Menuett G-Dur (Petzold), Eine kleine Nachtmusik (Thema); 2½: Herbstliebe, We Wish You a Merry Christmas, Jingle Bells, Greensleeves, Guten Abend, gut’ Nacht (Brahms), Morgenstimmung (Grieg), In der Halle des Bergkönigs (Grieg), Für Elise (Anfang)

**Extra: Kurze Melodien:** ½: Erster Schritt, Treppe hinab, Kleiner Walzer, Abendlicht, Glockenturm, Tropfen, Fünf Finger, Wiegenschritt, Mondweg, Vogelruf, Leise Schritte, Sternfunkeln, Heimweg, Spieluhr; 1: Wellen, Zwei Hände, Morgenrot, Nachtfalter, Kerzenschein, Hirtenlied, Am See, Sonnenuhr; 1½: Schaukel, Regentag, Abschiedsbrief, Graue Wolken, Kleine Fanfare, Zwielicht, Schneeflocken, Gute Nacht, Klavier

**Extra: Melodien:** 1: Weidenbaum, Möwenflug, Fischerboot, Ruinen im Abendrot, Letzte Fähre, Leuchtfeuer am Meer, Blaue Erinnerung, Stille Ebene, Wasser und Stein, Funken im Dunkel, Fallende Lichter, Leuchtende Quallen, Verblasstes Gemälde; 1½: Spiegelsee, Turmuhr, Fernweh, Kleine Uhr, Hügelland, Sternschnuppe, Altes Foto, Nebelhorn, Kirschblüte, Salzwasser, Gemaltes Echo, Roter Fächer; 2: Herbstwind, Kleiner Bach, Mondlicht über dem Dorf, Wanderlied, Regenbogen, Schattenspiel, Laternenfest, Nachtzug, Sommerabend, Lichtung, Federleicht, Eisblumen, Kaminfeuer, Dämmerstunde, Wolkenschiff, Morgentau, Brunnenplatz, Ballonfahrt, Ritterburg, Hirsch im Wald, Seidenfaden, Schaukelstuhl, Feierabend, Tiefblau; 2½: Walzer am Kanal

**Extra: Episch:** 1: Abschied der Helden, Nach der Schlacht; 1½: Feuer auf den Zinnen, Der lange Marsch; 2: Schildwall, Drachenschatten, Kriegstrommeln, Ruf des Nordens, Banner im Wind, Letztes Gefecht; 2½: Hörner im Nebel, Krönung, Eid der Wächter, Sturm auf das Tor, Das große Tor, Königreich unter dem Berg, Flammenschwinge; 3: Die letzte Festung, Klingen im Mondlicht; 3½: Ritt durch die Steppe

**Extra: Spielmusik:** 1: Glockenkäfig, Moosgrotte, Pilger der Tiefe, Lied für die Verlorenen, Kristall erlischt, Turm der Magier; 1½: Brief an die Stadt, Zerbrochene Leinwand, Reise ohne Wiederkehr, Mondpfad, Stille Höhlenstadt, Kristallvorspiel; 2: Gemälde aus Asche, Pinselstrich, Monolith, Spinnenfaden, Uhrwerkstadt, Asche und Seide, Luftschiff über den Wolken, Heimatdorf am Meer, Siegeslied der Gefährten, Zeitkompass; 2½: Mimen im Regen, Laterne der Expedition, Tanz der Farben, Seidenweberin; 3: Sommernachtsfest, Dornenkönigin; 3½: Federtanz am Feldweg, Kampf gegen den Wächter

**Extra: Sehr fortgeschritten:** 3: Glasregen, Spiegelwasser, Lied ohne Hafen, Mondscheinbrücke, Hafen im Nebel, Bergkapelle, Kompassnadel, Spieluhr im Dachboden, Tiefseeleuchten; 3½: Lampionnacht, Uhrwerk, Wanderer im Schnee, Kerzenmenuett, Neonregen, Glutwind, Wolkenbibliothek, Asche und Rosen, Seidenstraße, Taschenuhr, Sternschnuppenfang, Verlassene Station, Libellentanz, Zahnräder, Abendbrief, Schattentheater, Weiße Schwingen, Kirmes; 4: Zinnsoldaten, Steppenfuchs, Aufbruch

**Extra: Schwer:** 3½: Wüstensturm, Erinnerung an Lichter, Sonnenwende, Klagelied der Wellen, Chronik der Zeit, Requiem für einen Stern, Labyrinth aus Spiegeln, Nordlichtwalzer; 4: Kathedrale aus Eis, Turm der sieben Glocken, Lied der Leuchttürme, Gewitter über dem Moor, Mottenflug, Galopp der Funken, Flügelschlag, Der gefallene König; 4½: Tarantella der Schatten, Mitternachtszug, Eisenherz, Himmelssturm

**Extra: Sehr schwer:** 4½: Gläserne Ewigkeit, Rache des Ozeans, Hexensabbat, Ballade vom Weltenende, Sonnensturm, Perpetuum in G, Wasserspiele im Sturm, Unendlichkeit; 5: Feuersturm, Der letzte Tanz, Thron aus Blitzen, Sternenkollaps, Kristallsturm, Ikarus, Mondfinsternis, Wilde Jagd, Glutkrone, Der Drachenkönig erwacht, Der Gaukler, Totentanz der Glocken

**Extra: Stimmungen:** 2½: Zärtlichkeit, Alte Postkarten, Spukhaus, Frieden, Einsamkeit, Geheimnis, Schwerelos; 3: Verträumt, Sehnsucht, Hoffnung, Trauerzug, Dankbarkeit; 3½: Übermütiger Kobold, Unruhe, Stolz, Verliebt, Kobold im Klee; 4: Zorn, Triumph, Trotz

### Neue Melodien für Leicht und Mittel (seit 0.12.0)

30 eigene, ruhige bis melancholische Stücke (`"origin": "schoen"`, Dateien `songs/sc-*.mid`, Hilfsskript
`schoen.py` im Scratchpad). Rechte Hand ausgeschrieben, mit gewollten Pausen (Atempausen,
Auftakte nach Pausen, Echo-Stellen); linke Hand je Takt aus dem Akkord in einem festen Begleitrhythmus.
Vorbilder (Recherche): Moll/äolisch, Moll-Folgen mit einem Dur-Lichtblick, kurze wiederkehrende
Motive ohne große Sprünge, lange und kurze Töne im Wechsel, Vorhalte, Septakkorde.

| Stück | Gruppe | Takt, Tempo | Begleitung |
|---|---|---|---|
| Wehmut | Leicht | 3/4, 84 | Walzer (Bass, Oktave+Terz) |
| Regen auf dem Dach | Leicht | 4/4, 76 | gebrochene Akkorde in Vierteln |
| Kleiner Abschied | Leicht | 4/4, 72 | Bass und Quinte in Halben (mit Moll-Subdominante Fm) |
| Herbstlaub | Leicht | 3/4, 88 | Walzer |
| Spieluhr auf dem Dachboden | Leicht | 3/4, 96 | gebrochene Akkorde in Vierteln |
| Mondnacht | Leicht | 4/4, 66 | gehaltene Quinten |
| Schaukelpferd | Leicht | 6/8, 90 | Viertel-Achtel-Wiegen |
| Zinnsoldat | Leicht | 4/4, 92 | Marsch („Um-pa“) |
| Leeres Zimmer | Leicht | 4/4, 70 | einfache Ballade (Bass, Quinte, Oktave) |
| Wiegenlied für einen Stern | Leicht | 3/4, 80 | Walzer mit gehaltener Oberstimme |
| Novemberlicht | Leicht | 4/4, 72 | langsamer Tresillo (3-3-2) |
| Abendglocken | Leicht | 4/4, 84 | Bass und Oktave („Glocken“) |
| Erinnerung an den Sommer | Leicht | 3/4, 78 | Walzer mit gehaltener Oberstimme |
| Verlorene Feder | Leicht | 6/8, 84 | Viertel-Achtel-Wiegen |
| Stiller Hafen | Leicht | 4/4, 68 | gehaltene Quinten |
| Nocturne in a | Mittel | 4/4, 72 | Alberti-Bass |
| Grauer Sonntag | Mittel | 4/4, 100 | Bossa Nova, Septakkorde, synkopierte Melodie |
| Schattentanz | Mittel | 4/4, 76 | Habanera |
| Laternen am Fluss | Mittel | 4/4, 84 | Tresillo, Melodie im 3-3-2 |
| Blaue Stunde | Mittel | 4/4, 80 | Shuffle (12-Takt-Blues, zwei Durchgänge) |
| Nebelspaziergang | Mittel | 4/4, 88 | Walking Bass |
| Brief, den ich nie schrieb | Mittel | 4/4, 76 | Pop-Ballade mit vorgezogenem Schlag 3 |
| Kerzen im Fenster | Mittel | 3/4, 84 | gebrochene Achtel |
| Gezeiten | Mittel | 6/8, 96 | gebrochene Achtel |
| Graue Ballade | Mittel | 4/4, 72 | Pop-Ballade in Achteln |
| Sternwarte | Mittel | 4/4, 80 | Alberti-Bass |
| Tango im Regen | Mittel | 4/4, 80 | Habanera, Melodie mit Pausen |
| Leere Straßen | Mittel | 4/4, 84 | Walking Bass, Septakkorde |
| Sommerregen | Mittel | 4/4, 100 | Bossa Nova |
| Letzter Tanz | Mittel | 3/4, 112 | Walzer (Bass, Dreiklang) |

Sterne: Schätzung der App, begrenzt auf Leicht 1–1½ und Mittel 2–2½ (eigene Festlegung; sechs
Leicht-Stücke wurden von 2 auf 1½, fünf Mittel-Stücke von 1½ auf 2 gesetzt). Geprüft mit
`check_schoen.py` (Scratchpad): lange Melodietöne auf Zählzeiten sind Akkordtöne oder lösen sich
stufenweise auf, Hände kreuzen sich nicht, Handspanne höchstens 8 weiße Tasten, keine Doppelung von
Phrasen oder Anfängen mit allen anderen Stücken.

### Bekannte Lieder und Themen (seit 0.14.0)

300 bekannte, gemeinfreie Lieder und Themen aus den drei Listen, in 6 Etappen zu je 50 (fertig seit 0.19.0)
(`"origin": "bekannt"`, Dateien `songs/bk-*.mid`, Hilfsskript `bekannt.py` im Scratchpad):

- **Melodie:** wo es eine freie Quelle gibt, direkt daraus übernommen (music21-Korpus: Essener
  Volksliedsammlung, O'Neill, Ryan, Aird, amerikanische Pfeifermärsche; Weihnachtslieder der
  [Musikpiraten](https://github.com/musikpiraten/public-domain-season-songs) und aus
  [bbloomf/christmas-carols](https://github.com/bbloomf/christmas-carols), deren LilyPond-Dateien
  nur als Text gelesen werden (`quellen/lyread.py`, LilyPond selbst wird nicht ausgeführt); sonst
  [Mutopia](https://www.mutopiaproject.org)), mit
  `quellen/tok.py` und `quellen/dump.py` in unsere Notenschreibweise umgesetzt und in eine bequeme
  Lage transponiert (tiefster Ton ab F4). Ohne Quelle: die bekannte Fassung, aus dem Gedächtnis
  geschrieben – diese Stücke sind in der Tabelle markiert und sollten gegengehört werden.
- **Begleitung:** je Takt (4/4: je halber Takt) der passende Akkord der Tonart, automatisch aus der
  Melodie bestimmt (`harmonize`), Schluss mit Dominante vor dem letzten Takt; gespielt als Walzer,
  „Um-pa“, gebrochene Akkorde oder gehaltene Quinten. Letzter Takt: gehaltener Schlussakkord. Ein
  Ton der linken Hand, der eine Taste der rechten berühren oder überkreuzen würde, entfällt.
- **Takt:** 6/4 wird in zwei 3/4-Takte geteilt, 2/2 als 4/4 gezählt; bei Wiederholungen mit
  zweitem Schluss wird der Teil einmal gespielt, mit dem letzten Schluss. Von langen Stücken nur
  der Anfang bzw. das Hauptthema (Ausschnitt in `bekannt.py`, `cut`).
- **Sterne:** Schätzung der App (`estimateStars`), ohne Begrenzung; danach die Gruppe. Volle
  Fassungen gibt es für diese Stücke nicht.
- **Geprüft** mit `check_bekannt.py`: Hauptzählzeiten der Melodie sind Akkordtöne (oder lösen sich
  stufenweise auf), Handspanne, Tonumfang, Titel- und Melodiedoppelungen.

Ersetzt in Etappe 1 (Melodie nicht sicher bekannt und keine freie Quelle gefunden): Twinkle,
Twinkle, Little Star (gleiche Melodie wie „Morgen kommt der Weihnachtsmann“), Hänsel und Gretel, Ein
Männlein steht im Walde, Summ, summ, summ, Alle Vögel sind schon da, Weißt du, wie viel Sternlein
stehen, Hejo, spann den Wagen an, Auf der Mauer, auf der Lauer, Taler, Taler, Laterne, Laterne,
Sankt Martin; außerdem Home on the Range, She'll Be Coming 'Round the Mountain, Skip to My Lou,
Shenandoah, Loch Lomond, When Johnny Comes Marching Home, Swing Low, Down by the Riverside.
Dafür: O du lieber Augustin, Der Mai ist gekommen, Winter ade, Bunt sind schon die Wälder, Ein Jäger
aus Kurpfalz, Abend wird es wieder, Im Wald und auf der Heide, Wem Gott will rechte Gunst erweisen,
Wenn ich ein Vöglein wär, Jetzt fahrn wir übern See, Hoch soll er leben, Oh Dear, What Can the
Matter Be, Bobby Shafto, The Girl I Left Behind Me, The British Grenadiers, Garryowen, und vorgezogen
aus der Weihnachtsliste O Tannenbaum, O du fröhliche, Tochter Zion.

**Etappe 1**

| Stück | Quelle der Melodie | Takt, Tempo | Sterne, Gruppe |
|---|---|---|---|
| Kommt ein Vogel geflogen | music21-Korpus `essenFolksong/fink0.abc#565` | 3/4, 96 | 2½, Mittel |
| Fuchs, du hast die Gans gestohlen | music21-Korpus `essenFolksong/fink0.abc#124` | 2/4, 100 | 2½, Mittel |
| O du lieber Augustin | music21-Korpus `essenFolksong/erk20.abc#356` | 3/4, 120 | 2½, Mittel |
| Der Mai ist gekommen | music21-Korpus `essenFolksong/boehme20.abc#26` | 3/4, 100 | 3, Fortgeschritten |
| Kuckuck, Kuckuck, ruft’s aus dem Wald | music21-Korpus `essenFolksong/fink0.abc#422` | 3/4, 112 | 2½, Mittel |
| Winter ade | music21-Korpus `essenFolksong/boehme20.abc#135` | 3/8, 66 | 2½, Mittel |
| Der Mond ist aufgegangen | music21-Korpus `essenFolksong/boehme10.abc#199` | 4/4, 76 | 1½, Leicht |
| Bunt sind schon die Wälder | music21-Korpus `essenFolksong/fink0.abc#148` | 6/8, 60 | 1½, Leicht |
| Schlaf, Kindlein, schlaf | music21-Korpus `essenFolksong/kinder0.abc#1` | 2/4, 72 | 2, Mittel |
| Ein Jäger aus Kurpfalz | music21-Korpus `essenFolksong/erk30.abc#304` | 2/4, 100 | 2½, Mittel |
| Das Wandern ist des Müllers Lust | music21-Korpus `essenFolksong/boehme20.abc#23` | 2/4, 92 | 3, Fortgeschritten |
| Die Gedanken sind frei | music21-Korpus `essenFolksong/erk30.abc#527` | 3/4, 100 | 2½, Mittel |
| Muss i denn zum Städtele hinaus | music21-Korpus `essenFolksong/erk20.abc#206` | 2/4, 72 | 2½, Mittel |
| Kein schöner Land | music21-Korpus `essenFolksong/boehme10.abc#205` | 3/4, 84 | 2½, Mittel |
| Ein Vogel wollte Hochzeit machen | music21-Korpus `essenFolksong/erk10.abc#287` | 2/4, 96 | 3, Fortgeschritten |
| Abend wird es wieder | music21-Korpus `essenFolksong/fink0.abc#385` | 2/4, 80 | 2, Mittel |
| Backe, backe Kuchen | music21-Korpus `essenFolksong/erk30.abc#549` | 2/4, 100 | 3, Fortgeschritten |
| Grün, grün, grün sind alle meine Kleider | music21-Korpus `essenFolksong/erk30.abc#521` | 4/4, 96 | 2½, Mittel |
| Im Wald und auf der Heide | music21-Korpus `essenFolksong/boehme20.abc#101` | 6/8, 66 | 2, Mittel |
| Wem Gott will rechte Gunst erweisen | music21-Korpus `essenFolksong/boehme20.abc#22` | 4/4, 92 | 2½, Mittel |
| Häschen in der Grube | music21-Korpus `essenFolksong/kinder0.abc#185` | 2/4, 92 | 2½, Mittel |
| Ännchen von Tharau | music21-Korpus `essenFolksong/boehme10.abc#319` | 3/4, 88 | 2½, Mittel |
| Horch, was kommt von draußen rein | music21-Korpus `essenFolksong/boehme20.abc#118` | 2/4, 100 | 3, Fortgeschritten |
| Wenn ich ein Vöglein wär | music21-Korpus `essenFolksong/zuccal0.abc#150` | 3/4, 84 | 2½, Mittel |
| Jetzt fahrn wir übern See | music21-Korpus `essenFolksong/erk30.abc#481` | 2/4, 100 | 2½, Mittel |
| Hoch soll er leben | music21-Korpus `essenFolksong/fink0.abc#394` | 6/8, 66 | 2, Mittel |
| O Tannenbaum | music21-Korpus `essenFolksong/boehme20.abc#148` | 3/4, 88 | 2½, Mittel |
| O du fröhliche | music21-Korpus `essenFolksong/boehme20.abc#268` | 4/4, 84 | 1½, Leicht |
| Tochter Zion (Händel) | music21-Korpus `essenFolksong/boehme20.abc#272` | 4/4, 92 | 2½, Mittel |
| Pop Goes the Weasel | music21-Korpus `ryansMammoth/PopGoesTheWeasel.abc#22` | 6/8, 66 | 2, Mittel |
| Molly Malone | music21-Korpus `oneills1850/0401-0486.abc#483` | 3/4, 96 | 2½, Mittel |
| Danny Boy (Londonderry Air) | music21-Korpus `oneills1850/0101-0200.abc#188` | 4/4, 66 | 2, Mittel |
| Oh Dear, What Can the Matter Be | music21-Korpus `airdsAirs/book4.abc#615` | 6/8, 66 | 2, Mittel |
| Bobby Shafto | music21-Korpus `miscFolk/northumbrianminstrelsyopus.abc#39` | 2/4, 100 | 2½, Mittel |
| The Girl I Left Behind Me | music21-Korpus `ryansMammoth/GirlILeftBehindMe.abc#1` | 2/4, 84 | 3, Fortgeschritten |
| The British Grenadiers | music21-Korpus `miscFolk/americanfifeopus.abc#6` | 2/4, 96 | 3, Fortgeschritten |
| Garryowen | music21-Korpus `oneills1850/0951-0981.abc#971` | 6/8, 60 | 2, Mittel |
| Mary Had a Little Lamb | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 4/4, 108 | 2, Mittel |
| London Bridge Is Falling Down | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 4/4, 108 | 2½, Mittel |
| Row, Row, Row Your Boat | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 6/8, 56 | 1½, Leicht |
| Old MacDonald Had a Farm | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 4/4, 112 | 2½, Mittel |
| Yankee Doodle | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 2/4, 100 | 3, Fortgeschritten |
| Oh! Susanna | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 4/4, 104 | 2½, Mittel |
| Camptown Races | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 4/4, 104 | 2, Mittel |
| My Bonnie Lies over the Ocean | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 3/4, 96 | 2½, Mittel |
| Oh My Darling, Clementine | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 3/4, 96 | 2½, Mittel |
| Scarborough Fair | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 3/4, 92 | 2½, Mittel |
| What Shall We Do with the Drunken Sailor | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 4/4, 112 | 2½, Mittel |
| Kumbaya | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 3/4, 72 | 2, Mittel |
| Michael, Row the Boat Ashore | ohne Quelle (bekannte Fassung, aus dem Gedächtnis) | 4/4, 96 | 2, Mittel |

Etappe 2 (0.15.0): alle 50 Stücke mit Melodie aus freier Quelle. Darin die Weihnachtslieder der
Liste 1, deutsche Liebes- und Volkslieder der Liste 2, aus der Klassik An der schönen blauen Donau,
The Entertainer (Hauptthema, Takt 4–20 der Quelle), KV 545 (Takt 1–12), Bach/Gounod Ave Maria
(Gesangsstimme, Takt 5–37 der Quelle). Ersetzt, weil die Quelle unsauber war (Begleitstimmen und
Verzierungen in der Melodiespur): Grieg „Ich liebe dich“, Mozart „Türkischer Marsch“, Chopin Prélude
e-Moll – dafür Ich bete an die Macht der Liebe, Was soll das bedeuten, Guter Mond, du gehst so
stille. Zusätzlich, nicht aus den drei Listen: weitere bekannte deutsche Weihnachtslieder (Kommet, ihr
Hirten; Vom Himmel hoch; Es kommt ein Schiff, geladen; In dulci jubilo; Still, still, still;
Fröhliche Weihnacht überall; Maria durch ein Dornwald ging; Am Weihnachtsbaume; Zu Bethlehem geboren;
Vom Himmel hoch, o Englein, kommt; Ich steh an deiner Krippe hier; Als ich bei meinen Schafen wacht;
Es wird scho glei dumpa; Joseph, lieber Joseph mein; Aber Heidschi Bumbeidschi; A, a, a, der Winter;
ABC, die Katze) und Rule, Britannia! aus Liste 3. Einzelne Akkorde von Hand gesetzt (`fix`): Es ist
ein Ros entsprungen, Zu Bethlehem geboren, Es wird scho glei dumpa, Ave Maria, The Entertainer, KV 545.

**Etappe 2**

| Stück | Quelle der Melodie | Takt, Tempo | Sterne, Gruppe |
|---|---|---|---|
| Alle Jahre wieder | Musikpiraten `alle_jahre_wieder.ly` | 4/4, 84 | 2, Mittel |
| Leise rieselt der Schnee | Musikpiraten `leise_rieselt_der_schnee.ly` | 6/8, 60 | 2, Mittel |
| Kling, Glöckchen, klingelingeling | Musikpiraten `kling_gloeckchen_klingelingeling.ly` | 4/4, 100 | 2½, Mittel |
| Ihr Kinderlein, kommet | Musikpiraten `ihr_kinderlein_kommet.ly` | 2/4, 84 | 2, Mittel |
| Süßer die Glocken nie klingen | Musikpiraten `suesser_die_glocken_nie_klingen.ly` | 6/8, 60 | 2, Mittel |
| Lasst uns froh und munter sein | Musikpiraten `lasst_uns_froh_und_munter_sein.ly` | 4/4, 100 | 2½, Mittel |
| Morgen, Kinder, wird’s was geben | Musikpiraten `morgen_kinder_wird_s_was_geben.ly` | 4/4, 96 | 2½, Mittel |
| Es ist ein Ros entsprungen | Musikpiraten `es_ist_ein_ros_entsprungen-einstimmig.ly` | 4/4, 72 | 1½, Leicht |
| Macht hoch die Tür | Musikpiraten `macht_hoch_die_tuer.ly` | 3/4, 84 | 2½, Mittel |
| Herbei, o ihr Gläub’gen (O Come, All Ye Faithful) | Musikpiraten `herbei_o_ihr_glaeub_gen_adeste_fideles-einstimmig.ly` | 4/4, 84 | 2, Mittel |
| Kommet, ihr Hirten | Musikpiraten `kommet_ihr_hirten.ly` | 3/4, 96 | 2½, Mittel |
| Vom Himmel hoch, da komm ich her | Musikpiraten `vom_himmel_hoch_da_komm_ich_her.ly` | 4/4, 80 | 2, Mittel |
| Es kommt ein Schiff, geladen | Musikpiraten `es_kommt_ein_schiff_geladen.ly` | 3/4, 72 | 2½, Mittel |
| In dulci jubilo | Musikpiraten `in_dulci_jubilo.ly` | 3/4, 84 | 2½, Mittel |
| Still, still, still | Musikpiraten `still_still_still.ly` | 4/4, 72 | 2, Mittel |
| Fröhliche Weihnacht überall | Musikpiraten `froehliche_weihnacht_ueberall.ly` | 4/4, 100 | 2½, Mittel |
| Maria durch ein Dornwald ging | Musikpiraten `maria_durch_ein_dornwald_ging.ly` | 4/4, 76 | 2½, Mittel |
| Am Weihnachtsbaume die Lichter brennen | Musikpiraten `am_weihnachtsbaume_die_lichter_brennen.ly` | 3/4, 88 | 2½, Mittel |
| Zu Bethlehem geboren | Musikpiraten `zu_bethlehem_geboren.ly` | 4/4, 88 | 2½, Mittel |
| Joy to the World | christmas-carols (bbloomf) `014-Joy to the World.ly` | 2/4, 84 | 3, Fortgeschritten |
| Hark! The Herald Angels Sing | christmas-carols (bbloomf) `018-Hark the Herald Angels Sing.ly` | 4/4, 96 | 2½, Mittel |
| Deck the Halls | christmas-carols (bbloomf) `112-Deck the Hall.ly` | 4/4, 108 | 2½, Mittel |
| God Rest Ye Merry, Gentlemen | christmas-carols (bbloomf) `052-God Rest You Merry, Gentlemen.ly` | 4/4, 100 | 2, Mittel |
| The First Noel | christmas-carols (bbloomf) `016-The First Noel.ly` | 3/4, 96 | 2½, Mittel |
| Good King Wenceslas | Mutopia `GoodKingWenceslas.mid` | 4/4, 100 | 2, Mittel |
| Vom Himmel hoch, o Englein, kommt | Musikpiraten `vom_himmel_hoch_ihr_englein_kommt.ly` | 3/4, 96 | 2½, Mittel |
| Was soll das bedeuten | Musikpiraten `was_soll_das_bedeuten.ly` | 3/4, 96 | 2½, Mittel |
| Ich steh an deiner Krippe hier | Musikpiraten `ich_steh_an_deiner_krippe_hier-einstimmig.ly` | 4/4, 72 | 2, Mittel |
| Als ich bei meinen Schafen wacht | Musikpiraten `als_ich_bei_meinen_schafen_wacht_.ly` | 4/4, 84 | 2, Mittel |
| Es wird scho glei dumpa | Musikpiraten `es_wird_scho_glei_dumpa.ly` | 3/4, 84 | 2½, Mittel |
| Joseph, lieber Joseph mein | Musikpiraten `joseph_lieber_joseph_mein.ly` | 6/8, 66 | 2, Mittel |
| Aber Heidschi Bumbeidschi | Musikpiraten `aber_heidschi_bumbeidschi_schlaf_lange.ly` | 3/4, 84 | 2½, Mittel |
| A, a, a, der Winter, der ist da | Musikpiraten `a_a_a_der_winter_der_ist_da.ly` | 4/4, 100 | 2, Mittel |
| ABC, die Katze lief im Schnee | Musikpiraten `a_b_c_die_katze_lief_im_schnee.ly` | 2/4, 100 | 3, Fortgeschritten |
| Am Brunnen vor dem Tore | music21-Korpus `essenFolksong/boehme20.abc#31` | 3/4, 72 | 2½, Mittel |
| Heidenröslein | music21-Korpus `essenFolksong/boehme10.abc#85` | 2/4, 88 | 2½, Mittel |
| Die Loreley | music21-Korpus `essenFolksong/boehme10.abc#92` | 6/8, 66 | 2, Mittel |
| In einem kühlen Grunde | music21-Korpus `essenFolksong/boehme10.abc#378` | 6/8, 66 | 2, Mittel |
| Du, du liegst mir im Herzen | music21-Korpus `essenFolksong/erk10.abc#631` | 3/8, 120 | 3, Fortgeschritten |
| Wenn alle Brünnlein fließen | music21-Korpus `essenFolksong/erk10.abc#476` | 2/4, 96 | 2½, Mittel |
| Ach, wie ist’s möglich dann | music21-Korpus `essenFolksong/erk10.abc#588` | 2/4, 84 | 2, Mittel |
| Kein Feuer, keine Kohle | music21-Korpus `essenFolksong/erk10.abc#517` | 3/4, 84 | 2½, Mittel |
| Es waren zwei Königskinder | music21-Korpus `essenFolksong/fink0.abc#468` | 6/8, 60 | 2, Mittel |
| Ich bete an die Macht der Liebe (Bortnjanski) | music21-Korpus `essenFolksong/boehme20.abc#281` | 3/4, 72 | 2½, Mittel |
| Rule, Britannia! (Arne) | music21-Korpus `airdsAirs/book3.abc#524` | 4/4, 92 | 3½, Fortgeschritten |
| An der schönen blauen Donau (Strauß) | Mutopia `blue_danube.mid` | 3/4, 132 | 2½, Mittel |
| Ave Maria (Bach/Gounod) | Mutopia `AveMaria.mid` | 4/4, 66 | 2, Mittel |
| The Entertainer (Joplin) | Mutopia `entertainer.mid` | 2/4, 80 | 3, Fortgeschritten |
| Guter Mond, du gehst so stille | music21-Korpus `essenFolksong/boehme10.abc#395` | 4/4, 80 | 2½, Mittel |
| Sonate C-Dur KV 545, Anfang (Mozart) | Mutopia `K545-1.mid` | 4/4, 112 | 4, Schwer |

Etappe 3 (0.16.0): alle 50 Stücke mit Melodie aus freier Quelle – vor allem deutsche Volks-, Kinder- und
Wanderlieder aus der Essener Sammlung, dazu irische, schottische und amerikanische Lieder (Liste 2:
Barbara Allen, Believe Me – in der Quelle unter dem gleichen Lied „My Lodging Is on the Cold Ground“,
Jeanie with the Light Brown Hair, Wo e kleins Hüttle steht) und Verdi „La donna è mobile“ (Liste 1, Thema
zweimal). Battle Hymn: Strophe und Refrain einmal (Takt 1–16 der Quelle). Nicht aufgenommen, weil die
Quelle Melodie und Begleitung mischt oder nicht einzulesen war: Maple Leaf Rag, Händel „Lascia ch'io
pianga“, Aloha ʻOe, Old Folks at Home, The Minstrel Boy, Drink to Me Only; „Der Vogelfänger“ der Essener
Sammlung ist nicht Mozarts Arie und wurde durch „Großer Gott, wir loben dich“ ersetzt. Die Quantisierung
(`quellen/tok.py`) wählt seit dieser Etappe je Zählzeit ein Raster (Viertel- oder Triolenteilung), damit
gemischte Rhythmen ohne Rest aufgehen; die Quellen der Etappen 1 und 2 ergeben damit dieselben Noten.

**Etappe 3**

| Stück | Quelle der Melodie | Takt, Tempo | Sterne, Gruppe |
|---|---|---|---|
| Freut euch des Lebens | music21-Korpus `essenFolksong/boehme10.abc#254` | 6/8, 60 | 1½, Leicht |
| Üb immer Treu und Redlichkeit (Mozart) | music21-Korpus `essenFolksong/boehme20.abc#266` | 4/4, 88 | 2½, Mittel |
| Nun ade, du mein lieb Heimatland | music21-Korpus `essenFolksong/boehme20.abc#17` | 2/4, 92 | 2½, Mittel |
| Ade zur guten Nacht | music21-Korpus `essenFolksong/erk20.abc#182` | 2/4, 80 | 2½, Mittel |
| Der Jäger längs dem Weiher ging | music21-Korpus `essenFolksong/zuccal0.abc#46` | 2/4, 100 | 3½, Fortgeschritten |
| Ein Heller und ein Batzen | music21-Korpus `essenFolksong/boehme20.abc#34` | 2/4, 100 | 2½, Mittel |
| Alles neu macht der Mai | music21-Korpus `essenFolksong/boehme20.abc#137` | 2/4, 100 | 2½, Mittel |
| Komm, lieber Mai, und mache (Mozart) | music21-Korpus `essenFolksong/boehme20.abc#138` | 6/8, 60 | 1½, Leicht |
| Schön ist die Welt | music21-Korpus `essenFolksong/boehme20.abc#127` | 2/4, 100 | 3, Fortgeschritten |
| Hab oft im Kreise der Lieben | music21-Korpus `essenFolksong/fink0.abc#438` | 4/4, 80 | 2½, Mittel |
| Ich hab die Nacht geträumet | music21-Korpus `essenFolksong/erk10.abc#368` | 6/8, 56 | 2, Mittel |
| Ein Schneider fing ’ne Maus | music21-Korpus `essenFolksong/kinder0.abc#73` | 2/4, 100 | 3, Fortgeschritten |
| Zwischen Berg und tiefem Tal | music21-Korpus `essenFolksong/erk10.abc#298` | 3/4, 100 | 3, Fortgeschritten |
| Wenn der Topp aber nu ’n Loch hat | music21-Korpus `essenFolksong/erk30.abc#485` | 3/4, 108 | 3, Fortgeschritten |
| Es tanzt ein Bi-Ba-Butzemann | music21-Korpus `essenFolksong/kinder0.abc#47` | 2/4, 100 | 2½, Mittel |
| Ringel, Ringel, Reihe | music21-Korpus `essenFolksong/erk30.abc#567` | 2/4, 96 | 2½, Mittel |
| Hopp, hopp, hopp, Pferdchen, lauf Galopp | music21-Korpus `essenFolksong/fink0.abc#125` | 2/4, 112 | 3, Fortgeschritten |
| Ich bin ein Musikante | music21-Korpus `essenFolksong/erk30.abc#492` | 2/4, 100 | 2½, Mittel |
| O wie wohl ist mir am Abend | music21-Korpus `essenFolksong/fink0.abc#101` | 3/4, 88 | 2, Mittel |
| Wollt ihr wissen, wie der Bauer | music21-Korpus `essenFolksong/kinder0.abc#142` | 3/4, 100 | 2½, Mittel |
| Großer Gott, wir loben dich | music21-Korpus `essenFolksong/boehme20.abc#258` | 6/8, 60 | 1½, Leicht |
| Letzte Rose (The Last Rose of Summer) | music21-Korpus `essenFolksong/boehme20.abc#239` | 3/4, 72 | 2½, Mittel |
| Eia popeia, was raschelt im Stroh | music21-Korpus `essenFolksong/kinder0.abc#14` | 3/8, 96 | 2½, Mittel |
| Maikäfer, flieg | music21-Korpus `essenFolksong/kinder0.abc#58` | 2/4, 80 | 2½, Mittel |
| Auf, auf zum fröhlichen Jagen | music21-Korpus `essenFolksong/boehme10.abc#46` | 6/8, 66 | 2, Mittel |
| Was hab ich denn meinem Feinsliebchen getan | music21-Korpus `essenFolksong/fink0.abc#439` | 4/4, 80 | 2½, Mittel |
| Schlaf, Herzenssöhnchen (Weber) | music21-Korpus `essenFolksong/boehme20.abc#129` | 3/8, 84 | 2½, Mittel |
| Im schönsten Wiesengrunde | music21-Korpus `essenFolksong/boehme10.abc#229` | 4/4, 84 | 2½, Mittel |
| Wahre Freundschaft soll nicht wanken | music21-Korpus `essenFolksong/erk10.abc#612` | 4/4, 84 | 2½, Mittel |
| Wer recht in Freuden wandern will | music21-Korpus `essenFolksong/boehme20.abc#29` | 6/8, 66 | 2, Mittel |
| Bald gras ich am Neckar | music21-Korpus `essenFolksong/erk30.abc#51` | 3/4, 96 | 3, Fortgeschritten |
| Es war ein König in Thule | music21-Korpus `essenFolksong/boehme10.abc#79` | 3/4, 72 | 2½, Mittel |
| Ich ging im Walde so für mich hin | music21-Korpus `essenFolksong/boehme10.abc#88` | 3/4, 96 | 2½, Mittel |
| Wer hat die schönsten Schäfchen | music21-Korpus `essenFolksong/boehme20.abc#145` | 2/4, 84 | 2½, Mittel |
| Morgenrot, Morgenrot (Reiters Morgenlied) | music21-Korpus `essenFolksong/boehme20.abc#88` | 3/4, 84 | 2½, Mittel |
| Wo e kleins Hüttle steht | music21-Korpus `essenFolksong/erk10.abc#523` | 3/8, 96 | 3, Fortgeschritten |
| Der Kuckuck und der Esel | music21-Korpus `essenFolksong/boehme20.abc#155` | 4/4, 100 | 2, Mittel |
| Nachtigall, ich hör dich singen | music21-Korpus `essenFolksong/erk10.abc#557` | 3/4, 84 | 2½, Mittel |
| Robin Adair | music21-Korpus `essenFolksong/boehme20.abc#240` | 3/4, 76 | 2½, Mittel |
| Flow Gently, Sweet Afton | music21-Korpus `airdsAirs/book5.abc#880` | 3/4, 80 | 2½, Mittel |
| The Wearing of the Green | music21-Korpus `oneills1850/0401-0486.abc#467` | 4/4, 96 | 2½, Mittel |
| Oft in the Stilly Night | music21-Korpus `oneills1850/0201-0300.abc#219` | 2/4, 72 | 2½, Mittel |
| Killarney | music21-Korpus `oneills1850/0487-0500.abc#498` | 4/4, 80 | 2½, Mittel |
| Battle Hymn of the Republic (Glory, Glory, Halleluja) | music21-Korpus `miscFolk/americanfifeopus.abc#119` | 6/8, 66 | 2, Mittel |
| Believe Me, If All Those Endearing Young Charms | music21-Korpus `oneills1850/0101-0200.abc#114` | 6/8, 60 | 2, Mittel |
| Barbara Allen | music21-Korpus `essenFolksong/folkHaydn.abc#11` | 4/4, 80 | 2½, Mittel |
| Sally in Our Alley | music21-Korpus `airdsAirs/book4.abc#649` | 3/4, 88 | 3, Fortgeschritten |
| La donna è mobile (Verdi) | music21-Korpus `verdi/laDonnaEMobile.mxl` | 3/8, 120 | 2½, Mittel |
| Jeanie with the Light Brown Hair (Foster) | music21-Korpus `leadSheet/fosterBrownHair.mxl` | 4/4, 76 | 2, Mittel |
| Lift Every Voice and Sing (Johnson) | music21-Korpus `johnson_j_r/lift_every_voice.mxl` | 6/8, 56 | 2, Mittel |

Etappe 4 (0.17.0): alle 50 Stücke mit Melodie aus freier Quelle – 25 bekannte Choräle (Melodie = Sopran
von Bachs vierstimmigem Satz im music21-Korpus; „Werde munter, mein Gemüte“ ist die Choralmelodie von
„Jesus bleibet meine Freude“, ohne Bachs Triolen-Begleitstimme; „Nun ruhen alle Wälder“ ist die Melodie
von „Innsbruck, ich muss dich lassen“), Lobe den Herren und Geh aus, mein Herz (Essener Sammlung) sowie
britische Lieder, Weihnachtslieder und Tanzweisen aus der
[Nottingham Music Database](https://github.com/jukedeck/nottingham-dataset) (dort aufbereitete
ABC-Dateien unter GPL; übernommen werden nur die Töne der gemeinfreien Melodien). Darin aus Liste 2 Daisy
Bell, aus Liste 3 Turkey in the Straw und Be Thou My Vision (Melodie „Slane“). Hector the Hero: erster
Teil (Takt 1–33). Nicht aufgenommen: Blue Bells of Scotland (Quelle unvollständig), Good Christian Men,
Rejoice (gleiche Melodie wie In dulci jubilo). Ähnliche Anfänge der Choräle untereinander meldet
`check_bekannt.py` – das sind echte Ähnlichkeiten der Melodien.

**Etappe 4**

| Stück | Quelle der Melodie | Takt, Tempo | Sterne, Gruppe |
|---|---|---|---|
| Nun danket alle Gott | Bach-Choral, music21-Korpus `bach/bwv386.mxl` (Sopran) | 4/4, 72 | 1½, Leicht |
| Wachet auf, ruft uns die Stimme | Bach-Choral, music21-Korpus `bach/bwv140.7.mxl` (Sopran) | 4/4, 72 | 1½, Leicht |
| Wie schön leuchtet der Morgenstern | Bach-Choral, music21-Korpus `bach/bwv436.mxl` (Sopran) | 4/4, 72 | 1½, Leicht |
| Jesu, meine Freude | Bach-Choral, music21-Korpus `bach/bwv64.8.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| O Haupt voll Blut und Wunden | Bach-Choral, music21-Korpus `bach/bwv244.62.mxl` (Sopran) | 4/4, 60 | 1½, Leicht |
| Herzliebster Jesu, was hast du verbrochen | Bach-Choral, music21-Korpus `bach/bwv244.3.mxl` (Sopran) | 4/4, 60 | 1½, Leicht |
| Wer nur den lieben Gott lässt walten | Bach-Choral, music21-Korpus `bach/bwv434.mxl` (Sopran) | 4/4, 66 | 2, Mittel |
| Allein Gott in der Höh sei Ehr | Bach-Choral, music21-Korpus `bach/bwv260.mxl` (Sopran) | 4/4, 72 | 2, Mittel |
| Vater unser im Himmelreich | Bach-Choral, music21-Korpus `bach/bwv416.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Nun komm, der Heiden Heiland | Bach-Choral, music21-Korpus `bach/bwv62.6.mxl` (Sopran) | 4/4, 60 | 2, Mittel |
| Gelobet seist du, Jesu Christ | Bach-Choral, music21-Korpus `bach/bwv91.6.mxl` (Sopran) | 4/4, 72 | 3, Fortgeschritten |
| Jesus, meine Zuversicht | Bach-Choral, music21-Korpus `bach/bwv365.mxl` (Sopran) | 4/4, 72 | 1½, Leicht |
| Was Gott tut, das ist wohlgetan | Bach-Choral, music21-Korpus `bach/bwv250.mxl` (Sopran) | 4/4, 72 | 2, Mittel |
| Valet will ich dir geben | Bach-Choral, music21-Korpus `bach/bwv415.mxl` (Sopran) | 4/4, 72 | 1½, Leicht |
| Werde munter, mein Gemüte (Melodie von „Jesus bleibet meine Freude“) | Bach-Choral, music21-Korpus `bach/bwv55.5.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Ach bleib bei uns, Herr Jesu Christ | Bach-Choral, music21-Korpus `bach/bwv253.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Nun ruhen alle Wälder (Innsbruck, ich muss dich lassen) | Bach-Choral, music21-Korpus `bach/bwv392.mxl` (Sopran) | 4/4, 66 | 2, Mittel |
| Lobt Gott, ihr Christen allzugleich | Bach-Choral, music21-Korpus `bach/bwv375.mxl` (Sopran) | 4/4, 76 | 2, Mittel |
| Nun lob, mein Seel, den Herren | Bach-Choral, music21-Korpus `bach/bwv389.mxl` (Sopran) | 4/4, 72 | 2, Mittel |
| In allen meinen Taten | Bach-Choral, music21-Korpus `bach/bwv367.mxl` (Sopran) | 4/4, 72 | 1½, Leicht |
| Christus, der ist mein Leben | Bach-Choral, music21-Korpus `bach/bwv281.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Jesu Leiden, Pein und Tod | Bach-Choral, music21-Korpus `bach/bwv245.14.mxl` (Sopran) | 4/4, 66 | 2, Mittel |
| Schmücke dich, o liebe Seele | Bach-Choral, music21-Korpus `bach/bwv180.7.mxl` (Sopran) | 4/4, 66 | 2, Mittel |
| Es ist genug | Bach-Choral, music21-Korpus `bach/bwv60.5.mxl` (Sopran) | 4/4, 56 | 1½, Leicht |
| Ein feste Burg ist unser Gott | Bach-Choral, music21-Korpus `bach/bwv302.mxl` (Sopran) | 4/4, 72 | 1½, Leicht |
| Lobe den Herren | music21-Korpus `essenFolksong/erk30.abc#631` | 3/4, 84 | 2, Mittel |
| Geh aus, mein Herz, und suche Freud | music21-Korpus `essenFolksong/boehme20.abc#271` | 4/4, 76 | 2½, Mittel |
| Flowers of Edinburgh | Nottingham Music Database `reelsd-g.abc#49` | 4/4, 92 | 2½, Mittel |
| Cock of the North | Nottingham Music Database `jigs.abc#52` | 6/8, 66 | 2, Mittel |
| Sailor’s Hornpipe | Nottingham Music Database `reelsr-t.abc#28` | 4/4, 88 | 2½, Mittel |
| Soldier’s Joy | Nottingham Music Database `reelsr-t.abc#49` | 4/4, 92 | 2½, Mittel |
| Speed the Plough | Nottingham Music Database `reelsr-t.abc#51` | 4/4, 92 | 3, Fortgeschritten |
| Turkey in the Straw | Nottingham Music Database `reelsr-t.abc#91` | 4/4, 96 | 2½, Mittel |
| Ding Dong! Merrily on High | Nottingham Music Database `xmas.abc#2` | 4/4, 96 | 2½, Mittel |
| On Christmas Night (Sussex Carol) | Nottingham Music Database `xmas.abc#9` | 6/8, 66 | 2, Mittel |
| The Holly and the Ivy | Nottingham Music Database `xmas.abc#6` | 3/4, 100 | 2½, Mittel |
| Ye Banks and Braes | Nottingham Music Database `waltzes.abc#3` | 3/4, 84 | 2½, Mittel |
| Blaenwern | Nottingham Music Database `waltzes.abc#5` | 3/4, 80 | 2½, Mittel |
| Blow the Wind Southerly | Nottingham Music Database `waltzes.abc#7` | 3/4, 84 | 2½, Mittel |
| Bonnie Dundee | Nottingham Music Database `waltzes.abc#8` | 3/4, 104 | 2½, Mittel |
| Daisy Bell (A Bicycle Built for Two) | Nottingham Music Database `waltzes.abc#11` | 3/4, 132 | 2½, Mittel |
| Hector the Hero | Nottingham Music Database `waltzes.abc#19` | 3/4, 80 | 2½, Mittel |
| Kelvingrove | Nottingham Music Database `waltzes.abc#21` | 3/4, 100 | 2½, Mittel |
| Be Thou My Vision (Slane) | Nottingham Music Database `waltzes.abc#23` | 3/4, 84 | 2½, Mittel |
| Scots Wha Hae | Nottingham Music Database `waltzes.abc#40` | 3/4, 84 | 2½, Mittel |
| When You and I Were Young, Maggie | Nottingham Music Database `reelsm-q.abc#2` | 2/4, 80 | 2½, Mittel |
| Fisher’s Hornpipe | Nottingham Music Database `hpps.abc#13` | 4/4, 92 | 3, Fortgeschritten |
| Harvest Home | Nottingham Music Database `hpps.abc#21` | 4/4, 92 | 3, Fortgeschritten |
| Haste to the Wedding | Nottingham Music Database `jigs.abc#118` | 6/8, 66 | 2, Mittel |
| The Irish Washerwoman | Nottingham Music Database `jigs.abc#141` | 6/8, 66 | 2, Mittel |

Etappe 5 (0.18.0): alle 50 Stücke mit Melodie aus freier Quelle – 23 englische, französische, spanische
und lateinische Weihnachtslieder (christmas-carols), 15 weitere Choräle (Sopran von Bachs Sätzen), 12
deutsche Volkslieder (Essener Sammlung). The Twelve Days of Christmas: nur die ersten zwei Strophen (Takt
1–10, letzter Ton gehalten), Wexford Carol: einmal (Takt 1–17, letzter Ton gehalten). Coventry Carol mit von
Hand gesetzten Akkorden (Moll mit Dur-Schluss). Nicht aufgenommen: O Holy Night und Riu Riu Chiu (Quelle
nicht sauber einzulesen), O Come, O Come, Emmanuel (Quelle bricht ab), Fum, Fum, Fum und The Wassail Song
(Taktwechsel), While Shepherds Watched (andere Melodie als die bekannte). `lyread.py` überspringt seit
dieser Etappe Texte, Scheme-Werte und `\override`/`\set`-Befehle; dadurch ist in Etappe 2 „Es kommt ein
Schiff, geladen“ korrigiert (die zweite Hälfte war vorher falsch gelesen).

**Etappe 5**

| Stück | Quelle der Melodie | Takt, Tempo | Sterne, Gruppe |
|---|---|---|---|
| It Came Upon the Midnight Clear | christmas-carols (bbloomf) `020-It Came Upon the Midnight Clear.ly` | 6/8, 63 | 2, Mittel |
| Angels We Have Heard on High | christmas-carols (bbloomf) `022-Angels we have heard on high.ly` | 4/4, 88 | 2½, Mittel |
| The Twelve Days of Christmas | christmas-carols (bbloomf) `024-The Twelve Days of Christmas.ly` | 4/4, 88 | 2½, Mittel |
| Away in a Manger (Kirkpatrick) | christmas-carols (bbloomf) `028-Away in a Manger (Murray AND Kirkpatrick).ly` | 3/4, 96 | 2½, Mittel |
| O Little Town of Bethlehem | christmas-carols (bbloomf) `039-O Little Town of Bethlehem.ly` | 4/4, 88 | 2, Mittel |
| Once in Royal David’s City | christmas-carols (bbloomf) `046-Once in Royal David's City.ly` | 4/4, 88 | 2½, Mittel |
| Bring a Torch, Jeanette, Isabella | christmas-carols (bbloomf) `048-Bring a Torch Jeanette Isabella.ly` | 3/8, 104 | 2½, Mittel |
| Wexford Carol | christmas-carols (bbloomf) `056-Wexford Carol.ly` | 3/4, 96 | 3, Fortgeschritten |
| I Saw Three Ships | christmas-carols (bbloomf) `065-I Saw Three Ships.ly` | 6/8, 63 | 2, Mittel |
| Pat-a-pan | christmas-carols (bbloomf) `068-Pat-a-pan.ly` | 4/4, 88 | 2½, Mittel |
| We Three Kings | christmas-carols (bbloomf) `106-We Three Kings.ly` | 3/8, 104 | 2½, Mittel |
| Jolly Old Saint Nicholas | christmas-carols (bbloomf) `116-Jolly Old St Nicholas.ly` | 2/4, 96 | 2½, Mittel |
| Il est né, le divin Enfant | christmas-carols (bbloomf) `174-Il est ne le divin Enfant.ly` | 4/4, 88 | 2½, Mittel |
| Noël nouvelet | christmas-carols (bbloomf) `175-Noel Nouvelet.ly` | 2/4, 96 | 2½, Mittel |
| In the Bleak Midwinter (Holst) | christmas-carols (bbloomf) `182-In The Bleak Midwinter (Holst).ly` | 4/4, 88 | 2, Mittel |
| Gaudete | christmas-carols (bbloomf) `194-Gaudete AND Glorious Beauteous Golden-Bright.ly` | 4/4, 88 | 2, Mittel |
| Coventry Carol (Lully, Lullay) | christmas-carols (bbloomf) `063-Lully, Lullay Thou Little Tiny Child.ly` | 3/4, 80 | 2½, Mittel |
| Masters in This Hall | christmas-carols (bbloomf) `023-Masters in This Hall.ly` | 6/8, 63 | 2, Mittel |
| As with Gladness Men of Old | christmas-carols (bbloomf) `067-As With Gladness Men of Old.ly` | 4/4, 88 | 2, Mittel |
| Infant Holy, Infant Lowly | christmas-carols (bbloomf) `173-Infant Holy Infant Lowly (arr Edith Reed).ly` | 3/4, 96 | 2½, Mittel |
| Hacia Belén va una burra | christmas-carols (bbloomf) `177-Hacia Belen.ly` | 3/4, 96 | 3, Fortgeschritten |
| Quem pastores laudavere | christmas-carols (bbloomf) `163-Quem Pastores (Lunn,26 AND Vaughan Williams).ly` | 3/4, 96 | 2½, Mittel |
| Christians, Awake, Salute the Happy Morn | christmas-carols (bbloomf) `060-Christians Awake Salute the Happy Morn.ly` | 4/4, 88 | 2, Mittel |
| Herr Gott, dich loben alle wir (Old Hundredth) | Bach-Choral, music21-Korpus `bach/bwv326.mxl` (Sopran) | 3/4, 66 | 2, Mittel |
| Ermuntre dich, mein schwacher Geist (Brich an, o schönes Morgenlicht) | Bach-Choral, music21-Korpus `bach/bwv43.11.mxl` (Sopran) | 3/4, 66 | 2, Mittel |
| Wir Christenleut | Bach-Choral, music21-Korpus `bach/bwv110.7.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Christ ist erstanden | Bach-Choral, music21-Korpus `bach/bwv276.mxl` (Sopran) | 4/4, 66 | 2, Mittel |
| Nun bitten wir den Heiligen Geist | Bach-Choral, music21-Korpus `bach/bwv385.mxl` (Sopran) | 4/4, 66 | 2, Mittel |
| O Ewigkeit, du Donnerwort | Bach-Choral, music21-Korpus `bach/bwv397.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Es ist das Heil uns kommen her | Bach-Choral, music21-Korpus `bach/bwv86.6.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| O Gott, du frommer Gott | Bach-Choral, music21-Korpus `bach/bwv398.mxl` (Sopran) | 4/4, 66 | 2, Mittel |
| Meinen Jesum lass ich nicht | Bach-Choral, music21-Korpus `bach/bwv380.mxl` (Sopran) | 4/4, 66 | 2, Mittel |
| Nun freut euch, lieben Christen gmein | Bach-Choral, music21-Korpus `bach/bwv388.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Erschienen ist der herrlich Tag | Bach-Choral, music21-Korpus `bach/bwv145.5.mxl` (Sopran) | 3/4, 66 | 2, Mittel |
| Gott des Himmels und der Erden | Bach-Choral, music21-Korpus `bach/bwv248.53-5.mxl` (Sopran) | 4/4, 66 | 2, Mittel |
| Warum sollt ich mich denn grämen | Bach-Choral, music21-Korpus `bach/bwv422.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Alle Menschen müssen sterben | Bach-Choral, music21-Korpus `bach/bwv262.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Jesu, der du meine Seele | Bach-Choral, music21-Korpus `bach/bwv78.7.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Die Blümelein, sie schlafen (Sandmännchen) | music21-Korpus `essenFolksong/boehme20.abc#133` | 4/4, 88 | 2½, Mittel |
| Ich hatt einen Kameraden | music21-Korpus `essenFolksong/boehme20.abc#86` | 4/4, 88 | 2½, Mittel |
| Morgen muss ich fort von hier | music21-Korpus `essenFolksong/fink0.abc#65` | 4/4, 88 | 2½, Mittel |
| Jetzt gang i ans Brünnele | music21-Korpus `essenFolksong/fink0.abc#458` | 3/8, 104 | 3, Fortgeschritten |
| Ich hab mich ergeben | music21-Korpus `essenFolksong/boehme10.abc#11` | 4/4, 88 | 2, Mittel |
| Goldne Abendsonne | music21-Korpus `essenFolksong/boehme10.abc#191` | 3/4, 96 | 2½, Mittel |
| Es klingt ein heller Klang | music21-Korpus `essenFolksong/boehme10.abc#21` | 4/4, 88 | 2, Mittel |
| Wohlauf, Kameraden, aufs Pferd | music21-Korpus `essenFolksong/boehme10.abc#33` | 4/4, 88 | 2½, Mittel |
| Es steht ein Lind in jenem Tal | music21-Korpus `essenFolksong/erk10.abc#128` | 3/4, 96 | 2½, Mittel |
| Hoch vom Dachstein an | music21-Korpus `essenFolksong/boehme10.abc#31` | 3/4, 96 | 2½, Mittel |
| Müde bin ich, geh zur Ruh | music21-Korpus `essenFolksong/boehme10.abc#210` | 4/4, 88 | 2½, Mittel |
| Morgen will mein Schatz abreisen | music21-Korpus `essenFolksong/erk20.abc#202` | 2/4, 96 | 3½, Fortgeschritten |

Etappe 6 (0.19.0): alle 50 Stücke mit Melodie aus freier Quelle – 11 deutsche Volkslieder (Essener
Sammlung), 8 weitere Choräle (Sopran von Bachs Sätzen), 4 irische und schottische Weisen (O'Neill, Aird)
und 27 Tanzweisen und Lieder aus der
[Nottingham Music Database](https://github.com/jukedeck/nottingham-dataset) (nur die Noten gemeinfreier
Melodien übernommen). The Boar’s Head Carol fünf Halbtöne tiefer; Hole in the Wall und Mr. Beveridge’s
Maggot von 3/2 in 3/4 umgeschrieben. Drowsy Maggie und The Rakes of Kildare mit einzelnen von Hand gesetzten
Akkorden (Kirchentonarten). Nicht aufgenommen: Auf einem Baum ein Kuckuck und The Coolin (Quelle
nicht sauber umzusetzen).

**Etappe 6**

| Stück | Quelle der Melodie | Takt, Tempo | Sterne, Gruppe |
|---|---|---|---|
| Es wollt ein Mädchen zum Tanze gehn | music21-Korpus `essenFolksong/erk10.abc#303` | 3/4, 96 | 2½, Mittel |
| Ich ging durch einen grasgrünen Wald | music21-Korpus `essenFolksong/erk10.abc#607` | 6/8, 63 | 2, Mittel |
| Drunten im Unterland | music21-Korpus `essenFolksong/boehme20.abc#48` | 3/4, 96 | 3, Fortgeschritten |
| Im Krug zum grünen Kranze | music21-Korpus `essenFolksong/boehme10.abc#264` | 2/4, 96 | 3, Fortgeschritten |
| Es ritten drei Reiter | music21-Korpus `essenFolksong/erk20.abc#168` | 6/8, 63 | 2, Mittel |
| Z’ Lauterbach hab i mein Strumpf verlorn | music21-Korpus `essenFolksong/erk30.abc#13` | 3/4, 96 | 2½, Mittel |
| Wie lieblich schallt durch Busch und Wald | music21-Korpus `essenFolksong/boehme10.abc#145` | 6/8, 63 | 2, Mittel |
| Glück auf, der Steiger kommt (Steigerlied) | music21-Korpus `essenFolksong/erk30.abc#353` | 4/4, 88 | 2½, Mittel |
| Es gingen drei Jäger wohl auf die Pirsch | music21-Korpus `essenFolksong/boehme20.abc#104` | 6/8, 63 | 2, Mittel |
| Ist die schwarze Köchin da | music21-Korpus `essenFolksong/kinder0.abc#156` | 2/4, 96 | 2½, Mittel |
| Ihr lustigen Soldaten | music21-Korpus `essenFolksong/erk30.abc#191` | 3/4, 96 | 2½, Mittel |
| Wenn wir in höchsten Nöten sein | Bach-Choral, music21-Korpus `bach/bwv431.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Auf meinen lieben Gott | Bach-Choral, music21-Korpus `bach/bwv5.7.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Jesu, meines Herzens Freud | Bach-Choral, music21-Korpus `bach/bwv361.mxl` (Sopran) | 4/4, 66 | 2, Mittel |
| Christe, der du bist Tag und Licht | Bach-Choral, music21-Korpus `bach/bwv274.mxl` (Sopran) | 4/4, 66 | 2, Mittel |
| Komm, Heiliger Geist, Herre Gott | Bach-Choral, music21-Korpus `bach/bwv226.2.mxl` (Sopran) | 4/4, 66 | 2, Mittel |
| Danket dem Herren, denn er ist sehr freundlich | Bach-Choral, music21-Korpus `bach/bwv286.mxl` (Sopran) | 4/4, 66 | 1½, Leicht |
| Dir, dir, Jehova, will ich singen | Bach-Choral, music21-Korpus `bach/bwv299.mxl` (Sopran) | 3/4, 66 | 2½, Mittel |
| Singen wir aus Herzensgrund | Bach-Choral, music21-Korpus `bach/bwv187.7.mxl` (Sopran) | 3/4, 66 | 2½, Mittel |
| St. Patrick’s Day | music21-Korpus `oneills1850/0201-0300.abc#298` | 6/8, 63 | 2, Mittel |
| The Campbells Are Coming | music21-Korpus `airdsAirs/book1.abc#21` | 6/8, 63 | 2, Mittel |
| The Rakes of Mallow | music21-Korpus `oneills1850/1801-1850.abc#1814` | 2/4, 96 | 3½, Fortgeschritten |
| O’Carolan’s Concerto | music21-Korpus `oneills1850/0626-0635.abc#633` | 2/4, 96 | 3½, Fortgeschritten |
| Bonnie Kate | Nottingham Music Database `ashover.abc#6` | 4/4, 88 | 2½, Mittel |
| Jenny’s Bawbee | Nottingham Music Database `hpps.abc#23` | 4/4, 88 | 3, Fortgeschritten |
| The Rights of Man | Nottingham Music Database `hpps.abc#56` | 4/4, 88 | 2½, Mittel |
| The Blackthorn Stick | Nottingham Music Database `jigs.abc#24` | 6/8, 63 | 2, Mittel |
| The Hundred Pipers | Nottingham Music Database `jigs.abc#134` | 6/8, 63 | 2, Mittel |
| The Rakes of Kildare | Nottingham Music Database `jigs.abc#160` | 6/8, 63 | 2, Mittel |
| The Road to Lisdoonvarna | Nottingham Music Database `jigs.abc#179` | 6/8, 63 | 2, Mittel |
| The Swallowtail Jig | Nottingham Music Database `jigs.abc#306` | 6/8, 63 | 2, Mittel |
| Highland Mary | Nottingham Music Database `morris.abc#7` | 4/4, 88 | 2, Mittel |
| Jockey to the Fair | Nottingham Music Database `morris.abc#15` | 6/8, 63 | 2, Mittel |
| Princess Royal (O’Carolan) | Nottingham Music Database `morris.abc#20` | 4/4, 88 | 2½, Mittel |
| Hole in the Wall (Purcell) | Nottingham Music Database `playford.abc#5` | 3/4, 96 | 3, Fortgeschritten |
| Mr. Beveridge’s Maggot | Nottingham Music Database `playford.abc#7` | 3/4, 96 | 3, Fortgeschritten |
| Nonesuch | Nottingham Music Database `playford.abc#10` | 4/4, 88 | 2, Mittel |
| Rufty Tufty | Nottingham Music Database `playford.abc#12` | 4/4, 88 | 2, Mittel |
| Drowsy Maggie | Nottingham Music Database `reelsd-g.abc#17` | 4/4, 88 | 2½, Mittel |
| Jenny Lind Polka | Nottingham Music Database `reelsh-l.abc#34` | 4/4, 88 | 2½, Mittel |
| Liberty | Nottingham Music Database `reelsh-l.abc#76` | 4/4, 88 | 2½, Mittel |
| The Merry Blacksmith | Nottingham Music Database `reelsm-q.abc#18` | 4/4, 88 | 2½, Mittel |
| Morpeth Rant | Nottingham Music Database `reelsm-q.abc#31` | 4/4, 88 | 2½, Mittel |
| Staten Island | Nottingham Music Database `reelsr-t.abc#56` | 4/4, 88 | 2½, Mittel |
| The White Cockade | Nottingham Music Database `reelsu-z.abc#20` | 4/4, 88 | 2½, Mittel |
| I Belong to Glasgow | Nottingham Music Database `waltzes.abc#16` | 3/4, 96 | 2½, Mittel |
| Planxty Irwin (O’Carolan) | Nottingham Music Database `waltzes.abc#36` | 3/4, 96 | 2½, Mittel |
| The Waters of Tyne | Nottingham Music Database `waltzes.abc#49` | 3/4, 96 | 2½, Mittel |
| The Boar’s Head Carol | Nottingham Music Database `xmas.abc#1` | 4/4, 88 | 2, Mittel |
| Twickenham Ferry | Nottingham Music Database `waltzes.abc#48` | 3/4, 96 | 2½, Mittel |

### Volle Fassungen (seit 0.11.0)

Jedes Lied mit 1 bis 2 Sternen (115 Stücke, ohne Lernen) gibt es zusätzlich als „<Name> (voll)“,
Datei `songs/voll-<datei>.mid`, erzeugt vom Hilfsskript `voll.py` (Scratchpad) aus denselben Noten:

- Harmonie je halbem Takt (4/4), Takt (3/4) oder punktierter Halben (6/8) aus allen Tönen bestimmt,
  die linke Hand zählt am meisten; erlaubt sind die Dur-/Moll-Dreiklänge der Tonart und die beiden
  Dominanten (auch als Septakkord).
- Rechte Hand: Melodietöne ab einem Schlag Länge auf der Zählzeit bekommen, wenn sie Akkordton sind,
  eine Terz oder Sexte darunter; lange Töne am Abschnittsanfang und der Schlusston zwei Töne darunter
  (drei Tasten). Die Melodie bleibt oberste Stimme, Rhythmus und Tempo bleiben gleich.
- Linke Hand: ein leerer Abschnitt bekommt einen gehaltenen Dreiklang in Grundstellung unter der
  Melodie; ein einzelner Grundton am Abschnittsanfang bekommt die Quinte (und bei zwei Schlägen oder
  mehr die Terz) dazu.
- Jede zugefügte Taste wird verworfen, wenn sie eine Taste der anderen Hand trifft, die Hände kreuzt,
  die Handspanne über 8 weiße Tasten bringt oder gleichzeitig mit einem Ton im Halbton- oder
  Septabstand klingt.
- Sterne meist 2½ (Spanne 1½–3), Gruppe also meist „Mittel“.

### Lernen (seit 0.10.0)

14 kurze Übungen für völlige Anfänger, eigene Melodien, Tempo 60–72, nur Viertel und längere Noten,
alle zwischen C3 und D5: 1 Das mittlere C · 2 C, D und E · 3 Fünf Finger: C bis G (rechts) ·
4 Linke Hand: C bis G · 5 Lange und kurze Töne (Ganze, Halbe, Viertel) · 6 Pausen zählen ·
7 Hände abwechselnd · 8 Mein erstes Lied · 9 Im Dreivierteltakt · 10 Melodie und Bass ·
11 Beide Hände zusammen · 12 Erste Akkorde: C, F, G · 13 Fünf Finger in G · 14 Kleines Abschlussstück.
Erzeugt mit dem Hilfsskript `lernen.py` (Scratchpad, nicht im Repository), Dateien `songs/le-*.mid`.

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

**Extra: Kurze Melodien** (`songs/kurz-*.mid`, 30 eigene, je 8–16 Schritte, „Zwielicht“ 24, alle selbst ausgedacht):

- Nur rechte Hand (alle Töne ab C4): Erster Schritt, Treppe hinab, Kleiner Walzer, Abendlicht,
  Glockenturm, Tropfen, Fünf Finger, Wiegenschritt, Mondweg, Vogelruf, Leise Schritte, Sternfunkeln,
  Heimweg, Spieluhr, Wellen.
- Mit einfacher linker Hand: Zwei Hände, Schaukel, Regentag, Morgenrot, Abschiedsbrief, Nachtfalter,
  Kerzenschein, Hirtenlied, Graue Wolken, Kleine Fanfare, Am See, Zwielicht, Sonnenuhr, Schneeflocken,
  Gute Nacht, Klavier.

**Extra: Melodien** (`songs/mel-*.mid`, 50 eigene, 8–9 Takte, beide Hände, 15–50 Schritte, Niveau wie
„Zwielicht“):

- 35 Lieder in verschiedenen Tonarten und Takten (Walzer 3/4, 4/4, 6/8): Herbstwind, Kleiner Bach,
  Mondlicht über dem Dorf, Spiegelsee, Wanderlied, Regenbogen, Schattenspiel, Turmuhr, Fernweh,
  Laternenfest, Nachtzug, Sommerabend, Kleine Uhr, Weidenbaum, Lichtung, Federleicht, Eisblumen,
  Hügelland, Kaminfeuer, Dämmerstunde, Möwenflug, Wolkenschiff, Morgentau, Sternschnuppe, Altes Foto,
  Fischerboot, Brunnenplatz, Nebelhorn, Ballonfahrt, Ritterburg, Hirsch im Wald, Seidenfaden, Kirschblüte,
  Schaukelstuhl, Feierabend.
- 7 langsame, gefühlvolle Klavierstücke mit gebrochenen Akkorden in der linken Hand, in der Art
  melancholischer Spiele-Klavierballaden (eigene Melodien, nichts übernommen): Ruinen im Abendrot,
  Letzte Fähre, Leuchtfeuer am Meer, Blaue Erinnerung, Stille Ebene, Wasser und Stein, Funken im Dunkel.
- 8 Stücke mit je eigener Idee, angeregt vom Stil von „Ocean Eyes“ (schwebend, Halbtempo, C–D–Em–G) und
  dem Soundtrack von „Clair Obscur: Expedition 33“ (neoromantisch, französischer Walzer) – eigene
  Melodien, nichts übernommen: Tiefblau (Synkopen, offene Akkorde), Walzer am Kanal (schneller
  Akkordeon-Walzer), Fallende Lichter (6/8, fallende Linie), Salzwasser (rechte Hand zweistimmig),
  Gemaltes Echo (linke Hand antwortet), Leuchtende Quallen (hoch, viele Pausen, lydisch),
  Roter Fächer (Habanera-Rhythmus, 2/4), Verblasstes Gemälde (Spieluhr, geborgtes b-Moll).
- Doppelt-Prüfung beim Erzeugen (nicht in `run.sh`, gilt für alle Gruppen): kein Titel doppelt; keine zwei Stücke mit gleichem
  Anfang (erste 7 Töne gleich geformt) oder einer gemeinsamen Phrase von 8 Tönen mit gleichen Abständen
  und Längen, in jeder Tonart. `run.sh` prüft die Titel.

**Extra: Episch** (`songs/ep-*.mid`, 20 eigene, 12–13 Takte, 32–78 Schritte) – heroische Film- und
Schlachtmusik: Moll, Hornrufe, punktierte Marschrhythmen, Oktaven, linke Hand mit Grundton-Quint-Oktav-
Akkorden („power“) oder pochenden Oktaven („octave“); einige werden schneller (Tempowechsel in der Datei):
Die letzte Festung, Hörner im Nebel, Schildwall, Drachenschatten, Krönung, Ritt durch die Steppe, Feuer auf
den Zinnen, Eid der Wächter, Sturm auf das Tor, Abschied der Helden, Kriegstrommeln, Ruf des Nordens,
Das große Tor, Klingen im Mondlicht, Nach der Schlacht, Königreich unter dem Berg, Flammenschwinge,
Banner im Wind, Letztes Gefecht, Der lange Marsch.

**Extra: Spielmusik** (`songs/sp-*.mid`, 30 eigene, 28–118 Schritte) – im Stil von Spiele-Soundtracks,
eigene Melodien, nichts übernommen:

- Französisch-neoromantisch (Walzer, Chanson, Akkordeon), angeregt von „Clair Obscur“: Gemälde aus Asche,
  Pinselstrich, Mimen im Regen, Laterne der Expedition, Brief an die Stadt, Tanz der Farben, Monolith,
  Sommernachtsfest, Zerbrochene Leinwand, Reise ohne Wiederkehr.
- Düster-barocke Kammermusik (Ostinato, Verzierungen, Alberti-Bass, Orgelpunkt), angeregt von „Silksong“:
  Seidenweberin, Glockenkäfig, Moosgrotte, Dornenkönigin, Pilger der Tiefe, Spinnenfaden, Mondpfad,
  Uhrwerkstadt, Asche und Seide, Stille Höhlenstadt.
- Klassische JRPG-Stücke, angeregt von „Final Fantasy“: Kristallvorspiel (eigenes Arpeggio-Muster),
  Luftschiff über den Wolken, Lied für die Verlorenen, Federtanz am Feldweg, Kampf gegen den Wächter,
  Heimatdorf am Meer, Kristall erlischt, Turm der Magier, Siegeslied der Gefährten, Zeitkompass.

Tempowechsel in: Die letzte Festung, Ritt durch die Steppe, Sturm auf das Tor, Abschied der Helden,
Das große Tor, Letztes Gefecht, Gemälde aus Asche, Brief an die Stadt, Monolith, Reise ohne Wiederkehr,
Lied für die Verlorenen, Kampf gegen den Wächter, Kristall erlischt, Zeitkompass.

**Extra: Sehr fortgeschritten** (`songs/sf-*.mid`, 30 eigene, 21–29 Takte, etwa 110–350 Schritte),
**Extra: Schwer** (`songs/sw-*.mid`, 20 eigene, 21 Takte, etwa 60–240 Schritte),
**Extra: Sehr schwer** (`songs/ss-*.mid`, 20 eigene, 25 Takte, etwa 70–390 Schritte; bis 0.8.0 „Insane“) und
**Extra: Stimmungen** (`songs/st-*.mid`, 20 eigene, 17–21 Takte, etwa 70–320 Schritte, je eine Gemütslage).
So entstehen sie: Für jedes Stück sind Themen von Hand geschrieben (Melodie mit eigenem Rhythmus und
Akkorden, je 4 Takte, meist A, B und C) und eine Form (welches Thema, wie die rechte Hand es ausschmückt,
welche Begleitung links). Ein Hilfsprogramm setzt daraus die Noten: Melodie mit Terzen, Sexten, Oktaven
oder Akkorden, Umspielungen in Sechzehnteln oder Triolen (die Melodie steht immer am Anfang jeder
Gruppe), Arpeggien, Tonleiterläufe in den nächsten Teil; links gebrochene Akkorde, Stride (Bass und
Akkord im Wechsel), Oktaven, Walzer, Alberti. Schwierigkeit kommt aus Sprüngen, vollen Akkorden, Oktaven
und Unabhängigkeit der Hände, nicht aus Tempo:
- **Tempo-Grenze (seit 0.9.0):** höchstens 6 neue Töne pro Sekunde in einer Hand, also Sechzehntel nur bis
  Tempo 90, Triolen bis 120, Achtel bis 180 (bei Tempowechseln zählt das schnellste Tempo des Teils).
  Schnellere Figuren ersetzt das Hilfsprogramm durch langsamere (Sechzehntel → Triolen → Akkorde), Läufe
  fallen weg; Sextolen gibt es nicht mehr. `run.sh` prüft: höchstens 7 neue Tasten je Hand in jeder Sekunde.
- Sehr fortgeschritten: Griffe einer Hand höchstens 6 weiße Tasten (Test in `run.sh`), keine Oktaven.
- Schwer, Sehr schwer, Stimmungen: höchstens 8 weiße Tasten; Oktaven und Stride.
- Wo rechts Triolen laufen, spielt links eine Triolen-Begleitung (und umgekehrt): Die App legt Töne, die
  weniger als eine 32stel auseinander liegen, in einen Schritt; 3 gegen 4 würde verwischen.
- Schlägt die linke Hand eine Taste an, die die rechte gerade hält, lässt sie den Ton im Akkord weg oder
  nimmt in gebrochenen Figuren die nächsttiefere Taste.
- Geprüft beim Erzeugen: Melodietöne auf Schlag 1 (und 3) sind Akkordtöne; kein Takt zu lang oder kurz;
  Handspanne; Tempo-Grenze; keine Doppelungen von Phrasen und Anfängen (gegen alle 246 Stücke).

Stücke, Sehr fortgeschritten: Glasregen, Zinnsoldaten, Lampionnacht, Spiegelwasser, Uhrwerk, Wanderer im
Schnee, Kerzenmenuett, Neonregen, Lied ohne Hafen, Glutwind, Mondscheinbrücke, Steppenfuchs,
Wolkenbibliothek, Asche und Rosen, Seidenstraße (5/4, phrygisch), Taschenuhr, Hafen im Nebel,
Sternschnuppenfang, Verlassene Station, Libellentanz, Bergkapelle, Zahnräder, Abendbrief, Kompassnadel,
Schattentheater, Spieluhr im Dachboden, Weiße Schwingen, Kirmes, Tiefseeleuchten, Aufbruch.

Schwer: Kathedrale aus Eis, Tarantella der Schatten, Turm der sieben Glocken, Wüstensturm, Erinnerung an
Lichter, Mitternachtszug, Lied der Leuchttürme, Gewitter über dem Moor, Sonnenwende, Klagelied der Wellen,
Eisenherz, Mottenflug, Chronik der Zeit (5/4), Galopp der Funken, Requiem für einen Stern, Labyrinth aus
Spiegeln, Flügelschlag, Nordlichtwalzer, Der gefallene König, Himmelssturm.

Sehr schwer: Feuersturm, Der letzte Tanz, Gläserne Ewigkeit, Rache des Ozeans, Thron aus Blitzen, Hexensabbat,
Sternenkollaps, Ballade vom Weltenende, Kristallsturm, Ikarus, Mondfinsternis, Wilde Jagd, Sonnensturm,
Glutkrone, Perpetuum in G, Der Drachenkönig erwacht, Wasserspiele im Sturm, Der Gaukler, Totentanz der
Glocken, Unendlichkeit.

Stimmungen: Zärtlichkeit, Zorn, Verträumt, Alte Postkarten (nostalgisch), Triumph, Spukhaus (unheimlich),
Übermütiger Kobold, Sehnsucht, Frieden (6/8), Unruhe, Hoffnung, Trauerzug, Stolz, Verliebt (Walzer),
Einsamkeit, Kobold im Klee (Jig, 6/8), Geheimnis (5/4, dorisch), Dankbarkeit, Trotz, Schwerelos.

Tempowechsel in: Lied ohne Hafen, Steppenfuchs, Hafen im Nebel, Bergkapelle, Kathedrale aus Eis,
Tarantella der Schatten, Turm der sieben Glocken, Erinnerung an Lichter, Mitternachtszug, Gewitter über
dem Moor, Klagelied der Wellen, Requiem für einen Stern, Der gefallene König, Feuersturm, Der letzte Tanz,
Gläserne Ewigkeit, Ballade vom Weltenende, Ikarus, Mondfinsternis, Der Drachenkönig erwacht, Unendlichkeit.

**Handspanne:** In keinem eingebauten Stück liegen angeschlagene und noch gehaltene Tasten einer Hand
weiter als 8 weiße Tasten (eine Oktave) auseinander (Test in `run.sh`). Dafür wurden in 0.5.0 die
Akkorde der linken Hand in „Stille Felder“ und „Morgenstimmung“ enger gelegt.

Alle Stücke außer Herbstliebe sind zweistimmige Klavier-Bearbeitungen (Spur 1 rechte Hand, Spur 2 linke Hand),
vereinfacht und aus dem Gedächtnis geschrieben, nicht aus einer Notenausgabe: Melodie und Harmonien können
in Einzelheiten vom Original abweichen. Die Melodien sind gemeinfrei; die Bearbeitungen sind eigene.
Die Skripte, die die MIDI-Dateien erzeugt haben, liegen nicht im Repository. Herbstliebe stammt aus den
Noten des Auftraggebers; die Rechte daran sind nicht geprüft.

## 4. Aufbau

```
klavierherz/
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
    09-app.js          Bedienung: Auswahl (mit Sternen), Import, Weiter/Zurück, Abspielen, Tempo, Ton
    10-stars.js        Schwierigkeit: Merkmale messen, Sterne schätzen, Sterntext
    99-main.js         Start, Übergabe von Android (__importShared, __back), Test-Zugang window.__kh
  songs/*.mid          eingebaute Stücke (build.py bettet sie ein)
  songs/songs.json     Reihenfolge, Namen, Gruppe und Sterne der eingebauten Stücke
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
cd /tmp/irgendwo && /home/user/claude.ai/klavierherz/tests/run.sh    # erwartet: 149 passed, 0 failed
/home/user/claude.ai/klavierherz/build-apk.sh                          # baut Klavierherz.apk
```

- Android-SDK wie bei Burgwacht (`/opt/android-sdk`, Gradle 8.14.3, AGP 8.7.3, Plattform 34),
  siehe `burgwacht/README.md` Abschnitt 4.3. Bricht Gradle beim ersten Lauf ab, einmal wiederholen
  (beim ersten Mal werden Bausteine geladen).
- **Version** an drei Stellen gemeinsam ändern: `src/js/01-midi.js` (`VERSION`), `src/page.html`
  (`#credit`), `android/app/build.gradle` (`versionName`, `versionCode` +1). Der Test prüft das.
- Neue Funktionen bekommen eigene Prüfungen in `tests/suite-app.js`.

## 6. Versionsgeschichte

Ab 0.5.0 zählt die Version unter 1.0, weil die App noch nicht fertig ist. Die früheren Versionen
1.0.0–1.3.0 heißen jetzt 0.1–0.4. Der interne Android-`versionCode` steigt trotzdem weiter (0.5.0 = 5),
damit sich die neue APK über die alte installieren lässt.

- **0.19.0** – Etappe 6 der bekannten Lieder: 11 Volkslieder, 8 Choräle, 31 irische, schottische und
  englische Weisen; alle mit Melodie aus freier Quelle; damit 300 bekannte Lieder; 705 eingebaute Stücke;
  Prüfungen unverändert (149).
- **0.18.0** – Etappe 5 der bekannten Lieder: 23 Weihnachtslieder, 15 Choräle, 12 Volkslieder; alle mit
  Melodie aus freier Quelle; „Es kommt ein Schiff, geladen“ korrigiert; 655 eingebaute Stücke; Prüfungen
  unverändert (149).
- **0.17.0** – Etappe 4 der bekannten Lieder: 25 Choräle, 2 Kirchenlieder, britische Lieder und
  Tanzweisen; alle mit Melodie aus freier Quelle; 605 eingebaute Stücke; Prüfungen unverändert (149).
- **0.16.0** – Etappe 3 der bekannten Lieder: 50 deutsche Volks- und Kinderlieder, irische,
  schottische und amerikanische Lieder, Verdi; alle mit Melodie aus freier Quelle; 555 eingebaute
  Stücke; Prüfungen unverändert (149).
- **0.15.0** – Etappe 2 der bekannten Lieder: 50 Weihnachts-, Liebes- und Volkslieder und erste
  Klassik-Themen, alle mit Melodie aus freier Quelle (Musikpiraten, christmas-carols, Essener
  Sammlung, Aird, Mutopia); 505 eingebaute Stücke; Prüfungen unverändert (149).
- **0.14.0** – Etappe 1 der bekannten Lieder: 50 Kinder-, Volks- und Weihnachtslieder (37 mit
  Melodie aus freier Quelle, 13 aus dem Gedächtnis), Begleitung automatisch aus der Melodie; 455
  eingebaute Stücke; 1 neue Prüfung (149). Abgleich der 20 bekannten Lieder von 0.x mit freien Quellen:
  keine Korrektur nötig (Morgenstimmung ohne freie Quelle).
- **0.13.0** – Amerikanische Notennamen (C#, F#, B statt Cis, Fis, H); Klappfenster „Optionen“ (⚙️) mit
  Ton an/aus (ersetzt den 🔊-Knopf) und abschaltbarer 1-Sekunden-Pause nach jedem Schleifendurchlauf,
  beides gespeichert; 9 neue Prüfungen (148).
- **0.12.0** – 30 neue, ruhige bis melancholische Melodien (15 Leicht, 15 Mittel) mit bekannten
  Begleitrhythmen (Walzer, Marsch, Alberti, Tresillo, Habanera, Bossa Nova, Shuffle, Walking Bass,
  Pop-Ballade) und gewollten Pausen; 405 eingebaute Stücke; 1 neue Prüfung (139).
- **0.11.0** – Liste neu geordnet: nur noch „Lernen“, „Leicht“, „Mittel“, „Fortgeschritten“, „Schwer“
  (nach Sternen); 115 volle Fassungen „(voll)“ aller Lieder mit 1–2 Sternen (zweite und dritte Taste
  in beiden Händen); 375 eingebaute Stücke; Tests umgestellt und erweitert (138).
- **0.10.0** – Schwierigkeit als Sterne vor jedem Namen in der Liste (½ bis 5, Lernen 0–½; geladene
  Stücke geschätzt); neue Gruppe „Lernen“ ganz oben mit 14 Anfänger-Übungen; App startet weiter mit
  „Herbstliebe“; 260 eingebaute Stücke; 11 neue Prüfungen (132).
- **0.9.0** – Keine sehr schnellen Stellen mehr in den drei schweren Gruppen (Tempo-Grenze, siehe
  Abschnitt 3; „Zahnräder“, „Uhrwerk“, „Steppenfuchs“, „Perpetuum in G“ und „Wasserspiele im Sturm“
  langsamer, damit ihre Sechzehntel bleiben); „Schwer“ auf 21 und „Insane“ auf 25 Takte gekürzt;
  „Insane“ heißt jetzt „Extra: Sehr schwer“ (Dateien `ss-*.mid`); 20 neue Stücke „Extra: Stimmungen“;
  neuer Test für die Tempo-Grenze.

- **0.8.0** – 70 neue eigene, lange Stücke ganz unten in drei Gruppen: „Extra: Sehr fortgeschritten“ (30),
  „Extra: Schwer“ (20), „Extra: Insane“ (20); Themen von Hand, Ausschmückung mit einem Hilfsprogramm
  (siehe Abschnitt 3); Handspanne höchstens 8 weiße Tasten, in „Sehr fortgeschritten“ höchstens 6;
  neuer Test für die 6-Tasten-Grenze und die Schrittzahlen.

- **0.7.0** – 50 neue eigene Stücke in zwei Gruppen: „Extra: Episch“ (20) und „Extra: Spielmusik“ (30),
  viele mit Tempowechsel; neue Begleitarten der linken Hand (Power-Akkorde, Oktaven, Alberti-Bass);
  Doppelt-Prüfung gegen alle Stücke.

- **0.6.1** – Die 8 letzten Melodien („Am alten Pier“ bis „Was bleibt“) klangen zu gleich und sind durch
  8 neue mit je eigener Idee ersetzt (Takt, Rhythmus, Begleitung, Lage), siehe Abschnitt 3.

- **0.6.0** – 50 neue eigene Melodien in der Gruppe „Extra: Melodien“ (35 Lieder, 15 langsame
  Klavierballaden), geprüft auf Dopplungen; Tempo-Zahl sitzt direkt am Regler und wird nicht mehr
  abgeschnitten (vorher zu schmal für „150 %“); auf schmalen Handys passt die Knopfleiste in eine Zeile.

- **0.5.0** – Knopf „⏮ Anfang“; Schleife zwischen zwei Schritten (Knopf und zwei Felder in der Infozeile,
  leuchtet und dreht sich, solange sie an ist); vergrößerte Klaviatur von Hand verschiebbar, ohne dass
  sie zurückspringt, „🎯 Mitlaufen“ schaltet das Mitlaufen wieder ein; 30 kurze eigene Melodien als
  eigene Gruppe „Extra: Kurze Melodien“; Stückauswahl in Gruppen; Handspanne höchstens 8 weiße Tasten
  (Stille Felder, Morgenstimmung angepasst); Ton-Knopf nur noch als Symbol, Knöpfe etwas schmaler.

- **0.4 (früher 1.3.0)** – 25 neue eingebaute Stücke: 5 eigene, eher melancholische Stücke und 20 gemeinfreie Lieder
  (einfach bis leicht fortgeschritten), siehe Abschnitt 3. `build.py` liest Reihenfolge und Namen aus
  `songs/songs.json`. Neue Tests: Anzahl, Namen und Reihenfolge der eingebauten Stücke; jedes öffnet sich
  mit Schritten für beide Hände.

- **0.3 (früher 1.2.0)** – Tempo-Regler in 10er-Schritten (20–150 %, vorher 25–150 % in 5er-Schritten);
  „^“ unter der Klaviatur zeigt die Tasten des nächsten Schritts.

- **0.2 (früher 1.1.0)** – Import erweitert: MusicXML (`.musicxml`, `.xml`, `.mxl`), Hände-Dialog (je Spur rechts/links/
  teilen/weglassen, Teilungspunkt wählbar), MIDI-Kanäle als eigene Spuren, „Öffnen mit“ und „Teilen“ aus
  anderen Apps, Zurück-Taste schließt den Dialog. Fehler behoben: letzter Ton wurde am Ende des Abspielens
  abgeschnitten; Abspielen lief im Hintergrund weiter; nach einem Hänger wurden verpasste Schritte im
  Schnelldurchlauf nachgeholt; volle Speicher führten zu halb gespeicherten Stücken; MIDI-Noten ohne „Aus“
  klangen bis zum Ende; Knöpfe blieben aktiv, wenn ein Stück nicht zu öffnen war.
  Geprüft zusätzlich (nicht Teil von `run.sh`) gegen 150 echte Partituren aus der music21-Sammlung:
  131 stimmen exakt mit music21 überein, die übrigen Abweichungen liegen an Eigenheiten von music21
  (Takte durch verschobene Tempoangaben verlängert, Noten der Länge 0) oder an Haltebögen in der Datei.

- **0.1 (früher 1.0.0)** – erste Version: 88 Tasten mit Handfarben und gehaltenen Tönen, Schritt für Schritt
  Weiter/Zurück, automatisches Abspielen, Tempo 25–150 %, Ton an/aus, Zoom 1×/2×/3× mit Mitlaufen,
  Tastenproportionen wie beim Klavier, MIDI-Import mit Speicherung, eingebautes Stück „Herbstliebe“.

## 7. Offene Punkte / Ideen (nicht umgesetzt, nur nach Zustimmung)

- Importierte Stücke wieder löschen oder umbenennen.
- Hände eines schon importierten Stücks nachträglich ändern (bisher nur beim Import).
- Wiederholungen in MusicXML ausschreiben.
- Schneller springen (z. B. zu einem Takt), da ein Stück Hunderte Schritte hat.
- Nicht getestet: echtes Handy (Dateiauswahl, „Öffnen mit“/„Teilen“, Klang, Lesbarkeit der Tasten bei 1×, Darstellung der Sterne ★ ½ ☆ in der Android-Auswahlliste, Klang der vollen Fassungen).
