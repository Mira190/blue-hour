# This week's digest

Written by `python3 tools/digest.py` (2026-12-28 14:45 UTC), weekly by `.github/workflows/digest.yml`; do not edit by hand. The
loop it closes and how each list is made: docs/LEARNING.md. Ranked: main red first, then a check that tests nothing,
a cause open on main, a flaky check, a held regression, and what the players met.

| # | Kind | What | Evidence | Where |
|---:|---|---|---|---|
| 1 | ledger blind | 1849 of 1849 failed shards' logs were not read | GitHub answered: the response contains terminal escape sequences; pass --allow-escape-sequences to output it anyway; the causes below are of the others | tools/mine_failures.py |
| 2 | flaky | pursuit is flaky | 7 flakes in 363 runs (1.9 %) | docs/FAILURES.md, "The flakiest checks" |
| 3 | flaky | roads is flaky | 9 flakes in 579 runs (1.6 %) | docs/FAILURES.md, "The flakiest checks" |
| 4 | flaky | ride2 is flaky | 14 flakes in 915 runs (1.5 %) | docs/FAILURES.md, "The flakiest checks" |
| 5 | flaky | walk4 is flaky | 17 flakes in 1226 runs (1.4 %) | docs/FAILURES.md, "The flakiest checks" |
| 6 | players | phone: the funnel's largest drop is from began the story to frame 2 | 19 to 6 visitors (68 % lost), over the 30 days to 2026-12-11 | docs/PLAYERS.md |
| 7 | players | desktop: the funnel's largest drop is from began the story to frame 2 | 12 to 2 visitors (83 % lost), over the 30 days to 2026-12-11 | docs/PLAYERS.md |
| 8 | players fail | phone: load closed | 9 visitors, 16 events | docs/PLAYERS.md, "What fails them" |
| 9 | players fail | desktop: load closed | 7 visitors, 15 events | docs/PLAYERS.md, "What fails them" |
