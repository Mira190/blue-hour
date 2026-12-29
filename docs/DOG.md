# You are the dog

A toy, opened with `?dog=1` and loaded by nothing else (`web/game/dog.js`; the story and the walk do not ask for it).
The rule: take something of somebody's and they come after you, so you can lead anyone anywhere, and into anyone. Built:
the dog under your hand, one person with one glove, and being petted. The meeting at the other kerb is not. What there is
to come across in a day is the day's own ([DOG_DAY.md](DOG_DAY.md) on its branch); the two talk through `web/game/dogbus.js`.

## What came nearest, and what makes the hands happy in it

Half an hour's looking (December 2026; interviews and players' reviews, a small sample, so directions and not proof).

- **A mischievous bird in a village.** Its makers had the theft and the chase before they had any goal, and spent their
  time on the reactions: the idle, the look, the moment of not believing it. One button makes a noise that does nothing
  and is pressed all the time. What is at stake is small. Taken from it: theft and chase first, no goal; the bark is
  free; the breath of disbelief before the chase (0.55 s).
- **A stray cat in a neon city.** Loved for being at a cat's height in a dense place; players miss the freedom to jump
  where they like, which it only gives on a prompt. Taken: the height, and movement that is never on a prompt.
- **A kitten in a small city.** Loved for having no way to fail; its jump, which makes you stop and aim, is what
  reviews complain of. Taken: nothing makes him stop, and nothing is failed.
- **Small games of playing an animal, players' comments.** The complaint that comes back is the camera: too close, or
  turning by itself. A camera behind that turns with the animal is accepted. Taken: it comes round only while he runs
  on, never when he is asked to come towards it, and a drag always
  has the last word. The one time it turns by itself is when he stands still after letting go of the glove, or when
  she has stopped for breath: to see her.

## How he goes

He is a puppy of ten weeks ([PUP.md](PUP.md)), 0.33 m at the withers; the story's guide stays the grown dog. Stick half over, a trot (2 m/s); all the way, a run (5). Two buttons: bark (Space) and mouth (E: take, let go).
The numbers are at the top of `dog.js`. His pace limits his turn, his feet slide out as he turns, and turned back on
himself at a run he skids and comes round. Clips are the guide's own (idle, walk, trot, run); the model had a gallop.

## He is seen

The owner played it on a computer in December 2026 and could not see the dog: the lens was at the height of his back, among
legs, and the loader went before his programs were ready, so that the first street had no dog in it. So, before anything else:

- **The lens is near him, low and wide.** 1.25 m back and 0.85 up at 58 to 61 degrees on a wide screen, 1 m and 0.8 at 72 to 75 on a tall one
  (`CAM` in `dog.js`): he is a quarter to a third of the picture's height, never under 18 % at a run, and the street and whole people
  are over him. The grown dog's lens drawn in to half kept him his size and lost the street. By a wall it rises over him. Somebody
  petting him, or near him with a head to show, has it step back.
- **Whoever is after him runs beside him, a stride ahead.** At his heels they were behind the lens, and he fled from nobody.
- **Whoever is between goes, and goes whole.** `lens.js` OEPeek, under this page alone, fades a person by where they stand: within half a
  metre of the line from the lens to him, or a metre and a half of the lens. Faded surface by surface, a man at the lens's side
  lost an arm, and his outline stayed. A post still goes as in the walk. The crowd keeps a clear patch round him and off that line,
  but for the one who comes to pet him.
- **A lifted tone and a rim** on his coat (`companion.js` rim, asked by whoever makes him). It was decided as the file loaded, before `dog.js` had
  said it was there, and so was never drawn on the grown dog.
- **The first five seconds are his.** The loader stands until he is drawn (`ready`). Then he is alone in the open, close, facing you; he
  barks, shakes his coat out, and the lens swings round behind him. A hand on the stick swings it at once.

`tools/dog_seen.js` plays a minute and holds it: over 70 % of him in 95 % of the pictures, never under 40 % for longer than half a second,
and his height. `BREAK=peek` is its counterexample. The photograph is held by the same tool: enough heads in it, and nobody in anybody
(`BREAK=room`; docs/BODY.md, The room a body takes). To try something, `tools/dog_lab.js` plays the end of a round
again in 20 seconds.

## Smooth before pretty

The same player found it too slow. The town was simulated and drawn whole for a dog who sees a hundred metres of it, and most of
what he saw was sent to the GPU while he ran. Under `?dog=1`:

- the phone's district on every machine; 280 people within 110 m and 36 cars within 220 (it was 1567 and 196); the scramble's
  crowd past 18 m steps every other frame, every fourth out of the picture (`actors.js` thin); no trains, no helicopter, no far land
  or skyline, nothing on the roofs;
- the medium tier at the most, 1.25 pixels to the point at the most (`quality.js` DOG), the governor free to go lower;
- behind the loader (`dog.js` ready): the late parts and the crowd's whole cast in, every picture sent in long slots
  (`world.js` uploadRush), the footways' dead ends worked out, and the street drawn once all the way round.

`tools/dog_cost.js` measures it: the page's own work a frame, the GPU's drawing left out.

| a desktop's page, 1440x900, one machine, everything in | the build the owner played (7da42b31, high tier) | now (medium) |
|---|---|---|
| a frame, median / 95th / longest | 37.0 / 64.4 / 82.4 ms | 13.1 / 18.2 / 28.9 ms |
| frames over 50 ms | 18 of 120 | 0 of 180 |
| triangles, a frame at the mean / at the most | 2.90 M (one frame) | 1.09 / 1.19 M |
| people, cars | 1568, 196 | 274, 35 |

