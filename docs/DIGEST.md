# This week's digest

Written by `python3 tools/digest.py` (2026-12-11 14:56 UTC), weekly by `.github/workflows/digest.yml`; do not edit by hand. The
loop it closes and how each list is made: docs/LEARNING.md. Ranked: main red first, then a check that tests nothing,
a cause open on main, a flaky check, a held regression, and what the players met.

| # | Kind | What | Evidence | Where |
|---:|---|---|---|---|
| 1 | main red | main is red at 3636bbe8: budget | run 48789849232, 2026-12-11T13:13 | https://github.com/Mira190/blue-hour/actions/runs/48789849232 |
| 2 | dead check | budgetm.medium_tier: the check passed its counterexample (it tests nothing), or the counterexample is wrong | mutants run 48731819818 on main, 2026-12-11 | tools/mutants/, python3 tools/check_mutants.py run budgetm.medium_tier |
| 3 | dead check | secrets.found: the check passed its counterexample (it tests nothing), or the counterexample is wrong | mutants run 48731819818 on main, 2026-12-11 | tools/mutants/, python3 tools/check_mutants.py run secrets.found |
| 4 | dead check | storyp.call_stick: the check passed its counterexample (it tests nothing), or the counterexample is wrong | mutants run 48731819818 on main, 2026-12-11 | tools/mutants/, python3 tools/check_mutants.py run storyp.call_stick |
| 5 | open on main | pursuit: pursuit tail, followed at N m: never ended in N s | 7 failures, 1 on main, 0 of them flakes, last 2026-12-10; no later run of main passed pursuit | docs/FAILURES.md |
| 6 | open on main | pursuit: pursuit tail, followed: no taxi of the traffic on the move to set your car behind | 5 failures, 1 on main, 0 of them flakes, last 2026-12-11; no later run of main passed pursuit | docs/FAILURES.md |
| 7 | open on main | pursuit: pursuit tail, followed at N m: ended lost:gone, not won:seen | 4 failures, 1 on main, 0 of them flakes, last 2026-12-10; no later run of main passed pursuit | docs/FAILURES.md |
| 8 | open on main | secrets: secrets no stick on the phone | 3 failures, 1 on main, 0 of them flakes, last 2026-12-11; no later run of main passed secrets | docs/FAILURES.md |
| 9 | open on main | pursuit: pursuit tail, on its bumper: no taxi of the traffic on the move to set your car behind | 2 failures, 1 on main, 0 of them flakes, last 2026-12-11; no later run of main passed pursuit | docs/FAILURES.md |
| 10 | open on main | pursuit: pursuit snatch, rammed: ended lost:gone, not lost:rammed | 1 failures, 1 on main, 0 of them flakes, last 2026-12-10; no later run of main passed pursuit | docs/FAILURES.md |
| 11 | flaky | ride2 is flaky | 9 flakes in 493 runs (1.8 %) | docs/FAILURES.md, "The flakiest checks" |
| 12 | flaky | walk4 is flaky | 10 flakes in 715 runs (1.4 %) | docs/FAILURES.md, "The flakiest checks" |
| 13 | flaky | flat is flaky | 1 flakes in 86 runs (1.2 %) | docs/FAILURES.md, "The flakiest checks" |
| 14 | flaky | roads is flaky | 3 flakes in 268 runs (1.1 %) | docs/FAILURES.md, "The flakiest checks" |
| 15 | players | phone: the funnel's largest drop is from began the story to frame 2 | 19 to 6 visitors (68 % lost), over the 30 days to 2026-12-11 | docs/PLAYERS.md |
| 16 | players | desktop: the funnel's largest drop is from began the story to frame 2 | 12 to 2 visitors (83 % lost), over the 30 days to 2026-12-11 | docs/PLAYERS.md |
| 17 | players fail | phone: load closed | 9 visitors, 16 events | docs/PLAYERS.md, "What fails them" |
| 18 | players fail | desktop: load closed | 7 visitors, 15 events | docs/PLAYERS.md, "What fails them" |
