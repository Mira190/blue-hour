# The checks' failures

Written by `python3 tools/mine_failures.py` from every run of `.github/workflows/checks.yml` (2605 runs, 2026-11-16 to 2026-12-21; made 2026-12-21T13:27Z). Do not edit by hand: run it again. Why it exists:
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
| `roads` | 516 | 201 | 9 | 1.7 % | 0 |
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
| `walk` | walk no line: log gone | 266 | 20 | walk, walk1, walk2, walk3 | 112 | 67 | 2026-12-17 | d6ab10cbd1 (21 commits; last: d6ab10cb Merge rail-saloon: the trains' saloons as the cars have them,); **relapsed 54 times on main** |
| `ride` | ride no line: log gone | 261 | 28 | ride, ride1, ride2, ride3 | 106 | 40 | 2026-12-21 | **not yet on main** |
| `roads` | roads no line: log gone | 201 | 9 | roads | 88 | 39 | 2026-12-21 | **not yet on main** |
| `budget` | budget no line: log gone | 186 | 4 | budget, budget1, budget2, budget3 | 51 | 77 | 2026-12-21 | **not yet on main** |
| `story` | story no line: log gone | 157 | 11 | story, story1, story2, story3 | 54 | 64 | 2026-12-14 | e521858a67 (1 commits; last: e521858a Keep only a branch's newest failure record); **relapsed 50 times on main** |
| `pursuit` | pursuit no line: log gone | 118 | 7 | pursuit | 43 | 22 | 2026-12-14 | fd552a3adc (40 commits; last: fd552a3a The set-up baked again, from the page at this commit); **relapsed 20 times on main** |
| `static` | static no line: log gone | 108 | 3 | static | 67 | 7 | 2026-12-18 | 13da6e3a38 (35 commits; last: 13da6e3a Merge box-room: a car enters a junction's box only where its ); **relapsed 2 times on main** |
| `guide` | guide no line: log gone | 79 | 3 | guide, guide1, guide2, guide3 | 23 | 37 | 2026-12-18 | 97da37aa5f (3 commits; last: 97da37aa Merge gate-full: the draw gate counts a transparent double-si); **relapsed 32 times on main** |
| `mem` | mem no line: log gone | 67 | 3 | mem | 44 | 8 | 2026-12-14 | 513f53edd0 (8 commits; last: 513f53ed Merge fare-again: a hail asked again looks only at the kerb a); **relapsed 7 times on main** |
| `storyp` | storyp no line: log gone | 39 | 1 | storyp | 8 | 27 | 2026-12-17 | d871b01588 (9 commits; last: d871b015 Merge rail-lineside: the JR viaduct's track form at the Scram); **relapsed 25 times on main** |
| `audio` | audio no line: log gone | 35 | 1 | audio | 16 | 18 | 2026-12-14 | 61165804e3 (6 commits; last: 61165804 Merge seat-facing: the seated legs laid the way the body face); **relapsed 17 times on main** |
| `gl` | gl no line: log gone | 26 | 0 | gl | 1 | 26 | 2026-12-13 | **not yet on main** |
| `launch` | launch no line: log gone | 24 | 0 | launch | 17 | 2 | 2026-12-15 | d9445237f6 (7 commits; last: d9445237 Merge shift: a night shift behind the corner shop's counter, ) |
| `finds` | finds no line: log gone | 21 | 1 | finds | 13 | 1 | 2026-12-14 | c299e7d46b (40 commits; last: c299e7d4 Merge purse-red2: main's ride3 green again, the purse harness) |
| `storyl` | storyl no line: log gone | 19 | 0 | storyl | 1 | 19 | 2026-12-09 | 350e0bdeda (7 commits; last: 350e0bde Merge pursuit: a pursued vehicle moved on out of sight only b); **relapsed 17 times on main** |
| `hold` | hold no line: log gone | 19 | 2 | hold | 13 | 5 | 2026-12-14 | 13da6e3a38 (35 commits; last: 13da6e3a Merge box-room: a car enters a junction's box only where its ); **relapsed 3 times on main** |
| `clip` | clip no line: log gone | 18 | 0 | clip | 4 | 14 | 2026-12-11 | 5f91dd060f (16 commits; last: 5f91dd06 Merge claude/serene-keller-zjg5lp: a phone's lost context rel); **relapsed 5 times on main** |
| `budgetm` | budgetm no line: log gone | 18 | 2 | budgetm1, budgetm2, budgetm3 | 3 | 16 | 2026-12-21 | 86c9a7f130 (6 commits; last: 86c9a7f1 Merge depth-only: the shadow maps hold no colour image, 32 MB); **relapsed 15 times on main** |
| `astc` | astc no line: log gone | 15 | 0 | astc | 2 | 14 | 2026-12-11 | c5f651762a (4 commits; last: c5f65176 Merge fix-mates-umbrella: a friend with an umbrella of their ); **relapsed 5 times on main** |
| `in` | in no line: log gone | 14 | 2 | i18n | 13 | 1 | 2026-12-13 | 68a3cd805f (6 commits; last: 68a3cd80 Merge ginza: every stamp stand within arm's reach of its stam) |
| `night` | night no line: log gone | 12 | 0 | night | 7 | 0 | 2026-12-20 |  |
| `flat` | flat no line: log gone | 11 | 3 | flat | 10 | 0 | 2026-12-13 |  |
| `secrets` | secrets no line: log gone | 8 | 0 | secrets | 5 | 1 | 2026-12-14 | 53ca7195fa (20 commits; last: 53ca7195 Merge pursuit-steady: your car set behind a taxi along its la) |
| `sidep` | sidep no line: log gone | 5 | 0 | sidep | 5 | 0 | 2026-12-15 |  |
| `ctx` | ctx no line: log gone | 4 | 1 | ctx | 4 | 0 | 2026-12-12 |  |
| `gates` | gates no line: log gone | 4 | 0 | gates | 4 | 0 | 2026-12-14 |  |
| `then` | then no line: log gone | 2 | 0 | then | 1 | 0 | 2026-12-04 |  |
| `air` | air no line: log gone | 2 | 0 | air | 2 | 1 | 2026-12-11 | cd03f5ed78 (2 commits; last: cd03f5ed Merge cjk-talk: a goal read for its length in Chinese and Jap) |
| `look` | look no line: log gone | 2 | 0 | look | 2 | 0 | 2026-12-13 |  |
| `talk` | talk no line: log gone | 1 | 0 | talk | 1 | 0 | 2026-12-14 |  |

## The latest flakes

| When | Shard | Commit | Branch | How | First FAIL line |
|---|---|---|---|---|---|
| 2026-12-21T10:04 | `budgetm1` | 013d7c9ab0 | train-probe | another run passed |  |
| 2026-12-21T05:37 | `ride2` | 013d7c9ab0 | train-5-next | another run passed |  |
| 2026-12-21T05:30 | `budgetm1` | 013d7c9ab0 | train-5-next | another run passed |  |
| 2026-12-20T02:21 | `budget` | 7c286a8599 | car-tail-all | another run passed |  |
| 2026-12-17T08:31 | `roads` | 293f5ce66b | train-5-next | re-run passed |  |
| 2026-12-17T07:29 | `guide4` | 293f5ce66b | train-5-next | re-run passed |  |
| 2026-12-14T02:35 | `guide4` | a594e80cdd | walk-floor | re-run passed |  |
| 2026-12-13T23:03 | `finds` | 62305aff27 | phone-gap | re-run passed |  |
| 2026-12-13T19:50 | `story1` | e18b997354 | harness-325 | re-run passed |  |
| 2026-12-13T17:06 | `ride1` | 57bd91a89f | world-clock | re-run passed |  |
| 2026-12-13T15:53 | `walk4` | 15855b9e25 | phone-fit | re-run passed |  |
| 2026-12-13T15:45 | `ride4` | c95e557dcd | train-4 | re-run passed |  |
| 2026-12-13T15:45 | `ride4` | c95e557dcd | train-4 | re-run passed |  |
| 2026-12-13T15:30 | `ride2` | e25f219137 | route-gentle | re-run passed |  |
| 2026-12-13T15:07 | `walk4` | e25f219137 | route-gentle | re-run passed |  |
| 2026-12-13T15:02 | `roads` | 00337b0675 | kerb-twins | re-run passed |  |
| 2026-12-13T14:24 | `i18n` | 4cbb9b16a2 | gl-fit | re-run passed |  |
| 2026-12-13T14:17 | `walk4` | 4cbb9b16a2 | gl-fit | re-run passed |  |
| 2026-12-13T13:50 | `ride3` | 77da4f6237 | press-ontop | re-run passed |  |
| 2026-12-13T13:21 | `flat` | c7beebd0b3 | walk-hold | re-run passed |  |
| 2026-12-13T11:37 | `ride1` | 023cd1a183 | train-3 | re-run passed |  |
| 2026-12-13T11:35 | `story1` | 023cd1a183 | train-3 | re-run passed |  |
| 2026-12-13T10:11 | `story1` | 023cd1a183 | train-3 | re-run passed |  |
| 2026-12-13T09:59 | `roads` | 023cd1a183 | train-3 | re-run passed |  |
| 2026-12-13T09:57 | `ride3` | 023cd1a183 | train-3 | re-run passed |  |
| 2026-12-13T09:46 | `ride1` | 023cd1a183 | train-3 | re-run passed |  |
| 2026-12-13T08:22 | `pursuit` | 007db3177b | play-minute | re-run passed |  |
| 2026-12-13T07:52 | `i18n` | 007db3177b | play-minute | re-run passed |  |
| 2026-12-13T07:09 | `ride3` | 007db3177b | play-minute | re-run passed |  |
| 2026-12-13T05:30 | `roads` | 3d0fc8dbe2 | train-3 | re-run passed |  |
| 2026-12-13T04:08 | `pursuit` | fd552a3adc | train-2 | another run passed |  |
| 2026-12-13T03:48 | `roads` | fd552a3adc | train-2 | another run passed |  |
| 2026-12-13T02:21 | `pursuit` | 56381ff19b | ride-pass | re-run passed |  |
| 2026-12-13T01:24 | `ride4` | 56381ff19b | ride-pass | re-run passed |  |
| 2026-12-13T01:17 | `ride2` | 56381ff19b | ride-pass | re-run passed |  |
| 2026-12-13T01:04 | `walk4` | 56381ff19b | ride-pass | re-run passed |  |
| 2026-12-13T00:55 | `story2` | 56381ff19b | ride-pass | re-run passed |  |
| 2026-12-12T21:53 | `ride5` | 6a9507c7ab | train-1 | re-run passed |  |
| 2026-12-12T17:05 | `guide4` | 23e6c793fd | west-terminal | re-run passed |  |
| 2026-12-12T16:26 | `mem` | 5f07425844 | warm-cut | re-run passed |  |