The old build is measured 45 s after its loader went, since its pictures were still going up in the first minute; the new one from the
first frame. They are to be set beside each other, not read as a player's milliseconds: no GPU was in it, and how it feels on
a middling laptop is still to be seen on one.

A round of being gone for (`CHASE=round`, 30 s, runs of the two builds in turn on one machine, December 2026) had grown by a
sixth with the lunge, the catch and the lens that follows them. A walker drawn as a whole person is now drawn only by a camera that
sees them, has a new pose every fourth frame out of the picture and every second under 150 pixels (`people.js` thrift; never one lent
to the play), the lens looks for its place every other frame, and the page is asked the size of a call once and not each frame:

| a frame at the median | before the lunge was finished (d6cf0d01) | with it (e9fa66db) | now |
|---|---|---|---|
| desktop, medium | 23.9 to 27.1 ms; 32.2 in the last pair | 29.8 to 33.8 ms | 24.0 to 24.6 ms; 29.6 in the last pair |
| phone, low | 10.1 to 10.7 ms | 10.8 to 11.5 ms | 11.2 ms |

The machine itself wanders by a fifth between runs, so only runs side by side are set against each other.

That was still the first toy's frame, which its player had found far too slow, so the town was cut to what he can see (`web/game/dogtown.js`,
once, behind the loader): what is still, beyond 140 m of the Scramble and too low to be seen over the first row of buildings is taken
out, whole, by the piece or by the triangle; the night's lamps of far squares, Ginza, the river, the rails over his head. The same
view drawn before and after from nine places, four ways each, differs in 0.05 % of its pixels on average and 0.3 % at the most; 242 draws became 161 and
0.68 M triangles 0.32 M (nobody in the street). People are kept within 70 m and not 110 (280 at the most on a desktop, 260 on a phone), cars are 14
within 130 m, and whoever is further than 9 m from him steps every second frame, 18 m every third, 36 m every fifth.

| `dog_cost.js`, SECS=10, in turn with the first toy (fcea17d6) | first toy | now |
|---|---|---|
| desktop, medium, median (two pairs) | 20.6, 23.1 ms | 13.9, 11.8 ms |
| desktop, high asked for, median (one pair) | 23.2 ms | 12.9 ms |
| phone, low, mean (three pairs; it draws every other frame, so its median says nothing) | 7.4, 8.9, 8.6 ms | 6.2, 7.2, 7.7 ms |
| triangles a frame, desktop | 0.96 M | 0.48 M |

A GPU on the processor's die gets the low tier here (`quality.js`), and a device with no record starts at 0.8 of its pixels and half the
extras and climbs as its frames allow, as in the city.

The crowd steps aside by the rule it has for the guide, with one difference (`soft`, `actors.js` and `game.js`
crowdKeep): the guide's rule puts whoever is where he will be in half a second out of the way at once, which at a run
threw people aside at up to 15 m/s, and the last guard hid them for a frame or sent them away. For him they hop aside at
2.6 m/s at most, and he steers a hand's breadth round whoever is left.

## Measured (software renderer, the page stepped at 30 frames a second)

`tools/dog_play.js` plays it and holds these; the same on a desktop's page (1440x900) and a phone's (390x844) unless said.

| | |
|---|---|
| from the stick to his turning | the next frame (33 ms), before the screen's own delay |
| a right angle at a full run | 264 ms |
| standing to 5 m/s | 429 ms |
| 30 s run straight at people (phone) | held up 0 times; 0.1 s against a leg; 5.5 m/s on average |

The theft goes in rounds: she keeps up for some ten seconds, tires, stops with her hands to her knees and looks round for
him, and is off again when he comes near. Where he stands with it she reaches for it and misses. Let go of, it is not picked up until
the lens has come round and he has looked back at her (four seconds at most).

**The theft falls on the walkers' green.** Everybody waits at the kerbs till he has the glove (25 s at the most), the walk goes green as he takes it, and
it is held while he is chased: he runs through the whole crossing on its feet. Four fifths of the crowd are the scramble's own here
(`actors.js` plazaShare). Those after him come from behind and beside, a hand out; ahead of him are the people he startles.

Stood still with it he is not safe: her third reach has it (after some seven seconds). Then she is the one with something: she runs off a few
steps, turns, and calls him to come and get it, and calls again whenever nothing has happened for a while. So there is always a next thing to do.

The second time he runs off with it the street joins in: one more after him every couple of seconds, five on a desktop and three on a phone. He
stops, and they stand round him; he barks, and they answer; the glove gone, they go their ways.

Left to stand still for 1.8 s he sits, and soon somebody of the crowd (or she, once she has her glove) comes over, goes down on their heels, and
strokes him for as long as he stays, 7 s at most. Up and off in the middle of it, he shakes his coat out. The ways down and up are clips of the
people's own set (Rocketbox, MIT: crouch_in, _idle, _gestic, _out), a file a sex of some 160 KB, `python blender/build_people.py --dog`,
fetched under `?dog=1` as he first stands still; the hand is laid on him by the arm's own solver (people.js rig.hold).

The page opens dark until his programs are ready, four seconds at most: a model is drawn whole or not at all (world.js gate), and the
street came up without him in it.

Known and open: the model has no jaw and no ears that
move, so he barks and carries with a closed mouth.

Not measured: frames a second on any real device, Safari or iOS, how the bark sounds. Whether it is fun is for people to say.

## To play it

    python3 -m http.server 8800 --directory web

then `http://localhost:8800/?dog=1`, or on a phone on the same network `http://<the computer's address>:8800/?dog=1`.
