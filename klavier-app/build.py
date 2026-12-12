#!/usr/bin/env python3
"""Assembles the app page from src/ into android/app/src/main/assets/index.html.

Source layout:
  src/page.html   markup of the screen
  src/style.css   every style rule
  src/js/*.js     app code; concatenated in name order into ONE function scope
                  (they share top-level names; the numeric prefixes define the order)
  songs/*.mid     built-in songs, embedded as base64 (BUILTIN_SONGS).
  songs/songs.json order, shown titles and group: [{"file": "x.mid", "title": "X"}, ...]; an entry
                  with "group": "extra" is listed under "Extra: Kurze Melodien", "melodie" under
                  "Extra: Melodien", "episch" under "Extra: Episch", "spiele" under "Extra: Spielmusik",
                  "fortgeschritten" under "Extra: Sehr fortgeschritten", "schwer" under "Extra: Schwer",
                  "sehrschwer" under "Extra: Sehr schwer", "stimmung" under "Extra: Stimmungen", "lernen" under "Lernen".
                  "stars" (0 to 5 in half steps) is the difficulty shown in the list; without it the
                  app estimates it (src/js/10-stars.js). A .mid file
                  not listed there comes last, named after the file with a capital first letter:
                  herbstliebe.mid -> "Herbstliebe".
"""
import base64, glob, json, os

ROOT = os.path.dirname(os.path.abspath(__file__))
read = lambda *p: open(os.path.join(ROOT, *p), encoding='utf-8').read()

HEAD = ('<!doctype html><html lang="de"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">'
        '<title>Klavierherz</title><style>[hidden]{display:none!important}</style></head><body>\n')


def builtin_songs():
    folder = os.path.join(ROOT, 'songs')
    listed = os.path.join(folder, 'songs.json')
    entries = json.load(open(listed, encoding='utf-8')) if os.path.exists(listed) else []
    known = {e['file'] for e in entries}
    for f in sorted(glob.glob(os.path.join(folder, '*.mid'))):
        name = os.path.basename(f)
        if name not in known:
            stem = os.path.splitext(name)[0]
            entries.append({'file': name, 'title': stem[:1].upper() + stem[1:]})
    return [{'name': e['title'], 'group': e.get('group', 'main'), 'stars': e.get('stars'),
             'data': base64.b64encode(open(os.path.join(folder, e['file']), 'rb').read()).decode()}
            for e in entries]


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
