# This week's digest

Written by `python3 tools/digest.py` (2026-12-14 23:09 UTC), weekly by `.github/workflows/digest.yml`; do not edit by hand. The
loop it closes and how each list is made: docs/LEARNING.md. Ranked: main red first, then a check that tests nothing,
a cause open on main, a flaky check, a held regression, and what the players met.

| # | Kind | What | Evidence | Where |
|---:|---|---|---|---|
| 1 | no proof yet | no run of the counterexamples on main yet: the weekly one (Sunday 03:17 UTC) or one by hand | none completed on main | .github/workflows/mutants.yml |
| 2 | open on main | ride: ride no line: log gone | 260 failures, 40 on main, 27 of them flakes, last 2026-12-14; no later run of main passed ride, ride1, ride2 | docs/FAILURES.md |
| 3 | open on main | budget: budget no line: log gone | 177 failures, 77 on main, 3 of them flakes, last 2026-12-14; no later run of main passed budget, budget1, budget2 | docs/FAILURES.md |
| 4 | open on main | roads: roads no line: log gone | 170 failures, 39 on main, 8 of them flakes, last 2026-12-14; no later run of main passed roads | docs/FAILURES.md |
| 5 | open on main | gl: gl no line: log gone | 26 failures, 26 on main, 0 of them flakes, last 2026-12-13; no later run of main passed gl | docs/FAILURES.md |
| 6 | flaky | pursuit is flaky | 7 flakes in 311 runs (2.3 %) | docs/FAILURES.md, "The flakiest checks" |
| 7 | flaky | roads is flaky | 8 flakes in 478 runs (1.7 %) | docs/FAILURES.md, "The flakiest checks" |
| 8 | flaky | ride2 is flaky | 13 flakes in 844 runs (1.5 %) | docs/FAILURES.md, "The flakiest checks" |
| 9 | flaky | walk4 is flaky | 17 flakes in 1146 runs (1.5 %) | docs/FAILURES.md, "The flakiest checks" |
| 10 | regression | 513f53ed budget2/all/draws_sum | 513f53ed budget2/all/draws_sum: 21850 against a median of 12898.5 over the commits before (+69 %), held: a shift | check-metrics, python3 tools/metrics.py trend |
| 11 | regression | 513f53ed budget2/all/tris_sum | 513f53ed budget2/all/tris_sum: 5.90446e+07 against a median of 3.44514e+07 over the commits before (+71 %), held: a shift | check-metrics, python3 tools/metrics.py trend |
| 12 | regression | 513f53ed budget3/all/draws_sum | 513f53ed budget3/all/draws_sum: 14891 against a median of 9976.5 over the commits before (+49 %), held: a shift | check-metrics, python3 tools/metrics.py trend |
| 13 | regression | 513f53ed budget3/all/tris_sum | 513f53ed budget3/all/tris_sum: 4.06177e+07 against a median of 2.73363e+07 over the commits before (+49 %), held: a shift | check-metrics, python3 tools/metrics.py trend |
| 14 | players | phone: the funnel's largest drop is from began the story to frame 2 | 19 to 6 visitors (68 % lost), over the 30 days to 2026-12-11 | docs/PLAYERS.md |
| 15 | players | desktop: the funnel's largest drop is from began the story to frame 2 | 12 to 2 visitors (83 % lost), over the 30 days to 2026-12-11 | docs/PLAYERS.md |
| 16 | players fail | phone: load closed | 9 visitors, 16 events | docs/PLAYERS.md, "What fails them" |
| 17 | players fail | desktop: load closed | 7 visitors, 15 events | docs/PLAYERS.md, "What fails them" |
