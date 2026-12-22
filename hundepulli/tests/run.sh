#!/bin/bash
# Builds the page and runs all tests. Screenshots go to the current directory (run from a scratch folder).
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
python3 "$HERE/../build.py"
node "$HERE/test-pattern.js"
NODE_PATH="$(npm root -g)" node "$HERE/test-ui.js" "$(pwd)"
