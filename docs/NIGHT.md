# The city at night

> **Scope, November 2026.** The project is now one story on one map: Blue Hour, at the Shibuya Scramble
> ([STORY.md](STORY.md)). This page was written while the project built many maps, a globe and a model viewer.
> Where it names another city, the title screen, the viewer or the reef sites, it describes work kept at the tag
> `archive/world-2026-11`; the shared code it explains is the code Shibuya runs.

After dark every city shows its lights the way an aerial photograph does: lines of
street lights along every mapped road, the pavement and the foot of the buildings lit
under them, the traffic's headlights and tail lights, office towers lit floor by floor
with their crowns lit, red lights on the tallest tops, and over it all a deep blue sky
with the city's glow low on the horizon. The model viewer and the game share all of it
(`web/night.js`, `web/world.js`, `web/buildings.js`, `web/lens.js`).

| Sydney: the Harbour Bridge, its traffic and the CBD in the harbour | Paris at 23:30: the street grid from 1.5 km |
|---|---|
|  |  |
| **Paris at dusk: the boulevards light the lower floors** | **The game: Tokyo from the helicopter** |
|  |  |

Before this, the night was a grey dusk: the same Tokyo view at 21:00.

## What makes a night city read as premium

We looked at how night cityscapes are photographed and lit, and at how real-time
renderers draw night cities, before deciding what to draw.

