# Handoff: the dog's toy, and who goes for whom

Branch `who-with-whom` (branch names here are without their prefix), 23 December 2026. It holds `body-physics`, `akita-puppy` and `main` at `f3e4123e`. Not
merged into `main`, not published. The pages of the other two pieces are `docs/handoff/body-physics.md` and `akita-puppy.md`.

## What it is

`?dog=1`. You are an Akita puppy at the Shibuya Scramble. You take a woman's red glove, the crossing fills, and one after another
somebody gets down and goes for you. Turn sharply and they miss and go down. Do not, and you are held, everybody gathers, and there
is a photograph with how many missed you on it; then Again.

    JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
    http://localhost:8800/?dog=1&lang=en#play-shibuya

| | |
|---|---|
| `web/game/dog.js` | the play: him, the owner of the glove, who goes for him (`hunt`), the catch (`holding`, `holds`), where the picture is taken (`survey`, `roomFor`, `placed`), the lens (`lens`, `reframe`), the photograph (`caught`, `gather`, `card`) |
| `web/game/dogtown.js` | the town cut to what he can see, once, behind the loader |
| `web/game/body.js` | falls, and the room a body takes |
| `web/game/dogfirst.js`, `dogfirst_worker.js`, `dogbus.js` | the dog while the street loads; what he may carry |
| `docs/DOG.md`, `docs/briefs/dog.md` | the design and its figures; the brief, "Somebody goes for him" for the lunge |

`TOY` in `game.js`, `thin` in `actors.js` and `thrift` in `people.js` hold what is done only under `?dog=1`.

## Done, and seen working

Seen in stills and by the checks, on a software renderer. Nobody on this branch has seen it move at speed, heard it, or run it on a
real GPU, Safari or an iPhone. The coordinating session has filmed it up to `6e66b4a7`.

- The lunge, the miss, the catch with both hands on him, the gathering and the photograph, on a desktop and a phone.
- Caught in a corner or by a post, the picture is taken where there is room, cut to under a white (`e9fa66db`).
- Every fade is set in the frame from the game's own time (`112086a9`); `tools/story_clock.py` refuses another.
- The glove he runs into is not dropped again by the press meant to take it (`30c8dbbb`).
- The far town is not drawn (`6e66b4a7`); the kerbs are lined with people waiting (`f9f80078`).
- The cast is measured behind the loader, so the catch has no frame of 81 ms; the lens no longer goes behind whoever has him; the
  light on them comes up in 0.3 s (`1edf7175`). The last two were done before the word came not to begin them.

- He keeps his size with the lens back, and whoever has him has no finger in him at any angle: held at 10 to 80 degrees in `dog_lab`, 0 of 15
  pictures over 2 cm, where 4 of 11 were (`efb5044`). A film of a phone had stood still behind its buttons and nothing said so: it fails now.

## Not met

| What | How far | What is known | Next |
|---|---|---|---|
| Whoever goes for him in the middle of the picture and not hidden, 9 lunges in 10 | a desktop's 93 % of 90 (met); a phone's 81 % of 73, and 86 % of 223 without the cap on how far the lens drops back (`LEAST`), which is within chance | In the middle alone it is 84 % with the cap, 87 without: most of the rest are walkers in the way, and the lens at the end of its swing as somebody lands beside or behind him. `dog_hands` prints each lunge, who hid it and the lens's angles | Walkers further out of the line (`aisle`), those after him as well, who do not make way now. A looser cap (1.6 m) gained nothing and left him at 12 %, the limit |
| Caught between walls, the lens is against him | about a second and a half before the picture, in one film of a phone (the shelter by the station), and two people in the photograph | There is no room behind the lens (`lens`, `clearFraction`), and it is brought in to a third of its way | Up over him and not in at him; not looked into |
| Four others to be seen in the photograph, and her | a phone's fails now and then: 1 of 5, then once she was hidden, in some fifteen | Those in front of the rows stand over the ones behind; a phone's picture is narrow | Look at the row's places in `stage` with the heads that count as hidden |
| How long a round lasts | medians in range, but 12 s to over a minute | One lunge at the start decides the short ones | Not looked into |
| Long frames | 1 to 6 of 2160 over 50 ms | One is the photograph itself (an extra draw, under the white). Those of the first seconds are not traced: everything in them is slow at once | A trace of the first second on a real machine |

## The figures, and how to take them again

One browser at a time, each as a job (`tools/job.sh run <name> -- ...`).

| | Command | Last |
|---|---|---|
| A frame's work | `TIER=medium SECS=10 xvfb-run -a node tools/dog_cost.js 1440x900`; `TIER=low ... 390x844` | below |
| A round's frames | `CHASE=round SECS=36 TIER=medium ... dog_cost.js` | `1edf7175`: 20.7 and 16.8 ms, 6 and 1 of 2160 over 50 |
| How long, and what is seen of a lunge | `ONLY=person N=8 ... tools/dog_hands.js 390x844` or `960x600`, some 15 minutes | 24 December: a round is 25 s in the middle on a phone, 26 on a desktop; hands on him in every catch. `ef10cb51`: phone 18 to over 60 s, median 32; desktop 12 to over 60, median 21; nobody waited over 4.0 s |
| Caught in ten awkward places | `PLACES=10 OUT=dir ... tools/dog_hands.js 390x844` or `640x400` | `1edf7175`'s code: 10 of 10 on both |
| A round looked at | `STILLS=1 ... tools/dog_seen.js dir 1440x900` or `390x844` | `efb5044`: phone ok in 6 of 6 in a row, desktop in 2 of 2; with the lens back he is 14 to 15 % of a phone's height at the least, 16 of a desktop's |

