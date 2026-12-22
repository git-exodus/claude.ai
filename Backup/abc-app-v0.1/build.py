#!/usr/bin/env python3
"""Assembles the app from src/ into the page that goes into the APK.

  android/app/src/main/assets/index.html   standalone page (no internet needed)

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


def script():
    files = sorted(glob.glob(os.path.join(ROOT, 'src', 'js', '*.js')))
    parts = ['/* ===== %s ===== */\n%s' % (os.path.basename(f), open(f, encoding='utf-8').read().rstrip())
             for f in files]
    return "(() => {\n'use strict';\n\n" + '\n\n'.join(parts) + '\n})();\n'


def main():
    page = (HEAD + '<style>\n' + read('src', 'style.css') + '</style>\n</head><body>\n' +
            read('src', 'page.html') + '\n<script>\n' + script() + '</script>\n</body></html>\n')
    asset = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'index.html')
    os.makedirs(os.path.dirname(asset), exist_ok=True)
    open(asset, 'w', encoding='utf-8').write(page)
    print('built', os.path.relpath(asset, ROOT))


if __name__ == '__main__':
    sys.exit(main())
