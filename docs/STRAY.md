# The calico

A street cat of the station's corners, on the walk (`web/game/stray.js`, `OEStray`). She is the notebook's cat
(docs/FINDS.md): a female calico, her left ear tipped. She can be met, fed and followed, and fed she sometimes shows
you something. The walk only, never the story.

Why a cat: a walk at night through a crowd is lonely by design (docs/PASTIMES.md, docs/BAR.md), and the small warmth the
walk offers is found in small things. Tokyo's stations have their cats, fed by the people who work there; the
notebook already had her asleep by Hachiko's plinth and by a bar's door in Nonbei Yokocho. Now she lives there.

## Who she is

- **A sakura cat.** Her left ear's tip is cut straight across: trapped, spayed and returned, as the wards' TNR
  programmes mark a street cat that has been seen to (地域猫, a community cat; the city of Kumamoto's leaflet, and Shibuya
  ward's own programme). She is fed by the people of the place, and she is nobody's.
- **Calico** (三毛猫): white with large patches of orange and black. A calico is nearly always female: the orange and the
  black are carried on her two X chromosomes, and each patch is a lineage of cells that kept one of them. So her coat
  has a cause for every change of tone (AGENTS.md, "The bar"):
  - white from the belly up (the white-spotting gene works from the underside and the paws): her chest, belly, legs,
    paws, muzzle, chin and the blaze up her nose;
  - the colour on her back, her crown and the tops of her flanks, in a few large patches with crisp edges, a patch of
    orange meeting one of black at a line;
  - her face split down the middle, orange round her left eye and black round her right, as calicos' often are;
  - a faint tabby banding in the orange (the red's own stripes), none in the black;
  - the nose leather, the insides of her ears and her paw pads pink.
- **Her size.** An adult female domestic cat: 0.24 m at the shoulder, 0.46 m from breast to rump, a 0.30 m tail, about
  3.5 kg. Beside the guide's Akita (0.65 m at the withers) she is a third of his height.

## Her body

`web/assets/animals/calico.glb`, built by `python blender/build_cat.py` (Blender 5.2 as a Python module, `pip install
bpy==5.2.3`), by the method of the Akita's (`blender/build_dog.py`): sculpted as a signed distance field from her
anatomy (`pipeline/sculptkit.py`), meshed at 4 mm, weighted by Blender's heat from a skeleton of 17 bones (hips, spine,
neck, head, three of the tail, and each leg's two or three), each leg placed by inverse kinematics in her sagittal plane.

- **Clips, on the spot:** `idle` (standing, her tail up and its tip moving), `walk` (a cat's lateral walk, 0.62 m/s, the
  hind paw landing where the fore paw was), `trot` (1.5 m/s), `sit` (on her haunches, the forelegs straight, breathing
  twenty times a minute, her tail laid round her side) and `eat` (crouched over a dish, the head down, nodding as she
  chews).
- **Her eyes** are glass spheres in sockets cut into the head, an amber-green iris round a tall slit pupil, the cornea's
  gloss over them, so that each holds a point of the sky.
- **Her coat:** the colour on the skin's vertices; 9,000 guard hairs, cards a centimetre long laid back along the body
  (none on the face or the ears, whose short fur is the skin's own), each carrying the skin's colour at its root, so a
  patch's edge is a line of hairs; and her whiskers, twelve a side and three over each eye, white, drawn a pixel wide by
  `companion.js` `thin()` as the Akita's are.
- **Sizes:** 47,600 triangles and 1.6 MB, meshopt-compressed; on a phone her body is drawn from a lighter index over the
  same vertices (`calico.lod.json`, `pipeline/lod_index.mjs`: 14,300 triangles), and her guard hairs only within 7 m.

She is walked by the guide's own runtime (`web/game/companion.js`), made through the game's `guideNew` with her own speeds:
her way planned round the crowd and the walls, kept off the player, her clip chosen by her speed, her head turned to what
she watches over the clip's pose and taken off before the next frame (AGENTS.md, "A pose laid over an animation"). Two
small things were added to it: `hold(clip)`, a clip held over the one her speed would choose (the eat clip at the
dish), and the pale ring the guide shows while he leads is hidden for her: nothing marks her.

## Where she keeps

She keeps to a few real places by the hour, as a street cat keeps to the warm and the quiet (`stray.js` `HAUNTS`).

| Hours | Where | Why there |
|---|---|---|
| 7:00 to 13:00 | the shade of Hachiko's plinth | an alley cat was photographed asleep there (SoraNews24, 18 August 2015); the notebook's cat by day |
| 13:00 to 17:00 | under the Ginza line's viaduct east of its station | out of the sun and the rain, the deck 10 m over the street |
| 17:00 to 21:00 (in the cold months, November to March, until 22:00) | beside the pair of drink machines 45 m into Center Gai, on the side away from the recycling box | a machine's condenser blows warm air out at its foot, and Tokyo's street cats winter by them |
| 21:00 (22:00 in the cold months) to 7:00 | a lane of Nonbei Yokocho by the tracks | a quiet lane of small bars; the notebook's cat by night |

She is made when the walk comes within 70 m of where she is and let go beyond 110 m (docs/PERFORMANCE.md "What is not
seen costs nothing"). When the hour moves her and you are near, she gets up and walks to her next place, and you can
follow her; when you are not, she is simply there.

Every place is checked against what is drawn: rays down through the drawn meshes at her paws and haunches, and level
rays across her body, never against the walking grid alone (AGENTS.md, "The walking grid is not the picture";
`tools/drawn_seat.js`'s rule).

## Met, fed, followed

- **Met.** Within reach of her on foot, E (a phone's main button): *Crouch and hold out a hand*. She comes the last step
  to your hand, sits before you and looks up at you. The first time she says what she would like: the corner shop on
  Center Gai sells cat food.
- **Fed.** The corner shop (`konbini.js`) sells a pouch of wet cat food for ¥160, paid from the walk's purse by the
  card or in cash (docs/PURSE.md), as a Japanese convenience store's pet shelf does. With a pouch: *Give her the cat
  food*. A little paper dish is set down, she crouches over it and eats for about ten seconds.
- **Followed.** Fed, she sometimes shows you something: the nearest thing of the notebook you have not found, within
  90 m, one she has not shown you before; the first time always, then one time in two. She looks back at you and sets
  off, waits if you fall behind, and sits by it. What she shows is still yours to notice (docs/FINDS.md): she does not
  find it for you.
- **The notebook's cat is her.** Where she is at the notebook's cat's place, the notebook's cat of the hour is noticed
  by looking at her (`finds.js` `standIn`), and its own sketch of a cat is not drawn; where she is somewhere else at its
  hour (the afternoon under the viaduct), neither is there. When the hour moves her while you are beside
  her, she walks to her next place and can be followed; left 40 m behind, she is simply there. Before that, a walk of
  90 m to Nonbei Yokocho at a cat's pace took two and a half minutes, and the notebook's night cat was away all that
  time (`tools/finds_play.js`, on the runners).
- **Kept in this browser**, versioned: `localStorage` `bh.stray.v1` = `{ v: 1, treats, fed, met, led: [find ids] }`. The
  shop puts a pouch in it; she takes one when fed.
- **The commission.** Aya at the corner shop asks for a picture of her (docs/COMMISSIONS.md).

## What was looked at, and what was adopted

| Work | Licence | Adopted |
|---|---|---|
| Feline anatomy (Hudson and Hamilton, *Atlas of Feline Anatomy for Veterinarians*); measurements of adult female domestic cats | facts | her size and the proportions of her limbs and skull |
| The genetics of the calico coat (X-inactivation, the white-spotting gene's ventral start) | facts | where her colour is and is not, and the crisp edges of its patches |
| TNR programmes' ear-tipping (the city of Kumamoto's leaflet; Shibuya ward's 地域猫 programme) | facts | her cut ear |
| Open worlds and walking games with animals to meet, pet and follow, and games with a cat as their walker | read for design | an animal you approach, crouch to and are known by; one that leads you somewhere, and waits. **Not** a bond meter, a quest marker over her, or a reward screen |
| The guide's Akita (`blender/build_dog.py`, `companion.js`) | this repository | the whole method: the sculpt, the planar legs, the coat's cards, the whiskers, and the runtime that walks her |

No other game is named or copied. She is this game's own cat.

## Checks

- `tools/stray_play.js` (desktop 1440×900, and `VW=390 VH=844` for a phone): each of her places at its hour, she made
  there, on what is drawn under her and with nothing drawn through her, a still of her; then by day at Hachiko's plinth,
  a hand held out (she comes and sits), the world held fifty frames with her head turned to you (it keeps its turn), a
  pouch bought from the purse, fed (the eat clip), and led to a thing of the notebook, followed on foot until she sits
  by it. `SURVEY=1` lists the walkable ground under the Ginza viaduct.
- `tools/cat_shot.js`: her model by itself in each clip from four sides, and beside the Akita, for the eye.
- `tools/walk_play.js` has her beat on the walk's own play.

![Her four places at their hours, met, fed and leading, on a desktop](images/calico-1440x900.jpg)
![The same on a phone](images/calico-390x844.jpg)
![Her model in each clip, from four sides and beside the Akita (tools/cat_shot.js)](images/calico-model.jpg)

## What she found on the way

- **Photo mode could not be used under a viaduct or a deck.** Its lens was kept off the ground with `nav.groundBelow`,
  which is a flying body's rule: the top of any building or pier over the point, whatever its height, so that a
  helicopter never comes down under a roof. Under the Ginza line's viaduct the lens was lifted 8 m onto the deck, and the
  same held under every deck, slab and station building over a street. The cause was the rule, so the rule was added:
  `nav.eyeGround`, an eye's ground, where a solid wholly over the eye is a ceiling and one the eye is inside lifts it
  out over its top. Photo mode, the replay's camera and the wardrobe's camera use it (`photo.js`, `replay.js`,
  `wardrobe.js`); the helicopter, the parachute and the cars keep `groundBelow`. `tools/stray_play.js` fails when photo
  mode's lens is not where it was put.
- **No tier draws its ground apart from the walk's; a harness read through what a phone had let go of.** The first
  play read her 4 cm over the paving at Hachiko on a phone, and this page put it down to the low tier's missing fine
  parts. That was wrong: the setts are in the hero level's main model, which both tiers draw. A phone's lean tier lets go
  of a mesh's vertices once the GPU has them (`world.js` `shed`), the landmark's own paving among them, and a ray cast
  down through the drawn meshes passed through it and met the hero level's setts 4 cm under it. Every seated person's
  check on a phone said "cannot be read here" and passed the same way (`tools/drawn_seat.js`, `tools/walk_play.js`). So a
  harness that reads what is drawn keeps a phone's arrays (`tools/keep_arrays.js`: the calico's play, the walk's play,
  `tools/visitors_check.js`), and she is held to 4 cm on either tier; on a phone she reads 0.0 cm at Hachiko.
- **The walk's floor on what each tier draws** is `tools/tier_ground.js`, in `tools/check.sh` (finds) on a desktop and a
  phone: over 29 by 29 points round Hachiko's square, the floor a walker coming over the ground stands on against a ray
  down through what that tier draws, where a body has room. It found two faults of the walk's own, the same on both
  tiers, both fixed at their source:
  - the floor a walker steps onto from beside a landmark's top was spread over a square of `FOOT` (0.9 m), 1.27 m across
    its corners: round the two planters and the bed behind him a walker stood on the air up to a metre off their walls.
    It is a circle of `FOOT` now (`nav.js` tileFloor), the reach straight out that climbing a plinth or a step needs kept;
  - the lilyturf in the bed, cards on a picture with holes in it (a `cutout` material), was solid, and a floor at its
    leaves' tips 34 cm over the soil. A cutout is never solid now (`navcells.js`).
- **Before a hero level is shown** (a phone's first seconds, any page before it is near one) the walk stood on the level's
  floor all the same: its drawn ground, less its lift, is the walk's terrain inside its circle (a patch,
  `pipeline/hero_floor.py`), and the city's own ground drawn there lay 4 to 13 cm under it at Dogenzaka and Miyamasu.
  Now what is stood on follows what is drawn (`nav.js` lift): the city's tiles and the paving the level hides (read from
  their own triangles, `navcells.js` hidTri) until the level is shown, the level's floor from the frame it is. What is
  placed once (a deck's end, a machine) keeps the level's ground. Things on the ground follow the same floor
  (`finds.js` settle): a find's height is the level's, kept within 3 cm of the floor, and the city's ground until the level
  comes. `tools/tier_ground.js HERO=off` holds this on a phone at Dogenzaka and Miyamasu, `tools/finds_play.js HERO=off`
  the things there, and the counter-example (`OLD=1`, the page with `?unshown=level`) must fail.
- **The city's tiles as drawn.** Near the player the city's ground is its 5 m tiles drawn simplified to within 5 cm
  (`world.js` gridLod), and the walk read the grid they were simplified from: up to 5 cm over or under them, anywhere on
  the map. Now the walk reads them as drawn (`nav.js` drawnAt) from each tile's grid points and the plan it was simplified
  by (`gridLod` keeps it on the geometry: its blocks, and which of their edges' points it kept), without a copy of the
  triangles (732 KB on a phone for the four tiles round the player; a copy was 9 MB): within the millimetre, and no
  triangle more is drawn. `tools/tier_ground.js` holds it on the city's tiles out of every level (upper Dogenzaka) on both
  tiers, and its counter-example (`GRID=1`, `?drawnground=off`) must fail where the tiles are simplified.
  What it allows, and says: within `FOOT` of a top (53 points, its edge at most 0.85 m off), the walker stands on the
  top before the feet are over it, which stepping up needs; and a lip under the knee (`KNEE`), a rock in the bed, is
  walked through by design.

## Left open

- Her voice: a chirp when she knows you, a purr at the dish. Every sound is made on the audio thread (docs/SOUND.md);
  hers are a follow-up for `audio.js`.
- On top of a drink machine, where Tokyo's cats are photographed in winter: the machine's top is drawn (vending.js), and
  a seat there needs its own check against the drawn top.
