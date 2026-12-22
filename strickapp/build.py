#!/usr/bin/env python3
"""Assembles src/ into one standalone page: android/app/src/main/assets/index.html (used by the APK and the tests)."""
import os

ROOT = os.path.dirname(os.path.abspath(__file__))
read = lambda *p: open(os.path.join(ROOT, 'src', *p), encoding='utf-8').read()


def main():
    page = ('<!doctype html><html lang="de"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
            '<title>Hundepulli Fischgrät</title><style>\n' + read('style.css') + '</style></head><body>\n' +
            read('page.html') + '\n<script>\n' + read('pattern.js') + '\n' + read('draw.js') + '\n' + read('app.js') + '</script>\n</body></html>\n')
    out = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'index.html')
    open(out, 'w', encoding='utf-8').write(page)
    print('built', os.path.relpath(out, ROOT))


if __name__ == '__main__':
    main()
