#!/usr/bin/env bash
# A probe for the review of the ground at night (not a check): the view from 65 m up, each light held at zero in turn,
# at this commit and before it (origin/train-5-next), on a desktop and a phone; and the planter and the kerb's parts on
# a phone. Stills as JPEGs under <out>, region means in <out>/regions.txt.
#   PORT=8800 tools/night_probe.sh <out dir>
set -e
cd "$(dirname "$0")/.."
OUT=${1:-/tmp/night_probe}
mkdir -p "$OUT"
BEFORE=${BEFORE:-origin/train-5-next}
B=/tmp/night-before
[ -d "$B" ] || git worktree add -f --detach "$B" "$BEFORE" >/dev/null 2>&1 || { git fetch -q origin "${BEFORE#origin/}" && git worktree add -f --detach "$B" "$BEFORE"; }
python3 -u -m http.server 8850 --directory "$B/web" >"$OUT/before-server.log" 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null || true' EXIT
sleep 2
shot() { # tree port dev views out
  local sz=1440x900 l=; [ "$3" = phone ] && { sz=390x844; l=1; }
  mkdir -p "$5"
  PORT=$2 LEAN=$l xvfb-run -a node tools/game_shot.js shibuya "$4" "$5" $sz >"$5.log" 2>&1 || echo "probe $1 $3 $(basename "$4"): game_shot failed ($(tail -2 "$5.log" | paste -sd ';' - | cut -c1-200))"
}
for dev in desktop phone; do
  shot after ${PORT:-8800} $dev tools/views/night-air-parts.json "$OUT/after-air-$dev"
  shot before 8850 $dev "$PWD/tools/views/night-air-parts.json" "$OUT/before-air-$dev"
done
shot after ${PORT:-8800} phone tools/views/night-parts.json "$OUT/after-parts-phone"
python3 - "$OUT" <<'PY' >"$OUT/regions.txt"
import glob, os, sys
import numpy as np
from PIL import Image
out = sys.argv[1]
for f in sorted(glob.glob(os.path.join(out, '*', '*.png'))):
    im = Image.open(f).convert('RGB'); a = np.asarray(im).astype(float) / 255
    a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    y = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
    h, w = y.shape
    g = [[y[i * h // 4:(i + 1) * h // 4, j * w // 4:(j + 1) * w // 4].mean() for j in range(4)] for i in range(4)]
    lower = y[h // 2:].mean()
    print(f"{os.path.relpath(f, out)}  lower {lower:.4f}  grid " + ' | '.join(' '.join(f'{v:.3f}' for v in r) for r in g))
    im.save(f[:-4] + '.jpg', quality=88); os.remove(f)
PY
cat "$OUT/regions.txt" | head -80
