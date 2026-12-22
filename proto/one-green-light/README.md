# One green light

A prototype (22 December 2026) to find out whether a new core is fun. It stands apart from the game: nothing under `web/`
is changed, and nothing here is published. The owner decides after playing it.

**The rule: stop the world, move one small thing, let it go.** A hundred seconds of the Scramble, the same every time. Two
people should meet and do not. You may never move a person; you may move one thing a hand could shift. Then you let it run,
and photograph them together.

**Verdict: go, for one more prototype and not yet for the game.** The machine works, and it surprised its maker. But the
idea as first written, with every trail bending live to its end, is no puzzle: rubbing a thing over the ground solves all
three in under a minute. Showing only the next twenty seconds mends most of that. Whether it is *fun* that way is the one
thing only people playing can say, and five of them who have never heard of it should, before anything more is built.

## Play it

From the repository's root: `python3 -m http.server 8822`, then <http://localhost:8822/proto/one-green-light/> (on a phone,
the machine's address on the same network). `?p=2`, `?p=3`: start at that pair. `?far=100`: a hold shows the whole time to
come (`?far=20`: twenty seconds; the first pair has all of it, the other two have twenty). `?lang=zh`, `ja`, `en`. `?perf`: what a recompute costs.

| | Desktop | Phone |
|---|---|---|
| Stop, and let go | the round button, or space | the round button |
| Wind time | drag the line of time, or the arrow keys | drag the line of time |
| Move a thing | drag it (a ring marks what can be moved) | the same |
| Walk | click the ground, or W A S D | tap the ground |
| Look about | drag the ground, wheel, right button turns | drag, pinch, twist |
| Photograph | the camera, then the shutter (F opens it) | the same |

A thing moved is moved from the second you moved it (the dot on the line of time). Moving another puts the first one back.

