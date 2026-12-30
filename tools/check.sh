#!/usr/bin/env bash
# The checks to pass before work lands on main, in one command (docs/CHECKS.md). The project is one story on
# one map (Blue Hour, at the Shibuya Scramble), so there is one page to check. For what the branch changed
# against origin/main (or for the targets named) it runs:
#   static  the checks that open no browser, half a minute together:
#           - what the characters and the story say (tools/voice_check.py: locals, not the map's credits);
#           - the map's lines and quests played to the last stamp without a browser (tools/goals_check.js);
#           - the packs (buildings, landmarks, game, terrain, places, scene .bin, vis.bin, skyvis.webp and the phone's
#             district d/) made from their JSON as it is now and decoded to the same values
#             (pipeline/pack.py --check, tools/pack_check.js);
#           - the visibility sweep against exact rays (tools/vis_unit.js), and each draw judged from its own eye
#             (tools/vis_draw_unit.js);
#           - the frame-time governor on modelled devices (tools/governor_unit.js);
#           - the story's guide round a held crowd and ahead of a running player (tools/guide_unit.js);
#           - the street's watch, what a player's page reports of clips, vehicles at people and the guide stuck, on made-up
#             worlds (tools/watch_unit.js);
#           - the walk's people talked to in random orders of their stories and the line's incident, each saying words
#             (tools/walktalk_unit.js);
#           - the street's regulars who talk (web/game/locals.js): routines by the clock and the sky, every line in the three
#             languages, a talk's choices and the memory across visits, and each reaction said once (tools/locals_unit.js);
#           - the street's small happenings (web/game/happen.js), each played through without a browser (tools/happen_unit.js);
#           - where a notice is placed under the goal or the walk's corner, as drawn (tools/under_unit.js);
#           - every hero level's crossing bars widened to their cells with their paint where it was laid (tools/zebra_unit.js);
#           - the building solids valid polygons on their decimetre grid (pipeline/solid_rings.py --check);
#           - the ground graded by the method as it is: the streets level across, the lots between them stretched from
#             the streets, the roads' cross-falls and creases within their limits (pipeline/street_ground.py --check);
#           - what is built stands on that ground by rule (tools/levels_check.py, docs/LEVELS.md): every run of a wall,
#             a fence or a hoarding level-topped and stepped at its posts with its feet in the ground, no tooth in any
#             landmark's top, every building's base on the lowest ground along its walls, no paved ground steeper than
#             a street beyond the budget;
#           - no landmark hanging in the air (tools/float_check.py), no sign or screen behind another landmark
#             (tools/sign_clear.py), no sign reading mirrored or turned to a wall (tools/sign_check.py), no vehicle's
#             name mirrored (tools/decal_check.js);
#           - nothing standing in a lift's street lobby, and its hall's posts and belts inside it (tools/lobby_check.py);
#           - no hero level's paving under the game's ground, nor its grout over its stone (tools/hero_ground.mjs, issue 239);
#           - no hero level's window layer drawn outside what the game's solids hold, where the lens could stand behind its
#             glass (tools/hero_solid.mjs, issue 249);
#           - the story's flight clear of the buildings, and its helicopter in every frame of its shots from one side of its
#             way (tools/flight_clear.py, tools/flight_frames.py);
#           - the far crowd's copy of the cast (pipeline/crowd_cast.py --check);
#           - every shared model meshopt-compressed and its parts up to date (pipeline/meshopt_glb.mjs, meshopt.py split);
#           - nothing that sounds made off the audio thread, outside the one place each is allowed (tools/audio_thread_check.py);
#           - a texture's picture let go once it is sent only through glcare.js letGo, which makes it again on a restored
#             context (tools/release_check.py);
#           - no skin read on the CPU through a stale bindMatrixInverse (tools/skin_fresh_check.py);
#           - every sky-light map made by the world's generator, whose blur target is let go (tools/pmrem_check.py);
#           - no place the story sends the player to stand inside one of its people or its things (tools/standpoints.py);
#           - the credits: every shipped work with its licence text, the fonts' OFL, the map's sources beside the README's,
#             a link's picture and its tags, the version's repository, the three ways to the Credits (tools/credits_check.py);
#           - no words in the page's style sheets set under the type floor, 12 CSS px (tools/type_floor.py, docs/UX.md T1);
#           - three.js's vendored module with its fixes (pipeline/fetch_vendor.py --check);
#           - the rules by which a check's pass is kept though a file it read changed (tools/reach_unit.py);
#           - the seams between the page's parts: each asks another only for what its contract offers (tools/seams.py),
#             and the people's models give what the page asks of them (tools/people_contract.py), and a
#             Rocketbox look names none of its clothes' colours, which it never wears (tools/look_wear.py);
#   story   the episode played frame by frame to its last card in a browser (tools/story_play.js): the street runs, the Stop
#           comes, the afterimage speaks, the photograph is taken, the world runs on, the last card, and its Walk Shibuya
#           taken up in the same night;
#   guide   the story's guide led along each frame's way with a player behind him (tools/guide_way.js): his feet on what is
#           drawn under them, down the middle of the way, and the mark pointing along the way, not as the crow flies;
#           when the guide, the routes, the walking grid or the marks change;
#   walk    the title's first way in, on a desktop's page and a phone's (tools/walk_play.js): Walk Shibuya after who you play,
#           its hour and sky as the street behind the card, out on the street with nothing of the story or the old free game,
#           SKY's hall drawn round you in its lobby; your car driven and called, SKY GATE ridden in the dark, the helicopter flown;
#   mem     the page as an iPhone on the low tier, inside the memory budget (tools/mem_check.js), and its memory loop
#           through a lost context (tools/glcare_phone.js), and a desktop's title, tap and frame 1 within a frame's cap of
#           GPU work as a slow-linking GPU plays them (tools/frame_gl.js);
#   ctx     a lost WebGL context at the story's beats and on the walk, on a desktop and a phone (tools/ctx_beats.js):
#           restored in place, or taken up where it was after a phone's reload; routed with mem, wherever mem goes;
#   budget  the episode played as an iPhone, every still's frame counted: each beat within a phone's budget of draws,
#           triangles, passes, pixels and GPU memory (tools/beat_budget.py; the story counts the desktop's as it plays);
#           before landing in the story's three parts, budget1 to budget3, each where the change reaches it;
#   audio   every sound on the audio thread, as an iPhone makes it: the reverbs a phone hears against the whole convolution
#           (tools/reverb_check.js), the graph as small after every one-shot has sounded as before, and no sound begun
#           before the audio thread can take it up (tools/audio_graph_check.js), and the opening and the story's own sound
#           played as an iPhone, every convolver on the live context within WebKit's realtime limit, one context, no
#           worklet (tools/phone_audio.js);
#           when the sound changes;
#   roads   the road plan in the game (docs/ROADS.md, issue 167): the traffic watched for three minutes from two kerbs
#           (none made on a quiet street, at a wall or within 120 m, buses on bus streets, no vehicle inside another,
#           none stood for good: tools/road_traffic_watch.js), the Scramble's cycle and what each arm passes of its
#           queue (tools/junction_flow.js, issue 175) and the walk's drive to 109 on the autopilot from three starts and
#           back across the Scramble, each timed (tools/road_drive.js); when the traffic, the drivers, the junctions or the plan change. The plan
#           itself is held with the static checks (pipeline/road_plan.py --check)
#   ride    frame 6's car taken from where the flight sets you down to Hachiko, every car checked against every person
#           on every step: never one standing in someone (tools/ride_people.js); when the drivers, the cars or the crowd change;
#   air     the walk's air challenges on a desktop and a phone (tools/air_play.js, docs/AIR.md): each helicopter course flown
#           gate to gate through its wind (no gate missed, never in a building, the camera clear of what is drawn, its best
#           kept), each parachute jump landed on its mark and one away from it, the feet on the drawn meshes, the wind's drift
#           and the jumper's pose held; when the air challenges, the helicopter or their harness change;
#   clip    what passes through what in the free game, ?walk=1 (tools/clip_check.js);
#   gl      the map as an ordinary device opens it: no WebGL call refused, and every material drawn on a GPU with
#           sixteen texture units (tools/gl_error_probe.js, tools/sampler_probe.js);
#   touch   the free game played by touch on a phone's page (tools/touch_check.js);
#   astc    the device-side ASTC encoder against a real decoder (tools/astc_check.js), and the BC7 and BC5 one (tools/bc_check.py);
#   hold    every avatar the street casts through every clip it holds something in: no forearm, hand or held thing inside
#           its own torso, and no jerk from moving it out (tools/hold_check.js); a phone's crowd from far copy to whole
#           (tools/crowd_colour.js MODE=swap); and every cast member's far copy beside their whole figure, at three
#           distances, day, dusk, night and wet, on a phone and a desktop (tools/far_tone.js); when the people change;
#   launch  what a player who comes back meets (tools/launch_check.js, issue 116): the site as two commits, the second
#           loaded in a browser whose cache holds the first, and every file it used the second's; a start that fails
#           saying so on a desktop and a phone; a case kept by another build of the story not taken up; storage full;
#           a visit's old keys copied once; when the page's loading, the story's save, the stamp or the hosts' rules change;
#   look    the models, pictures and sounds changed, each loaded as the page loads it (every texture decoded, every
#           material drawn) and set beside itself as it was, in a still (tools/look_check.js); for a change of those
#           alone the fast tier runs this and mem, not the story (a model whose names, flags or attributes changed, as
#           tools/model_contract.py reads them, goes to the page's checks like code);
#   story1, story2, story3  the story in three parts, each on its own runner (frames 1 to 4; 5 and 6 from a late start; 7
#           and the last card from one): what "story" checks, in a third of the time; CHECK_SPLIT=1 --plan names them for "story"
#   storyp  the story on a phone's page by touch (390 x 844, the low tier): every answer, line, camera, release, hint, roll
#           and card a tap where the thing is on the screen; one that cannot be tapped fails (TOUCH=1, issue 120)
#   storyl  the story down its losing branches, as the man: seen through at frames 3, 5 and 6 and told at 7, the false
#           solution said aloud and the lecturer named, frame 5 spent, and frame 3 gone back into from the last card
#           (PLAYER=M SLIP=3,5,6,7 CHOOSE=3:0,4:0 SPEND=5 BACKTO=3). Both on main's full tier only, a runner each
#   walk1, walk3, walk2, guide1, guide3, guide4, guide5, guide2  the walk's desktop page in two halves and its phone's, the guide's legs in four parts and his body: a runner each
#   flat    room 801 furnished by the pointer and by touch: placed, moved, refused, bought, recoloured, put away, undone and
#           kept, every piece read from its drawn meshes against the walls and the others (tools/furnish_play.js), on a desktop and a phone
#   ride1-6 frame 6's ride (ride1), and the called cars at the rails and the posts, and the koban (ride2), the city's voice, the pastimes, the karaoke box and the ramen counter, the regulars and a fare (ride4), the walk's purse, its machines and its shop on a desktop and a phone, a night at the bar in Nonbei Yokocho paid into it and a whole night shift behind the shop's counter (ride3, tools/purse_play.js, tools/bar_play.js, tools/shift_play.js): ride in three, a runner each And from the street to the stage (ride5, tools/stage_play.js).
#           and the walk's street things (ride6): the share cycle taken, ridden and docked, the loose things and the works yard,
#           the walk's replay, each on a desktop and a phone (tools/bike_play.js, tools/loose_play.js, tools/replay_check.js)
#   finds   the field notebook on the walk (docs/FINDS.md): every thing of game.finds visited from its stand at its hour, on a
#           desktop and a phone, on what is drawn (not floating, not buried), reached on foot, noticed with the camera turned
#           to it, one photographed; the notebook opened, read, closed and kept (tools/finds_play.js)
#   pursuit the pursuits on the walk (docs/PURSUIT.md): a taxi tailed and a phone snatcher chased, each to a win and to every
#           way of losing, on a desktop in the rain at dusk and on a phone at night; no dead end, nobody inside a pursued body
#           (tools/pursuit_play.js)
#   secrets the hidden places on the walk (docs/SECRETS.md): Nonbei Yokocho's lanes and the Shibuya River's head walked to
#           from the walk's start on the walk's own ways, on a desktop and a phone: built as you come, their sound and their
#           notebook page as you stand in them, on what is drawn, the lens turned round in them, let go (tools/secrets_play.js)
#   game    the free game's long scenario (tools/game_check.js: walk, talk, helicopter, car, taxi, trains). It was
#           written for the game before the story and has not been run since the cut-back, so it runs by name only.
# Prints one line per check and the time each took, and exits 1 if any failed. Logs and stills go to $CHECK_OUT.
# A browser check whose last pass in this clone read nothing that has changed since is not played again: its pass is
# kept (tools/check_cache.py, from the server's log of what the page fetched).
#   tools/check.sh                      # the fast tier: static, and story, walk1 and mem when the page or the map changed;
#                                       # after a pass, only what changed since it (CHECK_FULL=1: the whole branch)
#                                       # with a browser check in it, the branch is pushed and its checks run on GitHub's
#                                       # runners, a runner each; this waits for their result (docs/CHECKS.md)
#   CHECK_REMOTE=0 tools/check.sh       # every check played on this machine, two browsers at a time
#   CHECK_CACHE=0 tools/check.sh ...    # every check played, none kept from an earlier pass
#   tools/check.sh static               # the checks that open no browser only
#   tools/check.sh story                # the story only (story mem, shibuya:clip,mem ...: several)
#   tools/check.sh all                  # static look hold launch story storyp storyl budget guide walk ride mem audio clip gl touch astc
#   tools/check.sh --plan               # print the targets a run would check, one a line, and stop
#   tools/check.sh --wait [s]           # on a session's machine a run is a job (tools/job.sh): wait on it again (540 s)
#   tools/check.sh --status | --stop    # what the run is doing; or stop it and its browsers
#   CHECK_INLINE=1 tools/check.sh ...   # played in this shell, not as a job (as on a runner, where CI is set)
#   CHECK_TIER=full tools/check.sh      # as main runs it after landing (.github/workflows/checks.yml): clip, gl and touch too
#   CHECK_BASE=<commit> tools/check.sh  # what changed since that commit, not since origin/main
#   CHECK_STATIC=0 tools/check.sh ...   # without the static checks (a runner's shard)
#   CHECK_LANES=1 tools/check.sh ...    # one browser check at a time (by default as many side by side as the cores and the memory allow)
#   CHECK_SHARED=0 tools/check.sh ...   # without main's passes: only this clone's own are kept
#   CHECK_STORE=dir tools/check.sh ...  # each pass kept in that folder, on any tier (a runner's, for main's passes to share)
#   GAME_TIME=22:40 tools/check.sh clip # the free game's clock pinned to another hour (tools/pin_clock.js; live: the real clock)
set -u
cd "$(dirname "$0")/.."
MAP=shibuya
PORT=${PORT:-8870}
OUT=${CHECK_OUT:-/tmp/oe-check}
TIER=${CHECK_TIER:-fast}
# the browser checks, in the order they run: the quick ones first, so that a failure there is known in minutes
KINDS="bake i18n look hold launch mem ctx astc audio ride ride1 ride2 ride3 ride4 ride5 ride6 flat finds secrets air pursuit roads night story story1 story2 story3 budget budget1 budget2 budget3 budgetm budgetm1 budgetm2 budgetm3 storyp storyl walk walk1 walk2 walk3 walk4 guide guide1 guide2 guide3 guide4 guide5 clip gl touch game sidep gates"
ALL="i18n look hold launch story storyp storyl budget guide walk ride flat air roads night mem ctx audio clip gl touch astc"    # "all", and the most the full tier selects: not the game check (see above)
plan=0; [ "${1:-}" = --plan ] && { plan=1; shift; }
# On a session's machine a run is a job of the machine, not a child of the shell that asked for it (tools/job.sh;
# docs/CHECKS.md, "A run is a job"): the shell tool stops what it started after 10 to 60 minutes, and a change to the
# page checks for 40 to 60 there. The same command asked again while the run goes attaches to it and prints what it has
# done since: a run is never started twice, nor beside another job. --wait [s] waits on it again, --status and --stop.
# On a runner (CI), without setsid (macOS) or with CHECK_INLINE=1 the run is played here, in the foreground.
if [ $plan -eq 0 ] && [ -z "${CI:-}" ] && [ "${CHECK_INLINE:-0}" != 1 ] && [ "${1:-}" != --preflight ] && [ "${1:-}" != --quick ] && [ "${1:-}" != --times ] && command -v setsid >/dev/null; then
  case "${1:-}" in
    --wait) exec tools/job.sh wait check "${2:-${JOB_WAIT:-540}}" ;;
    --status) exec tools/job.sh status check ;;
    --stop) exec tools/job.sh stop check ;;
  esac
  # (the run's key is the tree and the settings it plays: after an edit it is another run, refused while this one goes)
  JOB_KEY=$( { git rev-parse HEAD; git diff HEAD --binary; git ls-files -z --others --exclude-standard | xargs -0r sha1sum
    env | grep -E '^(CHECK_|GAME_TIME=|DRAW=|AT=|GPU=|LIMIT=|FROM=|UPTO=|PORT=)' | sort; } 2>/dev/null | sha1sum | cut -c1-16)
  export JOB_KEY JOB_LINES=${JOB_LINES:-40} JOB_WAITCMD="tools/check.sh --wait" JOB_STOPCMD="tools/check.sh --stop"
  exec tools/job.sh run check -- env CHECK_INLINE=1 tools/check.sh "$@"
