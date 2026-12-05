#!/usr/bin/env bash
# Stills of a dozen of the field notebook's things (docs/FINDS.md), on a desktop (1440x900) and a phone (390x844), at
# day, at dusk and at night, each as it was noticed from its stand, on one contact sheet. Played as a job (AGENTS.md):
#   tools/job.sh run shots -- tools/finds_shots.sh [out]
# Writes out/<size>-<hour>/<id>.jpg, and out/sheet-<size>.jpg (tools/contact_sheet.py). SIZES=390x844: one size alone.
set -u
OUT=${1:-/tmp/finds-shots}
IDS=${IDS:-hachiko_lid,dogensaka_lo,sewer23,hydrant,kumo1,kumo4,layers,cat_day,cat_night,inari_torii,inari_fox,koibumi,koban_lost,ghost_ryokan,enamel,mitten}
mkdir -p "$OUT"
for sz in ${SIZES:-1440x900 390x844}; do
  for h in day:780 dusk:1040 night:1320; do
    d="$OUT/$sz-${h%%:*}"; mkdir -p "$d"
    STILLS=1 ONLY="$IDS" CLOCK="${h#*:}" xvfb-run -a node tools/finds_play.js "$d" "$sz" >"$d.log" 2>&1
    echo "$sz ${h%%:*}: $(ls "$d"/*.jpg 2>/dev/null | grep -vc notebook) stills $(grep -c '^FAIL' "$d.log") FAIL"
  done
done
# one sheet a size: a row of the things at each hour (a "-" where a thing is not of that hour)
for sz in 1440x900 390x844; do
  files=(); for h in day dusk night; do for id in ${IDS//,/ }; do f="$OUT/$sz-$h/$id.jpg"; [ -f "$f" ] && files+=("$f") || files+=(-); done; done
  python3 tools/contact_sheet.py "$OUT/sheet-$sz.jpg" "$(echo "$IDS" | tr ',' '\n' | wc -l)" "$([ "$sz" = 390x844 ] && echo 110 || echo 240)" "${files[@]}"
done
echo "sheets: $OUT/sheet-1440x900.jpg $OUT/sheet-390x844.jpg"
