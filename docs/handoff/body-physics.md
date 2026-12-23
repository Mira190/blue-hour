# Handoff: the bodies' physics (`claude/body-physics`)

Written on 23 December 2026, 21:00 UTC, over 81257b53. How it works is in docs/BODY.md; this is where it stands. It is all for the dog's round (`?dog=1`),
but `people.js` and `companion.js` are played by the whole game.

## Read this first

- **`claude/who-with-whom` (ef10cb51) contains all of this branch, 81257b53 included, and all of `main` as it was then (f3e4123e).** It has gone on from
  here: it holds the lunge, the catch and the holder's arms. Go on there, not here. Nothing on this branch is missing from it but this file.
- Nothing of it is on `main`: neither `dog.js` nor `body.js` nor docs/BODY.md is there.

## Done, and seen working

| What | Commits | Seen how |
|---|---|---|
| A dive that misses goes down, slides by friction, gets up (momentum, inertia, contact, joints with limits) | c008f31f, ff2ecd53 | `tools/body_play.js stage`, and a film of a dive in the street |
| A walk and a run close: a clip's last frame leads into its first | 589e6bdc | `tools/clip_close.js`: 161 clips, 30 mended |
| A foot or a paw that is down stays (within 8 m of the lens) | 01257598 | `tools/foot_slip.js`, not all of it: see below |
| Nobody in anybody in the photograph: each takes the room their body does, bags and hair too | 7127518f, b7297e32, 471d69ad, 0fb53a00 (no slack left) | the skin measured, and the stills looked at |
| A head turns on a neck and a chest; a bend is from the hips on feet that stay; whoever poses holds still | 51249117, 9fc1824f | `tools/posture_play.js`, and the stills looked at |
| The stage, the busker and the song room bend the same way | e482f556 | the dancers' bow and step only, on an empty stage |
| Held earlier, a workbench, and the way from a picture to a rule | 0fb53a00, 683dc4d8 | `--preflight` ok at 81257b53, 156 rules |

## Not checked, or not done

| What | Next step |
|---|---|
| A round from its start since the photograph's slack went to nothing (0fb53a00) and since the merge. The last four were at e482f556 | `SCENE=short xvfb-run -a node tools/dog_seen.js out 1440x900`, then `390x844`, on `claude/who-with-whom` |
| The phone's size on 81257b53 | the same, `390x844` |
| The full `tools/check.sh`: the browser targets have never played this branch | run it on `claude/who-with-whom`, once, when that is ready to land |
| A real phone and a real GPU: every figure here is from a software renderer | the owner's own play |
| The start of whoever he runs by, and her bow, in motion: only still poses were looked at | five seconds of film of each |
| The busker and the singer: changed in code, never looked at | a still of each, old beside new |
| Looks in the real street: large angles changed for everybody, and a small nod is new everywhere | stills of a walk's talk, by `tools/game_shot.js` |
| The phone's lens cut him at 2.4 to 3.0 s, in the opening's swing (95.9 to 96.6 % whole, limit 97). Not from here: it is so with the settling off | f9b893a0 on `claude/who-with-whom` speaks of the lens: see whether it is mended |
| Few people about where he is caught, few in the picture: one round of 20 had 13 heads (limit 16) | decide how far `stage()` may call people from (11 m now) |
| Feet: 117 of 401 steps of people slid over 3 cm, 24 of 546 of the puppy's over 2 cm; 29 % of people's were never traced | begin with those who stand and turn (docs/BODY.md, Feet) |
| `foot_slip.js` is in no target of `tools/check.sh`, and `BREAK=hold` is no entry in `tools/mutants/` | add both, or say in `tools/unrun.json` why not |
| `settle` can only be tried in the whole page | lift it out of `dog.js` onto an empty stage |
| `web/game/loose.js` uses the same engine and has its friction fault: a box at 4 m/s stops in 1 cm where it should slide 1.6 m | mend it by itself; it was left alone on purpose |

## What can land apart

1. **589e6bdc, the clips' closing**, with `tools/foot_slip.js` as 01257598 leaves it (the first version reported slides that were not there). It mends every walk
   and run in the game and needs nothing else. Laid on `main` today, `people.js` goes in clean; `tools/check.sh`, `tools/mutants/browser.json` and
   `tools/unrun.json` clash as lists: keep both sides.
