#!/usr/bin/env python3
"""Assembles the app page from src/ into android/app/src/main/assets/index.html.

Source layout:
  src/page.html   markup of the screen
  src/style.css   every style rule
  src/js/*.js     app code; concatenated in name order into ONE function scope
                  (they share top-level names; the numeric prefixes define the order)
  songs/*.mid     built-in songs, embedded as base64 (BUILTIN_SONGS). The shown name is
                  the file name with a capital first letter: herbstliebe.mid -> "Herbstliebe".
"""
import base64, glob, json, os

ROOT = os.path.dirname(os.path.abspath(__file__))
read = lambda *p: open(os.path.join(ROOT, *p), encoding='utf-8').read()

HEAD = ('<!doctype html><html lang="de"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">'
        '<title>Klavierherz</title><style>[hidden]{display:none!important}</style></head><body>\n')


def builtin_songs():
    songs = []
    for f in sorted(glob.glob(os.path.join(ROOT, 'songs', '*.mid'))):
        stem = os.path.splitext(os.path.basename(f))[0]
        songs.append({'name': stem[:1].upper() + stem[1:],
                      'data': base64.b64encode(open(f, 'rb').read()).decode()})
    return songs


def script():
    files = sorted(glob.glob(os.path.join(ROOT, 'src', 'js', '*.js')))
    parts = ['/* ===== %s ===== */\n%s' % (os.path.basename(f), open(f, encoding='utf-8').read().rstrip())
             for f in files]
    return ("(() => {\n'use strict';\n\nconst BUILTIN_SONGS = " + json.dumps(builtin_songs()) + ";\n\n" +
            '\n\n'.join(parts) + '\n})();\n')


def main():
    page = (HEAD + '<style>\n' + read('src', 'style.css') + '</style>\n' + read('src', 'page.html') +
            '<script>\n' + script() + '</script>\n</body></html>\n')
    out = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'index.html')
    open(out, 'w', encoding='utf-8').write(page)
    print('built', os.path.relpath(out, ROOT))


if __name__ == '__main__':
    main()
