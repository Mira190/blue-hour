# Modelling an animal

Read this before a model of a living thing is begun, and do it in this order. It is what three of them taught: the guide's Akita
(`blender/build_dog.py`), the calico (`blender/build_cat.py`, docs/STRAY.md) and the puppy (`blender/build_pup.py`, docs/PUP.md). What the first
had learnt was left in its script's comments, and the third made the same mistakes over again until the owner named
them one at a time.

One command a stage, for an animal with an entry in `contracts/animals.json` (its script, its model, its measures and the photographs they
came from):

    python3 tools/animal.py pup face      builds it, holds the measures to the photographs, draws the face open, shut and from the side
    python3 tools/animal.py pup moves     refused while a measure is out; then its bones, clips and budget, every gait, and a phone's
    python3 tools/animal.py pup film      in the street (a job)

It does what can be done by itself. Whether it is alive is seen beside the photographs, by a person.

## 1. Photographs first, and numbers from them

- The very animal: breed, colour, age. Pictures of its grown kind only for what does not change with age (how the mouth is made).
- From in front, in profile, from behind, from above, the mouth open and shut, and a film of it walking. A breeder's page
  often has all of them, with the age in days. They are looked at, not copied into the repository; a page that refuses is left alone.
- Write the table before the sculpt, each a share of the head's width or the body's length: the eyes' middles, the nose, the muzzle's
  length and width, the mouth's corner against the eye, the ears' place and fold, the legs, where each colour begins and ends.
  Then hold the model to it (docs/PUP.md has the puppy's). A share taken off a picture is compared with one through a lens at the
  same distance: the eyes stand nearer it than the cheeks do.

## 2. The face before anything else

Eyes, mouth and ears on one still, in the real page's light, beside the photographs. No clip, no phone's index, no film until it holds:
each of the puppy's three heads threw away what had been made on the one before.

What makes it a toy, and what a living one has:

| a toy | the animal |
|---|---|
| round eyes, open all round, two hard dots of light | small and three-cornered, the upper lid cutting the iris and shading it, a dark rim, one light |
| eyes far apart | measure it: 0.30 to 0.37 of a red Akita pup's head, and ours was 0.45 |
| a white ball for a muzzle | a wedge that grows out of the cheeks |
| a mouth drawn as a line, a chin that drops out like a plug | a slit cut in the one skin, from under the nose to below the eye's outer corner; dark lips; a hollow behind |
| a jaw that opens as a box | the lips meet at the corner and each goes half the way: it opens as a V |
| lips that curl up, or turn down at the ends | a small dip, and a few degrees up to the corner: level or falling all the way he looks stern, shut |
| a tear at the haunch when it sits | the white of the groin turned out against the red flank: the fold before the thigh is the flank's colour |
| pink under the nose with the mouth shut | the lips are shut in the bound shape; the tongue and teeth marked, and none of them counted from nine sides |
| a pink or grey patch on the lip, in some lights only | the lips' outside takes the normals of the head uncut; no dark band finer than the coat's vertices. Look under every colour the screens go through |
| a tongue the lip comes up through | look at every clip that opens the mouth at four moments, close |
| cheeks cut back to make room for the mouth | full below the eye, in one line from the temple to the jaw. A soft light hides a hollow: it is measured, and looked at under one that grazes the face (`LIGHT=graze`) |
| a pale or dark patch for a shut eye | the lid is the hair it comes down from, with one dark line at its edge |

## 3. The coat

- Two or three clean colours, one soft edge where they meet, and no other mark but the breed's own.
- A hair's root is a deeper tone of the same hue. Darkened with grey, a cream coat goes dirty; a tone of its own for each hair speckles it.
- With shells, a layer steps aside less than a hair is wide, or each hair is a string of beads.
- The outline must be furry, and longest where the animal's is: cheeks, ruff, breeches, tail.

## 4. Moving

- Paws by inverse kinematics at the clip's own speed, written down with the clip; ears, cheeks and tail as springs that follow the body.
- Weights are looked at in the widest pose of each gait and with the mouth wide open, from the side and below: a hard edge there is a skirt
  the leg slides under.
- Bones, meshes and clips keep the names the page asks for, and a check holds them with the budget (`tools/pup_contract.py`).

## 5. Looking

- `tools/pup_shot.js` (or `cat_shot.js`) draws a sheet in two seconds: use it every round. `tools/pup_street.js` for the street's own light, at each hour,
  from the player's lens and next to a person.
- Look at the still itself for what is wrong, not for what was changed: both sides of the face, the outline as well as the inside.
- A still is of the file just built and lit as the page lights it: a build that stopped leaves the old model on the disk, and a harness
  that adds a light of its own flatters.
- The owner sees the face as soon as it is a face. Each word of theirs goes into the table in 2.
