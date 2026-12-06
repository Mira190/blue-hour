# Home: the flat you live in

Asked for by the owner in December 2026: one building near the Scramble whose inside can be entered, with the rooms
where the one you play lives from day to day. On the walk only; never inside an episode unless the story asks for it.

| What | Where |
|---|---|
| The building and the flat's number | `cities/shibuya/city.json` `game.home` |
| The model, its light and its plan | `blender/build_home.py` -> `web/assets/home/home.glb`, `home.json` |
| The page's part | `web/game/home.js` (`OEHome`), made by `web/game/game.js` on the walk |
| Rooms inside a building, walked | `web/game/nav.js` `setRooms`, `roomAt` |
| The sofa at the window | a seat of `web/game/perch.js`, pushed into its list while the flat is loaded |
| The words | `web/i18n/{en,zh,ja}.json` `home.*`, `dyn.home.*` |
| Its check | `tools/home_play.js`; the walk's beat in `tools/walk_play.js` |
| The furniture | `web/game/furnish.js`, `web/game/furnikit.js` (docs/FURNISH.md): placed by the player, solid to the walk, lit by the bake where it stands |
| The mirror | a spot on the closet's mirror door; it opens the wardrobe (`OEWardrobe.open`, `web/game/wardrobe.js`, branch `wardrobe`) when that part is on the page, and offers nothing otherwise |

## What daily life in a game needs, from first principles

A place is worth going back to when three things are true of it.

1. **Time passes, and you have a place in it.** Blue Hour is an evening going from dusk into the night. A home gives
   that evening a before and an after: going out, and coming back after the last train. Switching off the light,
   drawing the curtains and laying out the futon close a day the way the city's clock closes it.
2. **It remembers you.** The mug is where you left it, the lamp is on because you switched it on, and the curtains are
   open because you opened them. When you come back they are as they were. That does more to make a place yours than
   any meter.
3. **Small things done have a body.** Putting the kettle on, the steam, taking the tea to the low table, sitting down
   with the crossing in the window. Each takes a few seconds, changes what is drawn, and leaves something behind.

**Needs**, then, but not meters. Rest, food and a wash rise with the game's clock (`home.js` `needsTick`: rest over 16
hours, food over 7, a wash over 20) and are never drawn. They show in two quiet places: the one line said as you come in
("A long day. The futon is in the corner."), and what the flat offers you. No warning, no penalty, no grind. Company is
not one of them: the story's people are the city's, and a call or a visit is the story's to give when it wants one
(an issue, `later`).

**Kept:** a real Tokyo 1K; the lights (the ceiling's, the lamp, the genkan's sensor light, the bath's); the curtains;
tea; a late bowl of noodles and the washing up; a shower; the futon laid out and slept on till the next hour, then
folded away; the sofa at the window, which is the walk's seat by Hachiko's wall indoors (a hold of Space runs the
night on); the lift and the building's corridor between the flat and the street.

**Left out:** skills, meters, visitors, more flats, a second building. Each would be a system; the owner's rule is the
core first. **Since added:** furnishing (docs/FURNISH.md, December 2026): the room's furniture is the player's, bought
from the purse, placed, moved and recoloured, and the room lit by the lamps placed in it.

## Every door: interiors as a system (the owner's scope, 3 December 2026)

The owner asked that every flat in the building be enterable, and asked after shops and restaurants. Decided from first
principles:

1. **A system, not rooms.** A city of enterable rooms is made the way large open worlds make theirs: a few templates,
   streamed in through the door (rooms and portals) only when you come near, one interior in memory at a time. Here: a
   Tokyo 1K and 1LDK template with variants (the plan mirrored, a furniture set, the tenant's things, lit or dark, tidy or
   lived in), seeded by the flat's number. Every door on the corridor opens into its seeded variant; 801 stays the
   hand-finished one that remembers you. The other tenants are in or out by the game's clock (a television's glow
   under the door, a line of text for a cooking smell, nobody answering). Never a loading screen: the next interior is
   fetched while you walk the corridor. On a phone, one interior in memory at a time, measured (`tools/mem_check.js`).
2. **Windows that are not entered still read as rooms** (the interior mapping of `web/interior.js`); where a window
   has a room behind it that can be entered, the two agree (its size, its light).
3. **Then a konbini** on the building's ground floor, as many Tokyo mansions have: one template, true to life since the
   chains are standardised, under a brand of this game's own (no real chain's name or logo). A coffee or an onigiri
   answers the day's needs; the door's chime, the fridges' hum, the staff's greeting in Japanese with its words under it.
4. **Then one small eatery** nearby: a ramen or standing-soba counter with a ticket machine, sat at and eaten at.

In that order, each landing only when it is finished: every check green and stills on a desktop and a phone that show
nothing wrong. Until then each stays on its branch.

## The building