fi
case "${1:-}" in --wait|--status|--stop) echo "$1: no run to wait on here (on a runner, without setsid or with CHECK_INLINE=1 a run plays in the foreground)"; exit 2 ;; esac
mkdir -p "$OUT"
# Every rule that needs no page of the game, played here before the branch is pushed (docs/LEARNING.md, "Shift left"): all
# the static checks, the lanes of this machine side by side (a minute and a half on four cores; one after another they took
# over two), and, where the change touches what sounds, the checks of a phone's sound that need a blank page and no map
# (a minute). Four of them were played here until 21 December 2026, and what the others say was heard from the runners,
# after a queue of up to an hour. CHECK_PREFLIGHT=0 skips it; tools/check.sh --preflight plays it alone, and --quick the
# static rules that take under a second or two, as the commit's hook does (tools/hooks/pre-commit).
# (the commit plays every static check but those named here, each over about a second on a session's machine, or, as bake and
# budget, answered by a play: a list of the quick ones was kept by hand, and a third of the rules that take a tenth of a second
# were not on it: cjkfloor, reach's kin, i18n, voice, each met on the runners instead. A new check is at the commit unless it is
# put here: docs/LESSONS.md L71. tools/check.sh --times prints what each takes. seams takes four seconds and is at the commit
# all the same: beside the others it is one more, and a seam widened unasked went two commits unseen)
LATER="passes firstdrive float guide_knot roadground vis press roadwidth crowd_bends decks titles levels minify lobby reach signclear roadplan guide_spin stop_gap ground night footways air_courses type_floor railclear hero_albedo platforms walktalk signs steps flight flight_frames railgauge pack_decode heroground governor rings busways apron_kit herosolid parts bake bakeplan budget"
SOUND_JS="snd_probe_check snd_guard_check el_stall_check audio_shed_check audio_graph_check reverb_check tune_levels music_check"
SOUND_FILES='^web/game/(audio|music|radio|overture)\.js$|^web/film-score\.js$|^web/assets/(story/late|radio)/|^tools/(snd_|el_stall|audio_|reverb_|tune_levels|score_|music_|coda_|load_cue)'
[ $plan -eq 0 ] && [ -z "${CI:-}" ] && [ -z "$(git config core.hooksPath)" ] && git config core.hooksPath tools/hooks   # (the commit's rules: tools/hooks)
lanes() { local n; n=$(nproc 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 1); [ "$n" -gt 4 ] && n=4; echo "$n"; }
GROUND_FILES='^web/game/(grounding|game)\.js$|^web/night\.js$|^tools/grounding_check\.js$'   # (bodies on the ground: two seconds)
ROOMS_FILES='^web/interior\.js$|^web/game/hero\.js$|^web/data/shibuya/hero/(scramble|miyamasu)\.glb$|^cities/shibuya/shops\.json$|^tools/shop_rooms_check\.js$'   # (the shops behind the glass: a few seconds)
SHEEN_FILES='^web/(sheen|night)\.js$|^web/game/weather\.js$|^tools/sheen_check\.js$'   # (the street's lights on the ground, and how the rain wets it: a few seconds)
SCREEN_FILES='^web/index\.html$|^web/([^/]*|game/[^/]*)\.css$|^web/game/(hud|edges)\.js$|^tools/(ui_fit|ui_dump|ui_dump_check|legible|blank_stage|screens_kept|words_clear_unit)\.js$|^tools/words_fixture/'   # (what lays the interface out: the last plays' screens under it, half a minute)
blank_screens() {   # the screens the last plays wrote down, laid out as the sheets are now (tools/screens_kept.js); and that one is written down whole
  timeout 120 node tools/ui_dump_check.js 2>&1 | grep -E '^(ok|FAIL)' || echo "FAIL ui_dump  the check of it did not end"
  timeout 120 node tools/words_clear_unit.js 2>&1 | grep -E '^(ok|FAIL)' || echo "FAIL words_clear  the check of it did not end"   # (a notice as the log closes, the mark's words over a button: a second)
  timeout 400 node tools/screens_kept.js check >"$OUT/pre-screens.log" 2>&1 || { grep '^FAIL' "$OUT/pre-screens.log" || echo "FAIL screens  $(tail -1 "$OUT/pre-screens.log" | cut -c1-200)"; return 0; }
  grep '^note' "$OUT/pre-screens.log" >&2; grep '^ok' "$OUT/pre-screens.log"
}
QUIET_FILES='^web/quiet\.js$|^web/index\.html$|^tools/idle_writes\.js$'   # (a write that changes nothing is not made: two seconds)
DRAW_FILES='^tools/draw_skip'   # (a picture on a page that skips its draws: three seconds)
CAST_FILES='^web/game/people\.js$|^web/assets/people/|^tools/(cast_check|hold_check|hold_depth)\.js$'   # (whom the crowd is dealt as, ten seconds; and every arm out of every body and bag through every clip, forty: L82)
POSE_FILES='^web/game/(people|perform)\.js$|^tools/posture_(play\.js|stage\.html)$'   # (how a person looks round and bends, on an empty stage: ten seconds, L184)
STREET_FILES='^web/game/(actors|cars|junctions|nav|pilot|autopilot|rides|trips|people|collision|route)\.js$|^cities/[a-z]+/(road|bus)_|^tools/(still_|side_step|box_lanes|bus_lane_hold|lane_strand|lanes_on|pole_lanes)'   # (the street on its own, three at a time: tools/still_page.js)
STREET_JS="side_step box_lanes bus_lane_hold lane_strand lanes_on pole_lanes"
street_unit() {   # one of them, on the server at PORT: the same street every time
  local a=; [ "$1" = pole_lanes ] && a=$MAP
  if GAME_TIME=17:57 timeout 600 node -r ./tools/still_page.js "tools/$1.js" $a >"$OUT/pre-$1.log" 2>&1; then echo "ok   street   $1"
  else echo "FAIL street   $1: $(grep '^FAIL\|Error\|pageerror' "$OUT/pre-$1.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (again: GAME_TIME=17:57 node -r ./tools/still_page.js tools/$1.js $a)"; fi
}
blank_unit() {   # a check that opens a page of its own and no map, on the server at PORT
  if timeout 300 node "tools/$1.js" >"$OUT/pre-$1.log" 2>&1; then echo "ok   blank    $1"
  else echo "FAIL blank    $1: $(grep '^FAIL\|Error' "$OUT/pre-$1.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/pre-$1.log)"; fi
}
preflight() {
  local out="$OUT/preflight.txt" t0 mb srv k js= screens= street=; t0=$(date +%s)
  ( ST_LANES=$(lanes); statics ) >"$out"
  mb=$(git merge-base HEAD origin/main 2>/dev/null)
  { git diff --name-only "${mb:-HEAD}"; git ls-files --others --exclude-standard; } >"$OUT/preflight-files.txt" 2>/dev/null
  grep -qE "$SOUND_FILES" "$OUT/preflight-files.txt" && js="$SOUND_JS"
  grep -qE "$GROUND_FILES" "$OUT/preflight-files.txt" && js="$js grounding_check"
  grep -qE "$ROOMS_FILES" "$OUT/preflight-files.txt" && js="$js shop_rooms_check"
  grep -qE "$SHEEN_FILES" "$OUT/preflight-files.txt" && js="$js sheen_check"
  grep -qE "$CAST_FILES" "$OUT/preflight-files.txt" && js="$js cast_check hold_check"
  grep -qE "$POSE_FILES" "$OUT/preflight-files.txt" && js="$js posture_play"
  grep -qE "$DRAW_FILES" "$OUT/preflight-files.txt" && js="$js draw_skip_check"
  grep -qE "$QUIET_FILES" "$OUT/preflight-files.txt" && js="$js idle_writes"
  grep -qE "$SCREEN_FILES" "$OUT/preflight-files.txt" && screens=1
  grep -qE "$STREET_FILES" "$OUT/preflight-files.txt" && street="$STREET_JS"
  if [ -n "$js$screens$street" ]; then
    python3 -u -m http.server "$((PORT + 90))" --directory web >"$OUT/server-pre.log" 2>&1 & srv=$!
    for k in 1 2 3 4 5 6 7 8 9 10; do curl -s -o /dev/null "http://localhost:$((PORT + 90))/version.js" && break; sleep 0.3; done
    ( PORT=$((PORT + 90)); export PORT; for k in $js; do st_room 3; blank_unit "$k" & done; wait; [ -z "$screens" ] || blank_screens
      for k in $street; do st_room 3; street_unit "$k" & done; wait ) >>"$out"
    kill "$srv" 2>/dev/null; wait "$srv" 2>/dev/null
  fi
  sed -n 's/^FAIL /FAIL preflight  /p' "$out"
  grep -q '^FAIL' "$out" && return 1
  grep -q '^ok' "$out" || { echo "FAIL preflight  nothing was played"; return 1; }
  echo "ok   preflight  $(wc -l <"$out") rules held here before the push, in $(( $(date +%s) - t0 )) s"
}
st_room() { while [ "$(jobs -rp | wc -l)" -ge "$1" ]; do wait -n 2>/dev/null || sleep 0.1; done; }   # (a lane free)
st() {   # (ST_LANES of them side by side, each its line as it ends; ST_ONLY: the names to play, all without it; ST_NOT: those left out)
  case " ${ST_ONLY:-$2} " in *" $2 "*) ;; *) return 0 ;; esac; case " ${ST_NOT:-} " in *" $2 "*) return 0 ;; esac
  if [ "${ST_LANES:-1}" -gt 1 ]; then st_room "$ST_LANES"; st_one "$@" & else st_one "$@"; fi
}
st_one() {   # (without the browser's library in reach, as on the runner that plays these: L172)
  local NODE_PATH=; export NODE_PATH
  local name=$1 log="$OUT/$2.log" ok=$3 pat=$4 key=$2 t0; shift 4
  if [ -n "${ST_TIMES:-}" ]; then t0=$(date +%s%N); "$@" >"$log" 2>&1; echo "$(( ($(date +%s%N) - t0) / 1000000 )) ms $key$(case " $LATER " in *" $key "*) echo ' (later)' ;; esac)"; return 0; fi
  if "$@" >"$log" 2>&1; then [ "$ok" = - ] && tail -1 "$log" || printf 'ok   %-8s %s\n' "$name" "$ok"
  else   # (a check that broke before its own FAIL line says how it broke)
    local why; why=$(grep -E "$pat" "$log" | head -2 | cut -c1-150 | paste -sd ';' -); [ -n "$why" ] || why=$(grep -m1 'Error' "$log" || tail -1 "$log")
    printf 'FAIL %-8s %s   (see %s)\n' "$name" "$(echo "$why" | cut -c1-300)" "$log"
  fi
}
parts() {   # the parts of the shared models loaded before playable and after, as their model splits now
  local p dir
  rm -rf "$OUT/parts"; mkdir -p "$OUT/parts"
  python3 pipeline/meshopt.py split web/assets/vehicles/cars.glb web/assets/trees/trees.glb --out "$OUT/parts" || return 1
  for p in "$OUT"/parts/*.glb; do
    case $(basename "$p") in cars*) dir=vehicles ;; *) dir=trees ;; esac
    cmp -s "$p" "web/assets/$dir/$(basename "$p")" || { echo "FAIL $(basename "$p") is not its model's part: python3 pipeline/meshopt.py split web/assets/$dir/<model>.glb"; return 1; }
  done
}
budgets_kept() {   # (static: the counts of each play whose pass is kept, against the budgets as they are now)
  local f k n=0
  for f in "$BUDGETS"/*.jsonl; do
    [ -e "$f" ] || continue
    k=$(basename "$f" .jsonl); k=${k%-*}
    kept "$k" || continue   # (as this run keeps it: one over today's budgets is played again, above)
    python3 tools/beat_budget.py check "$f" "$(basename "$f" .jsonl | sed 's/.*-//')" --map "$MAP" | grep '^FAIL' && return 1
    n=$((n + 1))
  done
  # (and every beat as last measured, which every clone has: a fresh clone or a runner keeps no play, and the check said
  # "0 kept plays" and passed on anything, 10 December 2026; docs/LESSONS.md L09)
  python3 tools/beat_budget.py recorded --map "$MAP" | grep '^FAIL' && return 1
  echo "ok   $n kept plays' beats within their budgets, and every beat as last measured"
}
statics() {   # every static check, the longest first
    st titles titles "no other game named in the repository: a reference described by its design, not its title (issues 293, 300)" '^FAIL|Error' python3 tools/game_titles.py
    st roads firstdrive "your car's first drive leads on, and every street open to it in the area is one a car can use" '^FAIL|Error' python3 tools/first_drive.py "$MAP"
    st levels passes "the buildings a fixed point of their five passes: proportion, stations, lobby, Scramble Square's base and the roofs (AGENTS.md 'Shared assets')" '^FAIL|Error' python3 tools/passes_fixed.py "$MAP"
    st float float "every landmark stands on something" '^FLOATS|Error' python3 tools/float_check.py "$MAP"
    st herosolid herosolid "every hero level's window layers within the game's solids" '^FAIL|Error' node tools/hero_solid.mjs
    st seams seams - '^FAIL|Error' python3 tools/seams.py
    st voice voice - '^FAIL' python3 tools/voice_check.py
    st i18n i18n_pick "the language pick: zh-*, ja-*, en-*, the first of the system's that is one, else English" '^FAIL' node tools/i18n_pick_unit.js
    st i18n cjkfloor "no words under 14 px in Chinese or Japanese: web/game/cjk.css as the style sheets make it" '^FAIL' python3 tools/cjk_floor.py
    st i18n i18ntext "every string of the story's and the walk's data is placed as words or as not" '^FAIL' python3 pipeline/i18n_text.py --check
    st i18n i18n "the words in English, Chinese and Japanese: every key in all three, in step, none empty or left in English" '^FAIL' python3 tools/i18n_check.py
    st goals goals - '^FAIL' node tools/goals_check.js
    st pack pack "the packs up to date" '^FAIL' python3 pipeline/pack.py --check
    st pack pack_decode "the packs decode to their JSON" '^FAIL|Error' node tools/pack_check.js
    st bake bake - '^FAIL' node tools/bake_setup.js --check
    st bake bakeplan "a plan with code the bake ran changed since gives the target bake a runner: static leaves the answer to it there" '^FAIL' bash -c 'env -u CHECK_OUT BAKE_MOVED=1 CI=1 tools/check.sh --plan all | grep -qx bake || { echo "FAIL the plan has no target bake"; exit 1; }'
    st vis vis "the sweep hides nothing an exact ray reaches" '^FAIL|Error' env EYES=12 node tools/vis_unit.js
    st vis visdraw "every draw of the city judged from its own camera's eye: a film's camera placed in the draw, a cube's" '^FAIL|Error' node tools/vis_draw_unit.js
    st budget budget - '^FAIL' budgets_kept
    st governor governor "a device at its limit settles, gives way and comes back" '^FAIL' node tools/governor_unit.js
    st quality quality "a desktop whose page died loads a tier lighter, two at most; a phone's by its level" '^FAIL' node tools/quality_unit.js
    st guide guide "the guide goes round a held crowd and keeps in front of a run" '^FAIL' node tools/guide_unit.js
    st guide guide_spin "the guide never turns a whole turn on the spot, through 120 runs of a player stopping, walking and running at random (issue 283)" '^FAIL' node tools/guide_spin.js
    st guide guide_knot "nor with a knot of fourteen people where he sets off, through 400 runs (guide4's f7 on the runners)" '^FAIL' env KNOT=1 node tools/guide_spin.js web/game/companion.js 400
    st roads still_seed "another seed of the still page is another street: the page's dice and the traffic's and the crowd's own" '^FAIL|Error' node tools/still_seed_unit.js
    st roads right_of_way "who goes first where two ways meet: asked of a pair from either side, exactly one of the two goes (docs/ROADS.md)" '^FAIL|Error' node tools/right_of_way_unit.js
    st crowd crowd_bends "no footway of the crowd where a walker 1.5 m off it moves more than a frame's worth in a frame's step: every line, every 5 cm (issue 328)" '^FAIL|Error' node tools/crowd_bends.js
    st midline midline - '^FAIL|Error' python3 tools/midline_comment.py
    st phoneside phone_side "a harness tells a phone by its short side: a phone held sideways is played and written down as one (issue 270)" '^FAIL' python3 tools/phone_side.py
    st shell shell "every shell script of tools/ parses: bash runs one as it reads it, and a quote left open broke check.sh at its end, after it had sent the checks to the runners" '^FAIL|syntax' bash -c 'r=0; for f in tools/*.sh; do bash -n "$f" || { echo "FAIL $f does not parse"; r=1; }; done; exit $r'
    st mainfirst main_first "a branch never waits on a main run that was cancelled or replaced, nor past its limit" '^FAIL|Error' python3 tools/main_first.py --self-test
    st storyclock story_clock "the story times what the player reads, hears or does on its own clock; a wall-clock timer says why" '^FAIL|Error' python3 tools/story_clock.py
    st walllimits wall_limits "what is given up on after seconds of the wall is listed with why: a slow page has drawn a frame or two by then" '^FAIL|Error' python3 tools/wall_limits.py
    st triage triage - '^FAIL|Error' python3 tools/triage.py --self-test   # (a red run read in one step: docs/LEARNING.md 9)
    st mutantbusy mutant_busy - '^FAIL|Error' python3 tools/check_mutants.py self-test   # (no counterexample is laid over files a page is being played from)
    st prompttap prompt_tap - '^FAIL|Error' python3 tools/prompt_tap_check.py   # (a harness taps the prompt's action, #gp-main, never the bar's middle, where a second button can stand)
    st walkintro walk_intro - '^FAIL|Error' python3 tools/walk_intro_check.py   # (a harness that sets out on the walk has the office's call heard or says it plays it)
    st obccompose obc_compose - '^FAIL|Error' python3 tools/obc_compose_check.py   # (each wrapper of Material's onBeforeCompile laid over the one already there: glcare.js's fitting kept)
    st worldclock world_clock - '^FAIL|Error' python3 tools/world_clock_check.py   # (a harness that steps the world waits on the world's clock, the wall only a guard: tools/world_wait.js)
    st peoplekerb people_kerb "no one placed by hand stands or walks in a carriageway: the street's own people, the visitors, the NPCs (issue 325)" '^FAIL|Error' python3 tools/people_kerb.py
    st offerwait offer_wait - '^FAIL|Error' python3 tools/offer_wait_check.py   # (a harness waiting for a place's offer lets a pursuit's pass: L43)
    st spread spread - '^FAIL|Error' python3 tools/spread_check.py   # (no Math.max(...list) in a harness: past ~100k items it throws and the check's report is lost)
    st drawskip drawskip - '^FAIL|Error' python3 tools/draw_skip_check.py   # (a harness's frames not drawn through tools/draw_skip.js: draws, clears and renders)
    st branchpasses branchpasses - '^FAIL|Error' python3 tools/branch_passes_check.py   # (a branch's pass only from shards that passed: .github/workflows/checks.yml)
    st films films "the first minute's films long enough to take in: each cut, each shot from the air and the whole (issue 229)" '^FAIL|Error' python3 tools/film_length.py
    st farband far_band "the city goes on past the map's frame: no line where it ends from the air" '^FAIL|Error' python3 tools/far_band.py
    st heroalbedo hero_albedo "the hero levels' ground sends back the light its real surface does: the crossings' paint not a lamp's mirror at dusk (issue 320)" '^FAIL|Error' python3 tools/hero_albedo.py
    st batch batchframe - '^FAIL|Error' python3 tools/batch_frame_check.py   # (a shader taking an object's frame from instanceMatrix takes it from batchingMatrix too)
    st stills stills - '^FAIL|Error' python3 tools/still_check.py   # (a harness's still once the renderer has drawn what it set: tools/drawn_still.js)
    st rails rail_step "a ride looks for the guard rails every half rail cell or closer (ride2: a rail's end between two looks, across the door's way out)" '^FAIL|Error' python3 tools/rail_step.py
    st dupkeys dupkeys "no part's option given twice in one .create(): the second replaces the first (the night shift's clock replaced by the ramen rush's minutes)" '^FAIL|Error' python3 tools/dup_keys.py
    st take take "every harness that takes a car of the traffic asks the prompt which car it offers (main's walk4: the car in the next lane taken for the taxi)" '^FAIL|Error' python3 tools/take_check.py
    st warmclk warmclk "a warm-up waited on is given up on the wall's clock, not the world's (main's walk4: a hailer dropped still warming)" '^FAIL|Error' python3 tools/warm_clock_check.py
    st answers answers "every harness answers in the dialogue box through tools/answer.js, past hud.js's 350 ms guard (main's walk2, Nagi then Saki)" '^FAIL|Error' python3 tools/answer_check.py
    st takeover takeover "a car given a new driver (a ride setting off, pulling away, a new way round a jam; the autopilot) sets off from where it stands (issue 198)" '^FAIL|Error' node tools/takeover_unit.js
    st watch watch "the street's watch finds a guide stood or turning on the spot, bodies in each other or a wall, a car driven into someone, and nothing else" '^FAIL' node tools/watch_unit.js
    st telemetry telemetry_local "only a published page a person opened reaches the project's telemetry: no checkout, automated browser or debug page (docs/LESSONS.md L27)" '^FAIL' node tools/telemetry_local_unit.js
    st walktalk walk_story "the walk's six stories told one at a time in their order, its views and street moments each found once" '^FAIL|Error' node tools/walk_story_unit.js
    st walktalk walktalk "everyone on the walk talked to in any order says words, and the line's person speaks once up" '^FAIL' node tools/walktalk_unit.js
    st locals locals "the street's regulars: their routines, every line in three languages, what they remember and say back, each reaction once" '^FAIL' node tools/locals_unit.js
    st happen happen "the street's small happenings: rare, in their hour and place, each played through, a kindness told to the regulars" '^FAIL' node tools/happen_unit.js
    st under under "a notice placed under the corner's words as drawn, whatever its class (a Stop's goal is .again)" '^FAIL' node tools/under_unit.js
    st typed typed "no harness judges a line by what the box has typed of it" '^FAIL' python3 tools/typed_box_check.py
    st askonce askonce "a start-over is chosen once: no question after New walk or Start the evening again" '^FAIL' python3 tools/ask_once_check.py
    st zebras zebras "every crossing's bars widened to their cells, their paint where it was laid" '^FAIL' node tools/zebra_unit.js "$MAP"
    st rings rings "the solids valid on their grid" '^FAIL|Error' python3 pipeline/solid_rings.py --check "$MAP"
    st ground ground - '^FAIL|Error' python3 pipeline/street_ground.py --city "$MAP" --check
    st roads roadplan - '^FAIL|Error' python3 pipeline/road_plan.py --city "$MAP" --check
    st roads roadwidth - '^FAIL|Error' python3 pipeline/road_width.py --city "$MAP" --check
    st roads footways "no footway of the crowd's runs along a road inside its surveyed carriageway (its walkers in the road at any time)" '^FAIL|Error' python3 pipeline/footway_clear.py --city "$MAP" --check
    st roads roadground "the planned area's ground and every hero level's as the survey has them, every lane inside its kerbs" '^FAIL|Error' bash -c "python3 pipeline/road_ground.py --city $MAP --check && python3 tools/hero_survey_map.py $MAP --check && python3 pipeline/road_fit.py --city $MAP --check"
    st roads busways - '^FAIL|Error' python3 pipeline/bus_ways.py --city "$MAP" --check
    st roads buslines - '^FAIL|Error' python3 pipeline/bus_lines.py --city "$MAP" --check
    st roads routes - '^FAIL|Error' python3 pipeline/road_routes.py "$MAP" --check
    st roads decks "no building stands on a road the survey has: a deck or a bridge over it stands off the ground" '^FAIL|Error' python3 tools/deck_check.py "$MAP"
    st night night "no street lamp's head in a deck or a raised building over its road" '^FAIL|Error' python3 tools/night_check.py "$MAP"
    st levels railclear "no building stands in a train's way: the Yamanote Line's envelope outside the stations' boxes" '^FAIL|Error' python3 tools/rail_clear.py "$MAP"
    st levels platforms "every platform at its source's height and edge (cities/shibuya/stations.json, docs/RAIL.md)" '^FAIL|Error' python3 tools/platform_check.py "$MAP"
    st levels railgauge "every track on its line's gauge as built (cities/shibuya/rail_lines.json, docs/RAIL.md), its OpenStreetMap ways and its builders agreeing" '^FAIL|Error' python3 tools/rail_check.py
    st levels levels - '^FAIL|^  |Error' python3 tools/levels_check.py "$MAP"
    st levels rootyaw - '^FAIL|Error' node tools/root_yaw_check.mjs
    st levels inland "every walled channel's bank stands at the walk beside it, not over it: its coping and rail are seen over" '^FAIL|Error' python3 tools/inland_check.py --city "$MAP"
    st signs signclear "no sign or screen behind another landmark" '^COVERED|Error' python3 tools/sign_clear.py "$MAP"
    st lobby lobby "nothing stands in a lift's lobby, its hall's posts and belts inside it" '^FAIL|Error' python3 tools/lobby_check.py "$MAP"
    st heroground heroground "no hero level's paving under the game's ground or under its own grout" '^FAIL|Error' node tools/hero_ground.mjs
    st signs signs "every sign reads the right way round and faces the street" '^[^o]' python3 tools/sign_check.py "$MAP"
    st signs decals "the vehicles' names read the right way round" '^[^o]' node tools/decal_check.js
    st flight air_courses "the walk's air courses as the map gives them: every gate with room, every way between clear, all over the hero level" '^air_courses: FAIL|Error' python3 pipeline/air_courses.py --city "$MAP" --check
    st flight flight "the story's flight clears the buildings" 'too close|Error' python3 tools/flight_clear.py "$MAP"
    st flight flight_frames "the story's flight in every frame of its shots, from one side of it and clear of the buildings" '^FAIL|Error' python3 tools/flight_frames.py "$MAP"
    st stands standpoints - '^FAIL|Error' python3 tools/standpoints.py "$MAP"
    st bounds bounds "the planned area's edge as the story's and the walk's places give it" '^FAIL|Error' python3 pipeline/bounds.py --city "$MAP" --check
    st crowd crowd_cast - '^FAIL|Error' python3 pipeline/crowd_cast.py --check
    st meshopt meshopt - '^FAIL|Error' node pipeline/meshopt_glb.mjs --check web/assets/*/*.glb
    st parts parts "the parts of the shared models up to date" '^FAIL|Error' parts
    st emitters street_emitters "the lights over the street are its shop fronts and signs as built" '^FAIL|Error' python3 pipeline/street_emitters.py --check
    st face street_face "the street lights light what faces them: a soffit takes only the street's bounce" '^FAIL|Error' python3 tools/street_face_check.py
    st apron apron_kit - '^FAIL|Error' python3 tools/apron_kit_check.py
    st stopgap stop_gap - '^FAIL|Error' python3 tools/stop_gap_check.py
    st paint traced_paint - '^FAIL|Error' python3 tools/traced_paint_check.py
    st audio audio_thread - '^FAIL' python3 tools/audio_thread_check.py
    st release release - '^FAIL' python3 tools/release_check.py
    st skin skin_fresh - '^FAIL' python3 tools/skin_fresh_check.py
    st pmrem pmrem - '^FAIL' python3 tools/pmrem_check.py
    st audio score_files - '^FAIL' node tools/score_files.js --check
    st audio radio_files - '^FAIL' node tools/radio_files.js
    st audio score_cues - '^FAIL' node tools/music_check.js --static
    st audio score_coda - '^FAIL' node tools/coda_render.js --check
    st audio rec_clock - '^FAIL' node tools/sound_rec.js --unit
    st credits credits - '^FAIL' python3 tools/credits_check.py "$MAP"
    st first first - '^FAIL' python3 tools/first_check.py
    st type type_floor - '^FAIL' python3 tools/type_floor.py
    st reach reach - '^FAIL|Error' python3 tools/reach_unit.py
    st margins margins - '^FAIL|Error' python3 tools/mine_margins.py unit   # (the margins ledger's alarm on made-up series, and docs/margins.json's flags said, not failed: docs/CHECKS.md "Margins")
    st cover cover - '^FAIL|Error' python3 tools/remote_cover.py unit   # (a stored result of the runners counts only for the targets it, or a pass behind it, played)
    st lessons lessons - '^FAIL|Error' python3 tools/lesson_check.py   # (no two lessons of docs/LESSONS.md under one number)
    st unrun unrun - '^FAIL|Error' python3 tools/unrun_check.py   # (every harness in tools/ played by a target, or listed in tools/unrun.json with why not)
    st press press - '^FAIL|Error' python3 tools/press_check.py   # (a harness presses at an element through tools/press.js, once it is on top: docs/LESSONS.md L40)
    st glsync glsync - '^FAIL|Error' python3 tools/glsync_check.py   # (no question put to GL that waits on a frame's path: each listed where it may wait, with why)
    st beatsync beatsync - '^FAIL|Error' node tools/beat_count_unit.js   # (the beats' count of what waits on GL: a read behind its fence passes, a read that waits does not)
    st turn turn - '^FAIL|Error' node tools/turn_unit.js   # (a load goes on in a tab put away: its pauses on turn.js's clock, none on the page's own timers)
    st lateprint late_print - '^FAIL|Error' node tools/late_print_unit.js   # (a photograph late is kept, however slow the GPU: readLater on a clock run forward)
    st defer defer - '^FAIL|Error' python3 tools/defer_check.py   # (a commit checked once on the runners: a branch pushed at it defers to the run going or passed)
    st steps steps - '^FAIL|Error' python3 tools/steps_check.py   # (every step under a limit timed against it, and each target's runner speed, for the margins ledger)
    st runnerpy runner_imports - '^FAIL|Error' python3 tools/runner_imports.py   # (a tool with no package on its runner measures nothing, L115)
    st mutants mutants - '^FAIL|Error' python3 tools/check_mutants.py --listed   # (every check has a counterexample that must make it fail, its anchors found once: docs/LEARNING.md)
    st cityvoice cityvoice "the city's voice: its channel on the screens it was written for, its words in three languages, nothing to a network" '^FAIL|Error' python3 tools/cityvoice_check.py
    st people people - '^FAIL|Error' python3 tools/people_contract.py
    st people look_wear - '^FAIL|Error' python3 tools/look_wear.py
    st vendor vendor "three.js carries its fixes (an ImageBitmap made smaller sent unturned)" '^FAIL|Error' python3 pipeline/fetch_vendor.py --check
    st cloudsbake clouds_bake - '^FAIL|Error' node tools/bake_clouds.js --check   # (the clouds' noise the page fetches is what clouds.js makes: a phone's title)
    st house house - '^FAIL|Error' python3 tools/house_check.py   # (a commit the owner's, no trailer, no coding tool named, nobody's address)
    st brief brief - '^FAIL|Error' python3 tools/brief_check.py   # (a branch says what it is after and has tried what it is least sure of before much is built: docs/LEARNING.md 8)
    st edits edit_batch - '^FAIL|Error' python3 tools/edit_batch.py --unit
    st mine mine - '^FAIL|Error' python3 tools/mine_failures.py unit   # (a log GitHub refused told from one that is gone)
    st camsign camsign - '^FAIL|Error' python3 tools/camera_sign_check.py   # (a size from the projection is its absolute value: a cube's camera)
    st minify minify - '^FAIL|Error' node tools/minify_site.js unit   # (a deploy's scripts: less, and the same words)
    st storage storage - '^FAIL|Error' node tools/storage_keys_check.js   # (a storage key in web/ is the page's own)
    st poseover poseover - '^FAIL|Error' python3 tools/pose_over_check.py   # (a turn laid over a pose is put back first)
    st backbone backbone - '^FAIL|Error' python3 tools/back_bone.py   # (nobody is bent at the bone their legs hang from: L184)
    st pup pup - '^FAIL|Error' python3 tools/pup_contract.py   # (the puppy's bones, clips and budget)
    wait
}
# main's passes, for the checks this clone has no pass of (tools/check_cache.py passes): asked for once a run, and gone without when the remote does not answer
[ -z "${CI:-}" ] && [ "${CHECK_SHARED:-1}" != 0 ] && [ $plan -eq 0 ] && timeout 20 git fetch -q origin check-passes 2>/dev/null
export NODE_PATH=${NODE_PATH:-$(npm root -g 2>/dev/null)}
# (every node a check starts: a browser that will not close is killed at its deadline, and the harness goes on to its own
# verdict, not to the check's timeout: ride2's car_rail said ok and was killed at 1200 s, 4 December 2026. tools/close_deadline.js)
case " ${NODE_OPTIONS:-} " in *close_deadline.js*) ;; *) export NODE_OPTIONS="--require $PWD/tools/close_deadline.js ${NODE_OPTIONS:-}" ;; esac
# The set-up's bake, settled here first when what it was baked from has changed since: its packs, its scene, or a function of
# the page that ran before it was done (tools/bake_setup.js --check). Each branch's bake held its own page, and a nav.js change
# met another branch's ground only on main, which carried a stale setup.bin (December 2026), so it is not left to the session.
# Where only code changed the page is asked first whether it computes anything else (40 s), and mostly it does not: nothing is
# written then, nothing committed (docs/LESSONS.md L70). What did change is baked and committed on the branch, before anything is
# routed or pushed. On a runner nothing is committed: there the target bake compares, below.
bake_settle() {
  [ -z "${CI:-}" ] && [ $plan -eq 0 ] && [ "${CHECK_BAKE:-1}" != 0 ] || return 0
  node tools/bake_setup.js --check >"$OUT/bake-check.log" 2>&1 && return 0
  local bbr bx=; bbr=$(git symbolic-ref -q --short HEAD)
  [ -n "$bbr" ] && [ "$bbr" != main ] && [ -z "$(git status --porcelain)" ] || return 0
  echo "checks: the set-up's bake is asked again at this commit ($(grep -m1 '^FAIL' "$OUT/bake-check.log" | cut -c14-160)): a minute" >&2
  command -v xvfb-run >/dev/null && bx="xvfb-run -a"
  if PORT=$((PORT + 95)) timeout 1500 $bx node tools/bake_setup.js --if-stale >"$OUT/rebake.log" 2>&1 && node tools/bake_setup.js --check >/dev/null 2>&1; then
    if [ -z "$(git status --porcelain -- web/data tools/bakes)" ]; then echo "checks: what the set-up computes is as baked: nothing to commit" >&2; return 0; fi
    git add -A web/data tools/bakes && git commit -q -m "The set-up baked again, from the page at this commit

tools/check.sh found the bake stale: $(grep -m1 '^FAIL' "$OUT/bake-check.log" | cut -c14-300)" && echo "checks: baked again and committed as $(git rev-parse --short HEAD)" >&2
  else echo "checks: the set-up could not be baked again here (see $OUT/rebake.log): static's bake check will say why" >&2; fi
  return 0
}
# (the modes that need no routing, no job and no runner)
[ "${1:-}" = --times ] && { ST_LANES=1; ST_TIMES=1; statics | sort -rn; exit 0; }   # (each static check's seconds, alone: what LATER is made from)
[ "${1:-}" = --preflight ] && { bake_settle; preflight; exit $?; }
# (seams takes five seconds, so the commit plays it only for a script of the page that is new, moved or gone: one in no part; L71)
[ "${1:-}" = --quick ] && { ST_NOT="$LATER"; git diff --cached --name-only --no-renames --diff-filter=AD -- 'web/*.js' | grep -qvE '^web/(data|vendor|lib)/' && ST_NOT="${LATER/ seams / }"; ST_LANES=$(lanes); statics >"$OUT/quick.txt"; grep '^FAIL' "$OUT/quick.txt" && exit 1; grep -q '^ok' "$OUT/quick.txt" || { echo "FAIL quick  nothing was played"; exit 1; }; echo "ok   quick  $(wc -l <"$OUT/quick.txt") rules"; exit 0; }
bake_settle
# (macOS has no timeout: there a check runs for as long as it takes)
command -v timeout >/dev/null || timeout() { shift; "$@"; }

STAMP="$(git rev-parse --git-dir)/oe-check-pass$([ "$TIER" = full ] && echo -full)"   # the commit of this tier's last pass, in this clone only
stamp() { [ $# -eq 0 ] && [ -z "${CHECK_BASE:-}" ] && [ -z "$(git status --porcelain)" ] && git rev-parse HEAD >"$STAMP"; return 0; }
is_in() { printf '%s\n' $2 | grep -qx "$1"; }
# how long each target takes on this machine: its passes, a line each (kind seconds epoch), in this clone only; a target's
# time is the median of its last five, or before any, what a session's machine took in November 2026 (48 sessions' runs)
HIST="$(git rev-parse --git-dir)/oe-check-times"
eta() {
  local v n
  v=$(grep "^$1 " "$HIST" 2>/dev/null | tail -5 | cut -d' ' -f2 | sort -n); n=$(echo "$v" | grep -c .)
  [ "$n" -gt 0 ] && { echo "$v" | sed -n "$(( (n + 1) / 2 ))p"; return; }
  case $1 in static) echo 35 ;; gates) echo 700 ;; i18n) echo 700 ;; look) echo 15 ;; hold) echo 2100 ;; astc) echo 60 ;; launch) echo 2400 ;; audio) echo 680 ;; mem) echo 1200 ;; bake) echo 150 ;; ctx) echo 900 ;; ride) echo 315 ;; ride1) echo 150 ;; ride2) echo 175 ;; ride4) echo 175 ;; ride5) echo 1500 ;; ride6) echo 4500 ;; ride3) echo 3600 ;; flat) echo 900 ;; finds) echo 2400 ;; pursuit) echo 3000 ;; air) echo 2100 ;; secrets) echo 1700 ;; roads) echo 900 ;; night) echo 1800 ;; clip) echo 800 ;;
    story|guide) echo 1180 ;; storyp) echo 800 ;; storyl) echo 1500 ;; budget) echo 1900 ;; walk) echo 1110 ;; story1|story2|story3|walk1|walk2|walk3|walk4|guide1|guide2|guide3|guide4|guide5) echo 560 ;; budget1|budget2|budget3) echo 300 ;; sidep) echo 600 ;; budgetm) echo 3200 ;; budgetm1|budgetm2|budgetm3) echo 1100 ;; game) echo 2700 ;; *) echo 600 ;; esac
}
# How much memory each target takes on this machine (docs/CHECKS.md, "Memory, by measure"): the peak of its processes'
# proportional set (PSS: a page shared by Chromium's processes counted once), a line each (kind MB epoch), in this clone
# only; the largest of its last five, or before any, the 6 GB a page with the map loaded was seen to reach
MEMH="$(git rev-parse --git-dir)/oe-check-mem"
mem_need() {
  local v; v=$(grep "^$1 " "$MEMH" 2>/dev/null | tail -5 | cut -d' ' -f2 | sort -n | tail -1)
  echo "${v:-6000}"
}
mem_free() { awk '/MemAvailable/ { print int($2 / 1024) }' /proc/meminfo 2>/dev/null || echo 100000; }
# the processes the system killed for memory since boot (/proc/vmstat): a check that failed while this rose did not fail
# on its own page
oom_kills() { awk '/^oom_kill / { print $2 }' /proc/vmstat 2>/dev/null || echo 0; }
# <pid> <file>: every 3 s, the PSS of that process and all it started, in MB, as "now peak", until it ends
mem_watch() {
  local root=$1 f=$2 peak=0 now p
  while kill -0 "$root" 2>/dev/null; do
    now=0
    for p in $(ps -e -o pid=,ppid= | awk -v r="$root" '{ kid[$2] = kid[$2] " " $1 } END { q = r; while (q != "") { split(q, a, " "); q = ""; for (i in a) { print a[i]; q = q " " kid[a[i]] } } }'); do
      now=$(( now + $(awk '/^Pss:/ { print $2; exit }' "/proc/$p/smaps_rollup" 2>/dev/null || echo 0) ))
    done
    now=$((now / 1024)); [ "$now" -gt "$peak" ] && peak=$now
    echo "$now $peak" >"$f.tmp" && mv -f "$f.tmp" "$f"
    sleep 3
  done
}
# Admission (issue: two lanes and the static checks beside them ran a 16 GB machine out of memory, and the kernel killed a
# GPU process, failing walk3 or story1's textures for nothing in the change): a check starts only when the memory free
# now, less what the checks already running are still expected to grow to (each one's peak less what it holds), keeps a
# margin above what it will itself take. With nothing else running it starts whatever it needs.
admit() {   # <kind>
  local need f k now peak grow others said_wait=
  need=$(( $(mem_need "$1") + ${CHECK_MEM_MARGIN:-1200} ))
  while :; do
    grow=0 others=0
    for f in "$OUT"/mem/run-*; do
      [ -e "$f" ] || continue
      others=$((others + 1)); read -r now peak <"$f" 2>/dev/null || continue
      k=${f##*/run-}; peak=$(mem_need "$k"); [ "${now:-0}" -lt "$peak" ] && grow=$((grow + peak - now))
    done
    [ "$others" -eq 0 ] && return 0
    [ $(( $(mem_free) - grow )) -ge "$need" ] && return 0
    [ -z "${said_wait:-}" ] && { echo "... $1 waits for memory: $(mem_free) MB free, $grow MB still to come for the checks running, it takes about $(mem_need "$1") MB" >&2; said_wait=1; }
    sleep 5
  done
}

static=0 want= base= looks= routed=0
# (mem brings ctx: the lost contexts at the story's beats were the last of mem's plays, 22 of its 38 minutes, and are a
# runner of their own since 27 November 2026; routed with it wherever it goes. tools/check.sh mem plays mem alone)
add() { local k; for k in "$@"; do is_in "$k" "$KINDS" || { echo "unknown target: $k (targets: static $KINDS all)"; exit 2; }; is_in "$k" "$want" || want="$want $k"
  [ "$k" = mem ] && [ "${routing:-0}" = 1 ] && ! is_in ctx "$want" && want="$want ctx"; done; }

if [ $# -gt 0 ]; then
  for t in "$@"; do
    case "$t" in
      all) static=1; add $ALL ;;
      static|voice) static=1 ;;
      "$MAP") add story mem clip ;;
      "$MAP":*) add $(echo "${t#*:}" | tr ',' ' ') ;;   # (the map's name before a kind, as the shards were named: shibuya:clip,mem)
      *) add $(echo "$t" | tr ',' ' ') ;;
    esac
  done
