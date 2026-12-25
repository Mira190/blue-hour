# Lessons

The playbook's ledger (docs/LEARNING.md, "The playbook"). AGENTS.md says what to do; this says why, item by item: each
lesson has an id, the cause it came from, where it bit, and what enforces it now. Lessons are kept the way ACE keeps a
playbook (arXiv 2510.04618): by small deltas, never by rewriting the whole, and never shortened at the cost of the
failure mode. Whole rewrites collapse a playbook, and short summaries drop exactly the failure modes that made a lesson
worth having.

**Updating it.** Each change to this file is a delta of one of four kinds, in the commit that warrants it:
- *add* a lesson, with the next free id: free on every branch in flight too, not only here (static `lessons`,
  `tools/lesson_check.py`, fails on two lessons under one id);
- *bite* an existing one: add a commit or issue to its "bit";
- *enforce* one: name the check that now holds it, and run its counterexample in `tools/mutants/`;
- *retire* one: say why it no longer applies, and keep the entry.

Ids are never reused. A lesson whose "enforced by" is a static check of `tools/check.sh` is held by the machine; AGENTS.md
then keeps one line pointing to it. A lesson held by a browser check is held only on the runners and only where the
router plays that check. A lesson held by nothing but prose is still owed a check.

Bit: commits are this repository's (its history starts at the split, 6b4f8a58, 5 December 2026); earlier bites are
named by issue, or by "the owner's iPhone" where the report is all we have.

### L01 A comment's aside in the middle of a line comments out the code after it
- **Cause:** scripted exact-string replacements put a `// ...` aside in the middle of a line; everything after it on
  that line became a comment.
- **Bit:** the game's script, five times before the split.
- **Enforced by:** static `midline` (`tools/midline_comment.py`). Counterexample: `static.midline`.

### L29 A counterexample whose setup crashes passes for the check failing
- **Cause:** a counterexample with a run of its own (a copy of the data made, then the check run on it) failed on its
  own setup, a missing import, and `tools/check_mutants.py` took the exit for the check's failure.
- **Bit:** `static.ground_bump`, 11 December 2026, while it was written.
- **Enforced by:** `tools/check_mutants.py --listed`: a static counterexample with a run must name the failure it
  expects (`expect`), and is live only when its output shows it.

### L30 A shell script runs as bash reads it, so a syntax error waits for its line
- **Cause:** a quote left open at the end of a line in `tools/check.sh`. Bash runs a script while it reads it: the
  session's run went on to send the checks to the runners, and every browser shard failed at the file's end ("unexpected
  end of file"); no check parsed the scripts.
- **Bit:** branch close-holes, 11 December 2026 (mem, story1, ride1 and the rest, all on that line).
- **Enforced by:** static `shell` (`bash -n` on every script of tools/). Counterexample: `static.shell`.

### L31 A grid of whole steps stops short of its end, and what is laid to the end hangs past it
- **Cause:** `np.arange(a, b + 0.01, step)` ends at the last whole step under b. The JR viaduct (156 m in 2.5 m steps)
  ended its deck, ballast and rails 1 m short of where its sleepers, laid to its end, went on; the station hoarding's
  ledgers (every 2 m) stopped up to 2 m under the standards' tops, where the lamps' arms start.
- **Bit:** found by `float` once it judged surfaces (11 December 2026), with two more of its clusters: billboard
  catwalk rails with no posts, and shop signs hung where the building's wall starts over them or ends inside them
  (8 signs, in Sangenjaya and at 346, -888).
- **Enforced by:** static `float` (`tools/float_check.py`, its KNOWN list empty); `cities/shibuya/scramble.py` `span()`
  ends a grid at its end, `cities/shibuya/city.py` `backed()` hangs a sign only on a wall behind it.

### L32 A generator that tries a cheaper rule than the check leaves the gap between the two
- **Cause:** the crowd's lines were cut where a line, 0.1 m wide, touched a wall, tried every 1.5 m, against the
  landmark under the middle only, and kept rounded after the try; the walkers they carry are 0.35 m wide and walk by every
  cell they reach. The free game's check allowed the difference as known (three points; six were there). The same shape
  is in the roads' cut (0.5 m against a car's 0.85) and the channels' banks (read 3 to 8 m out and smoothed over 80 m,
  checked 1.5 to 5 m out).
- **Bit:** issue 496's allowance, worked down 11 December 2026 (`tools/hero_barred.js`).
- **Enforced by:** `ride2` runs `tools/hero_barred.js`, every hero level with none (counterexample `ride.barred`); the
  free game's step holds none too. A generator asks the predicate the check asks, at the radius the body has.

### L33 A tool that uses whatever server answers on 8800 can bake another clone's page
- **Cause:** `tools/bake_setup.js` baked from the server on PORT (8800) if one answered. In a second worktree that was
  the first clone's server, so `setup.bin` held another branch's set-up (75 deck runs where the branch's page computed
  76). Nothing local said so; mem's `--compare` on the runners found it.
- **Bit:** inland-smooth, 11 December 2026 (a session with two clones at once).
- **Enforced by:** `tools/bake_setup.js` compares the server's `game.js`, packs and `scene.bin` with its own clone's
  before it uses it, and serves its own otherwise. Any other harness that takes "the server on 8800" serves whatever
  clone started it: with two clones, give each its own PORT.

### L02 A batch of scripted edits lands whole, or is seen to fail
- **Cause:** one script asserted every anchor. One anchor was wrong (typed from memory, made stale by an earlier edit in
  the same batch, or a pair that changed nothing), so the script stopped before writing anything. The commands chained
  after it ran anyway, against the old file, and the still that followed "passed" on code that had never changed.
- **Bit:** several sessions, November 2026.
- **Enforced by:** the tool that makes a batch (`tools/edit_batch.py`: every anchor of every file found once, and changing
  something, before any file is written; exit 1 and the anchor named otherwise), whose promise static `edit_batch` holds
  (21 December 2026; counterexample `static.edit_batch`), and `tools/check_mutants.py`, which refuses an anchor not found
  exactly once. That a session uses the tool, and not a script of its own, is practice.

### L03 Every sound is made on the audio thread on a phone
- **Cause:** iOS plays Web Audio in blocks of 2.7 ms. Anything a sound waits on from another thread (an AudioWorklet, a
  ScriptProcessorNode, a second AudioContext, a media element brought into the context, a long convolution) is starved
  by a busy page, and heard as crackle.
- **Bit:** the owner's iPhone, twice: the Stop's AudioWorklet, then the reverbs' long convolutions.
- **Enforced by:** static `audio_thread` (`tools/audio_thread_check.py`) and the `audio` target. Counterexamples:
  `static.audio_thread`, `audio.hold`. Since 21 December 2026 the rule covers a score rendered in the page
  (OfflineAudioContext: `static.audio_offline`) and is held at the commit.

### L04 On an iPhone a late render is noise, not a click
- **Cause:** the page's audio thread and the output are a ring apart, in two processes, with one 2.7 ms block in hand.
  iOS 27 plays the output's stale buffer for a block that came late (WebKit bug 320149), so a lighter graph does not
  fix it: what loads, compiles or uploads under a sound does. `snd_stall` and `snd_xrun` read zero through an opening
  the owner heard break; only the probe (`snd_lag`) reads it.
- **Bit:** the owner's iPhone, the third time on the opening (issue 166).
- **Enforced by:** the `audio` target (`tools/opening_audio.js`), on the runners. Before the push, where a file that sounds
  changed, the seven checks of a phone's sound that need no map (`tools/check.sh` SOUND_JS: the probe, the guard, a stalled
  element, shed sounds, the graph, the reverbs, the tunes' levels); at the commit, who may let the context run (L53). No
  machine here is an iPhone, and the issue stays open until the owner has heard it.

### L05 A pose laid over an animation is taken off before the next frame
- **Cause:** a bone turned after the mixer had posed it, in a clip that does not key that bone (or a frame with no
  time in it: a stopped world, a paused game), was turned again on top of itself every frame and wound round.
- **Bit:** an old woman's back; the guide dog's head, turned to look at you.
- **Enforced by:** static `poseover` (`tools/pose_over_check.py`, 21 December 2026): every turn laid on a bone in web/ is
  listed with the line that puts the pose back, and one not listed, or whose line has gone, fails. Counterexamples
  `static.poseover`, `static.poseover_new`. It reads the source: that the pose does come back is still seen in five seconds
  of stills with time held.

### L06 The walking grid is not the picture
- **Cause:** `nav.floorAt` answers from the walk's own solids, which are simpler than what is drawn. Round Hachiko's
  bed they are one raised block a metre wider than the stone, so a seated man sat in the air, while a check that asked
  the same grid passed.
- **Bit:** the owner's still (issue 171).
- **Enforced by:** `tools/drawn_seat.js` (a ray down through the drawn meshes), in the story's and the walk's plays.

### L07 A second camera is not the screen's, and a picture that is kept keeps what was wrong in it
- **Cause:** three.js gives a cube camera a field of view of −90. The guide's whiskers took their width from
  `projectionMatrix[1][1]`, were thrown over a third of the cube's sky at the half float's ceiling, and the roof's
  glass mirrored it, black. The harness left the cube's draws out of the frames it skips, so no check saw it.
- **Bit:** the owner's M3, after a play from the title (issue 203).
- **Enforced by:** `tools/story_play.js` (reads the cube back; the roof with and without the glass); static `pmrem`
  for the PMREM half; and static `camsign` (`tools/camera_sign_check.py`, 21 December 2026, counterexample
  `static.camsign`): a size worked from the projection takes its absolute value. It found three that did not, the rain, the
  snow and the lightning (weather.js), and they do now.

### L08 A check is evidence only while it can still fail
- **Cause:** `car_rail`'s drives never reached the rail: the kerb held them short, and the walls' world holds the rails
  as well as the fence. Its switch, the fence off, let nothing through, so it passed with the rails' push removed.
- **Bit:** `car_rail`, from 9 December 2026 (docs/CHECKS.md, "The ride's long poles"), until 10 December.
- **Enforced by:** static `mutants` (`tools/check_mutants.py --listed`: a counterexample for every check) and
  `.github/workflows/mutants.yml` (runs them).
- **What the live check then found (11 December):** from the pavement a car took a rail's lower bar into its bonnet at
  0.40 m: `nav.pushFence` pushed a body only from a walker's knee (0.4 m) up. A car's body now starts at its underside
  (`cars.js` BODY_LOW, 0.15 m); car_rail 125 drives, none through.
- **And its opposite:** a check that takes one of two right answers fails on the other, at the one place that gives it. `ride_pass` asked
  whether a driver slowed for you beside its nose, by the speed it may pass at; where the lane bends towards you the driver stands and
  waits for you, and has no such speed (ride1 on main, 23 December 2026). Eight seeds showed nothing; the same question put every 0.3 s
  along the rest of the ride found the place at once. Before writing a check, list every right answer the rule can give.

### L09 A check whose input can be absent passes on nothing
- **Cause:** static `budget` checks only the plays kept in this clone (`.git/oe-budget`). A fresh clone or a runner has
  none, and it passed with "0 kept plays" whatever the budgets said.
- **Bit:** found by its counterexample, 10 December 2026.
- **Enforced by:** static `budget` now also checks every beat's last recorded reading on every tier against its budget
  (`tools/beat_budget.py recorded`), which every clone has (11 December). Counterexample: `static.budget`.