An eight-storey block of shops and flats on Bunkamura-dori, Udagawa-cho (OpenStreetMap way 136691382, the map's
`いちご渋谷文化村通りビル`; PLATEAU 13113-bldg-138: usage 413, shops with flats, 8 storeys, 31.0 m). The flat is 801, on the
top floor, two flats a floor beside the lift (801 and 802).

How it was chosen, from the data:

1. **A line of sight from every building within 200 m of the crossing** (from its upper floor's face nearest the
   crossing, over every other building's height). The best was the six-storey corner block where Center-gai opens
   onto the Scramble (way 136690966), its corner cut square to the crossing 50 m off, and the flat was first built
   there.
2. **PLATEAU's use of that building** (the 2025 Shibuya CityGML, read by range requests with `pipeline/rangezip.py`;
   mesh 53393595): 13113-bldg-1695, usage 402, commercial, 4 storeys. No flats. It could not stay there.
3. **Every building of flats within 320 m** (usage 411, 412 or 413, four storeys or more; meshes 53393585, -86, -95,
   -96), and from each face of each, at its top floor: how much of the crossing (37 points within 25 m of its middle),
   Q-Front's screen and the Scramble Square tower it sees. None sees the crossing's middle: the Scramble is ringed by
   commercial blocks. 13113-bldg-138 sees the most: Q-Front's screen down Bunkamura-dori, the tower's crown, and a
   little of the crossing's western edge. The flat's window and balcony are on that face, 213 m from the crossing.

`build_home.py` finds the face itself (`game.home.looks_at`), slides the plan along it to fit (`UOFF`), finds the face
the lift stands squarely behind for the street door (`street_side`), and stops the build if any indoor floor lies
outside the footprint (`fits`). The street dresser leaves that door open in its ground-floor shop window
(`cities/shibuya/streets.py` `doors`, from `home.json` `entrance`): a shop window drawn across a door is a wall.

## The flat

A 1K as the letting agents draw one (about 25 m², research below), in the corner's frame: u along the cut, n into the
building.

- **The room**, 3.5 × 3.4 m (about seven mats) of oak-look flooring. Vinyl wall cloth in the white every listing shows.
  A two-panel sliding window 1.8 m wide onto the balcony. A round LED ceiling light, a closet with a mirror on its middle
  door, the air conditioner over the window wall. The furniture is the player's (docs/FURNISH.md): as you move in, a
  futon folded by the closet, a low two-seat sofa, a pale oak low table on an oatmeal rug, a floor lamp with a linen
  shade, a desk under the window's far end with its chair, and an oak shelf with a pothos on it.
- **The balcony**, 1.15 m deep. Frosted panels under an aluminium rail, and the partition board to the next flat (the
  one you may break through in a fire, with its green notice). The air conditioner's outdoor unit, the hangers for a
  laundry pole, sandals and a pot of rosemary.
- **The corridor kitchen**: a 1.5 m counter with a stainless top, a sink, two induction rings, a range hood, a small
  fridge with a microwave on it, and the kettle. A downlight.
- **The unit bath**, 1.9 × 1.7 m: a moulded room 15 cm up, with a tub, a basin under a mirror cabinet, a toilet and a
  shower on its rail. Its door is frosted.
- **The washer's alcove**: the pan, a drum washer and a shelf of detergents.
- **The genkan**, one step (15 cm) down at an oak nosing, on dark porcelain tile. A shoe cabinet, trainers, an umbrella
  in its stand, and a steel front door that opens out, as Japanese front doors do.
- **The building's corridor**: the next flat's door (602), name plates and bells, the stair's door under its green exit
  sign, and the lift's landing.
- **On the street**: a narrow entrance hall from the facade to the lift, floored in 600 mm stone squares, with the
  mailboxes, the auto-lock's panel and a fig. Two glass leaves slide apart as you come up. A steel surround, a shallow
  canopy and the name, MAISON UDAGAWA (a name of this game's own: the building has none in the data).

**Research.** Tokyo 1K listings and floor plans (the agents' standard drawings, and the `宇田川町` 1K listings of
2026): a room of 6 to 8 mats, a corridor kitchen with one or two rings, a "3-point" or separate unit bath, a washer's
pan in the corridor, a genkan a step down, an outward-opening steel door, and a balcony with frosted panels, a fire
partition and the air conditioner's outdoor unit. Taken as the plan's proportions and parts; no listing's photograph
or drawing is copied.

## How it is drawn

**The light is baked, one channel a source.** Inside a building the sun does not reach, the scene's lights would be
wrong, and six more scene lights would make every material in the city compile again. So Cycles bakes, into every vertex
(a grid of 11 cm), the light each source gives it: the sky through the window, the ceiling light, the lamp, the kitchen
and genkan downlights, the bath's light, and the building's common lights. That is eight floats a vertex (`_LIGHTA`,
`_LIGHTB`). The page mixes them each frame by the switches and the hour (`home.js` `lights`):

- the sky's channel takes the day's light, and after dark the city's own glow (warm and a little magenta, Shibuya's
  screens over the crossing), less of either with the curtains drawn;
