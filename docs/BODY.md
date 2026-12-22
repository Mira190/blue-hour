# Bodies that push, miss and fall

`web/game/body.js`. Walking and running are the clips', steered by the game: a body held up by motors alone looks drunk, answers the hand
late and costs a phone too much. Where two bodies meet, or one is past its feet, four laws are kept:

1. **Momentum**: a push is one impulse both ways, shared by mass (a puppy 8 kg, people 50 to 85).
2. **Inertia**: nobody stops or slides otherwise than the ground's friction lets them (cloth on dry paving 0.62, a third less in the wet).
3. **Balance**: a dive that misses goes on the way it was going, down and along the ground.
4. **Contact**: what is on the ground stays where it is on it, no more than 2 cm in it or over it, and nobody goes through a post, a car or anybody.

## A fall

| Stretch | What moves them | Lasts |
|---|---|---|
| the dive | from the stride they were in to arms out and trunk down, at the speed they had | 0.24 s, or until they meet something |
| the fall | eleven segments in cannon-es, joined at points; limits and what is left of the muscles are turns asked of each pair | until the slide is under 2.8 m/s and the hips are down |
| getting up | four keys of joint angles: hands and knees, heels, one knee, the clip | 0.34, 0.3, 0.26, 0.34 s |
| away | the clip, leaning into it from the hips | 0.55 s |

- **Measured from the skin.** Each segment's spheres, and the outline of each leg and foot, are read once from the character's own mesh in its
  bind pose. A bent knee's skin is the mean of where its two bones would have it: it has points of its own.
- **Shoulders and hips are this stride's**, not the bind pose's: they hang from the collarbones and the spine, which a run turns.
- **The contacts are ours.** cannon-es solves; what touches what is asked here. Its own pass made hulls of the ground's cells as it met them, gave every
  touching point the friction of the whole body, and took that limit as an impulse where it is a force (a slide from 4 m/s ended in 7 cm;
  a bare box in it stops in 1 cm where it should slide 1.6 m. `web/game/loose.js` uses the same engine and is not corrected).
- **Planted.** As they get up the knees carry them, each shin is laid on the ground from over it as from under it, and the front foot holds from where
  it is put to where it is left.
- **Whoever is run into** takes the other half of the impulse (`hit`), and steps back from one who is getting up.
- **Nothing is made in a fall**: two of them are made behind the loader (one on a phone) and used again. Numbers pass through the engine's young heap, 3 MB a fall;
  after twenty falls 30 kB are kept.

## Asked of it

The head of the file has every call. Behind the loader: `load()`, `build(rig)` for each character, `warm(who)` once. A frame: `unlay()` before
the people are posed, `step(dt)` and `lay()` after. `of(who)` is null again as the front foot takes their weight: from there they may be sent off,
and the last of the getting up goes over into their run.

The dark under them is `shade(rig, add)`, asked in the place of a standing body's in `game.js` `groundGather`.

## Feet

Measured by the skin of the sole, a step at a time, on the still page (`tools/foot_slip.js`; `BREAK=hold` is its counterexample). Going straight the puppy
held his ground; in a turn he slid 5 to 15 cm, and those after him 5 to 32. The clips' paces were right. What was wrong:

- **The people's Walk, Run and Sprint stopped a frame short of their own beginning**: the pose jumped it once a cycle, the planted foot 4 to 19 cm with it.
  They are given it as they are loaded (`people.js` `close`; held by `tools/clip_close.js`).
- **One pace for walk and for run**: somebody at 2.1 m/s went over and back. 2.3 up, 1.9 down.
- **A body turns about its middle** and takes the planted foot round with it. The points of a sole that are down hold the leg where it was put, and it rolls and
  pivots as the clip has it: people within 8 m of the lens (`people.js` `holdFeet`, 0.03 ms each a frame), the puppy while he is played
  (`companion.js` `holdPaws`). One left too far behind is lifted and put down again. The leg is one solver's for both, `legTo`.

Median now: the puppy under 1 cm at every gait, straight and turning, nine steps in ten under 1.3; those who run after him 0.4, turning 0.9, walking and turning
1.4.

**Not traced.** Of the people's steps within 8 m of the lens 117 of 401 (29 %) still slid over 3 cm in a run of 20 s of the chase, 53 of them between two clips;
one in ten is over 9 to 32 cm, and somebody who stands and turns slides 8 to 44 (few steps). The puppy: 24 of 546 over 2 cm. `tools/foot_slip.js` is run by hand,
in no target of `tools/check.sh` yet; `holdFeet` and `holdPaws` share the leg's solver and not yet the holding of the sole.

## Held by

`node tools/body_play.js stage` (ten seconds, in `look`): four people at three speeds; into a kerb, a post, a car, somebody, the puppy and three people; a
thousand pushes; the cost. Six counterexamples in `tools/mutants/browser.json` (`look.body_*`).
`xvfb-run -a node tools/body_play.js film out_dir 960x540`: one of the crowd dives at the puppy on the crossing at night.

Not held: one step in ten of those who walk and turn, stumbles, a push seen in the street, a real phone or GPU.
