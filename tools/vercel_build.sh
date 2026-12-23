#!/usr/bin/env bash
# Vercel's build (vercel.json buildCommand): web/ is served as it is, its scripts without their
# comments and spaces (tools/minify_site.js). It leaves any video out of the deployment, and stamps the page and writes web/version.json for it (the release reads as the
# VERSION and the commit, as GitHub Pages' reads as the VERSION and the run number: .github/workflows/pages.yml).
# A script, not a line in vercel.json: Vercel refuses a buildCommand longer than 256 characters.
set -eu
cd "$(dirname "$0")/.."
find web/data \( -name '*.mp4' -o -name '*.webm' \) -delete
v=$(tr -d '[:space:]' < VERSION)
c=${VERCEL_GIT_COMMIT_SHA:-}
# The stamp (tools/stamp.js, issue 116): version.json, and every address the page asks for given the hash of its
# file, so that one page load is of one commit whatever a browser kept from the one before.
node tools/minify_site.js
# The title's shader programs (web/bank.js): recorded where there is a browser, by the Pages deploy of the same commit, which is
# up before `live` moves. Without them, or with a list of the commit before, the page makes what it lacks as it goes.
for t in low medium high; do
  f="web/data/shibuya/programs_$t.json"
  curl -fsS --retry 3 --max-time 60 -A 'blue-hour-build (+https://github.com/Mira190/blue-hour)' "https://mira190.github.io/blue-hour/data/shibuya/programs_$t.json?c=${c:-local}" -o "$f" || { echo "no programs for $t"; rm -f "$f"; }
done
node tools/stamp.js --commit "${c:-local}" --version "$v" --release "$(printf '%s+%.7s' "$v" "$c")"