- **Bit again, the same class:** `ground` read which roads lie on the ground from the ground as it is now, so a bump
  under a road took the road out of what it measured, and its limits were map-wide shares with room for a 2 m bump
  (two creases). It now reads the settled record and holds the map to the counts its grading recorded
  (`pipeline/street_ground.py --record-even`). `float` held a piece by any box near it: a tree's canopy held Hachiko's
  plinth 2 m in the air; contact is now judged on the surfaces. Counterexamples: `static.ground_bump`,
  `static.float_hachiko`. The surface test found the platform number signs at JR Shibuya hanging a metre under the
  ceiling with nothing up to it (fixed in `cities/shibuya/jr_platform.py`), and five clusters more, named in
  `tools/float_check.py` KNOWN until each is looked at.

### L10 Long work is a job, never a child of the shell tool
- **Cause:** the shell tool stops what it started, and everything under it: at 10 minutes in the foreground, 30 to 60
  in the background, and at a worker's restart. Each stopped check started again from the beginning, and the browsers
  it left behind slowed the next run's clock.
- **Bit:** 20 commands stopped at that limit and 7 at worker restarts, 18 to 21 November 2026 (92 commands spent
  killing strays).
- **Enforced by:** `tools/check.sh` making itself a job (`tools/job.sh`), which refuses to start a second run.

### L11 One browser at a time
- **Cause:** a software-rendered page takes two to three of four cores. The story's clock runs on frames, so a
  slower frame means a slower clock, and a check sharing the cores with two films ran 66 minutes, not 25, and failed
  stuck.
- **Bit:** November 2026 (docs/CHECKS.md, "A run is a job").
- **Enforced by:** `tools/job.sh` (it refuses a second job and names a browser no job started).

### L12 A harness answers in the dialogue box through tools/answer.js
- **Cause:** a tap typed straight at `#gd-choices` came inside hud.js's 350 ms guard and was dropped.
- **Bit:** main's walk2 (Nagi, then Saki).
- **Enforced by:** static `answers`. Counterexample: `static.answers`.

### L13 No harness judges a line by what the box has typed of it
- **Cause:** a line read while it was still being typed out.
- **Enforced by:** static `typed`.

### L14 A harness that takes a car of the traffic asks the prompt which car it offers
- **Cause:** the car in the next lane was taken for the taxi.
- **Bit:** main's walk4.
- **Enforced by:** static `take`.

### L15 A warm-up waited on is given up on the wall's clock, not the world's
- **Cause:** a hailer was dropped while still warming up, because the world's clock had run on.
- **Bit:** main's walk4.
- **Enforced by:** static `warmclk`. It prints nothing when it passes.

### L16 No part's option is given twice in one `.create()`
- **Cause:** the second key replaces the first: the night shift's clock was replaced by the ramen rush's minutes.
- **Enforced by:** static `dupkeys`.

### L17 A ride looks for the guard rails every half rail cell, or closer
- **Cause:** a rail's end fell between two looks, across the door's way out.
- **Bit:** ride2.
- **Enforced by:** static `rail_step`.

### L18 A harness's still is taken once the renderer has drawn what it set
- **Cause:** a still copied the canvas before the frame it had set up was drawn.
- **Enforced by:** static `stills` (`tools/drawn_still.js`).

### L19 A shader that takes an object's frame from instanceMatrix takes it from batchingMatrix too
- **Enforced by:** static `batchframe`.

### L20 The first minute's films are held long enough to take in
- **Bit:** issue 229.
- **Enforced by:** static `films` (`tools/film_length.py`).

### L21 No other game is named in the repository
- **Cause:** the owner's rule (December 2026): a reference is described by its design, in our own words.
- **Bit:** issues 293 and 300.
- **Enforced by:** static `titles` (`tools/game_titles.py`).

### L22 Every player-facing word is in three languages, and no word is under 14 px in Chinese or Japanese
- **Enforced by:** static `i18n`, `i18ntext`, `cjkfloor` and `type_floor`.

### L23 A new script under web/ has its part in contracts/parts.json
- **Cause:** a name asked of a part that does not offer it fails only at run time, on the path that asks.
- **Enforced by:** static `seams` (`tools/seams.py`; docs/SEAMS.md).

### L24 A pack, a split model part or a cut district is never edited by hand: it is made again
- **Cause:** stale packs, and hand-merged `.bin` files.
- **Enforced by:** static `pack`, `pack_decode`, `parts` and `meshopt`.

### L25 Everything built reads one ground, and the buildings are a fixed point of their passes
- **Cause:** generators that sampled the ground for themselves left walls, fences and rails standing off it, or sunk
  into it (issue 163).
- **Enforced by:** static `levels`, `passes`, `heroground` and `herosolid`.

### L26 A road piece is as wide as the survey has its carriageway
- **Cause:** widths taken from a table by class (issue 196).
- **Enforced by:** static `roadwidth`, `buslines` and `roadground`.

### L27 Our own machines are not players
- **Cause:** pages served on localhost, on a software renderer, reported to the players' telemetry. Over the 30 days to
  10 December 2026 they sent 19,652 of 28,225 events and 1,297 of about 1,425 "visitors", including 2,156 lost WebGL
  contexts. They came from other machines running an older build: main's own page sends nothing from localhost (checked
  10 December).
- **Cause, found 11 December:** `?telemetry=debug` logged each batch and then sent it to the project's endpoint all the
  same, and `tools/lost_check.js` (the `mem` target, which loses the WebGL context on purpose) and
  `tools/engine_frames.js` open the page with it: the 2,486 lost contexts were theirs.
- **Enforced by:** `web/telemetry.js` sends to the project's endpoint from a published page a person opened only (never
  localhost, an automated browser or debug), held by static `telemetry_local` (`tools/telemetry_local_unit.js`, which
  fails on main as it was with 4 batches from each debug page); `tools/players.py` still counts the published hosts
  only, for what older builds elsewhere send.

### L28 A spread over a large array overflows the stack
- **Cause:** `Math.max(...list)` over a list as long as a big fault's cells threw a RangeError, and the check's own
  FAIL report was lost (it still exited 1).
- **Bit:** `tools/hero_ground.mjs`, under its counterexample at terrain scale 0.105 (10 December 2026).
- **Enforced by:** static `spread` (`tools/spread_check.py`): 145 spreads in tools/ rewritten as
  `Array.from(list).reduce(...)` (11 December); the page's own 80 are over a polygon's corners or a junction's arms, named
  by the check and not failed. Counterexample: `static.spread`.

### L34 A rule settled in seconds here, failed on the runners after an hour
- **Cause:** `tools/check.sh` sends every target to the runners, the static checks with them, and a run waits for
  runners behind main's and other branches' runs. A probe added to a target's run but left out of that part's harness
  list in `tools/check_cache.py` (the list a long line holds for every part, where a merge's resolution took one side
  and the entry was lost) failed static `reach` only there, a run lost each time to what `tools/reach_unit.py` says in
  six seconds.
- **Bit:** twice on 12 December 2026: `hero_barred.js` under ride2 (known-lists, after a merge of main), and
  `ride_pass.js` under ride1 (ride-pass, put under `ride` alone).
- **Bit again:** in the ledger of 21 December 2026, `static` failed on the runners 108 times, over 65 causes. Only the
  four rules named here had been moved before the push; of the other hundred and more, each was still heard from a runner.
- **Enforced by:** `tools/check.sh` plays every static rule before it pushes, in lanes, and does not push on a failure
  (`preflight`; `tools/check.sh --preflight` alone, `CHECK_PREFLIGHT=0` past it); the ones of a second or two are played at
  the commit (`tools/hooks/pre-commit`, `tools/check.sh --quick`). A new static check is before the push without being
  put on a list. Counterexample: `static.preflight`.

### L35 A merge of FETCH_HEAD after another fetch merges what the last fetch wrote there
- **Cause:** `git fetch origin <branch>` then `git fetch origin`: the second rewrote FETCH_HEAD, and `git merge
  FETCH_HEAD` merged nothing new into main. It was seen only because the log did not move.
- **Bit:** the coordinator's landing of fare-again, 12 December 2026, caught before the push.
- **Enforced by:** practice: merge a named ref (`origin/<branch>` or a commit), never FETCH_HEAD after another fetch, and
  see the merge commit in `git log -1` before pushing.

### L36 A measure that passes a hair inside its limit is a red waiting, and a pass says nothing of it
- **Cause:** the checks report a verdict; a value at 109 of 110 passes as well as one at 50, and the ledger of failures
  sees it only when it crosses. The guide's held-off way (111 of 110), a phone's title (61.8 of 60) and a roll's contrast
  (4.1 against 4.5) each turned main red on 12 December 2026 after passing just inside the runs before.
- **Bit:** guide4, mem and the roll, 12 December 2026.
- **Enforced by:** the margins ledger (docs/CHECKS.md "Margins"): checks print `MEASURE` lines (`tools/measure.js`),
  `tools/mine_margins.py` keeps their history from main's runs and flags a measure within 5% of its limit or on both sides
  of it, with the merge that ate the room; static `margins` holds the alarm's rules. Counterexample: `static.margins`.

