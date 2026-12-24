Where the work stands, 23 December 2026, for whoever takes it up next. Read AGENTS.md first. One page a branch lies beside
this one on its own branch; this page says how they fit together, what waits for the owner, and what to do first.

# What is live

`main` is at b89ecd8a, pushed on 24 December with the street's faces and light (`street-faces.md`); not yet published:
`storyp` failed there (run 51468948155) by the harness's own tap, mended on `keen-hamilton-ihlj0b` (L40, `tools/press_aim.js`). Before it, f3e4123e: green (44 checks passed), published on 23 December. New in that one: the title's shader programs are linked while the
page downloads (`web/bank.js`; docs/PERFORMANCE.md, "The title's programs, linked while the page downloads"), and two checks that
failed on a right answer are mended (L08, L73). The deploy's step "Record the title's programs" ran for the first time and took nine
minutes; it may fail without stopping a release, and the page then loads as before.

- Seen on the Pages address with an emulated phone: 81 of 81 programs linked ahead and used, no error.
- Not seen: the other host, whose guard stops an automatic browser. Its files are the same ones (compared). Somebody has to open it by hand.
- Not known: what a real phone gains. No load of the new version has been recorded yet; look for `bank_n`, `bank_hit` and `bank_ms` in the
  telemetry's `load` (`tools/jank_report.py`). On a software GPU the title came 4 s sooner (medians of three pairs, 53.1 to 48.8 s).

# The branches, in the order they should land

(Branch names here are without their prefix.)

One at a time, each checked whole and looked at before the next: they meet in `web/game/game.js`, `web/index.html` and `web/world.js`.
(`who-with-whom` holds the body physics and the puppy; the browser checks have never played any of the three.)

| branch | what it is | state | page |
|---|---|---|---|
| `street-faces` | the ground, shops, trees and paint by dusk and night | **landed**, 24 December: b89ecd8a | `street-faces.md` |
| `who-with-whom` | the dog's toy, `?dog=1`: take the glove, be chased, be caught, the photograph | playable at c2e75d31, which holds the other two; not shown to the owner as a link; full check never run | `who-with-whom.md` |
| `body-physics` | people's and the dog's bodies: inertia, contact, falls, feet that stay | at rest; all of it is inside `who-with-whom`, go on there | `body-physics.md` |
| `akita-puppy` | the puppy's model | done at 63d42b80, model and source both inside `who-with-whom` | `akita-puppy.md` |

Landing one: merge main into it, `tools/check.sh`, look at its stills on both screens, then a merge commit into `main` whose tree is the
checked one. `main` runs its own checks for about two hours and publishes by itself. Built data is made again, never merged by hand.
Lessons are numbered: main ends at L183, `body-physics` holds L184 to L188. The dog's films stay off `main` (below), and `contracts/parts.json` written again (`python3 tools/seams.py --write`).

**The dog lands without its films, as the owner decided on 24 December: the code and a few stills only.** Deleting them in a last commit is not
enough. `who-with-whom` holds fourteen versions of them, 118 MB, and a merge commit would bring every one into `main`'s history for good.
The way that keeps them out is one commit and not a merge. AGENTS.md asks for merge commits, so this is an exception and the owner's to allow: they
have been asked, and until they say so nothing of this branch goes to `main`:

1. On the branch: the films are out of its tree and what named them is mended (c2e75d31). Merge main, run the full check.
2. On a detached `origin/main`: `git merge --squash <the checked commit>`, commit, and compare the two trees: they must be the same.
3. Before the push, this must print nothing: `git rev-list --objects origin/main..HEAD | grep -E 'dog_.*mp4|pup/.*mp4'`.
4. The branch stays where it is: it keeps the films and the steps the work went through. Do not merge it, or `akita-puppy`, into `main` afterwards.

# What the owner has decided

- The core first: what is seen and felt in the first minute. How many people are in the street is not the point; that the place looks like the
  Scramble is, so the rows waiting at the kerbs stay.
- You are the dog. A puppy, and a sweet one. The new score.
- The sky at sunset + 20 is the deep blue one, the warm band gone by then; chosen on 23 December after seeing the versions.
- The puppy's fuller cheeks are right, seen in the films of ef10cb51 (23 December). His model is settled; `akita-puppy.md` was written before they said so.
- Films first, a link later. **A link to the dog's toy goes to the owner only when a whole minute on a desktop page has been watched and it
  runs smoothly.** The first toy was too slow for them, and the dog could not be seen.
