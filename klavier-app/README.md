# Klavierherz

Android-App zum Klavierlernen. Sie zeigt eine Klaviatur mit allen 88 Tasten und markiert für jede Note,
welche Taste gespielt wird: **rechte Hand blau, linke Hand grün**, gehaltene Töne heller.
Stücke werden als MIDI-Dateien importiert und bleiben in der App gespeichert.

Aktuelle Version: **1.0.0**

## 1. Bedienung

| Element | Funktion |
|---|---|
| Auswahlfeld oben | Stück wählen (eingebaute Stücke zuerst, dann die importierten) |
| 📂 Stück laden | MIDI-Datei vom Handy wählen; sie wird geprüft, gespeichert und geöffnet |
| ◀ Zurück / Weiter ▶ | einen Schritt zurück / vor; die neuen Töne erklingen kurz (höchstens 3 s) |
| ▶ Start / ⏸ Stopp | automatisch abspielen ab dem aktuellen Schritt; am Ende wieder von vorn |
| Tempo | 25 % bis 150 % (5 %-Stufen) für das automatische Abspielen und die Tonlänge |
| 🔊 Ton an / 🔇 Ton aus | Klang ein-/ausschalten |
| − 1× + | Zoom der Klaviatur: 1× (alle 88 Tasten), 2×, 3×; vergrößert seitlich mit dem Finger verschiebbar |

- **Ein Schritt** ist jeder Moment, in dem mindestens eine neue Taste angeschlagen wird – beide Hände
  zusammen. Töne, die innerhalb einer 1/32-Note beginnen, zählen als gleichzeitig.
- **Anzeige oben:** „Takt x · Schritt y von n“ und die Namen der neuen Töne je Hand (z. B. „Rechts: Cis4“).
  Deutsche Notennamen (H statt B, Cis, Fis …), C4 = eingestrichenes c (mittleres C).
- **Auf der Taste** steht der Notenname als kleines Schild in der Farbe der Hand; bei schwarzen Tasten
  direkt unter der Taste. Jedes C trägt grau seinen Namen (C1 … C8) zur Orientierung.
- **Zoom folgt:** Ist die Klaviatur vergrößert, rollt sie beim Weiterschalten und Abspielen von selbst zu
  den gespielten Tasten. Passen angeschlagene und gehaltene Tasten nicht zusammen ins Bild, gehen die
  angeschlagenen vor; passen auch die nicht, die der rechten Hand.
- **Tastenform:** Die Höhe der Klaviatur richtet sich nach der Tastenbreite (weiße Taste 5-mal so lang
  wie breit, schwarze 62 % so lang wie weiße), damit sie bei jedem Zoom wie ein Klavier aussieht. Bei 1×
  ist die Klaviatur deshalb flach und steht senkrecht mittig.
- Die App läuft nur **quer**. Der Bildschirm bleibt an, solange sie offen ist.

## 2. MIDI-Import

- Gelesen werden Standard-MIDI-Dateien Typ 0 und 1 (`.mid`, `.midi`, `.kar`). Typ 2 und SMPTE-Zeit
  werden mit Fehlermeldung abgelehnt.
- **Hände:** 1. Spur mit Noten = rechte Hand, jede weitere Spur = linke Hand.
  Hat die Datei nur eine Spur, wird am mittleren C geteilt: ab C4 rechts, darunter links.
- Tempo: Tempowechsel werden beachtet (ohne Angabe 120 Viertel/min). Taktart: die erste in der Datei
  (ohne Angabe 4/4); sie bestimmt nur die Taktnummer in der Anzeige.
- Töne außerhalb der 88 Tasten werden ignoriert.
- Name in der Liste = Dateiname ohne Endung; gibt es ihn schon, wird „ (2)“, „ (3)“ … angehängt.
- Gespeichert wird im `localStorage` der App (Schlüssel `klavierherz.songs`, MIDI als Base64).
  Löschen der App-Daten löscht auch die importierten Stücke.

