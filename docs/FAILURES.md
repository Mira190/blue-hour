# The checks' failures

Written by `python3 tools/mine_failures.py` from every run of `.github/workflows/checks.yml` (1457 runs, 2026-11-16 to 2026-12-11; made 2026-12-11T03:40Z). Do not edit by hand: run it again. Why it exists:
docs/LEARNING.md, "Mine the failures". The data behind it is `docs/failures.json`.

A **flake** is a shard that failed and passed on the same commit (a re-run of the job, or another run of the
commit): a noisy reward. Its **flake rate** is flakes over the shard's runs. A **cause** is a FAIL line with its
numbers, paths and ids taken out; its **fix** is the first later run of main where the shard passed.

## The flakiest checks

| Shard | Runs | Failed | Flakes | Flake rate | Steps passed as FLAKY |
|---|---:|---:|---:|---:|---:|
| `ride2` | 493 | 64 | 9 | 1.8 % | 0 |
| `walk4` | 715 | 63 | 10 | 1.4 % | 0 |
| `flat` | 86 | 1 | 1 | 1.2 % | 0 |
| `roads` | 268 | 58 | 3 | 1.1 % | 3 |
| `hold` | 193 | 11 | 2 | 1.0 % | 0 |
| `ride4` | 107 | 6 | 1 | 0.9 % | 0 |
| `static` | 1121 | 55 | 3 | 0.3 % | 0 |
| `audio` | 311 | 29 | 1 | 0.3 % | 0 |
| `storyp` | 290 | 30 | 1 | 0.3 % | 0 |
| `ctx` | 660 | 2 | 1 | 0.2 % | 0 |
| `budget1` | 807 | 19 | 1 | 0.1 % | 0 |
| `budget2` | 807 | 8 | 1 | 0.1 % | 0 |
| `mem` | 928 | 25 | 1 | 0.1 % | 0 |
| `story1` | 937 | 14 | 1 | 0.1 % | 0 |
| `story3` | 934 | 23 | 1 | 0.1 % | 0 |
| `walk1` | 892 | 35 | 1 | 0.1 % | 0 |
| `walk3` | 739 | 11 | 1 | 0.1 % | 0 |
| `air` | 14 | 1 | 0 | 0.0 % | 0 |
| `astc` | 78 | 14 | 0 | 0.0 % | 0 |
| `budget` | 319 | 61 | 0 | 0.0 % | 0 |
| `budget3` | 807 | 16 | 0 | 0.0 % | 0 |
| `budgetm1` | 190 | 5 | 0 | 0.0 % | 0 |
| `budgetm2` | 192 | 3 | 0 | 0.0 % | 0 |
| `budgetm3` | 193 | 4 | 0 | 0.0 % | 0 |
| `clip` | 414 | 17 | 0 | 0.0 % | 0 |
| `finds` | 50 | 11 | 0 | 0.0 % | 0 |
| `gl` | 410 | 25 | 0 | 0.0 % | 0 |
| `guide` | 14 | 5 | 0 | 0.0 % | 0 |
| `guide1` | 277 | 30 | 0 | 0.0 % | 0 |
| `guide2` | 269 | 3 | 0 | 0.0 % | 0 |
| `guide3` | 173 | 5 | 0 | 0.0 % | 0 |
| `guide4` | 172 | 11 | 0 | 0.0 % | 0 |
| `guide5` | 173 | 12 | 0 | 0.0 % | 0 |
| `i18n` | 514 | 7 | 0 | 0.0 % | 0 |
| `launch` | 548 | 14 | 0 | 0.0 % | 0 |
| `pursuit` | 60 | 33 | 0 | 0.0 % | 0 |
| `ride` | 237 | 14 | 0 | 0.0 % | 0 |
| `ride1` | 559 | 12 | 0 | 0.0 % | 0 |
| `ride3` | 232 | 17 | 0 | 0.0 % | 0 |
| `secrets` | 35 | 6 | 0 | 0.0 % | 0 |
| `story` | 361 | 52 | 0 | 0.0 % | 0 |
| `story2` | 936 | 6 | 0 | 0.0 % | 0 |
| `storyl` | 286 | 19 | 0 | 0.0 % | 0 |
| `then` | 3 | 2 | 0 | 0.0 % | 0 |
| `walk` | 24 | 15 | 0 | 0.0 % | 0 |
| `walk2` | 539 | 70 | 0 | 0.0 % | 0 |