- When every check has passed, merge into main and tell them afterwards what changed for a player. Small faults found on the way are fixed on the way.
- People and the dog move and collide as bodies do. Night's ground light was asked for by name.

# What waits for the owner

- Which computer the first dog's toy was slow on.
- Whether the second host opens on their phone, how long it takes there from opening to Start, and whether the sound pops.
- In the repository's settings, which only they can change: a rule on `main` against forced pushes and deletion.
- Defaults in use, never confirmed: the old woman stops just short of the glove; the office speaks of "an old lady" in the first picture;
  the louder mix (+9 dB) was never offered.

# What to do first

1. See that `main` is green on b89ecd8a and published, and look at the live page by dusk and by night. Merge `main` into the dog's branch: both change
   `game.js`, `index.html` and `world.js`.
2. The dog's toy: the measure below, a film of a minute on both screens, then the link. Then merge main and land it.
3. Nothing by itself for `body-physics`: it lands with the dog. If the dog waits long, its clips' closing (589e6bdc) mends every walk and run in the
   game and can go first, alone.
4. The opening again: after the programs, what is left is pictures and buffers sent after the build, the first draw, and the build's own work
   (issues 121 and 275).

Stopped, by gain against cost, until the core is right: head counts, print details, far signs, more lines, the loudness offer. Known and left:
the walking route on Meiji-dori, a place to be stuck at (356, -982.5), about twenty tools that take a bare screenshot. Issues 283 and 323 may be done.

# The dog's toy, measured by a second pair of eyes

At ef10cb51, a frame's work, the first toy then this one, two pairs:

| | first toy | ef10cb51 |
|---|---|---|
| desktop, medium, median | 20.2 and 23.2 ms | 12.0 and 14.2 ms |
| phone, low, mean | 8.9 and 9.7 ms | 6.7 and 6.6 ms |

A whole round on the desktop (`CHASE=round SECS=36`, once): median 17.7 ms, 7 frames of 2160 over 50, the longest 63: four at the start and three
as he is held for the photograph. On a phone the mean is the figure to read: it draws every other frame, so the median falls on either kind.

Its films, 41 seconds on each screen (`FILM=1 SCENE=round SECS=60 tools/dog_seen.js out 960x600`, then `390x844`), looked at a still a second:

- Good: the rows at the kerbs are back behind him on a desktop, and people cross there; five or six dives, each different; the catch, the crowd round him, the
  photograph (17 heads to be seen of 20 on a desktop, 9 of 17 on a phone), and Again within four seconds.
- To mend: on a phone some directions are still bare (towards MAGNET and the station corner, seconds 20 to 22), and as he is caught the holder's back covers him
  for up to a second. 1edf7175, made after these films, moves the lens off the holder's back and takes the long frame out of the catch. By its builder's
  measure he is hidden 0.1 s at most; nobody has filmed it or measured it a second time. On a phone its check (`dog_seen`) passed two of the last four times.
- A film made here is drawn frame by frame, so it says nothing of how smoothly a real machine runs. That is the condition for the link, and it is still open:
  the last word is a play on a real desktop.

How: `tools/dog_cost.js` of the newest build laid into a checkout of fcea17d6 (the first toy, the one the owner found too slow), both served on one
machine and run in turn, `SECS=10`, `TIER=medium` at 1440x900 and `TIER=low` at 390x844. The page's own work without the GPU. The machine wanders
by a fifth or more between runs, so only pairs count, and the builder's figures have twice been better than the second measure.

# What cost time, and is now a rule

- A check on `main` that fails on a change that cannot have caused it: name the cause all the same. Both on 23 December were checks that knew
  only one of two right answers. Eight seeds showed nothing; asking the question all along the way did (L08).
- A session's claim is measured again before it is passed on. A cut that saves time is looked at as a film: the street had been emptied.
- What a branch changes is asked of the branch against `main`, not against its own last build: "the dusk is back where it was" was true of the
  wrong one.
- `tools/triage.py <run>` first, then docs/LEARNING.md 9 and 10.