- **The sky is never black.** Photographers shoot cities in the blue hour, or expose a
  night so that the sky stays a deep blue: the sky and the artificial light are then of
  similar brightness, both read, and the warm lights stand against a cool sky
  ([Mark Gray](https://blog.markgray.com.au/blog/blue-hour-photography),
  [Zoner](https://learn.zoner.com/making-the-most-of-the-blue-hour/),
  [Amateur Photographer](https://amateurphotographer.com/technique/get-better-night-shots-cities/)).
  The orange–blue split does most of the work.
- **A hierarchy of light, not an even grid.** Facade lighting designers contrast the
  parts of a building: the body is left dark with its windows, and the light goes to the
  crown, the verticals and the entrances, mostly in white light with its temperature
  varied rather than in colour
  ([Masterlight](https://masterlight.ee/facade-lighting-design/),
  [Alcon Lighting](https://www.alconlighting.com/blog/?p=9725),
  [IADA 2025, ZILART Tower](https://ad-c.org/winner/zilart-platinum-winner-architectural-and-facade-lighting-category-iada-2025/)).
  A tower drawn as a grid of equally bright windows looks cheap.
- **Offices light by the floor, homes by the room.** A tenant's floor, or the cleaners
  going up the building, light whole storeys; flats light one window or two. From across
  a city an office tower reads in bands.
- **Fewer windows lit, and brighter.** In an aerial photograph of a business district
  two hours after sunset most of a tower is dark, its lit floors bright against it, in
  bands and in runs, some brighter than the rest; offices are under cool white
  fluorescent or LED light and homes mostly warm. A tower lit everywhere at one level
  reads as a light grey block. In Japan many homes are lit by daylight-white ceiling
  lights (6500 K is a standard option of the ceiling fixtures sold there;
  [Village House](https://www.villagehouse.jp/blog/en/interior-design/how-to-choose-the-perfect-lighting-for-your-home/)),
  and the flats of Hong Kong's estates by tubes, so their windows read cool too.
- **Landmarks floodlit from below.** Osaka Castle's keep is lit every night to Motoko
  Ishii's design, converted to LED in 2023
  ([Lumenpulse](https://www.lumenpulse.com/projects/589/osaka-castle),
  [MONDO\*DR Awards 2024](https://mondodrawards.com/2024/?p=3536)): white walls bright,
  the copper roofs catching the light, the stone base lit warm. Kyoto Tower is floodlit
  white, and Tokyo Tower has Ishii's *Landmark Light* (1989): orange sodium lamps from
  October to early July and white metal halide in summer
  ([Tokyo Metropolitan Government](https://www.tokyoupdates.metro.tokyo.lg.jp/en/post-346/),
  [ECD](https://www.ecdonline.com.au/content/efficiency-renewables/article/motoko-ishii-lights-up-sparc-2-13-732541313)).
- **Glass reflects.** At night a curtain wall is a dark mirror: blue sky above, the
  city's glow and its neighbours' lights below.
- **Many lights as materials, not light sources.** Real-time night cities draw street
  lights, windows and traffic as emissive materials rather than one light per lamp
  (the Unreal Engine *City Lights* tool reports 1–1.5 ms for a whole city this way;
  [forum](https://forums.unrealengine.com/t/released-city-lights-night-city-traffic-streetlights-and-lit-windows-without-light-actors-ue-5-1-to-5-8/2841691)),
  and per-building window lighting is procedural (Chandler, Yang and Ren 2015, cited by
  [Hlavová, *Rendering Night Cities*, 2025](https://dcgi.fel.cvut.cz/en/theses/2025/hlavoter/)).
  Faking night by thickening the haze is a known mistake
  ([Planetside forum](https://planetside.co.uk/forums/index.php?msg=271595)).

No code was taken from any of these; the ideas are general. What was adopted, and where:

| Idea | Here |
|---|---|
| A sky that stays blue, warm low down | `world.js`: after dark the sky shader blends to a designed night sky, deep blue overhead and the city's glow over the horizon (`style.skyglow`); the haze at the model's edge is the night's blue |
| Warm lights against cool shadows | `lens.js` `uNightTone`: at night the grade takes the shadows to blue and the lights to amber |
| A hierarchy on the towers | `night.js`: crowns lit on 60% of the towers over 60 m (a wash up the top storeys and a line along the parapet, mostly white), on the tower's own top, not a small box on its roof (a plant room, a lift overrun, a sliver of the survey's model: under 300 m² and under 40% of a part whose roof is up to 8 m below), which lit all round reads as a lantern; a tower whose roof is walked on (scene.json `deck_z`: SHIBUYA SKY) always lit, in white, its crown a draw of its own let go while the camera is up on that roof; `buildings.js`: lobbies lit all night |
| Offices by the floor, homes by the room | `buildings.js`: an office's lit rooms follow its floors, and offices empty through the evening; each building keeps its own evening; each lit run has its own brightness, a few floors bright |
| Fewer windows lit, and brighter | `buildings.js`: lit rooms 1.6 times as bright as before and fewer of them (an office two thirds as many at 19:00, three quarters at 21:00); offices under cool white, a floor in four warmer; homes warm, or cool in Japan and Hong Kong; `world.js`: the landmark towers' curtain walls (Hong Kong's) light in runs under cool white too |
| Offices by the floor, behind a hero tower's glass | `interior.js` offices: Scramble Square's storeys traced behind its skin, each a plain room under rows of line luminaires, lit whole by its use's hours, in one cool white for the whole tower (docs/HERO.md, "Its floors after dark") |
| Landmarks floodlit from below | `world.js` `flood`: a landmark's walls lit full, the undersides of its eaves more, its roofs at a graze, fading up the building; Osaka Castle (its stone base too), Kyoto Tower, Tokyo Tower (its colour by the season), the Harbour Bridge's arch and the Opera House's sails |
| Glass that reflects | the environment light is drawn from the night sky, so curtain walls mirror blue above and warm below |
| Lights as materials | `night.js`: lamps, traffic and tower lights are points and strips in three draw calls; the light on the ground is one texture |

## The pieces

**Street lights.** A lamp every 28 to 44 m along each mapped road by its class, at the
kerb, on one side of a small street and staggered along both sides of a large one, 5 to
13 m up, in the city's mix of high-pressure sodium and LED. The lamps OpenStreetMap
maps (park paths, footways) are lit too. A lamp is a point of light that keeps its size
on screen as it recedes and dims more slowly than the inverse square, so the far city
still sparkles; it is brightest seen from the side, as a lamp's lens is.

**The light on the ground.** Every lamp's pool, stretched along its road and centred a
little out over it, is splatted once into a map over the model's frame (2048 texels on
the long side, 1024 on the low tier) and kept as square roots in 8 bits, with mipmaps.
The ground adds it to what it reflects, so lit asphalt shows the photo's road markings;
piers and bridge decks do too. Building walls add the light in front of them, fading up
the lower floors. A coarse mip of the same map is the glow of a busy district. Where
pools overlap (a boulevard's two rows, a bridge, a junction) the light rolls off on a
soft knee instead of adding up to white.

**Traffic.** Cars as points of light moving at the road's speed on its side of the road,
white where they come towards the camera and red where they go away, as many as the hour
has (rush hours full, three in the morning a sixth). Motorways run one way along each
mapped carriageway. In the game the real cars near the player take over within their
radius of the camera (`game.crowd.radius_m` plus 100 m; 550 m by default).

**The towers.** Red aircraft warning lights at the corners of every top above the
country's height (60 m in Japan, where they flash together forty times a minute; 90 to
110 m elsewhere, steady), and lit crowns.

**The windows.** An office lights by the floor, in runs of six bays, and a home by the
room. The share of rooms lit follows the hour: offices four floors in five at 17:00,
three in four at 18:00, half at 19:00, a third at 20:00, a fifth at 21:00 and a few all night;
homes up to under half through the evening. Each building takes 0.3 to 1.7 times that
share, so one tower works late beside another all but empty. A lit run has its own
brightness, most at room light and one in ten bright, and its own light: offices cool
white (4000 to 5000 K) with a floor in four warmer, homes warm with a share under cool
ceiling lights (0.55 in Japan, 0.6 in Hong Kong, 0.15 elsewhere). Once a run is under a
pixel the facade takes the mean of all that, so a far tower keeps its own tone.

**Floodlit landmarks.** A landmark's floodlit material with `flood` is lit from below
(`world.js`): walls full, the undersides of eaves a little more, roofs facing up at a
graze, falling off up the building, and the light comes back off the surface in its
pattern (the courses of a stone base, the tiles of a roof). Osaka Castle's keep is lit
warm white with its copper roofs and its stone base lit; Kyoto Tower white with its deck's
windows lit; Tokyo Tower orange, white in summer (`emissive_dates`); the Harbour Bridge's
arch softly from its deck; the Opera House's sails from the podium, full at their feet and half
that at the crowns, the tiles facing up catching most of it. Without `flood` a floodlit material glows evenly, as signs and
screens do (the Eiffel Tower's gold, Hong Kong's frames and crowns).

**Poles.** The generated lamps stand on poles with an arm out over the road, in
instanced batches of 300 m squares drawn within 500 m of the camera. A pole stands behind
the kerb, clear of a car pulled in there (`web/streets.js` setback: the kerb line plus a
car's half width), and never in another road: where the spot beside its own road falls
inside the band of another (beside a junction, between a dual carriageway's two lines,
which the game draws over each other), the lamp moves up to 8 m along its road, failing
that to the nearest kerb clear of every road within 6 m, so the footway keeps its light,
and is left out only where neither will do. Before this, 1,662 of Sydney's 6,354 poles stood in a
carriageway. In the game a pole that would stand in a building's wall is taken away and
its lamp hangs on a bracket there. The lamps OpenStreetMap maps are moved out of the
carriageways the same way before they are lit (`OEStreets.tidy`). A city can keep a square
clear of poles (`night.clear` in `city.json`, as Shibuya does over the scramble, whose paved
crossing is far wider than its streets).

**Big screens and lit signs.** A landmark can carry LED screens (`led_screen`, below) and
lit signs, and say how much light they throw on the street in front of them
(`landmarks.json` `glows`: `[x, y, radius m, colour, strength, on hour, off hour]`). A glow
without hours goes into the same light map as the lamps' pools; one with hours (a screen that
plays from 9:00 to midnight) goes into a map of its own, a quarter as fine, that is switched
with them. Either way it is in the screen's mean colour, so the pavement of a crossing ringed
by screens takes their colour while they play.

**When.** Everything fades in as the street lights come on, about when the sun sets.
Offices empty through the evening to a few floors lit all night (the windows, above).

**The night sky and the haze.** The sky's own model lifts a night sky to a grey tenth
of the day's, which lit every glass tower as if under an overcast evening. After dark it
now blends to the designed sky. The environment light is drawn from it, after the haze
for the hour is set: it used to keep the previous hour's haze, so a night kept the day's
bright horizon in every reflection (the cause of the grey nights in the game too).

## The air between: the city from a height (issue 125)

Frame 4's Stop and the walk to the helicopter are played on SHIBUYA SKY's roof, the one place in the story that looks
over the whole city, and from it the city was a field of small lit blocks in one blue-grey tone: no haze, nothing
between near and far, a hard horizon. The map is 4 km across and the view's fog began at 6 km, so inside the map there
was no air at all; the far skyline past it had its own (`OE_FAR`), and stood pale against a sky as deep at the horizon
as overhead.

What photographs from the roof at that hour show (Wikimedia Commons, taken 6 to 30 minutes after sunset; listed in
docs/HERO.md, "SKY STAGE at blue hour"): buildings lose their contrast within 3 to 5 km and are flat shapes with lights
past 8; the horizon dissolves into a pale band, the palest thing in the picture; the arterial roads are amber and the
strongest colour, their light standing in the air over them; offices are cool white, often a little green, flats and
hotels warm.

How real-time cities draw it, and what was taken (ideas and constants; no code):

| Source | Idea | Here |
|---|---|---|
| Inigo Quilez, "Better fog" (iquilezles.org/articles/fog; an article) | fog whose density falls off with height, integrated along the ray in closed form; its colour by direction | `world.js` `edgeHaze`, `AIR`: an exponential layer 240 m deep over the streets, the optical depth from the camera's height to the fragment's in closed form |
| Unreal Engine's Exponential Height Fog (Epic's documentation) | a second, lower layer; a most opacity; a start distance | the low air's own colour (below); `AIR.most` 0.86, so a far street's lights are never painted out |
| Wronski, "Volumetric Fog", SIGGRAPH 2014 (slides) | light scattered in by the lamps under the air, not by the sky alone | the lowest 110 m of the air take the streets' light, a warm amber, fading into the sky's own haze over 5 km; one colour for the map (its lamps and screens are within a few percent of their mean, above), not a march through the light map |
| Hillaire 2020; Bruneton 2008 (BSD-3, not used) | the twilight sky has an earth shadow and a pale band over the horizon that a Preetham sky lacks | from a height the sky's last degrees take the haze's colour and a little of the glow (`uAirSky`): the far towers stand dark against it |
| van Dongen, "Interior Mapping" (CGI 2008); three.js `SkyscraperGenerator` (MIT, not used) | a window's light from a small palette by a hash of its building and floor | `farcity.js`: the far towers in four lights by the building (cool white, neutral, the tubes' green-white, warm) and a floor in five of an office warmer; they were all one cool white |

- **Only from a height.** The air comes in as the camera rises from 70 to 190 m over the streets (`AIR.gate`): nothing
  of it on foot, where the street's own lamps and the edge haze are the picture, and all of it on SKY's roof and in the
  flight. It is in from the hour the lamps come on (`uNight`), not by day.
- **One uniform for every material** (`uOeAir`: its strength, and the glow's colour). three.js copies a uniform's value
  by reference when it is a typed array, so one `Float32Array` put into each of `ShaderLib`'s uniform sets that carries
  the fog's is read by every built-in material compiled after, with no patch to any of them. A `ShaderMaterial` of the
  page's own (the lamps' points, the water) leaves it at nought and takes no air: a far lamp shines through.
- **What it costs.** Two exponentials in the fog of a fragment when the camera is high, a test of a uniform when it is
  not; no texture, no pass, no memory: the same on a phone. `?air=0` leaves it out, for a still beside one with it.

## A wet street after dark

A city in the rain at night is mostly its reflections: every sign, screen and lamp drawn again in the street as a long
streak towards whoever looks. `web/mirror.js` draws the scene a second time from under the street and the wet ground
shows that picture (high tier). Three things were wrong with it, and from a walker's eye height the street showed
nothing at all:

- **The street was in its own mirror.** Seen from under the street, where the mirrored camera stands, the paving, the
  kerbs and the paint just over the mirror's plane were a ceiling between the camera and the city. From a pavement
  (a kerb's height above the carriageway) the plane cleared them, which is why the chase camera had reflections and a
  camera over the carriageway had none. What mirrors is now left out of the mirror's picture.
- **The mirrored camera looked the wrong way.** It was the screen's camera, reflected. But a ray leaves a street at the
  angle it met it, so the street in the frame shows the elevations from the frame's lowest ray up to the horizon, and
  a film of water on asphalt smears each light down from a good way above that. From 1.6 m, looking along a street, a
  screen 30 m up is mirrored at a point three metres from the feet, and what reaches the rest of the street is its
  smear. The picture is now taken over the elevations the street in view can show and thirty degrees more, whatever
  the screen's camera does.
- **A wavering picture instead of a streak.** The film between the puddles lies on the asphalt's grain, and at the
  angle a street is seen from a facet's tilt moves a light's image a long way along the street and hardly across it:
  the lobe of a rough surface at a grazing angle (the same reason the sun makes a path on the sea). The film now takes
  the picture along the screen's vertical with a long tail, each pixel from its own places (a grain fixed to the
  street, so it neither swims nor flickers); a puddle stays a mirror, shaken only by the rain's rings.

After dark the film is smoother (`weather.js` `uOeLit`), the lit ground between the lights is held down (water fills
the grain that scattered light back), and the reflection's share follows Fresnel for water in a puddle and comes in a
little sooner on the film, whose facets lean towards the viewer. `?mirror=show` shows the picture alone on the street;
`tools/night_probe.js` prints what the night is drawn with.

**The blue hour and an overcast.** With the sun 4 to 8 degrees down the sky is still lit from over the horizon: the
zenith and the horizon are the twilight's blue until the sun is 13 degrees down, not the night's near-black from the
moment the lamps come on (`world.js`). An overcast after dark is lit from below, by the twilight it still holds and
then by the city (`clouds.js` `glow`): a wet night over a city is never black overhead.

## What a shop front gives its street

A lit shop front throws many times the light of the lamps on the pavement before it. Here it threw next to none: a level's
bake took each lit face at the strength it is *drawn* at, low enough for its picture to read after the tone curve, beside
lamps at the strength they *light* with. The screens had been through the same (`neon.js` `SPILL`). And what the bake holds is on the
level's own surfaces alone: a person at the window had none of it.

`pipeline/street_emitters.py` reads the lit faces from what is built (the level's `glow_shop`, the landmarks' lit signs) and
writes them into the level's entry as flat lights (`game.hero[].lights`: 175 faces and 40 lamp heads round the Scramble, under
5 KB of a phone's pack). `night.js` lays each one's light on the street before it, a rectangle's form factor towards the ground, at
`SHOP_LIGHT` times what it is drawn at (22 a shop front, 10 a sign: by eye, on stills). It goes in the light map's
alpha within the level's circle, so the paving, the walls and the people there all take it, with no texture or draw more. The
alpha held the screens' discs there, which that ground did not read, and which the people and walls had twice, the screens
lighting them from where they stand. The alpha
has the faces within 6 m of the lowest. The signs over them, which are most of the light over a crossing at night, laid nothing on the
ground until later in December 2026: beside photographs the plaza was half as bright as it should be (58 of 255 against 112). They
have a square of their own in the same map, 128 texels a side under its last row, each in its own colour, `HIGH_SIGN` times what it is
drawn at up to `HIGH_REACH` metres off: no texture, light or draw more, and one more read of the map inside the level. They come up as
the twilight goes by a number already sent (`uShopAt.w`). For a day they shared the lamps' colours, and holding them down at dusk took
the lamps with them: a lamp keeps its own channel, or it dims when a shop shuts. A uniform follows the shops' hours (`shopsOpen`, the shares of `SHOP_HOURS`): a sixth shut by
20:00, over half by 21:00 and a few minutes, an eighth all night. It is the street's share, not each shop's own: a front that is shut
still lights its pavement by as much as its neighbours.

### One table of light

`pipeline/light_levels.json` says how bright each kind of light over the street is: the mean its picture is drawn at, by trade
for a shop front, and how many times that it throws on the street. Whoever draws a front scales its picture to the first; the
page lights with the second, and `street_emitters.py --check` fails where `night.js` has another figure. The means by trade
are chosen by eye, a noodle shop at a quarter of a chemist's (brighter, its red cloth and lanterns turn orange). A sign keeps its
board as it is painted, up to `most`; its figures are the measured mean of each kind.

### The trees over a lit street

A tree at the crossing after dark was a black cut-out: its shader took the sky's light and the screens' area lights and nothing of
the street's. It reads the same map as the walls and the people now (`trees.js`), where it stands: from beneath, most on the
lowest boughs and on what faces down, half of it gone some eight metres up, and through a leaf a yellower green. One texture more in
the near trees' shader. The far trees' cards take none.

## LED screens

Real-time cities usually draw a big screen as a texture that never changes, or as a video
(which needs a video per screen and stalls on a phone). Here a screen plays a programme from
one image, as broadcast graphics are built from keyframes:

- **One sheet of keyframes.** `pipeline/adkit.py` draws every clip's keyframes into one JPEG
  (`screens.jpg`, 2048 px square, 0.6 MB in Shibuya): gradients, light, type and a few product
  shapes, in a grid of cells. A city writes its clips in its `city.py`; the brands, music and
  films are invented.
- **A playlist per screen.** The material (`pattern: "led_screen"` in `landmarks.json`) lists
  each screen: its shape, phase, playlist (a bit mask over the clips), hours, brightness,
  whether it joins the synchronised slot, its height and LED pitch. A mesh's texture
  coordinate u carries the screen's number in its integer part, so every screen of a city is
  one draw call.
- **Motion from stills.** The shader holds each keyframe for `frame_s` seconds, pushes slowly
  into it, and wipes to the next along a slant with a bright edge; the cell is cropped to the
  screen's shape (cover). Every `sync[1]` seconds the screens that join play the same clip for
  `sync[2]` seconds, as the screens round Shibuya's crossing do.
- **Light, not paint.** The picture is emissive: bright enough to read in the sun, dimmed
  after dark as real screens are, off outside its hours; from close by its LEDs show as a grid
  of dots at the pixel pitch, which fades out before it can shimmer.
- **Placed on the built city.** `pipeline/screens.py` (`ScreenSet`) puts a site's screens on
  the facades of their buildings in `buildings.json` at their published sizes, builds the
  faces, frames and roof stands, writes the material and sheet, and the light they throw. A
  screen bent round a corner is a strip along its foot line (`path`, `round`). A city can have
  several sites, each its own material and sheet (Shibuya's crossing and Shinjuku's east exit);
  each gets a shader program of its own (`customProgramCacheKey`, as the screen count is in it).
  Used by Shibuya and Shinjuku (`cities/shibuya/city.py`, which builds both maps) and Dotonbori (`cities/osaka/city.py`).
- **Blender.** `blender/build_scene.py` shows each screen's first keyframe, lit day and night.

## Under a deck

The light map is a plan: it has no height (the GLSL fades it over the lamps' heads, no more). Two things went wrong where a
road runs under another (Route 246 under the Shuto's deck and the JR box, December 2026), and both are kept by rule:

- **A lamp on a road's deck puts no pool on the map.** Its pool was laid on the street under the deck, which the deck
  shades, and the deck itself (`decks.js`) does not read the map. A footway's deck keeps its lamps' pools: a hero level's
  walkway reads them.
- **A lamp on the ground under a cover hangs from it.** `night.json` `covers` (`night_lights.py covers()`): in each 4 m
  cell the underside of the lowest deck of a road or footway more than 3 m over the ground, or of a building that stands
  off it (a station's box over a street, a walkway), as runs along the rows. A street lamp whose head would reach within
  0.6 m of that soffit or past it hangs 0.6 m under it, as the lights under an expressway do, and its pool is a lower
  lamp's, smaller; where that leaves it under 3.5 m over its foot none is set. Over the map 9,155 lamp places were
  hung and 799 left out; `tools/night_check.py` (in `tools/check.sh`) fails where the rule as `night.js` has it would
  leave a head in a cover.
- **The ground under a cover sees less of the sky.** `skyvis.py` reads the same covers as overhangs: each hides the
  band of the sky between its underside's elevation and its top's (to the zenith over a point it covers), where a raised
  building was a wall from the ground up and a road's deck not there at all. Under the Shuto over Route 246 the ground
  saw 53 to 57% of the sky and sees 5 to 23% now.

`night.json` is kept in step with `game.json` by `pipeline/pack.py` (it was a week older than the roads it lights).

**What faces the lamps, under their heads.** A street lamp here is a cutoff luminaire: all its light leaves downward.
The map lit every surface below the lamps whichever way it faced, and the new south exit's box over JR Shibuya's
Yamanote island glowed the lamps' orange-brown, its soffit and its walls 15 to 23 m up (December 2026). Its walls came
from the city's buildings, whose street light fades with the facade's height, and a raised box's facade is numbered
from a storey over its own floor, so they were lit as at the street. Now `streetLight()` takes `streetFace()`: below
the lamps' heads, the lamps' light where the surface faces them (a face turned down takes none of it); above their heads
none; and in both, a fifth for what the lit street sends back up to anything that does not face up. The heads' height
is a map of its own (`uNightHead`, a quarter as fine as the light map, one byte a texel in 0.5 m steps: the lamps'
weighted mean, 255 where a screen or a facade lights more than they do). The surface's normal is `oeStreetN`, set by
`world.js streetLit`; the buildings' walls, which have none, are taken for walls. The ground and the water do not read
the heads' map (they face up under the lamps, and their shaders are at a phone's sixteen texture units: with 16 units
the most any program asks is 16, as on main before it, `tools/sampler_probe.js`). `tools/street_face_check.py` (in
`tools/check.sh`) fails where a lit surface is patched without its normal or the rule gives a soffit or a wall over the
heads more than the bounce.

![Before (left) and after: the Yamanote island at dusk and night, the south exit's box over it no longer in the lamps' orange; Route 246 on foot](images/soffit-light-desktop.jpg)

![On a phone, after](images/soffit-light-phone.jpg)

## The data

`pipeline/night_lights.py` writes `web/data/<city>/night.json` from the city's
`game.json` (it runs at the end of `pipeline/game_data.py`, or on its own with
`--city <id>` or `--all`): the roads, simplified to within 1 m across and 0.5 m in
height, with their class and speed; the mapped lamps; and the city's style. Bridge parts
keep their deck's height and tunnels are left out (`game_data.py`). 50 to 310 kB a city.

The style comes from defaults by country, overridden by a `night` block in
`cities/<id>/city.json`:

| Key | Meaning |
|---|---|
| `street`, `highway` | `[[colour, share], ...]`: the street lamps' colours, and the motorways' and trunk roads' |
| `keep` | the side traffic keeps to (else `game.keep`, the tram's, or by country) |
| `aviation` | `{from_m, flash}`: the height from which tops carry red lights, and whether they flash |
| `crown` | `{from_m, share, colours}`: which towers have their crowns lit, and in what light |
| `skyglow` | the colour the city's lights give the sky low down |

| Country | Street lights | Motorways | Aircraft lights |
|---|---|---|---|
| Japan | mostly 4000–5000 K LED, a little sodium | half sodium | from 60 m, flashing |
| Hong Kong | mostly sodium, some LED | sodium | from 90 m; crowns in colour too |
| France | sodium and 3000 K | mostly sodium | from 100 m |
| Netherlands | 3000 K LED, some sodium | 4000 K | from 100 m |
| Australia | 3000–4000 K LED, some sodium | 4000 K | from 110 m |

## Checking it

```bash
python3 -m http.server 8800 --directory web &
QUERY=water=high xvfb-run -a node tools/city_shot.js tokyo views.json out 1440 900
```

`tools/city_shot.js` takes its stills at the desktop tier (`TIER` for the others) and with
Mesa's llvmpipe under `xvfb-run`; `QUERY=water=high` adds the water's reflection, which a
software renderer leaves out. The stills here were taken that way. Not checked: a real
GPU, Safari and iOS.
