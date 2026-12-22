# CLAUDE.md

Dieses Repository enthält mehrere voneinander unabhängige Apps. Jede App hat ihren eigenen Ordner mit
allem, was zu ihr gehört: Quellcode, Tests, Android-Projekt, fertige APK, README und Backups.

| App | Ordner | Was es ist | Artefakt (Seite zum Veröffentlichen) |
|---|---|---|---|
| **Burgwacht** | `burgwacht/` | Burg-Verteidigungsspiel | https://claude.ai/artifact/VDNPywsdLafNYmZQnJ6FWX (`burgwacht.html`) |
| **Stegi** | `stegi/` | Stego-Tamagotchi für Kinder | https://claude.ai/artifact/WXD6SMnTBsPSbvYhp2E45y (`stegi.html`) |
| **Klavierherz** | `klavierherz/` | Klavier lernen mit MIDI und MusicXML | keins, nur APK |
| **Hundepulli** | `hundepulli/` | Strickanleitung für einen Hundepulli | keins, nur APK |
| **ABC-Finger** | `abc-finger/` | Buchstaben-Lern-App für Kinder | https://claude.ai/artifact/Jhh4qRKBn8hE1owkC54c8u (`abc-finger.html`) |

**Lies vor der Arbeit an einer App deren `README.md` vollständig, und nur diese.** Dort stehen Aufbau,
Bauen, Ausliefern, Werte, Tests und Fallstricke. Die anderen Apps und die `backup/`-Ordner nicht lesen,
außer sie werden als Vorlage gebraucht. Diese Datei enthält nur, was für alle Apps gilt.

## Mit dem Auftraggeber

- Er schreibt Deutsch, antworte auf Deutsch. Code und Kommentare auf Englisch, Texte in den Apps auf Deutsch.
- **Erst fragen, dann handeln.** Nichts erstellen, ändern, starten oder umsetzen ohne sein „Ja“.
  Eine Frage von ihm („Kannst du …?“) ist keine Erlaubnis: erst sagen, ob und wie es geht, dann warten.
- Geht etwas nicht genau wie gesagt: anhalten, kurz erklären, Alternative nennen, fragen.
- Nicht mehr bauen als besprochen. Eigene Ideen vorschlagen, aber erst nach Zustimmung umsetzen.
  Was du selbst festgelegt hast (Zahlen, Auslegungen), in der Antwort offen nennen.
- Bei Rückfragen immer einen eigenen Vorschlag mitgeben. Im Zweifel lieber einmal mehr fragen.
- Ehrlich berichten, was getestet wurde (Browser-Emulator) und was nicht (echtes Handy, Klang).

## Bei jeder Änderung an einer App

`<app>` steht für den Ordner der App.

1. **Vor größeren Runden ein Backup** nach `<app>/backup/v<Version>/` als eigenen Commit (Befehl unten).
2. Nur die Quellen bearbeiten (`<app>/src/`, bei Klavierherz auch `songs/`). Erzeugte Dateien nie von Hand
   ändern: `<app>/*.html` und `<app>/android/app/src/main/assets/index.html`.
3. Code kommentieren und veraltete Kommentare mit korrigieren.
4. Version an allen Stellen erhöhen, die die README der App nennt.
5. Alle Tests der App aus einem Scratch-Ordner: `<app>/tests/run.sh` – nur ausliefern, wenn alles grün ist.
   Neue Funktionen bekommen eigene Prüfungen.
6. APK bauen: `<app>/build-apk.sh` (Android-SDK in `/opt/android-sdk`; fehlt es, siehe
   `burgwacht/README.md` Abschnitt 4.3).
7. Hat die App ein Artefakt: die Seite aus der Tabelle auf das **bestehende** Artefakt veröffentlichen
   (URL mitgeben, sonst entsteht ein neuer Link).
8. Die APK an ihn schicken, bei Burgwacht und Stegi auch `android/app/src/main/assets/index.html`.
9. README der App (Werte, Versionsgeschichte, offene Punkte) aktualisieren, committen, pushen.
10. Nach seinem „Ja“ in `main` übernehmen (siehe Git).

Hilfsdateien, Probeskripte und Bilder gehören in den Scratchpad-Ordner, nicht ins Repository.

### Backup anlegen

Im Hauptordner des Repositorys, `APP` und `V` anpassen. Danach eine Zeile in `<app>/backup/README.md` ergänzen.

```bash
APP=burgwacht V=0.8.2; mkdir -p "$APP/backup/v$V" && git archive HEAD:"$APP" | tar -x -C "$APP/backup/v$V" --anchored --exclude=backup
```

## Git

- **`main` ist der gemeinsame, fertige Stand aller Apps.** Neue Arbeit immer vom aktuellen `main` beginnen.
  Fehlt dort etwas aus der Tabelle oben, ist die Sitzung vom falschen Branch gestartet: `git fetch origin main`.
- Jede Sitzung arbeitet auf ihrem eigenen Branch. Ist die Arbeit fertig und getestet, fragen, ob sie in `main`
  übernommen werden soll, und es nach seinem „Ja“ tun. Sonst sehen spätere Sitzungen sie nicht.
- Commit-Nachrichten auf Englisch, beginnend mit App und Version.

## Neue App

Eigener Ordner im Hauptordner, benannt wie die App (klein, mit Bindestrich), mit eigener `README.md` und
demselben Aufbau wie die anderen Apps. Als Vorlage gezielt `build.py`, `build-apk.sh` und `android/` einer
vorhandenen App ansehen. Dann die Tabelle oben ergänzen.