A frame at the median, against the first toy the owner played (`fcea17d6`, in a worktree on another port with `PORT=`), in turn:

| | first toy | `ef10cb51` |
|---|---|---|
| desktop, medium | 29.3, 20.4 ms | 12.0, 12.0 ms |
| the coordinating session's pair | 20.2 ms | 12.0 ms |
| phone, low, mean | 7.1, 8.4 ms | 6.4, 6.4 ms |
| the coordinating session's pair, median | 10.7 ms | 5.6 ms |

- **The machine wobbles by a third.** One build gave 12 and 18 ms an hour apart. Only runs in turn, side by side, mean anything.
- A phone's page draws every other frame, so its median jumps between 0.2 and 10 ms: use the mean.
- `dog_hands` seeds the dice (`SEED0`), but the page's own timing gets in: a round with one seed is not the same round twice. Eight
  rounds are the least that say anything, and 5 points between two runs say nothing.

## Decisions, and whose

- **The owner's:** thirty people are not what matters; the work goes to what is felt at once, and every change is made at the core.
  This is the play to go on with. People and the dog move and collide as bodies do. The first toy was far too slow.
- **The coordinating session's:** the numbers above; no link for the owner before a minute runs smoothly; the kerbs full, since that
  crowd is what makes the place; no new looks, words or head counts; the full `tools/check.sh` left for later.
- **This branch's:** 140 m for the far town, and a thing kept if it stands higher than 0.45 of its distance; 280 people on a desktop
  and 260 on a phone at the most, within 70 m; 45 in a hundred of them at the kerbs; low tier for a GPU on the processor's die; half a second
  in which a press does not drop the glove; a hand seen a little off him rather than none, a finger in his coat rather than a gap.

## Traps

- In these skeletons the collarbones hang from the neck and the thighs from the lowest spine bone: turn the head first, then lay the
  arms; bend the back first, then plant the feet. `strike()` still lays arms before the look for the others' poses.
- Two things must not turn the lens: the walk's follow camera is off while he plays (L143).
- A crowd kept within 70 m is never far enough away to be sent anywhere unseen. The kerbs stayed bare, and nothing failed (`rows`).
- Taking a town apart: `BatchedMesh` and the buildings' arena are not meshes to be moved. The arena asks `userData.only` of each square.
- To compare two pictures, use the game's own lens for some frames. A camera put elsewhere sees what `visibility.js` has hidden for
  the game's.
- A harness that presses the mouth's key as he runs into the glove used to let go of it again, and then nobody came. It looked like a
  fault of the last change, and was as old as the check.
- A `//` in the middle of a long line takes the rest of it. It happened twice.
- Main's merge touched the loader's end in `game.js`: with a conflict left in it the page never opens, and a harness says only Timeout.

## Checks

On `1edf7175`, whose code is that of this branch's head: `tools/check.sh --quick` (93 rules), `dog_hands` PLACES on both screens,
`dog_seen` on both, `body_play.js stage`, `pup_contract.py`, `dog_cost`. The person's hand was last played on `ef10cb51`.

The full `tools/check.sh` passed for the first time on `a27b50f2` (24 December, run 51522235394, nothing played twice), and on `5649ef06`. Not run since the round was tuned: the straight, turning and random hands
(`dog_hands` without `ONLY`), and `tools/dog_play.js`.

## Before it goes to main

1. The full `tools/check.sh` again if `main` has moved. `people.js`, `actors.js`, `game.js`, `batch.js`, `world.js`, `lens.js` and `quality.js` are shared
   with the story and the walk. The measuring kept by geometry (`clearBuild`, `guardFitOf`) runs in the story too, not only here.
2. **It goes to `main` as one clean commit in place of a merge.** Decided by the owner on 24 December 2026 (told to the coordinating
   session), for this branch only; elsewhere the rule of merge commits stands. The films of older builds (32 MB) are deleted by the
   owner's word, but are still in this branch's history, which a merge would take into `main`'s. First merge `main` in here and run the
   full check, then squash onto `origin/main`: the same tree as the commit that was checked, and no film among the new objects. The way
   is in `docs/handoff/README.md` on `keen-hamilton-ihlj0b`. This branch stays as it is, with its history.
3. `contracts/parts.json` is written by `python3 tools/seams.py --write`: write it again after a merge, do not merge it by hand.
4. Other branches on `game.js`, `index.html` and `world.js`: `street-faces` (41 commits ahead), `dog-day` (40), `night-light` (18);
   `score-sound` on `game.js`. Each will clash with this one.
5. The owner has not played it since the first toy. It is still to be seen on a middling laptop and on a phone.
