# Hidden places

Asked for by the owner in December 2026: secret places (秘境) in the city, from first principles. Not invented
dungeons: real hidden spaces of Shibuya that a walker of the Scramble can find and enter on foot, each made to the
hero-level bar (docs/HERO.md: depth before breadth). They reward curiosity and the city's detail, and keep the game's
tone: quiet discovery, alone in a crowd. On the walk only.

| What | Where |
|---|---|
| The places, as data | `pipeline/hidden.py` -> `web/assets/secrets/secrets.json` (a few kilobytes, fetched as the walk starts) |
| The page's part | `web/game/secrets.js` (`OESecrets`), made by `web/game/game.js` on the walk |
| Their sound | `web/game/audio.js`: the rooms `PLACES.lane` and `PLACES.culvert` (through `reverb()`), the mixes `MIX.lane` and `MIX.river`, the falling water `fall()`, a glass on a counter `glass()` |
| Their pages in the notebook | `cities/shibuya/city.json` `game.finds.list` `place_nonbei`, `place_river` (kind `place`, place `area`); `finds.js` `note(id)` |
| Their words | `web/i18n/{en,zh,ja}.json` `dyn.finds.place_*`, `dyn.finds.group.place` |
| Their check | `tools/secrets_play.js` (desktop and phone), `tools/check.sh secrets`; the walk's beat in `tools/walk_play.js` |

## What makes a place a secret, from first principles

1. **It is found, not shown.** Nothing marks it: no icon, no glow, no line on the map, no word on the screen before
   you are in it. What draws you is what draws a person in the real street: a gap between two buildings with warm
   light at its end, a stair going down to the sound of water.
2. **The world changes at its threshold.** A few steps in and the light is the place's own (lanterns, frosted glass,
   lamps under falling water), and so is the sound: the Scramble's roar goes round a corner (the street's bus down
   9 dB and dulled to 2.4 kHz in the lane), and the walls give back your steps the way those walls would.
3. **It has one thing worth the finding.** Not a reward that counts: a moment. In Nonbei Yokocho a train goes by on
   the viaduct across the walkway and its lit windows slide along the bars' fronts. At the river's head the dark mouth
   of the culvert breathes cold air and the light of the falling water moves on its roof.
4. **It is real.** Both are where the city has them, at their size, from open data and photographs; the liberties are
   listed below.

## The places

Two were chosen of the four candidates the owner named, for being real, reachable on foot from the walk's start, and
the most moving:

- **Nonbei Yokocho** (のんべい横丁, Shibuya 1-25), 100 m north-east of the walk's start. About forty small bars in two
  lanes beside the Yamanote line; the lanes began in 1950 on today's Honten-dori and were moved here by the land
  readjustment. Its rows and lanes are OpenStreetMap's (ways 138670865 to 138670898; the lanes 1115659357 and
  1115659359), and the map already had the gaps between them: the east lane is 1.6 to 2.3 m between the rows, as
  photographs show it, and the west row's fronts face the walkway along the railway's viaduct.
- **The Shibuya River's head** (渋谷川), 300 m south-east, at the foot of Shibuya Stream: where the river comes out of
  the culvert it has run in since it was covered from 1961 for the Games, under Inari-bashi plaza (稲荷橋広場), and
  water falls the height of the Stream's wall into it (壁泉). The story's own history is in this water: the culvert is
  where the works of 1964 put the river under the street (docs/STORY.md).

