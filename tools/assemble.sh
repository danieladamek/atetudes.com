#!/bin/bash
# assemble.sh — the upload: a copy of site/, and nothing else. CI publishes this folder; run it locally to inspect one.
#   bash tools/assemble.sh [FOLDER]     default: _site
# site/ holds only public files. The excludes and the check below are the second lock: nothing private ever goes up.
# The one .md that goes up: the Song Library's charts, site/songs/*.atchart.md (charter §6, 2026-12-20). Each is a copy of
# library/songs/, byte for byte, checked by tools/song_library.mjs --check; no other Markdown anywhere passes.
set -euo pipefail
cd "$(dirname "$0")/.."
out="${1:-_site}"
mkdir -p "$out"
rsync -a --delete \
  --exclude='.DS_Store' --exclude='.git*' --exclude='_editor/' --exclude='notes/' \
  --include='/songs/' --include='/songs/*.atchart.md' \
  --exclude='*.command' --exclude='*.py' --exclude='*.md' \
  site/ "$out/"
if find "$out" -not -path "$out/songs/*.atchart.md" \( -name '_editor' -o -name 'notes' -o -name '*.command' -o -name '*.py' -o -name '*.md' -o -name '.git*' -o -name '.htaccess' -o -name '.DS_Store' \) | grep .; then
  echo "Private files found in the upload; stopping." >&2
  exit 1
fi
echo "assembled $(find "$out" -type f | wc -l | tr -d ' ') file(s) in $out"