![The first pair, before and after the glove is carried across](stills/one-desktop.jpg)
![The same on a phone, and the photograph](stills/one-phone.jpg)
![The second pair: the café's board turns a passer-by into the pigeons, and she looks up](stills/two-desktop.jpg)
![The third pair and the second on a phone](stills/three-two-phone.jpg)

## What exists already

An hour of looking, from searches, store pages and reviews; none of these was played for it, and those marked * are from
memory. Works are described by their design (no other game is named in this repository).

| Design | What it got right | What it got wrong, or left | How near |
|---|---|---|---|
| A ghost who enters objects in stopped time and tricks them into moving, to undo a death four minutes old (2010) | Objects only, never people; the last minutes replayed; comedy in the chain | One authored chain a scene, found by trying: the world has one answer | **Very near.** "Stop, shift a thing, a fate changes" is its idea, and it had it first |
| A tower block whose floors turn between past and present; objects changed to nudge the tenants' lives (2020) | Quiet human stories, the outcome kept as a photograph in an album | Hunting for what can be clicked; answers fixed by hand | **Near** in feeling, and in the photograph as the proof |
| First-person: a disaster held still, things redirected by hand, then time let go (a student work) | The hold and the release as one gesture | Danger and bullets, not lives | Near in the verb |
| A week in a shared house; decisions changed on a timeline so that nobody dies (2022) | Many lives on one line of time | Reviewers: a drama to watch more than a puzzle to solve | Middling |
| Neighbours replayed through one day to prevent one accident (2017)* | One small act, one large grief | Replaying the same minutes is slow | Middling |
| Stealth with time on a slider, the guards' ways known (2020) | Scrubbing is a joy and is learned at once | Few kinds of cause; short | Near in the control |
| A crowd steered by commands on the ground (2023); parts laid out, then a contraption run (1993)* | Many moving bodies are beautiful; set, then run | People as particles, with no reasons | Near in the picture and the loop |
| A Shibuya novel in which one person's choice blocks another's (2008) | The place itself as the web of causes | Chosen from lists, not done | Near in the theme |
| Small matchmaking puzzles (several jams) | A pair is a goal anybody understands | They push the people | Slight |

**Said plainly: no part is new.** Stopped time, objects and never people, the slider, the photograph: each has been done, the
first two together and well. **What we did not find** is the four at once in this form: people who are *simulated*, not
scripted, by a few rules the same for all of them, so that an answer can be one the maker never wrote; the consequence
*drawn on the ground while the thing is still in the hand*; and a goal judged by who is in the picture. That is a real
difference, and a narrow one. It is worth something only while the simulation goes on giving answers nobody wrote.

## How it is made

- `make_plan.py` cuts `plan.js` from the repository's survey: kerbs, buildings, and the five crossings kerb to kerb.
- `sim.js` is the hundred seconds: a tenth of a second a step, no browser, no randomness, and only arithmetic that every
  engine computes alike. `world.js` is the evening: the ways, thirty people, three hundred more, the things, the pairs.
- **The rules, the same for all thirty:** you see somebody you know within 7 m as you walk (13 m stood still, 2.5 m with your
  eyes on a telephone), sixty degrees to either side, with nothing in between; you go to them. You turn to a noise
  within 9 m. You stop for your own thing within 5 m, and for a stranger's if you all but tread on it, and give it back if
  its owner is in hail. You go round what stands in the way. You cross on the green.
- **What is simplified.** The three hundred only walk and step round things: they are never a cause, which is what lets a
  drag be worked out live. The thirty walk through one another. Pigeons cannot be carried, only put up by a passer-by. A
  crossing's button is left out: the Scramble has none. The traffic is painted on. A photograph does not mind who stands in front.
- **In a hold** the pair's two trails carry a bead every five seconds; where they come nearest, two rings show them at that
  same moment, a fan how far each can see, a dashed line the gap. That is the whole explanation the page gives.

**What it costs.** Working out the thirty again, in Chromium on this session's machine (no phone was at hand): median 3.2 ms; with the
processor slowed four times 15 ms, six times 21 ms (95th in a hundred 24 ms). The aim was 50 ms on a phone; a real phone has not been
measured (`?perf` shows it). The three hundred are walked again only near the thing, when it is let go.

## Proved by script

| | What it does | Takes |
|---|---|---|
| `node check.mjs` | the same evening twice; nothing changes before the second a thing is moved; nobody's pair meets by itself; each can be brought together; blind tries stay under 6%; the second only through a third person; the third in three kinds of way. `--no-birds` is its counterexample, and must fail | about 20 s |
| `node solve.mjs [metres] [seconds] [--all]` | every thing, place and time on a grid, and each way told as a chain of causes | 16 s for 10,400 evenings |
| `node sweep.mjs` | how long rubbing a thing over the ground takes to find the answer | about 40 s |
| `node shots.mjs <folder> desktop\|phone 1\|2\|3` | plays the page with a mouse or a finger, to the photograph | 10 s |
| `node measure.mjs` | the cost above, and that the page's evening is node's to the last bit | 10 s |

| Pair | Blind tries that work | The ways |
|---|---|---|
| Haru and Nao | 103 of 2,420 (4.3%) | Nao picks up his glove and calls him; Haru turns to it and Nao sees him; Haru picks it up and Nao sees him; **Sota finds it, runs after Haru, and while he is thanked Nao sees Haru** |
| Mio and Sota | 29 of 10,400 (0.3%) | the board turns Daichi aside, he walks into the pigeons, Mio looks up, and sees Sota |
| Aki and Ren | 140 of 10,400 (1.3%) | Aki finds his telephone early enough to call after him; Ren finds her umbrella and calls her; **a stranger (Goro, or Emi) gives it back, and the few seconds of thanks are the ones that were missing** |

## Judged hard

**Is the rule understood in ten seconds without words?** Unknown, and a script cannot say. For it: one word, one button, one
thing with a ring round it, and a trail that bends the moment it is touched. Against it: the fans and the dashed gap are a
diagram, and a diagram is a kind of word. The camera button lighting up is a weak cue that the end is a photograph.

**Is there a surprise nobody wrote?** Yes, and this is the best news here. The first pair was laid out for the glove to draw Haru
aside. The solver came back with a stranger picking it up and running after him, the delay making the meeting. The third pair
was laid out for the telephone, and the umbrella given back was found the same way. Better: when Goro stops for that
umbrella, **Emi, who knows him, catches him up.** Those two were given to each other by a loop over names, and nobody's puzzle.
Moving things about makes them meet in 88 of the 10,400 evenings, and the page lets you photograph them. The warning: all
of these are one trick, *a delay by kindness*. Three pairs in, it is a surprise; ten in, it is a method.

**Does moving a thing at random solve it?** Placed blindly, no (the table). **Rubbed over the ground with every trail live to the end, yes:**

| Seconds of rubbing until the meeting lights up | All the time to come shown | Twenty seconds shown |
|---|---|---|
| Haru and Nao, held at 20 | 1 | 1 (meant: it is the lesson) |
| Mio and Sota, held at 20 / at 40 | 20 / 20 | never / 20 |
| Aki and Ren, held at 20 / at 40 | 50 / 50 | never / never |

So the live trail, the idea's great pleasure, is also what empties it. The page shows twenty seconds from the second pair on. What is left:
someone who holds at exactly the right time can still rub the second one out. A price on moves, or a thing that may be set
down only a few times, would close that, and would cost some of the play.

**Is it still good at the third?** As a system, yes: more people take part and there is more than one answer. As a puzzle it
is in doubt. The third is read by winding to and fro, and with twenty seconds shown the cause and the meeting are not on the
screen together (the umbrella is moved at 38, they meet at 71). It may feel like searching. That is the first thing to watch.

**What would kill it**
1. *Rubbing*, above. If people rub instead of looking, the game is a metal detector.
2. *Crowding.* At 40 seconds there are a hundred trails on a phone's screen, and the picture is close to its limit with thirty causes.
3. *A god's eye.* It plays best from above. The game's asset is a street seen at eye level, and the walk among the
   stopped people is at present a journey between the puzzle and the photograph. If the street adds nothing to the
   solving, this is a fine small game that does not need Shibuya.
4. *Making them.* Each pair took hand work on ways and seconds, then the solver. Three are not evidence that thirty can be made.
5. *Not caring.* One line a pair is a caption, not a reason. Nothing here tests whether anyone minds if they meet.

**What only a person can tell**
- Do they stop, touch and let go within ten seconds, with nobody speaking?
- Do they look first, or rub? Do they say "oh" when a stranger does something they did not plan, or do they not notice?
- After the third pair, do they ask for a fourth? Do they wind back to try another way when nothing asks them to?
- Do they want to walk down among the people, or stay above?

**The next step, if it is a go:** five people, ten minutes each, on their own phones, `?far=100` for two of them and the page as it
is for three. If they rub, or do not smile at the first meeting, stop here. If they do, build one evening at eye level on the real
crossing with the same `sim.js`, because point 3 is the question this page cannot answer. The last chapter it promises, the
one pair whom no moved thing can bring together, is strong only if the player has first learned to trust that something always can.
