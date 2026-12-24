# The puppy

`web/assets/animals/akita_pup.glb`, from `blender/build_pup.py`: a red Akita of about ten weeks, 0.33 m at the withers, 0.45 m to the
tips of his ears. He is the dog of the dog mode (docs/DOG.md); the story's guide stays the adult. `docs/images/pup/look.jpg` has him beside the adult; `tools/pup_film.js` films him moving.

## What he is measured against

Photographs of red Akitas, pups of eight to twelve weeks and grown dogs (for the mouth), and a film of one at 62 days walking on a road, seen from in front, the side, above and
behind (breeders' pages and breed pages, December 2026). They were looked at and measured; none is in the repository, and no
outside geometry or picture went into the model.

| | the pups | him |
|---|---|---|
| the eyes' middles, of the head's width | 0.30 to 0.37 | 0.32 (0.36 off a still) |
| eyes | small, dark, three-cornered, the outer corner a little up | the same, a little larger than life |
| over each eye | a clean white spot, nearer the nose | the same |
| ears | thick, at the corners of the skull, folding forward: they stand later | the same; each on its bone |
| muzzle | a short wedge that grows out of the cheeks, white; a big nose | the same |
| mouth | a long slit from under the nose to below the eye's outer corner; black lips, the lower a band, the upper under its hair | the same |
| red | the crown, back, rump and thighs, down to the wrists and hocks | the same |
| cream | cheeks, throat, breast, belly, paws, the inside of the tail | the same |
| tail | a plump tight curl on the back | the same |

**Two clean colours.** The first coat read as dirty: every hair's root was darkened alike, which turned the cream grey, and each hair
had a tone of its own, so that at the lens's distance he was speckled. A root keeps its hair's hue now, the cream's hardly
darker than its tip; a hair's tone varies by 2 %; and where red meets cream there is one soft edge.

## The coat

Eleven layers of the skin's coarse twin (six and three where the hair is short), laid along the lie of the hair. A tile's alpha says
how high the hair stands at each point, a layer's vertices carry the height they are at in their colour's alpha, and the
material's own cut-out does the rest: no shader, and it works with the page's stock material. A phone draws four of the
layers and a lighter skin over the same vertices (`akita_pup.lod.json`, read by `companion.js` leanBody as it is).

## The mouth

The first one was a line drawn on a white ball, and a plug of a chin that dropped out of it: a toy's. This one is cut into the head's one
skin, hollow behind. What lies under the slit goes down with the `jaw`, about a hinge at the back of the cheek; behind
the corner the skin shares the turn. The slit is cut a little open, to be a slit at all, and he is bound with it shut: each
lip is brought half of what the jaw leaves open. `animal.py pup face` counts what is seen of the tongue and teeth then, from nine sides: none. The tongue bends at
`tongue` and `tongue_tip`; `pant` lays it over the lip.

## Figures

`python3 tools/pup_contract.py` holds the names, the clips and the budget (static `pup`).

| | the adult | the puppy | at most |
|---|---|---|---|
| the file | 2.79 MB | 1.48 MB | 1.8 MB |
| triangles, a desktop | 126,000 | 47,922 | 60,000 |
| triangles, a phone | | 22,193 | 25,000 |
| draws | 5 | 10 | |
| a phone's pixels filled, today's lens, screens | 0.21 | 0.09 | |
| the same, a lens brought down to him, screens | 1.05 | 0.39 | |

Pixels filled are every fragment of every layer with no depth test, at 390x844 and 1.25 to the point: the most it can cost, 5.6
deep where he is. Not measured: any real GPU, Safari, an iPhone.

## Clips

All on the spot, his paws set by inverse kinematics; ears, cheeks and tail are springs that follow his body.

| clip | | |
|---|---|---|
| `idle` 5 s, `sit` 4.8 s, `wag`, `sniff` | loops | |
| `walk` 0.62 m/s, `trot` 1.55 m/s, `run` 3.4 m/s | loops | the speed each is right at |
| `tilt`, `shake`, `bow`, `yawn`, `sit_yawn` | once | whole body; they begin and end standing (`sit_yawn`: sitting) |
| `bark` 0.3 s, `pant`, `carry` | over any other | the jaw and the tongue alone; no gait keys them |
| `blink` 0.2 s | over the gaits | the lids alone; `idle` and `sit` have their own blinks |

## Where his numbers are

`game.js` guide() makes him: his file, the speeds his clips are right at, where he changes gait, the height of his eyes, the strength of his
rim. `dog.js` has his pace, his room among legs and the lens, at its top. The glove hangs from `tongue_tip`, folded, at a hand's own size.
In play: `shake` standing, `bark`, `carry` with something in his mouth, `pant` after a run, `blink` in the gaits. Not used yet: `bow`,
`tilt`, `yawn`, `sit_yawn`, `wag`, `sniff`.

**His paws** came out grey: `grounding.js` lays its shade at the depth of 5 cm over the ground, and a paw is 4 cm high. Both dogs are drawn after it
now (`OEGrounding.over`, `companion.js` shade()), whole and solid (`docs/images/pup/shade.jpg`: whole, half faded, the adult). Half faded he is
fainter than half: the fade takes from his coat's alpha, which is how high each hair stands, before the cut-out reads it.
