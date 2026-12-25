#!/bin/sh
# Rebuild public/assets/athlete.bin from a MakeHuman checkout: tools/athlete.sh <makehuman/data> <tmp dir>
set -e; python3 "$(dirname "$0")/build_athlete.py" "$1" "$2" && node "$(dirname "$0")/pack_athlete.mjs" "$2" public/assets