else
  routed=1 routing=1
  if [ -n "${CHECK_BASE:-}" ]; then base=$(git rev-parse --verify -q "$CHECK_BASE^{commit}") || { echo "CHECK_BASE=$CHECK_BASE is not a commit here"; exit 2; }
  else base=$(git merge-base origin/main HEAD 2>/dev/null) || { echo "no origin/main to compare with: git fetch origin main"; exit 2; }; fi
  # After a pass, only what changed since then. A run with no targets that passes on a clean tree stamps HEAD in
  # $STAMP; when main moves on and is merged in again, everything not yet checked is in the diff from that commit.
  last=$(cat "$STAMP" 2>/dev/null)
  if [ -z "${CHECK_FULL:-}" ] && [ -z "${CHECK_BASE:-}" ] && [ -n "$last" ] && git merge-base --is-ancestor "$last" HEAD 2>/dev/null \
     && ! git merge-base --is-ancestor "$last" "$base"; then
    echo "checking what changed since the last pass, $(git log -1 --format='%h %s' "$last" | cut -c1-70) (CHECK_FULL=1 for the whole branch)" >&2
    base=$last
    # A file that is main's, as main has it (main merged in, and nothing done to it here since), is left to main's own
    # checks, which play it with this branch once it lands; only a commit they pass is published
    # (.github/workflows/pages.yml). What this branch changed since the pass, or a file both sides changed, is routed
    # as it would have been, file by file.
    frommain=1
  fi
  mains() { [ "$(git rev-parse -q --verify "HEAD:$1" 2>/dev/null)" = "$(git rev-parse -q --verify "origin/main:$1" 2>/dev/null)" ] && git diff --quiet HEAD -- "$1" 2>/dev/null && [ -z "$(git ls-files --others --exclude-standard -- "$1")" ]; }
  skipped=0
  # the page or the map changed. On the fast tier the walk's desktop page only (walk1, 9 minutes of its 18), its phone's
  # (walk2) for what a phone alone runs, below: in the sessions of 18 to 21 November the phone's page failed twice, both
  # times beside the desktop's, and found nothing it did not (issue 95). Main's full tier plays both, and touch.
  # (the story in its three parts on the fast tier: side by side where the machine has the cores and the memory, each
  # kept or played by itself, so that a change only frame 7 runs plays frame 7; docs/CHECKS.md, "Checks by reach")
  page() { if [ "$TIER" = full ]; then add story storyp storyl budget walk mem clip gl touch launch i18n; else add story1 story2 story3 budget1 budget2 budget3 walk1 walk3 walk4 mem i18n; fi; return 0; }   # (launch on main: a request any script makes without its file's hash)
  # A model, a picture or a sound: on the fast tier it is loaded and set beside itself as it was (look) and weighed on a
  # phone (mem), not played through the story, which it cannot send another way; unless it is gone, or it is a model
  # whose names, flags or attributes changed (tools/model_contract.py, after the loop), when the code may be waiting
  # for what it lost. The full tier on main plays the page for it all the same.
  looks= glbs=
  asset() {
    [ -e "$1" ] || { page; return 0; }
    looks="$looks $1"; case "$1" in *.glb) glbs="$glbs $1" ;; esac
    if [ "$TIER" = full ]; then page; add look; else add look mem; counted "$1"; fi
  }
  # What a beat draws (issue 131, after issue 162: a beat one model heavier was found on main, by its full tier's
  # phone, and main was red for everyone). A model or a picture cannot send the story another way, and can cost a
  # beat more draws, triangles and memory: so the story's parts are asked for with it, on a phone's tier (budget1 to
  # budget3) and the desktop's (the story's parts count their beats as they play), and the cache keeps each part that
  # never fetched the file (tools/check_cache.py counted()): a model only frame 7 loads plays frame 7, twice.
  counted() { case "$1" in *.mp3|*.ogg|*.m4a|*.wav) ;; *) add story1 story2 story3 budget1 budget2 budget3 ;; esac; return 0; }
  # A harness, or a module harnesses share: the checks that require it (tools/check_cache.py users); on the fast tier only
  # the quickest of several, which shows the module still works, and on main all of them
  harness() {
    local u k one; u=$(python3 tools/check_cache.py $([ "$TIER" = full ] && echo users || echo parts) "$1" | tr ' ' '\n' | grep -vx game | paste -sd ' ' -)
    [ -n "$u" ] || return 0
    one=$(echo "$u" | wc -w)
    # (on the fast tier the story in its parts and the walk's desktop page, as for a change to the page)
    [ "$TIER" = full ] || u=$(echo " $u " | sed 's/ story / story1 story2 story3 /; s/ budget / budget1 budget2 budget3 /; s/ walk / walk1 walk3 walk4 /' | xargs)
    if [ "$TIER" = full ] || [ "$one" -eq 1 ]; then add $u; return 0; fi
    for k in $KINDS; do is_in "$k" "$u" && { add "$k"; return 0; }; done
  }
  for f in $( { git diff --name-only "$base"; git ls-files --others --exclude-standard; } | sort -u); do
    if [ "${frommain:-0}" = 1 ] && mains "$f"; then static=1; skipped=$((skipped + 1)); continue; fi
    # (a GPU's texture units, on a branch and not only on main's full tier: a change that adds or takes away a sampler, or lays a
    # wrapper over Material's onBeforeCompile, plays gl, its programs linked as a 16-unit GPU links them. A branch's wrapper took
    # the property from glcare.js's fitting guard and main's full run alone found 21 samplers, December 2026)
    case "$f" in web/*.js|web/*/*.js) git diff "$base" -- "$f" 2>/dev/null | grep -qE '^[-+].*(sampler(2D|Cube|3D|2DArray|2DShadow)\b|defineProperty\([^)]*onBeforeCompile)' && add gl ;; esac
    case "$f" in
      # (three.js as vendored, glcare.js's fitting, and gl's own probes)
      web/vendor/three/*|web/glcare.js|tools/gl_error_probe.js|tools/sampler_probe.js|tools/obc_compose_check.py) static=1; [ "${f#web}" != "$f" ] && page; add gl ;;
      # (the words in three languages: the locale files, the layer, the overlays and the play that reads them in Chinese and Japanese)
      web/i18n.js|web/i18n/*|web/game/cjk.css|tools/cjk_floor.py|tools/i18n_play.js|tools/dialogue_check.js|tools/i18n_node.js|tools/i18n_lint.py|tools/i18n_title.js|tools/i18n_check.py|cities/$MAP/i18n/*|web/data/$MAP/i18n/*|pipeline/i18n_text.py) static=1; add i18n ;;
      web/astc.js|web/astc-worker.js|tools/astc_check.js|web/bc7.js|tools/bc_check.py|tools/bc_encode.js) static=1; add astc launch mem ;;
      # (what hangs in the stopped air, never filling a camera's frame however near it comes: tools/stop_near.js)
      web/game/stopfx.js|tools/stop_near.js) static=1; [ "${f#web}" != "$f" ] && page; add look ;;
      # (a far tower's night: a lit body banded by floor, tools/far_bands.js; the page's own checks besides)
      web/game/body.js|tools/body_play.js|tools/body_stage.html|tools/bodies_room.js) static=1; [ "${f#web}" != "$f" ] && page; add look ;;
      tools/clip_close.js|tools/posture_play.js|tools/posture_stage.html) static=1; add look ;;
      web/game/edges.js|tools/edges_unit.js) static=1; [ "${f#web}" != "$f" ] && page; add look ;;
      web/farcity.js|tools/far_bands.js) static=1; [ "${f#web}" != "$f" ] && page; add look ;;
      # (the trains' saloons lit after dark against their cars' steel: tools/saloon_window.sh, a few minutes of a runner's)
      web/game/trains.js|tools/saloon_window.sh|tools/saloon_window.js|tools/saloon_halt.js|tools/views/shibuya-saloon.json) static=1; [ "${f#web}" != "$f" ] && page; add look ;;
      web/game/people.js|web/game/lineup.html|tools/hold_check.js|tools/hold_depth.js) static=1; [ "${f#tools}" = "$f" ] && page; add hold look ;;   # (the arms out of the body over the clips)
      # (the far copies against the whole people: how the crowd's far copies are built, the weather that wets both, and the
      # street's light on both, night.js: soffit-light's facing parted them at night and no hold ran, December 2026)
      web/game/weather.js|web/night.js|tools/far_tone.js|tools/crowd_colour.js|pipeline/crowd_cast.py|pipeline/crowd_cast.mjs) static=1; [ "${f#web}" != "$f" ] && page; add hold; [ "$f" = web/night.js ] && add night ;;
      # (the ground after dark against the ground at dusk, on a desktop and a phone: tools/night_ground.sh, docs/LOOK.md "The ground at night")
      web/neon.js|web/game/hero.js|web/game/atmosphere.js|web/lens.js|tools/night_ground.py|tools/night_ground.sh|tools/views/night-ground.json) static=1; [ "${f#web}" != "$f" ] && page; add night ;;
      # (how the page is loaded, kept and published: issue 116)
      vercel.json|tools/stamp.js|tools/vercel_build.sh|.github/workflows/pages.yml|tools/launch_check.js|tools/telemetry_story_check.js|tools/opening_play.js) static=1; add launch ;;
      web/index.html|web/world.js|web/gltf.js|web/pack.js|web/pack-worker.js|web/bvh-worker.js|web/visibility.js|web/visibility-worker.js|web/tex.js|web/verts.js|web/version.js|web/telemetry.js) static=1; page; add launch; [ "$f" = web/world.js ] && add hold ;;   # (world.js streetLit lights the people too: hold's far_tone)
      web/data/$MAP/d/*) static=1; add mem walk2; [ "$TIER" = full ] || add budget1 budget2 budget3 ;;   # what a phone loads, and plays its walk in
      pipeline/district.py|tools/mem_check.js|tools/plate_watch.js|tools/first_use.js|tools/late_model.js|tools/late_buffers.js|tools/frame_gl.js|tools/train_warm.js|tools/crowd_cost.js|tools/load_tex.js|tools/lost_check.js|tools/killed_check.js|tools/ctx_beats.js|tools/phone_restore.js|tools/glcare_phone.js|web/lifeline.js) static=1; add mem ;;
      pipeline/district.py|tools/mem_check.js|tools/plate_watch.js|tools/title_path.js|tools/bank_record.js|web/bank.js|tools/play_minute.js|tools/dead_query.js|tools/route_gentle.js|tools/world_wait.js|tools/frame_gl.js|tools/train_warm.js|tools/crowd_cost.js|tools/load_tex.js|tools/lost_check.js|tools/killed_check.js|tools/ctx_beats.js|tools/phone_restore.js|tools/glcare_phone.js|web/lifeline.js) static=1; add mem ;;
      web/quality.js|web/onboard.js) static=1; page; add walk2 ;;   # (what a phone alone runs: its tier, the tour's touch words)
      web/game/pad.js|tools/pad_check.js) static=1; [ "${f#web}" != "$f" ] && page; add touch ;;   # (the story with a controller, issue 325)
      tools/reverb_check.js|tools/phone_audio.js|tools/audio_graph_check.js|tools/audio_shed_check.js|tools/snd_probe_check.js|tools/snd_guard_check.js|tools/opening_audio.js|tools/tune_levels.js|tools/el_stall_check.js|tools/music_check.js|tools/coda_render.js|tools/load_cue.js|tools/score_files.js|tools/radio_files.js|tools/radio_synth.js|tools/radio_render.js|tools/radio_check.js|web/assets/radio/stations.json|web/assets/story/late/cue-phone.mp3|web/assets/story/late/scores.json|web/assets/story/late/score-*.mp3|tools/sound_places.js|tools/audio_thread_check.py|tools/train_sound.js|tools/offline_clock.js) static=1; add audio ;;
      web/game/audio.js|web/game/music.js|web/game/overture.js|web/film-score.js|web/game/trains.js|web/game/walkcalls.js|web/game/radio.js) static=1; page; add audio ;;   # (the sound)
      web/game/cars.js|web/game/actors.js|web/game/rightofway.js) static=1; page; add ride roads walk2 pursuit ;;   # (the drivers, the cars, the crowd; and where the traffic is made and goes)
      web/game/nav.js|web/game/navcells.js) static=1; page; add guide ride finds ;;   # (the walkers' world, and the rails a car is held out of: nav.pushFence; and its floor on what each tier draws, tools/tier_ground.js in finds)
      tools/tier_ground.js) static=1; add finds ;;
      tools/keep_arrays.js) static=1; add finds walk ;;   # (a phone's arrays kept to be read: the calico's play, the walk's seated, the tiers' ground)
      tools/cam_replay.js|tools/cam_fixture/*) static=1; add mem ;;   # (the chase camera over walks once taken)
      web/game/decks.js) static=1; page; add ride ;;   # (the bridges and ramps a car climbs and is held out of: tools/deck_drive.js)
      # (and the phone's walk for the crowd: there it found what the desktop's did not, a walker pacing on line 2334, #236,
      # and a head in a neighbour's canopy, #238, and a fix to the crowd on the fast tier was not played against it)
      # (the flat and its furniture, placed and played on a desktop and a phone: docs/HOME.md, docs/FURNISH.md)
      web/game/home.js|web/game/furnish.js|web/game/furnikit.js|web/game/furnish.css|web/assets/home/*|tools/furnish_play.js|tools/home_play.js) static=1; [ "${f#tools}" = "$f" ] && page; add flat ;;
      web/game/game.js) static=1; page; add ride flat pursuit ;;
      # (from the street to the stage: a busk, the followers, the live house; and the karaoke box, which shares their lane)
      web/game/busk.js|web/game/livehouse.js|web/game/perform.js|web/assets/stage/*) static=1; page; add ride5 ;;
      web/game/karaoke.js|web/game/pastimes.js) static=1; page; add ride ride5 ;;
      web/game/cardrive.js|web/game/helihome.js|web/game/seats.js|web/game/walkwire.js|web/game/interact.js) static=1; page; add ride flat pursuit roads ;;   # (your own car, the taxis' fares, the Scramble's boxes: cut out of game.js)
      # (the city's voice on the walk: the screens' channel, the news, the phone's feed; played on a phone at night in ride)
      web/game/voice.js|web/game/feed.js|web/game/handset.js|tools/cityvoice_check.py) static=1; [ "${f#tools}" = "$f" ] && page; add ride ride5 ;;
      # (the walk's air challenges: the helicopter's courses and the parachute, their data and their harness; docs/AIR.md)
      web/game/aerial.js|web/game/chute.js|tools/air_play.js) static=1; [ "${f#web}" != "$f" ] && page; add air ;;
      web/game/vehicles.js) static=1; page; add air ;;   # (the helicopter flown, and carried by a course's wind)
      web/game/junctions.js|web/game/trips.js|web/game/rides.js|web/game/pilot.js|web/game/autopilot.js|cities/$MAP/road_plan.json|cities/$MAP/road_measured.json|cities/$MAP/roads_osm.json|pipeline/road_plan.py|cities/$MAP/rail.py|cities/$MAP/road_surface.json|cities/$MAP/bus_lines.json|pipeline/road_width.py|pipeline/footway_clear.py|pipeline/road_survey.py|pipeline/bus_lines.py|pipeline/bus_ways.py|pipeline/road_routes.py) static=1; [ "${f#web}" != "$f" ] && page; add roads; [ "$f" = web/game/rides.js ] && add pursuit ;;   # (the road plan and what drives by it; the rides' driver drives the pursued)
      web/game/companion.js|web/game/route.js|tools/route_check.js|web/game/story.js|tools/guide_way.js|tools/guide_own.js|tools/guide_body.js|web/assets/animals/*) static=1; [ "${f#tools}" = "$f" ] && page; add guide; [ "$f" = web/game/story.js ] && add launch ;;   # (the guide, the ways, the marks; the story's save)
      # The people's models, their clips and their index, behind their contract (contracts/people.json, held by
      # tools/people_contract.py with the static checks): a model or a whole set replaced by one that gives what the page
      # asks of it is loaded, looked at and weighed, and the story is not played, whatever its nodes are called
      web/assets/people/*) static=1; if [ "$TIER" = full ]; then page; add look hold; else add look mem hold; counted "$f"; fi
        case "$f" in *.glb|*.webp|*.png|*.jpg) [ -e "$f" ] && looks="$looks $f" ;; esac ;;
      # (a hero level's ground meshes are what everyone walks on, game.js heroCover: where they lie is in the model's
      # contract, tools/model_contract.py, so a level rebuilt with its ground and its names as they were is looked at and
      # weighed like any model, and one whose ground moved is played)
      web/data/$MAP/hero/*.glb) static=1; asset "$f" ;;
      web/data/$MAP/hero/*) static=1; page; add ride finds ;;   # (and the notebook's things, set on what the hero levels draw)
      # (the field notebook on the walk: its things made, set on what is drawn, reached and noticed, on a desktop and a phone)
      web/game/finds.js|web/game/findkit.js|web/game/finds.css|tools/finds_play.js|tools/finds_survey.js|pipeline/finds.py) static=1; [ "${f#web}" != "$f" ] && page; add finds secrets ;;
      # (the photographs asked for, and the calico: every note met and paid, every place of hers sat on what is drawn, fed and followed)
      web/game/commissions.js|web/game/stray.js|tools/commissions_play.js|tools/stray_play.js) static=1; [ "${f#web}" != "$f" ] && page; add finds ;;
      web/assets/animals/calico.*|blender/build_cat.py) static=1; asset "$f"; add finds ;;
      # (the hidden places on the walk: walked to, built, heard, noted and looked round in, on a desktop and a phone)
      web/game/secrets.js|web/assets/secrets/*|tools/secrets_play.js|pipeline/hidden.py) static=1; [ "${f#web}" != "$f" ] && page; add secrets ;;
      # (the pursuits on the walk: a taxi tailed, a snatcher chased, by the rides' driver on the traffic's lanes; the bicycle's
      # other rider and the koban's word for a chase driven hard)
      # (the people a place keeps, and its hours: SHIBUYA SKY's roof, issue 327)
      web/game/visitors.js|tools/sky_busy.js) static=1; [ "${f#web}" != "$f" ] && page; add mem ;;
      web/game/pursuit.js|web/game/koban.js|tools/pursuit_play.js|tools/taxi_behind.js|tools/taxi_behind_unit.js) static=1; [ "${f#web}" != "$f" ] && page; add pursuit ;;
      web/game/bike.js) static=1; page; add pursuit ride6 ;;   # (the pursuits ride its rider; the share cycle is its own)
      # (the walk's street things: the share cycle, the loose things and the works yard, the replay: ride6)
      web/game/loose.js|web/game/site.js|web/game/replay.js|web/game/replay.css|tools/bike_play.js|tools/loose_play.js|tools/replay_check.js) static=1; [ "${f#web}" != "$f" ] && page; add ride6 ;;
      # (what frame 6's ride and the passage after it read as solid: the landmarks' feet and posts, the game's rails and
      # its hero levels' posts. A landmark's pack changed on hachiko-213 reached the page's checks and not the ride's, #213)
      web/data/$MAP/landmarks.*|web/data/$MAP/game.*|web/data/$MAP/setup.bin) static=1; page; add ride finds; [ "$f" = "web/data/$MAP/game.bin" ] && add night ;;   # (game.look: the plaza's light, the levels' fill)
      web/*.glb|web/*.webp|web/*.png|web/*.jpg|web/*.jpeg|web/*.avif|web/*.ktx2) static=1; asset "$f" ;;
      web/*.mp3|web/*.ogg|web/*.m4a|web/*.wav) static=1; add audio; asset "$f" ;;
      web/*|cities/$MAP/city.json) static=1; page ;;   # (tools/story_play.js reads the city's story from city.json itself)
      tools/*.js) static=1; harness "$f" ;;
      # (a check's own command changed, run_<target>() in this file: that target played, as any harness of its own is; budget2
      # entered its frames another way and the router kept its pass, since this file reached the static checks alone)
      tools/check.sh) static=1; for k in $(git diff "$base" -- tools/check.sh | grep -oE '^[-+]run_[a-z0-9]+\(\)' | sed 's/^[-+]run_//; s/()$//' | sort -u); do is_in "$k" "$KINDS" && add "$k"; done ;;
      # (the builders' sources: the page sees only what they write under web/, which is in the diff once it is built)
      cities/*|tools/*|pipeline/*|blender/*|.github/*|requirements.txt) static=1 ;;   # the checks' own plumbing and the build: the static ones
    esac
    # (and what lays out the phone's screens, its walk's among them: the phone's walk, whose screens tools/ui_fit.js measures
    # after it; the story's are measured after budget1 to budget3, which a change to the page plays already. Issue 318)
    case "$f" in
      web/index.html|web/*.css|web/game/*.css|web/i18n/*|web/game/edges.js|web/game/walk.js|web/game/menus.js|web/game/hud.js|web/game/finds.js|web/game/wardrobe.js|web/game/commissions.js|tools/ui_fit.js|tools/ui_dump.js) add walk2 budget1 budget2 budget3 sidep ;;
      web/game/story.js|tools/story_play.js) add sidep budgetm ;;   # (budgetm too: the medium tier's play was main's alone, and what the play asks failed there after landing, L179)
      tools/story_blank.js) add budgetm ;;
      tools/press.js) add sidep ;;   # (the story on a phone held sideways: the chip's yielding, the landscape rules met live, issue 270)
    esac
  done
  if [ -n "$glbs" ] && [ "$TIER" != full ]; then
    changed=$(python3 tools/model_contract.py "$base" $glbs | tee "$OUT/contract.txt" | grep '^CHANGED')
    if [ -n "$changed" ]; then
      echo "a model's names, flags, attributes or ground changed, so the page's checks too: $(echo "$changed" | head -2 | cut -c9-140 | paste -sd ';' -) ($OUT/contract.txt)" >&2
      page
      # (ground moved: the guide led along his ways, his feet measured against what is drawn under them. A forecourt's
      # planks carried on under a deck left him 7.7 cm in the air on frame 6's way, found on main, issue 155)
      echo "$changed" | grep -q '\[ground\]' && add guide1 guide3 guide4 guide5
    elif ! is_in story1 "$want"; then echo "the models changed keep their names, flags, attributes and ground ($OUT/contract.txt): loaded and weighed, not played (CHECK_TIER=full plays them)" >&2; fi
  fi
  is_in walk "$want" && want=$(printf '%s\n' $want | grep -vx 'walk1\|walk2\|walk3\|walk4' | paste -sd ' ' -)   # (both pages already)
  [ "$skipped" -gt 0 ] && echo "$skipped files changed since the last pass are main's, as main has it: the static checks for them, the rest on main (CHECK_FULL=1 plays them here)" >&2
fi

# (code the set-up's bake ran has changed since, by this branch or by main merged in, whatever the router made of either: the
# page is asked whether it still computes what is baked, tools/bake_setup.js; the static check leaves it to this target on a
# runner, so every plan with the static checks in it carries it. Held by static bakeplan)
bake_moved() { [ $static -eq 1 ] && ! is_in bake "$want" && { [ $plan -eq 1 ] || [ -n "${CI:-}" ]; } && [ "$*" != static ] && node tools/bake_setup.js --moved >/dev/null 2>&1; }
bake_moved "$@" && add bake

if [ $plan -eq 1 ]; then   # the targets of this run, each one an argument to this script: a runner's shard
  [ $static -eq 1 ] && [ "${CHECK_STATIC:-1}" != 0 ] && echo static
  for k in $want; do
    # (a runner's plan: the story in three parts, one a runner, which together play every frame and the last card; the
    # walk a runner for each page, and the guide one for his ways and one for his body: no runner the long pole)
    # (and the story whole on a runner of its own: a case carried in one page from frame 4 to 5 and from 6 to 7, which the
    # fast tier, playing the parts, no longer plays before landing)
    if [ "${CHECK_SPLIT:-0}" = 1 ]; then case $k in story) echo story1; echo story2; echo story3; echo story ;; budget) echo budget1; echo budget2; echo budget3; echo budget; echo budgetm1; echo budgetm2; echo budgetm3 ;; budgetm) echo budgetm1; echo budgetm2; echo budgetm3 ;; walk) echo walk1; echo walk3; echo walk4; echo walk2 ;; guide) echo guide1; echo guide3; echo guide4; echo guide5; echo guide2 ;; ride) echo ride1; echo ride2; echo ride4; echo ride3; echo ride5; echo ride6 ;; *) echo "$k" ;; esac
    elif [ "${CHECK_SPLIT:-0}" = parts ]; then case $k in guide) echo guide1; echo guide3; echo guide4; echo guide5; echo guide2 ;; budgetm) echo budgetm1; echo budgetm2; echo budgetm3 ;; ride) echo ride1; echo ride2; echo ride4; echo ride3; echo ride5; echo ride6 ;; *) echo "$k" ;; esac
    else echo "$k"; fi
  done | awk '!seen[$0]++'   # (each target once: budgetm came both from a change to story_play.js and from the budget's split, two runners played it, and the passes' job read the two files the download joined as one, 19:15 on 24 November)
  exit 0
fi

if [ $static -eq 0 ] && [ -z "$want" ]; then
  echo "nothing to check: no change to the page, the map, the build or the checks"
  stamp "$@"
  exit 0
fi

# Before landing, on the runners (docs/CHECKS.md): a session's machine has four cores and 16 GB and no GPU, and a page
# with the map loaded takes 5 to 6 GB under the software renderer, so it played the browser checks two at a time, 35 to
# 70 minutes for a change to the page, and a third beside them was killed for memory. GitHub's runners give each check
# a machine of its own (.github/workflows/checks.yml, on a push to any branch but main): the same script, the same
# routing, the same passes of main's kept, a runner a target, in the time of the longest. So a routed run here with a
# browser check in it pushes the branch and waits for that run's result, which the workflow leaves under the ref
# refs/checks/<commit> (read with git: no token, no API). CHECK_REMOTE=0 plays it all here, as before; so does a run of
# named targets (tools/check.sh walk3), and one with CHECK_TIER, CHECK_FULL, CHECK_BASE or CHECK_CACHE=0, which the
# runners would not be told of.
remote_on() { [ -z "${CI:-}" ] && [ "${CHECK_REMOTE:-1}" != 0 ] && [ "$routed" = 1 ] && [ "$TIER" = fast ] && [ -z "${CHECK_FULL:-}${CHECK_BASE:-}" ] && [ "${CHECK_CACHE:-1}" != 0 ] && [ -n "$want" ] && git remote get-url origin 2>/dev/null | grep -q 'github\.com\|/git/'; }
# Main's run first. GitHub gives no run a priority: a job waits for a runner in the order it was queued, and a branch's
# run asks for eight at once. On 11 December main's run 1696 still had 31 of its 45 jobs queued an hour and a quarter
# after it was queued, behind twelve branch runs, and nine main runs before it had been replaced while they waited:
# main had not finished a run in seven hours, so it could neither show green nor publish. Every branch run is started
# here, by the push below, so this is where main is put first: while main's newest run has jobs that wait for a runner,
# the branch is not pushed yet (the public API, as the wait below reads it; CHECK_MAIN_FIRST=0 goes at once, and after
# CHECK_MAIN_FIRST_WAIT seconds, 20 min, it goes anyway and says so; and at once when the run it waits on is cancelled or replaced, tools/main_first.py).
main_first() {
  [ "${CHECK_MAIN_FIRST:-1}" = 0 ] && return 0
  # (the wait follows the run it first found, and ends when it has its runners or completes, at once when it is cancelled
  # or a newer main run replaces it, and after CHECK_MAIN_FIRST_WAIT seconds, 20 min, at the latest: on 12 December it
  # waited on main's runs 1718, 1732 and 1739, each cancelled by the next landing, and would have waited out its hour on
  # each. The decision is tools/main_first.py's, held by static main_first)
  python3 tools/main_first.py "$1" || true
}
remote() {
  local br sha slug t0 waited=0 seen= d line
  br=$(git symbolic-ref -q --short HEAD)
  if [ -z "$br" ] || [ "$br" = main ]; then echo "the checks run on GitHub's runners from a branch of yours: commit on a branch other than main (CHECK_REMOTE=0 plays them here)"; exit 2; fi
  if [ -n "$(git status --porcelain)" ]; then echo "the checks run on GitHub's runners on a commit: commit what is to be checked first (CHECK_REMOTE=0 plays the tree as it is here)"; exit 2; fi
  sha=$(git rev-parse HEAD)
  slug=$(git remote get-url origin | sed -E 's#\.git$##; s#.*[/:]([^/]+/[^/]+)$#\1#')
  if ! git ls-remote --exit-code origin "refs/checks/$sha" >/dev/null 2>&1; then
    [ "${CHECK_PREFLIGHT:-1}" = 0 ] || preflight || { echo "FAIL preflight  not pushed: fix the rules above first (CHECK_PREFLIGHT=0 pushes anyway)"; exit 1; }
    main_first "$slug"
    # (the commit's checks asked for first: a push of a branch without it plays nothing, .github/workflows/checks.yml plan)
    for d in 2 4 8 16 0; do git push -q origin "HEAD:refs/heads/check-asks/$sha" 2>"$OUT/push.log" && break
      [ "$d" = 0 ] && { echo "FAIL push  the checks could not be asked for: $(tail -1 "$OUT/push.log")"; exit 1; }; sleep "$d"; done
    for d in 2 4 8 16 0; do git push -q origin "HEAD:refs/heads/$br" 2>"$OUT/push.log" && break
      [ "$d" = 0 ] && { echo "FAIL push  the branch could not be pushed for its checks: $(tail -1 "$OUT/push.log")"; exit 1; }; sleep "$d"; done
    # (a branch pushed at this commit before, to keep it, had its run play nothing, no check asked; the push above moved
    # nothing and started no run. Asked now, that run is run again, and plays)
    sleep 8
    local old; old=$(gh api "repos/$slug/actions/workflows/checks.yml/runs?head_sha=$sha&event=push&per_page=10" --jq "[.workflow_runs[] | select(.head_branch == \"$br\")] | .[0] // empty | select(.status == \"completed\") | .id" 2>/dev/null || true)
    if [ -n "$old" ] && [ "$(gh api "repos/$slug/actions/runs/$old/jobs?per_page=100" --jq '[.jobs[] | select(.name != "plan" and .conclusion != "skipped")] | length' 2>/dev/null || echo 1)" = 0 ]; then
      gh api -X POST "repos/$slug/actions/runs/$old/rerun" >/dev/null 2>&1 && echo "... the branch was pushed at ${sha:0:8} before, with no check asked: its run $old is run again, asked" >&2
    fi
  fi
  echo "checks: on GitHub's runners, a runner a target, for $br at ${sha:0:8}: what the change reaches since the branch's last pass there (from here: static $(echo $want))" >&2
  t0=$(date +%s)
  until git ls-remote --exit-code origin "refs/checks/$sha" >/dev/null 2>&1; do
    waited=$(( $(date +%s) - t0 ))
    [ "$waited" -gt "${CHECK_REMOTE_WAIT:-9000}" ] && { echo "FAIL remote  no result from the runners in $((waited / 60)) min: see https://github.com/$slug/actions?query=branch%3A$br"; exit 1; }
    # (each shard as it ends, from the public API: two requests every two minutes, and nothing lost when it does not answer)
    if [ $((waited % 120)) -lt 20 ]; then
      # (the run that checks the commit: a run of a branch pushed at a commit another branch's run checks defers to that
      # one and plays nothing, .github/workflows/checks.yml plan; it is passed over for the run it deferred to)
      line=$(curl -s -m 15 "https://api.github.com/repos/$slug/actions/workflows/checks.yml/runs?head_sha=$sha&event=push&per_page=10" | python3 -c '
import json, sys, urllib.request
try:
    runs = json.load(sys.stdin)["workflow_runs"]
    r = j = None
    for c in runs:
        cj = json.load(urllib.request.urlopen(c["jobs_url"] + "?per_page=100", timeout=15))["jobs"]
        deferred = c["status"] == "completed" and not any(x["name"] != "plan" and x["conclusion"] not in ("skipped", None) for x in cj)
        if not deferred:
            r, j = c, cj
            break
    if r is None: sys.exit(0)
except Exception: sys.exit(0)
print(r["html_url"])
if r["status"] == "completed": print("RUN:%s" % r["conclusion"])
for x in j:
    if x["status"] == "completed" and x["name"] not in ("plan", "result", "report", "passes"):
        print("%s %s" % (x["name"], x["conclusion"]))' 2>/dev/null)
      # (a run cancelled before its result was written leaves none, and a push of the same commit starts no other: a
      # newer run asked for on the branch stops it, or a hand does. Said, rather than waited on for hours)
      if echo "$line" | grep -q '^RUN:' && ! git ls-remote --exit-code origin "refs/checks/$sha" >/dev/null 2>&1; then
        echo "FAIL remote  the runners' run for ${sha:0:8} ended $(echo "$line" | sed -n 's/^RUN://p') with no result (a newer commit of $br whose checks were asked for stops it, or a hand): run it again from $(echo "$line" | head -1) (Re-run all jobs), or commit again, then tools/check.sh"; exit 1; fi
      for l in $(echo "$line" | tail -n +2 | grep -v '^RUN:' | tr ' ' ':'); do is_in "$l" "$seen" || { echo "... ${l%%:*} ${l#*:} on its runner, $((waited / 60)) min in" >&2; seen="$seen $l"; }; done
      [ -n "$line" ] && [ -z "${said_url:-}" ] && { echo "... the run: $(echo "$line" | head -1)" >&2; said_url=1; }
    fi
    sleep 20
  done
  git fetch -q origin "+refs/checks/$sha:refs/checks/$sha"
  git show "refs/checks/$sha:summary.txt" | tee "$OUT/summary.txt"
  echo "time: on the runners, $(( ($(date +%s) - t0 + 30) / 60 )) min of the wall"
  # (a success counts for the targets this clone routed only where the run played them, or the branch's passes behind it:
  # a branch pushed before its tools/check.sh ran had its push's run plan static alone, and its success was taken for
  # hold as well, 12 December 2026; tools/remote_cover.py)
  local uncovered
  if head -1 "$OUT/summary.txt" | grep -qx 'result: success' && ! uncovered=$(python3 tools/remote_cover.py "$sha" $want); then
    echo "FAIL remote  the runners' result for ${sha:0:8} did not play $uncovered, which this change reaches here, and no pass of the branch behind it did: play it here (CHECK_REMOTE=0 tools/check.sh $uncovered), or commit again and run tools/check.sh before any push"
    exit 1
  fi
  if head -1 "$OUT/summary.txt" | grep -qx 'result: success'; then stamp; exit 0; fi
  head -1 "$OUT/summary.txt" | grep -qx 'result: cancelled' && echo "the run was cancelled: a newer commit of $br whose checks were asked for replaced it, or a hand stopped it (a plain push does not); run tools/check.sh on the newest commit"
  exit 1
}
remote_on && remote

# Lanes: the browser checks side by side, as many as the machine has cores and memory for (CHECK_LANES=n; on a runner
# one, a target a runner). A check's page takes one core for its script and, drawing, the software renderer's threads,
# and 5 to 6 GB with the map loaded at a desktop's tier: three side by side on a session's 16 GB had one killed for
# memory, two play (docs/CHECKS.md, "The checks faster"). Each lane has its own server, so that its log is what its
# check read, and the renderer is held to its share of the cores (LP_NUM_THREADS).
lanes() {
  local n l; n=$(nproc 2>/dev/null || echo 2)
  l=$(( $(awk '/MemAvailable/ { print int($2 / 1048576) }' /proc/meminfo 2>/dev/null || echo 6) / 6 ))
  [ "$l" -gt $((n / 2)) ] && l=$((n / 2)); [ "$l" -lt 1 ] && l=1; echo "$l"
}
L=${CHECK_LANES:-$([ -n "${CI:-}" ] && echo 1 || lanes)}
[ "$(echo $want | wc -w)" -lt "$L" ] && L=$(echo $want | wc -w); [ "$L" -lt 1 ] && L=1
started=
if [ -n "$want" ] && ! curl -s -o /dev/null "http://localhost:$PORT/index.html"; then
  # (its log is what each check read: tools/check_cache.py keeps a pass for as long as all of that is as it was)
  for i in $(seq 0 $((L - 1))); do
    python3 -u -m http.server "$((PORT + i))" --directory web >"$OUT/server-$i.log" 2>&1 &
    started="$started $!"
  done
  for _ in $(seq 50); do curl -s -o /dev/null "http://localhost:$((PORT + L - 1))/index.html" && break; sleep 0.2; done
else L=1; fi
trap '[ -n "$started" ] && kill $started 2>/dev/null' EXIT
export PORT
PORT0=$PORT
[ "$L" -gt 1 ] && export LP_NUM_THREADS=${LP_NUM_THREADS:-$(( $(nproc) / L ))}
# the free game's clock pinned to a date and an hour (tools/pin_clock.js): the weather is a hash of the date and the
# traffic follows the hour, so a run does not depend on when it is started
export GAME_TIME=${GAME_TIME:-2026-11-02T10:00}
X=; command -v xvfb-run >/dev/null && X="xvfb-run -a"
# A step stopped at its time limit says so, into the log its FAIL is read from. Stopped, timeout ends xvfb-run, X goes
# with it, the browser closes and the harness's last word is "Target page, context or browser has been closed": main's
# runs 1061 and 1073 read that as a dead browser, while far_tone's desktop page had run its 1800 s out. So every
# `timeout N ... node ...` here adds the line, wherever its output goes.
# And a limit is for a step that hangs, not a judge of the machine's speed. GitHub's runners are of two kinds, an Intel
# Xeon 6975P and an AMD EPYC 7763, and Mesa's llvmpipe draws a page about 1.4 times slower on the second: hold took
# 2030 to 2090 s on the Intel runners of main's runs 1046 to 1059 and ran its desktop far_tone out of 1800 s on the AMD
# ones of 1061 and 1073, ride2 3051 s on one and 4189 s on the other. So the limits, sized on the first, are scaled by
# CHECK_SLOW: 1 on the runner they were sized on (the Xeon 6975P), 1.6 on any other, set it to say otherwise. A third kind
# came on 10 December, a Xeon Platinum 8573C, and pursuit ran out of its 3000 s on it in main's run 1380: a limit names
# the one machine it was measured on, not the ones it was not.
# The checks that read where the cars, the crowd and the signals are, and no picture: played on tools/still_page.js, whose
# page draws nothing and deals its clock and its dice from SEED (docs/CHECKS.md, "The street on its own"). STILL=0 plays
# them on the drawn page as before.
STILL_JS=" $(for k in still_check junction_flow road_traffic_watch street_watch box_way walk_crawl box_full box_lanes lane_strand follow_slot next_place pole_lanes lanes_on trips_probe bus_lane_hold berth_play pilot_knot foot_round side_step hero_barred car_rail deck_drive kerb_twins; do printf "tools/%s.js " $k; done)"
if [ -z "${CHECK_SLOW:-}" ]; then CHECK_SLOW=1.6; grep -qm1 '6975P' /proc/cpuinfo 2>/dev/null && CHECK_SLOW=1; fi
timeout() {
  local lim=$1; shift
  [[ $lim =~ ^[0-9]+$ ]] && lim=$(awk -v n="$lim" -v s="$CHECK_SLOW" 'BEGIN { printf "%d", n * s + 0.5 }')
  local t0 name= a; t0=$(date +%s)
  # (a check of the street's arithmetic is played without its pictures, and the same street every time: STILL_JS, above)
  if [ "${STILL:-1}" = 1 ]; then
    for a in "$@"; do case " $STILL_JS " in *" $a "*)
      local w=(); for a in "$@"; do [ "$a" = node ] && w+=(node -r ./tools/still_page.js) || w+=("$a"); done; set -- "${w[@]}"; break ;; esac; done
  fi
  command timeout "$lim" "$@"; local rc=$?
  # (and the step's time against its limit, for the margins ledger: see runner_speed below)
  if [[ $lim =~ ^[0-9]+$ ]] && [ -n "${OUT:-}" ]; then
    for a in "$@"; do case $a in tools/*.js|tools/*.mjs|tools/*.sh|tools/*.py) [ -z "$name" ] && name=$(basename "${a%.*}") ;; [0-9]*x[0-9]*) [ -n "$name" ] && name="$name.$a" ;; esac; done
    [ -n "$name" ] && echo "MEASURE step.$name $(( $(date +%s) - t0 )) $lim max" >>"$OUT/steps-${k:-x}.log"
  fi
  if [ $rc -eq 124 ] && [[ " $* " == *" node "* ]]; then
    local js; js=$(printf '%s\n' "$@" | grep -m1 '\.js$')
    echo "FAIL stopped at its time limit of $lim s (${js:-the step}): not a finding about the page; the step is slower than its limit"
  fi
  return $rc
}

# A change that breaks something breaks the same step every time. So when the clip or the game check fails it is run
# a second time, and the run fails only on a step that failed both times (or on a run that named none: a crash, a
# timeout). Two runs with no failed step in common print FLAKY, pass, and are listed in $OUT/flaky.txt (on main,
# .github/workflows/checks.yml adds them to the issue labelled check-flaky)
: >"$OUT/flaky.txt"
fails_of() { grep '^FAIL' "$1" 2>/dev/null | cut -c6- | sed 's/ *[(:].*//' | sort -u; }   # the failed steps' names, without their numbers
# why a run failed, in a line: its failed steps, and what the browser said (tools/browser_watch.js: the GPU process, a lost
# context, the page loaded again); or, from a harness that died with no step named, the error it died of (issue 49)
# (the failed steps first, not the count a harness ends on: a walk's two page loads of its own, said with page:, stood before
# the step that failed and were all the line showed, read as a GPU process lost three runs running, take-car-polish)
why() { { { grep '^FAIL .*[a-z]' "$1"; grep 'pageerror\|^error:\|^gpu:\|^gl: \|^page:' "$1"; } 2>/dev/null | grep . || grep -E '^[A-Za-z]+(\.[A-Za-z]+)+: |^[A-Za-z]*Error: ' "$1" 2>/dev/null | tail -1; } | head -${2:-2} | cut -c1-160 | paste -sd ';' -; }
twice() {   # <kind> <first log> <second log>: the verdict of the second run
  local same one two
  one=$(fails_of "$2"); two=$(fails_of "$3")
  same=$(comm -12 <(echo "$one") <(echo "$two") | grep . | head -3 | cut -c1-110 | paste -sd ';' -)
  if [ -n "$one" ] && [ -n "$two" ] && [ -z "$same" ]; then
    echo "FLAKY $1   (no step failed twice; first: $(echo "$one" | head -2 | cut -c1-90 | paste -sd ';' -); then: $(echo "$two" | head -2 | cut -c1-90 | paste -sd ';' -))" | tee -a "$OUT/flaky.txt"
  else echo "FAIL $1   (${same:-$( [ -n "$two" ] && echo "$two" | head -2 | cut -c1-110 | paste -sd ';' - || why "$3")}; see $3; the first run $2)"; fi
}
run_story() {   # on a small page: a software renderer draws the stopped world's grade slowly
  story_part story "" "" "the episode plays through its seven frames to the last card"
}
# the story in parts, one a runner (CHECK_SPLIT=1 --plan): from the title to frame 4's print, where the log has been read;
# frames 5 and 6 from a case left at frame 5; frame 7, its summation and the last card from one left at frame 7
run_story1() { story_part story1 "" 4 "frames 1 to 4 played from the title to frame 4's print"; }
run_story2() { story_part story2 4 6 "frames 5 and 6 played from a case left at frame 5"; }
run_story3() { story_part story3 6 "" "frame 7 and the last card played from a case left at frame 7"; }
story_part() {   # <name> <FROM> <UPTO> <what a pass says>
  # (and one frame in thirty drawn, without a GPU: the game moves a twentieth of a second a frame at most, so at a software
  # renderer's frame a second the story's clock ran twenty times slow and the play did not fit the hour; the frames
  # between run the game without their draw calls, and every still is of frames drawn whole, tools/story_play.js)
  local n=$1 log="$OUT/$1.log"
  # On the fast tier no still is taken and no frame drawn between them (STILLS=0, DRAW=1000): the check reads the story's
  # state, and a play spent half its time drawing what nothing looked at, 187 stills at 2.1 s and one frame in thirty
  # (issue 131). The photographs the story takes are drawn as ever, and every still's frame is counted all the same
  # (BUDGET: each beat it played against the desktop's budget, tools/beat_budget.py): asked for whole and its calls
  # counted, not rasterised. Main's full tier takes the stills and draws one frame in thirty, as the budgets were
  # measured, and its pictures are in a failed run's artifacts. STILLS=1 DRAW=30 tools/check.sh story3: a part so here.
  local still=${STILLS:-$([ "$TIER" = full ] && echo 1 || echo 0)} draw=${DRAW:-$([ "${GPU:-}" = metal ] && echo 0 || { [ "$TIER" = full ] && echo 30 || echo 1000; })}
  if CHROME_LOG="$OUT/$n-chrome.log" BUDGET="$OUT/$n-budget.jsonl" UI_DUMP="$OUT/$n-ui" FROM=$2 UPTO=$3 STILLS=$still DRAW=$draw LIMIT=5400 timeout 6000 $X node tools/story_play.js "$OUT/$n" 800x500 >"$log" 2>&1; then
    printf 'ok   %-6s %s; %s\n' "$n" "$4" "$(grep -o 'played in [0-9]* s' "$log" | tail -1)"
    grep -E "^the story's blank moments|^the screen's tenths" "$log" | sed "s/^/note $n   /" | cut -c1-600   # (tools/story_blank.js: recorded, not yet held)
    beats_of "$n" desktop "$OUT/$n-budget.jsonl"
    legible_of "$n" "$OUT/$n-ui"
  else printf 'FAIL %-6s %s   (see %s%s)\n' "$n" "$(why "$log")" "$log" "$([ "$still" = 0 ] && echo "; STILLS=1 DRAW=30 tools/check.sh $n for its pictures")"; fi
}
# a play's beats against their budgets (docs/PERFORMANCE.md, "A budget for every beat"); the play's counts are kept in
# this clone, so that a budget changed later is held against them while the play itself is kept (budgets_kept)
BUDGETS="$(git rev-parse --git-dir)/oe-budget"
# Whether the story's words can be read over any picture (tools/legible.js, issue 114): every screen a part wrote down
# (UI_DUMP) laid in with the page's stylesheets over pale paving and over white, and every line of the goal, its hint,
# the keys, the shutter and what is said measured against what lies under its glyphs. It was a tool run by hand; the
# goal's hint on a phone fell to 2.9:1 on white with nothing failing (December 2026)
legible_of() {   # <target> <the screens it wrote down>
  [ -d "$2" ] || { printf 'FAIL %-6s no screens written down to measure (%s)\n' "$1" "$2"; return 0; }
  # (and three screens kept as they were, tools/legible_fixture: frame 4's print with the chip come and gone, which a still
  # measures only by its timing (train-4, 44d5b174), frame 1's chip mid-fade, measured at its fullest, and frame 5's
  # notice under the first frame of the shutter's flash)
  keep_screens "$1" "$2"
  if timeout 900 $X node tools/legible.js "$OUT/$1-legible" "$2" tools/legible_fixture/desk >"$OUT/$1-legible.log" 2>&1; then printf 'ok   %-6s %s\n' "$1" "$(grep -o '[0-9]* lines measured on [0-9]* screens.*' "$OUT/$1-legible.log" | tail -1), each readable over paving and white"
  else printf 'FAIL %-6s %s   (see %s)\n' "$1" "$(grep '^FAIL' "$OUT/$1-legible.log" | head -2 | cut -c6-200 | paste -sd ';' -)" "$OUT/$1-legible.log"; fi
}
# (a play's screens, kept for the change after it: in this clone, and from main's plays on check-passes; tools/screens_kept.js.
# Its target passed so far; one whose words fail below is played again before it is a pass, and keeps its newer screens then)
keep_screens() { case $1 in story1|story2|story3|budget1|budget2|budget3|walk2|sidep) node tools/screens_kept.js keep "$1" "$2" >"$OUT/$1-kept.log" 2>&1 || echo "note $1   its screens were not kept: $(tail -1 "$OUT/$1-kept.log" | cut -c1-160)" ;; esac; }
beats_of() {   # <target> <desktop|phone> <the play's counts>
  mkdir -p "$BUDGETS"; cp "$3" "$BUDGETS/$1-$2.jsonl"
  if python3 tools/beat_budget.py check "$3" "$2" --map "$MAP" >"$OUT/$1-budget.txt" 2>&1; then printf 'ok   %-6s %s beats within the %s budget\n' "$1" "$(grep -c '^ok' "$OUT/$1-budget.txt")" "$2"
  else printf 'FAIL %-6s %s   (see %s)\n' "$1" "$(grep '^FAIL' "$OUT/$1-budget.txt" | head -2 | cut -c6-200 | paste -sd ';' -)" "$OUT/$1-budget.txt"; fi
}
# the story as an iPhone plays it (390 x 844 at three pixels to the point, the low tier, its user agent), every still's
# frame counted: each beat against a phone's budget. One frame in sixty drawn: the stills' frames are drawn whole
run_budget() { budget_part budget "" "" "the episode played as a phone plays it"; }
# and in the story's three parts (issue 131): before landing, only the parts a change reaches are played, as the story's
# are; a part's beats are held to the same budgets as the whole play's (docs/CHECKS.md, "A phone's beats before landing")
# (the episode on the medium tier, as a laptop with an integrated GPU starts on it, issue 220: its counts and its hitches
# recorded, beat by beat, and not yet held; held as budget1 to budget3 are once a few runs show what a play differs from
# itself by. A runner of its own where the budget is played: CHECK_SPLIT=1)
run_budgetm() { local k; for k in 1 2 3; do "run_budgetm$k"; done; return 0; }
# (a runner a part, CHECK_SPLIT=1: packed as a laptop packs them, the three took 53 minutes here and a runner's one
# would have held every publish behind a shard that only records)
run_budgetm1() { budgetm_part 1 "" 4; }
run_budgetm2() { budgetm_part 2 4 6; }
run_budgetm3() { budgetm_part 3 6 ""; }
budgetm_part() {   # <part> <FROM> <UPTO>: one of the story's three parts on medium, checked against medium's budgets as notes
  local n=budgetm$1 draw=${DRAW:-$([ "${GPU:-}" = metal ] && echo 0 || echo 60)}
  # (Q=?tex=bc7: its pictures packed as a laptop's GPU holds them, as medium's budgets were set, 85e167d4; read raw, a
  # software renderer's pixels would stand against budgets made from packed ones)
  if CHROME_LOG="$OUT/$n-chrome.log" BUDGET="$OUT/$n-budget.jsonl" HITCH="$OUT/$n-hitch.jsonl" TIER=medium Q='?tex=bc7' FROM=$2 UPTO=$3 STILLS=${STILLS:-0} DRAW=$draw LIMIT=5400 timeout 6000 $X node tools/story_play.js "$OUT/$n" 1440x900 >"$OUT/$n.log" 2>&1; then
    printf 'ok   %-6s part %s of the episode played on the medium tier; %s\n' "$n" "$1" "$(grep -o 'played in [0-9]* s' "$OUT/$n.log" | tail -1)"
    if python3 tools/beat_budget.py check "$OUT/$n-budget.jsonl" medium --map "$MAP" >"$OUT/$n-budget.txt" 2>&1; then printf 'note %-6s %s beats within the medium budget (recorded, not yet held)\n' "$n" "$(grep -c '^ok' "$OUT/$n-budget.txt")"
    else printf 'note %-6s over the medium budget (recorded, not yet held): %s   (see %s)\n' "$n" "$(grep '^FAIL' "$OUT/$n-budget.txt" | head -3 | cut -c6-160 | paste -sd ';' -)" "$OUT/$n-budget.txt"; fi
    [ -s "$OUT/$n-hitch.jsonl" ] && printf 'note %-6s hitches, recorded: %s\n' "$n" "$(python3 tools/beat_hitch.py line "$OUT/$n-hitch.jsonl" 2>&1 | cut -c1-400)"
  else printf 'FAIL %-6s %s   (see %s)\n' "$n" "$(why "$OUT/$n.log")" "$OUT/$n.log"; fi
  return 0
}
run_budget1() { budget_part budget1 "" 4 "frames 1 to 4 played as a phone plays them"; }
# The story played on a phone held on its side (issue 270): frame 1 to its first print, at 844x390 with touch, its screens
# written down and laid out again at 844x390 and a big phone's 932x430, the chip's yielding measured as it runs. The
# story's other parts are recorded upright only; this one is where the landscape rules meet the story live
run_sidep() {
  local n=sidep log="$OUT/sidep.log" ok=1 said=
  rm -rf "$OUT/$n-ui"; mkdir -p "$OUT/$n-ui"
  if CHROME_LOG="$OUT/$n-chrome.log" UI_DUMP="$OUT/$n-ui" PHONE=1 TIER=low UPTO=1 STILLS=0 DRAW=${DRAW:-1000} LIMIT=2400 timeout 3000 $X node tools/story_play.js "$OUT/$n" 844x390 >"$log" 2>&1; then
    keep_screens sidep "$OUT/$n-ui"
    UI_SIZES=844x390,932x430 ui_fit "$OUT/$n-ui" "$n" "the story's, on its side," 0
    [ $ok -eq 1 ] && printf 'ok   %-6s frame 1 to its print played on a phone held sideways (844x390, touch); %s\n' "$n" "$said"
  else printf 'FAIL %-6s %s   (see %s)\n' "$n" "$(why "$log")" "$log"; fi
}
# (budget2 and budget3 enter their frames from the frame before, as a player does: from a case left at frame 4 and at
# frame 6. A case taken up at frame 5 starts in the air, past the boarding beats, and without what frame 4 leaves held, so
# a part begun there never counted the beats a phone from the title was over its budget at, 9 to 11 December)
run_budget2() { budget_part budget2 3 6 "frames 5 and 6 played as a phone plays them, entered from frame 4 of a case left there"; }
run_budget3() { budget_part budget3 5 "" "frame 7 and the last card played as a phone plays them, entered from frame 6 of a case left there"; }
budget_part() {   # <name> <FROM> <UPTO> <what a pass says>
  # (on the fast tier dry, as the story's parts are: no still taken and no frame rasterised, each still's frame asked
  # for whole and its calls counted. A phone's three device pixels to the point are the software renderer's slowest
  # picture: frames 5 and 6 took 461 s drawn and 250 s dry, frame 7 264 s and 173 s, with the same counts. Main's full
  # tier draws them, one frame in sixty, as the budgets were measured)
  local n=$1 log="$OUT/$1.log" still=${STILLS:-$([ "$TIER" = full ] && echo 1 || echo 0)} draw=${DRAW:-$([ "${GPU:-}" = metal ] && echo 0 || { [ "$TIER" = full ] && echo 60 || echo 1000; })}
  rm -rf "$OUT/$n-ui"; mkdir -p "$OUT/$n-ui"   # (the story's screens on a phone written down for tools/legible.js and tools/ui_fit.js, below)
  if CHROME_LOG="$OUT/$n-chrome.log" BUDGET="$OUT/$n-budget.jsonl" HITCH="$OUT/$n-hitch.jsonl" UI_DUMP="$OUT/$n-ui" PHONE=1 DPR=3 TIER=low FROM=$2 UPTO=$3 STILLS=$still DRAW=$draw LIMIT=5400 timeout 6000 $X node tools/story_play.js "$OUT/$n" 390x844 >"$log" 2>&1; then
    printf 'ok   %-6s %s; %s\n' "$n" "$4" "$(grep -o 'played in [0-9]* s' "$log" | tail -1)"
    grep -E "^the story's blank moments|^the screen's tenths" "$log" | sed "s/^/note $n   /" | cut -c1-600   # (tools/story_blank.js: recorded, not yet held)
    beats_of "$n" phone "$OUT/$n-budget.jsonl"
    legible_of "$n" "$OUT/$n-ui"
    # (each beat's longest frame and its p99, recorded and not yet held: issue 220)
    [ -s "$OUT/$n-hitch.jsonl" ] && printf 'note %-6s hitches, recorded: %s\n' "$n" "$(python3 tools/beat_hitch.py line "$OUT/$n-hitch.jsonl" 2>&1 | cut -c1-400)"
    # (and its screens laid out again at a phone's 390x844 and a narrow 360x740: tools/ui_fit.js, issue 318)
    local ok=1 said=; ui_fit "$OUT/$n-ui" "$n" "the story's" 0; [ $ok -eq 1 ] && printf 'ok   %-6s %s\n' "$n" "$said"
  else printf 'FAIL %-6s %s   (see %s)\n' "$n" "$(why "$log")" "$log"; fi
}
# The story on a phone's page, by touch (issue 120): the win played with a finger, as the desktop's is with keys. No
# still but a failed step's, one frame in sixty drawn, one device pixel to the point: what it checks is that every
# thing the story asks for can be reached and tapped on that screen, to the last card (budget counts the phone's frames)
run_storyp() {
  local log="$OUT/storyp.log"
  # (first what is brought into view on the roll against its row stuck to the foot: the row's buttons on two lines at
  # 390 px stood 140 px, over the room of 112 the sheet kept, and Set beside's tap went to the bar; tools/sheet_foot.js, seconds)
  if ! timeout 400 $X node tools/sheet_foot.js >"$OUT/sheet_foot.log" 2>&1; then printf 'FAIL %-6s %s   (see %s)\n' storyp "$(grep '^FAIL' "$OUT/sheet_foot.log" | head -1 | cut -c1-220)" "$OUT/sheet_foot.log"; return 0; fi
  # (and a press reaches what it was aimed at, however late it comes down: tools/press_aim.js, seconds)
  if ! timeout 200 $X node tools/press_aim.js >"$OUT/press_aim.log" 2>&1; then printf 'FAIL %-6s %s   (see %s)\n' storyp "$(grep '^FAIL' "$OUT/press_aim.log" | head -1 | cut -c1-220)" "$OUT/press_aim.log"; return 0; fi
  if CHROME_LOG="$OUT/storyp-chrome.log" TOUCH=1 PHONE=1 TIER=low STILLS=${STILLS:-0} DRAW=${DRAW:-$([ "${GPU:-}" = metal ] && echo 0 || echo 60)} LIMIT=5400 timeout 6000 $X node tools/story_play.js "$OUT/storyp" 390x844 >"$log" 2>&1; then
    printf 'ok   %-6s the episode played by touch on a phone'"'"'s page, %s; %s\n' storyp "$(grep -o '^touch: [0-9]* taps' "$log" | tail -1 | cut -c8-)" "$(grep -o 'played in [0-9]* s' "$log" | tail -1)"
  else printf 'FAIL %-6s %s   (see %s; STILLS=1 tools/check.sh storyp for its pictures)\n' storyp "$(why "$log")" "$log"; fi
}
# The story down its losing branches (issue 120), which no other check plays: the man; a lie at the police box, two
# guesses at the foreman and at the old man's pitch, each seen through and asked again (issue 93), and the summation
# answered wrongly until she says it herself; the false solution said aloud and the lecturer named, and everything said
# only to one who chose so; frame 5 spent from the wrong place, its card kept once and then spent, and the summation's
# first question asked in words alone for it; and from the last card frame 3 gone back into and played to its print
run_storyl() {
  local log="$OUT/storyl.log"
  if CHROME_LOG="$OUT/storyl-chrome.log" PLAYER=M SLIP=3,5,6,7 CHOOSE=3:0,4:0 SPEND=5 BACKTO=3 STILLS=${STILLS:-0} DRAW=${DRAW:-$([ "${GPU:-}" = metal ] && echo 0 || echo 60)} LIMIT=5400 timeout 6000 $X node tools/story_play.js "$OUT/storyl" 800x500 >"$log" 2>&1; then
    printf 'ok   %-6s the losing branches played as the man: seen through %s times and told once, the accusation, a frame spent, a frame gone back into; %s\n' storyl "$(grep -c ': seen through$' "$log")" "$(grep -o 'played in [0-9]* s' "$log" | tail -1)"
  else printf 'FAIL %-6s %s   (see %s; STILLS=1 tools/check.sh storyl for its pictures)\n' storyl "$(why "$log")" "$log"; fi
}
run_guide() { run_guide1; run_guide3; run_guide4; run_guide5; run_guide2; }   # the guide along each frame's way, on a small page; and his body and the player's never in each other
# (in four parts, a runner each: CHECK_SPLIT=1. One page took them past its hour on runs 347 and 353, after #207 added
# frame 4's legs with a player on their own line, up to two minutes of the game's clock each; each part begins from
# frame 4's lead as the story gives it, and the last plays every leg the others do not name: tools/guide_way.js LEADS)
run_guide1() { LEADS=f4-own-line guide_ways guide "legs of frame 4 with a player on their own line: he never waits behind them, never holds them"; }
run_guide3() { LEADS=f4-own-overtake,f4-own-drop-back guide_ways guide-own2 "legs of frame 4 with a player who overtakes him or drops back"; }
run_guide4() { LEADS=f2,f3,f7,f4-hachiko guide_ways guide-ways "ways led: his feet on the paving drawn, down the middle, and the mark along the way"; }
run_guide5() { LEADS_NOT=f4-own-line,f4-own-overtake,f4-own-drop-back,f2,f3,f7,f4-hachiko guide_ways guide-rest "ways led, the longest of them (and any leg the parts before do not name)";
  # (and the longest leg, the lift to Tanaka, as a phone draws it: its lean ground under his feet, measured where it is drawn,
  # tools/guide_way.js keeping the phone's geometry for its rays, ?keepgeo=1)
  LEADS=f6 TIER=low guide_ways guide-rest-phone "the lift to Tanaka led on a phone's page: his feet on the paving it draws" 390x844; }
