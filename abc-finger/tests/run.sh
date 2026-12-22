#!/bin/bash
# Builds the app page (python3 build.py) and runs the test suite against it.
# Exit code 0 = all checks passed. Run it from a scratch directory: the suite
# writes screenshots (home.png, gap.png, …) into the current directory.
#
#   cd /some/scratch/dir && /path/to/abc-finger/tests/run.sh
here="$(cd "$(dirname "$0")" && pwd)"
python3 "$here/../build.py" || exit 1
out="$(node "$here/suite.js" 2>&1)"
echo "suite: $(grep -c '^PASS' <<<"$out") passed, $(grep -c '^FAIL' <<<"$out") failed — $(tail -1 <<<"$out" | cut -c1-200)"
grep '^FAIL' <<<"$out" | cut -c1-400
grep -q 'ALLE TESTS BESTANDEN' <<<"$out"
