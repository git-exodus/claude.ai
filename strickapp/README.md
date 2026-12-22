# Hundepulli Fischgrät (Strick-App)

Android-App mit einer vollständigen Strickanleitung für einen Hundepulli. Vorbild war ein gekaufter
Pulli (Marke Hunter), von dem der Auftraggeber zwei Fotos geschickt hat. Die App berechnet die
Anleitung maschengenau aus Maschenprobe und Maßen. Sie hat einen Reihenzähler und speichert, was
abgehakt ist.

**Stand: Version 1.1.** Für die Zusammenarbeit mit dem Auftraggeber gelten dieselben Regeln wie
in `../CLAUDE.md` und `../burgwacht/README.md` Abschnitt 2.

## Aufbau

```
strickapp/
├── build.py            setzt src/ zu android/app/src/main/assets/index.html zusammen (eine Datei, offline)
├── build-apk.sh        build.py + Gradle + Kopie nach Hundepulli.apk
├── Hundepulli.apk      ERZEUGT (Debug-signiert, wird mit eingecheckt)
├── src/
│   ├── pattern.js      Rechenkern: Pattern.compute(maße) → Abschnitte, Rundenplan, Diagramm. Kein DOM.
│   ├── draw.js         Zeichnungen als SVG (Schnittzeichnung, Rundenkarte, Einteilungsbalken,
│   │                   Strickschrift, Rundung). Rechnet nur aus compute() und r.layout(i).
│   ├── app.js          Oberfläche: Reiter Anleitung / Zähler / Maße, localStorage "hundepulli.v1"
│   ├── page.html, style.css
├── android/            WebView-App wie bei Burgwacht (Paket com.strickapp.hundepulli)
└── tests/
    ├── run.sh          alles bauen und testen (aus einem Scratch-Ordner starten, Bilder landen dort)
    ├── test-pattern.js Maschenzahlen + Zeichnungen für Standardgröße + 60 Größen/Maschenproben (~21 000 Prüfungen)
    └── test-ui.js      Playwright, Handygröße: Reiter, Abhaken, Zähler, Formular, Speichern, Zurück-Taste
```

Bauen: `python3 build.py`, APK: `./build-apk.sh` (Android-SDK wie in `../burgwacht/README.md` 4.3).
Version an zwei Stellen erhöhen: `android/app/build.gradle` (versionCode/versionName) und oben in dieser Datei.

## Konstruktion der Anleitung (pattern.js)

Gestrickt wird von oben nach unten, in Runden bis zum Bauchende, danach der Rücken in Reihen.

1. **Kragen**: N M (Vielfaches von 4), 2 re 2 li.
2. **Einteilungsrunde**: Bauchseite A (S) | Brustkeil (1) | Bauchseite B (S) | Seitenkeil (1) | Rücken (B) | Seitenkeil (1).
   Der Rundenbeginn liegt an der Unterseite. B = N − 2S − 3.
3. **Schulter** (Ar Runden): Die drei Keile sind glatt rechts und wachsen um je 2 M pro Zunahmerunde,
   gleichmäßig verteilt: Brustkeil bis W, Seitenkeile bis L (alle ungerade). Bauchteil P = 2S + W.
4. **Beinlöcher**: Die Seitenkeile (L M) werden abgekettet, in der nächsten Runde X M neu angeschlagen.
   X = (Brust − B − P)/2, Umfang C = B + P + 2X.
5. **Fischgrät-Feld** in der Rückenmitte: gerade Anzahl Streifen zu 8 M, mit je 1 rechten Trenn-M
   dazwischen und außen (Pw = 9·Streifen + 1). Diagonale 2re-2li-Rippe, die in jeder ungeraden
   Musterreihe um 1 M wandert; die Streifen A und B laufen gegenläufig. Gerade Musterreihen: Maschen
   stricken, wie sie erscheinen. Beginn ≈ 3 cm vor den Beinlöchern; der Beginn wird so gewählt, dass
   die Verschiebereihen im Reihenteil immer Hinreihen sind. Das Feld endet vor der Rundung.
