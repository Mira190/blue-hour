# Handoff: the Akita puppy

Branch `akita-puppy`, 23 December 2026. The model is finished. The branch is not merged into `main`, and `main` has no puppy yet.

## What he is

A red Akita of about ten weeks, 0.33 m at the withers, for the dog mode (`?dog=1`). The story's guide stays the adult, `akita.glb`,
which this branch does not touch. docs/PUP.md has his proportions, coat, mouth, costs and speeds; docs/ANIMALS.md has the way of
working that came out of him, for the next animal.

| | |
|---|---|
| `web/assets/animals/akita_pup.glb` | 1,484,188 bytes (at most 1.8 MB); 47,922 triangles (60,000); 10 draws |
| `web/assets/animals/akita_pup.lod.json` | a phone's index over the same vertices: 22,193 triangles (25,000) |
| `blender/build_pup.py` | the only source: sculpt, coat, bones, clips and the file |
| `contracts/animals.json` | his measures against photographs, and which clips are looked at |
| `docs/images/pup/` | `look.jpg` beside the adult, `face.jpg`, `shade.jpg` |

## Building him again

    python3 blender/build_pup.py            half a minute to a minute and a half; writes the .glb and the .lod.json
    python3 tools/animal.py pup face        builds, holds the measures, draws the face; needs the page's server on 8800
    python3 tools/animal.py pup moves       every gait, and a phone's; refused while the face fails
    python3 tools/pup_contract.py           names, clips, budget and measures (static `pup` in tools/check.sh)

Built again on 23 December, both files came out the same to the byte. Never edit the `.glb`; a new build rewrites both files, so
commit them together.

## Bones and clips

32 bones: `hips spine neck head jaw tongue tongue_tip tail1 tail2 tail3`, and for each side (`.L`, `.R`) `upper_f lower_f paw_f thigh
shank foot ear eye lid brow cheek`. The loader drops the dot: `earL`.

16 clips. Loops: `idle walk trot run sit wag sniff`; right at 0.62, 1.55 and 3.4 m/s for the three gaits. Once: `tilt shake bow yawn
sit_yawn`. Laid over another: `bark pant carry blink`.

## What who-with-whom has

- It merged this branch at `86487170` (merge `1b2e19a0`), and in `fdfd015a` took the two model files of `3b5173bd`, with the fuller
  cheeks. Its model is the same as this branch's to the byte. No bone, clip or size changed in between.
- **It did not take the source that goes with them.** Its `blender/build_pup.py`, `contracts/animals.json`, `tools/animal.py` and
  `docs/ANIMALS.md` are from before the cheeks: a build there brings the hollow cheek back, and nothing there would say so. Merge
  this branch (`bf58c4e9` or later) before anybody builds him there. `docs/PUP.md` was changed on both sides: keep its swap list and
  this branch's figures.
- How he is played, lit and followed is that branch's. The list "To let him in" in docs/PUP.md was written before it did that work.

## Not done, or not looked at

- A real GPU, Safari, an iPhone. Everything was seen in a software renderer; the cost on a phone is counted, not timed.
- His film (since deleted, `tools/pup_film.js` makes another) was older than the last three changes to the model (the mouth's corners, the haunch when he sits, the cheeks), and
  `shade.jpg` is older than the shut mouth. The film was looked at two frames a second, not at full speed.
- The owner's last word was on the cheeks, under the opening's light. They have not said yet whether the fuller ones are right.
  That opening (`dogfirst_worker.js` there) has a fill light now; he was not looked at in it from here.
- The full `tools/check.sh` was not run on this branch, only `--preflight` (passed on `bf58c4e9`).
- `snd_guard_check` failed once in a preflight on a slow machine, then passed three times alone and in the next preflight. Nothing
  here touches sound. The cause was not found.

## Traps

- **A soft light hides the shape.** The hollow cheek went through every still of the street. `LIGHT=graze` in `tools/pup_shot.js`
  shows it, and the depth is measured now.
- **What looks like something poking through may be light or colour.** The pink at the shut mouth was three things: a real gap, lips
  whose normals looked up at the red screens, and a dark band finer than the coat's vertices. Mark a material (`MARK=^Mouth$`) and
  count its pixels before moving a face.
- **The cheek's filling must stay above the lips**, or it drags the mouth's corners. Look at the mouth open and from both sides after
  any change to the head.
- **Alpha is the hair's height**, not how much is seen. Whatever fades him, or draws him late as transparent, must know it.
- **A sheet can be made of old stills.** Asked before the street has opened, the shots fail quietly and the last ones are used again:
  delete them first. `tools/job.sh run` tells an ended job's result once more before it starts a new one, so look at the file's time.
