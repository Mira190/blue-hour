# The checks' failures

Written by `python3 tools/mine_failures.py` from every run of `.github/workflows/checks.yml` (1735 runs, 2026-11-16 to 2026-12-12; made 2026-12-12T03:12Z). Do not edit by hand: run it again. Why it exists:
docs/LEARNING.md, "Mine the failures". The data behind it is `docs/failures.json`.

A **flake** is a shard that failed and passed on the same commit (a re-run of the job, or another run of the
commit): a noisy reward. Its **flake rate** is flakes over the shard's runs. A **cause** is a FAIL line with its
numbers, paths and ids taken out; its **fix** is the first later run of main, on a commit that contains the failing one, where the
shard passed; "relapsed" counts its failures on main after main had passed it on a commit containing an earlier failure,
on commits containing that pass: a fix that did not hold (by the commits' history, never the clock).

## The flakiest checks

| Shard | Runs | Failed | Flakes | Flake rate | Steps passed as FLAKY |
|---|---:|---:|---:|---:|---:|
| `pursuit` | 156 | 77 | 4 | 2.6 % | 0 |
| `ride2` | 617 | 85 | 11 | 1.8 % | 0 |
| `walk4` | 881 | 72 | 13 | 1.5 % | 0 |
| `roads` | 320 | 85 | 4 | 1.3 % | 3 |
| `flat` | 175 | 4 | 2 | 1.1 % | 0 |
| `hold` | 219 | 14 | 2 | 0.9 % | 0 |
| `ride4` | 221 | 8 | 2 | 0.9 % | 0 |
| `audio` | 335 | 29 | 1 | 0.3 % | 0 |
| `ride3` | 346 | 20 | 1 | 0.3 % | 0 |
| `storyp` | 303 | 30 | 1 | 0.3 % | 0 |
| `static` | 1335 | 72 | 3 | 0.2 % | 0 |
| `budget2` | 982 | 18 | 2 | 0.2 % | 0 |
| `mem` | 1086 | 33 | 2 | 0.2 % | 0 |
| `story1` | 1119 | 23 | 2 | 0.2 % | 0 |
| `budget1` | 982 | 29 | 1 | 0.1 % | 0 |
| `ctx` | 825 | 3 | 1 | 0.1 % | 0 |
| `ride1` | 685 | 16 | 1 | 0.1 % | 0 |
| `story2` | 1111 | 13 | 1 | 0.1 % | 0 |
| `story3` | 1113 | 26 | 1 | 0.1 % | 0 |
| `walk1` | 1058 | 37 | 1 | 0.1 % | 0 |
| `walk3` | 909 | 11 | 1 | 0.1 % | 0 |
| `air` | 27 | 2 | 0 | 0.0 % | 0 |
| `astc` | 94 | 15 | 0 | 0.0 % | 0 |
| `budget` | 332 | 66 | 0 | 0.0 % | 0 |
| `budget3` | 984 | 18 | 0 | 0.0 % | 0 |
| `budgetm1` | 203 | 7 | 0 | 0.0 % | 0 |
| `budgetm2` | 205 | 4 | 0 | 0.0 % | 0 |
| `budgetm3` | 206 | 4 | 0 | 0.0 % | 0 |
| `clip` | 439 | 18 | 0 | 0.0 % | 0 |
| `finds` | 75 | 13 | 0 | 0.0 % | 0 |
| `gl` | 423 | 25 | 0 | 0.0 % | 0 |
| `guide` | 14 | 5 | 0 | 0.0 % | 0 |
| `guide1` | 330 | 30 | 0 | 0.0 % | 0 |
| `guide2` | 310 | 3 | 0 | 0.0 % | 0 |
| `guide3` | 224 | 5 | 0 | 0.0 % | 0 |
| `guide4` | 222 | 12 | 0 | 0.0 % | 0 |
| `guide5` | 223 | 12 | 0 | 0.0 % | 0 |
| `i18n` | 673 | 7 | 0 | 0.0 % | 0 |
| `launch` | 614 | 15 | 0 | 0.0 % | 0 |
| `ride` | 237 | 14 | 0 | 0.0 % | 0 |
| `secrets` | 58 | 6 | 0 | 0.0 % | 0 |
| `story` | 374 | 52 | 0 | 0.0 % | 0 |
| `storyl` | 299 | 19 | 0 | 0.0 % | 0 |
| `then` | 3 | 2 | 0 | 0.0 % | 0 |
| `walk` | 27 | 17 | 0 | 0.0 % | 0 |
| `walk2` | 596 | 77 | 0 | 0.0 % | 0 |

## The causes, most frequent first

| Step | Cause (signature) | Failures | Of them flakes | Shards | Branches | On main | Last | Fixed by |
|---|---|---:|---:|---|---:|---:|---|---|
| `roads` | roads the drive to N | 31 | 2 | roads | 16 | 14 | 2026-12-11 | 7029ebc0f1 (11 commits; last: 7029ebc0 Merge commissions: photographs people ask for on the walk, ju); **relapsed 8 times on main** |
| `guide` | guide fN-hachiko-to-lift | 24 | 0 | guide1, guide4 | 6 | 13 | 2026-12-11 | 1e7f2c039a (7 commits; last: 1e7f2c03 Merge gate-cap: the draw gate counts every program new to the); **relapsed 11 times on main** |
| `ride` | ride ride from boarding to setting down N s, stopped N s | 23 | 1 | ride, ride1 | 10 | 14 | 2026-12-11 | b278fca623 (2 commits; last: b278fca6 Merge car-radio: a car radio on the walk, four stations of it); **relapsed 10 times on main** |
| `clip` | clip | 18 | 0 | clip | 4 | 14 | 2026-12-11 | 5f91dd060f (16 commits; last: 5f91dd06 Merge claude/serene-keller-zjg5lp: a phone's lost context rel); **relapsed 5 times on main** |
| `guide` | guide fN-lift-to-tanaka | 18 | 0 | guide1, guide5 | 6 | 7 | 2026-11-30 | 97da37aa5f (3 commits; last: 97da37aa Merge gate-full: the draw gate counts a transparent double-si); **relapsed 5 times on main** |
| `walk` | walk NxN, its third part: a fare: nobody hailed | 18 | 4 | walk4 | 14 | 3 | 2026-12-09 | 5c6b04dfc3 (2 commits; last: 5c6b04df Merge main-red-6: the walk's hailer waits out its warm-up on ); **relapsed 1 times on main** |
| `walk` | walk NxN: seated, you are not on anything drawn | 18 | 0 | walk2 | 9 | 6 | 2026-12-07 | d86e317f74 (19 commits; last: d86e317f Merge air: a light check through the towers' warning lights, ); **relapsed 4 times on main** |
| `roads` | roads the traffic: no queue stood for good: N vehicles stood N s within N m | 17 | 2 | roads | 10 | 8 | 2026-12-12 | c0056383b2 (11 commits; last: c0056383 Merge who-portraits: who you play opens on its two portraits ); **relapsed 5 times on main** |
| `pursuit` | pursuit tail, followed at N m: never ended in N s | 15 | 1 | pursuit | 9 | 4 | 2026-12-11 | f36542a5b1 (15 commits; last: f36542a5 Merge branch-passes-2: each branch shard takes its own check'); **relapsed 3 times on main** |
| `pursuit` | pursuit tail, followed at N m: ended lost:made, not won:seen | 14 | 1 | pursuit | 7 | 1 | 2026-12-11 | 5227bd112a (22 commits; last: 5227bd11 Merge rail-fast: car_rail's page runs its frames without thei) |
| `ride` | ride car_rail: N of N drives the rails had to stop ended with a rail inside the car | 14 | 0 | ride2 | 10 | 2 | 2026-12-12 | debc216b1a (53 commits; last: debc216b Merge ground-before-level: before a hero level is shown, the ); **relapsed 1 times on main** |
| `roads` | roads the ScrambleQs turns, N at a time and N at most | 14 | 0 | roads | 6 | 3 | 2026-12-12 | **not yet on main** |
| `ride` | ride the street's regulars: the press offered Q did not pick it up | 13 | 2 | ride2 | 11 | 1 | 2026-12-07 | b7ac59665a (3 commits; last: b7ac5966 Merge fare-taxi: the walk's fare beat takes the taxi it stand) |
| `launch` | launch every storage key in web/ is the page's own, bh-* | 12 | 0 | launch | 7 | 2 | 2026-12-06 | d9445237f6 (7 commits; last: d9445237 Merge shift: a night shift behind the corner shop's counter, ) |
| `walk` | walk NxN | 11 | 0 | walk, walk1 | 1 | 11 | 2026-11-24 | daebe49f26 (33 commits; last: daebe49f Merge hitch-record: a phone's hitches recorded beat by beat, ); **relapsed 2 times on main** |
| `guide` | guide | 10 | 0 | guide, guide1 | 3 | 8 | 2026-11-24 | b16ac0440f (63 commits; last: b16ac044 Merge cam-wall-217: the chase camera brought in front of a so); **relapsed 3 times on main** |
| `walk` | walk NxN: E | 10 | 0 | walk1, walk2 | 5 | 6 | 2026-12-11 | 4a61ec295b (27 commits; last: 4a61ec29 Merge footway-road: footways moved out of the surveyed carria); **relapsed 4 times on main** |
| `storyp` | storyp error: frame N: the camera waited N s of the job for the office's call | 10 | 1 | storyp | 4 | 7 | 2026-11-29 | 256f685455 (5 commits; last: 256f6854 Merge f6-phone: frame 1's checks read in the page what a busy) |
| `type` | type type N font sizes under the floor, N px for words and N for what is read | 10 | 0 | static | 6 | 0 | 2026-12-06 |  |
| `ride` | ride the walk's purse on NxN: no button N on the bar to be seen | 10 | 0 | ride3 | 5 | 3 | 2026-12-05 | 6bb7950471 (17 commits; last: 6bb79504 Merge purse-red: main's ride3 green again, the purse's harnes) |
| `budget` | budget frame N: GPU memory, MB N over N at N-said-go-call-the-office | 10 | 0 | budget | 1 | 10 | 2026-12-11 | d6ab10cbd1 (40 commits; last: d6ab10cb Merge rail-saloon: the trains' saloons as the cars have them,); **relapsed 3 times on main**; closed 2026-12-12, nothing left to fix (docs/failures_closed.json) |
| `gl` | gl | 9 | 0 | gl | 1 | 9 | 2026-11-17 | b398f9ad8e (7 commits; last: b398f9ad Merge main-green-2: a mustered walker leaves the scramble's c); **relapsed 3 times on main** |
| `story` | story stuck | 9 | 0 | story | 1 | 9 | 2026-11-16 | f6bd91b3f8 (24 commits; last: f6bd91b3 Merge story-pace: whole frames only for a still and the shutt) |
| `astc` | astc PATH: Error: page.evaluate: InvalidStateError: The source image could not be decoded. | 9 | 0 | astc | 1 | 9 | 2026-11-16 | 58407fb59e (6 commits; last: 58407fb5 Merge main-green: walkers keep off a footway through a wall, ) |
| `storyl` | storyl page: loaded again at N s: / | 9 | 0 | storyl | 1 | 9 | 2026-11-24 | 0fbe98f062 (23 commits; last: 0fbe98f0 Merge mac-live-load: a live host read twice, cold and again (); **relapsed 7 times on main**; closed 2026-12-12, nothing left to fix (docs/failures_closed.json) |
| `gl` | gl as a N-unit GPU: load and title: counted N as it compiled, linked with N, in MeshStanda | 9 | 0 | gl | 1 | 9 | 2026-11-23 | b3388f0e18 (5 commits; last: b3388f0e Merge fix-batch-190: a batch's two textures counted among a p) |
| `walk` | walk NxN, its third part: pursuits: no taxi on the move to set your car behind | 9 | 4 | walk4 | 7 | 0 | 2026-12-11 |  |
| `story` | story the last card was not reached | 8 | 0 | story | 2 | 7 | 2026-11-18 | b08d303f74 (14 commits; last: b08d303f Merge claude/vigilant-edison-f2a3xw: tools/heli_flight.js's f); **relapsed 2 times on main** |
| `story` | story frame N: GPU memory, MB N over N at N-flight | 8 | 0 | story | 1 | 8 | 2026-11-29 | f077f1ce38 (4 commits; last: f077f1ce Merge f5-mem: the near crowd picked by the lens's distance in); **relapsed 7 times on main**; closed 2026-12-12, nothing left to fix (docs/failures_closed.json) |
| `mem` | mem N of N frames over the caps: Ns N ms: draws N programs new to the screen | 8 | 1 | mem | 7 | 1 | 2026-11-30 | 61e676d815 (20 commits; last: 61e676d8 Merge red817: the guide counts a point of his way he has gone) |
| `walk` | walk NxN: a fare: nobody hailed | 8 | 0 | walk2 | 3 | 6 | 2026-12-09 | 55667d79e9 (8 commits; last: 55667d79 Merge rail-cars: the cars' LED destinations in their own lamp); **relapsed 4 times on main** |
| `walk` | walk NxN, its third part: the shop board on the walk: standing true, moved when walked thr | 8 | 2 | walk4 | 6 | 3 | 2026-12-06 | 0d6ba0d954 (15 commits; last: 0d6ba0d9 Merge main-red-7: main's walk2 red at 05f310f5, cause by caus) |
| `pursuit` | pursuit tail, followed at N m: ended lost:gone, not won:seen | 8 | 0 | pursuit | 5 | 2 | 2026-12-11 | 3a222e1495 (36 commits; last: 3a222e14 Merge far-copy-px: a walker's fine far copy drawn only while ) |
| `pursuit` | pursuit the check's counterexample: a tail whose taxi was held where it stands ended lost: | 8 | 0 | pursuit | 7 | 1 | 2026-12-11 | f36542a5b1 (15 commits; last: f36542a5 Merge branch-passes-2: each branch shard takes its own check') |
| `audio` | audio the tunes' levels | 7 | 0 | audio | 3 | 4 | 2026-11-24 | 1197a2c784 (3 commits; last: 1197a2c7 Merge fix-tune-levels: tools/tune_levels.js decodes the cue i) |
| `roads` | roads the street watched | 7 | 0 | roads | 4 | 3 | 2026-12-04 | 11a18561f2 (6 commits; last: 11a18561 Merge walk-faults-5: hero levels' glass held by the solids (2); **relapsed 2 times on main** |
| `i18n` | iNn PATH is not as the style sheets make it: pythonN PATH --write | 7 | 0 | static | 5 | 0 | 2026-12-06 |  |
| `audio` | audio touched first on the title: aerial: N pieces of music at once | 7 | 1 | audio | 6 | 2 | 2026-12-07 | 61165804e3 (6 commits; last: 61165804 Merge seat-facing: the seated legs laid the way the body face) |
| `ride` | ride from N, N: rail at the door | 7 | 0 | ride2 | 5 | 2 | 2026-12-12 | 71aea039c3 (7 commits; last: 71aea039 Merge verify-verifiers: a counterexample for every check, car) |
| `walk` | walk NxN: seated, at the first frame you are not on anything drawn | 7 | 0 | walk2 | 5 | 1 | 2026-12-09 | 4ec0aea08d (2 commits; last: 4ec0aea0 Merge hail-spread: a hail no longer hinges on one draw) |
| `mem` | mem | 6 | 1 | mem | 4 | 3 | 2026-12-11 | b53c3a5710 (3 commits; last: b53c3a57 Merge flaky-mem-159-141: the memory check reads one state on ); **relapsed 2 times on main** |
| `astc` | astc | 6 | 0 | astc | 2 | 5 | 2026-12-11 | c5f651762a (4 commits; last: c5f65176 Merge fix-mates-umbrella: a friend with an umbrella of their ) |
| `budget` | budget frame N: GPU memory, MB N over N at N-said-stop-shown-hayase-tatsuo | 6 | 0 | budget | 1 | 6 | 2026-11-28 | 494758086e (11 commits; last: 49475808 Merge frame5-gpu: frame 5's GPU memory back under budget on b) |
| `story3` | storyN error: at N talk(s) the speaker's face was covered | 6 | 0 | story3 | 2 | 0 | 2026-11-30 |  |
| `mem` | mem N of N frames over the caps: Ns N ms: reads N programs' first use | 6 | 0 | mem | 4 | 0 | 2026-12-09 |  |
| `ride` | ride a fare: at the wheel of a taxi for hire, nobody of the crowd ahead comes to the kerb  | 6 | 1 | ride2, ride4 | 6 | 0 | 2026-12-09 |  |
| `ride` | ride | 6 | 2 | ride2 | 6 | 1 | 2026-12-05 | 87ace827d3 (5 commits; last: 87ace827 Merge cam-ceiling: the passage's corridor cut square at its m) |
| `walk` | walk NxN, its third part: E | 6 | 1 | walk4 | 4 | 2 | 2026-12-11 | d6ab10cbd1 (21 commits; last: d6ab10cb Merge rail-saloon: the trains' saloons as the cars have them,); **relapsed 1 times on main** |
| `pursuit` | pursuit tail, followed: no taxi of the traffic on the move to set your car behind | 6 | 0 | pursuit | 5 | 1 | 2026-12-11 | 3a222e1495 (56 commits; last: 3a222e14 Merge far-copy-px: a walker's fine far copy drawn only while ) |
| `roads` | roads IndexError: list index out of range | 6 | 0 | static | 2 | 0 | 2026-12-12 |  |
| `not` | not llvmpipe: the browser checks will run on SwiftShader, about three times slower | 5 | 0 | clip, mem, ride | 2 | 4 | 2026-11-20 | 5d136c5cdb (2 commits; last: 5d136c5c Merge claude/sleepy-lamport-f8axxd: the checks' shaders kept ); **relapsed 3 times on main** |
| `shibuya:` | shibuya: GPU peak N MB | 5 | 0 | mem | 3 | 3 | 2026-12-11 | 50dfe9ad73 (11 commits; last: 50dfe9ad Merge cast-after-end: under the last card tonight's people go); **relapsed 2 times on main** |
| `budget` | budget frame N: triangles N M over N M at N-lift-rideN | 5 | 0 | budget | 1 | 5 | 2026-11-22 | 7c6e8b1704 (21 commits; last: 7c6e8b17 Merge walk-first-minute-146: the walk's first minute says wha) |
| `walk` | walk NxN: SKY GATE's hall: the frame is one flat tone | 5 | 0 | walk1, walk2 | 2 | 4 | 2026-11-24 | e0ff957788 (10 commits; last: e0ff9577 Merge budget-reach-131: a phone's beats counted before landin); **relapsed 3 times on main** |
| `budget` | budget clip wall: guide | 5 | 0 | budget | 1 | 5 | 2026-11-22 | dcad079ef6 (5 commits; last: dcad079e Merge claude/main-green-182: the guide off the roof's glass a); **relapsed 3 times on main** |
| `storyp` | storyp error: frame N: the lift's shot goes through a building between N,N,N and N,N,N | 5 | 0 | storyp | 1 | 5 | 2026-11-23 | dd4ebc5c19 (2 commits; last: dd4ebc5c Merge vercel-slash: no Vercel deployment of a branch with a s); **relapsed 4 times on main** |
| `roads` | roads ModuleNotFoundError: No module named Q | 5 | 0 | static | 1 | 5 | 2026-11-23 | 33bbec302f (13 commits; last: 33bbec30 Merge fix-umb-pbd: the guide off the planter's spread and a l) |
| `budget` | budget frame N: GPU memory, MB N over N at N-rainNs | 5 | 0 | budget | 3 | 3 | 2026-11-28 | 494758086e (57 commits; last: 49475808 Merge frame5-gpu: frame 5's GPU memory back under budget on b); **relapsed 2 times on main** |
| `guide` | guide fN-own-overtake | 5 | 0 | guide3 | 4 | 2 | 2026-11-30 | c1371376f7 (7 commits; last: c1371376 Merge chip-face: marks over people go at once in a talk; the ) |
| `ride` | ride from N, N: pick-up N, N, waiting after N s, stopped at N, N | 5 | 2 | ride2 | 5 | 0 | 2026-12-04 |  |

## Closed: looked into, nothing left to fix

No failure since, nothing to change (`docs/failures_closed.json`); a failure after the day reopens it.

| Step | Cause | Closed | Why |
|---|---|---|---|
| `budget` | budget frame N: GPU memory, MB N over N at N-said-go-call-the-office | 2026-12-12 | The phone's frame 5, 262.1 to 264.1 MB over 262 at its opening beats, ten failures on main from 9 to 11 December (the same cause under the beats 5-flight and 5-flight-lift too): a play from the title still holds frame 4's set there, the 9 December rail added 4 to 6 MB, and the crowd's characters nobody draws held 6 to 8 MB more. phone-budget (c6ac2d02, issue 314) lets those go sooner on a phone and counts the budget with the crowd's share apart; main's budget has passed every run since. Frame 5 measured from a kept case at main 2bb54049: 242.8 of 262 with the crowd apart. |
| `storyl` | storyl page: loaded again at N s: / | 2026-12-12 | Nine failures on main, 22 to 24 November, none since: no failed story or budget shard from 1 December and no passed story shard from 8 December logs a page loaded again, and main's two storyl failures since were other causes (frame 3's second print, the guide's film). The bare path is a plain location.reload(), and unasked, 1189 s into the losing branches on llvmpipe, it reads as web/glcare.js giving up a WebGL context that did not come back in 8 s: the renderer's memory late in a long play. Inferred from the code; the November logs were not read again. |
| `story` | story frame N: GPU memory, MB N over N at N-flight | 2026-12-12 | The desktop's frame 5 at the flight, eight failures on main from 27 to 29 November, the seven relapses among them; f5-mem (f077f1ce: the near crowd picked by the lens's distance in three dimensions, frame 5's desktop budget set again) and none since in a story or budget shard. Its phone twin is the budget cluster beside it. |

## The latest flakes

| When | Shard | Commit | Branch | How | First FAIL line |
|---|---|---|---|---|---|
| 2026-12-12T01:26 | `roads` | 54be640cab | take-at-once | re-run passed | FAIL roads  the traffic: FAIL no queue stood for good: 4 vehicles stood 150 s within 250 m (3 at most)   (see /home/runn |
| 2026-12-12T00:25 | `walk4` | e0e6d34e40 | walk-drawn-tiles | re-run passed | FAIL walk   800x500, its third part: FAIL E (or a tap) beside a car of the traffic: not at its wheel at once (foot; the  |
| 2026-12-12T00:06 | `pursuit` | cdcf8a7c7e | cut-interaction | re-run passed | FAIL pursuit (390x844, night, clear) FAIL tail, followed at 28 m: never ended in 603.2 s ({"phase":"tail","result":"","r |
| 2026-12-11T19:48 | `walk4` | faf79d2bd8 | plate-steps | re-run passed | FAIL walk   800x500, its third part: FAIL pursuits: no taxi on the move to set your car behind   (see /home/runner/work/ |
| 2026-12-11T19:40 | `ride3` | 42c61f50fb | cut-interaction | re-run passed | FAIL ride   a night at the bar on 390x844: FAIL only 0 customers came in ();FAIL drinks made at their marks came out off |
| 2026-12-11T19:21 | `ride1` | 42c61f50fb | cut-interaction | re-run passed | FAIL ride   ride from boarding to setting down 46.9 s, stopped 3.1 s (not counting the cut on) ; never cut on;overlaps { |
| 2026-12-11T18:58 | `story1` | 42c61f50fb | cut-interaction | re-run passed | FAIL story1 error: the guide's film ended with him 7.1 m from you ({"state":"lead","to":[364,-982.4],"at":[370.6,-1009.7 |
| 2026-12-11T18:49 | `mem` | 3cdf09b32d | phone-restore | re-run passed |  |
| 2026-12-11T18:31 | `ride4` | 3cdf09b32d | phone-restore | re-run passed | FAIL ride   the pastimes: FAIL page.evaluate: TypeError: Cannot read properties of null (reading 'hidden') /     at eval |
| 2026-12-11T15:21 | `pursuit` | d7bb79a509 | cut-interaction | re-run passed | FAIL pursuit (1440x900, blue, rain) FAIL tail, on its bumper: no taxi of the traffic, with a way to somewhere, to set yo |
| 2026-12-11T13:01 | `ride2` | 3367c1e220 | phone-restore | re-run passed | FAIL ride   FAIL from 372.5, -1042.5: held by gap 0.0 m Waiting for people crossing; pick-up 353.7, -1065.2, coming afte |
| 2026-12-11T12:35 | `budget2` | 3367c1e220 | phone-restore | re-run passed | FAIL budget2 error: at 1 talk(s) the speaker's face was covered (Mizuno Akira at frame 6 stop: b "1" 13%, p "Her corner, |
| 2026-12-11T12:32 | `story2` | 3367c1e220 | phone-restore | re-run passed | FAIL story2 FAIL pacing: walker 1457 at (455.7, -1298.7) on line 2112: 14.7 m walked, 0.7 m from where it began, 2 turns |
| 2026-12-11T10:17 | `pursuit` | 1a73308ddc | cut-walkwire | re-run passed | FAIL pursuit (390x844, night, clear) FAIL tail, let go: no taxi of the traffic on the move to set your car behind   (see |
| 2026-12-11T07:08 | `flat` | 54c15ad770 | phone-restore | re-run passed | FAIL flat   furnished on 1440x900: FAIL beside the lamp, offered: null;FAIL furnish: 1 problems   (see /home/runner/work |
| 2026-12-11T06:49 | `pursuit` | 48536eedd6 | cut-walkwire | re-run passed | FAIL pursuit (1440x900, blue, rain) FAIL tail, followed at 28 m: ended lost:made, not won:seen ({"phase":"end","result": |
| 2026-12-11T04:14 | `walk4` | 33e0809c64 | stray | re-run passed | FAIL walk   800x500, its third part: FAIL pursuits: no taxi on the move to set your car behind   (see /home/runner/work/ |
| 2026-12-11T03:12 | `ride2` | 31058e4688 | pickup-box | re-run passed | FAIL ride   FAIL from 408, -1052: held by the line 3.5 m Backing up to let a car through; pick-up 353.6, -1065.6, coming |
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

## Steps tools/check.sh passed as FLAKY (in failed shards' logs)

| Shard | Step | Times |
|---|---|---:|
| `roads` | FLAKY roads the drive to N | 3 |
