# The checks' failures

Written by `python3 tools/mine_failures.py` from every run of `.github/workflows/checks.yml` (2605 runs, 2026-11-16 to 2026-12-21; made 2026-12-21T23:13Z). Do not edit by hand: run it again. Why it exists:
docs/LEARNING.md, "Mine the failures". The data behind it is `docs/failures.json`.

A **flake** is a shard that failed and passed on the same commit (a re-run of the job, or another run of the
commit): a noisy reward. Its **flake rate** is flakes over the shard's runs. A **cause** is a FAIL line with its
numbers, paths and ids taken out; its **fix** is the first later run of main, on a commit that contains the failing one, where the
shard passed; "relapsed" counts its failures on main after main had passed it on a commit containing an earlier failure,
on commits containing that pass: a fix that did not hold (by the commits' history, never the clock).

## The flakiest checks

| Shard | Runs | Failed | Flakes | Flake rate | Steps passed as FLAKY |
|---|---:|---:|---:|---:|---:|
| `pursuit` | 314 | 118 | 7 | 2.2 % | 0 |
| `roads` | 516 | 201 | 9 | 1.7 % | 7 |
| `ride2` | 855 | 110 | 14 | 1.6 % | 0 |
| `walk4` | 1156 | 92 | 17 | 1.5 % | 0 |
| `ride4` | 450 | 26 | 5 | 1.1 % | 0 |
| `flat` | 345 | 11 | 3 | 0.9 % | 0 |
| `guide4` | 349 | 22 | 3 | 0.9 % | 0 |
| `budgetm1` | 231 | 10 | 2 | 0.9 % | 0 |
| `ride3` | 585 | 52 | 4 | 0.7 % | 0 |
| `hold` | 318 | 19 | 2 | 0.6 % | 0 |
| `finds` | 181 | 21 | 1 | 0.6 % | 0 |
| `ride5` | 211 | 20 | 1 | 0.5 % | 0 |
| `story1` | 1417 | 45 | 6 | 0.4 % | 0 |
| `ride1` | 943 | 35 | 4 | 0.4 % | 0 |
| `story2` | 1399 | 30 | 4 | 0.3 % | 0 |
| `audio` | 394 | 35 | 1 | 0.3 % | 0 |
| `budget` | 360 | 70 | 1 | 0.3 % | 0 |
| `storyp` | 333 | 39 | 1 | 0.3 % | 0 |
| `mem` | 1340 | 67 | 3 | 0.2 % | 0 |
| `static` | 1741 | 108 | 3 | 0.2 % | 0 |
| `budget2` | 1274 | 28 | 2 | 0.2 % | 0 |
| `i18n` | 923 | 14 | 2 | 0.2 % | 0 |
| `budget1` | 1277 | 58 | 1 | 0.1 % | 0 |
| `ctx` | 1099 | 4 | 1 | 0.1 % | 0 |
| `story3` | 1401 | 30 | 1 | 0.1 % | 0 |
| `walk1` | 1335 | 44 | 1 | 0.1 % | 0 |
| `walk2` | 760 | 102 | 1 | 0.1 % | 0 |
| `walk3` | 1197 | 11 | 1 | 0.1 % | 0 |
| `air` | 71 | 2 | 0 | 0.0 % | 0 |
| `astc` | 114 | 15 | 0 | 0.0 % | 0 |
| `budget3` | 1279 | 30 | 0 | 0.0 % | 0 |
| `budgetm2` | 231 | 4 | 0 | 0.0 % | 0 |
| `budgetm3` | 235 | 4 | 0 | 0.0 % | 0 |
| `clip` | 475 | 18 | 0 | 0.0 % | 0 |
| `gates` | 14 | 4 | 0 | 0.0 % | 0 |
| `gl` | 497 | 26 | 0 | 0.0 % | 0 |
| `guide` | 14 | 5 | 0 | 0.0 % | 0 |
| `guide1` | 461 | 31 | 0 | 0.0 % | 0 |
| `guide2` | 429 | 3 | 0 | 0.0 % | 0 |
| `guide3` | 353 | 6 | 0 | 0.0 % | 0 |
| `guide5` | 356 | 12 | 0 | 0.0 % | 0 |
| `launch` | 728 | 24 | 0 | 0.0 % | 0 |
| `look` | 373 | 2 | 0 | 0.0 % | 0 |
| `night` | 22 | 12 | 0 | 0.0 % | 0 |
| `ride` | 237 | 14 | 0 | 0.0 % | 0 |
| `ride6` | 30 | 4 | 0 | 0.0 % | 0 |
| `secrets` | 141 | 8 | 0 | 0.0 % | 0 |
| `sidep` | 18 | 5 | 0 | 0.0 % | 0 |
| `story` | 395 | 52 | 0 | 0.0 % | 0 |
| `storyl` | 320 | 19 | 0 | 0.0 % | 0 |
| `talk` | 1 | 1 | 0 | 0.0 % | 0 |
| `then` | 3 | 2 | 0 | 0.0 % | 0 |
| `walk` | 27 | 17 | 0 | 0.0 % | 0 |

## The causes, most frequent first

| Step | Cause (signature) | Failures | Of them flakes | Shards | Branches | On main | Last | Fixed by |
|---|---|---:|---:|---|---:|---:|---|---|
| `roads` | roads the drive to N | 41 | 2 | roads | 21 | 18 | 2026-12-21 | **not yet on main** |
| `budget` | budget frame N: GPU memory, MB N over N at BEAT | 34 | 0 | budget, budget1, budget3 | 6 | 27 | 2026-12-11 | d6ab10cbd1 (21 commits; last: d6ab10cb Merge rail-saloon: the trains' saloons as the cars have them,); **relapsed 18 times on main**; closed 2026-12-12, nothing left to fix (docs/failures_closed.json) |
| `roads` | roads the ScrambleQs turns, N at a time and N at most | 30 | 1 | roads | 17 | 3 | 2026-12-17 | 8edf0eacd4 (91 commits; last: 8edf0eac Merge walk-drawn-tiles: the walk stands on the city's tiles a); **relapsed 1 times on main** |
| `ride` | ride car_rail: N of N drives the rails had to stop ended with a rail inside the car | 29 | 3 | ride2 | 20 | 2 | 2026-12-21 | debc216b1a (53 commits; last: debc216b Merge ground-before-level: before a hero level is shown, the ); **relapsed 1 times on main** |
| `pursuit` | pursuit the check's counterexample: a tail whose taxi was held where it stands ended lost: | 28 | 0 | pursuit | 15 | 6 | 2026-12-13 | fd552a3adc (40 commits; last: fd552a3a The set-up baked again, from the page at this commit); **relapsed 5 times on main** |
| `guide` | guide fN-hachiko-to-lift | 27 | 1 | guide1, guide4 | 8 | 13 | 2026-12-12 | 1e7f2c039a (7 commits; last: 1e7f2c03 Merge gate-cap: the draw gate counts every program new to the); **relapsed 12 times on main** |
| `ride` | ride ride from boarding to setting down N s, stopped N s | 25 | 1 | ride, ride1 | 12 | 14 | 2026-12-12 | b278fca623 (10 commits; last: b278fca6 Merge car-radio: a car radio on the walk, four stations of it); **relapsed 10 times on main** |
| `roads` | roads the traffic: no queue stood for good: N vehicles stood N s within N m | 23 | 2 | roads | 16 | 8 | 2026-12-14 | c0056383b2 (22 commits; last: c0056383 Merge who-portraits: who you play opens on its two portraits ); **relapsed 6 times on main** |
| `pursuit` | pursuit tail, followed at N m: never ended in N s | 22 | 1 | pursuit | 15 | 5 | 2026-12-13 | e521858a67 (91 commits; last: e521858a Keep only a branch's newest failure record); **relapsed 4 times on main** |
| `roads` | roads a stray in the Scramble's road: arm N by its first car, N degrees round from its nos | 20 | 0 | roads | 12 | 0 | 2026-12-18 |  |
| `walk` | walk NxN, its third part: pursuits: no taxi on the move to set your car behind | 19 | 5 | walk4 | 17 | 0 | 2026-12-14 |  |
| `guide` | guide fN-lift-to-tanaka | 18 | 0 | guide1, guide5 | 6 | 7 | 2026-11-30 | 97da37aa5f (3 commits; last: 97da37aa Merge gate-full: the draw gate counts a transparent double-si); **relapsed 6 times on main** |
| `walk` | walk NxN, its third part: a fare: nobody hailed | 18 | 4 | walk4 | 14 | 3 | 2026-12-09 | 5c6b04dfc3 (2 commits; last: 5c6b04df Merge main-red-6: the walk's hailer waits out its warm-up on ); **relapsed 1 times on main** |
| `ride` | ride a fare: at the wheel of a taxi for hire, nobody of the crowd ahead comes to the kerb  | 18 | 1 | ride2, ride4 | 16 | 2 | 2026-12-13 | **not yet on main** |
| `walk` | walk NxN: seated, you are not on anything drawn | 18 | 0 | walk2 | 9 | 6 | 2026-12-07 | d86e317f74 (19 commits; last: d86e317f Merge air: a light check through the towers' warning lights, ); **relapsed 4 times on main** |
| `roads` | roads a car let into a box its way out could not hold: junction N out by its arm N | 17 | 1 | roads | 12 | 3 | 2026-12-13 | fd552a3adc (40 commits; last: fd552a3a The set-up baked again, from the page at this commit) |
| `story` | story N:N | 17 | 3 | story1, story2, story3 | 14 | 0 | 2026-12-14 |  |
| `roads` | roads a stray in the ScrambleQ green began, off the road in N s | 16 | 2 | roads | 15 | 1 | 2026-12-19 | **not yet on main** |
| `ride` | ride the walk's purse on NxN: no button N on the bar to be seen | 15 | 0 | ride3 | 9 | 3 | 2026-12-13 | 6bb7950471 (20 commits; last: 6bb79504 Merge purse-red: main's ride3 green again, the purse's harnes) |
| `pursuit` | pursuit tail, followed at N m: ended lost:made, not won:seen | 14 | 1 | pursuit | 7 | 1 | 2026-12-11 | 5227bd112a (22 commits; last: 5227bd11 Merge rail-fast: car_rail's page runs its frames without thei) |
| `budget` | budget N:N | 14 | 0 | budget, budget1, budget2, budget3 | 8 | 0 | 2026-12-21 |  |
| `ride` | ride the street's regulars: the press offered Q did not pick it up | 13 | 2 | ride2 | 11 | 1 | 2026-12-07 | b7ac59665a (3 commits; last: b7ac5966 Merge fare-taxi: the walk's fare beat takes the taxi it stand) |
| `ride` | ride the walk's purse on NxN: the walk never came to rest | 13 | 1 | ride3 | 11 | 1 | 2026-12-13 | 59f48f4a6e (6 commits; last: 59f48f4a Merge nonbei: a night behind the counter of a six-seat bar in) |
| `budget` | budget error: at N talk(s) the speaker's face was covered | 12 | 2 | budget1, budget2, budget3 | 4 | 0 | 2026-12-11 |  |
| `mem` | mem N of N frames over the caps: Ns N ms: draws N programs new to the screen | 12 | 2 | mem | 11 | 1 | 2026-12-13 | 61e676d815 (22 commits; last: 61e676d8 Merge red817: the guide counts a point of his way he has gone) |
| `launch` | launch every storage key in web/ is the page's own, bh-* | 12 | 0 | launch | 7 | 2 | 2026-12-06 | d9445237f6 (7 commits; last: d9445237 Merge shift: a night shift behind the corner shop's counter, ) |
| `walk` | walk NxN | 11 | 0 | walk, walk1 | 1 | 11 | 2026-11-24 | daebe49f26 (33 commits; last: daebe49f Merge hitch-record: a phone's hitches recorded beat by beat, ); **relapsed 2 times on main** |
| `story` | story frame N: GPU memory, MB N over N at BEAT | 11 | 0 | story | 1 | 11 | 2026-11-29 | f077f1ce38 (4 commits; last: f077f1ce Merge f5-mem: the near crowd picked by the lens's distance in); **relapsed 10 times on main**; closed 2026-12-12, nothing left to fix (docs/failures_closed.json) |
| `walk` | walk the ways in | 11 | 1 | walk1, walk2 | 11 | 1 | 2026-12-14 | f077f1ce38 (4 commits; last: f077f1ce Merge f5-mem: the near crowd picked by the lens's distance in) |
| `bake` | bake map: the set-up's output changed: rebake with `node PATH` | 11 | 0 | mem | 9 | 1 | 2026-12-12 | 13dbb94999 (277 commits; last: 13dbb949 Merge rail-window: the saloons' windows the brightest thing o) |
| `pilot_knot:` | pilot_knot: queue: your car on the autopilot ended its drive N m from N,N at N s, after th | 11 | 0 | roads | 4 | 0 | 2026-12-21 |  |
| `clip` | clip walkers inside a building's wall | 10 | 0 | clip | 2 | 9 | 2026-11-17 | b398f9ad8e (7 commits; last: b398f9ad Merge main-green-2: a mustered walker leaves the scramble's c) |
| `guide` | guide | 10 | 0 | guide, guide1 | 3 | 8 | 2026-11-24 | b16ac0440f (63 commits; last: b16ac044 Merge cam-wall-217: the chase camera brought in front of a so); **relapsed 3 times on main** |
| `shibuya:` | shibuya: GPU peak N MB | 10 | 0 | mem | 5 | 3 | 2026-12-13 | 50dfe9ad73 (11 commits; last: 50dfe9ad Merge cast-after-end: under the last card tonight's people go); **relapsed 2 times on main** |
| `walk` | walk NxN: E | 10 | 0 | walk1, walk2 | 5 | 6 | 2026-12-11 | 4a61ec295b (27 commits; last: 4a61ec29 Merge footway-road: footways moved out of the surveyed carria); **relapsed 3 times on main** |
| `story` | story error: at N talk(s) the speaker's face was covered | 10 | 0 | story1, story2, story3 | 2 | 0 | 2026-11-30 |  |
| `roads` | roads the street watched | 10 | 0 | roads | 7 | 3 | 2026-12-13 | 11a18561f2 (6 commits; last: 11a18561 Merge walk-faults-5: hero levels' glass held by the solids (2); **relapsed 1 times on main** |
| `storyp` | storyp error: frame N: the camera waited N s of the job for the office's call | 10 | 1 | storyp | 4 | 7 | 2026-11-29 | 256f685455 (16 commits; last: 256f6854 Merge f6-phone: frame 1's checks read in the page what a busy) |
| `type` | type type N font sizes under the floor, N px for words and N for what is read | 10 | 0 | static | 6 | 0 | 2026-12-06 |  |
| `story` | story error: a dead moment: frame N, PATH, N s of the game's with nothing on the screen to | 10 | 3 | story2 | 9 | 1 | 2026-12-13 | e521858a67 (1 commits; last: e521858a Keep only a branch's newest failure record) |
| `budget` | budget the story's screens on a phone: N-after touch NxN words N | 10 | 0 | budget1, budget2, budget3 | 6 | 0 | 2026-12-14 |  |
| `budget` | budget clip sunk: you / L Foot, N m deep | 10 | 0 | budget1, budget2 | 7 | 1 | 2026-12-14 | **not yet on main** |
| `gl` | gl | 9 | 0 | gl | 1 | 9 | 2026-11-17 | b398f9ad8e (7 commits; last: b398f9ad Merge main-green-2: a mustered walker leaves the scramble's c); **relapsed 3 times on main** |
| `story` | story stuck | 9 | 0 | story | 1 | 9 | 2026-11-16 | f6bd91b3f8 (24 commits; last: f6bd91b3 Merge story-pace: whole frames only for a still and the shutt) |
| `astc` | astc PATH: Error: page.evaluate: InvalidStateError: The source image could not be decoded. | 9 | 0 | astc | 1 | 9 | 2026-11-16 | 58407fb59e (6 commits; last: 58407fb5 Merge main-green: walkers keep off a footway through a wall, ) |
| `storyl` | storyl page: loaded again at N s: / | 9 | 0 | storyl | 1 | 9 | 2026-11-24 | 0fbe98f062 (23 commits; last: 0fbe98f0 Merge mac-live-load: a live host read twice, cold and again (); **relapsed 7 times on main**; closed 2026-12-12, nothing left to fix (docs/failures_closed.json) |
| `gl` | gl as a N-unit GPU: load and title: counted N as it compiled, linked with N, in MeshStanda | 9 | 0 | gl | 1 | 9 | 2026-11-23 | b3388f0e18 (5 commits; last: b3388f0e Merge fix-batch-190: a batch's two textures counted among a p) |
| `roads` | roads the Scramble's flow: junction N arm N: N of N greens with a queue passed nobody | 9 | 0 | roads | 6 | 1 | 2026-12-13 | 513f53edd0 (8 commits; last: 513f53ed Merge fare-again: a hail asked again looks only at the kerb a) |
| `pursuit` | pursuit snatch, cut off by car: ended lost:rammed, not won:caught | 9 | 1 | pursuit | 8 | 2 | 2026-12-13 | e521858a67 (17 commits; last: e521858a Keep only a branch's newest failure record); **relapsed 1 times on main** |
| `mem` | mem title: a phone's title took N s on fastNg and CPU xN | 9 | 0 | mem | 6 | 1 | 2026-12-12 | 513f53edd0 (8 commits; last: 513f53ed Merge fare-again: a hail asked again looks only at the kerb a) |
| `ride` | ride the night shift on NxN: shift harness: page.waitForFunction: Timeout Nms exceeded. | 9 | 1 | ride3 | 6 | 0 | 2026-12-13 |  |
| `story` | story the last card was not reached | 8 | 0 | story | 2 | 7 | 2026-11-18 | b08d303f74 (14 commits; last: b08d303f Merge vigilant-edison-f2a3xw: tools/heli_flight.js's film cou); **relapsed 2 times on main** |
| `story` | story frame N: textures, MB N over N at BEAT | 8 | 0 | story, story1, story2, story3 | 5 | 2 | 2026-11-29 | f4d597eb02 (2 commits; last: f4d597eb Merge first-nudge: frame 1's camera, offered and not taken, i) |
| `walk` | walk NxN: a fare: nobody hailed | 8 | 0 | walk2 | 3 | 6 | 2026-12-09 | 55667d79e9 (8 commits; last: 55667d79 Merge rail-cars: the cars' LED destinations in their own lamp); **relapsed 3 times on main** |
| `walk` | walk NxN, its third part: the shop board on the walk: standing true, moved when walked thr | 8 | 2 | walk4 | 6 | 3 | 2026-12-06 | 0d6ba0d954 (15 commits; last: 0d6ba0d9 Merge main-red-7: main's walk2 red at 05f310f5, cause by caus) |
| `walk` | walk NxN, its third part: your car on the walk: its pictures sent N s after they were aske | 8 | 4 | walk4 | 7 | 0 | 2026-12-13 |  |
| `ride` | ride from N, N: rail at the door | 8 | 0 | ride2 | 5 | 2 | 2026-12-12 | 71aea039c3 (7 commits; last: 71aea039 Merge verify-verifiers: a counterexample for every check, car) |
| `pursuit` | pursuit tail, followed at N m: ended lost:gone, not won:seen | 8 | 0 | pursuit | 5 | 2 | 2026-12-11 | 3a222e1495 (36 commits; last: 3a222e14 Merge far-copy-px: a walker's fine far copy drawn only while ) |
| `story` | story clip sunk: you / L Foot, N m deep | 8 | 0 | story1, story2 | 5 | 0 | 2026-12-14 |  |
| `launch` | launch the opening NxN: after the first print the story's name did not fall once as the fr | 8 | 0 | launch | 7 | 0 | 2026-12-14 |  |

## Closed: looked into, nothing left to fix

No failure since, nothing to change (`docs/failures_closed.json`); a failure after the day reopens it.

| Step | Cause | Closed | Why |
|---|---|---|---|
| `budget` | budget frame N: GPU memory, MB N over N at BEAT | 2026-12-12 | The phone's beats over their GPU memory budget on main, last on 11 December: frame 5's opening beats (262.1 to 264.1 MB over 262, 9 to 11 December) and frame 7's walk away (253.3 over 253) among them. A play from the title still holds frame 4's set at frame 5's boarding, the 9 December rail added 4 to 6 MB, and the crowd's characters nobody draws held 6 to 8 MB more. phone-budget (c6ac2d02, issue 314) lets those go sooner on a phone and counts the budget with the crowd's share apart; main's budget has passed every run since. Frame 5 measured from a kept case at main 2bb54049: 242.8 of 262 with the crowd apart; entered from frame 4 (budget-enter), 246.9. |
| `story` | story frame N: GPU memory, MB N over N at BEAT | 2026-12-12 | The desktop's frame 5 at the flight, eight failures on main from 27 to 29 November, the seven relapses among them; f5-mem (f077f1ce: the near crowd picked by the lens's distance in three dimensions, frame 5's desktop budget set again) and none since in a story or budget shard. Its phone twin is the budget cluster beside it. |
| `storyl` | storyl page: loaded again at N s: / | 2026-12-12 | Nine failures on main, 22 to 24 November, none since: no failed story or budget shard from 1 December and no passed story shard from 8 December logs a page loaded again, and main's two storyl failures since were other causes (frame 3's second print, the guide's film). The bare path is a plain location.reload(), and unasked, 1189 s into the losing branches on llvmpipe, it reads as web/glcare.js giving up a WebGL context that did not come back in 8 s: the renderer's memory late in a long play. Inferred from the code; the November logs were not read again. |

## The latest flakes

| When | Shard | Commit | Branch | How | First FAIL line |
|---|---|---|---|---|---|
| 2026-12-21T10:04 | `budgetm1` | 013d7c9ab0 | train-probe | another run passed | FAIL budgetm1 error: a dead moment: frame 1, after/, 5.1 s of the game's with nothing on the screen to read, do or watch |
| 2026-12-21T05:37 | `ride2` | 013d7c9ab0 | train-5-next | another run passed | FAIL ride   FAIL car_rail: 1 of 76 drives the rails had to stop ended with a rail inside the car   (see /home/runner/wor |
| 2026-12-21T05:30 | `budgetm1` | 013d7c9ab0 | train-5-next | another run passed | FAIL budgetm1 FAIL 1-said-stop-talk-a-voice: the guide {"made":true,"dog":true,"ready":true,"shown":true,"inScene":true, |
| 2026-12-20T02:21 | `budget` | 7c286a8599 | car-tail-all | another run passed | FAIL budget error: the guide's film ended with him 7.4 m from you ({"state":"wait","to":[364,-982.4],"at":[370.2,-1009.9 |
| 2026-12-17T08:31 | `roads` | 293f5ce66b | train-5-next | re-run passed | FAIL roads  the Scramble's flow: FAIL junction 801: the crowd in its carriageway in the traffic's turns, 0.3 at a time a |
| 2026-12-17T07:29 | `guide4` | 293f5ce66b | train-5-next | re-run passed | FAIL guide  FAIL f7-hachiko-to-kerb {"heldAt":null,"heldOff":null,"heldGain":null,"surf_ms":245,"surfN":5,"frames":4802, |
| 2026-12-14T02:35 | `guide4` | a594e80cdd | walk-floor | re-run passed | FAIL guide  FAIL f7-hachiko-to-kerb {"heldAt":null,"heldOff":null,"heldGain":null,"surf_ms":2211,"surfN":66,"frames":365 |
| 2026-12-13T23:03 | `finds` | 62305aff27 | phone-gap | re-run passed | FAIL finds  (1440x900) FAIL stamp_ginza: no stamp offered at the stand (nothing; you at 559.05,-1050.57,17.31 in foot, 2 |
| 2026-12-13T19:50 | `story1` | e18b997354 | harness-325 | re-run passed | FAIL story1 3.6:1 (worst tenth 1.99, wants 4.5) #g-toasts .g-toast on paving [desk-2-after-paving] "A shoeshine boy's bo |
| 2026-12-13T17:06 | `ride1` | 57bd91a89f | world-clock | re-run passed | FAIL ride   a person beside its way: FAIL no ride came at speed along a way with the carriageway beside it ([{"why":"no  |
| 2026-12-13T15:53 | `walk4` | 15855b9e25 | phone-fit | re-run passed | FAIL walk   800x500, its third part: FAIL your car on the walk: its pictures sent 15 s after they were asked for (over 1 |
| 2026-12-13T15:45 | `ride4` | c95e557dcd | train-4 | re-run passed | FAIL ride   the street's regulars: FAIL a second visit: Saki's greeting is "null", not the one for what she remembers (" |
| 2026-12-13T15:45 | `ride4` | c95e557dcd | train-4 | re-run passed | FAIL ride   the street's regulars: FAIL a second visit: Saki's greeting is "null", not the one for what she remembers (" |
| 2026-12-13T15:30 | `ride2` | e25f219137 | route-gentle | re-run passed | FAIL ride   FAIL car_rail: 1 of 74 drives the rails had to stop ended with a rail inside the car   (see /home/runner/wor |
| 2026-12-13T15:07 | `walk4` | e25f219137 | route-gentle | re-run passed | FAIL walk   800x500, its third part: FAIL your car on the walk: its pictures sent 15 s after they were asked for (over 1 |
| 2026-12-13T15:02 | `roads` | 00337b0675 | kerb-twins | re-run passed | FAIL roads  a car let into a box its way out could not hold: FAIL only 0 piece(s) judged with a car come onto them under |
| 2026-12-13T14:24 | `i18n` | 4cbb9b16a2 | gl-fit | re-run passed | FAIL i18n   zh-desk: no first talk in 4 minutes;ja-desk: no first talk in 4 minutes   (see /home/runner/work/_temp/check |
| 2026-12-13T14:17 | `walk4` | 4cbb9b16a2 | gl-fit | re-run passed | FAIL walk   800x500, its third part: FAIL your car on the walk: its pictures sent 22 s after they were asked for (over 1 |
| 2026-12-13T13:50 | `ride3` | 77da4f6237 | press-ontop | re-run passed | FAIL ride   the night shift on 1440x900: FAIL shift harness: page.waitForFunction: Timeout 90000ms exceeded.   (see /hom |
| 2026-12-13T13:21 | `flat` | c7beebd0b3 | walk-hold | re-run passed | FAIL flat   furnished on 390x844: FAIL "Arrange the room" not offered in the room ({"a":"Arrange the room","shown":false |
| 2026-12-13T11:37 | `ride1` | 023cd1a183 | train-3 | re-run passed | FAIL ride   a person beside its way: FAIL no ride came at speed along a way with the carriageway beside it ([{"why":"no  |
| 2026-12-13T11:35 | `story1` | 023cd1a183 | train-3 | re-run passed | FAIL story1 4.45:1 (worst tenth 4.45, wants 4.5) #g-story-chip on paving [desk-2-after-paving] "Time runs again";2.97:1  |
| 2026-12-13T10:11 | `story1` | 023cd1a183 | train-3 | re-run passed | FAIL story1 4.18:1 (worst tenth 4.18, wants 4.5) #g-story-chip on paving [desk-3-after-paving] "Time runs again";2.75:1  |
| 2026-12-13T09:59 | `roads` | 023cd1a183 | train-3 | re-run passed | FAIL roads  the Scramble's flow: FAIL junction 801: a cycle of 134.0 s (130 at most)   (see /home/runner/work/_temp/chec |
| 2026-12-13T09:57 | `ride3` | 023cd1a183 | train-3 | re-run passed | FAIL ride   a night at the bar on 1440x900: FAIL the walk never came to rest (a talk or a shot still up);FAIL before the |
| 2026-12-13T09:46 | `ride1` | 023cd1a183 | train-3 | re-run passed | FAIL ride   the ramen rush on 1440x900: FAIL the rush's door is not on its building's front as drawn (the front [5.39,"g |
| 2026-12-13T08:22 | `pursuit` | 007db3177b | play-minute | re-run passed | FAIL pursuit (1440x900, blue, rain) FAIL snatch, stood in its way on foot: ended lost:gone, not won:caught ({"phase":"en |
| 2026-12-13T07:52 | `i18n` | 007db3177b | play-minute | re-run passed | FAIL i18n   zh-desk: no first talk in 4 minutes;ja-desk: no first talk in 4 minutes   (see /home/runner/work/_temp/check |
| 2026-12-13T07:09 | `ride3` | 007db3177b | play-minute | re-run passed | FAIL ride   the walk's purse on 1440x900: FAIL the walk never came to rest;FAIL before a machine the offer is "null";FAI |
| 2026-12-13T05:30 | `roads` | 3d0fc8dbe2 | train-3 | re-run passed | FAIL roads  a car off its way across a box: 470,-722: 6121 car-steps in a box, 0 over 0.5 m off the way (0.0%), 254 from |
| 2026-12-13T04:08 | `pursuit` | fd552a3adc | train-2 | another run passed | FAIL pursuit (1440x900, blue, rain) FAIL snatch, cut off by car: ended lost:rammed, not won:caught ({"phase":"end","resu |
| 2026-12-13T03:48 | `roads` | fd552a3adc | train-2 | another run passed | FAIL roads  a stray in the Scramble's road: FAIL arm 4 1.7 m out: set down at 377.7,-973.6 as the cars' green began, off |
| 2026-12-13T02:21 | `pursuit` | 56381ff19b | ride-pass | re-run passed | FAIL pursuit (1440x900, blue, rain) FAIL tail, sat on its bumper: never ended in 120.2 s ({"phase":"tail","result":"","r |
| 2026-12-13T01:24 | `ride4` | 56381ff19b | ride-pass | re-run passed | FAIL ride   the pastimes: FAIL page.evaluate: TypeError: Cannot read properties of null (reading 'hidden') /     at eval |
| 2026-12-13T01:17 | `ride2` | 56381ff19b | ride-pass | re-run passed | FAIL ride   FAIL car_rail: 1 of 84 drives the rails had to stop ended with a rail inside the car   (see /home/runner/wor |
| 2026-12-13T01:04 | `walk4` | 56381ff19b | ride-pass | re-run passed | FAIL walk   800x500, its third part: FAIL pursuits: no taxi on the move to set your car behind {"taxis":26,"noPlace":69, |
| 2026-12-13T00:55 | `story2` | 56381ff19b | ride-pass | re-run passed | FAIL story2 error: a dead moment: frame 5, go/flight, 5.1 s of the game's with nothing on the screen to read, do or watc |
| 2026-12-12T21:53 | `ride5` | 6a9507c7ab | train-1 | re-run passed | FAIL ride   from the street to the stage on 390x844: FAIL playing at the pitch did not offer the instruments (null);FAIL |
| 2026-12-12T17:05 | `guide4` | 23e6c793fd | west-terminal | re-run passed | FAIL guide  FAIL f4-hachiko-to-lift {"heldAt":[378.53,-1012.09,19,[[378.5,-1012.1],[378.5,-1026.7],[379,-1028.5],[379.3, |
| 2026-12-12T16:26 | `mem` | 5f07425844 | warm-cut | re-run passed | FAIL mem    1 of 26 frames over the caps: 47.2s 75 ms: draws 8 programs new to the screen (cap 6)   (see /home/runner/wo |

## Steps tools/check.sh passed as FLAKY (in failed shards' logs)

| Shard | Step | Times |
|---|---|---:|
| `roads` | FLAKY roads the drive to N | 7 |
