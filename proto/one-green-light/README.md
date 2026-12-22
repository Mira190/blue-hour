# One green light

A prototype (22 December 2026) to find out whether a new core is fun. It stands apart from the game: nothing under `web/`
is changed, and nothing here is published. The owner decides after playing it.

**The rule: stop the world, move one small thing, let it go.** A hundred seconds of the Scramble, the same every time. Two
people should meet and do not. You may never move a person; you may move one thing a hand could shift. Then you let it run,
and photograph them together.

**Verdict: stopped by the owner, 22 December 2026, after being given the three pairs to play.** Nothing further is built, and the
branch is not merged. What follows is as it was written before that.

**The maker's verdict, before it was played: go, for one more prototype and not yet for the game.** The machine works, and it surprised its maker. But the
idea as first written, with every trail bending live to its end, is no puzzle: rubbing a thing over the ground solves all
three in under a minute. Showing the end only from where no hand can reach mends most of that. And the parts go far:
**eleven causes and thirty people give twenty-three pairs that pass for puzzles by a script's measure, at most three of them laid out
by hand** ("What a fixed set of parts is worth"). Whether it is *fun* that way is the one thing only people playing can say, and five of them who have never heard of it should, before anything more is built.

## Play it

From the repository's root: `python3 -m http.server 8822`, then <http://localhost:8822/proto/one-green-light/> (on a phone,
the machine's address on the same network). `?p=2`, `3`, `4`: start at that pair. `?far=100`: a hold shows the whole time to
come (`?far=20`: twenty seconds; the first pair has all of it, the other two have twenty). `?lang=zh`, `ja`, `en`. `?perf`: what a recompute costs.

| | Desktop | Phone |
|---|---|---|
| Stop, and let go | the round button, or space | the round button |
| Wind time | drag the line of time, or the arrow keys | drag the line of time |
| Move a thing | drag it (a ring marks what can be moved) | the same |
| Walk | click the ground, or W A S D | tap the ground |
| Look about | drag the ground, wheel, right button turns | drag, pinch, twist |
| Height (from the second pair) | the button at the top right: kerb, deck, roof | the same |
| Photograph | the camera, then the shutter (F opens it) | the same |

A thing moved is moved from the second you moved it (the dot on the line of time). Moving another puts the first one back.

