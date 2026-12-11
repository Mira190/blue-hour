# This week's digest

Written by `python3 tools/digest.py` (2026-12-11 02:36 UTC), weekly by `.github/workflows/digest.yml`; do not edit by hand. The
loop it closes and how each list is made: docs/LEARNING.md. Ranked: main red first, then a check that tests nothing,
a cause open on main, a flaky check, a held regression, and what the players met.

| # | Kind | What | Evidence | Where |
|---:|---|---|---|---|
| 1 | main red | main is red at b83345a1: pursuit, ride2 | run 48509401609, 2026-12-10T08:56 | https://github.com/Mira190/blue-hour/actions/runs/48509401609 |
| 2 | open on main | pursuit: pursuit | 29 failures, 6 on main, 0 of them flakes, last 2026-12-10; no later run of main passed pursuit | docs/FAILURES.md |
| 3 | open on main | ride: ride from N, N: rail at the door | 3 failures, 2 on main, 0 of them flakes, last 2026-12-10; no later run of main passed ride2 | docs/FAILURES.md |
| 4 | flaky | ride2 is flaky | 9 flakes in 481 runs (1.9 %) | docs/FAILURES.md, "The flakiest checks" |
| 5 | flaky | walk4 is flaky | 9 flakes in 702 runs (1.3 %) | docs/FAILURES.md, "The flakiest checks" |
| 6 | flaky | flat is flaky | 1 flakes in 83 runs (1.2 %) | docs/FAILURES.md, "The flakiest checks" |
| 7 | flaky | hold is flaky | 2 flakes in 192 runs (1.0 %) | docs/FAILURES.md, "The flakiest checks" |
| 8 | players | phone: the funnel's largest drop is from began the story to frame 2 | 19 to 6 visitors (68 % lost), over the 30 days to 2026-12-11 | docs/PLAYERS.md |
| 9 | players | desktop: the funnel's largest drop is from began the story to frame 2 | 12 to 2 visitors (83 % lost), over the 30 days to 2026-12-11 | docs/PLAYERS.md |
| 10 | players fail | phone: load closed | 9 visitors, 16 events | docs/PLAYERS.md, "What fails them" |
| 11 | players fail | desktop: load closed | 7 visitors, 15 events | docs/PLAYERS.md, "What fails them" |
