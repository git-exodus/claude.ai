#!/bin/bash
# Builds the app page (python3 build.py) and runs the test suite against it.
# Exit code 0 = all checks passed. Run it from a scratch directory: the suite
# writes a screenshot (app.png) into the current directory.
#
#   cd /some/scratch/dir && /path/to/klavier-app/tests/run.sh
here="$(cd "$(dirname "$0")" && pwd)"
python3 "$here/../build.py" || exit 1
out="$(node "$here/suite-app.js" 2>&1)"
echo "suite-app: $(grep -c '^PASS' <<<"$out") passed, $(grep -c '^FAIL' <<<"$out") failed — $(tail -1 <<<"$out")"
grep '^FAIL' <<<"$out"
grep -q 'ALLE TESTS BESTANDEN' <<<"$out"