6. **Leinenloch**: H M (≈ 2,5 cm) in der Rückenmitte abketten, in der nächsten Runde neu anschlagen,
   etwa 2 cm hinter den Beinlöchern.
7. **Bauchende**: P M am Rundenbeginn abketten, dann F = B + 2X M in Reihen (Randmaschen rechts).
8. **Rundung**: Er Reihen (gerade Zahl), Abketten am Reihenanfang nach einer Viertel-Ellipse, beide
   Seiten gleich, dann alle restlichen M abketten.
9. **Blenden**: Beinlöcher und hintere Öffnung aufnehmen (Vielfache von 4), 2 re 2 li. Das Leinenloch
   wird mit festen Maschen umhäkelt.

Grundmuster überall sonst: 3 re, 1 li mit festen Spalten, also immer „stricken, wie sie erscheinen“.

## Bilder (draw.js)

Der Auftraggeber kann selbst nicht stricken. Die Bilder sollen eine normal fortgeschrittene Strickerin
ohne Erklärung verstehen, deshalb gelten die Regeln aus gedruckten Anleitungen:

- **Schnittzeichnung** (oben in „Anleitung“): Ober- und Unterseite, Maße in cm und M.
- **Strickschrift** Fischgrät-Feld: leeres Kästchen = rechte M, Strich = linke M, jede Runde **von rechts
  nach links**, Reihe 1 unten, Reihennummern rechts, Trennmaschen grau. Spalte x zeigt die Masche
  `cols-1-x` in Strickreihenfolge, die Texte stehen in Strickreihenfolge.
- **Rundenkarte**: alle Runden aufgeschnitten an der Bauchmitte, von außen gesehen (Rückenmitte in der
  Mitte, Strickrichtung ←). Im Zähler ist sie klein mit roter Linie „Wo bin ich?“ zu sehen.
- **Einteilungsbalken**: eine Runde in Strickreihenfolge (links → rechts), Fähnchen = Maschenmarkierer.
  Zu sehen in den Abschnitten 3, 4, 6, 7, 8 und im Zähler.
- **Rundung**: Treppenbild der Abkettungen, Hinreihen beginnen rechts (Ansicht von außen).

Die SVG-Muster (Schraffuren, Pfeile) stehen **einmal** in `#defs` (Draw.defs()), nicht in jedem Bild:
Muster in einem versteckten Reiter würden sonst verschwinden. Bei ungültigen Maßen wird nichts gezeichnet.

## Startwerte (aus den Fotos geschätzt, Kugelschreiber ≈ 14 cm)

Maschenprobe 28 M / 38 R auf 10 cm, Nadel 3 mm, Hals 30, Brust 47, Rückenlänge 37, Kragen 12,
Kragen bis Beinloch 11, Brustbreite 10, Beinloch 6,5, Beinloch bis Bauchende 9 (alle in cm).
Daraus ergeben sich: 84 M Anschlag, 132 M Brust, 46 Kragenrunden, 131 Runden/Reihen nach dem Kragen,
≈ 75 g Wolle.

## Versionsgeschichte

- **1.1** (2026-12-16): Bilder: Schnittzeichnung, Strickschrift nach Standard, Rundenkarte, Einteilungsbalken, Rundung; im Zähler Einteilung, Strickschrift-Reihe und „Wo bin ich?“.
- **1.0** (2026-12-16): erste Version. Anleitung, Fischgrät-Diagramm, Rundenplan, Zähler, Maße-Formular.

## Offene Punkte

- Nicht auf einem echten Handy getestet, nur im Chromium-Emulator (390 × 844).
- Die Startmaße sind aus Fotos geschätzt. Die echte Passform hängt von der Maschenprobe und den Maßen des Hundes ab.
- Die Wollmenge ist eine grobe Schätzung (0,03 g/cm² bei 28 M).
