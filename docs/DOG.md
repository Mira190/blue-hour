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

Stick half over, a trot (2.6 m/s); all the way, a run (7.2). Two buttons: bark (Space) and mouth (E: take, let go).
The numbers are at the top of `dog.js`. His pace limits his turn, his feet slide out as he turns, and turned back on
himself at a run he skids and comes round. Clips are the guide's own (idle, walk, trot, run); the model had a gallop.

The lens is 0.9 m up and 2.5 m back, 62 degrees and 74 at a run. When somebody is after him it drops back and to one
side, and they run on the other: directly behind him, a pursuer is between him and the lens, and hid him.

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
| a frame at his height | desktop 396 draws, 2.39 M triangles; phone 276 draws, 0.64 M |

The theft goes in rounds: she keeps up for some ten seconds, tires, stops with her hands to her knees and looks round for
him, and is off again when he comes near. Where he stands with it she reaches for it and misses. Let go of, it is not picked up until
the lens has come round and he has looked back at her (four seconds at most).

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