- each lamp's channel is eased on and off; its shade glows with it.

The bake's grain is averaged across each vertex's neighbours twice (`smooth`), which keeps gradients of a metre or more.
Nothing random is laid over any surface. Tone changes where the material does: the stone hall's joints, the flooring's
planks (Poly Haven's `laminate_floor_02`, CC0, as the `flooring` set of `web/assets/pbr/`), and the wall cloth's fine
emboss (the `stucco` set's normal alone, at a quarter of its depth).

**Seen from the street.** The window's glass and the entrance's glass doors stand 4 cm proud of the city's wall. Behind
each is a portal drawn before the city, in depth only (`cutter`): the city's wall is not drawn behind the glass, and the
room is what is seen through its window, lit as you left it. Everything indoors is drawn before the portals
(`renderOrder` -3, the portals -2). The balcony, the frame, the canopy and the sign are lit as the city is (`ext_`
materials).

**Walked.** The rooms' floors (with their own heights: the genkan 15 cm down, the bath 15 cm up, the balcony 12 cm
down) and their walls and furniture as prisms go to the walking grid (`nav.setRooms`). On a room's floor the building's
own prism is not a wall; anywhere else it is, for everyone, as before. The camera's probe passes the building's prism
from inside a room and stops at the room's walls, and the rooms' ceilings are ceilings to the lens (`nav.ceilOver`).
Indoors the lens comes in to 2.3 m. The doors open as you come up to them (`doors.js`): the street's glass leaves, the
front door (out, 95°), the bath's door and the window's inner panel (it slides, so the balcony is walked onto).

**Built round you.** The plan (12 kB) is fetched as the walk begins; the model (1.1 MB, 54,000 vertices, the furniture
made on the page: docs/FURNISH.md) only within
90 m of the building (`load_m`), and it is let go past 135 m unless you are in the flat. Its floors leave the grid with
it. Tested: `tools/home_play.js`; a phone's memory: `tools/mem_check.js`.

## What is remembered

`localStorage` `bh.home.v1`, per viewer: the ceiling light and the lamp, the curtains, the futon (folded or laid), the
mug (on the counter or the table), the tea, the bowl, the needs and the minute they were last counted, and the visits.
A page with storage blocked keeps it for the page.

## What it sounds like

Made in `web/game/audio.js`, on the audio thread like every sound of the page: one water bed (noise through a band the
use shapes: the shower behind its door with its top taken off, the tap at the sink, the kettle rising from a rumble to a
hiss as it comes to the boil, a pot's simmer; `homeWater`), the kettle's switch clicking off (`click`), the steel front
door's latch and its weight as it comes to (`latch`), the lift's hum and chime, a thump for the futon, and the room's
own reverb once you are in (`A.place('inside')`). No new context, worklet or convolution.

## Three faults found in the stills, and their causes

- **The flat's walls faced out.** `wall_run` took the side a wall faces as a flag set by hand, and it was set the wrong
  way for the room, the kitchen, the bath and the hall: from inside their faces were culled and the city showed through
  the building. A wall now faces a point inside the room it bounds; the partition has its kitchen face, which was never
  built. The curtains were built with two faces on one set of vertices, which gave each vertex no normal and the bake no
  light: they read black. One face now, drawn from both sides.
- **The lens went through the kitchen's wall.** The chase camera treats an obstacle as thin (a post, a sign) when lines
  either side of the way are clear; indoors those lines start inside the building's prism, which a sweep starting in a
  solid does not meet, so every wall of the flat passed as thin. Inside the flat and its building nothing is thin, and
  the hemmed-in turn (which swung the lens to the face in the 1.4 m corridor on a phone) does not run there either
  (`web/game/game.js` `camHome`). `tools/home_play.js` turns the lens round at every spot of the flat, not only the room.
- **A phone could not open the front door.** The building was named in the plan by its index in the map's packs; a phone
  plays the district's packs, numbered apart, so the index named another building there and the flat's own stayed solid.
  It is named by its OpenStreetMap id (`nav.setRooms({ osm })`).

## Checked, and not

- `tools/home_play.js`: the way in from the street, the lift both ways, the front door, every offer and what it
  leaves, sleep to the next hour, the sofa's view, the lens kept inside the walls all the way round, the flat as left
  after a reload, and the model let go when you walk away. Run on a desktop (1440×900) and a phone (390×844).
- Stills on a desktop and a phone, at dusk and at night, beside a photograph of the corner.
- Not checked: a real GPU, WebGPU, Safari or iOS. The portal's depth trick in particular is to be seen on a phone's GPU.