## 3. Eingebaute Stücke

| Datei | Stück | Daten |
|---|---|---|
| `songs/herbstliebe.mid` | Herbstliebe | A-Dur, 3/4, 156 Takte, 100 Viertel/min, 549 Schritte. Übertragen aus den Notenbildern des Auftraggebers; linke Hand wegen „8ba“ eine Oktave tiefer notiert als geschrieben. Vom Auftraggeber per Anhören (WAV) als richtig bestätigt. |

Neue eingebaute Stücke: `.mid` nach `songs/` legen; der Name ist der Dateiname mit großem Anfangsbuchstaben.

## 4. Aufbau

```
klavier-app/
  src/page.html        Bildschirm (Markup)
  src/style.css        alle Stile
  src/js/*.js          Code, in Namensreihenfolge zu EINEM Funktionsbereich verbunden
    01-midi.js         MIDI lesen, Hände zuordnen, Ticks -> Sekunden (VERSION steht hier)
    02-steps.js        Schritte bilden, gehaltene Töne, Notennamen
    03-audio.js        Klang (Web Audio, synthetischer Klavierton, keine Klangdateien)
    04-keyboard.js     88 Tasten, Markierung, Zoom, Mitlaufen, Tastenproportionen
    05-library.js      eingebaute + importierte Stücke, Speichern
    06-app.js          Bedienung: Auswahl, Import, Weiter/Zurück, Abspielen, Tempo, Ton
    99-main.js         Start und Test-Zugang window.__kh
  songs/*.mid          eingebaute Stücke (build.py bettet sie ein)
  build.py             src/ + songs/ -> android/app/src/main/assets/index.html (erzeugt, nicht bearbeiten)
  build-apk.sh         build.py + Gradle -> Klavierherz.apk
  android/             Android-Hülle: WebView, die index.html lädt; MainActivity öffnet die Dateiauswahl
  tests/run.sh         baut und prüft alles (Playwright, Chromium im Querformat 780×360)
  Klavierherz.apk      fertige App (Debug-signiert)
```

Nur `src/`, `songs/`, `android/app/src/main/java` und `android/app/src/main/res` von Hand bearbeiten.

## 5. Bauen, Testen, Ausliefern

```bash
cd /tmp/irgendwo && /home/user/claude.ai/klavier-app/tests/run.sh    # erwartet: 44 passed, 0 failed
/home/user/claude.ai/klavier-app/build-apk.sh                          # baut Klavierherz.apk
```

- Android-SDK wie bei Burgwacht (`/opt/android-sdk`, Gradle 8.14.3, AGP 8.7.3, Plattform 34),
  siehe `burgwacht/README.md` Abschnitt 4.3. Bricht Gradle beim ersten Lauf ab, einmal wiederholen
  (beim ersten Mal werden Bausteine geladen).
- **Version** an drei Stellen gemeinsam ändern: `src/js/01-midi.js` (`VERSION`), `src/page.html`
  (`#credit`), `android/app/build.gradle` (`versionName`, `versionCode` +1). Der Test prüft das.
- Neue Funktionen bekommen eigene Prüfungen in `tests/suite-app.js`.

## 6. Versionsgeschichte

- **1.0.0** – erste Version: 88 Tasten mit Handfarben und gehaltenen Tönen, Schritt für Schritt
  Weiter/Zurück, automatisches Abspielen, Tempo 25–150 %, Ton an/aus, Zoom 1×/2×/3× mit Mitlaufen,
  Tastenproportionen wie beim Klavier, MIDI-Import mit Speicherung, eingebautes Stück „Herbstliebe“.

## 7. Offene Punkte / Ideen (nicht umgesetzt, nur nach Zustimmung)

- Importierte Stücke wieder löschen oder umbenennen.
- Schneller springen (z. B. zu einem Takt), da ein Stück Hunderte Schritte hat.
- Nicht getestet: echtes Handy (Dateiauswahl, Klang, Lesbarkeit der Tasten bei 1×).