Left for later: a high landing over the Scramble at the blue hour (the station's passages over the crossing; SHIBUYA
SKY is the story's already), and a deep station stair. Each wants its own hero-level pass.

## Nonbei Yokocho

- **The fronts** (`buildNonbei`): every face of a row that looks onto a lane (`pipeline/hidden.py`: an edge of the
  row's ring, as `buildings.json` draws it, whose outward normal points into a lane) cut into bars 2.4 to 3 m wide (34),
  each dressed from its own seed, standing 2.5 to 11 cm proud of the city's wall: a post at each end; a board below
  the window; frosted glass behind a dark wooden lattice, lit warm from the room at the open bars (about four in five),
  grey at the shut ones; a sliding lattice door; a tin eave (庇) 0.5 m out, galvanised or painted red; a noren of three
  panels over the door in one of six cloths with the bar's name; a red paper lantern (one in seven white) hung by the
  door with its word down its face (やきとり, おでん, 酒, もつ焼), lit after dark; at about half the bars a lit sign standing
  out over the eave (袖看板) read up and down the lane; the upper floor in vertical boards, painted corrugated tin or
  mortar, with a small window (a third lit), an air conditioner's outdoor unit on its bracket and an electricity meter.
  Wires sag across the east lane overhead.
- **Beside the bar** (docs/BAR.md, `web/game/nonbei.js`): the six-seat bar you can mind for a night has its own front on
  the middle block's west face. My fronts leave its 2.3 m of frontage to it (`pipeline/hidden.py` reads its place from
  `web/assets/pastimes/places.json` and cuts the face into bars either side of it), and in that lane its string of paper
  lanterns, its neighbours' sign boxes and the gate's board are the lane's: my bars there hang no lantern and no lit sign
  of their own, keep their lanterns' light on the fronts, and hand the camera a strip along the row where the bar's hang.
- **The door ajar**: one bar in the west row has its door slid half open, and behind it a room a metre and a half deep:
  the counter and its top, two red stool tops, a shelf of bottles, the menu in paper strips on the back wall (焼鳥 ¥200,
  もつ煮 ¥500 ...), a bare bulb. Now and then, near it, a glass is set down on the counter (`audio.js glass`).
- **The floor**: plain concrete in 1.8 m bays, laid only where no hero level draws its own ground (the Scramble's
  circle reaches the lanes' south end, and paves it there).
- **The light**: no light is added to the city's scene. Every vertex carries the light its lamps give it (each lantern,
  each lit window and sign, the bulb behind the door ajar; Lambert's cosine over the square of the distance), worked out
  as the lanes are built, and the evening turns it up (`uLamp`, from the daylight). The lanterns' paper and the signs
  glow by their own emissive (`uGlow`).
- **The thing to see**: a train on the viaduct across the walkway. Its cars' places come from the timetable
  (`trains.js` `live[].pts`); the shader lays a band of light at its windows' height along the west row's fronts and
  the walkway, broken at each window and each car's end, falling off with the distance, shaded below the viaduct's
  parapet, moving as the train moves.
- **The camera**: in the east lane the lens is brought in to the shoulder (`cam.distTo` 2.4 m, as the flat's corridor
  does): held at the street's distance it rode up over the eaves and looked down on the lane.

## The Shibuya River's head

- **The mouth** (`buildRiver`): a cast-concrete headwall 12 cm proud of the channel's head wall (as
  `pipeline/inland_water.py` draws the channel: bank 14.3 m, water 9.3 m, 8.1 m wide), the box culvert's opening in it
  5.6 by 3.0 m with a chamfered frame; behind it the box going back 14 m under the plaza with chamfered haunches and a
  joint every 6 m, darkening to black; the water going in. The channel's own head wall is kept from being drawn over the
  opening by a portal drawn in depth only before the city (the `cutter`, as the flat's window does).
- **The falling water**: on the Stream's wall from 3 to 34 m down the channel, panels of dark stone stood out from the
  wall, a stainless lip the water comes out under 0.55 m below the bank, the sheet down the stone (its streaks running
  down; thin, the stone seen through it), white water at its foot, and a line of warm uplights at the water's edge after
  dark.
- **The thing to see**: the mouth, and on its roof the light of the water moving: caustics, strongest near the mouth,
  lit by the uplights after dark and by the sky before.
- **The sound**: the falling water (`audio.js fall`): a splash low in the body and a hiss of the sheet on the stone, from
  the nearest point of the wall, its hiss lost as you stand back; the culvert's room (2.4 s, low, its first reflections
  the channel's width apart); the street's mix pulled back.

## The river could not be seen: its banks were left over the walk

The first stills from the riverside walk showed a concrete wall to the shoulder with a rail on it, and nothing of the
river. Measured: the Shibuya River's banks stood a median 1.0 m over the walk beside them at Shibuya Stream (92 % of
the points over 0.5 m) and 0.4 m along its long stretch to Ebisu (44 %); the Meguro River's were level with its walks.
**The cause**: `pipeline/inland_water.py` takes a channel's bank from the ground beside it as it stood when the step ran,
and the streets were graded afterwards (`pipeline/street_ground.py`); nothing tied the two together again, so the coping
and the rail stood where the ground had been. **The fix, at the step**: `python pipeline/inland_water.py --city shibuya
--relevel` works every walled channel's levels again from the ground as it is now, with the step's own rule (its
outlines kept: the raw Overture extract they came from is not in the repository), and moves each water with its lower
bank. After it the Stream's stretch is +0.05 m at the median and the long one +0.22 m. **The check**:
`tools/inland_check.py`, among the static checks, fails a walled channel whose bank stands a median 0.3 m or more over
the walk beside it, or more than a third of it over 0.5 m; it names the command that mends it. Reach: all five walled
channels of the map were re-levelled (the Meguro River moved +0.03 m at the median, the Shibuya River's four stretches
-0.98, +0.48, +0.13 and -0.26 m); none of the story's frames looks at them.

## The camera in a lane two metres wide

Turned round in the east lane, the chase camera went through the lanterns, the eaves and the signs: the walk's camera
stops at what the collision world holds, and a part's dressing was not in it. `nav.setCamSolids(key, prisms)` is the
general answer: a part hands the camera what it hangs over the walker (here each eave, lantern, noren, sign, upper front
and the crates and pots at the bars' feet, as prisms with a 12 cm margin) while it is built, and takes it back when it
is let go; `nav.clearFraction` reads it as it reads a room's walls. In the east lane the lens also comes in to the
shoulder (2.4 m), as the flat's corridor brings it. `tools/secrets_play.js` reads the lens against the drawn meshes, as
`tools/cam_ceiling.js` does, and `cam_ceiling.js` walks both lanes and the riverside walk once they are built.

## Built round you

The data (16 KB) once the walk starts; a place's meshes within its `load_m` (Nonbei 75 m, the river 80 m), let go
beyond half as far again, and both let go off the walk. No texture is fetched: one canvas atlas of 1024 px for the
lanes' cloth, paper, wood and signs, drawn once as they are built (the names in Shippori Mincho, the menu in Klee One,
the page's own fonts). The river reads the shared concrete normal map (`web/pbr.js`). On a phone the lanterns have
fewer sides; the rest is the same.

## Research, and what was taken

| What | Where it came from (licence) | What was taken |
|---|---|---|
| Nonbei Yokocho's rows and lanes | OpenStreetMap (ODbL), ways 138670865-138670898, 1115659357, 1115659359; PLATEAU's heights | Where the lanes and the rows are, the rows' heights |
| Nonbei Yokocho's history and character | Time Out Tokyo's guide to the yokocho (1950, moved by the land readjustment); gltjp.com 10870 ("about forty" bars along the tracks); jreast.co.jp Tokyo Moving Round; Tokyo Cheapo | Two lanes, about forty bars, lanterns, noren, signs. Looked at, not reproduced |
| The river's head | OpenStreetMap (ODbL): 稲荷橋, 稲荷橋広場 (way 625292269), 渋谷リバーストリート; the channel as `inland_water.py` draws it from Overture's base water | Where the culvert ends and the open channel begins |
| Inari-bashi plaza, its stair and the falling water | tokyu.co.jp (渋谷リバーストリート), tabi-mag.jp tk1480 and tk1481, gotokyo.org 1747 | The grand stair from the second floor down to the plaza, the river between the towers, the wall of falling water on the Stream's side, reclaimed water |
| The river's covering | ja.wikipedia 渋谷川 (CC BY-SA 4.0), docs/PAST.md | Covered from 1961 for the Games |
| Light baked into vertices, a room drawn behind a portal | `web/game/home.js` (this project) | The same method, worked out in the page instead of by Cycles |

**Liberties.** The bars' names (`pipeline/hidden.py` `NAMES`) are this game's own, none a real bar's; which bars are
open, their cloths and their lanterns are drawn from a seed. The culvert's opening (5.6 by 3.0 m) and the falling
water's extent along the wall (31 m) are estimates from photographs; no drawing of either was found. The menu's
prices are typical of the lanes, not any bar's.

## Stills

Each sheet: Nonbei's mouth from the walkway, the door ajar, the west row, the east lane; the river's mouth from the
walk, the channel from the walk at the plaza's end (`tools/secrets_play.js` with `STILLS=1`, a software renderer).

| | Blue hour | Night |
|---|---|---|
| Desktop (1440×900) | ![](images/secrets-1440x900-blue.jpg) | ![](images/secrets-1440x900-night.jpg) |
| Phone (390×844) | ![](images/secrets-390x844-blue.jpg) | ![](images/secrets-390x844-night.jpg) |

## Checked by

`tools/secrets_play.js` (desktop 1440×900 and phone 390×844; `STILLS=1` for stills; `ONLY=river` for the river alone):
from the walk's start along the walk's own ways (`route.js`), holding the key or the stick, to Nonbei's west lane and
up it, round to the east lane and up it, and on to the river's head; each place built as you come, the game knowing
you are in it, its room and its mix, its notebook page; the lanes' floor the first thing drawn along them and on the
ground drawn under it, every bar's front within 15 cm of its row's face as the city draws it, the walker's feet on
the floor drawn, the culvert's frame on the channel's head wall and the falling water's stone on the Stream's wall
(rays through the drawn meshes, never the walking grid); the lens turned 16 ways at three pitches at four points along
each lane and at the river's head, never inside a building and never through an eave, a sign or a wire; both let go
back at the Scramble. `tools/walk_play.js` has a beat at Nonbei's mouth.

## Not yet

- **Photographs beside the stills.** Wikimedia Commons refused this session's requests (rate-limited), so the stills
  were not set beside freely licensed photographs of the two places; the places were checked against the sources listed
  above, as read. To be done from a machine that can reach Commons.
- **The falling water** reads at night from the plaza's end, faintly from the walk; its sheet is a shader on a plane, and
  a real one has depth at its lip and spray at its foot. The culvert's interior is a dark box, not modelled to its
  ribs.
- **The lanes** have no people of their own (the crowd walks them) and no voices behind the doors but a glass set
  down; a bar to sit in would be a room of `pastimes.js`'s kind.
- **The rest of the four candidates**: a landing over the Scramble at the blue hour and a deep station stair.
- **A real GPU, Safari and iOS** were not tried; the stills are a software renderer's.
