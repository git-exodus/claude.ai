#!/usr/bin/env python3
"""Assembles the app from src/ into its two deliverables (same page, no internet needed).

  android/app/src/main/assets/index.html   page for the APK
  abc-finger.html                          page for the Claude artifact (adds a search description)

Source layout:
  src/page.html   markup of all screens and the settings overlay
  src/style.css   every style rule
  src/js/*.js     app code; files are concatenated in name order into ONE function
                  scope, so they share top-level names. The numeric prefixes define
                  the load order.
"""
import glob, os, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
read = lambda *p: open(os.path.join(ROOT, *p), encoding='utf-8').read()

HEAD = ('<!doctype html><html lang="de"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">'
        '<title>ABC-Finger</title>\n')
SEARCH = ('<meta name="claude:search" content="Lern-App für Kinder von 3 bis 5 Jahren: Buchstaben mit dem '
          'Finger nachmalen, fehlende Buchstaben in Bildwörtern finden und weitere kleine Lernspiele. '
          'Bunte große Knöpfe, Emoji-Bilder und Sprachausgabe. Auch bekannt als ABC-Lernspiel oder '
          'Schreiblern-App für Vorschulkinder.">\n')


def script():
    files = sorted(glob.glob(os.path.join(ROOT, 'src', 'js', '*.js')))
    parts = ['/* ===== %s ===== */\n%s' % (os.path.basename(f), open(f, encoding='utf-8').read().rstrip())
             for f in files]
    return "(() => {\n'use strict';\n\n" + '\n\n'.join(parts) + '\n})();\n'


def main():
    body = ('<style>\n' + read('src', 'style.css') + '</style>\n</head><body>\n' +
            read('src', 'page.html') + '\n<script>\n' + script() + '</script>\n</body></html>\n')
    asset = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'index.html')
    os.makedirs(os.path.dirname(asset), exist_ok=True)
    open(asset, 'w', encoding='utf-8').write(HEAD + body)
    open(os.path.join(ROOT, 'abc-finger.html'), 'w', encoding='utf-8').write(HEAD + SEARCH + body)
    print('built', os.path.relpath(asset, ROOT), 'and abc-finger.html')


if __name__ == '__main__':
    sys.exit(main())