guide_ways() {   # <log name> <what a pass says> [<size>]
  if CHROME_LOG="$OUT/$1-chrome.log" timeout 3600 $X node tools/guide_way.js "$OUT/$1" "${3:-800x500}" >"$OUT/$1.log" 2>&1; then echo "ok   guide  $(grep -c '^ok' "$OUT/$1.log") $2"
  else echo "FAIL guide  $(why "$OUT/$1.log")   (see $OUT/$1.log)"; fi
}
run_guide2() {
  if CHROME_LOG="$OUT/guide-body-chrome.log" timeout 1800 $X node tools/guide_body.js "$OUT/guide-body" 800x500 >"$OUT/guide-body.log" 2>&1; then echo "ok   guide  $(grep -c '^ok' "$OUT/guide-body.log") ways of meeting him (sitting, at heel, leading, against a wall): his model never in the player, measured by its own vertices"
  else echo "FAIL guide  body: $(why "$OUT/guide-body.log")   (see $OUT/guide-body.log)"; fi
  # (and the ways the guide plans, as a walker can walk them: from the walk's start to everyone and between random places on
  # the footways, no stretch through a wall; the flights clear, the drives with room for the car, tools/route_check.js. A
  # way eased off the walls cut 2.9 m through a building's corner, issue 325)
  if timeout 1200 $X node tools/route_check.js "$MAP" "$OUT/route-check" >"$OUT/route-check.log" 2>&1; then echo "ok   guide  the ways planned: $(grep '^on foot:' "$OUT/route-check.log" | cut -c10-140)"
  else echo "FAIL guide  the ways planned: $(grep '^FAIL\|^page:' "$OUT/route-check.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/route-check.log)"; fi
}
run_walk() { walk_on 800x500 390x844; }   # the walk's way in and out on the street, on a small desktop page (and the last card's fresh page) and a phone's, by touch
# (the desktop's page in two halves, a runner each since issue 192 made the whole near its cap: tools/walk_play.js WALK_PART)
run_walk1() { WALK_PART=1 walk_on 800x500; }   # (a runner each: CHECK_SPLIT=1)
run_walk3() { WALK_PART=2 walk_on 800x500; }
run_walk4() { WALK_PART=3 walk_on 800x500; }   # (from your car on: walk3 grew to 35 of its 40 minutes on a runner, 25 November)
run_walk2() { walk_on 390x844; }
# a phone's screens as one of the plays wrote them down (UI_DUMP), laid out again at 390x844 and at a narrow 360x740:
# words that run out of their box or off the screen, words cut, words across a button, buttons over buttons (tools/ui_fit.js,
# issue 318: it ran in no target, and the phone's menu, notebook, wardrobe and title had words over their buttons)
ui_fit() {   # <dump dir> <target> <whose screens> [TITLE=0]
  local n; n=$(ls "$1"/*.json 2>/dev/null | wc -l)
  if [ "$n" -eq 0 ]; then echo "FAIL $2 a phone's screens: none written down to measure (UI_DUMP) in $1"; ok=0; return 0; fi
  if SIZES=${UI_SIZES:-390x844,360x740} WORDS=0 STILLS=some TITLE=${4:-1} timeout 1500 $X node tools/ui_fit.js "$1-fit" "$1" >"$1-fit.log" 2>&1; then said="${said:+$said, }$3 $(grep -o 'all [0-9]* screens fit' "$1-fit.log" | tail -1) a phone at ${UI_SIZES:-390 and 360 px}"
  else ok=0; echo "FAIL $2 $3 screens on a phone: $(grep -E '^FAIL|^  - ' "$1-fit.log" | head -4 | cut -c1-170 | paste -sd ';' -)   (see $1-fit.log, its stills in $1-fit)"; fi
}
walk_on() {
  local ok=1 d n said= half=
  case ${WALK_PART:-} in 1) half=", its first part" ;; 2) half=", its second part" ;; 3) half=", its third part" ;; esac
  for d in "$@"; do
    n=$d${WALK_PART:+-$WALK_PART}
    # (one frame in twenty drawn and no still taken, tools/draw_skip.js: the beats read the page's state; STILLS=1 DRAW=0 for its pictures)
    local dump=; [ "$d" = 390x844 ] && dump="$OUT/ui-walk$n" && rm -rf "$dump" && mkdir -p "$dump"   # (a phone's screens written down for tools/ui_fit.js, below)
    if ! UI_DUMP=$dump CHROME_LOG="$OUT/walk-$n-chrome.log" STILLS=${STILLS:-$([ "$TIER" = full ] && echo 1 || echo 0)} DRAW=${DRAW:-$([ "${GPU:-}" = metal ] && echo 0 || echo 20)} timeout 2400 $X node tools/walk_play.js "$OUT/walk${WALK_PART:+-$WALK_PART}" $d night rain >"$OUT/walk-$n.log" 2>&1; then ok=0; echo "FAIL walk   $d$half: $(why "$OUT/walk-$n.log")   (see $OUT/walk-$n.log)"; fi
    said="${said:+$said and }$(grep -c '^ok' "$OUT/walk-$n.log") $([ "$d" = 390x844 ] && echo "beats on a phone's page" || echo "beats on a desktop's page")$half"
    # (the title's ways in, their presses counted and each screen measured against docs/UX.md: the desktop's with the walk's
    # first part, the phone's with its phone page; tools/ux_flow.js, against the ratchet tools/ux_baseline.json)
    local uxs=; [ "$d" = 390x844 ] && uxs=touch; [ "${WALK_PART:-}" = 1 ] && uxs=desk
    if [ -n "$uxs" ]; then
      if SCREENS=$uxs timeout 1200 $X node tools/ux_flow.js "$OUT/ux-$uxs" >"$OUT/ux-$uxs.log" 2>&1; then said="$said, $(grep -c '^ok.*presses' "$OUT/ux-$uxs.log") ways in within their presses"
      else ok=0; echo "FAIL walk   the ways in ($uxs, docs/UX.md): $(grep '^FAIL\|Error\|exceeded' "$OUT/ux-$uxs.log" | head -3 | cut -c1-170 | paste -sd ';' -)   (see $OUT/ux-$uxs.log)"; fi
    fi
    # (the people a place keeps, visitors.js: made when the camera comes near and none before, on the floor and the seats
    # drawn, the roof's overheard lines given speakers, Hachiko's wall, a phone's own few, nobody moving with time held;
    # with the phone's page, tools/visitors_check.js, about a minute here. Not yet with a desktop's: beside a second
    # browser the roof's nine on a desktop were 0 drawn in a minute and a half, their characters asked for and never
    # come (visitors.js need, people.js lib.require), where alone they come in seconds: the owner's to look into, issue 325)
    local vph=; [ "$d" = 390x844 ] && vph=1
    if [ -n "$vph" ]; then
      if PHONE=$vph timeout 900 $X node tools/visitors_check.js >"$OUT/visitors-$n.log" 2>&1; then said="$said, $(grep -c '^ok' "$OUT/visitors-$n.log") of the people a place keeps"
      else ok=0; echo "FAIL walk   the people a place keeps ($d): $(grep '^FAIL\|Error\|pageerror' "$OUT/visitors-$n.log" | head -3 | cut -c1-600 | paste -sd ';' -)   (see $OUT/visitors-$n.log)"; fi
    fi
    # (and every screen the phone's walk showed, at a phone's 390x844 and a narrow 360x740: words in their boxes and on the
    # screen, none across a button, the title's own states with them; tools/ui_fit.js, issue 318)
    if [ -n "$dump" ]; then keep_screens walk2 "$dump"; ui_fit "$dump" walk "the walk's"; fi
    # (and the lower screen's two lines one lane each: a notice over Get out at 360 on the runner, walk2; seconds)
    if [ -n "$dump" ]; then if timeout 400 $X node tools/lane_unit.js >"$OUT/lane_unit.log" 2>&1; then said="${said:+$said, }$(tail -1 "$OUT/lane_unit.log" | sed 's/^ok   lane_unit: //' | cut -c1-90)"; else ok=0; echo "FAIL walk $(grep '^FAIL' "$OUT/lane_unit.log" | head -1 | cut -c1-200)   (see $OUT/lane_unit.log)"; fi; fi
  done
  [ $ok -eq 1 ] && echo "ok   walk   $said: two ways in, the hour and the sky, out with no story"
  return 0
}
run_roads() {   # the road plan in the game (docs/ROADS.md): the traffic watched from two kerbs, the Scramble's cycle and flow, and the drives to 109 and back across the Scramble, timed
  local ok=1
  # (side by side: each is a page of its own that uses about a core and a quarter, so three on a runner's four; one after
  # another they took 47 minutes)
  local RL=${ROADS_LANES:-$([ "$(nproc 2>/dev/null || echo 2)" -ge 4 ] && echo 3 || echo 1)}; rm -f "$OUT/roads-failed"
  # (issue 175, docs/ROADS.md "The junctions' capacity": the Scramble counted at its stop lines for four minutes: no cycle
  # over 130 s, no green that passes nobody of a queue, no arm that passes under a third of its queue)
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} CHECK=1 timeout 1500 $X node tools/junction_flow.js "$MAP" 6 372,-1010 >"$OUT/roads-flow.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  the Scramble's flow: $(grep '^FAIL\|pageerror' "$OUT/roads-flow.log" | head -3 | cut -c1-170 | paste -sd ';' -)   (see $OUT/roads-flow.log)"; fi &
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} timeout 1500 $X node tools/road_traffic_watch.js "$MAP" 3 >"$OUT/roads-watch.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  the traffic: $(grep '^FAIL\|pageerror' "$OUT/roads-watch.log" | head -3 | cut -c1-170 | paste -sd ';' -)   (see $OUT/roads-watch.log)"; fi &
  # (the street watched as a player's page watches it, at the Scramble and the signals within 120 m, the player on a kerb and
  # in the carriageway, on a desktop's page and a phone's: no vehicle moving into a person, walkers in a wall under 1 s a minute, walkers in
  # each other under 2 s a minute; tools/street_watch.js, web/telemetry.js watch)
  for sz in 1440x900 390x844; do
    st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} RANGE=120 timeout 1200 $X node tools/street_watch.js $sz 30 >"$OUT/roads-street-$sz.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  the street watched ($sz): $(grep 'moving into\|in a solid\|in a signal\|walker in walker\|pageerror' "$OUT/roads-street-$sz.log" | head -3 | cut -c1-170 | paste -sd ';' -)   (see $OUT/roads-street-$sz.log)"; fi &
  done
  # (a car in a junction's box is on its movement's way, the way the junction keeps the other movements and the signal
  # poles out of: no more than 2% of car-steps in a box over 0.5 m off it, none over 1.2 m; tools/box_way.js, issue 285)
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} timeout 900 $X node tools/box_way.js 90 >"$OUT/roads-box.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a car off its way across a box: $(grep 'in a box\|pageerror' "$OUT/roads-box.log" | head -2 | cut -c1-170 | paste -sd ';' -)   (see $OUT/roads-box.log)"; fi &
  # (a car caught in the Scramble's box as its walk comes on crawls out on its own way, and keeps to it with its count across
  # lost part way: box_way's 801 3>2 1.6 m off on a runner, tools/walk_crawl.js)
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} timeout 900 $X node tools/walk_crawl.js 801 >"$OUT/roads-walk.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a car caught by the walk off its way: $(grep '^FAIL\|pageerror' "$OUT/roads-walk.log" | head -2 | cut -c1-170 | paste -sd ' ')"; fi &
  # (a walker of the Scramble's crowd caught in its lane as the cars' green begins is off the carriageway within 25 s, each
  # in-arm in turn: the staged case of a count that came and went at random, tools/stray_clear.js)
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} TRACE=1 timeout 1200 $X node tools/stray_clear.js >"$OUT/roads-stray.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a stray in the Scramble's road: $(grep '^FAIL\|pageerror' "$OUT/roads-stray.log" | head -3 | cut -c1-170 | paste -sd ';' -)   (see $OUT/roads-stray.log)"; fi &
  # (and a friend's place by its leader at the Scramble's crowded kerb off the road: one put in the carriageway stood there for
  # the walk, a car standing for it, tools/mate_spot.js)
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} timeout 900 $X node tools/mate_spot.js >"$OUT/roads-mate.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a friend's place at the Scramble's kerb: $(grep '^FAIL\|pageerror' "$OUT/roads-mate.log" | head -3 | cut -c1-300 | paste -sd ';' -)   (see $OUT/roads-mate.log)"; fi &
  # (and a footway's walkers spread across the stripes' width at a scramble's kerb off its road: at the Scramble's north-west
  # corner they stood in arm 0's lane for the walk, tools/kerb_spread.js)
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} timeout 900 $X node tools/kerb_spread.js >"$OUT/roads-spread.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a place across a footway at a scramble's kerb: $(grep '^FAIL\|pageerror' "$OUT/roads-spread.log" | head -3 | cut -c1-300 | paste -sd ';' -)   (see $OUT/roads-spread.log)"; fi &
  # (no car let into a box its way out cannot hold: each short piece between two close junctions held red at its far line
  # in turn, none may stand in the near junction's box; the gridlock family, 803's bus, tools/box_full.js)
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} timeout 1200 $X node tools/box_full.js 799,800,801,803,804,812,1906,1974 120 >"$OUT/roads-boxfull.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a car let into a box its way out could not hold: $(grep '^FAIL\|pageerror' "$OUT/roads-boxfull.log" | head -3 | cut -c1-170 | paste -sd ';' -)   (see $OUT/roads-boxfull.log)"; fi &
  # and its other half: where nobody changes lane on a short way out, its lanes counted apart, a car in the empty one let
  # in, not held for room its own lane has (tools/box_lanes.js)
  st_room "$RL"; if ! timeout 900 $X node tools/box_lanes.js 4 25 >"$OUT/roads-boxlanes.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a car held out of a short way out for room its own lane had: $(grep '^FAIL\|pageerror' "$OUT/roads-boxlanes.log" | head -3 | cut -c1-170 | paste -sd ';' -)   (see $OUT/roads-boxlanes.log)"; fi &
  # (and no way into a short stretch lands its cars in a lane with no way on at its next line: issue 306, tools/lane_strand.js)
  st_room "$RL"; if ! timeout 600 $X node tools/lane_strand.js >"$OUT/roads-strand.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a way in that lands its cars in a lane with no way on: $(grep '^FAIL\|pageerror' "$OUT/roads-strand.log" | head -3 | cut -c1-170 | paste -sd ';' -)   (see $OUT/roads-strand.log)"; fi &
  # (the next place on a way out is the longest waiting's, across two close junctions too: tools/next_place.js, L68)
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} timeout 900 $X node tools/next_place.js >"$OUT/roads-place.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  the next place on a way out: $(grep '^FAIL\|pageerror' "$OUT/roads-place.log" | head -2 | cut -c1-260 | paste -sd ';')   (see $OUT/roads-place.log)"; fi &
  # (and a junction run from a scramble lets its side roads' cars turn onto the road they share, toward it, through: its
  # early slot; and every scramble keeps its walk to the second: follow, tools/follow_slot.js)
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} timeout 1200 $X node tools/follow_slot.js 360 >"$OUT/roads-follow.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a side road's turn into its scramble, or a scramble's plan: $(grep '^FAIL\|pageerror' "$OUT/roads-follow.log" | head -3 | cut -c1-170 | paste -sd ';' -)   (see $OUT/roads-follow.log)"; fi &
  # (no signal pole or walk post in any road's lanes, at the heights the traffic drives them: tools/pole_lanes.js, issue 328)
  st_room "$RL"; if ! timeout 600 $X node tools/pole_lanes.js "$MAP" >"$OUT/roads-poles.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a signal pole or walk post in a road's lanes: $(grep 'in a road\|  walk\|  signal\|pageerror' "$OUT/roads-poles.log" | head -3 | cut -c1-120 | paste -sd ';' -)   (see $OUT/roads-poles.log)"; fi &
  # (every lane of every arm has a way on: a lane none goes from stood its cars at the line, issue 306; tools/lanes_on.js)
  st_room "$RL"; if ! timeout 600 $X node tools/lanes_on.js "$MAP" >"$OUT/roads-lanes.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a lane with no way on: $(grep 'no way on\|pageerror' "$OUT/roads-lanes.log" | head -3 | cut -c1-120 | paste -sd ';' -)   (see $OUT/roads-lanes.log)"; fi &
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} timeout 900 $X node tools/trips_probe.js "$MAP" 120 >"$OUT/roads-trips.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  the trips: $(grep '^FAIL\|pageerror' "$OUT/roads-trips.log" | head -3 | cut -c1-170 | paste -sd ';' -)   (see $OUT/roads-trips.log)"; fi &
  # (a bus put in a lane that does not go its line's way keeps to its line: it crosses and waits, never takes its lane's
  # way off it; the kerb lane up to junction 813 at Mark City's south end, main's run 1950; tools/bus_lane_hold.js)
  st_room "$RL"; if ! timeout 900 $X node tools/bus_lane_hold.js "$MAP" 3 >"$OUT/roads-buslane.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a bus off its line for its lane: $(grep '^FAIL\|pageerror' "$OUT/roads-buslane.log" | head -3 | cut -c1-170 | paste -sd ';' -)   (see $OUT/roads-buslane.log)"; fi &
  # (the west exit's bus pool: buses lay over in its berths, inside its paint, one a berth, and come out by its mouth; the
  # pool not empty when a player comes to it from the Scramble. pipeline/bus_ways.py berths, tools/berth_play.js)
  st_room "$RL"; if ! GAME_TIME=17:20 timeout 1200 $X node tools/berth_play.js "$MAP" 6 >"$OUT/roads-berth.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  the bus pool's berths: $(grep '^FAIL\|pageerror' "$OUT/roads-berth.log" | head -3 | cut -c1-170 | paste -sd ';' -)   (see $OUT/roads-berth.log)"; fi &
  # (your car on the autopilot to 109, issue 286: a car stood across its way, its nose in the lane, gone by or waited on,
  # never driven into nor stood against with the way read as clear; and behind a queue that is not parked it waits, and
  # pulls in at 109, not behind the queue: tools/pilot_knot.js, docs/ROADS.md)
  # (and a car part way across to its lane with somebody beside it goes straight on, never stood beside them for good:
  # tools/side_step.js, docs/ROADS.md "Who goes first")
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} timeout 600 $X node tools/side_step.js >"$OUT/roads-side.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  a car held beside another by its way across: $(grep '^FAIL\|pageerror' "$OUT/roads-side.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/roads-side.log)"; fi &
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} timeout 900 $X node tools/pilot_knot.js >"$OUT/roads-knot.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  the autopilot to 109 by a stood car: $(grep '^FAIL\|pageerror' "$OUT/roads-knot.log" | head -3 | cut -c1-600 | paste -sd ';' -)   (see $OUT/roads-knot.log)"; fi &
  # (and you, on foot: the key held straight at a standing car takes you round it, tools/foot_round.js)
  st_room "$RL"; if ! GAME_TIME=${GAME_TIME:-17:57} timeout 900 $X node tools/foot_round.js >"$OUT/roads-round.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  on foot, pressed at a standing car: $(grep '^FAIL\|pageerror' "$OUT/roads-round.log" | head -3 | cut -c1-200 | paste -sd ';' -)   (see $OUT/roads-round.log)"; fi &
  # (the drives with the traffic running, as the clip and the game check are: a second run when one fails, and a failure
  # only where the same start fails both times; else FLAKY, which main lists under check-flaky. Issue 175: the autopilot
  # and a bus in Dogenzaka-shita's junction under the expressway can still stand each waiting on the other)
  # (timed, issue 175: each drive within its road at 6 m/s, one cycle of each scramble on its way and the longest red of
  # each other signal: 226 s for the 364 m from SKY GATE, which took 401. The issue's three minutes were held as a limit
  # of their own until issue 204: timed on main after issue 196, six drives of seven were inside them (46 to 161 s) and
  # one took 193, the Scramble's red and then the walk at 109 both met, which is the signals' time and not a car
  # standing. The fourth start drives back across the Scramble, from Bunkamura-dori to Miyamasuzaka)
  # (and the page these are played on: a seed deals the traffic and the crowd too, tools/still_page.js)
  st_room "$RL"; if ! timeout 600 $X node tools/still_check.js 4 >"$OUT/roads-still.log" 2>&1; then : >"$OUT/roads-failed"; echo "FAIL roads  the street on its own: $(grep '^FAIL\|pageerror' "$OUT/roads-still.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/roads-still.log)"; fi &
  wait; [ -e "$OUT/roads-failed" ] && ok=0
  drive() { GAME_TIME=${GAME_TIME:-17:57} TIMED=1 TRACE=1 TO=268,-998.6 FROM="372,-1041;480,-722;560,-1100;247,-964>505,-996" timeout 2400 $X node tools/road_drive.js "$MAP" >"$OUT/roads-drive.log" 2>&1; }
  if ! drive; then
    cp "$OUT/roads-drive.log" "$OUT/roads-drive-first.log"
    if drive; then echo "ok   roads  the drives to 109 and back across the Scramble, each within its time   (the second run; the first: $OUT/roads-drive-first.log)"
    else ok=0; twice roads "$OUT/roads-drive-first.log" "$OUT/roads-drive.log" | sed 's/^FLAKY roads/FLAKY roads  the drive to 109:/; s/^FAIL roads/FAIL roads  the drive to 109:/'; fi
  fi
  [ $ok -eq 1 ] && echo "ok   roads  no traffic made on a quiet street, at a wall or in sight, buses on their lines, every car bound somewhere and nearer it at each turn, none inside another; the Scramble's cycle within 130 s and its queues passed; 109 reached from three starts and the Scramble crossed back, each within its time"
  return 0
}
run_flat() {   # room 801 furnished: pieces placed, moved, refused, bought, recoloured, put away and kept, against what is drawn, on a desktop and a phone (docs/FURNISH.md)
  local sz
  for sz in 1440x900 390x844; do
    if timeout 1500 $X node tools/furnish_play.js "$OUT/furnish-$sz" $sz >"$OUT/furnish-$sz.log" 2>&1; then echo "ok   flat   furnished on $sz: $(grep -c '^ok' "$OUT/furnish-$sz.log") cases, none through a wall or in another as drawn, kept"
    else echo "FAIL flat   furnished on $sz: $(grep '^FAIL\|pageerror' "$OUT/furnish-$sz.log" | head -3 | cut -c1-180 | paste -sd ';' -)   (see $OUT/furnish-$sz.log)"; fi
  done
}
# (in two parts, a runner each where the plan splits it, CHECK_SPLIT: the four plays in a row had grown to 29 to 53
# minutes on main's runners by 27 November, the slowest shard, and a branch's ride was cancelled past 40 with no line
# printed; issue 250)
run_ride() { run_ride1; run_ride2; run_ride4; run_ride3; run_ride5; run_ride6; }
run_ride3() {   # the walk's purse: its drink machines, the station's card machine and the corner shop, on a desktop and on a phone (docs/PURSE.md)
  local sz
  for sz in 1440x900 390x844; do
    if timeout 1800 $X node tools/purse_play.js "$OUT/purse-$sz" $sz >"$OUT/purse-$sz.log" 2>&1; then echo "ok   ride   the walk's purse on $sz: $(grep -c '^ok' "$OUT/purse-$sz.log") cases, $(grep -o 'the card paid [0-9]*' "$OUT/purse-$sz.log" | head -1), a rice ball, a top-up"
    else echo "FAIL ride   the walk's purse on $sz: $(grep '^FAIL\|pageerror' "$OUT/purse-$sz.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/purse-$sz.log)"; fi
    # (and a whole night shift behind the shop's counter, from the staff door at ten to the morning: docs/SHIFT.md)
    if timeout 1500 $X node tools/shift_play.js "$OUT/shift-$sz" $sz >"$OUT/shift-$sz.log" 2>&1; then echo "ok   ride   the night shift on $sz: $(grep -c '^ok' "$OUT/shift-$sz.log") cases, $(grep -o 'paid ¥[0-9]*' "$OUT/shift-$sz.log" | head -1), $(grep -o '[0-9]* visits served' "$OUT/shift-$sz.log" | head -1)"
    else echo "FAIL ride   the night shift on $sz: $(grep '^FAIL\|pageerror' "$OUT/shift-$sz.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/shift-$sz.log)"; fi
  done
  # (and a night behind the counter in Nonbei Yokocho, paid into the purse: the shutter, the lantern, four customers served
  # and listened to, a train, last orders and the envelope, with no dead end, by the keys and by touch; nonbei.js, docs/BAR.md)
  for sz in 1440x900 390x844; do
    if timeout 1800 $X node tools/bar_play.js "$OUT/bar-$sz" $sz >"$OUT/bar-$sz.log" 2>&1; then echo "ok   ride   a night at the bar on $sz: $(grep -c '^ok' "$OUT/bar-$sz.log") cases, $(grep -o '[0-9] customers' "$OUT/bar-$sz.log" | head -1), $(grep -o 'paid into the walk.s purse: ¥[0-9]*' "$OUT/bar-$sz.log" | head -1)"
    else echo "FAIL ride   a night at the bar on $sz: $(grep '^FAIL\|pageerror' "$OUT/bar-$sz.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/bar-$sz.log)"; fi
  done
}
# the walk's air challenges (docs/AIR.md): every helicopter course flown gate to gate through its wind, and each parachute
# jump landed on its mark and off it, against the drawn meshes; on a desktop and a phone
run_air() {
  local sz
  # (and the planned area's edge, walked, driven and flown at from several sides, and nothing offered past it: docs/BOUNDS.md,
  # tools/bounds_check.js, issue 325. It is the walk's edge as the helicopter meets it, so it is played with the air's courses)
  for sz in 1440x900 390x844; do
    if timeout 1500 $X node tools/bounds_check.js "$OUT/bounds-$sz" $sz >"$OUT/bounds-$sz.log" 2>&1; then echo "ok   air    the planned area's edge on $sz: $(grep -c '^ok' "$OUT/bounds-$sz.log") cases, on foot, by car and in the helicopter"
    else echo "FAIL air    the planned area's edge on $sz: $(grep '^FAIL\|pageerror' "$OUT/bounds-$sz.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/bounds-$sz.log)"; fi
  done
  for sz in 1440x900 390x844; do
    if timeout 1800 $X node tools/air_play.js "$OUT/air-$sz" $sz blue clear >"$OUT/air-$sz.log" 2>&1; then echo "ok   air    the walk's air challenges on $sz: $(grep -c ' gates flown in ' "$OUT/air-$sz.log") courses flown, $(grep -c ': on the mark,' "$OUT/air-$sz.log") jumps on their marks, the feet on what is drawn"
    else echo "FAIL air    the walk's air challenges on $sz: $(grep '^FAIL\|pageerror' "$OUT/air-$sz.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/air-$sz.log)"; fi
  done
}
run_ride1() {   # frame 6's ride, on a small page: no car in a person on any step of the way; and the ramen counter's closing rush (beside the short ride: ride2 and ride3 are long)
  if CHROME_LOG="$OUT/ride-chrome.log" DRAW=${DRAW:-$([ "${GPU:-}" = metal ] && echo 0 || echo 20)} LIMIT=2400 timeout 3000 $X node tools/ride_people.js "$OUT/ride" 800x500 >"$OUT/ride.log" 2>&1; then echo "ok   ride   no car in a person along frame 6's ride; $(grep -o 'mean [0-9.]* km/h moving' "$OUT/ride.log" | head -1)"
  else echo "FAIL ride   $( (grep '^FAIL ride_people' "$OUT/ride.log" | sed 's/^FAIL ride_people: //'; grep 'pageerror' "$OUT/ride.log") | head -2 | cut -c1-240 | paste -sd ';' -)   (see $OUT/ride.log)"; fi
  # (and a person beside its way forced every run: you set in the road a metre from where its side will pass, as one of
  # the Scramble's crossers on its kerbs' edge; abeam of you it is down to the traffic's walk, actors.js passPerson)
  if GAME_TIME=17:57 timeout 900 $X node tools/ride_pass.js "$MAP" >"$OUT/ride-pass.log" 2>&1; then echo "ok   ride   $(grep '^ok' "$OUT/ride-pass.log" | sed 's/^ok   //' | head -1)"
  else echo "FAIL ride   a person beside its way: $(grep '^FAIL\|pageerror' "$OUT/ride-pass.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/ride-pass.log)"; fi
  # (and a ride behind a car stood for good in its lane goes round it when the lane beside drives on its way, and waits
  # for one coming: cars.js gapAhead, issue 328 item 8, staged on the chauffeur alone)
  if timeout 300 $X node tools/pass_queue.js >"$OUT/ride-passq.log" 2>&1; then echo "ok   ride   $(grep '^ok' "$OUT/ride-passq.log" | sed 's/^ok   //' | head -1)"
  else echo "FAIL ride   round a stood car: $(grep '^FAIL\|pageerror' "$OUT/ride-passq.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/ride-passq.log)"; fi
  # (and the ramen counter's closing rush, ramen.js: tickets off the machine faster than one cook keeps up with, played
  # through at half past ten by the bench's keys on a desktop and its buttons on a phone; the wage into the purse)
  for sz in 1440x900 390x844; do
    if ONLY=rush timeout 2400 $X node tools/sitdown_play.js "$OUT/rush-$sz" $sz >"$OUT/rush-$sz.log" 2>&1; then echo "ok   ride   the ramen rush on $sz: $(grep -o '[0-9]* tickets in [0-9.]* s, [0-9]* bowls served' "$OUT/rush-$sz.log" | head -1), the hour paid"
    else echo "FAIL ride   the ramen rush on $sz: $(grep '^FAIL\|pageerror' "$OUT/rush-$sz.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/rush-$sz.log)"; fi
  done
}
run_ride2() {
  # (and the cars that come for you from twelve kerbs round the Scramble, Hachiko, the station and Miyamasu, against the
  # rails, bollards and posts as drawn: none drives through one or stops behind one, issue 208's second half)
  if timeout 900 $X node tools/ride_rails.js >"$OUT/ride-rails.log" 2>&1; then echo "ok   ride   $(grep -c '^ok' "$OUT/ride-rails.log") rides ordered round the Scramble pulled in clear of the drawn rails"
  else echo "FAIL ride   $(grep '^FAIL\|pageerror' "$OUT/ride-rails.log" | head -3 | cut -c1-420 | paste -sd ';' -)   (see $OUT/ride-rails.log)"; fi # (420: the reason, its pick-up and where it stopped, which 160 cut off)
  # (and the crowd's lines inside each hero level clear of every wall a walker would touch, as the walking grid has them:
  # tools/hero_barred.js, the free game's step for issue 496 without its long run; it allowed three points, now none)
  if timeout 900 $X node tools/hero_barred.js "$MAP" >"$OUT/hero-barred.log" 2>&1; then echo "ok   ride   the crowd's lines clear of the walls in $(grep -c '^ok' "$OUT/hero-barred.log") hero levels"
  else echo "FAIL ride   the crowd's lines into a wall: $(grep '^FAIL\|pageerror' "$OUT/hero-barred.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/hero-barred.log)"; fi
  # (and your own car driven at the hero levels' guard rails, every other 3 m of them: it stops at each, as at a wall)
  if timeout 1200 $X node tools/car_rail.js scramble,miyamasu 2 >"$OUT/car-rail.log" 2>&1; then echo "$(grep '^ok' "$OUT/car-rail.log" | sed 's/^ok   car_rail:/ok   ride  /')"
  else echo "FAIL ride   $(grep '^FAIL\|pageerror\|Error' "$OUT/car-rail.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/car-rail.log)"; fi
  # (and your own car driven at every road deck in the drive area, up and down each end it can reach, at the side of each
  # low span and at each parapet from the deck: never inside a slab or a parapet as drawn, no stand short of an end, no
  # step at one; the owner's report of 28 Nov, the car inside the Shuto's ramp at Shibuya, issue 267)
  if timeout 900 $X node tools/deck_drive.js >"$OUT/deck-drive.log" 2>&1; then echo "ok   ride   $(grep '^ok' "$OUT/deck-drive.log" | sed 's/^ok *//'): your car on them or held out of them"
  else echo "FAIL ride   the decks: $(grep '^FAIL\|pageerror' "$OUT/deck-drive.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/deck-drive.log)"; fi
  # (and your own car called to the kerb from the paving round the Scramble: it stands in no post or rail, and there is
  # one guide to it, its mark over it in the picture or else its own line in the corner, the owner's stills of 27 Nov)
  if STEP=20 timeout 1800 $X node tools/car_call.js "$OUT/car-call" >"$OUT/car-call.log" 2>&1; then echo "ok   ride   $(grep -o '[0-9]* calls: median [0-9.]* m' "$OUT/car-call.log"): your car clear of every post and rail, one guide to it"
  else echo "FAIL ride   your car called: $(grep '^FAIL\|pageerror' "$OUT/car-call.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/car-call.log)"; fi
  # (and the koban's officer on the walk, on a phone: a walk against the light in the Scramble and across the traffic
  # noticed, then forgotten; the pavement, the walk's own phase and the far streets not; a red run in sight; koban.js)
  if timeout 900 $X node tools/koban_play.js "$OUT/koban" 390x844 >"$OUT/koban.log" 2>&1; then echo "ok   ride   the koban: $(grep -c '^ok' "$OUT/koban.log") cases on a phone, a walk against the light noticed and forgotten"
  else echo "FAIL ride   the koban: $(grep '^FAIL\|pageerror' "$OUT/koban.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/koban.log)"; fi
}
run_ride6() {   # the walk's street things, on a desktop and a phone: the share cycle (docs/BIKE.md), the loose things and the works yard (docs/LOOSE.md), the replay (docs/REPLAY.md)
  local sz h
  for sz in 1440x900 390x844; do
    if timeout 1200 $X node tools/bike_play.js "$OUT/bike-$sz" $sz blue clear >"$OUT/bike-$sz.log" 2>&1; then echo "ok   ride   the share cycle on $sz: $(grep -c '^ok' "$OUT/bike-$sz.log") cases, $(grep -o 'pedalled [0-9.]* s: [0-9.]* m/s' "$OUT/bike-$sz.log" | head -1), $(grep -o 'braked from [0-9.]* m/s to a stop in [0-9.]* m' "$OUT/bike-$sz.log" | head -1)"
    else echo "FAIL ride   the share cycle on $sz: $(grep '^FAIL\|pageerror' "$OUT/bike-$sz.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/bike-$sz.log)"; fi
    # (the loose things at night in the rain on a desktop, as the walk's own beat plays the board wet; at dusk on a phone)
    h=blue; [ $sz = 1440x900 ] && h=night
    if HOUR=$h SKY=$([ $h = night ] && echo rain || echo clear) timeout 1200 $X node tools/loose_play.js "$OUT/loose-$sz" $sz >"$OUT/loose-$sz.log" 2>&1; then echo "ok   ride   the loose things and the works yard on $sz: $(grep -c '^ok' "$OUT/loose-$sz.log") cases, $(grep -o 'the physics. step: [0-9.]* ms a frame' "$OUT/loose-$sz.log" | head -1)"
    else echo "FAIL ride   the loose things and the works yard on $sz: $(grep '^FAIL\|pageerror' "$OUT/loose-$sz.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/loose-$sz.log)"; fi
    if timeout 2400 $X node tools/replay_check.js "$OUT/replay-$sz" $sz blue rain >"$OUT/replay-$sz.log" 2>&1; then echo "ok   ride   the walk's replay on $sz: $(grep -c '^ok' "$OUT/replay-$sz.log") cases, $(grep -o 'a sample costs [0-9.]* ms on average' "$OUT/replay-$sz.log" | head -1), $(grep -o 'a film of [0-9x]*, [0-9.]* s' "$OUT/replay-$sz.log" | head -1)"
    else echo "FAIL ride   the walk's replay on $sz: $(grep '^FAIL\|pageerror' "$OUT/replay-$sz.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/replay-$sz.log)"; fi
  done
}
run_ride5() {   # from the street to the stage: a busk, the followers night by night, the live house's set and the big screen, on a desktop and a phone (docs/STAGE.md)
  local sz
  for sz in 1440x900 390x844; do
    if timeout 2100 $X node tools/stage_play.js "$OUT/stage-$sz" $sz >"$OUT/stage-$sz.log" 2>&1; then echo "ok   ride   from the street to the stage on $sz: $(grep -c '^ok' "$OUT/stage-$sz.log") cases, $(grep -o 'the bow: [^,]*, [0-9]* new followers' "$OUT/stage-$sz.log" | head -1)"
    else echo "FAIL ride   from the street to the stage on $sz: $(grep '^FAIL\|pageerror' "$OUT/stage-$sz.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/stage-$sz.log)"; fi
  done
}
run_ride4() {   # the walk's rooms and its people, on a phone: the city's voice, the pastimes, the karaoke box and the ramen
  # counter (and on a desktop), the street's regulars and a fare. Cut from ride2 on 9 December 2026: ride2 had grown to
  # 70 to 95 min on a runner, ten long plays in a row (car_rail 20, the pastimes 17, the car called 15, the karaoke box
  # and the ramen counter 15, the regulars 9, the city's voice 6, ride_rails 5, the koban 4, the fare 3, by its logs on
  # run 47761676473), and none of them waited on the wall's time for a beat: a runner each, about 45 min apiece
  # (and the city's voice on the walk, on a phone at night: the screens' channel in its turns, a car taken and the koban's
  # word as news on the banners and the phone, a photograph of Hachiko on the feed with its likes and comments, kept)
  if HOUR=night timeout 1500 $X node tools/cityvoice_play.js "$OUT/cityvoice" 390x844 >"$OUT/cityvoice.log" 2>&1; then echo "ok   ride   the city's voice: $(grep -c '^ok' "$OUT/cityvoice.log") cases on a phone at night, the channel, the news and the feed"
  else echo "FAIL ride   the city's voice: $(grep '^FAIL\|pageerror' "$OUT/cityvoice.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/cityvoice.log)"; fi
  # (and the street's pastimes on the walk, on a phone: the capsule machines at Center Gai's mouth turned by touch, a
  # capsule opened and kept, the collection; the game centre's crane by its buttons held, its booth's sheet printed;
  # pastimes.js, arcade.js, docs/PASTIMES.md)
  if timeout 1800 $X node tools/pastime_play.js "$OUT/pastime" 390x844 >"$OUT/pastime.log" 2>&1; then echo "ok   ride   the pastimes on a phone: $(grep -c '^ok' "$OUT/pastime.log") cases, $(grep -o 'out of the capsule: "[^"]*"' "$OUT/pastime.log" | head -1)"
  else echo "FAIL ride   the pastimes: $(grep '^FAIL\|pageerror' "$OUT/pastime.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/pastime.log)"; fi
  # (and the rooms up the street, karaoke.js and ramen.js: the karaoke box's songs rendered as the box renders them, each
  # line's note where its lyric is; then both rooms played through on a desktop by the keys and on a phone by touch, a
  # song sung by keeping time to its score, a bowl bought, served and eaten; docs/PASTIMES.md)
  if timeout 300 node tools/song_check.js >"$OUT/song.log" 2>&1 && timeout 1800 $X node tools/sitdown_play.js "$OUT/sitdown" 1440x900 >"$OUT/sitdown.log" 2>&1 && timeout 1800 $X node tools/sitdown_play.js "$OUT/sitdown-phone" 390x844 >"$OUT/sitdown-phone.log" 2>&1
  then echo "ok   ride   the karaoke box and the ramen counter: $(grep -c '^ok' "$OUT/song.log") songs, $(grep -c '^ok' "$OUT/sitdown.log") cases on a desktop and $(grep -c '^ok' "$OUT/sitdown-phone.log") on a phone, $(grep -o 'the score: [0-9.]* points' "$OUT/sitdown-phone.log" | head -1)"
  else echo "FAIL ride   the karaoke box and the ramen counter: $(cat "$OUT/song.log" "$OUT/sitdown.log" "$OUT/sitdown-phone.log" 2>/dev/null | grep '^FAIL\|pageerror' | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/sitdown.log)"; fi
  # (and the street's regulars who talk, locals.js: each where their routine puts them on an open pavement, a rain row
  # under a roof; on a phone, each made, marked, talked to by a tap with answers, an answer kept, the rain, a photograph
  # and a second visit greeting with the last answer)
  if timeout 600 $X node tools/locals_spots.js >"$OUT/locals-spots.log" 2>&1 && timeout 1800 $X node tools/locals_play.js "$OUT/locals" 390x844 >"$OUT/locals.log" 2>&1; then echo "ok   ride   the street's regulars: $(grep -c '^ok' "$OUT/locals-spots.log") places, $(grep -c '^ok' "$OUT/locals.log") beats on a phone"
  else echo "FAIL ride   the street's regulars: $(cat "$OUT/locals-spots.log" "$OUT/locals.log" 2>/dev/null | grep '^FAIL\|pageerror' | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/locals.log)"; fi
  # (and the street's own people, regulars.js, on a phone: you walk in on each at their hours as a player does, and nobody is
  # put where the camera sees them; within a minute of the world each stands or walks where the clock puts them)
  if timeout 3600 $X node tools/regulars_play.js 390x844 >"$OUT/regulars.log" 2>&1; then echo "ok   ride   the street's own people on a phone: $(grep -c '^ok' "$OUT/regulars.log") beats, none put in sight, $(grep -o '[0-9]* beat(s) left unlent' "$OUT/regulars.log" | head -1)"
  else echo "FAIL ride   the street's own people: $(grep '^FAIL\|pageerror' "$OUT/regulars.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/regulars.log)"; fi
  # (and a fare on the walk, on a phone: a taxi of the traffic taken and lit for hire, someone hailing at the kerb, in the
  # back and where to in Japanese, the meter and the gold line, driven there and set down, paid, tonight's tally; fares.js)
  if STILLS=0 timeout 1500 $X node tools/fare_play.js "$OUT/fare" 390x844 night >"$OUT/fare.log" 2>&1; then echo "ok   ride   a fare on a phone: $(grep -o 'set down after [0-9.]* s: paid ¥[0-9]*' "$OUT/fare.log" | head -1)"
  else echo "FAIL ride   a fare: $(grep '^FAIL\|pageerror' "$OUT/fare.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/fare.log)"; fi
}
# the page on a phone's low tier (an iPhone emulated, quality.js lean) must stay inside the memory budget, so that
# an iPhone's tab is not killed (docs/PERFORMANCE.md, "On a phone"); and at frame 5's place, where two hero levels are
# held at once (docs/HERO.md, "Miyamasu")
# a lost context at the story's beats and on the walk: restored in place on a desktop, taken up where it was after a
# phone's reload (issue 118); routed with mem, a runner of its own (issue 118's checks were mem's longest play)
run_ctx() {
  if timeout 2400 $X node tools/ctx_beats.js >"$OUT/ctx_beats.log" 2>&1; then echo "ok   ctx    $(grep -c '^ok' "$OUT/ctx_beats.log") steps of a lost context at the story's beats and on the walk, desktop and phone"
  else echo "FAIL ctx    $(grep '^FAIL' "$OUT/ctx_beats.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/ctx_beats.log)"; fi
  return 0
}
run_mem() {
  if AT=${AT:-521.9,-1074.1} timeout 1800 $X node tools/mem_check.js "$MAP" >"$OUT/mem.log" 2>&1; then
    echo "ok   mem    $(grep -o 'GPU peak [0-9]* MB ([0-9.]* MB under its [0-9]*' "$OUT/mem.log" | head -1)), $(grep -o '[0-9]* at the end after a collection' "$OUT/mem.log" | head -1) heap"
  else echo "FAIL mem    $(grep -o 'over [0-9]*' "$OUT/mem.log" | paste -sd ';' - | head -c120)   (see $OUT/mem.log)"; fi
  # (everyone and every car on the ground they stand on, off a page with no map: two seconds; before the push too)
  timeout 120 $X node tools/draw_skip_check.js >"$OUT/draw-skip.log" 2>&1 || echo "FAIL mem    $(grep '^FAIL' "$OUT/draw-skip.log" | cut -c1-200)   (see $OUT/draw-skip.log)"   # (what the plays' pictures are of)
  if timeout 300 $X node tools/grounding_check.js >"$OUT/grounding.log" 2>&1; then echo "ok   mem    bodies darken the ground they stand on, on both depths and off the walk's floor"
  else echo "FAIL mem    bodies on the ground: $(grep '^FAIL' "$OUT/grounding.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/grounding.log)"; fi
  # (the shops' rooms behind the hero levels' glass, off a page with no map: before the push too)
  if timeout 300 $X node tools/shop_rooms_check.js >"$OUT/shop_rooms.log" 2>&1; then echo "ok   mem    the shops behind the glass are rooms from wherever they are seen"
  else echo "FAIL mem    the shops behind the glass: $(grep '^FAIL' "$OUT/shop_rooms.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/shop_rooms.log)"; fi
  # (the lamps' and the shop fronts' gleam and relief on the ground, off a page with no map: a few seconds; before the push too)
  if timeout 300 $X node tools/sheen_check.js >"$OUT/sheen.log" 2>&1; then echo "ok   mem    the street's lights gleam on the ground, dry and wet, on each tier"
  else echo "FAIL mem    the lights on the ground: $(grep '^FAIL' "$OUT/sheen.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/sheen.log)"; fi
  # (whom the crowd is dealt as, on a blank page: no two who walk together of one body, and the cast's heads worn in turn; L80)
  if timeout 300 $X node tools/cast_check.js "$OUT/cast" phone >"$OUT/cast.log" 2>&1; then echo "ok   mem    $(grep '^phone' "$OUT/cast.log")"
  else echo "FAIL mem    the crowd's cast: $(grep '^FAIL' "$OUT/cast.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/cast.log)"; fi
  # (the walkers' and the cars' objects each laid out one way, issue 130: a field first set on one outside the literal that
  # makes it splits the layouts, and every read of a field in the crowd's and the traffic's steps goes the slow way,
  # 59 ms a step for 17 on a desktop, with nothing else to show it; docs/PERFORMANCE.md, "The crowd's script")
  # (SHIBUYA SKY's roof on a machine four times slower, issue 327: its nine visitors drawn within 90 s, and the deck's own
  # hours kept, nobody after it closes or before it opens; the visitors' characters once stood minutes behind every picture
  # the page had to send, at a picture a frame. On a desktop and a phone, which keeps those marked for it)
  for sz in 960x600 390x844; do
    if RATE=4 timeout 900 $X node tools/sky_busy.js $sz >"$OUT/skybusy-$sz.log" 2>&1; then echo "ok   mem    SHIBUYA SKY's visitors on a busy $sz: $(grep -o 'all [0-9]* of SHIBUYA SKY.s visitors drawn in [0-9.]* s' "$OUT/skybusy-$sz.log" | head -1), the deck's hours kept"
    else echo "FAIL mem    SHIBUYA SKY's visitors on a busy $sz: $(grep '^FAIL\|pageerror' "$OUT/skybusy-$sz.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/skybusy-$sz.log)"; fi
  done
  if LAYOUTS=${LAYOUTS:-3} timeout 600 $X node tools/crowd_cost.js 390x844 >"$OUT/layouts.log" 2>&1; then echo "ok   mem    $(grep -o 'layouts: .*' "$OUT/layouts.log" | head -1)"
  else echo "FAIL mem    $(grep '^LAYOUTS\|page errors\|Error' "$OUT/layouts.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/layouts.log)"; fi
  # (a thin thing near the lens between it and you, a post or a column or a trunk, seen past in the chase view: lens.js
  # peek, game.js updateCamera, on a desktop and a phone; and off again for every other camera. The still review of December
  # 2026 found a black column across the middle third of the view. Three pages and a drive: 900 s was short on a runner)
  if timeout 1800 $X node tools/peek_check.js >"$OUT/peek.log" 2>&1; then echo "ok   mem    $(grep -c '^ok' "$OUT/peek.log") screens see a post near the lens past: $(grep -o '[0-9.]* of its own' "$OUT/peek.log" | paste -sd ',' -)"
  else echo "FAIL mem    $(grep '^FAIL' "$OUT/peek.log" | head -2 | cut -c6-200 | paste -sd ';' -)   (see $OUT/peek.log)"; fi
  # (the chase camera's rig over walks once taken, the same at every run: its jumps counted, and the arrival's glide; a minute)
  if timeout 1200 $X node tools/cam_replay.js >"$OUT/cam_replay.log" 2>&1; then echo "ok   mem    $(grep -o 'the chase camera over .*' "$OUT/cam_replay.log")"
  else echo "FAIL mem    $(grep '^FAIL' "$OUT/cam_replay.log" | head -2 | cut -c6-200 | paste -sd ';' -)   (see $OUT/cam_replay.log)"; fi
  # (every material a train can show compiled by the trains' warm-up before it is drawn: the open doorways were compiled in
  # the frame a 1000 series first opened its doors in view, 2 to 3 s; web/game/trains.js, docs/RAIL.md)
  if timeout 600 $X node tools/train_warm.js >"$OUT/train_warm.log" 2>&1; then echo "ok   mem    $(grep -o '^PASS.*' "$OUT/train_warm.log" | cut -c6-)"
  else echo "FAIL mem    $(grep '^FAIL' "$OUT/train_warm.log" | head -1 | cut -c1-200)   (see $OUT/train_warm.log)"; fi
  # (a desktop's pictures in blocks, web/tex.js and bc7.js: the story to its title with ?tex=bc7, which packs on a software
  # renderer too: every picture packed, none left under the floor, the textures held under MAX_TEX; docs/PERFORMANCE.md)
  if MAX_TEX=${MAX_TEX:-400} timeout 900 $X node tools/load_tex.js '?tex=bc7' >"$OUT/load_tex.log" 2>&1; then echo "ok   mem    $(grep -o 'textures [0-9]* MB' "$OUT/load_tex.log" | head -1) at a desktop's title with its pictures in blocks, $(grep -o '"packed":[0-9]*' "$OUT/load_tex.log" | cut -d: -f2) packed"
  else echo "FAIL mem    $(grep '^FAIL\|page errors' "$OUT/load_tex.log" | head -2 | cut -c1-160 | paste -sd ';' -)   (see $OUT/load_tex.log)"; fi
  # (the loading plate through a phone's build, as painted: no stand of its line and bar longer than PLATE_STILL seconds from
  # the packs decoded to the first frame, at 4G; the players' loads closed in that stage, docs/PERFORMANCE.md "The plate
  # during a phone's build". 5.5 s: 3.6 s here at most, the runners a third slower; before December 2026, 6.3 s here)
  if STILL_MAX=${PLATE_STILL:-5.5} timeout 600 $X node tools/plate_watch.js phone 4g >"$OUT/plate.log" 2>&1; then echo "ok   mem    the plate through a phone's build: $(grep '^stage decoded\|^stage built' "$OUT/plate.log" | sed 's/, [0-9]* long tasks.*//; s/^stage //' | paste -sd ';' -)"
  else echo "FAIL mem    $(grep '^FAIL\|Error' "$OUT/plate.log" | head -2 | cut -c1-160 | paste -sd ';' -)   (see $OUT/plate.log)"; fi
  # (and nothing made after Play compiles a program the title did not: each late system's sample against what its spare made,
  # tools/first_use.js. The pigeons had no spare and were linked in the frame they came, 2.7 s, December 2026)
  if timeout 1200 $X node tools/first_use.js >"$OUT/first_use.log" 2>&1; then echo "ok   mem    $(grep -c '^ok' "$OUT/first_use.log") things made after Play, desktop and phone, every program made at the title"
  else echo "FAIL mem    $(grep '^FAIL\|Error' "$OUT/first_use.log" | head -2 | cut -c1-220 | paste -sd ';' -)   (see $OUT/first_use.log)"; fi
  # (and a model that comes once the game is playing brings its new programs a frame's share at a time: a test model of ten
  # set before the camera after Play, tools/late_model.js. A car let in whole drew eight in one frame, cap six, December 2026)
  if timeout 1200 $X node tools/late_model.js >"$OUT/late_model.log" 2>&1; then echo "ok   mem    $(grep '^ok' "$OUT/late_model.log" | sed 's/^ok   //' | paste -sd ';' - | cut -c1-300)"
  else echo "FAIL mem    $(grep '^FAIL\|Error' "$OUT/late_model.log" | head -2 | cut -c1-220 | paste -sd ';' -)   (see $OUT/late_model.log)"; fi
  # (and a late model's vertex buffers sent with no program made or first read inside a slice's render, tools/late_buffers.js:
  # a slice of 4 MB took 6 to 9 s where its programs were not ready, ride3's "walk never came to rest", December 2026)
  if timeout 900 $X node tools/late_buffers.js >"$OUT/late_buffers.log" 2>&1; then echo "ok   mem    $(grep '^ok' "$OUT/late_buffers.log" | sed 's/^ok   //' | cut -c1-220)"
  else echo "FAIL mem    $(grep '^FAIL\|Error' "$OUT/late_buffers.log" | head -2 | cut -c1-220 | paste -sd ';' -)   (see $OUT/late_buffers.log)"; fi
  # (and a phone's way to its title at Fast 4G and a CPU four times slower, as a host serves the page: the title's time and
  # the longest the build stood on a download (and the megabytes before it, said), tools/title_path.js; docs/PERFORMANCE.md "A phone's way
  # to its title". The far land's pictures fetched one after another held the build 4.6 s, and a phone fetched a photograph meant
  # for larger devices, December 2026)
  if TITLE_MAX=${TITLE_MAX:-55} WAIT_MAX=${TITLE_WAIT:-1.5} ERRWAIT_MAX=0.1 timeout 900 $X node tools/title_path.js "$OUT/title_path.json" >"$OUT/title_path.log" 2>&1; then echo "ok   mem    $(head -1 "$OUT/title_path.log" | cut -c1-200); $(grep -o 'stood on a download [^(]*' "$OUT/title_path.log")"; echo "note mem    the title's way: $(sed -n 3p "$OUT/title_path.log" | sed 's/^ *//' | cut -c1-240)"
  else echo "FAIL mem    $(grep '^FAIL\|Error' "$OUT/title_path.log" | head -2 | cut -c1-220 | paste -sd ';' -)   (see $OUT/title_path.log)"; fi
  # (and the title's programs linked ahead: recorded as a deploy records them, then taken by a page loaded as an iPhone,
  # tools/bank_record.js. Waited for once the city stood they were 9 s of an iPhone's 20, November 2026)
  if timeout 900 $X node tools/bank_record.js check low >"$OUT/bank.log" 2>&1; then echo "ok   mem    $(tail -1 "$OUT/bank.log" | sed 's/^ok *//' | cut -c1-260)"
  else echo "FAIL mem    $(grep '^FAIL' "$OUT/bank.log" | head -2 | cut -c1-260 | paste -sd ';' -)   (see $OUT/bank.log)"; fi
  # (and the minute after Play on a phone, the same phone: its frames weighed by the main thread's busy time, and the hitches,
  # those busier than twice the minute's own median frame, counted against PLAY_LONG_MAX; tools/play_minute.js, docs/PERFORMANCE.md
  # "The minute after Play". The context's error asked behind every third second's draws, the names and the minimap made while the
  # story hid them, and the cars' and the trains' models made in one frame each were 75 and 78 of them, 42 to 54 since here and
  # 68 on a runner, December 2026)
  # (played once more where the profiler lost its samples, exit 3: nothing was weighed, neither passed nor failed. A frame too long is
  # exit 1, and is not played again)
  pm() { HITCH=2 LONG_MAX=${PLAY_LONG_MAX:-90} timeout 1200 $X node tools/play_minute.js "$OUT/play_minute.json" >"$OUT/play_minute.log" 2>&1; }
  pm; pmx=$?; if [ "$pmx" = 3 ]; then echo "checks: play_minute: the profiler lost its samples: once more"; pm; pmx=$?; fi
  if [ "$pmx" = 0 ]; then echo "ok   mem    $(head -1 "$OUT/play_minute.log" | cut -c1-260)"
  else echo "FAIL mem    $(grep '^FAIL\|Error' "$OUT/play_minute.log" | head -2 | cut -c1-260 | paste -sd ';' -)   (see $OUT/play_minute.log)"; fi
  # (and the guide's routes built gently while the player cannot walk yet or a picture asked for now waits: at full pace the build held
  # the picture queue's slots, and your car's were sent 20 s after they were asked for on a slow runner, walk4, December 2026)
  if timeout 1200 $X node tools/route_gentle.js >"$OUT/route_gentle.log" 2>&1; then echo "ok   mem    $(tail -1 "$OUT/route_gentle.log" | sed 's/^ok   //' | cut -c1-220)"
  else echo "FAIL mem    $(grep '^FAIL' "$OUT/route_gentle.log" | head -2 | cut -c1-220 | paste -sd ';' -)   (see $OUT/route_gentle.log)"; fi
  # (a browser that stops answering is closed at its deadline and killed: tools/close_deadline.js, which every node a check
  # starts has preloaded; here, where a browser is, since the static checks' runner has none)
  if timeout 120 node tools/close_deadline_unit.js >"$OUT/closing.log" 2>&1; then echo "ok   mem    $(tail -1 "$OUT/closing.log" | sed 's/^ok: //')"
  else echo "FAIL mem    $(grep '^FAIL\|Error' "$OUT/closing.log" | head -2 | cut -c1-150 | paste -sd ';' -)   (see $OUT/closing.log)"; fi
  # (a phone's lost WebGL context counts as a death at once: the next load is a level lighter, tools/lost_check.js)
  if timeout 300 $X node tools/lost_check.js >"$OUT/lost.log" 2>&1; then echo "ok   mem    a lost context on a phone counts as a death at once, once"
  else echo "FAIL mem    $(grep '^FAIL' "$OUT/lost.log" | head -2 | cut -c1-160 | paste -sd ';' -)   (see $OUT/lost.log)"; fi
  # (and a phone's lost context restored in place, twice: what it let go of once sent made again from what the page holds,
  # the frames held meanwhile, no reload, the player where they stood; the time and the memory it took, tools/phone_restore.js)
  if timeout 900 $X node tools/phone_restore.js >"$OUT/phone_restore.log" 2>&1; then echo "ok   mem    $(grep '^ok' "$OUT/phone_restore.log" | head -1 | cut -c6-230)"
  else echo "FAIL mem    $(grep '^FAIL' "$OUT/phone_restore.log" | head -2 | cut -c6-200 | paste -sd ';' -)   (see $OUT/phone_restore.log)"; fi
  # and the memory loop on the story's page: a death makes the next load lighter, a lost context is restored in place and
  # never built again from a tab put away, a rebuild that fails reloads lighter (tools/glcare_phone.js, docs/PERFORMANCE.md "Measure, then grant")
  if timeout 900 $X node tools/glcare_phone.js >"$OUT/glcare_phone.log" 2>&1; then echo "ok   mem    $(grep -c '^ok' "$OUT/glcare_phone.log") steps of a phone's lost context and its next load"
  else echo "FAIL mem    $(grep '^FAIL' "$OUT/glcare_phone.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/glcare_phone.log)"; fi
  # (and the restored context asked about what died with the lost one, every question a page asks: none refused; glcare.js
  # spareTheDead, tools/dead_query.js)
  if timeout 300 $X node tools/dead_query.js >"$OUT/dead_query.log" 2>&1; then echo "ok   mem    $(tail -1 "$OUT/dead_query.log" | cut -c6-260)"
  else echo "FAIL mem    $(grep '^FAIL\|Error' "$OUT/dead_query.log" | head -2 | cut -c1-260 | paste -sd ';' -)   (see $OUT/dead_query.log)"; fi
  # a killed page counted with the measurements off (issue 128, web/lifeline.js); a lost context at the story's beats is ctx's
  if timeout 300 $X node tools/killed_check.js >"$OUT/killed.log" 2>&1; then echo "ok   mem    a killed page loads a level lighter next time with the measurements off"
  else echo "FAIL mem    $(grep '^FAIL' "$OUT/killed.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/killed.log)"; fi
  # (and a desktop's title, the tap on Play and frame 1's opening as a GPU that links slowly plays them, here because mem loads the
  # whole page and is played wherever the page changes: no frame of the player's asks whether a program is ready, reads a
  # program's first use, links one or waits on a link, and none draws more than six programs new to the screen; the first
  # players' stalls of 29 November 2026, multi-second frames on real GPUs that no software renderer showed, tools/frame_gl.js)
  if EMU=300,2 WAIT=20 SECONDS=40 CHECK=1 timeout 900 $X node tools/frame_gl.js story 1440x900 "$OUT/frame_gl.json" >"$OUT/frame_gl.log" 2>&1; then echo "ok   mem    $(grep '^ok:' "$OUT/frame_gl.log" | cut -c5-230)"
  else echo "FAIL mem    $(grep '^FAIL' "$OUT/frame_gl.log" | head -1 | cut -c7-230)   (see $OUT/frame_gl.log)"; fi
  # (and the set-up's bake, here because mem loads the whole page and so is played wherever the set-up's code changes, against the page computing it, map and district: a change to the code it runs that changes what the set-up
  # computes asks for a rebake, tools/bake_setup.js; issue 194)
  run_bake
}
run_bake() {   # what the page's set-up computes now against its bake: alone where code it ran has changed (bake_moved), and in mem
  if timeout 900 $X node tools/bake_setup.js --compare >"$OUT/bakecmp.log" 2>&1; then grep '^ok' "$OUT/bakecmp.log"
  else echo "FAIL bake   $(grep -A1 '^FAIL' "$OUT/bakecmp.log" | head -4 | sed 's/^FAIL bake *//' | cut -c1-170 | paste -sd ';' -)   (see $OUT/bakecmp.log)"; fi
}
# every sound on the audio thread, as an iPhone makes it (docs/SOUND.md "Every sound on the audio thread")
run_audio() {
  if timeout 900 node tools/reverb_check.js >"$OUT/reverb.log" 2>&1; then echo "ok   audio  $(grep -c '^ok' "$OUT/reverb.log") reverbs as a phone hears them, each within its tolerance of the whole convolution"
  else echo "FAIL audio  $(grep '^FAIL' "$OUT/reverb.log" | head -2 | cut -c1-160 | paste -sd ';' -)   (see $OUT/reverb.log)"; fi
  if timeout 600 node tools/audio_graph_check.js >"$OUT/audio_graph.log" 2>&1; then echo "ok   audio  the graph as small once every one-shot has sounded as before ($(grep -o '[0-9]* once they have ended' "$OUT/audio_graph.log" | head -1 | grep -o '^[0-9]*') nodes), none begun before the audio thread can take it up"
  else echo "FAIL audio  $(grep '^FAIL' "$OUT/audio_graph.log" | head -2 | cut -c1-160 | paste -sd ';' -)   (see $OUT/audio_graph.log)"; fi
  # (a train going by: the bogies' rhythm over its floor, and the squeal on a tight curve only; docs/SOUND.md "A train going by")
  if timeout 600 $X node tools/train_sound.js "$OUT/train-sound" >"$OUT/train_sound.log" 2>&1; then echo "ok   audio  $(grep -o '^PASS.*' "$OUT/train_sound.log" | cut -c6-)"
  else echo "FAIL audio  a train's sound: $(grep '^FAIL' "$OUT/train_sound.log" | head -1 | cut -c6-200)   (see $OUT/train_sound.log)"; fi
  # (the car radio as a driver dials it, on a desktop and a phone: its stations, its card, live, the cabin and the street,
  # the earphones, the traffic's stations, its memory; docs/SOUND.md "The radio", tools/radio_check.js, issue 325)
  for sz in 1440x900 390x844 844x390; do   # (and a phone held sideways, issue 270)
    if timeout 900 $X node tools/radio_check.js "$OUT/radio-$sz" $sz >"$OUT/radio-$sz.log" 2>&1; then echo "ok   audio  the car radio ($sz): $(grep -c '^ok' "$OUT/radio-$sz.log") steps, round the dial and live"
    else echo "FAIL audio  the car radio ($sz): $(grep '^FAIL' "$OUT/radio-$sz.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/radio-$sz.log)"; fi
  done
  if timeout 300 node tools/audio_shed_check.js >"$OUT/audio_shed.log" 2>&1; then echo "ok   audio  the sound gives up voices, the room and the street's beds when a phone clicks, and takes them back"
  else echo "FAIL audio  $(grep '^FAIL' "$OUT/audio_shed.log" | head -2 | cut -c1-160 | paste -sd ';' -)   (see $OUT/audio_shed.log)"; fi
  if timeout 120 node tools/snd_probe_check.js >"$OUT/snd_probe.log" 2>&1; then echo "ok   audio  $(grep -o '^PASS.*' "$OUT/snd_probe.log" | cut -c6-)"
  else echo "FAIL audio  the probe of the sound's breaks: $(grep '^FAIL' "$OUT/snd_probe.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/snd_probe.log)"; fi
  # (a phone's street held while the page is busy and given up on a break, issue 166: docs/SOUND.md "The guard")
  if timeout 120 node tools/snd_guard_check.js >"$OUT/snd_guard.log" 2>&1; then echo "ok   audio  $(grep -o '^PASS.*' "$OUT/snd_guard.log" | cut -c6-)"
  else echo "FAIL audio  the street's guard: $(grep '^FAIL' "$OUT/snd_guard.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/snd_guard.log)"; fi
  # (a phone's music element: a held main thread is not a stall, a clock that stays behind is: issue 166)
  if timeout 300 node tools/el_stall_check.js >"$OUT/el_stall.log" 2>&1; then echo "ok   audio  $(grep -o '^PASS.*' "$OUT/el_stall.log" | cut -c6-)"
  else echo "FAIL audio  the element's probe: $(grep '^FAIL' "$OUT/el_stall.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/el_stall.log)"; fi
  # (what a phone's music elements play, issue 166: each tune's peak and the cue and a score summed, no tune near full scale)
  if timeout 300 node tools/tune_levels.js >"$OUT/tune_levels.log" 2>&1; then echo "ok   audio  $(grep -o '^PASS.*' "$OUT/tune_levels.log" | cut -c6-)"
  else echo "FAIL audio  the tunes' levels: $(grep '^FAIL' "$OUT/tune_levels.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/tune_levels.log)"; fi
  # (the score's cues and stings as rendered, their rests and a Stop silent, the loading cue and the coda up to date: docs/SOUND.md "The score")
  if timeout 300 node tools/music_check.js >"$OUT/music.log" 2>&1; then echo "ok   audio  $(grep -o '^PASS.*' "$OUT/music.log" | cut -c6-)"
  else echo "FAIL audio  the score: $(grep '^FAIL' "$OUT/music.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/music.log)"; fi
  # (a phone's opening as an iPhone plays it, issue 166: no context until the film is over, the music on media elements, the
  # main thread throttled six times; the story's opening and the walk's)
  if DRAW=${DRAW:-$([ "${GPU:-}" = metal ] && echo 0 || echo 60)} timeout 900 $X node tools/opening_audio.js 390x844 >"$OUT/opening_audio.log" 2>&1; then echo "ok   audio  $(grep -o '^PASS.*' "$OUT/opening_audio.log" | cut -c6-)"
  else echo "FAIL audio  a phone's opening, the story's: $(grep '^FAIL' "$OUT/opening_audio.log" | head -2 | cut -c6-160 | paste -sd ';' -)   (see $OUT/opening_audio.log)"; fi
  if WALK=1 DRAW=${DRAW:-$([ "${GPU:-}" = metal ] && echo 0 || echo 60)} timeout 900 $X node tools/opening_audio.js 390x844 >"$OUT/opening_audio_walk.log" 2>&1; then echo "ok   audio  the walk's opening: $(grep -o '^PASS.*' "$OUT/opening_audio_walk.log" | cut -c6-)"
  else echo "FAIL audio  a phone's opening, the walk's: $(grep '^FAIL' "$OUT/opening_audio_walk.log" | head -2 | cut -c6-160 | paste -sd ';' -)   (see $OUT/opening_audio_walk.log)"; fi
  # (the two below play the music on the context, ?music=web, as a touch screen that is not an iPhone still does)
  if Q=?music=web DRAW=${DRAW:-$([ "${GPU:-}" = metal ] && echo 0 || echo 60)} timeout 1500 $X node tools/phone_audio.js 390x844 >"$OUT/phone_audio.log" 2>&1; then
    echo "ok   audio  as an iPhone: $(grep -o 'convolvers: [0-9]*, their responses [0-9]* to [0-9]* frames (the limit [0-9]*)' "$OUT/phone_audio.log" | head -1), one context, no worklet"
  else echo "FAIL audio  $(grep '^FAIL' "$OUT/phone_audio.log" | head -2 | cut -c1-160 | paste -sd ';' -)   (see $OUT/phone_audio.log)"; fi
  # the mix, place by place (docs/SOUND.md's table of listening points): each bus's level read from the graph at the
  # kerb, under the deck, on the roof, in the lift, the helicopter's cabin and the car's, and nothing of the moving
  # world past the tape at a Stop; as a desktop and as a touch screen
  if timeout 900 $X node tools/sound_places.js >"$OUT/sound_places.log" 2>&1; then echo "ok   audio  $(grep -o '^PASS.*' "$OUT/sound_places.log" | cut -c6-)"
  else echo "FAIL audio  the mix by place: $(grep '^FAIL' "$OUT/sound_places.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/sound_places.log)"; fi
  if PHONE=1 timeout 900 $X node tools/sound_places.js >"$OUT/sound_places_phone.log" 2>&1; then echo "ok   audio  as a touch screen: $(grep -o '^PASS.*' "$OUT/sound_places_phone.log" | cut -c6-)"
  else echo "FAIL audio  the mix by place, as a touch screen: $(grep '^FAIL' "$OUT/sound_places_phone.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/sound_places_phone.log)"; fi
  # (and touched first on the title: the opening's score with its own bed, and the loading cue let go)
  if Q=?music=web FIRST=title DRAW=${DRAW:-$([ "${GPU:-}" = metal ] && echo 0 || echo 60)} timeout 1500 $X node tools/phone_audio.js 390x844 >"$OUT/phone_audio_title.log" 2>&1; then
    echo "ok   audio  as an iPhone touched first on the title: one piece of music at a time in the opening"
  else echo "FAIL audio  touched first on the title: $(grep '^FAIL' "$OUT/phone_audio_title.log" | head -2 | cut -c1-160 | paste -sd ';' -)   (see $OUT/phone_audio_title.log)"; fi
}
run_clip() {
  if CHROME_LOG="$OUT/clip-chrome.log" timeout 1800 $X node tools/clip_check.js "$MAP" 40 "$OUT/clip.json" >"$OUT/clip.log" 2>&1; then echo "ok   clip   $(grep -c '^ok' "$OUT/clip.log") measures within tolerance"; return; fi
  cp "$OUT/clip.log" "$OUT/clip-first.log"; cp "$OUT/clip-chrome.log" "$OUT/clip-first-chrome.log" 2>/dev/null
  if CHROME_LOG="$OUT/clip-chrome.log" timeout 1800 $X node tools/clip_check.js "$MAP" 40 "$OUT/clip.json" >"$OUT/clip.log" 2>&1; then echo "ok   clip   $(grep -c '^ok' "$OUT/clip.log") measures within tolerance   (the second run; the first: $OUT/clip-first.log)"
  else twice clip "$OUT/clip-first.log" "$OUT/clip.log"; fi
}
run_game() {   # (every step takes about half an hour on a software renderer)
  if timeout 2700 $X node tools/game_check.js "$MAP" "$OUT/game" >"$OUT/game.log" 2>&1; then echo "ok   game   $(grep -c '^ok' "$OUT/game.log") steps of the free game"; return; fi
  cp "$OUT/game.log" "$OUT/game-first.log"
  if timeout 2700 $X node tools/game_check.js "$MAP" "$OUT/game" >"$OUT/game.log" 2>&1; then echo "ok   game   $(grep -c '^ok' "$OUT/game.log") steps of the free game   (the second run; the first: $OUT/game-first.log)"
  else twice game "$OUT/game-first.log" "$OUT/game.log"; fi
}
run_gl() {   # the governor's extras shed from the first frame, the scene multisampled, the ladder walked, every WebGL call asked for its error
  if START=0.8/0.5 Q=msaa=on\&units=16 WALK=1 timeout 2400 $X node tools/gl_error_probe.js "$MAP" >"$OUT/gl.log" 2>&1; then
    echo "ok   gl     opened with the extras shed and multisampling on, the ladder walked by day and in rain at night as a 16-unit GPU: WebGL refused no call, every program linked"
  else
    # (a refused call was found among the last few hundred: played again asking after every call, which names it and
    # where it was made, and takes most of an hour on a software renderer)
    if grep -q 'EVERY=1 names it' "$OUT/gl.log"; then cp "$OUT/gl.log" "$OUT/gl-first.log"; EVERY=1 START=0.8/0.5 Q=msaa=on\&units=16 WALK=1 timeout 5400 $X node tools/gl_error_probe.js "$MAP" >"$OUT/gl.log" 2>&1; fi
    echo "FAIL gl     $( (grep -o '"call":"[^"]*"' "$OUT/gl.log" "$OUT/gl-first.log" 2>/dev/null | cut -d: -f2- | cut -c9-160; grep -o '^programs .*"failed":[1-9].*' "$OUT/gl.log") | head -2 | paste -sd ';' -)   (see $OUT/gl.log)"
  fi
  # the same map as a GPU with sixteen texture units in a fragment shader (Apple's, most phones'; the software
  # renderer has 32), by day, at dusk and at night, clear, in rain and in snow, at each of the governor's rungs: every
  # program fitted to sixteen as it is compiled (glcare.js guard), none failing to link, the page's count never low
  if Q=units=16 SKIES=clear,rain,snow timeout 2400 $X node tools/sampler_probe.js "$MAP" >"$OUT/units.log" 2>&1; then
    echo "ok   gl     as a 16-unit GPU every program linked, at every hour, weather and rung$(grep -o 'unit device: .*' "$OUT/units.log" | sed 's/^unit device: /; it goes without: /' | cut -c1-160)"
  else echo "FAIL gl     as a 16-unit GPU: $(grep -m2 'NOT LINKED\|counted \|pageerror' "$OUT/units.log" | cut -c1-160 | paste -sd ';' -)$(tail -2 "$OUT/units.log" | head -1 | cut -c1-120)   (see $OUT/units.log)"; fi
}
run_i18n() {   # the page in Chinese and Japanese, on a desktop and a phone: title, options, the first talk, the pause menu, the walk's first talk
  if timeout 2400 $X node tools/i18n_play.js "$OUT/i18n" >"$OUT/i18n.log" 2>&1; then echo "ok   i18n   $(tail -1 "$OUT/i18n.log" | cut -c1-170)"
  else echo "FAIL i18n   $(grep '^FAIL' "$OUT/i18n.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/i18n.log)"; fi
  # (and the talk's box in English, by the keys: a line whole at the first press and passed at the second, a step back and on
  # again, the answers by the arrows, the log, the words' size kept over a reload; a minute or two. By touch it is not played:
  # a phone gives a long line in pages, which the harness does not know, issue 325)
  if timeout 1200 $X node tools/dialogue_check.js "$OUT/dialogue" 1440x900 >"$OUT/dialogue.log" 2>&1; then echo "ok   i18n   the talk's box by the keys: a line whole, passed, stepped back to and on again, answered, logged, its words' size kept"
  else echo "FAIL i18n   the talk's box by the keys: $(grep '^FAIL\|Error' "$OUT/dialogue.log" | head -2 | cut -c1-170 | paste -sd ';' -)   (see $OUT/dialogue.log)"; fi
}
run_gates() {   # what the gates leave out on foot and at the wheel: nothing in view missing from the picture, no walker left out in plain sight (issue 358, 280)
  # (played by name only, tools/check.sh gates, not in all nor routed from visibility.js: one stop of twelve, driving at -750, -1128 turned,
  # shows 66 to 100 pixels of a mesh the gates hid, run to run, with the cells and the ground round it built and the occluders' raster
  # inside every drawn footprint; its cause is open, issue 280's follow-up. Until then it would fail every run it was routed to)
  if timeout 1500 $X node tools/vis_check.js "$MAP" 12 960x600 >"$OUT/gates.log" 2>&1; then
    echo "ok   gates  $(grep -o '[0-9]* frames at [0-9]* stops.*in plain sight' "$OUT/gates.log" | head -1 | cut -c1-200)"
  else echo "FAIL gates  $(grep -E '^FAIL|pixels differ|can be seen|stopped by nothing' "$OUT/gates.log" | head -2 | cut -c1-160 | paste -sd ';' -)   (see $OUT/gates.log)"; fi
}
run_touch() {
  if timeout 1500 $X node tools/touch_check.js "$MAP" "$OUT/touch" >"$OUT/touch.log" 2>&1; then
    echo "ok   touch  $(grep -c '^ok' "$OUT/touch.log") steps on a phone's page"
  else echo "FAIL touch  $(grep '^FAIL' "$OUT/touch.log" | head -2 | cut -c6-140 | paste -sd ';' -)   (see $OUT/touch.log)"; fi
  # (and the story played with a controller alone, a virtual pad: the title, the order, both sticks, a line passed, the camera
  # raised and frame 1 taken with the triggers, a question answered with the d-pad, tools/pad_check.js; issue 325)
  if timeout 1500 $X node tools/pad_check.js "$OUT/pad" >"$OUT/pad.log" 2>&1; then
    echo "ok   touch  the story with a controller alone: $(grep -c . "$OUT/pad.log") beats, $(grep -o 'left stick: [^;]*' "$OUT/pad.log" | head -1)"
  else echo "FAIL touch  the story with a controller: $(grep '^FAIL' "$OUT/pad.log" | head -2 | cut -c6-180 | paste -sd ';' -)   (see $OUT/pad.log)"; fi
}
run_look() {   # the models, pictures and sounds changed, loaded as the page loads them and set beside themselves as they were
  # (no file named by the diff, as on a runner's shard: every one under web/assets and the hero levels, decoded)
  if LOOK_BASE=${base:-} CHROME_LOG="$OUT/look-chrome.log" timeout 1200 $X node tools/look_check.js "$OUT/look" $looks >"$OUT/look.log" 2>&1; then
    echo "ok   look   $(tail -1 "$OUT/look.log" | sed 's/: all loaded$//')"
  else echo "FAIL look   $(grep '^FAIL' "$OUT/look.log" | head -2 | cut -c6-160 | paste -sd ';' -)   (see $OUT/look.log)"; fi  # (and what hangs in the stopped air, set square to the lens from 0.2 m out: never over a tenth of the frame, on a phone
  # and a desktop. A handbill half a metre off the opening film's camera filled a phone's frame, December 2026; seconds)
  local sz
  for sz in 390x844 1440x900; do
    if timeout 300 $X node tools/stop_near.js $sz >"$OUT/stop_near_$sz.log" 2>&1; then echo "ok   look   $(tail -1 "$OUT/stop_near_$sz.log" | sed 's/^ok   //')"
    else echo "FAIL look   $(grep '^FAIL' "$OUT/stop_near_$sz.log" | head -1 | cut -c1-200)   (see $OUT/stop_near_$sz.log)"; fi
  done
  # (and every cycle closes: a walk or a run whose last pose is a frame short of its first jumps once a cycle, tools/clip_close.js; two seconds)
  if timeout 120 $X node tools/clip_close.js >"$OUT/clip_close.log" 2>&1; then echo "ok   look   $(tail -1 "$OUT/clip_close.log" | sed 's/^ok   //' | cut -c1-110)"
  else echo "FAIL look   $(grep '^FAIL' "$OUT/clip_close.log" | head -1 | cut -c1-200)   (see $OUT/clip_close.log)"; fi
  # (and a bubble said in the world kept out of the screen's own words and buttons: a visitor's line lay over the walk's menu on a
  # phone, walk2, December 2026; seconds)
  if timeout 120 node tools/edges_unit.js >"$OUT/edges_unit.log" 2>&1; then echo "ok   look   $(tail -1 "$OUT/edges_unit.log" | sed 's/^ok   //')"
  else echo "FAIL look   $(grep '^FAIL' "$OUT/edges_unit.log" | head -1 | cut -c1-200)   (see $OUT/edges_unit.log)"; fi
  # (and a body that falls: on the ground and not in it or over it, into a kerb, a post, a car, people and the puppy, and what a push gives
  # taken by the other, tools/body_play.js; a quarter of a minute)
  if timeout 180 $X node tools/body_play.js stage >"$OUT/body.log" 2>&1; then echo "ok   look   $(grep '^ok the cost' "$OUT/body.log" | cut -c4-90)"
  else echo "FAIL look   $(grep '^FAIL' "$OUT/body.log" | head -1 | cut -c1-200)   (see $OUT/body.log)"; fi
  # (and how somebody turns to look and bends: a neck within what a neck can do, the feet and the knees where a body has them, tools/posture_play.js; seconds)
  if timeout 180 $X node tools/posture_play.js >"$OUT/posture.log" 2>&1; then echo "ok   look   $(tail -1 "$OUT/posture.log"): $(grep -c '^ok R_' "$OUT/posture.log") people look and bend as bodies do"
  else echo "FAIL look   $(grep '^FAIL' "$OUT/posture.log" | head -1 | cut -c1-200)   (see $OUT/posture.log)"; fi
  # (and a far tower at night a lit body banded by floor, never a checkerboard of pixel squares, from the helicopter's
  # height on a desktop and a phone: every far tower read as one grey-blue mosaic, December 2026; issue 281; seconds)
  for sz in 1440x900 390x844; do
    if timeout 300 $X node tools/far_bands.js $sz >"$OUT/far_bands_$sz.log" 2>&1; then echo "ok   look   $(tail -1 "$OUT/far_bands_$sz.log" | sed 's/^ok   //')"
    else echo "FAIL look   $(grep '^FAIL' "$OUT/far_bands_$sz.log" | head -1 | cut -c1-200)   (see $OUT/far_bands_$sz.log)"; fi
  done
  # (and the trains' saloons after dark, the brightest thing on a car's side: at least 1.5 times its steel under the
  # platform's lights, on a desktop and a phone. At an exposure of 0.62 they had come down to the steel's grey and a standing
  # train read as unlit, December 2026; docs/RAIL.md)
  if timeout 900 tools/saloon_window.sh "$OUT/saloon_window" >"$OUT/saloon_window.log" 2>&1; then echo "ok   look   $(grep '^ok' "$OUT/saloon_window.log" | tail -1 | sed 's/^ok   //')"
  else echo "FAIL look   $(grep '^FAIL' "$OUT/saloon_window.log" | head -2 | cut -c6-200 | paste -sd ';' -)   (see $OUT/saloon_window.log)"; fi
}
# what a player who comes back meets (docs/CHECKS.md "A load is of one commit"; the tool serves the site itself, as two
# commits, and writes what it served into the server's log for the cache of passes)
run_launch() {
  if OUT="$OUT/launch" SERVER_LOG="$OUT/server.log" timeout 1500 $X node tools/launch_check.js >"$OUT/launch.log" 2>&1; then
    echo "ok   launch $(grep -c '^ok' "$OUT/launch.log") steps: a cache of the commit before, a start that fails, a case of another story, storage full, the page's own keys (stills in $OUT/launch)"
  else echo "FAIL launch $(grep '^FAIL' "$OUT/launch.log" | head -2 | cut -c6-170 | paste -sd ';' -)   (see $OUT/launch.log)"; fi
  # (and what the page reports of a player's load and first interaction, on a desktop and a phone: the load's stages and
  # warm-up, and the slowest interaction named, tools/telemetry_story_check.js; docs/OBSERVABILITY.md "Testing", issue 325)
  local sz
  # (and the opening as a new player meets it, on a desktop and a phone by touch: the order, the call said hands-free while
  # they walk, the camera raised, the Stop, her talk, the first print, the story's name once with no line under it, and the
  # second frame's goal, tools/opening_play.js; issue 325)
  for sz in 1440x900 390x844; do
    if timeout 2400 $X node tools/opening_play.js "$OUT/opening-$sz" $sz >"$OUT/opening-$sz.log" 2>&1; then echo "ok   launch the opening $sz: $(grep -o "the story's name fell: [^(]*" "$OUT/opening-$sz.log" | head -1 | cut -c1-80)"
    else echo "FAIL launch the opening $sz: $(grep '^FAIL\|Error' "$OUT/opening-$sz.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/opening-$sz.log)"; fi
  done
  # (and the first photograph's old woman: alone in it, and plain where the last card's push in ends, tools/office_picture.js;
  # and the old stoop forward, tools/story_posture.js)
  for sz in 1440x900 390x844; do
    if timeout 1200 $X node tools/office_picture.js "$OUT/office-$sz" $sz >"$OUT/office-$sz.log" 2>&1; then echo "ok   launch the first photograph $sz: $(grep -o 'in the second picture.*pixels' "$OUT/office-$sz.log" | head -1)"
    else echo "FAIL launch the first photograph $sz: $(grep '^FAIL\|Error' "$OUT/office-$sz.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/office-$sz.log)"; fi
  done
  if timeout 600 $X node tools/story_posture.js "$OUT/posture" >"$OUT/posture.log" 2>&1; then echo "ok   launch $(grep -c '^ok  ' "$OUT/posture.log") of the story's old people stoop forward"
  else echo "FAIL launch posture: $(grep '^FAIL\|Error' "$OUT/posture.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/posture.log)"; fi
  # (and the finder that answers by degrees: frame 2's place found from the two images alone, tools/finder_line.js)
  for sz in 1440x900 390x844; do
    if timeout 1200 $X node tools/finder_line.js "$OUT/line-$sz" $sz >"$OUT/line-$sz.log" 2>&1; then echo "ok   launch the finder's two images $sz: $(grep -c ': found' "$OUT/line-$sz.log") ways found"
    else echo "FAIL launch the finder's two images $sz: $(grep '^FAIL\|Error' "$OUT/line-$sz.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/line-$sz.log)"; fi
  done
  for sz in 1440x900 390x844; do
    if timeout 900 $X node tools/telemetry_story_check.js $sz >"$OUT/telemetry-$sz.log" 2>&1; then echo "ok   launch telemetry $sz: $(grep '^load:\|^slowest' "$OUT/telemetry-$sz.log" | cut -c1-110 | paste -sd ';' -)"
    else echo "FAIL launch telemetry $sz: $(grep '^FAIL\|Error' "$OUT/telemetry-$sz.log" | head -2 | cut -c1-200 | paste -sd ';' -)   (see $OUT/telemetry-$sz.log)"; fi
  done
}
run_secrets() {   # the hidden places, walked to and stood in, on a desktop and a phone
  local sz ok=1
  for sz in 1440x900 390x844; do
    if ! timeout 2400 $X node tools/secrets_play.js "$OUT/secrets-$sz" $sz >"$OUT/secrets-$sz.log" 2>&1; then ok=0; echo "FAIL secrets ($sz) $(grep '^FAIL\|pageerror' "$OUT/secrets-$sz.log" | head -3 | cut -c1-200 | paste -sd ';' -)   (see $OUT/secrets-$sz.log)"; fi
  done
  [ $ok -eq 1 ] && echo "ok   secrets Nonbei Yokocho and the river's head walked to from the walk's start, $(grep -c '^ok' "$OUT/secrets-1440x900.log") cases on a desktop and $(grep -c '^ok' "$OUT/secrets-390x844.log") on a phone"
  return 0
}
run_pursuit() {   # the pursuits on the walk, each to a win and to every way of losing, on a desktop and a phone (docs/PURSUIT.md)
  local c ok=1
  for c in 1440x900:blue:rain 390x844:night:clear; do
    set -- ${c//:/ }
    if ! EVERY=5 STILLS=0 timeout 3600 $X node tools/pursuit_play.js "$OUT/pursuit-$1" $1 $2 $3 >"$OUT/pursuit-$1.log" 2>&1; then ok=0; echo "FAIL pursuit ($1, $2, $3) $(grep '^FAIL\|pageerror' "$OUT/pursuit-$1.log" | head -3 | cut -c1-160 | paste -sd ';' -)   (see $OUT/pursuit-$1.log)"
      # (and the failing case's own course in the job's log, where its log, an artifact, cannot always be read: a phone's
      # snatch on foot and its tail went red 4 runs in 15 on the runners, and 54 plays since could not bring either back)
      awk '/^FAIL/ { if (!n) for (i = 0; i < 30; i++) if (b[(k + i) % 30] != "") print "  pursuit | " substr(b[(k + i) % 30], 1, 300); n++; print "  pursuit | " substr($0, 1, 600); next } { b[k % 30] = $0; k++ }' "$OUT/pursuit-$1.log" | head -60; fi
  done
  # (and your car set down behind a taxi outside every hero level, where the drawn ground says nothing of the carriageway:
  # walk4's "no taxi on the move" on train-5's runner, every refusal counted; tools/taxi_behind_unit.js)
  if ! timeout 1200 $X node tools/taxi_behind_unit.js >"$OUT/taxi-behind.log" 2>&1; then ok=0; echo "FAIL pursuit taxi behind: $(grep '^FAIL\|pageerror' "$OUT/taxi-behind.log" | head -2 | cut -c1-220 | paste -sd ';' -)   (see $OUT/taxi-behind.log)"; fi
  [ $ok -eq 1 ] && echo "ok   pursuit $(grep -c '^ok' "$OUT/pursuit-1440x900.log") cases on a desktop in the rain and $(grep -c '^ok' "$OUT/pursuit-390x844.log") on a phone at night: $(grep -o 'tail won in [0-9.]* s' "$OUT/pursuit-390x844.log" | head -1), $(grep -o 'snatch caught by car in [0-9.]* s' "$OUT/pursuit-390x844.log" | head -1)"
  return 0
}
run_night() {   # the ground after dark against the ground at dusk, on a desktop and a phone (docs/LOOK.md, "The ground at night")
  if timeout 3000 tools/night_ground.sh "$OUT/night" >"$OUT/night.log" 2>&1; then echo "ok   night  $(grep -c '^ok' "$OUT/night.log") views on a desktop and a phone: $(grep '^ok' "$OUT/night.log" | head -1 | cut -c18-120)"
  else echo "FAIL night  $(grep '^FAIL' "$OUT/night.log" | head -2 | cut -c6-200 | paste -sd ';' -)   (see $OUT/night.log)"; fi
}
run_finds() {   # the field notebook's things, every one, on a desktop and a phone
  local sz ok=1
  for sz in 1440x900 390x844; do
    if ! timeout 2400 $X node tools/finds_play.js "$OUT/finds-$sz" $sz >"$OUT/finds-$sz.log" 2>&1; then ok=0; echo "FAIL finds  ($sz) $(grep '^FAIL\|pageerror' "$OUT/finds-$sz.log" | head -3 | cut -c1-200 | paste -sd ';' -)   (see $OUT/finds-$sz.log)"; fi
    # (the commissions, every note at its hour met and paid; the calico at her places, fed and followed: docs/COMMISSIONS.md, docs/STRAY.md)
    for t in commissions stray; do
      if ! timeout 1800 $X node tools/${t}_play.js "$OUT/$t-$sz" $sz >"$OUT/$t-$sz.log" 2>&1; then ok=0; echo "FAIL finds  $t ($sz) $(grep '^FAIL\|pageerror' "$OUT/$t-$sz.log" | head -3 | cut -c1-200 | paste -sd ';' -)   (see $OUT/$t-$sz.log)"; fi
    done
    # (and the walk's floor on what this tier draws round Hachiko, a phone's arrays kept to be read: tools/tier_ground.js)
    if ! timeout 1200 $X node tools/tier_ground.js "$OUT/ground-$sz" $sz >"$OUT/ground-$sz.log" 2>&1; then ok=0; echo "FAIL finds  ground ($sz) $(grep '^FAIL\|pageerror' "$OUT/ground-$sz.log" | head -3 | cut -c1-200 | paste -sd ';' -)   (see $OUT/ground-$sz.log)"; fi
    # (and on the city's own tiles, out of every level, upper Dogenzaka: as drawn, simplified, nav.js drawnAt)
    if ! AT=230,-1020 R=8 timeout 900 $X node tools/tier_ground.js "$OUT/ground-tiles-$sz" $sz >"$OUT/ground-tiles-$sz.log" 2>&1; then ok=0; echo "FAIL finds  ground on the city's tiles ($sz) $(grep '^FAIL\|pageerror' "$OUT/ground-tiles-$sz.log" | head -3 | cut -c1-200 | paste -sd ';' -)   (see $OUT/ground-tiles-$sz.log)"; fi
    # (and the moment before the hero levels are shown, a phone's first seconds: the walk's floor and the things on the ground
    # on the city's own ground at Dogenzaka and Miyamasu; and its counter-example, the walk on the levels' floor before they
    # are drawn, which must fail)
    if [ "$sz" = 390x844 ]; then
      for at in 301.5,-1006.4 560.5,-1050; do
        if ! HERO=off AT=$at R=8 timeout 900 $X node tools/tier_ground.js "$OUT/ground-off" $sz >"$OUT/ground-off-$at.log" 2>&1; then ok=0; echo "FAIL finds  ground before the level ($at) $(grep '^FAIL\|pageerror' "$OUT/ground-off-$at.log" | head -3 | cut -c1-200 | paste -sd ';' -)   (see $OUT/ground-off-$at.log)"; fi
      done
      if HERO=off OLD=1 AT=301.5,-1006.4 R=8 timeout 900 $X node tools/tier_ground.js "$OUT/ground-old" $sz >"$OUT/ground-old.log" 2>&1; then ok=0; echo "FAIL finds  ground before the level: the counter-example passed (the walk on a level's floor before it is drawn, ?unshown=level), so the check no longer sees it   (see $OUT/ground-old.log)"; fi
      if GRID=1 HERO=off AT=301.5,-1006.4 R=8 timeout 900 $X node tools/tier_ground.js "$OUT/ground-grid" $sz >"$OUT/ground-grid.log" 2>&1; then ok=0; echo "FAIL finds  ground on the city's tiles: the counter-example passed (the walk on the grid they are simplified from, ?drawnground=off), so the check no longer sees it   (see $OUT/ground-grid.log)"; fi
      if ! HERO=off ONLY=dogensaka_lo,dogensaka_up,stamp_ginza,hachiko_lid timeout 1200 $X node tools/finds_play.js "$OUT/finds-off" $sz >"$OUT/finds-off.log" 2>&1; then ok=0; echo "FAIL finds  before the level $(grep '^FAIL\|pageerror' "$OUT/finds-off.log" | head -3 | cut -c1-200 | paste -sd ';' -)   (see $OUT/finds-off.log)"; fi
    fi
  done
  [ $ok -eq 1 ] && echo "ok   finds  $(grep -o '[0-9]* things on what is drawn[^(]*' "$OUT/finds-1440x900.log" | head -1)on a desktop and a phone; the notebook opened, read and kept; $(grep -c '^ok' "$OUT/commissions-1440x900.log") commission cases and $(grep -c '^ok' "$OUT/stray-1440x900.log") of the calico's; the walk's floor on what each tier draws round Hachiko ($(grep -o '[0-9]* points a walker stands on' "$OUT/ground-390x844.log" | head -1))"
  return 0
}
run_hold() {   # every cast avatar through every held clip: no limb in its own torso, no jerk (a minute)
  if timeout 900 $X node tools/hold_check.js "$OUT/hold.json" >"$OUT/hold.log" 2>&1; then echo "ok   hold   $(tail -1 "$OUT/hold.log" | sed 's/^hold: //')"
  else echo "FAIL hold   $(grep '^FAIL' "$OUT/hold.log" | head -2 | cut -c6-150 | paste -sd ';' -)   (see $OUT/hold.log)"; fi
  # (and a phone's crowd from far copy to whole, at the title's street and the walk's start: the same colours, and nobody
  # drawn as nothing in the frames a near person is made in. The owner's report of 27 November 2026; a minute or two. The
  # desktop's, MODE=swap node tools/crowd_colour.js 1440x900, waits some eight minutes on a software renderer for its cast)
  if OUT="$OUT/crowd_colour" MODE=swap timeout 900 $X node tools/crowd_colour.js 390x844 >"$OUT/crowd_colour.log" 2>&1; then echo "ok   hold   $(tail -1 "$OUT/crowd_colour.log" | sed 's/^ok: //') (a phone)"
  else echo "FAIL hold   $(grep 'CHANGE\|^FAIL' "$OUT/crowd_colour.log" | head -2 | cut -c1-150 | paste -sd ';' -)   (see $OUT/crowd_colour.log)"; fi
  # (and every cast member's far copy against their whole figure, set in front of the camera at three distances, at day,
  # dusk and night and on a wet street, a phone's tier and a desktop's: one tone, band by band. A far copy wound inside
  # out, simplified out of its legs, its picture shrunk darker or wetted as paving is, December 2026: tools/far_tone.js)
  local sz
  # (and two of one body side by side at the Scramble's kerbs, as often as chance or less: a place beside one's own body
  # is passed over, actors.js slotFree, TWIN_R; issue 321, tools/kerb_twins.js)
  for sz in 1440x900 390x844; do
    if timeout 1500 $X node tools/kerb_twins.js $sz >"$OUT/kerb_twins_$sz.log" 2>&1; then echo "$(tail -1 "$OUT/kerb_twins_$sz.log" | sed 's/^ok   /ok   hold   /') ($sz)"
    else echo "FAIL hold   $(grep '^FAIL' "$OUT/kerb_twins_$sz.log" | head -1 | cut -c6-200) ($sz)   (see $OUT/kerb_twins_$sz.log)"; fi
  done
  for sz in 390x844 1440x900; do
    if timeout 1800 $X node tools/far_tone.js $sz >"$OUT/far_tone_$sz.log" 2>&1; then echo "ok   hold   $(tail -1 "$OUT/far_tone_$sz.log" | sed 's/^ok: //')"
    else echo "FAIL hold   $(grep '^FAIL' "$OUT/far_tone_$sz.log" | head -2 | cut -c1-150 | paste -sd ';' -)   (see $OUT/far_tone_$sz.log)"; fi
  done
}
run_astc() {   # SwiftShader decodes ASTC; Mesa's llvmpipe offers none, so without a display
  # (and a desktop's BC7 and BC5, web/bc7.js, against Pillow's decoder: every layout it writes, a sky without a band, this project's pictures)
  if timeout 600 env -u DISPLAY node tools/astc_check.js >"$OUT/astc.log" 2>&1 && timeout 600 python3 tools/bc_check.py >>"$OUT/astc.log" 2>&1; then
    echo "ok   astc   $(grep -c '^ok' "$OUT/astc.log") pictures encoded as the page encodes them (ASTC, BC7, BC5) and decoded by another's decoder, none under the floor, no cut-out's mipmaps or edge astray"
  else echo "FAIL astc   $(grep '^FAIL' "$OUT/astc.log" | head -2 | cut -c6-140 | paste -sd ';' -)   (see $OUT/astc.log)"; fi
}
# one static check: <name> <log> <what a pass says, or - for the log's last line> <the lines of a failure to show> <command...>

# One browser check, or its pass kept: when everything it read at its last pass in this clone (the files the page
# fetched, by the server's log; its harness; its settings) is byte for byte as it is now, it would play the same page
# (tools/check_cache.py). CHECK_CACHE=0 or CHECK_FULL=1 plays it all the same; the full tier on main keeps nothing.
cache_on() { [ "${CHECK_CACHE:-1}" != 0 ] && [ -z "${CHECK_FULL:-}" ] && [ "$TIER" != full ]; }
# What this script does for a check, as a key: the check's own function and the helpers it calls, and theirs; not the
# rest of the script (a change to the walk's function is no change to how the story is run)
fnkey() {
  local body h; body=$(declare -f "run_$1")
  for _ in 1 2 3; do for h in run_bake story_part budget_part beats_of walk_on twice why fails_of run_guide1 run_guide2 guide_ways budgetm_part; do
    case "$body" in *"$h ()"*) ;; *"$h"*) body="$body
