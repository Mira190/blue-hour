# The checks' failures

Written by `python3 tools/mine_failures.py` from every run of `.github/workflows/checks.yml` (3070 runs, 2026-11-16 to 2026-12-27; made 2026-12-28T14:45Z). Do not edit by hand: run it again. Why it exists:
docs/LEARNING.md, "Mine the failures". The data behind it is `docs/failures.json`.
**1849 of 1849 failed shards' logs were not read** (the response contains terminal escape sequences; pass --allow-escape-sequences to output it anyway): the causes below are of the others.

A **flake** is a shard that failed and passed on the same commit (a re-run of the job, or another run of the
commit): a noisy reward. Its **flake rate** is flakes over the shard's runs. A **cause** is a FAIL line with its
numbers, paths and ids taken out; its **fix** is the first later run of main, on a commit that contains the failing one, where the
shard passed; "relapsed" counts its failures on main after main had passed it on a commit containing an earlier failure,
on commits containing that pass: a fix that did not hold (by the commits' history, never the clock).

## The flakiest checks

| Shard | Runs | Failed | Flakes | Flake rate | Steps passed as FLAKY |
|---|---:|---:|---:|---:|---:|
| `pursuit` | 363 | 119 | 7 | 1.9 % | 0 |
| `roads` | 579 | 241 | 9 | 1.6 % | 0 |
| `ride2` | 915 | 112 | 14 | 1.5 % | 0 |
| `walk4` | 1226 | 92 | 17 | 1.4 % | 0 |
| `ride4` | 508 | 26 | 5 | 1.0 % | 0 |
| `guide4` | 386 | 26 | 3 | 0.8 % | 0 |
| `flat` | 403 | 11 | 3 | 0.7 % | 0 |
| `budgetm1` | 270 | 13 | 2 | 0.7 % | 0 |
| `ride3` | 645 | 52 | 4 | 0.6 % | 0 |
| `hold` | 359 | 22 | 2 | 0.6 % | 0 |
| `finds` | 203 | 21 | 1 | 0.5 % | 0 |
| `story1` | 1492 | 46 | 6 | 0.4 % | 0 |
| `ride1` | 1006 | 38 | 4 | 0.4 % | 0 |
| `ride5` | 271 | 20 | 1 | 0.4 % | 0 |
| `mem` | 1412 | 72 | 4 | 0.3 % | 0 |
| `story2` | 1472 | 31 | 4 | 0.3 % | 0 |
| `budget` | 391 | 71 | 1 | 0.3 % | 0 |
| `storyp` | 376 | 40 | 1 | 0.3 % | 0 |
| `static` | 1825 | 112 | 3 | 0.2 % | 0 |
| `i18n` | 995 | 16 | 2 | 0.2 % | 0 |
| `audio` | 427 | 37 | 1 | 0.2 % | 0 |
| `touch` | 482 | 2 | 1 | 0.2 % | 0 |
| `budget2` | 1347 | 30 | 2 | 0.1 % | 0 |
| `budget1` | 1349 | 61 | 1 | 0.1 % | 0 |
| `ctx` | 1174 | 4 | 1 | 0.1 % | 0 |
| `launch` | 786 | 26 | 1 | 0.1 % | 0 |
| `story3` | 1474 | 31 | 1 | 0.1 % | 0 |
| `walk1` | 1405 | 44 | 1 | 0.1 % | 0 |
| `walk2` | 818 | 106 | 1 | 0.1 % | 0 |
| `walk3` | 1267 | 11 | 1 | 0.1 % | 0 |
| `air` | 99 | 3 | 0 | 0.0 % | 0 |
| `astc` | 123 | 15 | 0 | 0.0 % | 0 |
| `budget3` | 1353 | 33 | 0 | 0.0 % | 0 |
| `budgetm2` | 270 | 5 | 0 | 0.0 % | 0 |
| `budgetm3` | 274 | 5 | 0 | 0.0 % | 0 |
| `clip` | 506 | 18 | 0 | 0.0 % | 0 |
| `gates` | 29 | 4 | 0 | 0.0 % | 0 |
| `gl` | 543 | 26 | 0 | 0.0 % | 0 |
| `guide` | 14 | 5 | 0 | 0.0 % | 0 |
| `guide1` | 499 | 31 | 0 | 0.0 % | 0 |
| `guide2` | 467 | 4 | 0 | 0.0 % | 0 |
| `guide3` | 391 | 7 | 0 | 0.0 % | 0 |
| `guide5` | 396 | 12 | 0 | 0.0 % | 0 |
| `look` | 408 | 2 | 0 | 0.0 % | 0 |
| `night` | 55 | 14 | 0 | 0.0 % | 0 |
| `ride` | 237 | 14 | 0 | 0.0 % | 0 |
| `ride6` | 89 | 8 | 0 | 0.0 % | 0 |
| `secrets` | 155 | 11 | 0 | 0.0 % | 0 |
| `sidep` | 65 | 5 | 0 | 0.0 % | 0 |
| `story` | 427 | 54 | 0 | 0.0 % | 0 |
| `storyl` | 351 | 20 | 0 | 0.0 % | 0 |
| `talk` | 1 | 1 | 0 | 0.0 % | 0 |
| `then` | 3 | 2 | 0 | 0.0 % | 0 |
| `walk` | 27 | 17 | 0 | 0.0 % | 0 |

## The causes, most frequent first

| Step | Cause (signature) | Failures | Of them flakes | Shards | Branches | On main | Last | Fixed by |
|---|---|---:|---:|---|---:|---:|---|---|

## The latest flakes

| When | Shard | Commit | Branch | How | First FAIL line |
|---|---|---|---|---|---|
| 2026-12-27T12:11 | `launch` | 92e84a5600 | main | re-run passed |  |
| 2026-12-27T03:00 | `touch` | 71f4162748 | main | re-run passed |  |
| 2026-12-25T06:29 | `mem` | 7fa8b7e75a | main | re-run passed |  |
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