### L37 A verdict that does not say what it judged is taken for more than it judged
- **Cause:** the runners' stored result for a commit said `result: success` and listed the targets its run played, and
  `tools/check.sh` read only the first line: a run that planned `static` alone (a branch pushed before its
  `tools/check.sh`, everything since its last pass main's) was taken as a pass of `hold`, which the session's own routing
  wanted.
- **Bit:** crowd-colour-occluders at 99cdaebd, 12 December 2026 (found by the first-minute session).
- **Enforced by:** the result names the pass it built on (`since:`), and `tools/check.sh` accepts it only for the targets
  it or the passes behind it played (`tools/remote_cover.py`, static `cover`). Counterexample: `static.cover`.

### L38 A check that waits for traffic to make its case tests nothing when the traffic does not come
- **Cause:** `tools/box_full.js` held a short piece's far light red and judged the cars that happened to choose that
  piece. On main's traffic 800's and 803's pieces saw one car or none in 150 s, so a run with nobody let in passed, and
  its counterexample (the room check taken away) passed with it. L37's family, a verdict that does not say what it
  judged, but here the case itself was left to chance.
- **Bit:** the counterexample `roads.box_full` passed on main in December 2026. Once the cases were made, the check
  found a real fault at 803 that had been there all along (docs/ROADS.md, the fourth of `room()`'s faults).
- **Enforced by:** the check makes its case: while a case runs, `JN.choose` sends the cars at the junction, and at the
  junctions three deep before it, onto the piece. It reports a piece it could not judge, and fails below `MIN_JUDGED`
  pieces judged with a car come onto them (the floor). Counterexample: `roads.box_full`, expecting the failing junction's
  line itself.

### L39 A faster start shows the races a slow one hid
- **Cause:** a harness acted on the page at a moment that the page's own timers and waits decide. A warm-up a few seconds
  shorter (warm-cut's vendored three: a program's logs read only when it fails to link) moved those moments, and three
  browser checks failed. On the same harness, main passed, warm-cut failed, and warm-cut with only its three put back passed
  (13 December 2026). Neither the speed-up nor the page was at fault:
  - `flat` (`tools/furnish_play.js`): the walk's first-visit call from the office (`game.js` walkIntro, on a timer of its
    own after the crane down) opened over the lamp step, and nothing was offered while its dialogue was up;
  - `walk2` (`tools/ux_flow.js`, touch): the case taken up waits for its level behind the way in's veil (`game.js`
    holdForLevel, up to 6 s). The harness tapped the pause button under the veil, and the veil took the tap. No ready
    flag or listener was late; the press was made where no hand could make it;
  - `mem` (`tools/frame_gl.js`): a whole model let in in the same frame as other new programs, 7 against a cap of 6;
    late-models (a held model's parts drawn ahead through a 1x1 scissor) keeps it at 5.
- **The class:** a harness that moves on a fixed sleep or a layout test, while the page can still put something in
  between: a first-visit event on a timer, a veil, a dialogue, a film.
- **Enforced by:**
  - static `walk_intro` (`tools/walk_intro_check.py`, counterexample `static.walk_intro`): a harness that sets out on the
    walk marks the call heard (`bh-walk-intro`, as `bh-onboard` marks the tour seen) or says it plays it
    (`walk-intro: played`). 18 were given the mark; 6 play a first visit's way in; 20 had it already;
  - `tools/ux_flow.js`'s press waits until the thing pressed is on top at the point pressed (`elementFromPoint`).
    Counterexample `walk.pause_two`: a menu button that opens on its second press.
- **The same pattern, held since:** the harnesses that pressed at an element's box without asking whether it was on top
  press through one module now (L40). None of the sixteen named here is left; what still presses outside it is a tap that
  is not at an element (a tap anywhere on the title, load_score's and title_menu's tap at the screen's middle) or one a
  check judges itself (story_play's taps), each saying so on its line.

### L40 A harness presses through one module, once the thing pressed is on top where it is pressed
- **Cause:** L39's veil over ux_flow's pause was one case of a pattern: a harness pressed at an element's box the moment
  it was laid out, under whatever the page had put over it (a veil, a film's plate, a dialogue), and the press went to
  that instead.
- **Bit:** sixteen harnesses named in L39 (answer, dialogue_check, first_minute, flight_cost, frame_idle, furnish_play,
  load_probe, load_score, map_shot, seek_play, talk_end_probe, telemetry_story_check, title_inplace, title_menu,
  travel_shot, walk_review), and eighteen more a scan found (the walk's rooms: the prompt's action and the bar's buttons
  in bar_play, sitdown_play, stage_play, pastime_play, locals_play, walk_line, purse_play, shift_play; and radio_check,
  title_who, opening_audio, ux_flow, walk_play), 13 December 2026.
- **Enforced by:** one module, `tools/press.js` (`press`: the element on top at its middle or at a point of it, waited
  for, then tapped or clicked; `pressAt`: a point of the 3D scene or the map once the canvas is on top there; a failure
  names what lies on top). Static `press` (`tools/press_check.py`, counterexample `static.press`) fails a raw press at an
  element's box outside it; a raw press that is not at an element says why on its line (`// press: ...`): a tap anywhere
  on the title, a drag across the scene, and story_play's own judged taps, where a tap not on top is that check's
  failure. Static `prompt_tap` reads presses through the module too.
- **Again, 24 December 2026:** on top where it is pressed was asked, and then the press was made at that place, some
  tenths of a second later. In between a talk's last line ended and its answers came up: the tap meant for the words came down on
  *The roll and the file*, and the story stood under the roll (main's storyp, run 51468948155, on a change that had no part in it; made
  to happen at will by a tap 0.7 s late). It had been met twice before in the same step and mended there, once by pressing the roll's close
  again and once by marking the answer. A press is now aimed at the thing: the page keeps what was looked at, and takes back a press that
  comes down late on something else (`__aimAt`, tools/press.js). One made within 0.3 s is let through, as a hand's would be: the game has
  to stand that.
- **Enforced by:** `tools/press_aim.js`, first thing in `storyp`; counterexample `storyp.press_place`.

### L41 A wrapper of a shared hook takes it from the one before
- **Cause:** three.js's `Material.prototype.onBeforeCompile` is one property. glcare.js's guard made it an accessor that fits
  each program to the GPU's texture units (it keeps each material's own function, and hands three.js a wrapper that takes
  away what a 16-unit GPU cannot link). lens.js, to see thin things near the lens past, made it an accessor of its own and
  kept the materials' functions itself; glcare.js, finding an accessor where it looked for a function, gave up. Either
  way round the fitting was gone: on a 16-unit GPU (Apple's, most phones') programs of 21 samplers fail to link.
- **Bit:** gl on main at 023cd1a1 (train-3, December 2026): `sampler_probe` "NOT LINKED, 21 samplers", `gl_error_probe`
  "failed 5". The A/B: fd552a3a passes; 023cd1a1 fails; 023cd1a1 with the vendored three of fd552a3a fails as well.
  gl plays only on main's full tier, and no branch's run had played it.
- **Enforced by:** each wrapper is laid over the one below it (lens.js reads the accessor already there and hands a material's
  function down to it; glcare.js fits around an accessor's function when it finds one), static `obc_compose`
  (`tools/obc_compose_check.py`, counterexample `static.obc_compose`), and gl played on a branch when a change adds or
  takes away a sampler, defines that property, or touches three.js as vendored or glcare.js (`tools/check.sh`'s router).

### L42 A harness that waits for the world on the wall's clock gives up before a slow machine's world gets there
- **Cause:** a harness stepped the game (`g.frame(dt)`) until something happened in it (a walk come to rest, a talk ended,
  the crossing's walk lit, a car arrived) and gave up after so many seconds of the wall. A runner about three times slower
  than a session's machine plays the same seconds of the world in three times the wall's, and gave up first: the check
  failed on nothing, and passed again on the next run.
- **Bit:** commissions_play's walk (the lens turned on a red crossing 324 times), bar_play's and shift_play's doors, purse_play's
  rest (the empty offer at a door, ride3 and walk4 on train-3, December 2026); the same wait in sitdown_play, stage_play and
  pastime_play, eighteen more waits of locals_play, walk_play, secrets_play and others; and the waits that watch the world without
  stepping it, for the walk's arrival or a shot to end: furnish_play read the room's button under the arrival (flat on a phone),
  and fourteen more (story_play's lift shot, home_play, the stills' harnesses). The other way about on 22 December 2026:
  secrets_play stepped the world (`g.frame`) and read at once what only a drawn frame does, the notebook's page for the river.
  And a picture asked for plainly on a page that draws one frame in twenty (`tools/draw_skip.js`): SKY GATE's hall judged from the
  frame before it came, walk2 on a phone now and then; every `page.screenshot()` there is whole by itself now (`mem.still_stale`).
- **Enforced by:** static `world_clock` (`tools/world_clock_check.py`): a waitForFunction or a loop bounded by the wall that
  steps the world, or watches it (`.arriving()`, `cine.active`), must be bounded in the world's seconds too (`tools/world_wait.js`: `worldWait`, `worldFor`, the game's
  clock and what the harness stepped), the wall only a guard against a world that stopped. A wait for loading is the wall's,
  rightly, and says so (`wall-clock:` and the reason). A wait that ends unmet says the world's time and the wall's, and what
  the world was still doing. Counterexamples: `static.world_clock`, `static.world_clock_watch`.
- **A second clock:** what only the page's own loop plays (game.js `frame(now)`: the pastimes, a site built or let go, a
  machine's can, a room handed back; the finds, the stray, the secrets) does not move with `__game.frame(dt)`, which steps
  the world and the camera alone. A wait for it counted in the harness's steps and sleeps (300 steps of 0.05 s, 150 ms
  apart) was the wall's in a world's dress: the page's frames each move it 0.05 s at most, and a slow runner's desktop drew
  too few of them before the count ran out. purse_play's can was still falling ("the machine is at drop", train-5's ride3)
  and bar_play's door was not let go walking away (a phone, train-4's ride3), December 2026; 33 more such waits in
  bar_play, pastime_play, purse_play, shift_play, sitdown_play, stage_play and walk_play. They wait in the page's own
  seconds (`__game.t()`, which only that loop's frames move): `pageWait` in `tools/world_wait.js`, or `g.t() - t0 < S` in a
  loop in the page. static `world_clock` fails a loop whose condition reads one of those systems and counts the harness's
  steps or the wall's sleeps, or reads them through a helper (`R()`, the ramen's state: its bowl did not come under two
  checks side by side); a load says so (`wall-clock:`). Counterexamples: `static.world_clock_page`, `static.world_clock_helper`.
- **In one breath:** the prompt's words and buttons are written by the page's own frame too, so a task that steps the world and then
  reads them reads the frame before ("Arrange the room" not offered, flat on a phone, issue 330). static `world_clock` fails it
  (counterexample `static.world_clock_breath`); none was left on 22 December 2026.

### L43 A harness waiting for a place's offer took the walk's other offer for it
- **Cause:** purse_play stood the player before a vending machine and stepped the world until the walk offered
  "Buy a drink", 8 s of the world at most, then pressed whatever was offered. On the walk a pursuit's offer outranks every
  place's while it lasts (interact.js: the snatch's "Give chase", 10 s of the world, from 75 s into the walk), and on a
  runner the empty card's turn fell in one: the press opened nothing, and the case failed on nothing ("no button 0 on the
  bar", train-4's ride3 on a desktop, December 2026). bar_play, sitdown_play and stage_play took any offer at all, so would
  have pressed the snatch's.
- **Bit:** purse_play, shift_play, bar_play, sitdown_play, stage_play, pastime_play (four waits) and walk_play (five).
- **Enforced by:** static `offer_wait` (`tools/offer_wait_check.py`): a loop in `tools/` that steps the world until
  `currentAction()` answers asks `chase()` of what it answered, and lets a pursuit's offer pass; each waits 20 s of the world,
  past the 10 s a snatch's offer lasts. Counterexample: `static.offer_wait`.

### L44 A check that nothing runs holds nothing
- **Cause:** a harness written for a fault, passed once by hand and never put into a target of `tools/check.sh`: what it
  was written to hold was free to break again, and its name said it was held.
- **Bit:** `tools/ui_fit.js`, `tools/face_check.js` and `tools/talk_check.js`, found in two days (December 2026). A
  survey then found sixteen more harnesses that judge the page and that no target plays (`tools/unrun.json`, kind
  `unwired`).
- **Enforced by:** static `unrun` (`tools/unrun_check.py`, counterexample `static.unrun`): every harness in `tools/`
  named `*_check`, `*_play`, `*_probe`, `*_fit` or `*_unit` is reached by a target (`tools/check_cache.py`'s lists, or
  named outside a comment in `tools/check.sh` or a workflow), or is listed in `tools/unrun.json` with its kind (probe,
  manual, wiring, unwired) and why. A listed one that a target reaches fails too, so the list stays true; the unwired
  are named on every run.

### L45 A bake replaces a function's value, not its effects
- **Cause:** a step of the set-up was baked by keeping what it returned and skipping the call on a page read from the
  bake. A step that also writes into what it was handed, or into the state of the module it belongs to, left those
  writes undone there, and a compare of the baked values against the computed ones could not see it: the values were
  alike.
- **Bit:** twice in December 2026. The walking model's landmark cells (phone-title): `nav.js` landmarkCells also files
  the triangles each fine tile is built from, and a page from the bake had no wall at the Hachiko gate's card machine and
  no ceiling in the Scramble's passage (ride1 and ride3 on the runners; reverted). And the decks (bake-guard, since the
  set-up's bake began): `decks.js` plan lays every footway and road on what it crosses and writes the result into
  `G.paths` (each line's heights, its loose ends cut back, the points put in over a surface, its off-the-ground flags
  `o.d`); the bake kept the runs and pieces, so on every page read from it the people walked and the cars drove on the
  lines as mapped, under and over the decks drawn.
- **Enforced by:** `tools/bake_setup.js --compare` holds the bake to the state a page makes, not only to its values:
  the page computing the set-up and a page read from its bake each report the walking model (`nav.sig`: boxes, fine
  tiles, triangles) and the set-up's outputs (`__setupSig`: every footway and road with its flags, the walking, road
  and crowd nets laid on them, the roads' fit and lanes, the people's places), and any difference fails. Counterexamples
  `mem.bake_side` (landmarkCells baked again without its triangles) and `mem.bake_decks` (the decks' lines not put
  back). A step is baked only with every write it makes carried in the bake and put back where it was made; one that
  only fills a memo of a pure function (nav's roof and tile memos, the crowd's shut lines) needs nothing carried.

