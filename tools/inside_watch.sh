#!/bin/bash
# The street watch's overlaps at one stand, N plays (default 4) of M minutes (6): every pair of vehicles drawn inside
# each other for 1 s and more (the watch's brief list) and for over 3 s (its failure), with each one's last 6 s.
#   tools/job.sh run inside -- tools/inside_watch.sh [n] [minutes] [x,y] [log dir]      (PORT=8800)
n=${1:-4}; m=${2:-6}; at=${3:-470,-722}; out=${4:-/tmp/inside_watch}; mkdir -p "$out"
for k in $(seq $n); do
  GAME_TIME=${GAME_TIME:-17:57} xvfb-run -a node tools/road_traffic_watch.js shibuya $m $at >"$out/watch-$k.log" 2>&1
  head -1 "$out/watch-$k.log" | python3 -c "
import json,sys
d=json.loads(sys.stdin.readline()); L=d.get('lanes') or {}
print('play $k: inside', len(d['inside']), 'brief', len(d['brief']), {k: v for k, v in L.items() if k != 'knotLog'})
for x in d['inside'] + d['brief']:
  f = x.get('first') or {}
  print('  ', x['t'], {k: {q: (f.get(k) or {}).get(q) for q in ('kind','line','s','ln','lo','v','why','front','heldBy','waive','passBy')} for k in 'AB'})"
done
