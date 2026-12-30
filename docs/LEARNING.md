# The learning loop

How the project improves itself across sessions, and how we know it did. Each session starts from the repository alone:
AGENTS.md (the playbook), docs/ (the reasons), `tools/check.sh` (the verifier) and the history (git, the runners' runs,
the players' telemetry). Whatever a session learns survives only as a change to one of those. This page says which
loop each of them closes, what it was adopted from, and what it measured when it was built (December 2026).

## What the literature says, as adopted here

Surveyed December 2026. Only ideas were adopted; no code was copied.

| Work | What it says | What we took | Licence of the work |
|---|---|---|---|
| *What Improves, Who Drives It: A Roadmap Towards Reliable Recursive Self-Improvement* (arXiv 2611.37168) | Self-improvement is told apart by what changes (a task's output, a persistent system, the improver) and who drives it; reliable only where the improvement is verified | The loop is a persistent system (the playbook, the checks), driven by sessions, held by verification | paper (arXiv) |
| *Self-Evolving Agent Harness* (arXiv 2610.18813) | An edit to an agent's harness ("self-evolution") is not an improvement ("self-improvement") until a measured comparison shows one; a held-out split reused round after round does not count as fresh | An improvement is a number in the metrics ledger against its trend, not a claim in a commit; a check that has passed the same play for weeks is re-proved by a counterexample, not trusted by habit | paper (arXiv) |
| *Verification and Self-Improvement in Agentic AI* (arXiv 2610.10611); oracle-strength and mutation-testing work (TOGLL, arXiv 2405.03786; blind-spot analysis of generated tests, arXiv 2610.32548; test-aware mutants, ESEM 2026) | A test can pass while asserting nothing that matters: correct is not strong. A mutant that survives the suite marks the hole | **Verify the verifiers**: every check has a counterexample that must make it fail (`tools/check_mutants.py`) | papers |
| *Darwin Gödel Machine* (Zhang et al., ICLR 2026, arXiv 2505.22954); Group-Evolving Agents | Keep an archive of variants scored on a benchmark, not only the best; share experience across lines | The runners' history and the metrics ledger are the archive and the benchmark; branches read each other's failures (docs/FAILURES.md) | paper; code Apache-2.0 |
| *Agentic Context Engineering* (ACE; Zhang et al., ICLR 2026, arXiv 2510.04618); *Dynamic Cheatsheet* | A playbook improves by small itemised deltas (generate, reflect, curate); whole rewrites collapse it, and a brevity bias drops the failure modes (GEPA) | docs/LESSONS.md: an itemised ledger, each lesson with an id, its cause, where it bit and the check that enforces it; AGENTS.md curated by deltas that keep the failure modes | paper CC BY 4.0; code Apache-2.0 |
| *ExpeL* (Zhao et al., AAAI 2024, arXiv 2308.10144); *When Continual Learning Moves to Memory* (arXiv 2604.27003); *CURATOR* (arXiv 2606.25115) | Mine past trajectories for insights (add, upvote, downvote, edit); memory is curated by value, or retrieval becomes the bottleneck | Mine the runners' failures into a taxonomy and a flake ledger (`tools/mine_failures.py`); a lesson enforced by a check shrinks to a pointer | papers |
| *ShinkaEvolve* (Sakana AI, ICLR 2026, arXiv 2509.19349), OpenEvolve, CodeEvolve | Evolutionary search over programs needs a cheap, trusted fitness signal and an archive | Not adopted as search yet: first the fitness signal (the metrics ledger) and its trust (the counterexamples, the flake rates) | Apache-2.0 |

## 1. Verify the verifiers

A green check is evidence only while it can still go red. On 10 December 2026 `car_rail` (the `ride` target: your car
driven at the hero levels' guard rails) was found to test nothing: its switch, `OFF=1` (the rails' push off), no longer
let a car through, and with the rails' push taken out of `web/game/cars.js` it still passed. The cause was two layers:

- from the road, the kerb (a car mounts 0.25 m at most, `cars.js` `CAR_STEP`) held every drive 0.2 to 0.3 m short of
  the rail: the drive never reached what it tested;
- the rails hold a car twice, as fences (`nav.pushFence`) and as the hero level's landmark solids (`nav.push`, the
  walls' world), so a switch that took one away took nothing away.

The fix is in the harness's shape, not its numbers: each drive is played first with nothing solid but the floor (the
counterfactual) and counts only where that one goes through the rail; the car is driven at each rail from both sides,
the road's and the pavement's; a start with a rail already in the car (a corner) is no drive; the car's body is held
against the rails at every frame of the drive, not only where it ends (a judgement from where it ended, "over on the far
side", took a car slipping by a rail's end for one through it, on a runner); and the check fails when fewer than six
drives were live. Measured on a session's machine: 58 drives, 54 live, none through (125 and 109 with every rail
taken); with `OFF=1` (nothing solid in the second drive) 51 of 52 live drives have a rail in the car, and it fails.

To keep it from coming back, for every check:

- `tools/mutants/*.json` holds a **counterexample** for each of the static checks of `tools/check.sh` and each target:
  a small known-bad change of the code or data it guards (or a switch its harness reads), with the bug it stands for;
- `python3 tools/check_mutants.py --listed`, a static check (`mutants`), fails when a check has none, an anchor is no
  longer found exactly once in its file (the code moved on), or a switch is read by no harness;
- `python3 tools/check_mutants.py run` applies each, runs its check and wants a failure; a check that passes its
  counterexample is reported **dead**. The static ones take minutes (`run --static`); the targets take as long as the
  targets, a runner each (a quick check's few to a runner, so the plan stays under the 256 jobs a matrix may have: a run
  planned for more starts none, as the weekly one of 27 December 2026 did with 274), in `.github/workflows/mutants.yml`: by hand, weekly (Sunday 03:17 UTC), and on a push to a
  branch `mutants/<name>`; never on every push. AGENTS.md: a change to a harness shows its counterexample still fails.

What it found when it was built (10 December 2026): all 79 static checks fail on their counterexamples (four minutes
together on a session's machine), and the one browser check that could not was `car_rail`, now fixed. One target's
counterexample was played here, `astc` (fails in 11 s); the other 24 targets' are played on the runners. The search for
counterexamples found these holes, each a check weaker than its description:

- `budget` (static: the kept plays' counts against today's budgets) reads only the plays this clone kept
  (`.git/oe-budget`). In a fresh clone or a runner there are none, and it passes on anything ("0 kept plays"); its
  counterexample builds a play from the budgets' own last readings instead.
- `vis` (the visibility sweep against exact rays) passed two bad changes to the sweep: the coarse levels taking the
  highest sample instead of the lowest, and a wedge's highest sample taken for its lowest (the hidden share rose from
  53 % to 56 % and no ray was reported). Only about 480 of 3,500 rays reach their point: the probe is thin.
- `float` ("every landmark stands on something") misses a landmark raised 2 m in a busy place: a piece counts as held
  when its box comes within 0.35 m of anything held near it, a tree or a lamp. Hachiko's statue, plinth and step raised
  2 m, together or one at a time, are not reported; of 84 small meshes raised 2 m one at a time, 5 were.
- `ground` measures only the road lines still within 0.3 m of the ground: a 2 m bump under the Scramble takes the
  roads out of what it measures and passes. Only small bumps away from the start, about 30 rows of them, fail it.
- `zebras`'s 5 mm vertex merge is not exercised by the current models; `buslines`' one-way rule tests the lines it
  computes, not those in `game.json`; `roadground` runs three tools, and only the first has a counterexample.
- `meshopt`'s command is a shell glob: run without a shell it failed on a file named `*.glb`, so any counterexample
  looked live. `tools/check_mutants.py` expands globs as the shell does.
- `tools/hero_ground.mjs` threw a RangeError (a spread over a large fault's cells) and lost its FAIL report; fixed with
  a reduce. 77 such spreads remain in tools/ (docs/LESSONS.md L28).
- `warmclk` prints nothing when it passes.

The holes, closed at their causes (11 December 2026), each with a counterexample that the old check passed and the new
one fails: `float` judges contact by surfaces, not boxes (Hachiko's plinth raised 2 m: old 0 floating, new 6), and found
the platform number signs hanging a metre under JR Shibuya's ceiling (their hangers added) and five clusters more,
named in its KNOWN list until each is looked at; static `budget` checks every beat's recorded reading in any clone;
`ground` reads the settled record of which roads lie on the ground and holds the map to the counts its grading
recorded (a 2 m bump under a road now fails); and 145 spreads into Math.max/min in tools/ are gone, with static
`spread` against the pattern.

## 2. Mine the failures

A check is the reward a session's work is judged by, and a flaky one is a noisy reward: it teaches a session to run
again rather than to look. `python3 tools/mine_failures.py` reads every run of `checks.yml` from GitHub's API (read
only, paged `per_page=100&page=N`, cached in `~/.cache/blue-hour-mine`), every job of every attempt and every failed
job's log, and writes docs/FAILURES.md and docs/failures.json:

- each failed shard's FAIL lines, clustered by **cause**: the first clause of the line, without its numbers, paths and
  the state dumped after it;
- a **flake**: a shard that failed and passed on the same commit (a re-run of the job, or another run of the commit);
  each shard's **flake rate** is flakes over its runs. A step tools/check.sh itself passed as FLAKY (failed once, then on
  another step) is counted where a failed shard's log shows it; the logs of passing shards are not read;
- the **fix**: for a cause seen on main, the first later run of main where that shard passed, and the commits between.

When it was built (1,396 runs, 16 November to 10 December 2026): 920 failed shards in 350 causes, 36 flakes (34 passed
on a re-run of the job, 2 in another run of the commit). The flakiest shards are `ride2` (9 flakes in 467 runs, 1.9 %),
`walk4` (9 in 688, 1.3 %), `flat`, `ride4` and `hold` (about 1 %); every other shard is under 1 %. So the reward is
mostly clean: what fails is mostly real. What it points at:

1. `roads`, "the drive to 109": 27 failures, 14 on main, the most frequent cause of all, and main has not passed it
   since (2 of them flakes).
2. `budget` frame 7 on a phone: GPU memory 253.3 MB over 253 at `end-walk-away`, main red at 5fa4b3c (10 December).
3. `walk4`, "a fare: nobody hailed" with "nothing offers the lift" in SKY GATE's lobby: 18 failures, 4 of them flakes,
   the flakiest cause.
4. The guide's frame 4 and frame 6 ways (`guide1`, `guide4`, `guide5`): 41 failures together, 20 on main, last 30
   November (fixed since).
5. `pursuit`: 22 failures, 3 on main, the latest today: no taxi of the traffic to tail, a snatch "lost: gone".

## 3. The metrics ledger

An edit is not an improvement until a number says so, against more than one reading (arXiv 2610.18813). The checks
already measure each beat's GPU memory, draws and triangles on a phone and on the medium tier, each beat's frames, and
how long each play and each shard took; they read them once against a budget and threw them away, and the phone's
beats were not even kept as an artifact. Now:

- every shard of main writes its numbers (`python3 tools/metrics.py collect`, an artifact `metrics-<shard>`), the
  phone's beat counts are kept with the medium tier's, and a job `metrics` appends one line per commit of main to
  `metrics.jsonl` on the branch `check-metrics` (made from the runners' history the first time) and writes the commit's
  numbers against the trend in the run's summary. It tells; it does not fail the run;
- `python3 tools/metrics.py trend [--last N]` holds each number against the median of the ten commits before it: a
  regression is worse by more than max(3 MADs, 5 %), and one that holds over the next commit is a shift. What holds still
  from run to run is held (a shard's highest beat GPU memory, its draws and triangles summed); a beat's own count swings
  by a third as the crowd moves through it, and times wander with the runner, so those are told, not failed on.

Backfilled when it was built: 405 commits of main (16 November to 10 December 2026), 149,707 numbers, from each run's
shard times (90 days of jobs) and the budget and hitch artifacts still kept (30 days). Its first rule (beyond 3 MADs
or 5 %, held one commit) flagged the medium tier's frame 7 triangles rising 5 to 9 % across far-tone, car-radio,
cam-ceiling and main-red-5. Read again (11 December): far-tone's meant cost, 71.9 to 74.6 M (far-copy-px took about
1 % back), with a run-to-run swing of +-3 M between 74 and 79 M, larger than any single change after it. So a level
must now lie beyond the whole spread of the ten commits before and beyond 5 %, held by the commit and the two after
it; the baseline starts again after a step named as meant (EXPECTED in tools/metrics.py: far-tone's); and a commit
too recent to have two after it is told as a suspect to measure again, not failed. Over the last 80 commits it flags
none; a synthetic +15 % held three commits fails, and one run over and back is not flagged. That ledger is also the
fitness signal an evolutionary search over the page's settings (ShinkaEvolve, OpenEvolve) would need; none is run
yet.

## 4. The playbook

AGENTS.md was grown by hand, a paragraph per incident, to 391 lines and 34,000 bytes: every session reads all of it,
and a lesson's cause, its bites and its enforcement were mixed into the instruction. docs/LESSONS.md is now the ledger,
the ACE way: 28 lessons, each with an id, its cause, where it bit and what enforces it, changed only by itemised deltas
(add, bite, enforce, retire), never rewritten whole. When it was made, 18 were held by a static check, 6 by a browser
check or a tool (the job runner, the players' query), and 4 by prose alone, each owed a check: a batch of scripted
edits landing whole (L02), a pose laid over an animation (L05), a check passing on no input (L09), a spread over a large
array (L28).

AGENTS.md is curated against it: a lesson fully held by a static check keeps one line, pointing to its check and its
ledger id, with the failure mode kept (what broke and who heard it). Most of AGENTS.md is process that no check holds
(how to land, how long a check takes, what the owner asked for), so the cut is small: the first proposal takes it from
34,393 to 33,757 bytes (−1.8 %), in four bullets (the audio thread, the seams, meshopt, other games' names) and one
sub-bullet (a comment mid-line). It is the owner's rule file, so the diff goes to the coordinating session before it
lands.

On 22 December 2026 the owner asked for it to be read against current practice, and the cut was not small: 34,746 bytes to
about 9,000. What went: every incident's story (this ledger has it), the measured times (docs/CHECKS.md, "A run is a job"), the
order of the builds (docs/PIPELINE.md), and what the tools print themselves. What stayed is what neither the code nor a check
says: what the owner wants, how work lands, how to judge a picture. Static `lessons` keeps it under 12,000 (L59).

## 5. Players as the outer signal

The checks say whether the page does what we meant; players say whether we meant the right thing. The page reports to
PostHog (web/telemetry.js, docs/OBSERVABILITY.md). `python3 tools/players.py` asks it, read only, with HogQL, and writes
docs/PLAYERS.md and docs/players.json: over the last 30 days, on the published hosts, desktop and phone apart, the
funnel per visitor (opened, a view loaded, began the story, each frame reached, the last card, and the two ways into
the walk), where a story stops, what fails players (failed loads and why, script errors, lost WebGL contexts, a page
that died on screen) and the game's load times. It never writes to PostHog, and writes no id, place or address to
the repository: counts only.

What it found on 10 December 2026, the 30 days before:

- **Most of the data is ours.** 19,761 of 28,330 events and 1,304 of 1,432 visitors came from localhost on a software
  renderer: harness pages, including 2,486 of the 2,520 "lost WebGL contexts". Main's page sends nothing from
  localhost (checked with its own harness: 0 requests in 25 s), so these are other machines running an older build. The
  tool counts the published hosts only: 103 visitors, 61 on a phone and 42 on a desktop (docs/LESSONS.md L27).
- **A third never see the game.** A view loaded for 69 % of phone visitors and 60 % of desktop ones. Most failed loads
  are "closed": the visitor left during the load, whose median is 17.3 s on a phone and 12.9 s on a desktop, and whose
  90th percentile is 31.7 s and 50.8 s.
- **The story is lost at frame 1.** 31 % of phone visitors and 29 % of desktop ones began the story. Of the 31 who
  began, 8 reached frame 2 and 4 the last card. On a desktop 9 of the 10 who stopped at frame 1 walked 3 m or more
  inside the story (story "walked", which story.js sets for a player who has moved: an early reading of it as "left
  for the walk" was wrong, corrected 11 December) and then left; none left the story for the walk (no change of mode
  from story to foot). On a phone the 13 who stopped there did nothing after "begin" but one who walked (the page
  closed, or died). More visitors went on foot from a menu (57 % of phones, 43 % of desktops) than began the story.
- **Frame 1, up close (11 December).** The "lost at frame 1" above is mostly the past: 19 of the 23 who stopped there
  ran builds before the call-first fix, 11 of them in one burst on 29 November (docs/UX.md F6: the call held the camera
  forty seconds). On the builds since, which report frame 1's job step by step, 4 visitors began the story, and none has
  since 5 December. All 4 were offered the camera 23 to 45 s after they began; 3 never raised it (both phones left 12 s
  and 2 s after it was offered; a desktop was nudged and left the tab open for 37 minutes without raising it); the one
  who raised it held the frame in 24 s, reached the Stop and spent 104 s in its search ("stop seek") while the quality
  stepped down three times, then went back to the title and walked. One phone waited 99 s for the hero level before the
  story could begin. The target for the story's next work is the moment after the camera is offered, and the Stop's
  search; docs/PLAYERS.md "Frame 1 up close" is regenerated with the rest.
- **Phones lose the page.** 11 % of phone visitors had a page die on screen (crash, reported by their next load), and
  16 % lost the WebGL context (at "walk", "decoded", "held", the late trees). Desktop errors are shaders that did not
  link: "texture image units count exceeds" on 4 visitors, and `useProgram` refused (0x502) after the first frame.

## 6. The loop, run without anyone asking

Once a week (Monday 05:23 UTC, or by hand) `.github/workflows/digest.yml` brings the failure ledger up to date from the
runs and runs `python3 tools/digest.py`, which ranks the week's work in docs/DIGEST.md: main red now first, then a check
that passed its counterexample (from the latest run of `mutants.yml`, itself weekly on Sunday), a cause seen on main
that no later run of main has passed, a flaky check, a regression the metrics ledger holds over two commits, and the
largest drop in the players' funnel with what fails them most. It is pushed to the branch `check-digest`, with the
failure ledger it was made from; nothing else is written anywhere, and main is never pushed to by a workflow. The
players' part is as `tools/players.py` last wrote it: a runner holds no PostHog key, so a session refreshes it (the
proxy reads PostHog for it) and lands docs/PLAYERS.md like any other change. The digest in docs/ on main is the one
made when this was built; the week's is on `check-digest`.

## 7. Shift left

A fault costs by where it is caught. The same wrong line is a second at the commit, a minute or two before the push, up to an
hour on the runners behind other branches, a red main for everybody after that, and at the end the owner's phone. So a
lesson is finished when it is held at the **earliest place that can see it**, not when it is held somewhere:

| Where | What it can see | Command |
|---|---|---|
| the commit | what the source or the message says by itself: every static rule but the slow ones (`LATER`), 80 in six seconds | `tools/hooks/`; `tools/check.sh --quick` |
| before the push | every static rule; a phone's sound without the map, when what sounds changed | `tools/check.sh --preflight`, and first in `tools/check.sh` |
| the runners | what only the page shows: the beats, the drives, the memory, the opening's sound | `tools/check.sh` |
| main | two branches together, the full tier | `checks.yml` |
| the owner | an iPhone's own output, a real GPU, taste | a playable page, a recording |

The hooks are the clone's: `tools/check.sh` points `core.hooksPath` at `tools/hooks` on a session's machine when nothing else is
set there (`git config core.hooksPath tools/hooks` by hand). `CHECK_QUICK=0` goes past the static ones for one commit.

**When a lesson is written**, ask in this order: can the thing be made impossible (a module everyone goes through, as
`tools/press.js`)? Can the source be read for it (a static check: at the commit by itself, unless it is slow and named in `LATER`)? Can it be tried
on a blank page (as the sound's are)? Only then is it a step in a play. A step of a play that reads only files is moved out
of it: the storage keys were read off the source in the launch check, twelve failed shards, and are static `storage` now.
Static `lessons` fails on a lesson that does not say what holds it, or that names a static check nothing plays, and prints the
ones held by practice alone.

**When the same thing is asked for again and again** (a list to bring up to date, a file to build again, a number to copy), the fault
is that a person is asked at all: whatever works out the right answer to compare with it writes it instead (L55). **When a
part is hard to try**, the fault is its seams: it is given its own blank page first (L56).

**When the ledger is brought up to date** (docs/FAILURES.md), a cause under `static` that a branch met on the runners means the
preflight was gone past; a cause under a browser check is asked the three questions above.

What was moved on 21 December 2026, and what stays where it was:

- to the commit: L02, L03, L05, L07's sign, L51, L52, L53, the storage keys, and 24 static rules that were there already;
- to before the push: every other static rule, and the seven checks of a phone's sound. Three of the static rules were made
  faster for it with the same output (`herosolid` 50 s to 1, `seams` 29 to 4, `titles` 13 to 6);
- not moved: L06 (a body on what is drawn) needs the built scene, L04's last word is an iPhone's, L35 is a habit at the
  prompt, and the most frequent causes of all (the drive to 109, the car's rails, the Scramble's turns, a phone's GPU
  memory) are the world running and were said to be seen only in it. The cars and the crowd are arithmetic,
  and nothing of it needs a picture: on 22 December the traffic's checks were moved to a page that draws nothing and is the same
  street every time (docs/CHECKS.md, "The street on its own"); seven of them play before the push where the traffic changed.

## 8. Right the first time

Shift left finds a fault sooner. It does not say why the thing was built wrong, and the owner asked that on 22 December 2026: why is so
much done twice? The redone work of that week, each traced to its first wrong step:

| Done again | What was believed and not tried | When it was found | The trial that would have shown it |
|---|---|---|---|
| the dog's first page: too slow, the dog hidden | that the walk's lens and the whole city's crowd would do for a dog | by the owner, playing | one minute filmed at his height, his share of the picture counted |
| the dog's looks | that the breed's measurements make a dog somebody loves | by the owner, on the film | one sheet of stills before any clip was made |
| the traffic's checks without pictures | that frames drawn between two steps change nothing | after 36 minutes of checks | two pages side by side for eight seconds |
| `side_step` red on a runner | that its own line, rounded for reading, was the measure | after 46 minutes on a runner | its case at 12.04 m |
| a notebook's page "lost by the game" | that what is asked after a step is as drawn | after the game was changed for it | one frame waited for |
| the set-up baked again, 45 commits of 569 in a month | that code moved means the answer moved (L70) | 73 of 83 bakes came out the same | the comparison, made before the bake |
| the photograph's people, put apart three times | that nobody in anybody is what a good picture is | on the stills, after each "0 pairs": men stood before the lens, then heads wrung round | four stills of a round looked at beside the number |
| the bends of five scripts | that the bone called the spine is the back alone | by the owner, on a head beside it | one bend on an empty stage, seen from the side |

They have one cause. Work is a guess about what is wanted or how a thing behaves, and it is paid for in full before the
guess is tested: the test comes last because it is thought of as a check of the work, not as a part of choosing it.
The cost of a wrong guess is what was built on it. So the order of work is by that cost:

1. **Say what done is**, in what a player sees and in a number, before the first line. "Better" cannot be missed, so it is
   missed at the end, by the owner.
2. **Name the belief that would throw most of the work away**, and try it first, as small as it goes: a still, a minute of
   film, two pages side by side, one case by hand. A question of taste is tried on the owner with a picture, not with a finished thing.
3. **Then build**, and look at the first tenth of it against the number, not at the last.
4. **When a thing is redone**, its row goes in the table above, with the trial that was missing. The same trial missing twice is a tool to make.

A brief holds the first two: `docs/briefs/<topic>.md`, four lines (`tools/brief_check.py` says which). Static `brief` asks for it at the commit
once a branch has added 250 lines to what a player gets, so the work stops there and not at a finished thing. The machine
can see that a trial is named and where it is shown; whether it was the right one is for whoever reads the brief, and
whoever starts a session's work writes the first three lines into its task.

## 9. A red run, step by step

Of main's last twelve runs that ended (12 to 23 December 2026) one was green. Of the seven faults of the last two, five were
one kind: a page that draws a frame in five to nine seconds, and somewhere a second counted by another clock. Three had been
mended before, as a case (the name's card, the first photograph, the guide's turns). The steps are the same each time, so they are these:

1. **Read it all at once**: `python3 tools/triage.py <run>` (or `main`). It gives each failure's own words, how slow the page
   was, whether the target passed before, the lessons that name it, and leaves the logs beside it.
2. **Is it a cause come back?** A lesson that names the target, or a number in the code that was raised once already, says the
   last mend held one case. Then the mend is another kind of thing, not another number or another rule: one place everybody goes
   through (the guide's turns, L180), one clock for what is given and taken (L103), an event in place of a limit (L182).
3. **Name the fault, and who has it**: the page's (a player on a slow device has it too: the name nobody saw, the picture lost) or
   the check's (it asked before the page had drawn). A pass on another run settles neither.
4. **Make it happen here, cheaply.** The rule alone, without a browser, thousands of times (`SEED=`, `FPS=`: `tools/guide_spin.js`
   met seven spins in 4500 runs, in a minute and a half); else the one frame, in the runner's own configuration
   (`FROM`, `UPTO`, `TIER`, `DRAW`, `AFTER=1` for what follows a print). A replay that passes on a faster machine proves nothing:
   print the figure that would show the cause (both clocks, frames and seconds), here and on the runner.
5. **Mend it at the source, on both sides**: the page, and the check that misread it.
6. **Move it left**: the class as a rule at the commit, its counterexample seen to fail, and the target that plays it on the
   branch that changes it (`check_cache.py parts`). Look for the others of the class in the same hour.
7. **Then the whole check, once.** The local replay and the runners go side by side. Work that does not touch `web/` meanwhile costs
   the run nothing.

What it settles is written down in the same commit: the lesson with its number, and here if a step was missing.

## 10. From a picture to a rule

What the owner sends back is mostly a picture and a sentence: this is wrong. The way from there to where it cannot come back, as it went on
22 and 23 December 2026 with two people in each other and a head wrung round (L184 to L188). Each step has what ends it; the times are those two's.

| Step | Do | It is done when | Took |
|---|---|---|---|
| 1. See it | Take the owner's picture apart: who, which part, what a real one would do. Find the branch they played, and merge it | the same fault is on your own still | a few minutes |
| 2. Put a number to it | Measure the thing itself, not what stands for it: the skin and not a circle, the joint and not the pose's name | the number is bad on their version. **Try the measure too**: move the thing by a known amount, and hold it still | half an hour |
| 3. Name the cause | Ask what a real body, car or street does, and which line says otherwise. Then look for that line everywhere: one cause was in five scripts, and a dancer's bow had gone backwards since it was written | every place it reaches is on a list | minutes |
| 4. Give it a small stage | An empty page with the real parts (`tools/*_stage.html`), or a page kept open with the script put in afresh (`tools/dog_lab.js`) | a try takes under half a minute. Four minutes a try is no way to tune anything | the best half hour spent |
| 5. Mend it once | One place that does it right, and everybody through it | the number is good, and the frame's time is what it was | |
| 6. **Look** | Four stills or more, old beside new, each time, before the number is believed | you have said what each person in the picture is doing | each time |
| 7. Shift it left | Can it be read off the source? At the commit. On the small stage? Before the push. Only then a play. A counterexample for each, seen to fail | the earliest one says FAIL on the version the owner played | an hour |
| 8. Write it down | The lesson, the row in section 8's table, this table if a step was missing | the next one starts at step 4 | |

Steps 2 and 6 hold each other. The number found what the eye let by (a rucksack 8 cm in somebody behind it), and the eye found what no
number had been asked for (people on their feet in front of the lens, at 0 pairs). A step is not left out because the other is good.

**For a person's body** the first question is the skeleton's, not the look's: which bone turns, what hangs from it, how far that joint goes, what
shares the turn, are the feet where they were, is the weight over them. `people.js` `posture` answers these for everybody (docs/BODY.md).