### L46 A question to GL that waits stalls the frame it is asked in
- **Cause:** the shader gate (world.js predraw) draws a part beforehand through a scissor of one pixel, and read the
  scissor box and its test back from GL around each such draw. A state read, an error, pixels or a buffer read into the
  page, a finish: each waits for the GPU process to do everything sent before it, the programs still compiling among it.
- **Bit:** SKY's roof as the helicopter came in on a phone, long tasks of 490 to 750 ms, 2.2 s of 15 in `getParameter`
  (tools/page_cost.js COST_PROFILE=roof, December 2026). Telemetry's ledger did not name it: its list of waiting calls left
  out `getParameter` and `isEnabled`.
- **Enforced by:** static `glsync` (`tools/glsync_check.py`): every such question in web/ is listed with where and why it may
  wait (start-up, a load, after a lost context, the harness's own call, a fence already passed); one not listed fails.
  In the beats, `tools/beat_count.js` counts what a drawn frame asks outside a load and `tools/beat_budget.py` allows none.
  The page asks three.js for the state it set, or reads into a buffer and asks once a fence says it is done.
  Counterexample: `static.glsync`.

### L47 A picture let go once it is sent cannot be sent again
- **Cause:** to keep a phone's memory, a texture's picture was let go once the GPU had it (a canvas shrunk to 0 x 0 or
  1 x 1, a mask's bytes dropped), each place on its own, in the texture's onUpdate. A lost context takes the GPU's copy,
  and three.js sends every texture again from its picture: a canvas of 0 x 0 is refused, INVALID_VALUE; one of 1 x 1, or
  a mask with no bytes, is sent as a blank, and nothing refuses or says it.
- **Bit:** issue 328 item 16 (December 2026): the roofs' aerial photo, let go wherever the buildings come in cells, a
  desktop's too, and sent again from 0 x 0 after a restore; the game's watch saw the flag once, the roofs lost their
  photo. The same rule had five more places, all silent: a phone's street tiles and lean-capped pictures (1 x 1), the
  water's cover mask (0 x 0), and the clip regions' and the channels' masks (no bytes). A phone's rebuild on restore
  (world.js rebuildGPU) looked for blank pictures in the materials' maps only, and these were in uniforms or not blank
  by its measure.
- **Enforced by:** one place lets a picture go: glcare.js letGo(tex, free, remake), which frees it once sent, keeps
  its size, and remakes it before a restored context's next frame (world.js restoreGPU, the frames held meanwhile);
  a picture nothing can make again is kept (hero.js's halved canvas, its source closed). Static `release`
  (tools/release_check.py, counterexample `static.release`): no texture's onUpdate and no dropped bytes outside it. And
  tools/restore_watch.js on a desktop (game_check) and a phone (glcare_phone): every call of the restored context
  traced, every picture drawn against what it was, and each one let go made again at its size; counterexamples
  `game.ctx_photo` (the photo not remade) and `mem.ctx_bitmap` (a bitmap closed once sent, nothing to remake it).

### L50 A probe on a lighter model than the one drawn measures another body
- **Cause:** a probe of where a body touches the world (its soles on a floor, a paw on the paving, a hand on a rail) was
  run on a page whose character was another build of it: a lower tier's, with fewer vertices, other ones at the edge of
  the sole. The probe passed on that body; the one the beat draws has vertices it never measured.
- **Bit:** the soles' plant (game.js plant, December 2026). `tools/plant_floor.js` passed first on a model of 370
  vertices to the feet while walk1 drew one of 762, whose toes sank 2.3 to 3.5 cm into the paving at frame 3's approach
  (budget1 on train-5's runner). The plant held the one lowest point of each foot; the heavier model's toes reach under
  it. And the guide's paws (companion.js solesOf): held by a few points of each paw, measured on a page that loaded his
  lighter tier.
- **Enforced by:** the probe is run inside the check of the page that draws the body (`tools/plant_floor.js` from
  `tools/walk_play.js`, every walk part, on the rig the page made, and it prints how many vertices of the feet it
  measured); the plant holds every sole point within SOLE_M of the lowest, so a heavier sole is held by its build, not
  by the probe's. Counterexamples `walk.plant_held`, `walk.plant_eight` and `walk.plant_low_ask`. A probe that reads a
  model loads the one the beat it judges loads, on the tier it is drawn at, or it says which it read.

### L51 A question refused, read as an answer
- **Cause:** `tools/mine_failures.py` took any failure to read a job's log for the log being gone, and kept that in its
  cache for good. When GitHub refused (a limit, an outage, a permission: which one was not recorded), every log was
  written down as gone and never asked for again.
- **Bit:** the weekly digest: 1,742 of 1,742 failed shards "log gone", though logs of 5 to 21 December could still be read,
  so the ledger named no cause at all and nobody was told. Found on 21 December 2026.
- **Enforced by:** static `mine` (`tools/mine_failures.py unit`, counterexample `static.mine`): only a 404 or a 410 is gone; a
  refusal is never cached, is counted as unread, and is said first in docs/FAILURES.md and in the digest.

### L52 A house rule held by prose is broken by the tool that has not read it
- **Cause:** who a commit is by, that it has no trailer, and that no coding tool is named were sentences in AGENTS.md,
  while the tools' own defaults say the opposite. A rule read at a session's start is forgotten at its hundredth commit.
- **Bit:** two commits on main under another author or with a trailer (97e8bbd1, c4313e61; main is not rewritten).
- **Enforced by:** static `house` (`tools/house_check.py`, counterexamples `static.house`, `static.house_trailer`), and before the
  commit exists by `tools/hooks/commit-msg`, which `tools/check.sh` sets up in a session's clone.

### L53 The context held for a load is let run by another part
- **Cause:** a phone's street holds its AudioContext (suspended) while a level or a person comes in, since a late block is
  noise (L04). `audio.js` holds it and lets it go; `music.js` `start()` also resumed whatever context it was given,
  so a tune begun during a load ended the hold.
- **Bit:** found by reading, 21 December 2026, while the rule was written; not tied to a noise the owner reported.
- **Enforced by:** static `audio_thread`: `resume()` and `suspend()` of the context are `audio.js`'s, and `music.js`'s only for
  a context it made itself. Counterexample: `static.audio_resume`.

### L54 A look that was never there is no regression, so no check says it
- **Cause:** every check of the picture compares it with something: a budget, the build before, a list of known faults. What
  the picture never had fails none of them. Each part was right by itself (a shadow map for the sun, occlusion for the
  tiers that can pay for it) and nobody asked what grounds a body when neither is there.
- **Bit:** everyone and every car on evenly lit ground after sunset, and on a phone at every hour, from the first episode to
  22 December 2026, with every check green. Found by looking at one still and asking what a photograph would have there.
- **Enforced by:** `tools/grounding_check.js` (before the push, and target `mem`; counterexamples `mem.grounding`, `mem.grounding_all`)
  for this one. For the class, practice: when a look is judged, list what light does in a photograph of the place (contact,
  bounce, reflection, haze, falloff) at each hour and on each tier, and name what draws each. A blank in that table is the find.

### L55 A list kept by hand beside what it repeats
- **Cause:** `tools/check_cache.py` listed the scripts each target runs, and `tools/check.sh` runs them. The check that compared the
  two had to work the right answer out to say that the list was wrong, and then asked a person to type it in.
- **Bit:** "runs X, not in its harness", 18 failures over seven causes (docs/FAILURES.md); where the check did not look, a target's
  Python tools (`beat_hitch.py` under `budget2`, `bc_check.py` under `astc`) were missing and a change to them kept the pass.
- **Enforced by:** the list is read off `check.sh` now (`ran_by`), so it cannot be behind; static `reach` holds the reading
  (counterexample `static.reach_sh`). The rule: a check that can work out the right answer should write it, not ask for it.

### L56 A small thing tried only inside the whole game
- **Cause:** a part drawn by one module was tried by loading the map and taking stills, five to ten minutes a try on a session's
  machine, so there were few tries and the numbers were judged by eye.
- **Bit:** most of a session's hours (docs/CHECKS.md); the grounding's floor offset would have been one still in many.
- **Enforced by:** practice, no check can see it: a new drawn part takes what it needs as arguments (`create({ scene, ... })`), reads no
  global of the game, and has a blank page that measures it in seconds before its first still in the game. Pattern:
  `tools/grounding_check.js`.

### L57 A blank page holds only what was put on it
- **Cause:** the grounding was measured on a floor of one opaque sheet, and passed. The street's paint is see-through and drawn
  after the ground, so on the zebra it covered every shadow. The page had left out the one thing that differs in the game.
- **Bit:** nobody grounded on the crossing itself, the story's own stage, with the check green. Found in the first still, 22 December 2026.
- **Enforced by:** the paint is on the check's page now (`tools/grounding_check.js`, counterexample `mem.grounding_paint`). The rule: a
  blank page carries one of each kind of thing the part meets in the game (opaque, see-through, both depths, a slope), and one
  still in the game follows it, looked at where the material changes.

### L140 A rule made for someone slow throws people when someone fast is given it
- **Cause:** whoever the crowd keeps clear of is kept clear of half a second ahead too, and one of the crowd found inside
  that room is put out of it at once (`actors.js` keepIn), the last guard after it hiding or sending away whoever is left.
  At the guide's walk that is a step; for a dog run at 7 m/s by the player it put people aside at up to 15 m/s.
- **Bit:** `web/game/dog.js`, 22 December 2026, before it was shown.
- **Enforced by:** `tools/dog_play.js` (nobody by him faster than 3.2 m/s), run by hand while the toy is behind its switch.

### L141 A route that meets nobody passes for getting through the crowd
- **Cause:** a harness ran a set path through the crossing's middle and reported no contact and no hold-up; the path lay
  where few people were, and the run passed with the steering under test taken out.
- **Bit:** `tools/dog_play.js`, 22 December 2026: 2.7 s of 30 within a metre of anybody.
- **Enforced by:** `tools/dog_play.js` runs straight at the thickest of the people near, and fails when too little of the
  run was by anybody. With the steering taken out: 1.4 s of 30 against a leg, 0.1 with it.

### L142 Stood still, by where he was and not by what he did
- **Cause:** whether the dog stood was read from how far he had come in a frame. In a crowd its legs push him aside a hand's
  breadth, and over a sixtieth of a second that is more than 1 m/s: he never stood, so he was never caught. Every film and check
  went by thirtieths, where the same push was under the limit.
- **Bit:** `web/game/dog.js`, 22 December 2026, found by the cost tool, which goes by sixtieths, before it was played.
- **Enforced by:** `CHASE=round tools/dog_cost.js` fails when the round ends without its photograph; run by hand while the toy
  is behind its switch. The rule: read a will from the will (his own pace), and play a check at a player's frame rate as well.

### L143 A lens turned by two, and nobody saw the second
- **Cause:** the dog's lens has its own way of coming round, and it was held still while somebody leapt at him. The picture went on
  turning, at 0.9 rad/s: the walk's own camera, which comes round behind whoever walks, was still at work on the same angle. Whoever
  leapt was carried out of the side of the picture, and the choice of who and the framing were blamed for it. Taken out, it
  uncovered a second fault it had been hiding: past 2.3 rad the dog's lens did not follow at all.
- **Bit:** `web/game/game.js`, 23 December 2026: seen in the angle printed every eighth of a second, not in any still.
- **Enforced by:** `ONLY=person tools/dog_hands.js` fails when fewer than nine lunges in ten are in the middle of the picture; run by
  hand. The rule: before a lens is tuned, print its angle while nothing should turn it.

### L58 A count of what the machine did, asked to be exact
- **Cause:** a check made one break in the sound and asked that exactly one was excused. The machine makes breaks of its own when
  other work runs beside the check, and the rule rightly excuses those too.
- **Bit:** the street's guard, 14 excused for 1, the street kept as it should be, and a push refused before the runners, 22 December
  2026; alone it passed three times of three.
- **Enforced by:** the check asks for one or more, and that the street was kept (`tools/snd_guard_check.js`); it had no counterexample,
  and has `audio.guard_excuse`. The rule: ask exactly only of what the check itself does, and at least of what the machine adds to.

### L59 A rule file that grows by a paragraph an incident goes wrong where nobody rereads it
- **Cause:** each incident added its whole story to AGENTS.md, though the story was in this ledger too. At 34,746 bytes
  it was read by every session and checked by none: it said that the repository had no remote and that publishing waited for the
  owner's word, while a merge into `main` had published the site for weeks. The audio, the seams and the cube's camera
  were each told twice, in different words. Some of its hard rules (never rewrite `main`) were held by nothing.
- **Bit:** found by reading it through on 22 December 2026; which mistakes it caused was not measured.
- **Enforced by:** static `lessons`: AGENTS.md stays under a size, and a passage named elsewhere exists in it
  (`static.rules_grown`, `static.rules_named`); `tools/hooks/pre-push` for `main` (`static.house_push`). That a sentence in
  it is still true is practice: read it through when a landing changes how work is done.

### L70 A sign that the answer may have changed, taken for the answer
- **Cause:** static `bake` could not run the page, so it failed on what it could see: a function the set-up ran had changed since
  the bake. The set-up runs in `game()`, which nearly every change touches, so the sign was nearly always there and the answer (what
  the set-up computes) nearly always the same.
- **Bit:** about 50 failures over fifteen causes in docs/FAILURES.md, on every page branch of December 2026; 95 commits of a bake made
  again, 73 of the 83 that can be compared with the one before byte for byte alike; and a record of 575 KB two branches could not merge.
- **Enforced by:** the sign only asks the question now. `tools/check.sh` has the page compute it (40 s here, the target `bake` on the
  runners) and only another output is a failure; static `bakeplan` holds the plan to asking (counterexamples `static.bakeplan`,
  `bake.code`). The rule: a check that fails on a stand-in for its question is measured by how often the two agree.

### L71 A rule is at the commit unless it is slow, not when somebody lists it
- **Cause:** the static rules the commit plays were a list of names in `tools/check.sh`, and a new rule was not on it. The default was
  to be found late.
- **Bit:** 50 rules that take a tenth of a second (cjk.css behind its sheets, a word one language lacks, a data note read as a line,
  a dead counterexample's file) were first heard before the push, and until 21 December from the runners; and the hook did not look
  at a commit of data or words alone.
- **Enforced by:** `LATER` in `tools/check.sh` names the slow ones instead, and `tools/check.sh --times` measures them; static
  `mutants` fails on a name there that no check has (counterexample `static.mutants_later`). 80 rules in six seconds, for 30 in three.

### L72 An anchor in what a build writes is lost at the next build
- **Cause:** a counterexample finds its place by a piece of text copied from the file. In code that is right: the text moves only when
  somebody changes that line. In `web/data/` it is a build's output: a regrading, a road pass or a repack writes the same thing with
  other bytes, on another branch, and the anchor is gone though what it stood for is there.
- **Bit:** `static.roadwidth`, `static.buslines` and their kin, "its anchor is found 0 times" (docs/FAILURES.md, December 2026), after each
  pass over the roads; all 26 counterexamples in built data were held by bytes, `static.ground` by thirty rows of base64.
- **Enforced by:** static `mutants` refuses a text anchor in `web/data/`; the edit names its place in the data (`"data"`, python over the
  file's JSON: `one(d['npcs'], lambda n: n['id'] == 'chloe')['at'][0] = 362.0`) and is tried at the commit. Counterexample
  `static.mutants_bytes`. All 26 were converted and seen to fail their check.

### L73 A measure waits for the play that wrote its subject down
- **Cause:** whether the interface fits a phone's screen and can be read is measured on screens a play writes to files. The measure
  reads files and takes seconds; it was reached only by playing an episode for them, and it laid them over the live page, whose title
  takes a minute, though what lays the interface out (`edges.js`, `hud.js`, the sheets) reads nothing of the game.
- **Bit:** 87 failures in docs/FAILURES.md (words over a button at 360 px, the frame count pale over paving), the latest on 21 December
  2026, each heard after 15 to 25 minutes and a queue. (How many came from a sheet alone, not a word or a script, was not counted.)
- **Enforced by:** `tools/screens_kept.js`: a play keeps its screens (in the clone, and from main on `check-passes`), and
  `tools/check.sh --preflight` lays them out again under the sheets as they are, on a page without the game, when a sheet,
  `index.html`, `hud.js` or `edges.js` changed: 190 screens in under a minute, by the same two measures as after the play.
  Counterexamples `budget.screens_read`, `walk.screens_fit`. A screen whose words or markup changed is still the play's to judge.
- **And:** a screen laid out again at another size needs all the placing the page does itself. The chip's was in the story's own loop, out of
  the measure's reach, so a chip placed at 390 px was judged at 360, and failed when a print was still fading behind it (budget on main,
  23 December 2026). What places the interface is in `hud.js`, under `relayout`, for the game and the measure alike (`budget.chip_relaid`). At the size it was
  written down at the chip is left as the game left it, or the measure would mend what it is there to find.
- **The class:** anything a play writes down and a tool judges afterwards (beats' counts, routes, screens) is judged again before
  the push, and needs no page of the game.

### L74 A new meaning for an event, and a rule that still reads the old one
- **Cause:** every push of a branch played its checks, so the workflow kept one run a branch and let a newer push stop the older. Then
  a push came to play only when `tools/check.sh` asked, and that was decided inside the run, after the group had acted: a push that
  asked for nothing still stopped the one that had been asked for. In the same way twenty such pushes filled the twenty runs the plan
  looks through for passes.
- **Bit:** run 50925078436, 22 December 2026, stopped 44 minutes in with 13 shards passed by a push to keep the branch
  (50931472552), while AGENTS.md said to push as often as one likes.
- **Enforced by:** static `defer`: a branch's runs share no group, and the plan of a run asked for and not deferred stops the older ones
  still going, itself; the passes are looked for in the last twenty runs that played. Counterexamples `static.plain_push_stops`,
  `static.asked_stops`. The rule: when an event comes to mean something else, every place that acts on it is read again.

### L90 A loop cut at a length the music was not played at
- **Cause:** `tools/load_cue.js` cut its loop at eight bars of 54, a figure of its own, while the score played the bars
  at what its state made of the tempo (54.2 at that hour). And it let the score go on writing through the seconds it
  rendered for the last notes to ring, so the ninth bar was in the tail it laid over the first.
- **Bit:** the loading screen's music, from November to 22 December 2026: each turn 0.15 s late with two first bars at once.
  `tools/load_score.js` compared the samples at the join, which were smooth.
- **Enforced by:** `tools/load_cue.js` reads the cue's tempo and refuses another; target `audio`
  (`tools/music_check.js`) compares the file with the cue as it is now, half a second at a time. Counterexample:
  `audio.cue_stale`.

### L91 A score that changes its state and not its music
- **Cause:** each frame told the score which frame it was, and the engine under it, made for a map of many cities, could
  turn that only into one more note. The story's calls were right, their stings were checked, and nobody asked what the
  layer under them played: the same two progressions, without a rest, for the whole evening.
- **Bit:** the story's score, from November to 22 December 2026. The check of it asked whether each render differed from the
  others, and noise in the hands' timing was difference enough.
- **Enforced by:** static `score_cues` (`tools/music_check.js --static`), which reads the notes and not the samples: what each
  frame plays, how much of the tune it knows, its rest, the Stop, the bar a cue begins on, and what is left unsaid under a
  voice. Counterexamples: `static.score_cues`, `static.score_voice`, `static.score_after_stop`.

### L160 What the last model taught was in its script's comments
- **Cause:** the guide's Akita was brought right by photographs, round after round, and each finding was written beside the number it
  changed: the lips never up into a smile, the eyes three-cornered, the muzzle drawn out to the photographs' measure. The next
  model has a script of its own, and nothing told whoever wrote it to read the comments of another.
- **Bit:** the puppy, 22 December 2026: round eyes too far apart, a drawn-on mouth, hollow cheeks and a dirty coat, each named by the
  owner and none by us, and three heads made for one.
- **Enforced by:** docs/ANIMALS.md, read first by AGENTS.md ("Shared assets"): the order of the work and the table of what makes a toy.
  No check sees a likeness; the rule is that a finding about how a thing of a kind is made goes into that kind's page, not the script.

### L113 A hash fed the ground's own numbers
- **Cause:** noise on the ground hashed its cells with `fract(p * 456.21)`. The crossing is a kilometre from the origin, and in 6 cm
  cells that is a number of millions, where a float holds quarters: the hash gives four values, in a pattern.
- **Bit:** the wet ground's grain after dark, a checkerboard on a phone at the crossing, and the mirror's grain on a desktop
  (`web/sheen.js`, `web/mirror.js`), 22 December 2026. The check of it drew its floor at the origin and passed: L57 again.
- **Enforced by:** `tools/sheen_check.js` hashes the crossing's own cells and counts the values (counterexample `mem.sheen_grain`).
  The rule: what is worked out from a place is tried where the place is.

### L114 A figure worked out on two machines, asked to be the same to the digit
- **Cause:** a check worked the list of lights out again and wanted it equal to the one kept. The maths library picks its code by the
  processor, sums in another order there, and a figure on the edge of a rounding falls the other way.
- **Bit:** static `street_emitters` failed on a runner on 22 December 2026 with every file as it was where it passed: 7 of 256 lights a
  centimetre off. The same versions of the libraries here gave no difference; another processor's code did
  (`OPENBLAS_CORETYPE=Haswell`), which is how to look for this.
- **Enforced by:** `street_emitters.py` `same`: within a step of the last digit written. Its counterexample
  (`static.street_emitters`) still fails.

### L115 A check that could not start, and said only that it failed
- **Cause:** a target's Python tool imports a package that no step of the workflow installs for that target. Here every package is
  there, so it is found only when a change first reaches the target on a runner; and the script printed a traceback and no FAIL line.
- **Bit:** `night`, 22 December 2026: 17 minutes of stills taken and nothing measured. The stills were sound: measured by hand from
  the run's artifact, all ten views passed.
- **Enforced by:** static `runner_imports` (`tools/runner_imports.py`; counterexample `static.runner_imports`), and
  `tools/night_ground.sh` says when nothing was measured.

### L130 Black used for "nothing here" in a picture that is filtered
- **Cause:** a cut-out keyed on black. A filtered, shrunk or compressed edge is part black, so it is neither clear nor its own
  colour, and it is drawn as a black rim; and a cell that ends at its neighbour takes in the neighbour once the pixel is wider
  than the gap between them.
- **Bit:** what stands at the shops' windows, 22 December 2026, in its first still off the game: every card and carton had a
  black outline, and a line of the next picture ran along the floor from across the street.
- **Enforced by:** `tools/shop_rooms_check.js` (before the push, and target `mem`; counterexamples `mem.shop_rooms`,
  `mem.shop_rooms_show`). The rule: a cut-out in a shared picture has a mask of the distance to its edge, its colours run on past
  that edge, and a read is kept in from its cell's edge by the pixel's own width.

### L131 A shader that finds the world without the batch's matrix
- **Cause:** `modelMatrix * transformed` taken for a vertex's place. A mesh merged by `batch.js` has a matrix of its own as well
  (`batchingMatrix`), so whatever was worked out from the place was worked out from another one. The same omission stood in all
  three shaders of `web/interior.js`. And L57 again: the blank page drew plain meshes, which the game does not.
- **Bit:** the shops behind the Scramble's glass, 22 December 2026: every ray from the wrong eye, two shops blank walls and the
  rest plausible, in 3466bf32, with the check green. Found in the first still taken close to.
- **Enforced by:** `tools/shop_rooms_check.js` merges its panes with the game's own `OEBatch.merge` (counterexample
  `mem.shop_rooms_batch`); in `web/interior.js` one function, `worldOf`, gives all three shaders the place.

### L132 Road paint that takes in water
- **Cause:** one rule for all ground in the rain. Asphalt darkens because water fills its pores; road paint is a skin of plastic
  with none. It was darkened by the film (`weather.js`), again in a puddle, and halved again at night by the mirror
  (`mirror.js`), whose reason, "water fills the grain", is the asphalt's alone.
- **Bit:** the Scramble's crossings all but gone from a wet night on a desktop, before the street's lights were done and after.
- **Enforced by:** `tools/sheen_check.js`: a white bar keeps over 0.7 of its dry light where asphalt keeps under 0.65, as a level's
  paint and as the ground's own (counterexamples `mem.wet_paint`, `mem.wet_paint_mirror`). A material says how much of it is
  paint: `oeDecal`, or `oeSealed` where the shader knows.

### L110 Light added as a colour has no direction, so nothing it falls on has a shape
- **Cause:** after dark the ground's light came as a colour multiplied by the paving's and added (the lamps' map, the bake):
  the right amount, from nowhere. The normal map and the roughness answered to the sun alone, so with it went every joint and
  every gleam, and each new light added the same way made the sheet brighter, not better.
- **Bit:** Hachiko Square and the crossing at dusk and night, on every tier, until 22 December 2026 (web/sheen.js).
- **Enforced by:** `tools/sheen_check.js` (before the push when its files change, and in `mem`). Counterexample: `mem.sheen`.

### L111 A thing drawn dim so that it reads must not light at that strength
- **Cause:** a lit face's picture is held under the tone curve so that its letters read; its light on the street was then
  worked out from that figure, beside lamps given at their real strength.
- **Bit:** the screens (`neon.js` `SPILL`), then every shop front and sign of the Scramble's bake, 22 December 2026.
  And the other way about: a light's real strength in a mirror's image, brighter than the light is drawn: a white burst before
  QFRONT's windows, and the screens' reflections on wet paving as slabs of violet and cyan (`neon.js`), the same day.
- **Enforced by:** static `street_emitters` for the list of the lights (`pipeline/street_emitters.py --check`; counterexample
  `static.street_emitters`); their strength (`night.js` `SHOP_LIGHT`) by eye, on stills.

### L112 A mark read in one list and not in the walk that dresses the rest
- **Cause:** `web/game/weather.js` wets ground by the mark `userData.paving`, asked only over the landmarks' own materials. A hero level
  sets the same mark, and its ground came to the general walk over the scene, which did not ask it and wetted it as a wall:
  two fifths of the gloss, no puddles. Its zebra paint says that the rain wets it (`oeDecal`), and was left dry by the next
  condition, on depth. On the high tier the mirror drew its own picture over both, so only the lower tiers showed it.
- **Bit:** the Scramble's paving and paint in the rain, medium and low, until 22 December 2026.
- **Enforced by:** `tools/sheen_check.js`, which asks `weather.js` `dressOf` how it wets a material of each kind.
  Counterexample: `mem.sheen_wet`.

### L92 Two clocks laid on one line, and the drift read as a fault
- **Cause:** `tools/sound_rec.js` wrote its recording by the sound card's clock and what the story did by the page's, from one
  start. They drift: 0.07 s in four minutes, 0.16 s in nine. A mechanism's own transient is known by standing within
  0.15 s before its cue.
- **Bit:** 22 December 2026: "one click by frame 5's shutter", reported as a fault of the game. It was the shutter's
  mirror, the same three strikes (0, 31 and 58 ms) as frames 4 and 7's; the report had it after the shutter, and it stood before.
- **Enforced by:** `tools/sound_rec.js` places each moment by the blocks played round it; static `rec_clock`
  (`--unit`). Counterexample: `static.rec_clock`. Before a sound is called a fault, its waveform is set beside the same cue's elsewhere.

### L100 A beat that waits for a voice waits for the longest thing that voice can say
- **Cause:** the story's name waited for the office's call to pass, and the next goal for the name. Each wait was right for the
  call as it was when written (one line); the call then carried what the Stop had cut off, up to four lines more, and nobody
  added the waits up. Every check held each link (the name after the line, the goal after the name) and none the sum.
- **Bit:** the first frame's end, 44.5 s from time running to the second frame's goal with nothing to do, until 22 December 2026.
- **Enforced by:** `tools/opening_play.js` bounds the sum in the game's seconds (the name 4, the goal 16) and holds the call to
  after the goal. Counterexample: `launch.drop_late`. The rule: what is said goes over play; a goal never waits for it.

### L101 A harness's key sent to the window passes the page's own guard
- **Cause:** `tools/first_photo.js` dispatched its keys on `window`. The story stops a key it takes on its way down (a capture
  listener on `window`, `stopPropagation`), which holds back nothing where `window` is itself the target: every listener there
  hears it. R raised the camera and also ran the street's *unstick*, and a still showed *Back on your feet.* over the finder.
- **Bit:** 22 December 2026, taken for a fault of the opening, on both builds.
- **Enforced by:** practice: a harness presses with `page.keyboard`, or dispatches on `document.body`, as a person's key arrives.

### L102 A name read off the frame's data is the frame's, not the beat's
- **Cause:** the finder's one-line goal on a short screen named the thing of the frame's task whenever a camera was raised. The first
  frame has two cameras and two pictures; at the job's, it named the second, which nobody has heard of yet.
- **Bit:** a phone held on its side, the first camera of the story: *the planetarium's board* over the office's kerb, a clue given
  away. Unseen for a month, as the world stopped 0.8 s after the raise; the picture the player now takes left it there to read.
- **Enforced by:** `tools/opening_play.js` holds the finder's subject to the job's while the job is framed. Counterexample: `launch.job_subject`.

### L103 What is given by one clock and taken away by another leaves a hole on a slow page
- **Cause:** the lines said after a frame come on the story's clock, 4.2 s apart, and each was taken off by a timer of the wall's.
  On a page slower than real time a line was gone early in the story's time; where one slow frame outlasted a line, the gaps on
  either side of it were one. The limit of 5 s was right, and the wait was not in any one beat.
- **Bit:** *a dead moment*, 5.1 to 5.7 s after frames 1 and 5, on the runners (budgetm1, budgetm2), December 2026. Frame 5's flight
  (story2, 5.1 to 5.3 s) read alike and was another cause, mended before: its goal was cleared before its film began.
- **Enforced by:** `tools/story_blank.js` times every line by the story's clock, and `tools/story_play.js` fails one gone before it
  could be read. Counterexample: `story.line_short`. A fade is a clock as well: the name's card was given and taken by the
  story's and came up in a style's transition, the wall's, so it was gone before it was seen (budgetm1 on main, the third
  time). `tools/story_clock.py` refuses one on it (`static.story_clock_fade`), and any in the dog's toy, whose white over a
  cut was a style's too (`static.dog_clock_flash`).



### L104 A turn on a bone has a sign, and an eye that expects a stoop sees one
- **Cause:** the bend of the story's old people was written minus about the bone's own axis, which on these skeletons is backwards. It
  was looked at in stills from the front, where a lean back and a stoop are the same picture. A turn at the neck had been tried and "threw
  her head back": the sign was wrong there too, and the neck was blamed.
- **Bit:** Hayase Sumiko and Mr Tanaka leant back 5 to 6 cm at the head from their first day until 22 December 2026; found by another
  session, whose own figure was bent by the same line.
- **Enforced by:** `tools/story_posture.js` (target `launch`) measures each head ahead of its hips with the bend and without.
  Counterexample: `launch.lean_back`. The rule: a pose is judged side-on, or measured.

### L105 The words say she is there, and the check asked whether her point was in the frame
- **Cause:** the first photograph's check held the old woman's middle inside the picture and a ray to it clear of walls. A ray does not
  meet the crowd, and a point has no size: she was 20 to 50 pixels tall with people a step from her, enlarged 2.6 times from
  the same pixels, and the last card, which rests on the player seeing her, ended on strangers in jeans.
- **Bit:** the still sent for review on 22 December 2026, looked at by the session that made it and not seen.
- **Enforced by:** `tools/office_picture.js` (target `launch`): nobody over her or within half her width, a third of the last picture's
  height, 90 pixels of it. Counterexamples: `launch.her_hidden`, `launch.her_small`. The rule: what a line tells the player to see is
  measured as they see it, its size, its ground and what stands by it.

### L80 A rule about people that reads a name nobody is drawn by
- **Cause:** a walker carries two names: the doll they were cast from (`look.character`) and, since the scanned cast replaced
  the dolls, the body drawn (`p.far`). The rule that keeps two of one body apart (actors.js `slotFree`) and its check
  (`tools/kerb_twins.js`) both read the first. The rule parted strangers and stood twins together; the check counted the
  same wrong name and passed. Beside it, the build's `match_skin` read the donor's body, left in the material slots after a
  head swap with no face on it, so no swapped head's hands were ever matched, and nothing said so.
- **Bit:** issues 321 and 322; on a phone four of eight walkers had salmon arms under a tan face, and in a group of
  five at the kerb four wore one suit, one face and one yellow hair band (22 December 2026).
- **Enforced by:** `tools/cast_check.js` (before the push, and target `mem`; counterexamples `mem.cast_deal`,
  `mem.cast_heads`), `tools/kerb_twins.js` on the body drawn (`hold.kerb_twins`), and static `crowd_cast`
  (`pipeline/crowd_cast.py --check`: each body's bare skin in its face's tone; counterexample `static.cast_hands`).

### L81 A colour rule read texel by texel amplifies the picture's compression
- **Cause:** the crowd's change of clothes draws each colour to the nearest of the street's hues. In a grey denim or a khaki
  the hue of one texel is the compression's, not the cloth's, so neighbours were drawn to different hues: purple and
  green patches on one pair of jeans.
- **Bit:** jeans and blouses on both tiers, worst on a phone's half-size pictures (22 December 2026).
- **Bit again:** the first cure, a bias on the mip drawn, read a wider share of the body the further off it stood: jeans navy
  near were khaki at 12 m, 23 of a phone's figures.
- **Enforced by:** `tools/far_tone.js` (`hold`) for near against far; the patches by practice, on `tools/cast_check.js`'s
  stills. A rule that chooses by hue reads it from the picture at one fixed scale (people.js DRESS_GLSL `cs`), and only the
  lightness from the texel.

### L60 A rule two sides read must be asked from both sides
- **Cause:** a rule of precedence said in its comment that of two exactly one goes, and nobody had asked it of a pair both
  ways round. A copy of it, for the traffic among itself, had fallen behind.
- **Bit:** the traffic's `first` (December 2026): of two million random pairs 22,153 both waited and 22,305 both went, two
  cars nose to nose among them. Clocks were added one after another to part the pairs that stood.
- **Enforced by:** one file says who goes first (web/game/rightofway.js), pure, with no page needed. Static `right_of_way`
  asks a million pairs both ways round in two seconds; counterexample `static.right_of_way`. That no second copy is
  written elsewhere is held by review only: a copy has no name to look for.

### L61 A step refused whole stops what was free to move
- **Cause:** a move with two parts (along and across, or toward and beside) was tested as one, and refused as one when
  only one part of it met somebody.
- **Bit:** twice in one week's traces. A car moving over to its lane stood 165 s beside your car with the street ahead of
  it empty (the drives to 109, start 2); a walker between a bus and a car stood 40 s, 8 cm to spare on either side (issue
  336).
- **Enforced by:** `tools/side_step.js` in roads (`roads.side_step`), `tools/stray_clear.js`'s bus case (`roads.stray_bus`),
  and the walker's step in static `right_of_way` (`static.stray_lean`).

### L62 A counterexample proves a check only where it was last seen to fail
- **Cause:** a check of one spot was staged where a runner had left a walker, and its counterexample failed the day it was
  written. The case leaned on how the world stood there, and later on it passed with the bug put back.
- **Bit:** `roads.stray_tail` (December 2026), found by running it on the train as it stood. A property stated over a pure
  function and tried on thousands of random cases needs no spot, no browser and no luck: static `right_of_way` took its
  place.
- **Enforced by:** the weekly counterexample run (.github/workflows/mutants.yml) for what is on main. On a branch, by the
  rule that a change to what a check holds runs its counterexamples (AGENTS.md); no static check can tell that one has
  gone dead without playing it.

### L63 A check that waits for the world counts the world's clock, and stages an empty street
- **Cause:** a harness read the state of a page it had not given time, or put a body down where another stood, and the
  game was blamed for it.
- **Bit:** budgetm1 failed the guide for not coming in 20 s of the wall, about 0.7 s of the game's; car_rail failed one
  drive of 76 when your car was pushed 3.4 m in a tenth of a second, most likely out of a car of the traffic, into the
  rail (train-5-next, 21 December 2026).
- **Enforced by:** `tools/story_play.js` waits for the guide by the game's clock and says how much of it ran;
  `tools/car_rail.js` clears the traffic before each drive. No general check: whether a wait means the wall or the game
  is in its intent, not its form.

### L64 What is owed once a cycle is not made to wait for another's full share
- **Cause:** a rule gave one side its turn after the other had used all of its own. When the other ended early, having
  nothing to do, the turn was not brought forward but lost.
- **Bit:** the early slot of 800's side road (junctions.js `follow`, December 2026): red 141 s in a cycle of 113 on one
  runner, and passed on most, since the other road is seldom empty.
- **Enforced by:** `tools/follow_slot.js` with the scramble's turns cut to 7 s (`roads.follow_owed`): the rare state is
  staged, not waited for. `tools/road_traffic_watch.js` holds every signalled arm near its two kerbs to its cycle.

### L170 The work was built on a belief nobody had tried
- **Cause:** the test of a guess was thought of as a check of finished work, so it came last, and all the work stood on the guess by then.
- **Bit:** six times in one week (the table in docs/LEARNING.md 8): the dog's first page, his looks, the traffic's checks without pictures among them.
- **Enforced by:** static `brief` (`tools/brief_check.py`): a branch over 250 lines of what a player gets says what done is, in a
  number, and names the trial of what it is least sure of (`static.brief_none`, `static.brief_untried`).

### L171 A check of the world that is another world every time
- **Cause:** the traffic's checks ran on the machine's clock, its dice and as many frames as it had time to draw; the camera, moved
  by the frames, decides who may come out where. So no fault could be made again, and a rerun that passed looked like a fix.
- **Bit:** `roads` failed 201 of 516 shards and `pursuit` 118 of 314 (docs/FAILURES.md); `pilot_knot`'s was called one in four plays.
- **Enforced by:** `tools/still_page.js`, as far as it goes: the clock, the dice and the frames are the harness's, the moment a file comes is not
  yet (`tools/still_check.js` parts under load). The belief that it was one street had been tried on a machine at rest alone.

### L65 A sweep of seeds counts once if the runs come out alike
- **Cause:** a seed was dealt to one source of chance, and what the sweep was about drew from another.
- **Bit:** twelve seeds of `tools/pilot_knot.js` on the still page (22 December 2026) all passed, their logs the same to
  the byte: `Math.random` was dealt from the seed, and the traffic and the crowd have a deal of their own. No car of
  seed 2 stood a metre from its place in seed 1 for the first half minute. Six plain plays before them were one street too.
- **Enforced by:** static `still_seed` (`tools/still_seed_unit.js`): each seed deals the page's dice and the traffic's and the
  crowd's own (`static.still_one_seed`), and `tools/still_check.js` in roads: another seed is another street from the first
  second (`roads.still_one_seed`). Of a sweep by hand no check can tell: compare the logs before counting the passes.

### L66 A thing put somewhere new brought what it was doing where it was
- **Cause:** each way of putting a car on the map (a street, a berth, the kerb, a check's hand) cleared a list of its own, written
  out by hand, and a new field was cleared on some. Two checks had already cleared it themselves and said nothing.
- **Bit:** a bus moved out of its berth stood its layover, 187 s, in the road by the Scramble, with the way through two
  junctions held: 20 vehicles stood behind it (seed 6 of `tools/road_traffic_watch.js`, 22 December 2026). The watch did not
  name it: a vehicle standing on purpose is left out of its count.
- **Enforced by:** one list, `anew` (actors.js), and what stands for something else than a junction asks for no way across it.
  `tools/berth_play.js` stages both (`roads.bus_layover_carried`, `roads.bus_stop_holds`); `tools/road_traffic_watch.js` fails on
  any vehicle that stands at a stop with a way held.

### L67 A long thing was given the room its middle needs
- **Cause:** what must keep clear of the traffic was measured from the way a vehicle's middle takes, widened by its half width. A
  bus's nose is 6 m on from there and swings out as it turns.
- **Bit:** 20 poles and walk posts in a bus's way. At junction 1974 the bus stopped at one each time it turned, in the box
  (a runner's roads and seed 6, 22 December 2026).
- **Enforced by:** `noseBy` in junctions.js, and `tools/pole_lanes.js` over every turn a bus takes, before the push too
  (`roads.pole_nose`).

### L68 The longest waiting goes first, and nobody had counted the wait
- **Cause:** a rule gave the next place to whoever had waited longest, and kept one wait for all of them, begun when the last
  holder let go. Whoever came up first after that had it, and a car that waited one junction further back was never counted.
- **Bit:** 804's head at 109's fork: the other arm's cars took each place on the 7.6 m to 800, up to 7 before it, 35 s of its
  greens (22 December 2026; the likely cause of the six cars that stood 150 s there on two runners, which were not made again).
- **Enforced by:** each car keeps since when it has stood at its line, whatever for (`theirs`, actors.js): a wait counted for
  one reason began again at each change of it. `tools/next_place.js` in roads stages the fork (`roads.next_place`).

### L69 The replay was of another hour
- **Cause:** a script set the hour for all of its checks, and each check named another as its default, which never applied. The
  command handed on to make a runner's fault again was read off the default.
- **Bit:** `tools/road_traffic_watch.js` on the runners plays 10:00 and 170 cars, not 17:57 and 200 (`GAME_TIME`, exported by
  `tools/check.sh`): a day of replays of one fault were of another street, and a fix was credited with it (22 December 2026).
- **Enforced by:** practice: before a cause is claimed, the replay shows the runner's own car and place, to the digit.

### L93 A rule asked once, of something that goes on moving
- **Cause:** where one stands was judged as the place was given, and the place then followed the walker as the crowd shoved by. The
  check that held it looked at the same people three and four times over, and its figure for one crowd ran from 0.42 to 0.86,
  so it could not tell the rule from no rule and failed now and then with nothing changed.
- **Bit:** `hold` on run 51001636795: 0.92 of chance, held to 0.92; no rule at all measures 0.91 to 0.98 (22 December 2026).
- **Enforced by:** the rule asked again each half metre one is shoved (`twinBy`, actors.js), and `tools/kerb_twins.js` on the
  still page, one look a cycle, held to 0.7 (`hold.kerb_twins`: both parts taken out). The asking again alone taken out reads
  0.59 to 0.72, too near to be told: that half is held by nothing.

### L172 A check that passes here because this machine has more than the runner
- **Cause:** a session's machine finds the browser's library from any folder; the runner of the static checks has none. A check that
  loads it, even for a part that opens no page, passes here and fails there.
- **Bit:** `rec_clock`, green in two preflights and red on the runner, with no reason in its line (run 50979162096, 22 December 2026).
- **Enforced by:** the static checks are played here without the library in reach too (`st_one`; `static.st_browser`).

### L82 A thing hung on a moving body is placed by where the body goes, not by how it stands
- **Cause:** the crowd's shoulder bags were hung by eye on a body in its bind pose, arms out, where the side of the hip is
  free. In every clip that side is where an arm hangs: the forearm was 3 to 4 cm in the bag at each step. And the check that
  holds arms out of bodies (`tools/hold_check.js`) played only the clips in which something is held, not the walk, so it
  passed; the story's play found it, on the runners.
- **Bit:** story2 and story3 on the people-near landing (22 December 2026): two bodies there, a third in the run, and a pack
  that jerked the arms, seen by hold_check once it played every clip.
- **Enforced by:** the build (`swept`, `room`: a bag is turned round the hip, then made smaller, till it is 1 cm clear of all
  the forearms and hands pass through in every clip, or the build stops); `tools/hold_check.js` through the walk, the run
  and every waiting clip, before the push and in `hold` (counterexample `hold.bag`).

### L83 A shape laid point by point, each found by its own ray, goes where one ray misses
- **Cause:** a pack's strap was laid on the cloth by a ray a point. One missed the chest and met a shoe from below, and the
  strap followed it: a black band from a man's back to the ground between his legs. It was in several stills and was taken
  for the leg of someone behind him.
- **Bit:** the crowd's hooded walker on both tiers, one commit to the next, 22 December 2026.
- **Enforced by:** the build: a strap is one tight band round the trunk in one plane (`taut`), and `ribbon` stops at a step over
  10 cm. And practice: a dark line nobody can name in a still is looked up, not explained.

### L173 The costly line of a profile was billed for somebody else's work
- **Cause:** a profile names who waited, not who made the wait. A box read from the layout took a seventh of a desktop's script
  and a third of a phone's; the work was the stage's style, thrown away each frame by eight writes that changed nothing.
- **Bit:** the box was called the fault in November, kept for a tenth of a second, and undone, since the camera then missed its
  subject. The writes stayed for a month and cost 15 times what the style needs.
- **Enforced by:** `web/quiet.js`, one guard for all of them, and `tools/idle_writes.js`, which counts over every play of the
  story what was written again unchanged (`quiet.hidden_again`, `quiet.change_lost`).

### L174 What a rule sets aside is still there
- **Cause:** a car the driver decided to go round was taken out of its look ahead at once, not when it was past: nothing said how
  near it was, and the body's guard stopped the bonnet in its tail with the way read as clear.
- **Bit:** `pilot_knot` failed on two runners and passed 24 repeats, four sizes of car and four seeds here. The staged car was
  looked at each time; what held yours was a third one. The first fix (issue 286) had looked at the staged car too.
- **Enforced by:** `st.swing` in `web/game/cars.js`, and the `tail` case (`roads.swing_blind`, `roads.beside_queue`). And
  practice: a check that fails only on a runner prints what it stood against, by name and place, before anybody guesses.

### L175 The number stood in for the feeling
- **Cause:** a chase felt empty, and the work went into how many ran in the picture. Nobody of them could catch him: a round
  ended when he stood still or when its time was up, whatever the player did. More runners could not mend that.
- **Bit:** the puppy's round, December 2026: the count, its rows and its looks back were measured for days before anybody asked
  what a player's hands changed. The owner asked whether thirty mattered.
- **Enforced by:** practice, before a play is tuned: script a player who does nothing clever, one who plays at random and one who
  plays well. If the three end alike, there is no play yet, and that is the only thing to work on.

### L176 Asked before the camera had come to rest
- **Cause:** a harness put the player somewhere, gave the camera 0.3 s, and asked what it could see. The camera flies there from
  the last place, so the answer came from wherever it had got to, which goes by the machine's pace.
- **Bit:** `visitors_check` failed once on a runner: half way to SKY EDGE's stair the deck's edge hides both who speak there. Here
  the same check passed, from another point of the same flight.
- **Enforced by:** `settled()` in `tools/visitors_check.js`, for every place it stands. And a failure's line is long enough to
  say where it asked from: the reason was in the log and cut off at 170 letters in the report.

### L177 A question asked from the wrong place
- **Cause:** whether there is room past somebody was asked from the footway the guide stands on. Where his way goes out over a
  kerb, all of the crossing is "past the edge" from there. He waited for the player and the player for him.
- **Bit:** guide4's f7, 240 s at the Scramble's kerb, where anybody waits for a green light: 85 of 815 places to stand along
  three ways of the story, 1 after.
- **Enforced by:** `roomAt` in `web/game/companion.js`, asked from his way abreast of the place; `tools/guide_unit.js` with a
  kerb his way goes over and one it runs along (`guide.kerb_room`, `guide.kerb_open`).

### L178 A check that passes by luck passes on the branch and fails on main
- **Cause:** two checks passed on the branch and failed on main an hour later, on the same files. One measured whether anybody
  moves in held time from the frame before the hold, when an arm still on its way out of the body is laid where it was going at
  once: one moment in seven read as moving. The other waited on a picture nobody judges, of a page that drew the whole street in
  software for a check that asks only the radio's state, and ended when the picture took 30 s.
- **Bit:** the first merge of the batch of December 2026: main red, the site not published.
- **Enforced by:** `tools/visitors_check.js` measures from the first held frame (`walk.visitors_held`); `eye()` in
  `tools/draw_skip.js` for a still that is no verdict (`mem.still_verdict`), and `radio_check` draws one frame in six. A check
  that failed by chance is asked from many moments at once, not run again: ninety took five minutes and gave the rule.
  And a changed harness is played in the part that runs it (`check_cache.py parts`, `static.cover_parts`): mended, this one was
  routed to walk1, which does not run it, and would have landed unplayed.

### L179 One rule in the page and another in its check, and the tier that parts them played only on main
- **Cause:** a story's line stays by the story's clock, and never past eight times its length by the wall's. The check knew the
  first half only. On the medium tier a frame drawn whole took nine seconds on a runner, the second half let the line go, and
  the check read a line that had stood half a minute as gone too soon.
- **Bit:** budgetm2 on main, December 2026, the first play of that check at that tier: a branch did not play it.
- **Enforced by:** `tools/story_blank.js` counts both clocks and names both; a line let go by the wall's is said in the log.
  `tools/check.sh` plays `budgetm` on a branch that changes the story, its play or that watcher.

### L180 A thing that must never happen is ruled out where it is done, not at each cause of it
- **Cause:** the guide turned a whole turn on the spot, and each aim that wound him round (his look back, the crowd's push, a
  corner gone by) had been given a rule of its own as it was found. The next aim was free to do it again. His turns go through
  one function: it keeps what he has turned about one place, and takes the way round that keeps the whole of it under one turn.
- **Bit:** issue 283 (December 2026), then guide1, guide3 and guide4 on the runners. The unit check found it in 7 of 4500
  runs and played 400.
- **Enforced by:** `turnWay` in `web/game/companion.js`; `guide_spin`, `guide_knot` (`static.guide_spin`, `static.guide_knot_wind`).
  With the rule in, two of the older rules' counterexamples no longer spin him. `SEED` and `FPS` give the tool other runs.

### L181 Ten seconds of the wall can be one frame
- **Cause:** a check waited ten seconds for what the page does some frames later, and took the end of the wait for a no. A
  runner that draws a frame whole in five to ten seconds had drawn one or two.
- **Bit:** budgetm3 on main, December 2026: "the last card does not look at the first photograph again".
- **And:** what the page has done is read from the mark it made as it did it, not asked for again: the answer comes by a timer, and a
  reading taken before it says "not yet" of a thing five minutes old (`tools/opening_audio.js`, the late parts, December 2026).
- **And:** a screen is read in a frame, not between two: what a timer put is given its room in the next frame, before it is painted, and a
  look in between sees a fault nobody was shown (`tools/ui_dump.js`, held by `tools/ui_dump_check.js` before the push).
- **And:** a key that walks or drives is held for the page's seconds (`tools/world_wait.js` `holdKey`, held by static `world_clock`): 2.5 s of
  the wall were 0.2 s of a page that drew a frame in one, and a view still 52 m off was measured as the one behind the car.
- **Enforced by:** `frameWait` in `tools/world_wait.js`: unmet only after thirty frames of the page and the seconds.
  `tools/world_clock_check.py` refuses a verdict on a shorter wait of the wall (`static.short_wait`).

### L182 A limit in seconds is a guess at the machine
- **Cause:** a wait that "should never take" ten seconds was given up on after ten, and what it waited for was thrown away while a slow
  page was still making it. The number was raised to fifty; the page that draws a frame in eight seconds took eighty-seven.
- **Bit:** the first photograph (`readLater` in `web/game/game.js`), twice, December 2026: a player's own picture lost.
- **Enforced by:** `tools/wall_limits.py` at the commit: a limit of four seconds or more in `web/` is listed with why seconds of the
  wall are meant (`static.wall_limits`). Else the wait ends on an event, or on a count of looks or frames.

### L183 A counterexample is laid over the files a page may be playing from
- **Cause:** `tools/check_mutants.py` breaks a file where it lies and puts it back. A page started a moment before read the broken one, and
  its result, whichever it was, meant nothing.
- **Bit:** a replay of the guide and the story's end thrown away, December 2026.
- **Enforced by:** `tools/check_mutants.py` does not start while a harness plays from the same clone (`static.mutant_busy`).

### L184 A bone was turned by its name, and not by what hangs from it
- **Cause:** a bend was written as "turn the bones of the back". In the crowd's skeleton the thighs hang from the lowest of them, `Bip01_Spine`, so
  the legs went with it. A look, the same way, turned the bone called the head by all of the angle: no neck, no chest, no limit but a number.
- **Bit:** five places in four scripts (the photograph, the start of whoever the dog runs by, her bow, the dancers, the busker, the singer): feet up
  to 14 cm off the ground, and a head wrung round that the owner sent back (23 December 2026).
- **Enforced by:** one posture everybody goes through (`people.js` `posture`), static `backbone` (`tools/back_bone.py`: seven lines of the version
  before, in a second; `static.backbone`), and `tools/posture_play.js` on an empty stage, before the push and in `look` (`look.posture_*`).

### L185 What is shared was given back by somebody who no longer had it
- **Cause:** the bodies near the lens go from one of the crowd to another. Whoever got a new one cleared the clip on their old one, which was by then
  somebody else's: they stood up in the middle of a crouch, and their own record said they were down.
- **Bit:** people on their feet in the front of the photograph, in the version the owner had and in the one mended for something else (23 December 2026).
- **Enforced by:** a body says whose it is (`wornBy`, dog.js `wear`), and only they clear it; `tools/dog_seen.js` fails on anybody standing who was told
  to be down. By hand, with the toy's.

### L186 A nudge was counted as a step
- **Cause:** something put a person a few centimetres aside by writing their place, and the gait reads the pace from how the place has moved. They
  walked on the spot, in a pose that has no walk.
- **Bit:** the same stills as L185: two causes with one look, and the first one mended did not end it (23 December 2026).
- **Enforced by:** whoever moves a person aside moves what the gait measures from with them (`p.gx`, dog.js `settle`); the same line of `tools/dog_seen.js`.

### L187 A rule that fails quietly was taken for one that holds
- **Cause:** the bodies are measured behind the loader, and a failure there is caught and logged, so that the toy still opens. Without them nobody is kept
  apart, and the game's own "how deep are they" said 0.
- **Bit:** four rounds of six with people in each other again, and nothing red but the skin's own measure (23 December 2026).
- **Enforced by:** practice, and this: what says a thing is well is measured from outside it (`tools/bodies_room.js` reads the skin that is drawn, not the
  bars the rule uses), and a zero is asked where it came from.

### L188 The measure was wrong, and the work was judged by it
- **Cause:** a skin read before its own matrix was brought up to date (`updateWorldMatrix` leaves a skinned mesh where it was last drawn); an angle
  between two turns that were not of length one (0.0169 rad of nothing); a foot asked where its ankle is and not which way the sole faces.
- **Bit:** each once, on the way to L184: misses that were not there, a head that "turned" with time held, toes in the air passed as planted (23 December 2026).
- **Enforced by:** step 2 of docs/LEARNING.md 10. `tools/body_play.js` holds the bars against the skin both ways, and `tools/posture_play.js` asks the
  sole's turn and the knee's side; their counterexamples are `look.body_room_*` and `look.posture_*`.
