#!/bin/bash
# The roads check's drive to 109 from start 1 (372,-1041), played N times (default 6) in one page, each stand traced:
# the spread of its time against the check's limit, for a change to the traffic on the one-way street north of Hachiko.
#   tools/job.sh run six -- tools/drive_six.sh [n] [log]
n=${1:-6}; log=${2:-/tmp/drive_six.log}
from=$(for i in $(seq $n); do printf '372,-1041;'; done)
GAME_TIME=${GAME_TIME:-17:57} TIMED=1 TRACE=1 CRAWL=${CRAWL:-} TO=268,-998.6 FROM="${from%;}" xvfb-run -a node tools/road_drive.js shibuya >"$log" 2>&1
grep -E '^(ok|FAIL) +start' "$log"
