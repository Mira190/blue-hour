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

## The room a body takes

`room(rig)` reads it from the bones as they stand, a clip and every turn laid over it: some thirty round bars, the same flesh as a fall's, with hands,
feet, long hair and whatever is carried (no skin is more than 4 cm outside them). `into(a, b, out)` is how far two of them are in each
other and the level way out.

`dog.js` `settle` keeps the photograph by it. Its places were points for heads, 0.4 m apart in the front rows, and `apart`, a circle about each, stops when
he is caught: people down on their haunches with their arms out were 3 to 10 cm in each other, 3 to 11 pairs a picture. Now those who are in each other step apart
as they pose, the further back the more and nobody nearer the lens than their row; where they come to is their place; the last one's is kept free for them;
and the picture waits until nobody is more than 1 cm in anybody. After 3 s of waiting whoever still is, is not in it.

`mayTouch` in `dog.js` names who may touch him and with which bones (whoever holds him); it is empty. It costs 1.0 ms a frame with 29 people, 0.5 on a phone's tier with 18, 4 to 8 in
the one worst frame of a round (a desktop's processor, beside a software renderer): a third of the bodies are read a frame, it is solved every other frame, and everybody of the cast is measured
behind the loader. Before and after: `docs/images/photograph_room.jpg`.

## Looking and bending

`web/game/people.js` `posture`, one to a body (`rig.stance`). A look and a bend are laid over the clip in this order, and taken off before the next frame's.

- **The skeleton's own trap.** The thighs hang from `Bip01_Spine`, the lowest bone of the back, not from the pelvis. A bend turned there swung both legs out behind
  and lifted the feet. So a bend turns the pelvis, over thighs held as they were, and rounds the two bones above; the feet stay to a millimetre and the knees point ahead.
- **Balance.** The hips go back as the chest goes forward, and the knees give: standing, the weight stays within 9 cm of where it was, over the feet.
- **A look is shared.** Past 17 degrees the chest gives some of a turn (25 at most), then neck and head go half and half, and the eyes last (20). On its chest a head turns 50 degrees,
  nods 40 down and 45 up, tilts 15, and slows as it comes to its end. It was the head's bone alone, 63 degrees, about the world's vertical, counted from the way the feet
  point: on somebody crouched with their chest already turned it was added to what the clip had, with no nod, and they looked past what they were looking at.
- **What is behind is not looked for**: past 115 degrees a look fades out, and is gone at 150. It jumped from one shoulder to the other as somebody went round.
- **Held for the picture.** From when the last one sets off, those in their places stop moving: a hand waved about went into whoever had just made room for it.

`node tools/posture_play.js [out_dir]` (seconds, in `look`): four people, three clips, 144 looks each; six bends; a dancer's bow; six counterexamples (`look.posture_*`); before the push as well when `people.js` or `perform.js` changed. `tools/back_bone.py` reads the source at the commit. `dog_seen` holds
the same limits in the photograph. It costs what the old turn did, 0.05 ms a person. A talk's
ordinary turn is as it was (`docs/images/look_and_bend.jpg`: old over new at 10, 35, 60, 85 and 175 degrees; below, the photograph, old and new). The stage's dancers, the busker and the karaoke singer are copies of a body: `OEPeople.stance(model)` gives
them the same bend. (The dancers' bow lifted the feet 14 cm, and went backwards.)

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
thousand pushes; the cost; and the room four people take against their skin (`tools/bodies_room.js`), 60 times near each other. Eight counterexamples in `tools/mutants/browser.json` (`look.body_*`).
`xvfb-run -a node tools/body_play.js film out_dir 960x540`: one of the crowd dives at the puppy on the crossing at night.

`SCENE=short xvfb-run -a node tools/dog_seen.js out_dir 1440x900`: the photograph, everybody in it by their skin, no two more than 2 cm in each other. `BREAK=room`
is its counterexample. By hand, with the rest of the toy's.

Not held: one step in ten of those who walk and turn, stumbles, a push seen in the street, a real phone or GPU.