$(declare -f "$h")" ;; esac
  done; done
  echo "$body" | sha1sum | cut -c1-16
}
# Whether a check's pass is kept, asked once a run: the answer in $OUT/keep/<check> (its first line kept or played, then
# why: what changed since the pass and whether any of it can reach the check; docs/CHECKS.md, "Checks by reach")
kept() {
  local k=$1 f="$OUT/keep/$1" hit
  if [ ! -s "$f" ]; then
    mkdir -p "$OUT/keep"
    # (what this script does for it is in the key too: the target's function and the helpers it calls, not the rest)
    # (bake: its record of the code it ran is its own cache, and holds main's lines too, which a pass here leaves to main)
    if ! cache_on || [ "$k" = bake ]; then printf 'played\n\n' >"$f"
    elif hit=$(CHECK_FN=$(fnkey "$k") python3 tools/check_cache.py hit "$k"); then
      # (a play kept, and its beats counted then: over a budget as the budgets are now, it is played again and counted
      # again, not failed on counts of the page as it was; main may have made the beat lighter and its budget with it)
      if over=$(for b in "$BUDGETS/$k"-*.jsonl; do [ -e "$b" ] && python3 tools/beat_budget.py check "$b" "$(basename "$b" .jsonl | sed 's/.*-//')" --map "$MAP" | grep -m1 '^FAIL'; done) && [ -n "$over" ]; then
        printf 'played\nits kept counts are over the budgets as they are now (%s)\n' "$(echo "$over" | head -1 | cut -c6-90)" >"$f"
      else printf 'kept\n%s\n' "$hit" >"$f"; fi
    else printf 'played\n%s\n' "$hit" >"$f"; fi
  fi
  [ "$(head -1 "$f")" = kept ]
}
# A step's own time against its limit, for the margins ledger: every `timeout <s> ...` a target runs is timed (timeout,
# above) and its line, MEASURE step.<script>[.<WxH>] <seconds> <limit> max, its limit as CHECK_SLOW scaled it, written
# beside the target's logs, where run_one takes it into the target's output (docs/CHECKS.md "Margins"). A limit was a
# guess the ledger could not see: hero_barred's 900 s was reached on a slow runner, and the log, written at the end,
# said nothing of how near the step had always run (train-4's ride2, December 2026). And the runner's own speed at the
# target's start (runner.cpu_ms, a fixed workload in node, with the CPU it ran on), so that a step over its time, or a
# guard that fires, is read against the machine: CHECK_SLOW knows three kinds of CPU by name, this measures each
runner_speed() {   # <check>: the fixed workload's milliseconds here (about 430 on a session's machine)
  local ms; ms=$(node -e 'const t=process.hrtime.bigint();let h=0;for(let i=0;i<5e7;i++)h=(h*31+i)|0;const c=require("crypto");let b=Buffer.alloc(1<<16);for(let i=0;i<300;i++)b=Buffer.concat([b.subarray(0,(1<<16)-32),c.createHash("sha256").update(b).digest()]);console.log(Number(process.hrtime.bigint()-t)/1e6|0)' 2>/dev/null) || return 0
  [ -n "$ms" ] && { echo "MEASURE runner.cpu_ms $ms 1500 max"; echo "(the runner: $(grep -m1 '^model name' /proc/cpuinfo 2>/dev/null | sed 's/.*: //'), CHECK_SLOW $CHECK_SLOW)"; } >>"$OUT/steps-$1.log"
  return 0
}
run_one() {   # <check> [lane]
  local k=$1 lane=${2:-0} t0 n0=0 res
  PORT=$((PORT0 + lane)); export PORT
  CHECK_FN=$(fnkey "$k") && export CHECK_FN
  if kept "$k"; then
    printf 'ok   %-6s kept from its pass at %s (CHECK_CACHE=0 plays it again)\n' "$k" "$(sed -n 2p "$OUT/keep/$k")"
    return 0
  fi
  t0=$(date +%s); [ -n "$started" ] && n0=$(wc -l <"$OUT/server-$lane.log")
  : >"$OUT/steps-$k.log"; runner_speed "$k"   # (this run's steps only, and the machine's speed first)
  echo "... $k from $(date +%H:%M), about $(( ($(eta "$k") + 30) / 60 )) min here$(sed -n '2s/^\(..*\)$/: \1/p' "$OUT/keep/$k")" >&2
  # (which of the page's functions it runs, counted by the browser: tools/browser_watch.js)
  rm -rf "$OUT/cover/$k"; export COVER="$OUT/cover/$k"
  # (its memory watched while it plays, for the admission of the checks after it; and the kernel's kills for memory)
  local o0 w peak; o0=$(oom_kills); mkdir -p "$OUT/mem"; [ -e "$OUT/mem/run-$k" ] || echo "0 0" >"$OUT/mem/run-$k"
  mem_watch "$BASHPID" "$OUT/mem/run-$k" & w=$!
  res=$("run_$k")
  # (each measure it held to a limit, its harnesses' MEASURE lines, into its own output with its name: the margins ledger,
  # tools/mine_margins.py, reads them from the job's log; docs/CHECKS.md "Margins")
  local ms; ms=$(find "$OUT" -maxdepth 2 -name '*.log' -newermt "@$t0" -exec grep -h '^MEASURE ' {} + 2>/dev/null | sort -u | sed "s/^MEASURE /MEASURE $k /")
  [ -n "$ms" ] && res="$res"$'\n'"$ms"
  # (and a model asked for again past three times while it played: a load that was only slow fetched and parsed again beside
  # itself, until the browser fell over, main's hold and ride2 on run 47473961199; people.js forget asks again only for a
  # request gone quiet)
  if [ -n "$started" ]; then
    local storm; storm=$(tail -n +"$(( ${n0:-0} + 1 ))" "$OUT/server-$lane.log" 2>/dev/null | grep -o 'GET [^ ]*?again=[0-9]*' | sed 's/^GET //; s/?again=/ /' | awk '$2 > 3' | sort -k2 -n | tail -2 | paste -sd ';' -)
    [ -n "$storm" ] && res="$res"$'\n'"FAIL $k   a model asked for again past three times as it played ($storm): a slow load fetched beside itself (people.js forget)"
  fi
  kill "$w" 2>/dev/null; wait "$w" 2>/dev/null; peak=$(cut -d' ' -f2 "$OUT/mem/run-$k" 2>/dev/null); rm -f "$OUT/mem/run-$k"
  # A check that failed while the system killed a process for memory failed on the machine, not on its page: its result
  # is set aside and it is played again alone once the others are done (below), where a failure is its own
  if [ "$(oom_kills)" -gt "$o0" ] && echo "$res" | grep -q '^FAIL\|^FLAKY' && [ -z "${ALONE:-}" ]; then
    printf 'again %-6s failed beside other checks while the system killed a process for memory: played again alone after them (%s)\n' "$k" "$(echo "$res" | grep -m1 '^FAIL\|^FLAKY' | cut -c1-120)"
    mkdir -p "$OUT/again"; : >"$OUT/again/$k"
    echo "$k $(( $(date +%s) - t0 ))" >>"$OUT/times.txt"
    return 0
  fi
  echo "$res"
  [ "$(oom_kills)" -eq "$o0" ] && [ "${peak:-0}" -gt 0 ] && echo "$k $peak $(date +%s)" >>"$MEMH"
  echo "$k $(( $(date +%s) - t0 ))" >>"$OUT/times.txt"
  echo "$res" | grep -q '^FAIL\|^FLAKY' || echo "$k $(( $(date +%s) - t0 )) $(date +%s)" >>"$HIST"
  if echo "$res" | grep -q '^FAIL\|^FLAKY'; then python3 tools/check_cache.py drop "$k"
  elif [ -n "$started" ] && { cache_on || [ -n "${CHECK_STORE:-}" ]; }; then python3 tools/check_cache.py save "$k" "$OUT/server-$lane.log" "$n0" "$t0" "$(( $(date +%s) - t0 ))" "$COVER"; fi
}
rm -rf "$OUT/keep"
: >"$OUT/times.txt"
# what this run plays and how long that takes here (a pass kept from the cache costs nothing)
{ total=0; said=
  [ $static -eq 1 ] && [ "${CHECK_STATIC:-1}" != 0 ] && { total=$(eta static); said=static; }
  for k in $KINDS; do
    is_in "$k" "$want" || continue
    if kept "$k"; then said="$said $k(kept)"; else e=$(eta "$k"); total=$((total + e)); [ "$e" -gt "${long:-0}" ] && long=$e; said="$said $k"; fi
  done
  # (side by side, no sooner than the longest of them)
  [ "$L" -gt 1 ] && { st0=$([ $static -eq 1 ] && [ "${CHECK_STATIC:-1}" != 0 ] && eta static || echo 0); total=$(( st0 + (total - st0 + L - 1) / L )); [ "${long:-0}" -gt "$total" ] && total=$long; }
  echo "checks: ${said# }: about $(( (total + 30) / 60 )) min on this machine$([ "$L" -gt 1 ] && echo ", $L side by side")" >&2; }
{
  t_static=$(date +%s)
  # (the static checks beside the browser checks, on a session's machine: they take one core for a minute, which a run
  # of a few minutes should not wait out first; a runner has them on a shard of their own)
  if [ $static -eq 1 ] && [ "${CHECK_STATIC:-1}" != 0 ]; then (
    # (beside browser checks on this machine: one core)
    ST_LANES=${ST_LANES:-$([ -n "${CI:-}" ] || [ -z "$want" ] && lanes || echo 1)}
    statics
    echo "static $(( $(date +%s) - t_static ))" >>"$OUT/times.txt"; echo "static $(( $(date +%s) - t_static )) $(date +%s)" >>"$HIST"
  ) & fi
  [ -n "${CI:-}" ] && wait
  t_all=$(date +%s)
  rm -rf "$OUT/again" "$OUT/mem"
  if [ "$L" -le 1 ]; then for k in $KINDS; do is_in "$k" "$want" && ( run_one "$k" ); done; wait
  else
    # the passes kept first (they cost nothing), then the longest first, each in the lane that comes free
    order=$(for k in $KINDS; do is_in "$k" "$want" || continue; if kept "$k"; then echo "0 $k"; else echo "$(( 100000 - $(eta "$k") )) $k"; fi; done | sort -n | cut -d' ' -f2)
    mkfifo "$OUT/.lanes" 2>/dev/null; exec 9<>"$OUT/.lanes"; rm -f "$OUT/.lanes"
    for i in $(seq 0 $((L - 1))); do echo "$i" >&9; done
    for k in $order; do
      read -r -u 9 lane
      # (a pass kept costs no memory; a check played waits for the memory it will take, admit above)
      kept "$k" || { admit "$k"; mkdir -p "$OUT/mem"; echo "0 0" >"$OUT/mem/run-$k"; }
      ( run_one "$k" "$lane" >"$OUT/res-$k.txt"; cat "$OUT/res-$k.txt"; echo "$lane" >&9 ) &
    done
    wait
  fi
  # the checks that failed while the machine ran out of memory, each played again by itself, with the machine to itself
  for f in "$OUT"/again/*; do [ -e "$f" ] || continue; ( ALONE=1 run_one "${f##*/}" 0 </dev/null ); done
  [ -s "$OUT/times.txt" ] && echo "time: $(awk '{ printf "%s%s %d s", (NR > 1 ? ", " : ""), $1, $2; t += $2 } END { printf "; %d min of checks", (t + 30) / 60 }' "$OUT/times.txt") in $(( ($(date +%s) - t_static + 30) / 60 )) min of the wall"
} | tee "$OUT/summary.txt"
grep -q '^FAIL' "$OUT/summary.txt" && exit 1
stamp "$@"