![The first pair, before and after the glove is carried across](stills/one-desktop.jpg)
![The same on a phone, and the photograph](stills/one-phone.jpg)
![The second pair: the café's board turns a passer-by into the pigeons, and she looks up](stills/two-desktop.jpg)
![The third pair and the second on a phone](stills/three-two-phone.jpg)
![The same second of the fourth pair from the kerb, the deck and the roof](stills/heights-desktop.jpg)
![The fourth pair on a phone: the kerb, the deck before and after the capsule is carried, the roof](stills/four-phone.jpg)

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
  engine computes alike. `world.js` is the evening: the ways, thirty people, three hundred more, where things lie, the pairs.
- `causes.js` is what can act on people, a row each: what it sends out (a sound, a blocked way, a thing dropped, a wave of
  people), how far, and for how long it holds whoever answers. The rules do not know a busker from a telephone. Another
  cause of a sort that is there is a row; a new sort (the capsule's roll) took a few lines of `sim.js`.
- **How high you stand is what you can read.** At the kerb: how far each person about you can see, and eight seconds to come. On the deck:
  twenty seconds. From the roof: everything to its end, *and nothing within reach*. So the end is never in sight while a thing is in the hand.
- **The rules, the same for all thirty:** you see somebody you know within 7 m as you walk (13 m stood still, 2.5 m with your
  eyes on a telephone), sixty degrees to either side, with nothing in between; you go to them. You turn to a noise
  within 9 m. You stop for your own thing within 5 m, and for a stranger's if you all but tread on it, and give it back if
  its owner is in hail. Under an umbrella you are known only from 2.5 m. You go round what stands in the way. You cross on the green.
- **What is simplified.** The three hundred only walk and step round things: they are never a cause, which is what lets a
  drag be worked out live. The thirty walk through one another. Pigeons cannot be carried, only put up by a passer-by. A
  crossing's button is left out: the Scramble has none. The traffic is painted on. A photograph does not mind who stands in front.
- **In a hold** the pair's two trails carry a bead every five seconds; where they come nearest, two rings show them at that
  same moment, a fan how far each can see, a dashed line the gap. That is the whole explanation the page gives.

**What it costs.** Working out the thirty again, in Chromium on this session's machine (no phone was at hand): median 5.5 ms; with the
processor slowed four times 16 ms, six times 24 ms (95th in a hundred 38 ms). The aim was 50 ms on a phone; a real phone has not been
measured (`?perf` shows it). The three hundred are walked again only near the thing, when it is let go.

## Proved by script

| | What it does | Takes |
|---|---|---|
| `node check.mjs` | the same evening twice; nothing changes before the second a thing is moved; nobody's pair meets by itself; each can be brought together; blind tries stay under 6%; the second only through a third person; the third and the fourth in three kinds of way or more; what the search below finds is played and holds. `--no-birds` is its counterexample, and must fail | about 40 s |
| `node solve.mjs [metres] [seconds] [--all]` | every thing, place and time on a grid, and each way told as a chain of causes | 30 to 45 s for 14,480 evenings |
| `node find.mjs [metres] [seconds] [--brief] [--without=phone]` | all 435 pairs of the thirty at once against every move: which make puzzles, and what each cause and person is in them | 16 s for 4,880 evenings, 43 s for 14,480 |
| `node sweep.mjs` | how long rubbing a thing over the ground takes to find the answer | about 40 s |
| `node shots.mjs <folder> desktop\|phone 1\|2\|3` | plays the page with a mouse or a finger, to the photograph | 10 s |
| `node measure.mjs` | the cost above, and that the page's evening is node's to the last bit | 10 s |

| Pair | Blind tries that work | The ways |
|---|---|---|
| Haru and Nao | 103 of 2,420 (4.3%) | Nao picks up his glove and calls him; Haru turns to it and Nao sees him; Haru picks it up and Nao sees him; **Sota finds it, runs after Haru, and while he is thanked Nao sees Haru** |
| Mio and Sota | 29 of 10,400 (0.3%) | the board turns Daichi aside, he walks into the pigeons, Mio looks up, and sees Sota |
| Aki and Ren | 140 of 10,400 (1.3%) | Aki finds his telephone early enough to call after him; Ren finds her umbrella and calls her; **a stranger (Goro, or Emi) gives it back, and the few seconds of thanks are the ones that were missing** |
| Goro and Jun | 247 of 14,480 (1.7%) | found by the search, not laid out: a capsule rolls into Goro's way, or the glove lies in it, or the telephone turns him; he stops, and Jun is there. He is the stranger who gives the umbrella back in the third |

## What a fixed set of parts is worth

The question put to the prototype on its second day: Blue Hour has a dozen systems used once each; can they be parts that go
together instead? Counted by `find.mjs 1.6 5`:

| Parts | | Out of them | |
|---|---|---|---|
| Causes (7 a hand can shift, 4 that only act) | 11, in ten rows | Pairs of the 435 that some move brings together | 56 |
| People with somewhere to be | 30 | Pairs that pass for puzzles | **23** |
| Pairs laid out by hand | 3 (at most 3 of the 23) | People who are of the pair in one and the key of another | 10 |

"Passes" is arithmetic, not taste: under 3% of blind moves work, two ways or more differ in kind, and one of them goes through somebody
else. Fourteen were read through, one was made playable (the fourth). Whether a person would call the other twenty-odd good is not known.

**About two puzzles a cause, then, but the causes are far from equal.** In how many of the 23 each takes part: the telephone 20, the
glove 10, the umbrella 6, the capsule 4, the road sign 2, the board 1, the busker's speaker 1, the pigeons 1 (a second flock 0), **the train 0, the taxi 0**.
- *What stops a person for a reason of their own is worth ten that stand in the way.* Lost things and sounds do; walls and crowds hardly.
- *The train's wave and the taxi that hides a street earn nothing here.* Two places and hours were tried for each, and the search
  run without them finds as many puzzles. Thirty people are too few for a view cut off to matter often. They stay as rows, unproved.
- *It leans on one part.* Without the telephone 7 puzzles are left where there were 18 (on the coarser grid), without the glove 11. So a new
  cause is worth its place only if it gives people a new reason to stop. Those of ours that might: a lost ticket at the gate, a song that
  only one person knows, a dish called out ready, the dog. Those that would be scenery: the screens, the helicopter.
- *A person is worth more than a cause.* Ten of the thirty already play two parts with nothing written for it. That is the reuse to build on.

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

| Seconds of rubbing until the meeting lights up | All the time to come shown | Twenty seconds shown (the deck) |
|---|---|---|
| Haru and Nao, held at 20 | 1 | 1 (meant: it is the lesson) |
| Mio and Sota, held at 20 / at 40 | 20 / 20 | never / 20 |
| Aki and Ren, held at 20 / at 40 | 50 / 50 | never / never |

So the live trail, the idea's great pleasure, is also what empties it. From the second pair on the deck shows twenty seconds, and the roof, where the
end is seen, has nothing in reach: try, climb, look, come down. What is left:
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
   solving, this is a fine small game that does not need Shibuya. The kerb now tells something the deck does not (who has eyes
   for what), but no pair *needs* it yet: all four can be solved from the deck and the roof alone.
4. *Making them.* Less than it was: the search offers pairs by the dozen. But they are of a kind (somebody is held a few seconds), and a pair
   found by arithmetic still needs a reason to care, written by hand.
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
