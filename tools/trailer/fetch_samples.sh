#!/usr/bin/env bash
# The recorded instruments for the trailers' score (docs/TRAILER.md, "The score's instruments"): the parts of the
# VSCO 2 Community Edition (Versilian Studios, CC0 1.0) that tools/trailer/render_score.js plays, fetched into
# TRAILER_SAMPLES (~/.cache/blue-hour/VSCO-2-CE), never into the repository. About 1 GB. Run again: nothing to do.
set -eu
DIR=${TRAILER_SAMPLES:-$HOME/.cache/blue-hour/VSCO-2-CE}
if [ ! -d "$DIR/.git" ]; then
  mkdir -p "$(dirname "$DIR")"
  git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/sgossner/VSCO-2-CE "$DIR"
fi
cd "$DIR"
git sparse-checkout set --no-cone "/LICENSE" "/Strings/Violin Section/susVib/*" "/Strings/Viola Section/susvib/*" \
  "/Strings/Cello Section/susvib/*" "/Strings/Solo Contrabass/SusVib/*" "/Strings/Harp/*" "/Brass/F Horn/sus/*" \
  "/Brass/Tenor Trombone/sus/*" "/Brass/Tuba/sus/*" "/Percussion/Timpani/*" "/Percussion/BDrumNewhit*" \
  "/Percussion/Glock/*" "/Keys/Upright Piano/*"
git checkout -q
echo "$DIR: $(find . -name '*.wav' | wc -l) recordings"
