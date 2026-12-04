# The street's pastimes

Between the walk's bigger moments, a minute of play with its own small skill and its own reward, local to the place,
that makes a player stay and come back. Shibuya's own are famous: capsule machines in rows at shopfronts, game centres
with crane machines and photo-sticker booths, karaoke. The walk has the first two (`web/game/pastimes.js`,
`web/game/gacha.js`, `web/game/arcade.js`); the walk only, never the story.

## Where they stand

`web/assets/pastimes/places.json`: the shopfront of the corner block on the south-west side of Center Gai's mouth, by
the arch (the footprint's east edge, map metres from `web/data/shibuya/buildings.json`, 37.7 m along Center Gai). A
capsule-toy shop stands at that corner of Center Gai by the Scramble (Udagawacho 21-8, its machines on the ground
floor and below), and capsule machines in rows at the doors of the street's shops and game centres are what the
street's photographs show. The row stands 2.6 m in from the corner: two tiers of six, backs to the wall, on a 12 cm
plinth, under a lit fascia. The game centre's door is further up the same front, 7.4 m from the corner. The building's front is drawn on its footprint's line here
(its glazed ground floor shows rooms drawn in the glass, `interior.js`, which read as a recess and are not one), and the
walking grid has the building's solid from that line: the machines' backs stand against it, inside the grid's margin,
so nobody walks through them (`places.json` `drawn`, held by `tools/pastime_play.js`). Nothing is
named after a real shop, maker or brand: the shop's fascia says カプセルトイ, the game centre is this game's own
(夜光, GAME YAKO).

## The capsule machines

- **The machine** (`gacha.js` `unit`): the common form of the type, 44 × 40 × 86 cm: a clear window with the series'
  card at its top and a pile of capsules under it, a steel coin plate with three slots and the price, a crank, a chute
  with a hinged flap. Twelve machines share one geometry for each shape.
- **The play** (`pastimes.js`): E (or a tap) facing a lower machine. The coins go in (from the walk's purse where the
  walk keeps one: `o.purse`, not yet; else the play is free), the crank is turned two full turns, clockwise, against
  its ratchet (a click every 30 degrees): E held, or the dial dragged round on a phone or with the mouse, an
  anticlockwise drag holding as a ratchet holds. The turn's end lets a capsule go: it falls under gravity down the
  chute, bounces twice and rolls to the flap. Take it out: the capsule comes to the lens, the halves twist on their
  seam and part, and the miniature rises and turns on its base, with a card: its number in the series, its name, a
  line about it, and whether it is new, rare, or another of one you had.
- **The draw**: a machine's pile, the rare one of each series one capsule in twelve and the rest even. No pity
  counter, no weighting by what you lack: the duplicates are part of it, as on the street.
- **The series**: two of six, this game's own, modelled in three.js to be looked at from a hand's length (painted PVC:
  a clear coat over matt paint, `MeshPhysicalMaterial`). *The Crossing*: a faithful dog (cream, one ear down, after
  the real one; the rare one, on brass), a taxi in an indigo and gold livery of this game's, the walk signal, a pigeon
  with an iridescent neck, a clear umbrella wet with rain, a drinks machine. *Night Street*: late ramen, a red lantern
  with 渋谷 on it, the koban, a black cat, a crow on a street lamp, the last train (the rare one).
- **The collection**: C, or the button: twelve cells in two sets, what you have lit with how many, what you lack a
  silhouette; a set completed is marked with the day. Kept in this browser: `localStorage` `bh.gacha.v1`
  (`have`, `turns`, `first`, `done`, and the game centre's `prizes` and `sheets`).

## The game centre

- **The door** (`arcade.js` `exterior`): an aluminium frame and two glass leaves lit from behind, the name in light
  over them; the leaves slide aside as you go in (`doors.js`, the same doors the map's interiors use).
- **The room**: a scene of its own, with its own lights, drawn in the frame's place while you are in (`covers`: the
  street is not drawn under it). A carpet, the ceiling's panels, tubes of colour on the walls, a row of video cabinets,
  three crane machines, the booth. A copy of your own figure stands in it (`SkeletonUtils.clone` of the rig you walk
  as, so in the clothes you wear). The interiors session's system (doors and streamed rooms) was not on any branch
  when this was built; when it lands, this room moves to its API.
- **The crane**: ¥100 a go. The first button (D or →, held) moves the gantry along, the second (W or ↑, held) moves it
  back; let go of the second and the claw drops. It stops when a prong touches a prize or the floor, closes until its
  jaws bite (the motor stalls on contact), lifts, carries to the chute and opens. The claw hangs on its cable as a
  damped pendulum the gantry's acceleration swings. The prizes (nine plush, four kinds) are spheres under gravity, solved
  by position six times a step: against each other, the glass, the floor, the chute's low wall and each prong as a
  capsule. Whether one is carried is down to where the claw came down, how it swung and how the prizes lay; there is
  no chance in it. A prize down the chute is yours (`prizes` in the collection's store).
- **The photo-sticker booth**: ¥400. Choose a backdrop (neon, sakura, the crossing at dusk), four shots counted down
  (3, 2, 1, the flash), each a different pose; then a frame and stamps, tapped onto the photographs where you want
  them; Print saves the sheet as the photo mode saves a photograph (a PNG, inside the press). The shots are drawn
  from the booth's own lens into a render target and graded as these machines grade (a little brighter, smoother).

## Built round you

Nothing is fetched or made until the walk is within `load_m` (110 m) of the shopfront; past half as far again it is let
go, the game centre's room with it. No light is added to the city's scene (a light makes every material's program
again): the machines' paint, the cards and the fascia glow by their own emissive, turned up as the evening darkens,
with a pool of light on the paving; the capsule's opening is drawn in a little studio of its own over the frame, and
the game centre's room is its own scene.

## Sound

`audio.js` `toy(name)`: the coins, the ratchet, the catch, the capsule's clunk and roll, the flap, the twist and the
pop, a little chord for a new one (and a brighter one for the rare one, a run for a set), the crane's motor and claw,
the prize bell, the booth's count. Short notes and noise on the street's own bus, nothing running between them
(docs/SOUND.md, "Every sound on the audio thread").

## Checked by

`tools/pastime_play.js` (desktop and phone; `STILLS=1` for stills): the shopfront built and on the ground, the offer
facing a machine, the crank turned by a held key or a dragged dial, a capsule at the flap, opened and counted and
kept, again, the collection, the walk handed back; the game centre's door, its room, the crane's buttons held, a claw
come down square over a prize lifting it, the booth's four shots, stamps and print, out to the street; the shopfront let
go when you walk away. `tools/walk_play.js` has a beat at Center Gai's mouth: the shopfront built and a machine
offered.

## Not yet

- Karaoke (a small room, an original song from the music synth, lyrics to time): not built.
- The walk's purse: the machines are free until the walk keeps yen (the taxi fares branch counts fares, it has no purse
  to spend from yet). `create({ purse })` takes one with `spend(yen, what)`.
- The room is not walked: you are set at its three places (the hall, the crane, the booth) and move between them.