## The causes, most frequent first

| Step | Cause (signature) | Failures | Of them flakes | Shards | Branches | On main | Last | Fixed by |
|---|---|---:|---:|---|---:|---:|---|---|
| `roads` | roads the drive to N | 27 | 2 | roads | 12 | 14 | 2026-12-10 | 7029ebc0f1 (11 commits; last: 7029ebc0 Merge commissions: photographs people ask for on the walk, ju) |
| `guide` | guide fN-hachiko-to-lift | 23 | 0 | guide1, guide4 | 5 | 13 | 2026-11-30 | 1e7f2c039a (7 commits; last: 1e7f2c03 Merge gate-cap: the draw gate counts every program new to the) |
| `ride` | ride ride from boarding to setting down N s, stopped N s | 20 | 0 | ride, ride1 | 7 | 14 | 2026-12-07 | b278fca623 (2 commits; last: b278fca6 Merge car-radio: a car radio on the walk, four stations of it) |
| `guide` | guide fN-lift-to-tanaka | 18 | 0 | guide1, guide5 | 6 | 7 | 2026-11-30 | 97da37aa5f (3 commits; last: 97da37aa Merge gate-full: the draw gate counts a transparent double-si) |
| `walk` | walk NxN, its third part: a fare: nobody hailed | 18 | 4 | walk4 | 14 | 3 | 2026-12-09 | 5c6b04dfc3 (2 commits; last: 5c6b04df Merge main-red-6: the walk's hailer waits out its warm-up on ) |
| `walk` | walk NxN: seated, you are not on anything drawn | 18 | 0 | walk2 | 9 | 6 | 2026-12-07 | d86e317f74 (19 commits; last: d86e317f Merge air: a light check through the towers' warning lights, ) |
| `clip` | clip | 17 | 0 | clip | 3 | 14 | 2026-11-21 | 5f91dd060f (16 commits; last: 5f91dd06 Merge claude/serene-keller-zjg5lp: a phone's lost context rel) |
| `roads` | roads the traffic: no queue stood for good: N vehicles stood N s within N m | 14 | 1 | roads | 7 | 8 | 2026-12-11 | c0056383b2 (11 commits; last: c0056383 Merge who-portraits: who you play opens on its two portraits ) |
| `ride` | ride the street's regulars: the press offered Q did not pick it up | 13 | 2 | ride2 | 11 | 1 | 2026-12-07 | b7ac59665a (3 commits; last: b7ac5966 Merge fare-taxi: the walk's fare beat takes the taxi it stand) |
| `launch` | launch every storage key in web/ is the page's own, bh-* | 12 | 0 | launch | 7 | 2 | 2026-12-06 | d9445237f6 (7 commits; last: d9445237 Merge shift: a night shift behind the corner shop's counter, ) |
| `walk` | walk NxN | 11 | 0 | walk, walk1 | 1 | 11 | 2026-11-24 | daebe49f26 (33 commits; last: daebe49f Merge hitch-record: a phone's hitches recorded beat by beat, ) |
| `guide` | guide | 10 | 0 | guide, guide1 | 3 | 8 | 2026-11-24 | b16ac0440f (63 commits; last: b16ac044 Merge cam-wall-217: the chase camera brought in front of a so) |
| `storyp` | storyp error: frame N: the camera waited N s of the job for the office's call | 10 | 1 | storyp | 4 | 7 | 2026-11-29 | 256f685455 (5 commits; last: 256f6854 Merge f6-phone: frame 1's checks read in the page what a busy) |
| `type` | type type N font sizes under the floor, N px for words and N for what is read | 10 | 0 | static | 6 | 0 | 2026-12-06 |  |
| `ride` | ride the walk's purse on NxN: no button N on the bar to be seen | 10 | 0 | ride3 | 5 | 3 | 2026-12-05 | 6bb7950471 (17 commits; last: 6bb79504 Merge purse-red: main's ride3 green again, the purse's harnes) |
| `pursuit` | pursuit tail, followed at N m: ended lost:made, not won:seen | 10 | 0 | pursuit | 3 | 1 | 2026-12-10 | 5227bd112a (22 commits; last: 5227bd11 Merge rail-fast: car_rail's page runs its frames without thei) |
| `gl` | gl | 9 | 0 | gl | 1 | 9 | 2026-11-17 | b398f9ad8e (7 commits; last: b398f9ad Merge main-green-2: a mustered walker leaves the scramble's c) |
| `story` | story stuck | 9 | 0 | story | 1 | 9 | 2026-11-16 | f6bd91b3f8 (24 commits; last: f6bd91b3 Merge story-pace: whole frames only for a still and the shutt) |
| `astc` | astc PATH: Error: page.evaluate: InvalidStateError: The source image could not be decoded. | 9 | 0 | astc | 1 | 9 | 2026-11-16 | 58407fb59e (6 commits; last: 58407fb5 Merge main-green: walkers keep off a footway through a wall, ) |
| `storyl` | storyl page: loaded again at N s: / | 9 | 0 | storyl | 1 | 9 | 2026-11-24 | 0fbe98f062 (23 commits; last: 0fbe98f0 Merge mac-live-load: a live host read twice, cold and again () |
| `gl` | gl as a N-unit GPU: load and title: counted N as it compiled, linked with N, in MeshStanda | 9 | 0 | gl | 1 | 9 | 2026-11-23 | b3388f0e18 (5 commits; last: b3388f0e Merge fix-batch-190: a batch's two textures counted among a p) |
| `story` | story the last card was not reached | 8 | 0 | story | 2 | 7 | 2026-11-18 | b08d303f74 (14 commits; last: b08d303f Merge claude/vigilant-edison-f2a3xw: tools/heli_flight.js's f) |
| `walk` | walk NxN: E | 8 | 0 | walk1, walk2 | 4 | 5 | 2026-12-09 | f7d7cbf90e (25 commits; last: f7d7cbf9 Merge pursuit: a taxi tailed and a phone snatcher chased on t) |
| `story` | story frame N: GPU memory, MB N over N at N-flight | 8 | 0 | story | 1 | 8 | 2026-11-29 | f077f1ce38 (4 commits; last: f077f1ce Merge f5-mem: the near crowd picked by the lens's distance in) |
| `mem` | mem N of N frames over the caps: Ns N ms: draws N programs new to the screen | 8 | 1 | mem | 7 | 1 | 2026-11-30 | 61e676d815 (20 commits; last: 61e676d8 Merge red817: the guide counts a point of his way he has gone) |
| `walk` | walk NxN: a fare: nobody hailed | 8 | 0 | walk2 | 3 | 6 | 2026-12-09 | 55667d79e9 (8 commits; last: 55667d79 Merge rail-cars: the cars' LED destinations in their own lamp) |
| `walk` | walk NxN, its third part: the shop board on the walk: standing true, moved when walked thr | 8 | 2 | walk4 | 6 | 3 | 2026-12-06 | 0d6ba0d954 (15 commits; last: 0d6ba0d9 Merge main-red-7: main's walk2 red at 05f310f5, cause by caus) |
| `audio` | audio the tunes' levels | 7 | 0 | audio | 3 | 4 | 2026-11-24 | 1197a2c784 (3 commits; last: 1197a2c7 Merge fix-tune-levels: tools/tune_levels.js decodes the cue i) |
| `roads` | roads the street watched | 7 | 0 | roads | 4 | 3 | 2026-12-04 | 11a18561f2 (6 commits; last: 11a18561 Merge walk-faults-5: hero levels' glass held by the solids (2) |
| `i18n` | iNn PATH is not as the style sheets make it: pythonN PATH --write | 7 | 0 | static | 5 | 0 | 2026-12-06 |  |
| `audio` | audio touched first on the title: aerial: N pieces of music at once | 7 | 1 | audio | 6 | 2 | 2026-12-07 | 61165804e3 (6 commits; last: 61165804 Merge seat-facing: the seated legs laid the way the body face) |
| `walk` | walk NxN: seated, at the first frame you are not on anything drawn | 7 | 0 | walk2 | 5 | 1 | 2026-12-09 | 4ec0aea08d (2 commits; last: 4ec0aea0 Merge hail-spread: a hail no longer hinges on one draw) |
| `budget` | budget frame N: GPU memory, MB N over N at N-said-go-call-the-office | 7 | 0 | budget | 1 | 7 | 2026-12-10 | ab0784f52f (19 commits; last: ab0784f5 Merge cut-heli: the helicopter's home cut out of game.js into) |
| `pursuit` | pursuit tail, followed at N m: never ended in N s | 7 | 0 | pursuit | 5 | 1 | 2026-12-10 | **not yet on main** |
| `budget` | budget frame N: GPU memory, MB N over N at N-said-stop-shown-hayase-tatsuo | 6 | 0 | budget | 1 | 6 | 2026-11-28 | 494758086e (11 commits; last: 49475808 Merge frame5-gpu: frame 5's GPU memory back under budget on b) |
| `story3` | storyN error: at N talk(s) the speaker's face was covered | 6 | 0 | story3 | 2 | 0 | 2026-11-30 |  |
| `mem` | mem N of N frames over the caps: Ns N ms: reads N programs' first use | 6 | 0 | mem | 4 | 0 | 2026-12-09 |  |
| `ride` | ride a fare: at the wheel of a taxi for hire, nobody of the crowd ahead comes to the kerb  | 6 | 1 | ride2, ride4 | 6 | 0 | 2026-12-09 |  |
| `ride` | ride | 6 | 2 | ride2 | 6 | 1 | 2026-12-05 | 87ace827d3 (5 commits; last: 87ace827 Merge cam-ceiling: the passage's corridor cut square at its m) |
| `walk` | walk NxN, its third part: pursuits: no taxi on the move to set your car behind | 6 | 2 | walk4 | 4 | 0 | 2026-12-11 |  |
| `not` | not llvmpipe: the browser checks will run on SwiftShader, about three times slower | 5 | 0 | clip, mem, ride | 2 | 4 | 2026-11-20 | 5d136c5cdb (2 commits; last: 5d136c5c Merge claude/sleepy-lamport-f8axxd: the checks' shaders kept ) |
| `budget` | budget frame N: triangles N M over N M at N-lift-rideN | 5 | 0 | budget | 1 | 5 | 2026-11-22 | 7c6e8b1704 (21 commits; last: 7c6e8b17 Merge walk-first-minute-146: the walk's first minute says wha) |
| `walk` | walk NxN: SKY GATE's hall: the frame is one flat tone | 5 | 0 | walk1, walk2 | 2 | 4 | 2026-11-24 | e0ff957788 (10 commits; last: e0ff9577 Merge budget-reach-131: a phone's beats counted before landin) |
| `budget` | budget clip wall: guide | 5 | 0 | budget | 1 | 5 | 2026-11-22 | dcad079ef6 (5 commits; last: dcad079e Merge claude/main-green-182: the guide off the roof's glass a) |
| `storyp` | storyp error: frame N: the lift's shot goes through a building between N,N,N and N,N,N | 5 | 0 | storyp | 1 | 5 | 2026-11-23 | dd4ebc5c19 (2 commits; last: dd4ebc5c Merge vercel-slash: no Vercel deployment of a branch with a s) |
| `astc` | astc | 5 | 0 | astc | 1 | 5 | 2026-11-23 | c5f651762a (4 commits; last: c5f65176 Merge fix-mates-umbrella: a friend with an umbrella of their ) |
| `roads` | roads ModuleNotFoundError: No module named Q | 5 | 0 | static | 1 | 5 | 2026-11-23 | 33bbec302f (13 commits; last: 33bbec30 Merge fix-umb-pbd: the guide off the planter's spread and a l) |
| `budget` | budget frame N: GPU memory, MB N over N at N-rainNs | 5 | 0 | budget | 3 | 3 | 2026-11-28 | 494758086e (57 commits; last: 49475808 Merge frame5-gpu: frame 5's GPU memory back under budget on b) |
| `guide` | guide fN-own-overtake | 5 | 0 | guide3 | 4 | 2 | 2026-11-30 | c1371376f7 (7 commits; last: c1371376 Merge chip-face: marks over people go at once in a talk; the ) |
| `ride` | ride from N, N: pick-up N, N, waiting after N s, stopped at N, N | 5 | 2 | ride2 | 5 | 0 | 2026-12-04 |  |
| `budget3` | budgetN error: at N talk(s) the speaker's face was covered | 5 | 0 | budget3 | 1 | 0 | 2026-11-28 |  |
| `pursuit` | pursuit tail, followed: no taxi of the traffic on the move to set your car behind | 5 | 0 | pursuit | 4 | 1 | 2026-12-11 | **not yet on main** |
| `levels` | levels PATH changed PATH: s: N rows changed | 5 | 3 | static | 4 | 1 | 2026-12-09 | 55667d79e9 (8 commits; last: 55667d79 Merge rail-cars: the cars' LED destinations in their own lamp) |
| `story` | story | 4 | 0 | story | 1 | 4 | 2026-11-18 | e8d3ceaf5e (19 commits; last: e8d3ceaf Merge claude/awesome-turing-dw49u3: drive and fly on the walk) |
| `mem` | mem | 4 | 0 | mem | 2 | 3 | 2026-12-04 | b53c3a5710 (3 commits; last: b53c3a57 Merge flaky-mem-159-141: the memory check reads one state on ) |
| `walk` | walk NxN: set out, and the walk never came to you | 4 | 0 | walk | 1 | 4 | 2026-11-19 | b695ef8bb8 (37 commits; last: b695ef8b Merge fix/checks-green-49: the browser checks on Ubuntu 24.04) |
| `shibuya:` | shibuya: GPU peak N MB | 4 | 0 | mem | 2 | 3 | 2026-12-04 | 50dfe9ad73 (11 commits; last: 50dfe9ad Merge cast-after-end: under the last card tonight's people go) |
| `story` | story clip wall: guide | 4 | 0 | story | 1 | 4 | 2026-11-22 | bd24cb8c35 (10 commits; last: bd24cb8c Merge claude/two-stories-164: the walk's line ends where it w) |
| `budget` | budget frame N: pixels shaded, canvases N over N at N-find | 4 | 0 | budget | 1 | 4 | 2026-11-23 | e2baa77508 (13 commits; last: e2baa775 Merge claude/confident-meitner-bekl5g: the chase camera stops) |
| `ride` | ride from N, N: pick-up N, N, coming after N s, stopped at N, N | 4 | 1 | ride, ride2 | 3 | 2 | 2026-12-04 | 473a8c63d6 (11 commits; last: 473a8c63 Merge crosswalk-wedges: each crossing bar stretched whole abo) |

## The latest flakes

| When | Shard | Commit | Branch | How | First FAIL line |
|---|---|---|---|---|---|
| 2026-12-11T02:54 | `walk4` | 978f60eccf | loose-atlas-phone | re-run passed | FAIL walk   800x500, its third part: FAIL pursuits: no taxi on the move to set your car behind   (see /home/runner/work/ |
| 2026-12-11T02:42 | `roads` | 39cbfb5a1f | ride-door | re-run passed | FAIL roads  the traffic: FAIL no queue stood for good: 14 vehicles stood 150 s within 250 m (3 at most)   (see /home/run |
| 2026-12-10T07:38 | `ctx` | 117a563c48 | fast-plays | another run passed |  |
| 2026-12-10T05:51 | `story3` | 7d9db9b159 | far-lights-281 | re-run passed | FAIL story3 error: frame 7's rain: a rim 0.45 m inside another canopy: #688 R_Female_Adult_01_khaki (far copy, standing  |
| 2026-12-10T02:45 | `walk4` | ab49d0aeff | deck-walk-212 | re-run passed | FAIL walk   800x500, its third part: FAIL pursuits: no taxi on the move to set your car behind   (see /home/runner/work/ |
| 2026-12-10T00:14 | `ride4` | ab30b8ad97 | commissions | re-run passed | FAIL ride   a fare: FAIL at the wheel of a taxi for hire, nobody of the crowd ahead comes to the kerb to hail it ({"none |
| 2026-12-09T22:54 | `static` | 96687066c6 | station-look | re-run passed | FAIL levels   FAIL cities/shibuya/scrsq_base.py changed web/data/shibuya/buildings.json: s: 10 rows changed (of building |
| 2026-12-09T22:34 | `story1` | 26098942f2 | hail-drift | re-run passed | FAIL story1 error: the guide's film ended with him 6.7 m from you   (see /home/runner/work/_temp/check/story1.log; STILL |
| 2026-12-09T22:24 | `static` | 26098942f2 | hail-drift | re-run passed | FAIL levels   FAIL cities/shibuya/scrsq_base.py changed web/data/shibuya/buildings.json: s: 10 rows changed (of building |
| 2026-12-09T22:07 | `static` | d617916b27 | rail-phone-mem | re-run passed | FAIL levels   FAIL cities/shibuya/scrsq_base.py changed web/data/shibuya/buildings.json: s: 10 rows changed (of building |
| 2026-12-09T21:46 | `hold` | f2985fb6d3 | root-yaw | re-run passed | FAIL hold   FAIL stopped at its time limit of 1800 s (tools/far_tone.js): not a finding about the page; the step is slow |
| 2026-12-09T12:00 | `walk4` | 6ef01c35c9 | rail-sound | re-run passed | FAIL walk   800x500, its third part: FAIL a fare: nobody hailed ({"near":112,"kerb":0,"way":0,"off":0,"stand":0,"tries": |
| 2026-12-07T02:56 | `flat` | d5ba191d04 | stage | re-run passed | FAIL flat   furnished on 390x844: FAIL beside the lamp, offered: null;FAIL furnish: 1 problems   (see /home/runner/work/ |
| 2026-12-06T21:30 | `ride2` | b415f1fed7 | pursuit | re-run passed | FAIL ride   FAIL stopped at its time limit of 1200 s (tools/car_rail.js): not a finding about the page; the step is slow |
| 2026-12-06T15:57 | `ride2` | d7572c18ab | stage | re-run passed | FAIL ride   the street's regulars: FAIL the press offered "Pick up" did not pick it up (now "", dialogue null; {"kind":" |
| 2026-12-06T14:10 | `ride2` | c9e4aba3d9 | ramen-rush | re-run passed | FAIL ride   the street's regulars: FAIL the press offered "Pick up" did not pick it up (now "", dialogue null; {"kind":" |
| 2026-12-05T07:24 | `ride2` | d7080edc29 | fare-taxi | re-run passed | FAIL ride      (see /home/runner/work/_temp/check/car-rail.log) |
| 2026-12-04T23:08 | `walk4` | a0ff48257e | far-tone | re-run passed | FAIL walk   800x500, its third part: FAIL your car on the walk: its pictures sent 13 s after they were asked for (over 1 |
| 2026-12-04T17:11 | `ride2` | 5b9064c9a1 | ride-kerb | re-run passed | FAIL ride      (see /home/runner/work/_temp/check/car-rail.log) |
| 2026-12-04T16:07 | `walk3` | 5b9064c9a1 | ride-kerb | re-run passed |  |
| 2026-12-04T13:49 | `walk4` | d79a6be7ef | locals-memory | re-run passed | FAIL walk   800x500, its third part: FAIL a fare: nobody hailed (undefined at 368, -1000) ({"meter0":"","sign":0,"why":" |
| 2026-12-04T12:27 | `audio` | 92366d3574 | bike | re-run passed | FAIL audio  touched first on the title: FAIL aerial: 2 pieces of music at once (the loading cue under the opening's own  |
| 2026-12-04T11:06 | `ride2` | a3f4ae8f59 | bike | re-run passed | FAIL ride   FAIL from 345, -985: pick-up 342.6, -1025.4, waiting after 13 s, stopped at 338.4, -1024.1; a rail between i |
| 2026-12-04T10:49 | `ride2` | 6446a00ab6 | fare-hail | re-run passed | FAIL ride   FAIL from 356, -1030: pick-up 353.8, -1064.4, coming after 150 s, stopped at 331, -992.9; held: {"why":"the  |
| 2026-12-04T10:46 | `ride2` | eabdbbcdf9 | city-voice | re-run passed | FAIL ride   the street's regulars: FAIL a second visit: Saki's greeting is "You waited with me last time. That's more th |
| 2026-12-04T10:36 | `walk4` | a3f4ae8f59 | bike | re-run passed | FAIL walk   800x500, its third part: FAIL the shop board on the walk: standing true, moved when walked through false, it |
| 2026-12-04T09:30 | `hold` | 0423abdcb6 | bike | re-run passed | FAIL hold     CHANGE walker 252 R_Female_Adult_08_f016 4.7 m (262 px): whole 169,151,151, far copy 185,142,129 (29);FAIL |
| 2026-12-04T07:51 | `walk4` | caa10af05e | claude/epic-mayer-ldm4yq | re-run passed | FAIL walk   800x500, its third part: FAIL a fare: nobody hailed ({"meter0":"空車For hire割増Look for a raised hand at the ke |
| 2026-12-04T07:13 | `walk4` | 13c9af2a35 | city-voice | re-run passed | FAIL walk   800x500, its third part: FAIL the shop board on the walk: standing true, moved when walked through false, it |
| 2026-12-04T06:33 | `ride2` | c3ab2685ae | wardrobe | re-run passed | FAIL ride   FAIL from 345, -985: pick-up 342.6, -1025.4, waiting after 14 s, stopped at 338.4, -1024.1; a rail between i |
| 2026-12-04T06:29 | `walk4` | 8bab5368cd | locals | re-run passed | FAIL walk   800x500, its third part: FAIL a fare: nobody hailed ({"meter0":"","sign":0,"why":"nobody hailed"})   (see /h |
| 2026-12-04T03:03 | `roads` | 4eb773c900 | wardrobe | re-run passed | FAIL roads  the drive to 109:   (start 1; see /home/runner/work/_temp/check/roads-drive.log; the first run /home/runner/ |
| 2026-11-30T09:21 | `roads` | f26fd72cd9 | pass-room | re-run passed | FAIL roads  the drive to 109:   (start 1; see /home/runner/work/_temp/check/roads-drive.log; the first run /home/runner/ |
| 2026-11-30T09:16 | `mem` | c11759cba4 | vis-air | re-run passed | FAIL mem    1 of 47 frames over the caps: 46.2s 93 ms: draws 7 programs new to the screen (cap 6)   (see /home/runner/wo |
| 2026-11-30T09:01 | `walk1` | f26fd72cd9 | pass-room | re-run passed | FAIL walk   the ways in (desk, docs/UX.md): FAIL desk walk: not in after 5 presses (on "menu");FAIL 1 (stills in /home/r |
| 2026-11-30T01:02 | `budget2` | cc94de8359 | red774 | re-run passed | FAIL budget2 error: at 1 talk(s) the speaker's face was covered (Hayase Tatsuo at frame 5 stop: b "Talk · 6 m" 14%)   (s |
| 2026-11-29T20:19 | `walk4` | 5c1f27205f | stall3 | another run passed | FAIL walk   800x500, its third part: FAIL SKY GATE's hall is not drawn round you in its lobby ({"state":"loading","shown |
| 2026-11-29T17:45 | `storyp` | 44c7176dd0 | main | another run passed | FAIL storyp error: frame 1: the camera waited 52.4 s of the job for the office's call (docs/UX.md F6: 25 s at most)   (s |
| 2026-11-25T07:06 | `budget1` | 544e54a936 | main | re-run passed | FAIL budget1 error: frame 1: raised from 63 degrees off, the camera does not come up on the thing (at -5.37, 0.29; {"sub |

## Steps tools/check.sh passed as FLAKY (in failed shards' logs)

| Shard | Step | Times |
|---|---|---:|
| `roads` | FLAKY roads the drive to N | 3 |