2. **01257598, the feet**, after it. On `main` it also clashes over docs/BODY.md, which is not there. The part for people works alone; the puppy's
   (`holdPaws`) acts only while he is driven, which `main`'s companion does not know, and waits for the dog.
3. **All the rest with the dog**, by `claude/who-with-whom`. The posture (51249117 on) could go alone after 2, but its commits change `dog.js` too, so it would
   have to be taken out by hand.

If the whole of `claude/who-with-whom` lands first, 1 and 2 are in it.

## Known clashes

- **With `main` (f3e4123e), from this branch: `web/game/game.js` only**, where the loader goes out: `loaderOut` here, `OEBank.end()` there. Both are wanted.
  `claude/who-with-whom` has it settled, `OEBank.end()` as the first thing `loaderOut` does.
- **With `claude/who-with-whom`: none.** It is ahead of this branch and has the same `settle` and `posture`; `people.js` has 21 lines more.
- `tools/check.sh`, `tools/unrun.json` and the mutants are lists that every branch adds to: keep both sides, then `python3 tools/check_mutants.py --listed`.

## The figures, and how to take them again

The page's server first (AGENTS.md, Session setup), and `NODE_PATH=$(npm root -g)`.

| Figure | Before | Now | Command |
|---|---|---|---|
| Pairs over 2 cm in each other, a photograph, desktop | 2 to 11 | 0 in 11 of the workbench's rounds since the slack went | `node tools/dog_lab.js start dir`, `go dir name 3`, `stop dir` |
| The same, phone's size | 1 to 5 | 0 in the played rounds, the last at e482f556 | `dog_seen.js` as above; `BREAK=room` must fail |
| Head on chest in the photograph, at most | not measured | 45 deg turned, 43 nodded, 15 tilted (limits 50, 45, 15) | the same two tools print it |
| Settling, a frame | | 1.0 ms desktop with 29 people, 0.5 phone's tier with 18; 4 to 8 in one frame a round. Before the slack went, not since | time `settle` in `dog.js` by hand: no tool has it |
| A look, a person | 0.047 to 0.057 ms | 0.046 to 0.055 ms | time `rig.animate` on `tools/posture_stage.html` |
| One fall, a frame | | 0.11 ms, 0.4 at worst | `node tools/body_play.js stage` |
| Feet moved by a bend; a dancer's bow | up to 14 cm off the ground | 0.1 cm; 0 | `node tools/posture_play.js` (seconds) |
| Planted soles, the middle step | 21 to 32 cm at the worst of a turn | under 1 cm the puppy, 0.4 to 1.4 people | `tools/foot_slip.js`, two minutes |

## Decisions, and whose

- **The owner's:** people and the dog move and collide as bodies do; nobody in anybody in the photograph; no head wrung round, every root cause mended;
  what was learnt is held earlier and written as a way to be used again.
- **The coordinating session's:** the settling is the one rule for who stands where after the catch; one posture in `people.js` and no second one in `dog.js`;
  the 4 to 8 ms frame may stand, as it falls at the photograph; `loose.js` left alone; the order of landing above.
- **Taken here, open to change:** cannon-es only solves, the contacts are ours. The limits of a neck and a back. A look fades past 115 degrees. The picture waits up to
  3 s, and whoever is still in somebody is not in it. The heads asked for went from 18 and 9 to 16 and 7: the old picture often missed them too.

## Traps

- cannon-es takes a friction limit as an impulse: scale it by the step.
- The thighs hang from `Bip01_Spine` (L184).
- A bone's `userData` is copied with a body, as plain numbers: keep nothing there.
- `updateWorldMatrix` leaves a skinned mesh where it was last drawn; `updateMatrixWorld(true)` does not (L188).
- Shoulders and hips are measured in this stride, not in the bind pose: 3 cm.
- The bodies' measuring fails quietly, and then nobody is kept apart and the game says 0 (L187). Never wait between choosing somebody and using their body:
  they walk off and it is taken back.
- The workbench puts fifty people about him and swaps `body.js` and `dog.js` only. Its first picture after `start` may lack people whose materials are not ready.
- The page's server stops when the machine has rested. A tool that hangs at its start is often that.

The lessons are L184 to L188, and the way of working is docs/LEARNING.md 10.
