# Hero levels: a street modelled finely

> **Scope, November 2026.** The project is now one story on one map: Blue Hour, at the Shibuya Scramble
> ([STORY.md](STORY.md)). This page was written while the project built many maps, a globe and a model viewer.
> Where it names another city, the title screen, the viewer or the reef sites, it describes work kept at the tag
> `archive/world-2026-11`; the shared code it explains is the code Shibuya runs.

Asked for in November 2026 for Tokyo's live maps: one small level per map, a street or a crossing some
200-300 m across, that reads at eye level as a photograph or a current game does, while the rest of
the map stays as it is around it. Shinjuku's is Kabukicho Ichibangai (`cities/shinjuku/hero.py`);
Shibuya's scramble is built by its own session on the same kit; Marunouchi-Ginza's (Tokyo Station) is drawn as
landmark meshes, below. Sydney's is Circular Quay West, where its game starts (`cities/sydney/hero.py`), and
Queenstown's the Skyline deck on Bob's Peak (`cities/queenstown/hero.py`): stone, timber and a water's edge
rather than a street of signs. Kyoto's two (Yasaka-dori, the Omotesando of Fushimi Inari) are on the kit with
Japanese traditional pieces, below.
Three more stand by a map's spawn: Kamakura's is the hill road above the Kamakurakokomae crossing
(`cities/kamakura/hero.py`), Tetsugaku's the head of the Philosopher's Path (`cities/tetsugaku/hero.py`),
and Kyoto's the station's north forecourt under Kyoto Tower (`cities/kyoto/hero.py`).

| What | Where |
|---|---|
| The loader, in every map's game | `web/game/hero.js` (`OEHero`), started by `web/game/game.js` from `game.hero` |
| The kit: geometry by material, the atlas, the bake, Blender and the export | `blender/hero_kit.py` |
| Parts: paving laid on the game's ground, a wall's frame with openings, windows, lamp posts, benches, bollards | `blender/hero_parts.py` |
| The measured things under a level: OpenStreetMap's map of its rectangle, in local metres | `python pipeline/hero_osm.py --city <id> --box x0 y0 x1 y1` -> `cities/<id>/hero_osm.json` |
| The ground a level is laid on: the game's own walking surface, sampled | `node tools/ground_probe.js <id> x0 y0 x1 y1 > cities/<id>/hero_ground.json` |
| Parts for a level in the open: ground draped on the terrain, retaining walls, hedges and shrubs, utility poles and wires, signs | `blender/hero_open.py` |
| The build | `python blender/build_hero.py --city <id>` (needs `pip install bpy==5.2.3` and Node) |
| A map's level | `cities/<id>/hero.py` (`build(kit)` returns geometry, atlas, materials and its centre) |
| Its place in the game | `cities/<id>/city.json` `game.hero` (copied into `game.json` by `pipeline/game_text.py`) |
| Its stills | `tools/views/<id>-hero.json`, taken with `tools/scramble_shot.js` (which waits for a hero level to load) |
| Its check | `tools/game_check.js`: walked up to, it loads and shows and hides what it replaces; left, it is let go |
| A hall in a lift's lobby, stood on where its own floor is level (`floor`), solid where it is wall (`posts`; `belts` for a queue's belts, none now) | `cities/shibuya/hero_skylobby.py`; below, "SKY's street entrance" |
| A level over the street, fetched by its height off the camera as well (`zr`) | `cities/shibuya/hero_skyroof.py`; below, "SKY STAGE" |

## How it works

**Drawn over the city, not instead of it.** A hero level's fronts stand a few centimetres in front of the
city's own walls (the shop fronts 0.5 m, the floors above 0.22 m), and its paving 4 cm over the ground,
so the city's buildings, ground, collision and surface model need no change, and the level can come and
go. Its glass and its recesses lie between its face and the city's wall. What the city draws that the
level draws again finely (Kabukicho's tenant stacks and fascias on Ichibangai) is built into landmark
meshes of their own (`kbhero_*`, `cities/shinjuku/kabukicho.py` `in_hero`) and hidden while the level is
shown (`game.hero[].hide`).

**Its surroundings drawn from the street data, not the photograph** (issue 87). Past a level's circle the city's ground
was the 1 m aerial photograph, and from the air (the story's flight, the helicopter, any camera past 140 m, where the
drawn streets had faded out) its blur, the towers' shadows baked into it and the buses on the west exit's terminal read
as wet blotches beside the level's crisp paving. Now, out to 320 m past each level's circle (fading over its last
110 m), the ground shader in `game.js` takes no colour from the photograph at any height: asphalt, kerbs and footways
are the drawn streets (`streetTexture`), between them is paving in the footways' tone, the drawing's edges are taken
back to a pixel where it is magnified, and no grain is laid over it (`ZONE`, `zn`). The drawn streets of a tile under a
zone stay on in the helicopter. Roofs and piers in the zone take none of the photograph either (`buildings.js`
`photoZone`, `world.js` piers). It holds with any photograph the map is given. Its views: `tools/views/aerial-ground-87.json`.

![Before and after, from 200 m over the station, by day and at dusk](images/hero/aerial-ground-87.jpg)

**From the air by day** (issue 148). The walk's review found the map by day, from 80 m up, "pale grey boxes on black
roads". Three causes, each a matter of what the surface is:

- *The roads were black because the drawing was decoded twice.* `streetTexture` is an sRGB texture, which the sampler
  hands over linear; the zone's branch of the ground shader decoded it again, and asphalt drawn at an albedo of 0.075
  came out at 0.007, the footways a brown. The zone now takes the drawing as it is given, and the asphalt is drawn as a
  worn city road is under the sun (`#5c5f63`, an albedo near 0.11: the hero level's own tone, so the level's roads go
  on into the map's without a step). Past the zones the shader's first branch did the same, and the photograph's road
  under the drawing was capped to that near-black too: it now reads the drawing once, its asphalt test moved to the
  true values (`smoothstep(0.2, 0.14, ...)`, as the zone's). Views: `tools/views/far-ground-148.json`.

![On foot and from 30 m outside the zones, by day and at night: before and after](images/walk-review/far-ground-148.jpg)
- *The roads had no paint.* The drawing now carries what a Tokyo road carries, from the road data and nothing else:
  edge lines half a metre in from the kerbs, a broken line between two lanes of one way (`nl`), the centre line of a
  two-way road (unbroken where it has two lanes each way), the bars of a zebra where the data has a crossing
  (`props.crossing_zebra`, laid across the nearest road; drawn by the ground's shader filtered to the pixel, `game.js`
  `zebraDraw`, since their 0.9 m pattern is under two of the drawing's texels), and a junction cleared of the lines that would run through
  it. Each line is drawn at its own width (0.2 m, less than a pixel of the drawing), so from 400 m it is as faint as
  it is from there. The scramble's own paint is the hero level's, as before.
  *December 2026:* the lines were lost, and where two strokes overlapped a pale smear a metre wide stayed (Route 246
  under the Shuto's deck, the stations stills `pf_street` and `pf_car`: "no lane paint and two bright blotches"). A line
  of 0.2 m in a drawing of 0.5 m texels is two fifths of a texel; most came out as a faint grey nobody reads, and the
  ground's shader took the smears for paving (pale and grey), so drew its pavers in them, and the street lights lit them
  as blotches. The lines are now the ground shader's, as the zebras are: `game.js` `streetLines` gives every line as a
  record beside the crossings in the same table (15 cm wide, the road marking order's; a broken line 5 m on and 5 m
  off, its phase run along its road), `oeZebraAt` draws each as the share of the pixel it covers, so a line is crisp
  from the street and fades by its true coverage from the air. The survey's kerbs give the edge lines inside the planned
  area (each ring of its asphalt, half a metre in, near-straight runs merged to one record), the bands' outside it. The
  table's cells are 8 m (at 16 a junction's cell held more than its 16 records), and it grows until no lookup probes
  more than the shader's 32 slots (at twice the cells a run of the roads' cells probed 111).

![Before (top) and after: Route 246 under the Shuto at night from pf_street, the smears seen from 6 m up, and Meiji-dori under the Ginza line at dusk](images/roads/route246-paint.jpg)
- *Every flat roof was one grey lid.* Where the photograph is not a deck's colour (round a hero level, and on a
  tower), the deck is what `roof_material` says it is, in that material's tone: a waterproofing sheet or coating
  (grey, the green urethane of half the city's small roofs, or a pale reflective coat: one per building), laid in
  runs 1.2 m wide; a ballasted roof in the warm grey of its gravel, with nothing to rule it; a protective concrete
  slab cut by its expansion joints into 3 m bays. The joints are square to the building (`buildings-geo.js` `cap`
  gives a deck its own axes along its longest edge), a joint finer than a pixel settles to its mean, and the value
  noise that lay over a tower's deck is gone: no tone without a cause.

It costs a phone nothing it did not already hold: the same drawing at the same size, and a few lines of shader.
Night and dusk are as they were but for the roads, which under their lamps are now lit asphalt instead of a black
band. Views: `tools/views/walk-heights.json`.

![From 80, 230 and 400 m by day, before and after; dusk and night after](images/walk-review/air-day-148.jpg)
![A phone's tier from 230 and 400 m by day, before and after](images/walk-review/air-day-148-phone.jpg)

**The blank white wall south-west of the scramble** (issue 143). The walk's review found, 100 m south-west of the
crossing, a pale wall filling the frame that was the brightest thing in the picture at night. It is the street face of
`w904734439`, a strip 165 m long and 8 m wide that OpenStreetMap maps as `building=train_station` along the lane under
Mark City's south side. PLATEAU's survey has no building there (its height is an estimate), so it is a railway
structure mapped as a building, not rooms. Drawn as an office with 5 m storeys, its lane front was a row of shopfronts
5 m tall whose rooms were lit flat white at night. `pipeline/stations.py` now gives a station the survey does not
have the industrial style: metal panel with a high band of windows, lit as a works building is. The same rule caught
one other such station on the map. Views: `tools/views/sw-wall-143.json`.

![The lane, before and after: from its east end at night, its west end at night, its east end by day, and the corner](images/walk-review/sw-lane-143.jpg)

Not done here, and why: the far field beyond the zones is still the aerial photograph under plain boxes (it reads as
a city in haze from 300 m, and nothing nearer is owed where no player lands); the square south of the crossing is
still bare from 30 m (the crowd's density, issue 92).

**Streamed.** It is fetched when the camera comes within 260 m of its edge, shown within 420 m, and let go
(geometry and textures freed) past 520 m. On the low tier (phones) every texture is halved before it is
sent to the GPU, a quarter of the memory, and on a phone's lean sub-tier no side is over 1024; it is resized by
`createImageBitmap`, not through a full-size canvas. Its shaders are compiled and its textures sent in idle time
before it is first shown (`world.js` `upload`, `compile`), so it does not stall a frame. The low tier draws it without
normal and roughness maps; the paving's roughness came in glTF's one metallic-roughness picture (its metalness 0 in
it) with the factors beside it at glTF's default of 1, so without the picture the asphalt, the crossings' paint, the
pavers and the setts were a rough metal on every phone, lit by the sky's reflection and by no lamp, until November
2026: `hero.js` now sets what the picture said (no metal, a paving's roughness) as it lets it go.

**What cannot be seen costs nothing** (issue 358, from first principles). A level is paid for in four
currencies: bytes fetched, memory held, triangles drawn and pixels shaded. Each is spent only where the eye is:

| Cost | What decides it | How the level spends it |
|---|---|---|
| Fetched and held at all | how far the level is | nothing within 260 m: nothing fetched; past 520 m: everything freed |
| The finest geometry (glazing bars, a railing's rails, bench arms, joints) | whether it covers a pixel | a second model, `<id>_fine.glb` (`Geo.fine`, plain materials only, so no texture is held twice): fetched only when the camera is inside the level, each 22 m square of it drawn only within `fine_m` (70 m) of the camera, and never fetched on the low tier |
| Triangles and draws behind you | the view | the level is cut into squares (`meta["cell"]`, one mesh per material and square), so three.js's frustum test leaves out what is off screen; at Sydney's start about half the level |
| Texture memory | the screen's pixels, not the texture's | a material carries only the maps that show (`maps`: `"c"`, `"cn"`, `"cnr"`): bark, grass and distant render have no roughness map; on the low tier no normal or roughness maps at all and every colour map halved, on a phone's lean sub-tier no side over 1024 |
| Light after dark | nothing per frame | baked into the vertices, below: no light is evaluated at run time |

Measured on Sydney's level (`tools/mem_check.js`, the phone tier): the GPU peak went from 531 MB without the
level to 546 MB with it (budget 700), and the heap from 465 MB to 470 MB (budget 880); the fine model is never
fetched there.

**Light baked into the vertices.** After dark a street like Ichibangai is lit by its signs and shop
fronts, not by its lamps. Each lit face (a sign's panel, a fascia, a shop's glass, a vending machine,
a lantern) is a set of small area lights a metre apart, in the mean colour of what is drawn on it; every
vertex of the level sums them (the cosine at the light and at the vertex over the square of the
distance, `hero_kit.bake`), and the corners' occlusion from the walls is added, into its `_BAKE`
attribute. `hero.js` adds that light in the surface's own colour after dark (`uNight`) and lets the
occlusion take the sky's light by day. The city's street lights (`world.js` `streetLit`) still reach it,
at the share `game.hero[].street` gives (Kabukicho 0.35), since its own lamps are baked. No lightmap
texture, no second UV set, and nothing for a phone to compute.

**Materials by name** (Blender's, kept in the glTF): `win*` windows (the rooms' light is turned up with the
night; a `tint` darkens the glass by day), `glow*` lit signs (their emissive at
`game.hero[].glow`: by day and by night), `tube*` neon tubes (which stutter now and then), `win*`
windows (dark glass by day, rooms lit after dark), `ground*` what you walk on (wet in the rain; on the high
tier it takes the wet street's reflection, `mirror.js`). A material's tint (the building's colour over a
shared texture) travels in its glTF extras.

**Textures.** CC0 PBR sets from ambientCG at 1K (colour, normal, and roughness packed into glTF's
metallic-roughness image), as WebP inside the model: `PavingStones136` (Ichibangai is paved: OpenStreetMap
`surface=paving_stones`, and the ward's plans keep both streets paved), `Tiles036` (the small square
facing tiles of Japan's mixed-use buildings), `Plaster001`, `Concrete034`, `Tiles138`; and for stone, timber and a water's edge `Bricks066` (smooth coursed ashlar),
`Bricks083` (squared rubble), `PavingStones125A` (sawn granite planks), `PavingStones131` (setts), `Grass004`,
`Planks040` (grooved deck boards), `Granite005A`, `Travertine009` (sawn bedded stone), `Rock051` (schist) and
`Bark014`. A grey texture is brought to a stone's colour by a tint computed from its mean
(`hero_kit.tint_to(key, sRGB)`), so one ashlar serves Sydney's sandstone and a bluestone alike. Everything
drawn (sign panels with the tenants' names, shop interiors, rooms behind the windows, vending machine
fronts, menu boards, air conditioners, manhole covers, grates) is one atlas, drawn in Python with the
project's open fonts (`pipeline/adkit.py`).

## The Scramble (Shibuya)

The Shibuya map's game opens on Hachiko Square at the junction's south-east corner, looking across the
diagonal to QFRONT. The level (`cities/shibuya/hero.py`, `hero/scramble.glb`) is the hundred metres round the
junction, and its first part is what fills most of the frame from eye level: the ground.

- **The carriageways**: one asphalt surface on the surveyed carriageway itself (PLATEAU's road model, the
  carriageways and junctions as polygons: `scramble.road_bands`, `pipeline/road_ground.py`; docs/ROADS.md "The ground
  as surveyed", issue 196. Until then it lay on each road piece's band at its class's width: Dogenzaka-shita 9 m wide
  where it is 16.7 m, a paved island down the road past Hachiko that is not there), a 50 cm concrete gutter along every
  kerb, flush granite kerbs, manholes and gully grates. The asphalt is ambientCG's `Asphalt031` with its
  aggregate a little clearer (`asphalt_texture`). Clean and of one tone: no patches, stains or wear ("The bar"
  in AGENTS.md: the ground is never aged).
- **The paint**: the five crosswalks at the places measured off GSI's aerial photograph
  (`scramble.CROSSWALKS`), each end taken to the surveyed kerb (`fit_walk`: nine of the ten ends moved under 0.9 m,
  the south one's at Hachiko Square 2.8 m, where the photograph has the bars end too), stop lines from the dividing
  line to the left kerb as the road pieces' one-ways give them (`stop_line`), the diamonds before them, centre lines,
  and a broken line between two lanes of one way where the survey has room for two, in an even off-white
  thermoplastic with the grain of its glass beads (`paint_texture`), 0.59 of the light back as glass-beaded road paint
  is (0.5 to 0.65; at 0.75 the bars returned the street lamps whole at dusk and glowed peach, issue 320; held with the
  asphalt, gutters, kerbs and paving by `tools/hero_albedo.py`, and with them the paint the ground's shader draws on the streets outside the levels, `ZEBRA_PAINT` after its knee, 0.55; before and after at dusk and night, from the street and the air, desktop and phone: `docs/images/paint-320-dusk.jpg`, `paint-320-night.jpg`, `paint-320-phone.jpg`, `tools/views/paint-320.json`; `docs/images/hero-albedo.jpg`). The bars are drawn filtered to the pixel
  (`streets.js` `zebraCells`, `oeZebra`; the owner's still, November 2026: from across the junction they bent into
  steps and broke into moiré, a 0.9 m pattern finer than a pixel there that no multisampling resolves): as the level
  loads, each bar is widened to the 0.9 m cell it repeats in and its paint's alpha is the share of the pixel the bar
  covers, the box-filtered square wave across the bars. Up close that is the bar, far off their mean. A bar is found
  as a whole oblong (the two triangles the model's compression splits a quad into joined again where they meet), its
  ends cut askew by a kerb taken in its direction, and stretched about its middle along the slope it was laid on, so
  that its painted 45 cm stays exactly where it was laid (`tools/zebra_unit.js`; 28 November: stretched along their own
  axes, the triangles left wedges in the bars, and one sunk under the asphalt a line through them). The paint writes
  no depth and is drawn first of the see-through, straight after the ground.
- **The pavements**: grey blocks (`PavingStones136`), and Hachiko Square in the red-brown block the 2024
  photographs show, drawn here (`cities/shibuya/scramble_tex.py` `plaza`, below); the yellow tactile blocks
  with their bars and domes in relief (JIS T 9251's pattern, `tactile_texture`), laid as Japan lays them
  (`scramble.tactile_layout`, below); a cast-iron grate round each mapped tree.
- **The stone blossoms in Hachiko Square** (`cities/shibuya/city.py` `blossom`, the landmark's): four five-petalled
  cherry blossoms of pale stone set flush in the red-brown blocks, each outlined by a band of dark grey stone, as a
  photograph of 23 March 2025 shows them in the foreground (Wikimedia Commons, *Demolition of Tokyu Toyoko (Hachiko
  square) 2025-03-23*, Asanagi, CC0 1.0: at least three near the seats and the tactile line, about 1.2 to 1.6 m
  across, the joints between their petals faint). Until November 2026 each was one flat fan of one pale tone 1.7 m
  across, the brightest thing in frame 2's photograph, and read as a sticker on the ground (issue 101). Now each is
  1.5 m across and is cut stone: five petals, each a piece, a mortar joint of 12 mm between one and the next, a small
  dark stone at the heart and a 50 mm band of dark grey granite (`hk_rim`) round the outline; the petals'
  stone is a tone darker (`hk_inlay` `#a59e92`), so that on the low tier, which draws no grain and adds the screens'
  pooled light to the albedo, it stays stone beside the blocks. They are flush, as the real ones are: an inlay shows no
  thickness, and what says stone is the joints and the band. Not known: the stone, and whether the inlays survived
  the square's repaving of summer 2025 (the blocks were reported changed by 27 August; nothing was said of them).
- **On the kerbs**: white guard pipes between the crosswalks, and steel lamp posts whose light is baked.
- **The fronts** (`Level.fronts`, `front`): each wall a player can see from the junction's roads and pavements
  (eye points on a 7 m grid within 70 m, no building between), of the buildings the landmarks do not draw whole
  (QFRONT, 109, MAGNET, Seibu and the station keep their own). A skin 10 cm in front of the city's plain wall:
  a glazed street floor between piers on a dark stone foot, onto a lit shop drawn as its light (shelves, a
  cafe's counter, a clothes rail); above it, storey by storey, facing tile or panel with windows set back in
  their reveals, aluminium frames, sills, and a coping on the parapet; behind each pane a room, lit or dark
  after nightfall. Where a landmark's print or screen hangs on the wall the skin is cut away behind it
  (`behind`), so no picture is covered. One grammar; the buildings that face the junction take their wall and
  their windows from `FRONTS` (below), the rest one of three quiet facings.
- **Light from the sky** (`hero_kit.sky_occlusion`, meta `sky_rays`): each vertex keeps the share of the sky it
  sees, baked, so a reveal, a canopy's underside and the foot of a wall are darker than the open ground.

It hides the landmark meshes it draws again (`p5_plaza`, the junction's flat asphalt, paint, tactile strips and
guard pipes); the entrances, the tracks, Hachiko and the signs stay the landmarks'.
153,000 triangles, 8.1 MB; nothing is built under a building, in a stair well, on a wall no player sees or past
100 m. Its fine model (`scramble_fine.glb`: the shop doors' stiles, rails and pull handles, the lamp posts'
bands; 14,000 triangles, 0.5 MB) is fetched on the high and medium tiers once the camera is in the level, drawn
within 60 m, and never fetched on a phone.

**Filled from open data** (issue 213, the audit of the level against the open sources, 24 November 2026).
OpenStreetMap's street detail was fetched again (`pipeline/osm_detail.py` → `cities/shibuya/scramble_osm.json`, ODbL),
keeping the tags the rules had dropped: `crossing:markings`, `local_ref`, `shelter`, `wheelchair`, `description`,
`network`. So: Shibuchika's pavilion signs its exit A8 (the extract had 8); a crossing is painted by its newer
`crossing:markings` where it has one (`scramble.painted`), which paints the west bus terminal's signalled zebra and
keeps the scramble's unmarked arms bare; an entrance with no ref beside a mapped lift (325,-983, by A6a) is the lift's
housing, glass on a steel frame with its doors and call panel, not a covered stair. And the level's plan counts as
standing only a solid whose underside is under 2.5 m: the decks raised over its roads (#196, #212) had cut holes in
its ground, the page's asphalt showing through under the west exit deck and the terminal's zebra stopping 10 m short of
its kerb. The level's carriageway is 8,888 m² (8,099 before), every kerb within the survey's 1.75 m; the walked floor
was exported again (19,738 cells of drawn ground, 16,709 before). Views: `tools/views/opendata-213.json`.

The exits OpenStreetMap maps at a building's wall, A3 (279.7,-977.9) and A6c (366.7,-953.4), are doors into the
basement concourse: in Tokyo's 2023 orthophoto (0.20 m, CC BY 4.0) each node stands on a building's edge with no roof
of its own beside it. Each has the exit's sign over its door, the code on yellow and the station on navy
(`scramble.door_sites`, `door_sign`; within 120 m of the Scramble). A4's node has a dark 10.7 x 3.3 m box at the kerb
in the photo, a pavilion or a bus at its stop, and is left until a street photograph decides; 宮益坂口 and the exit at
293,-950 have no code to sign. Hachiko Square's planters, the beds by A5a and the planting strips along
Dogenzaka-shita (OpenStreetMap's `landuse=grass`, confirmed in outline on the orthophoto) wait on a photograph of what
grows in them (issue 213). Views: `tools/views/doors-213.json`, `tools/views/beds-213.json`; `tools/osm_square.py`
lists and draws OpenStreetMap's small things over the orthophoto.

**The planters' top (issue 326).** Until that photograph, a bed's top is grey stone chippings (Gravel023) a shade under
the paving, of its family. It was the lawn's picture brought to the orthophoto's grey-yellow: a green picture tinted
2.7 / 2.1 / 8.1 throws its blades' own colour noise up as pink, green and blue flecks, read as speckled gravel from a
foot's height. `hero_kit.tint_to` refuses a tint that speckles its picture (its colour noise over 0.06, `fleck`), and
`tools/hero_albedo.py` holds every tinted picture of every built level to the same, and the Scramble's tint loop as its
source has it. Stills at dusk, before and after: `docs/images/planter-326-desk.jpg`, `planter-326-phone.jpg` (`tools/views/planter-326.json`, `tools/game_shot.js`).

**QFRONT against its photograph.** The landmark drew the building as navy glass under a white grid with a plain
band for a street floor. From the 2025 photograph of it across the crosswalk: the outer skin is now glass that
mirrors the sky over a dark pane (`x_qf_glass`), each floor's edge a silver band 0.8 m deep behind the fins
(`scramble.qfront`), and the level draws the street floor (`Level.qfront_base`): the shopfront line a metre
behind the face, glazed from a stone foot to the canopy's soffit onto lit shops, with the building's round
columns in silver cladding standing free in front.

**Glass that read as milk.** Two causes, both found with the still tool's ray probe
(`PROBE=fx,fy tools/scramble_shot.js`: what stands along the ray through a point of the frame). The subway
entrance's panes had a pale colour of their own, and four of them one behind another whitened everything seen
through them: clear glass has almost no colour of its own, only what it mirrors (`x_glass` is now near black at
16%). And glass at street level mirrored the game's environment, which is the sky alone, where a photograph
shows the shaded fronts across the street: a hero material's `sky` (hero_kit; `envMapIntensity` in `hero.js`)
is the share of the sky it mirrors, 0.15 for shop glass. By day a shop's own light is `glow[0]` 0.24: a room
seen from a sunlit street is darker than the street.

**Daylight.** The Japanese maps take the `shinkai` look by default (docs/LOOK.md), whose shade is a strong blue;
on a level held to a photograph it turned every white wall and the paving blue. Shibuya names its own in
`game.look`: the `film` preset, a near-neutral shade `[0.88, 0.91, 0.95]` with more bounce from the ground, and
a day grade without the extra saturation.

**People at the lens.** With the camera low at a kerb the near crowd showed as flat dolls a few metres away:
the modelled people were chosen by distance from the player, not from the camera, and those behind it took the
places. `web/game/people.js` now picks them by distance from the camera, those in view first.

Photographs looked at (Wikimedia Commons; none is reproduced, no texture is taken from one): the empty
junction, 2025-01 (ウィ貴公子, CC BY-SA 4.0), QFRONT from the crosswalk, 2025-02 (GoToVan, CC BY 2.0), Hachiko
Square, 2020-04 (Asanagi, CC0); links in docs/cities/shibuya.md.

### The second pass (issue 461): what the stills showed, and what was done

Stills from the six eye-level views, a car's and the helicopter's (`tools/views/shibuya-hero.json`), by day, at
dusk and at night, were put beside the 2024-25 photographs (docs/cities/shibuya.md, section 6b). Four things
broke the picture, in the order of the pixels they covered:

| What the still showed | Why | Now |
|---|---|---|
| Hachiko Square in a jumble of pink, brown and grey patches | the scanned set (`PavingStones128`) is slabs a metre long in four tones; tinted, it stayed a patchwork | `scramble_tex.plaza`: concrete blocks 200 x 100 mm in a herringbone, 1.6 m to the repeat (1.6 mm a texel), red-brown, each block within five percent of the next, a 3 mm sanded joint and a chamfered arris in the normal map. Every change of tone is a block or a joint |
| White boxes with black holes for windows round the junction | white tile at sRGB 214 beside a street of greys; glass at 4% reflectance mirrors nothing | no front is white (tile 192 and a warm 190/180/164, panels 158 to 176, charcoal 62); `win_glass` mirrors three quarters of the sky's picture in a grey-blue, so an upper window by day is a pane of sky and cloud |
| Mottled grey walls (MAGNET, the blocks south of the square) | a scanned concrete (`Concrete034`) over a whole front reads as blotches | `scramble_tex.panel`: cladding panels 1.2 m square with an open joint, flat and even; the building's colour is its tint (`wall_clad`, `wall_grey`, `wall_char`) |
| Shops and lit rooms as flat cartoons a few metres from the eye | drawn as coloured rectangles, 400 x 220 px | each is a box room ray-cast offline from where a walker stands (`scramble_tex.shop`, `room`): a ceiling with its light panels, walls lit by them by the cosine and the square of the distance, corners darker where surfaces meet, and the trade standing in it (gondolas and shelves of goods, a bookshop's spines and table, a cafe's counter, menu board and back bar, a rail of garments on a plinth). An upstairs room is seen from 9 m below: its ceiling and the head of its back wall. The atlas is the same 2048 x 1024; it was half empty |

**The fronts that face the junction** (`hero.py` `FRONTS`, by OpenStreetMap id): the block on Center Gai's corner
in charcoal cladding with ribbons of glass (in the photographs it is a dark ground for its screens and tenant
signs); 渋谷駅前ビル on Dogenzaka's corner and MAGNET in pale metal panels with ribbon windows; the blocks south of
the square in grey precast; Jingu-dori's east side in tile. QFRONT, SHIBUYA109, Seibu and the station keep the
faces the landmarks give them (`scramble.py`, `streets.py`), each already drawn from its photograph.

**A way in to every shop.** Every second bay of a street floor is a pair of glass doors under the transom: the
stone foot stops either side, the glass runs down to a steel threshold; the leaves' stiles and rails and the
pull handles are in the fine model.

**From the air and from a car.** `heli` (95 m up, over the square) and `over` (150 m, straight down) show no
aerial photograph inside the level: carriageway, paint, kerbs and paving are the level's own to its rim. The
dashes along the kerbs from that height are the white guard pipes and their shadows.

Day, dusk and night on the high tier at 1440 x 900 (the spawn, the square, a front close up, the helicopter),
and on the low tier at 390 x 844:

![The Scramble](images/hero/scramble-desktop.jpg)
![The Scramble on a phone](images/hero/scramble-phone.jpg)

Checked on a phone (`tools/mem_check.js shibuya`, an iPhone emulated on the low tier, two runs each on the same
machine): the GPU peak was 242 and 241 MB before and is 241 and 242 MB after, of the 300 MB budget. The atlas is
the size it was, the drawn paving replaces a scanned set of the same size, and the fine model is never fetched
there.

Where it still falls short of the bar, as the stills show: a front's grammar is still one (piers, ribbons or
punched windows, a parapet), varied by material, not each building's own face modelled from its photograph; the
junction's signals are the game's live heads on plain poles, not Tokyo's masts with their arms and name plates;
glass mirrors the sky or nothing, never the street across the way; the trees are the map's shared ones; the
kerbs are flush, since the game's ground is one surface; the lamp posts' design and places are from photographs,
not a survey; the shops are plausible trades, not the real tenants; and it has been seen on a software renderer
only.

**Signs that stood in the air.** A sign tower placed from a photograph by a roof height the city's solids do
not have (a penthouse narrower than the sign, a roof 6 m lower) stood with its legs in the air. The towers now
seat themselves on a roof that takes their whole footprint (`scramble.seat`); a bent roof screen stands on the
roof under its own foot line, not the building's highest (`pipeline/screens.py`); a wall print hangs by the
height of the wall behind it (`city.wall_top`). `tools/float_check.py <city>` lists landmark pieces that touch
neither the ground, a solid nor a held piece, and `tools/check.sh` runs it for the live cities.

**Pictures with something in front of them.** The same rule, things as they stand in the world, for what a
sign is for: being seen. `tools/sign_clear.py <city>` casts rays out of every picture face (a sign, a screen,
a print) and lists those another landmark covers. Shibuya had 86: QFRONT's fins and transoms ran across Q'S EYE,
the crown's advert and the canopy's names (they now stop at each picture's edge, `scramble.qfront` `openings`);
three generators each hung a sign at the same street front without knowing of the others (the generic shop
signs and the crossing's tenant stacks now leave a front that `streets.py` dresses, and one another's sites:
`city.dressed_fronts`, `wall_sites`); MAGNET's banner began under its fascia's top; a hoarding ran behind the
police box. Also in `tools/check.sh`. And a sign's lower line was cut off because `pipeline/meshkit.py` kept two
decimal places of an atlas coordinate (20 to 40 pixels of a 2048 x 4096 atlas): it keeps five.

**One plan for what is drawn and what is solid** (the owner's review, November 2026: a wall no one could see
in the middle of the east crosswalk, guard pipes across the crosswalks' ends with the crowd walking through
them, feet in the paving). Each had the same cause: two generations of the junction side by side. The landmarks
drew the ground and the guard pipes first; the level drew them again from its own kerb line and hid the
landmarks' meshes, which went on being solid and being stood on where they had been.

- The junction's plan is one object, `scramble.Plan` (carriageways, pavements, kerb, stair wells), and the guard
  pipes one function, `scramble.guard_runs`: the landmarks make them solid, the level draws the same runs finely.
- Where they stand follows the rule the road authority's fences follow (防護柵の設置基準, 横断防止柵: a fence where
  crossing is to be stopped, open at every crossing): none within a crosswalk's band carried 4 m past its ends,
  none within 2.5 m of any mapped footway that leaves the pavement for the carriageway, none round a stair
  well or against a building, and no run of fewer than three posts. The lamp posts keep off the footways too,
  and are solid (`game.hero[].posts`).
- Paint lies on the asphalt only (`Level.paint`): a stop line measured to a straight kerb ran on over a kerb
  that bulges, onto the square's paving.
- Whoever stands in a level stands on its paving: `game.hero[].lift` (metres over the game's ground;
  `web/game/nav.js` `lift`), and the ground meshes a level hides are not stood on while it is shown (`navcells.js`
  `unwalkedOf`): at the spawn the hidden tactile strip had the player 20 cm up, and elsewhere the crowd's soles were
  5 cm under the paving drawn. Where the level is not shown, what it hides is drawn, and stood on: the hidden meshes'
  paving is kept apart (`navcells.js` `pavingHid`) and `lift` reads it there, between its half-metre cells. On a phone
  the level comes some seconds after the game opens (the opening skipped and the story taken up again at once:
  November 2026, the owner's iPhone, six seconds from the load to the first beat), and all that time the one you
  play and the crowd round her stood 6 to 19 cm deep in the city's own Hachiko Square, its setts and its tactile
  strips over their shoes. `tools/feet_check.js` measures every sole against the ground drawn under it, at the
  story's first walk; `HERO=off` holds the level back to measure the city's own (at a desktop's size: a phone lets
  go of the city's buffers once they are on the GPU).
- **The tactile blocks** (`scramble.tactile_layout`, the level's and the city's alike). OpenStreetMap's
  `tactile_paving=yes` says which footways have them, not where the blocks lie: a mapped footway is the walkers'
  line, across Hachiko Square on the diagonal and round a kerb's curve point by point, and laid along it the
  blocks were a tangle of yellow arcs across the square and onto the carriageway (the owner's iPhone, November
  2026). Blocks are 30 cm squares in straight rows (MLIT's 道路の移動等円滑化整備ガイドライン and the municipal
  guides after it): each mapped line is pulled straight to within 2 m of its points, the points of different lines
  within a metre of each other are one node, and a warning block (domes) lies at each bend of 25 degrees or more
  and at each branch; where a line comes to one of the five crosswalks it is cut back 4 m from the kerb and comes
  in along the kerb to the crosswalk's middle, then square across to a row of warning blocks along the kerb, six
  wide and two deep, 30 cm back from its edge (the guideline: the row parallel to the road); every line of a corner
  shares that way in. A line's end at a kerb that is not a crosswalk's has a row four wide. The city's own copy,
  drawn until the level comes, is laid the same and flush on what it lies on (the ground, or Hachiko Square's
  setts, 6 mm over them): it was 12 cm over the ground.
- And on the ground it draws, where its builder laid its own levels: the level's drawn ground (its `ground*`
  materials) is sampled every metre in the game (`tools/hero_ground_probe.js <city> 1 export
  cities/<id>/hero_floor.json`) and walked as one smooth patch (`pipeline/hero_floor.py`, game.json `patches` with
  `smooth` and `hero`). Before, Shibuya's road by the station was drawn 0.36 m over the floor walked and Sydney's
  paving by the quay 0.41 m (rms 2.3 and 3.9 cm, 106 and 132 points of a metre's grid off by over 15 cm); now both
  are within a centimetre (0.5 cm rms, none over 15 cm). Run the probe again after a level is rebuilt. A level whose
  floor is its own (`hero[].floor`, SHIBUYA SKY's hall) gets no patch: it is walked from its own drawn triangles while
  it is shown (`game.js` `heroCover`, `h.height`), and on the city's ground while it is not, since that is then what
  is drawn; its patch stood the guide on the hall's slab 7.5 cm over the forecourt (issues 201 and 258). The city's
  own paving under a level (a `decal` or `pave` material, the Scramble's passage floor) is walked from its triangles
  (`navcells.js` `paveTri`, `nav.js` `paveAt`), not from the highest point of each half-metre cell, which stood
  whoever was off its edge 5.5 cm in the air.
- A level that drapes its ground on the game's terrain is rebuilt when that ground is graded again
  (`pipeline/street_ground.py`, issues 510 and 522). The Scramble's entry says `"graded": true`: the streets inside it
  are graded with the rest of the map (its road along the JR embankment north of the station was draped on the
  smeared survey and tilted up to 51 % towards the embankment; the embankment's own top held the road's edge nodes at
  the smeared height, and the street now takes those back), then `python blender/build_hero.py --city shibuya`,
  the floor's export above, `python pipeline/hero_floor.py --city shibuya` and `python pipeline/pack.py`. The
  landmarks' paving in the level (Hachiko Square's setts, its planters, the crossing's own asphalt shown until the
  level loads) keeps the ground under it. `python pipeline/street_ground.py --city shibuya --check` measures the
  drawn floor's cross-fall along the level's roads (0 of 850 m over 6 % now, 50 over 15 % before) and
  `tools/check.sh` fails if it comes back. A level without the flag (Sydney's quay) keeps the ground it was built on.
- `tools/unseen_walls.js <city>` audits a level against the picture (a wall with nothing drawn at it, a footway
  with something solid on it, the floor's height over the ground drawn), and `tools/game_check.js` fails a level
  with a wall on one of the crowd's lines or a floor off its lift. Sydney's level had no unseen wall and no
  barred footway; its floor was 4.5 cm under its paving (now `lift` 0.045; at the quay's edge, where the paving
  climbs to the coping, it is still up to 14 cm under). Tokyo's stands on its paving; seven single points of its
  crowd's lines meet a wall, and Shibuya's meet one where two footways go down a subway stair (issue 496).

### The crossing with its shops, its rooms and its light (December 2026)

Dusk, 21:00 and 21:00 in the rain, before on the left of each pair (`tools/views/street-faces.json`, `mid`):

![The crossing, desktop](images/hero/crossing-desktop.jpg)
![The crossing, phone](images/hero/crossing-phone.jpg)

Still owed: on the high tier the zebra is all but lost in the wet, before and after alike (the mirror lies over the paint);
QFRONT's and the towers' curtain walls repeat; the signs down the lanes are few.

### The shops behind the glass (December 2026)

The longest band at eye level round the junction was bare white rooms: four trades, each used twice, drawn from one place
and stuck flat on the glass, so that nothing behind it moved as you walked by, and all of them near the same white.

- **The pictures** (`blender/build_shops.py` -> `cities/shibuya/shops.png`, `shops.json`). Eight trades (a convenience
  store, a drugstore, a coffee shop, fashion, a bookshop, ramen, a phone shop, a game centre), each furnished, staffed and
  lit in its own light, and path-traced (Cycles). Each is three pictures: the **room**, framed by the shop's opening
  exactly; the **display** just behind the glass, square on; and the display's **mask**, the distance to its edge. All
  eight take the place of the old ones in the same 2048 x 1024 atlas, whose dark rooms shrank to one tone.
- **The page** (`web/interior.js` `pictures`; the material's `rooms`, written by `hero.py` `shop_rooms`). The eye's ray is
  taken to the room's box and the picture is read where that point was drawn, so the walls, the ceiling and the aisles turn
  as a room's do; the display stands on a plane of its own 0.55 m in and slides over them. Three reads of the texture the
  material already had, no new one and no new draw. What it cannot do: a gondola is painted on the box, so from a steep
  angle it leans; and nobody in a shop moves.
- **The street** (`hero.py` `front`): a shop takes two bays, and each next shop, round the corners too, is three on in the
  eight, so no two neighbours are alike. Over its glass each has its board in its own colours (`FASCIA`), except where a
  landmark's sign hangs. QFRONT's are the coffee shop and the bookshop its canopy names.
- **How bright**: each finished picture at its figure in `pipeline/light_levels.json` (docs/NIGHT.md, "One table of light"), its
  board as painted, under the table's ceiling. A board takes the street's light on its own colours too, so by day it is a
  painted face.
- **Held by** `tools/shop_rooms_check.js`: a blank page, a room whose every point is known, five places to look from.

What was looked at, and what was taken (ideas; no code or picture):

| Source | Idea | Here |
|---|---|---|
| van Dongen, "Interior Mapping" (CGI 2008) | a ray from the eye into a box room behind the glass | as `web/interior.js` had it |
| Room atlases in place of cube maps (a Godot 4 port in its asset library, godotengine.org/asset-library/asset/1564) | rooms as tiles of one picture, each with its depth | one frame a room, drawn from a known eye; the depths go with the material |
| Karma Room Map (Houdini's documentation, sidefx.com) | an offline render of the room as the map | path-traced in Blender |
| Green, "Improved Alpha-Tested Magnification" (SIGGRAPH 2007) | a mask kept as the distance to its edge | the display's cut-out, at half its size |

19:30, before on the left (`tools/views/street-faces.json`, on the high tier and as a phone draws it):

![The shops, desktop](images/hero/shops-desktop.jpg)
![The shops, phone](images/hero/shops-phone.jpg)

Not done: the fronts have not been put beside photographs of these streets (Wikimedia Commons refused the session's requests on
22 December 2026); the trades are plausible ones. The drugstore's back shelves are pale at its level.

The people in the shops are Microsoft Rocketbox avatars (MIT, as the rest of the cast). Everything else is modelled in the
script, and every name, price and poster is invented.

### The rooms upstairs (December 2026)

Every lit window over the shops was one of eight flat pictures 1.5 m wide, each two strips of light on a grey ceiling: from
the crossing, a grid of white curtains. Now there are six rooms (`blender/build_shops.py` `UPSTAIRS` ->
`cities/shibuya/upstairs.png`), drawn and read as the shops are: an office, a meeting, a salon, an evening class, an izakaya,
and a room after hours lit from the passage behind it. Few kinds, each seen truly: from the street a window is mostly
ceiling, so its 60 cm tiles and its luminaires in perspective are what say that there is a room.

- **A floor is one tenant's** (`hero.py` `TENANTS_UP`, `LOW`, `HIGH`): drawn by the building and the floor, so the same on
  every side; izakaya, salons and classes low down, offices above, and floors dark or nearly. A window shows one room at its
  own size, not a room to each 1.5 m of it: half the glass's triangles.
- **Hours** (`hero.py` `SHUT`): each window carries how late its people keep, and the page puts it out at its trade's hour: an
  office floor a window at a time, a salon, a class or an izakaya whole. Counted on the Scramble's level: 72% of the panes lit
  at 19:30, 54% at 21:00, 35% at 22:00, 5% at 01:00. A shut room is dark, one in three with a light left on behind it. A
  window's reveal is in the window's own material and takes its light, and goes dark with it.
- **How bright**: `pipeline/light_levels.json` "window"; the izakaya's lanterns are brought beside the bookshop's white.
- **Blinds** (`interior.js`): under half the windows, each let down its own way, lit by its room. A window's number comes
  from where its room's corner stands in the world.
- **No picture, no slab** (`neon.js`, `OE_PANE_ROUGH`): a screen's light is one colour. Mirrored in glass of roughness 0.05
  it was a hard blue shape on two panes; on a window it is a soft glow. The screens' own images in the glass are still owed.

19:30, before on the left (the shops as finished, `tools/views/street-faces.json`):

![The rooms upstairs, desktop](images/hero/upstairs-desktop.jpg)
![The rooms upstairs, phone](images/hero/upstairs-phone.jpg)

### The trees, the camera in them and the crowd in a close frame (issue 19)

Seen in the stills of episode one: the cherries in Hachiko Square's planters carried their leaves down to
1.3 m, and the chase camera behind the player ended inside them (frame 3's first line was said through a
screen of leaves); a street ginkgo by the station hung its to 0.9 m. A square's and a street's trees in Tokyo
are pruned clear of the people under them (Japan's road rules keep 2.5 m over a footway, 4.5 m over a road):

- `cherry_plaza` (`blender/build_trees.py`): the Somei-yoshino as a square prunes it, a clean trunk to 4 m and
  the crown held high, its lowest leaves at 4.4 m at its own size; the two planters by Hachiko plant it
  (`cities/shibuya/city.json` `trees.areas`). The cherries of the Meguro's banks keep their low boughs.
- The street species (plane, elm, zelkova, ginkgo) are pruned in the build (`prune`): no spray hangs below
  3.2 m, their lowest leaves 3.3 to 4 m up at their own size.
- `trees.json` gives every species where its lowest leaves hang and how far its crown reaches (`clear_m`,
  `crown_r`, measured from the built cards), `web/trees.js` `crowns()` each tree's as drawn, and the game keeps
  them on its posts. On foot the chase camera's way to the head stops where it goes into the dense middle of a
  crown and comes closer or lower, as for a wall; the conversation's camera (`web/game/talkcam.js`) counts a
  crown, a trunk and a lamp post as in the way.
- The crowd's skinned people are chosen by distance as the lens sees it (`web/game/people.js`): through the
  finder's long lens a walker 50 m off is as big as one 25 m off in the chase view, so is a person and not a
  far figure, and half as many more are people while the lens is long.
- The way's band on the ground is hidden while the story's camera is raised and from the print: from the eye
  along the ground it stood in frame 2's finder as an amber shaft in front of the tram.

`tools/hero_trees.js` lists the trees round the Scramble with where their leaves begin and exits 1 on one lower
than 2.5 m within 60 m.

### The trees up close (November 2026)

The owner's still by the koban at Hachiko: a street tree next to the player was a smooth dark cone a metre and a half
through, with no bark, and a pillar where a zelkova stood beside the camera. Three things were wrong, and each is a
thing a real tree's make explains:

- **Its girth.** `r0` in `blender/build_trees.py` now means what a street-tree survey measures: the trunk's radius at
  breast height. A Tokyo street zelkova or ginkgo of 15 to 20 m stands on a trunk 40 to 60 cm through, a camphor's
  near a metre; before, the trunk tapered linearly from 1.35 `r0` at its foot and a zelkova was 1.4 m through at
  eye height. Below breast height it flares into its roots (`trunk_rad`: half as wide again at the ground, gone in
  half a metre), and above it tapers to the crown. Every model, near and far, has it, and the game's posts
  (`trees.json` `trunk_r`) follow.
- **Its bark.** Every trunk, limb and twig carries a bark uv in metres (`branch`: round the ring a whole number of
  repeats nearest its girth, no seam; along it the same metres), and wears a CC0 scan from ambientCG with its normal
  map (`BARKS`: Bark004, an old zelkova's grey scales over warmer under-bark; Bark001, the ginkgo's and the pine's
  corky ridges; Bark009, the plane's shed patches; Bark012, the camphor's long fissures; Bark003, the smooth bark of
  the evergreen oaks, the maple and the cherries, whose lenticel bands `trees.js` draws over it; Bark015, the sugi's
  strips). One scan stands for each kind of bark: the page tints it to the species' own colour (`bark_map.tint`), so
  the bark's mean is the colour the trees had, and only its relief and its grain are new. A thin branch's bark is
  finer than a trunk's, as a young branch's is.
- **Its making near the camera.** Within 42 m (24 m on the light tier) each tree is its hero model (`<species>_LODH`,
  `trees_hero.glb`, 8 to 16 thousand triangles where the near model has two): grown from the same seed through the
  same steps as the near model, so its limbs, twigs and crown are where the near model's are and the switch shows no
  jump, but finer. A trunk of twenty sides on four to six root spurs that fade over its first half metre (`BUTTRESS`:
  a zelkova and a camphor stand on spurs, a ginkgo and a cherry flare round), a slight oval and a slow lump winding up
  it; limbs of ten sides with a collar where they leave the trunk, tapering fastest where their twigs leave them;
  twigs of five sides down to a centimetre; and the leaves at their own size. The atlas's sprays were drawn about
  twice a real leaf's size for the near model's big cards; the hero model lays each card as three cards a little over
  half its size over the same place, each tipped its own way and half of them mirrored, so the one spray per species
  repeats far less, and gives each spray within 90 cm of its twig a short stalk from the nearest point along it, so no
  leaf hangs in the air (stalks from each twig's tip to every spray of it fanned out against the sky like wires).
- Limbs leave from inside the trunk's top metre, so that it forks into them: up to 40 cm of a limb's start was above
  the trunk before, a gap a close camera could see through.

What it costs: the hero part (2.2 MB) and the bark scans (4.1 MB; on the light tier the colour alone at a quarter size,
0.1 MB: a trunk 3 m off is some 130 pixels across and 256 texels a repeat of its bark are still twice what it shows,
and in shade the crevices' shade in the colour shows its relief) come after
the game can be played (`trees.js` `loadNear`, with the near models); until they do, the near model stands in and a
texel of each scan's mean colour stands in for the scan, so the bark's program is the one compiled behind the loader
and nothing is compiled when they come. On a phone the colour scans are packed for the GPU (`tex.js`) before they are
worn; the normal maps stay as they are. A species' hero model holds only as many trees as stand within its reach (160,
40 on the light tier; the rest are drawn as the near model), not every tree of the species as the other levels do, and
is shown only while it draws one, so its model goes up to the GPU when one of its trees is first near. On the phone's
memory check (`tools/mem_check.js`) the first build, with half-size scans and a hero model holding every tree, put the
GPU's peak 22 MB higher, over the budget (287 MB of 270; main 265); with these, 270, and 268 without the light
tier's normal maps. `trees.js` `hero()` says how far the hero models are drawn, how many trees
draw them and whether the scans are in.

Learned from, never copied:

| Work | What it does | Adopted here |
|---|---|---|
| SpeedTree in games ([SpeedTree's blog](https://blog.speedtree.com), [Unity's tree LODs](https://docs.unity3d.com/Manual/terrain-Tree-LOD.html)) | A hero tree of more than 15,000 triangles where few trees are close; three discrete levels below it and a billboard last; branch seams welded; bark as a tiling photographed texture with its normal map | A fourth level near the camera over the three there were and the far impostors; limbs started inside the trunk rather than welded; scanned bark and its normal map |
| ez-tree (Dan Greenheck, three.js, [MIT](https://github.com/dgreenheck/ez-tree)) | A tree grown from parameters in the browser: tapered branch tubes with bark uv in world units, leaves as cards, levels of detail | Bark uv in metres round and along each tube; the growth stays this script's own (Weber and Penn's way, in Blender) |
| ambientCG ([CC0 1.0](https://ambientcg.com)) | Scanned PBR materials | Six bark scans (1K, WebP; the colour at a quarter size for the light tier) |

### A phone after dark, and the level coming in (issue 62)

**The screens' light on the low tier.** A desktop lights the Scramble after dark with the screens' area lights
(`web/neon.js`, eight on high, four on medium) and the plaza's light cards (`game.look.fill`); the low tier has none of
them, and at dusk Hachiko's corner was lit by the sky's blue alone, the tactile blocks and the pavers dull. Now the low
tier works out, once, the light those emitters would put on the ground of the hero levels (`neon.js` `pooled`): every
screen within 160 m in the mean colour of its whole programme (its sheet's keyframes, read once the sheet has come; the
mean of Shibuya's sheet where it cannot be read) and the cards, by the same closed form the area lights use towards a
ground facing up, into one texture a metre a texel over the levels (314 by 220, 280 KB, baked a few rows a frame). A
hero material on the low tier adds it to what it gives back, as it does its baked light (`hero.js` `POOL_F`): one texture
read a pixel, no light in its shader. The pools follow the dusk, the screens' hours and the cards' night as the area
lights do, but not the picture playing; the city's static glow (`night.js` `uGlowMap`) is drawn at the share it has
beside the area lights. Matched on stills of the corner, the low tier beside the high (`tools/views/corner-night-62.json`,
`POOL_K` 0.6): at night the blocks (161, 109, 3) on a phone where the desktop has (143, 100, 4) and a phone had
(118, 86, 3) before, the pavers (94, 62, 61) against (98, 62, 68), before (69, 46, 50). The reference photograph of the
corner at night: "Shibuya 10pm" (Hachiko Square at 22:10, 17 April 2020, the paving under the station's fronts and the
screens a warm grey, the blocks yellow), by nagi usano, CC BY-SA 2.0,
https://commons.wikimedia.org/wiki/File:Shibuya_10pm_(49785559552).jpg; and the crossing's paint under the screens,
"Shibuya Crossing" (30 September 2023, 19:25) by Dick Thomas Johnson, CC BY 2.0,
https://commons.wikimedia.org/wiki/File:Shibuya_Crossing_(53331011301).jpg. Compared, not copied: neither is in the
repository.

**The pool on the crowd and the walls (issue 69).** The pool texture is the light on a ground facing up, and at first only
what faced up took it: the crowd and the shop fronts kept the sky's blue against the warm paving. Now every lit surface
round the levels takes it on the low tier, read where it stands (`neon.js` `lowPool`): the texel under the point, which for
a person is the ground at their feet, weighted by the hemisphere's share facing up in place of the up-facing term (the
ground all of it, a wall or a figure's side half, a soffit none, as a sky light lights them), and on a wall fading up from
3 m over the next dozen, as the street lights' light fades up the city's walls. It comes the way the street lights do:
`world.js` `streetLit` gives it to the ground, a hero level's materials (not its windows or rooms) and every person
(`people.js` `setLight`); a landmark's walls and shop fronts take it on the low set (the Q-front and the station's fronts are
landmarks, not drawn by the hero level); the city's walls read it in their own shader (`buildings.js`), at the pavement in
front of them. Still one texture read a pixel, no light in a shader; a desktop keeps its area lights and has none of it.
A diagnostic run with the pool twelve times as strong showed which surfaces take it before it was set back.

**The level coming in.** On a phone the Scramble's level is ready seconds after the game opens (the owner's iPhone: in
frame 1 six seconds after the load, having skipped the opening); until then the city's own Scramble is drawn, and the
level took its place in view. The level is put first behind the title (issue 69): its pictures go to the head of the
upload queue (`world.js` `upload`, `first`), and while it is coming in round the player's start (at most 30 s,
`game.js` `levelFirst`) the city's rest compiles no slice and the late fetches (the NPCs, the cars, the near trees) and the
stopped air's warm-up wait for it; the opening's own things do not, since a tap on Play would otherwise compile them in its
first frame. On llvmpipe, where its warm-up had waited behind the others' (a texture a frame, frames of a second or two),
it went from 132 to 145 s after it was asked for to 24 s, ready before the opening's skip (`tools/level_wait.js`
`DELAY=0 LOG=1`); on a phone, telemetry's `level_wait` gives each way in's wait and the level's steps (docs/OBSERVABILITY.md).
The way in now waits for it (`game.js` `holdForLevel`): the opening's skip, the crane down
from the title (reduced motion, `?overture=0`) and a story taken up again hold their shot behind a veil (the loader's
ground with the place's name, `渋谷`, and a hairline running out the wait), at most 6 s; once the level is ready the camera
is put at the player's shoulder under the veil and the veil lifts. Past 6 s the way in goes on without it. While it waits
the level is fetched round the player, as behind the title. `tools/level_wait.js` checks it (docs/CHECKS.md).

### The camera on foot: at a shoulder, not a first-floor window (issue 71)

The chase camera on foot stood 7.5 m behind the head at 0.36 rad, its eye 4.3 m over the street: in every walk
the paving filled two thirds of the picture, and the fronts' signs and screens and the deep blue sky over them, what
makes the Scramble at 17:14 itself, were cut off at the top. Third-person games set in a dense street keep the eye
near the shoulder with the horizon in the upper third (a Tokyo crime saga's red-light district, a superhero open world on foot, a
story-driven third-person action game); a crowd reads from inside it. Taken from them is the framing only, nothing of their look.

- `web/game/game.js` `FOOT`: 5.5 m back at 0.17 rad, the eye about 2.5 m up. 0.17 rad is the angle that puts the
  horizon on the upper third of a 55 degree frame (`atan(tan(27.5)/3)`); every place that set the camera on foot (the
  start, the arrival, a hop, out of a seat, a train, the helicopter, the story's `look`) now sets `FOOT`.
- Where the crowd closes round it: the rig's lifts over a wall (`CAM_LIFTS`) are also tried against the people within
  its reach (`folkNear`, `folkAcross`: a body 0.28 m round and 1.75 m tall across the line from the lens to the head),
  up to `CROWD_LIFT` (0.3 rad, about the old view); past that the view waits a moment for them to pass rather than
  climb again, and it is never pulled in for them. Never over a wall for them either.
- Hemmed in (issue 99). Where a wall behind is higher than any lift clears (the deck's flank 9 m over the foot of
  SHIBUYA SKY's escalators, a tower's face on the street), or only the highest lift clears it, the rig took the highest lift, because the steeper line gets
  a little further before it meets the wall, and then came in along it: a metre over your head looking straight down,
  the frame your hair and one flat floor. A passage narrower than the camera stands back is looked along instead: the
  view turns to the nearest side that is open at shoulder height (`cam.yawTo`, towards behind where you face first), at
  once where the view was just put there, after a third of a second where you walked into it. A hand on the view is
  not fought: not for a second after, and not while you stand where you, or the story, turned it to (`cam.hand`). Where no side
  within 1.8 rad is open, it is as it was. `tools/lift_top_shot.js` stands at SKY's 46F stop and prints the rig's own
  account (`TABLE=1`: how far the probe gets by bearing and lift), turns the view into the flank, walks to the
  escalator and holds time for five stills; `tools/story_play.js` fails a still there taken from over the head.
  What it does not mend: at the start of frame 5 you stand 0.9 m from the roof's east glass (2.4 m tall) and the
  story turns the view to the pad, away from the glass: that turn is kept, and the view still stands over you until
  you walk off; the collision world does not tell glass from wall, so the camera cannot look in through it.
- Measured (`tools/frame_cost.js` `POSE=7.5/0.36,5.5/0.17,...`, both poses in one sitting at the start, 17:38 in the
  rain): on a phone's tier at 390x844 the new pose draws 411 to 412 calls and 1.14 M triangles against the old pose's
  420 and 1.16 M, in the same time within the software renderer's noise; on the desktop tier 1451 and 1465 ms in two
  sittings (the crowd differs between sittings by more than the pose does: compare poses within one).
- Stills: `tools/foot_cam.js` walks each frame's way at its hour and takes the same moment with the camera as it is
  and as it was, on a desktop and a phone. Frame 3's walk from Center Gai had climbed to 8 m over a wall at the old
  pose; at the new one someone crossed the line to the head for 0.6 s of a 4 s walk, and the lift went to 0.15.
- Someone at the lens (issues 82 and 129). At a shoulder, someone of the crowd walking a pace or two in front of the
  lens and to its side filled a corner of a phone's upright frame: not across the line to the head, so no lift, and
  not inside the lens, so `lensClear` left them. Issue 82 dissolved them, as third-person games do with what comes
  close to the camera (screen-door transparency in a fixed 4x4 ordered dither over a band of distance, whole at 3.2 m
  and gone at 2 m). The owner's still of 21 November (17:41 in the rain, at Center Gai's mouth) showed what that is in
  a held crowd: the three people nearest the lens stood in the band, so they stayed in it, drawn as a screen of dots
  at a desktop's size, the paving and the people behind seen through their bodies and through a clear umbrella's
  canopy, itself see-through. From first principles a camera in a crowd does not see through the people beside it:
  a person is in the picture, whole, or out of it. So (issue 129):
  - **No fade in any material.** The dither is gone from every person's shader and from what they carry. Nothing
    of the story's people, the named cast, the guide or the one you play can be see-through.
  - **A near plane that takes whole people.** In the chase view on foot (not a talk's shot, a film, a scripted shot
    or the finder, which are composed with whoever is in them), each of the crowd is out of the picture once their
    middle is within 2 m of the lens, and back, whole, once it is 2.3 m away (`game.js` `lensClear`, `LENS_NEAR`):
    body, umbrella and shadow together, in one frame; the 0.3 m between keeps someone at the edge from blinking as
    the camera eases. With the eye 2.5 m up, 2 m is 1.3 m from under the lens, where a person is mostly under a
    phone's frame. The far edge stays 1.2 m short of the one you play, so a lens pulled in by a wall takes out nobody
    standing by you. It is a cut, not a dissolve: there is no state between to be held, and no pattern to be read at
    any resolution.
  - **So that it is rare**, the crowd gives the lens that room (docs/GAME.md, "Out of the lens's way").
  - **The crowd's renderer takes them out for good that frame** (`people.js` `hide`): a far figure hidden after the
    frame's places had gone to the GPU was drawn all the same while the figure whose slot it took was not, and its
    umbrella stayed in the air; what a late hide changes is now sent again, and the umbrella goes with its holder.
  - **The clear umbrella is a material of its own** (`people.js` `vinylMaterial`): a thin film, nearly nothing looked
    through square on and a sheen where it curves away from the eye, the light it carries kept whole; the eight white
    ribs along its panels' seams and its hem; in the rain, drops beaded on it that go as one wetness where a pixel
    spans several. It is blended over the person under it, who is drawn first and whole, and nothing else of a person
    is see-through, so two transparencies never lie over each other.
  - `tools/umbrella_held.js` measures that every umbrella near the lens is held (issue 165, docs/WEATHER.md "An umbrella
    is held") and takes its stills at the same kerbs.
  - `tools/lens_crowd.js` stands you in the rain among a kerb's crowd at Center Gai's mouth (17:41) and at the kerb of
    the story's seventh frame (17:53), puts three of those waiting at 2.2, 2.6 and 3.1 m from the lens, plays five
    seconds and takes a still each half second; it fails when someone inside the near space is drawn or someone
    beyond it, in the frame, is not. Not checkable on a session's machine: a real GPU's antialiasing and a phone's
    screen (there is no longer a pattern for either to resolve, but the cut itself was only seen in software WebGL).

## Miyamasu (Shibuya): frame 5's place (issue 33)

The story's fifth frame is taken at the foot of Shibuya Scramble Square's north face, where Miyamasu Bridge (宮益橋)
carried the old road over the Shibuya River, looking 21 degrees west of north up the line the water ran
(`task.stand` [521.9, -1074.1], the river's `relic` at [519.4, -1067.7]). It lies 150 m from the Scramble, outside
that level, and its print showed what the city draws where no level is: the Ginza line's station over the east exit
as a flat slab 2.8 m over the pavement (the "pale lavender wall" of the issue), the piers under it as pale-blue
boxes, and a bare floor. It is the second level on the Scramble's kit (`cities/shibuya/hero_miyamasu.py`, a
subclass of `hero.py`'s `Level`; `python blender/build_hero.py --city shibuya --level miyamasu`).

**The place, from the research** (November 2026; sources below). The Ginza line's Shibuya station was moved about
130 m east in January 2020 onto a column-free box with an M-shaped arched roof over Meiji-dori and the east exit's
bus terminal, on fewer, heavier piers (7 reduced to 3 over the road). The east exit's 2F decks to Hikarie and
Scramble Square meet it 6 to 7 m over the street. Under it: the bus terminal's islands and lanes in the deck's shade,
grey interlocking blocks, granite kerbs, neutral-white LED light. Looking up the street from the bridge's site:
the station box overhead, then the plaza, then the mid-rise fronts of Miyamasuzaka-shita and Meiji-dori in tile and
panel. Miyamasu Bridge itself (in the ward's 1959 photograph, looking downstream from above it) was a low flat
concrete slab with a light rail; the river's walls there were cast concrete panels with pilasters (1929-31), not
the coursed stone the relic draws (docs/PAST.md keeps that liberty).

**What was built**, all of it what the frame's camera sees:

- **The underside where the record put it wrong.** OpenStreetMap maps the station from its first storey
  (`building:min_level=1`), which a storey of 3.9 m set 2.8 m over the pavement at the frame's standpoint.
  `pipeline/stations.py` `UNDERSIDE` sets it at 7.0 m over its base, the decks' level (an estimate from the
  photographs; no published clearance was found). The city's piers lengthen with it, and stand 18 m apart instead
  of the grid's 9 (`SPACING`: the deck stands on fewer, heavier piers than the one it replaced, seven over the road
  became three), which also took the pier that stood dead in the middle of the frame's view up the river.
- **The deck seen from the street** (`underside`): a steel soffit painted a pale warm grey, cross girders every
  3 m (a web and a bottom flange, 0.72 m deep), a linear 4000 K light in every second bay (a lit face the bake takes
  as a light: 0.12 m wide at 30, about half a street lamp's light on the ground below), and the edge box girders
  clad in white panels 1.8 m wide from 1.15 m under the deck to 1.4 m over it.
- **The piers** (`piers`): each pier the city stands the deck on (buildings.json `piers`) as a round steel column
  0.68 m in radius (over the city's 0.9 m square one, which stays the solid one walks round), on a granite collar
  0.36 m high, flaring at its head to a bearing plate under the girders, with a shadow gap at each 3 m can.
- **The ground of the east exit**: the Scramble's carriageway, gutter, kerb, blocks, tactile lines and guard pipes,
  on the same plan (`scramble.Plan`, with `standing`: the ground under the deck is drawn, since the deck does not
  stand on it), and its lamp posts on the kerbs out from under the deck.
- **The fronts** up the street and round the plaza in the Scramble's grammar (41 walls), except buildings the
  Scramble's level dresses itself (`skip_front`), so no wall is drawn twice; the two discs do not overlap.
- **The street's signs** (`signs`, issue 57), on the faces the frame looks at (`SIGNED`): tall tenant signs standing
  0.9 m out from an end of a face, from over the shops' band to up to 16 m above it, a tenant to each panel set
  vertically and read from up and down the street (Shibuya's 袖看板, the tenants of city.py's stacks round the
  crossing); lit boxes on the band over the shops; and Toei Plaza's name, 渋谷東映プラザ, in lit letters on a dark band
  high on its face (the building's own name in an open font, not its logo; the trades are typical and the tenants
  invented). Toei Plaza carries three tall signs, three boxes and its name, FPG links SHIBUYA (closing the view) one
  tall sign, its neighbour one of each. Their faces are on the atlas's last shelf, after the shops, so a phone holds no
  bigger an atlas at frame 5. The west side's fronts up the street (渋谷パークサイド共同ビル and the towers beyond it) are
  dressed by the Scramble's level, and their signs are that level's to hang: hero.py's `SIGNED`, on the same code
  (`Level.hang`, `Level.signs`), so 渋谷パークサイド共同ビル's south front over the street carries two tall signs and three
  boxes, and the slim towers behind it a tall sign each down their narrow faces. The east side's mid-rises up the street
  (seen in the views up it and back down) carry one or two each, and Toei Plaza four of each and its name. The boxes'
  faces are two cells of six now, twelve invented trades; on both levels they and the tall signs' faces fill the
  atlas's last shelf exactly (2048 px), so neither atlas grew.

Its stills: `tools/views/shibuya-miyamasu.json` (the frame's view, the talk shot, up and back along the deck, from
the air) with `tools/scramble_shot.js`; its beat is frame 5 of `tools/story_play.js` (`FROM=4 UPTO=5`).

48,000 triangles, 4.0 MB; its fine model (the fronts' window frames and mullions, half of what was built: 4.5 cm of
aluminium is under a pixel past 50 m) 49,000 triangles, 1.7 MB, drawn within 110 m of the camera and never fetched on
a phone. It is **fetched only near it** (`game.hero[].load_m` 60, `drop_m` 85, `show_m` 300; hero.js): from frame
4's roof and frame 5, never at the Scramble's spawn 90 m from its edge, and let go again before frame 6.

**On a phone at frame 5** both levels are held, the Scramble's 70 m off. `tools/mem_check.js` now takes `AT=x,y` (the
player put there before the heaviest hour). With the level as first built the GPU peak was 277 MB of the 270 budget
(275 settled at the frame). Two things brought it under: the window frames went to the fine model, and **a texture
two levels both carry is held once** (hero.js `share`: the shared surfaces by their picture's name, counted per
level and freed with the last; on a phone nine colour maps, about 12 MB). Now 263 MB settled at the frame, 265 at
the peak (the rain at ten at night), against 255 at the spawn before.

Photographs looked at (Wikimedia Commons; none is reproduced, no texture is taken from one): View from
Miyamasuzaka-Shita Crossroads (north), 2015-09 (そらみみ, CC BY-SA 4.0); 宮益坂下交差点, 2025-01-22 and 2026-02-19 19:04
(ウィ貴公子, CC BY-SA 4.0); Miyamasuzaka District before redevelopment, 2023-02 (Sakura Torch, CC BY-SA 4.0);
Pedestrian bridge construction in Shibuya, 2018-12 (Syced, CC0). Facts: trafficnews.jp/post/92628 (the station's
move), Tokyo Metro news 2019-10-28 (the M-shaped arch frame), ja.wikipedia 宮益坂地区再開発, Shibuya Ward's history
panels (上流から宮益橋を見る, 1959, all rights reserved: looked at, not used), Tokyo Metropolitan University's paper on
the river's improvement works (akira.fpark.tmu.ac.jp, 263.pdf).

(Issue 124 dressed the tower's foot and the ground under the deck: the next section.)

Where it still falls short: the bus terminal's islands, shelters and signs are not modelled (the game's ground has no islands there);
the piers stand on the city's grid at 18 m, placed by rule, not where the real deck's three stand; and it has been seen on a
software renderer only.

### The east side under the deck: frames 5 and 6 (issue 124)

The launch review found this the barest place in the episode: behind Tatsuo "a long white hoarding in flat panels" and one
grey paving, the deck's underside a flat grey with strip lights, and in frame 6's wide view a pale floor washed out by the
lights, two bare columns. It is where the case turns, and where a player stands longest in the second half.

**What the white wall was.** Not a hoarding: the tower's own street floor, which the city draws as its generic white
panels under a dark band, 9 m behind Tatsuo. Scramble Square's curtain wall (`hero_scramblesq.py`) starts over it and SKY's
hall (`hero_skylobby.py`) stands at its east end with the forecourt's planks and the faceted ceiling, which stopped 1.5 m
past Tatsuo.

**The place, from the research** (November 2026). One photograph of 2024 shows the ground under the deck as it is while
the east plaza is rebuilt (渋谷駅東口バスターミナル, 3 December 2024, ウィ貴公子, Commons, CC BY-SA 4.0): a round board-marked
concrete pier flaring upward, the deck's fascia in tall pale panels, its soffit in smooth silver planks with a few small
recessed fittings, dark asphalt, white flat-panel hoardings 2 to 3 m high with green and white striped end panels and a
folding mesh gate, white tube guard pipes on precast bases, striped cones. From Hikarie's ninth floor (渋谷ヒカリエから見た
渋谷駅東口, 23 September 2025, Misei sen, CC BY 4.0) and from above the terminal (Bus station in Shibuya 2, 19 November
2023, Syced, CC0): the works' compounds in white hoarding with boards on them, bus shelters with flat roofs on green and
white posts, yellow tactile lines, guard pipes on the islands. The tower's street floor in 2019 (Shibuya Scramble Square
Level 1 Entrance, Wpcpey, CC BY 4.0): glass from the floor to a dark fascia between slim piers onto lit shops, the
building's name in lit letters over the doors, a wayfinding wall of lit maps, the striped planks with lines of light in
their joints. The operator's rules for the Urban Core (April 2025) give its ceiling as about 3,000 mm and say the east
exit's bus rotary is "under construction". Phase II of the station's rebuilding (the central and west buildings) began in
May 2025 and is to be complete in fiscal 2031 (Tokyu, JR East and Tokyo Metro, 9 May 2025). The river under the east exit
was moved east and made a sewer trunk in August 2015; a 4,000 t rain tank lies 25 m under the plaza (Tokyu's
redevelopment pages). No marker of the river at street level was found, and no published clearance of the deck.

**What was built** (`cities/shibuya/hero_miyamasu.py`; `python blender/build_hero.py --city shibuya --level miyamasu`):

- **The tower's street floor** (`shopfront`), 44 m of its north face from SKY's hall west to the works: twelve bays of
  3.7 m, glass from a dark stone foot to a charcoal fascia 0.8 m deep at the forecourt ceiling's height (5.6 m over the
  tower's base), slim piers in pale panel between the bays, a mullion at each third and a transom at 2.5 m, a pair of
  doors in every third bay, the lit shops behind (the level's own shop pictures, the warm ones) and SHIBUYA SCRAMBLE
  SQUARE in lit letters on the fascia over the middle doors (the building's name in an open face, not its logotype). Its
  frame stands 7 cm in front of the record's line: the rings are in decimetres, and glass 3 cm off the line lay behind
  the city's wall.
- **The forecourt's planks carried on west** (`forecourt`), 22 m more of them in the hall's own frame so that each stripe
  runs through: honed stone 0.3 m wide and 1.2 to 3 m long in the hall's three close greys (128, 150 and 168), a line of
  blue-white light in one joint in seven. The blocks are cut out under every plank, here and before the hall: a plank is
  flat from end to end and the blocks follow the ground every 2 m, so where the ground swells they stood through.
- **The works' hoarding** (`hoarding`) along the station's works west of the forecourt, 35 m in three runs 0.9 m off the
  city's walls: flat steel panels 0.5 m wide and 3 m high with a joint between each (the rental catalogues' size: W500,
  H2,000 or 3,000, t1.2), end posts banded green and white, and on its longest run the boards a site in Tokyo carries:
  the notice of the building plan (建築計画のお知らせ, 0.9 m square, Tokyo's minimum), the works' board, the builder's
  permit and the workers' insurance board (each no smaller than 25 by 35 cm), 安全第一 round the green cross, and no entry.
  Their words are the works' own (渋谷駅街区 中央棟・西棟, begun May 2025, due fiscal 2031); no company is named. Five LED
  battens on arms light it after dark, in the bake. It is solid: 129 points along it are `game.hero[].posts`.
- **Under the deck**: three signs hung on rods from the girders, 2.67 m by 0.3 m, lit on both faces, their feet 4 m up
  (the east exit and Meiji-dori in black on yellow as exits are signed, the Ginza line's platforms on 3F and the JR
  lines' Miyamasuzaka gate in white on dark; words, no marks), set off the line frame 5 photographs; two conduits and a
  cable tray along the deck under the girders' flanges; on each pier a brushed stainless wrap to 2.1 m and the deck's
  rainwater pipe in three clamps.
- **The ground** (`drains`): a cast-iron slot drain 0.25 m wide along the deck's drip line on its south side, 59 m of
  it, and two access covers on the line the river ran (through frame 5's relic, 21 degrees west of north), 23 and 39 m
  up it from where the print shows the water. Both are things a ground has because of the water under and over it.
- **The light.** The linear lights' radiance for the bake went from 30 to 16 and the blocks from a pale grey (150) to a
  mid grey (122), beside the planks' 128 to 168: under the evening's lamps the pale blocks were the "washed out" floor
  of frame 6's wide view, five times as bright as the forecourt beside them. The baked light on the blocks within 15 m
  of the standpoint is now 0.12 at the mean and 0.24 at the ninetieth centile (0.20 and 0.43 before).

**On a phone.** Main was at the budget at frame 5 (issues 105 and 110), so what was added is paid for in the level
itself: a front's windows keep their sills only within 60 m of the standpoint (`sills`: 4 cm of stone, under a pixel
across the plaza, 20 vertices a window; hero.py's hook, the Scramble's level unchanged). The level went from 79,047
vertices to 69,014 with everything above in it, and no texture was added: the signs' faces, the name and the boards are
small cells laid where the atlas's shelves had left room (`place_free`), in the same 2048 by 1024. `tools/mem_check.js`
`AT=521.9,-1074.1`: 267 MB settled at the frame, 270 at the peak in the rain, inside the budget as main was.

Stills: frames 5 and 6 of `tools/story_play.js` (`FROM=4 UPTO=6`, 1440x900 and 390x844 on the low tier), before and
after beside the photographs' description; free cameras in `tools/views/shibuya-east-124.json`.

![Frames 5 and 6 before and after, on a desktop](images/shibuya/east-124-desktop.jpg)

![Frames 5 and 6 before and after, on a phone](images/shibuya/east-124-phone.jpg)

Sources (looked at and measured from, none reproduced, no texture taken from one): the four Commons photographs named
above (CC BY-SA 4.0, CC BY 4.0, CC0, CC BY 4.0); Shibuya Scramble Square, Urban Core Space rules of use, April 2025
(shibuya-scramble-square.com, the operator's copyright: facts only); Tokyu's release of 9 May 2025 (tokyu.co.jp/company/
news/detail/56376.html) and its redevelopment pages (the river, the rain tank); HSK Rental's catalogue, p. 113 (flat
panels and gates); Tokyo's rules for the notice of a building plan (toshiseibi.metro.tokyo.lg.jp); JIS T 9251 for the
tactile blocks the level already had; Ota City's standard drawings of 2026 for guard pipes (posts 850 mm over the
ground, rails at 250 mm) and MonotaRO's listings for cones (380 mm square, 700 mm high), neither built here.

Where it still falls short: the bus terminal's islands, shelters and stops, the taxi bay and the guard pipes on them are
not there, because the game's ground has no carriageway under the deck (the helicopter lands on that plaza); the piers
are painted steel on granite, not the board-marked concrete flare of the photograph, and the soffit keeps its girders
and linear lights where the photograph has smooth silver planks; the shops behind the glass are the level's generic
pictures, not the food hall, and the lit map wall is not built; the 1F plan could not be fetched, so the bays' rhythm
is from the photograph; no tactile line crosses the plaza (its real route is not known, and the one line that would
serve crosses frame 5's print); the shadow the low sun throws across the forecourt at 17:39 has a stepped edge (the
shadow map's, not this level's); and it has been seen on a software renderer only.

## The Ginza line's station (Shibuya): the box over Meiji-dori (issue 57)

Frame 5 is taken three metres south of the Ginza line's station, under its deck's edge, and the station fills the top
of the frame; from up Meiji-dori, from Scramble Square's roof (frame 4) and from the air it is the white thing that
crosses the street. The city drew it as its generic panelled box, 15 m tall over the deck, with punched windows.

**The station, from the research** (November 2026). Moved about 130 m east onto Meiji-dori and opened on 3 January
2020; the roof's design is Hiroshi Naito's (Naito Architect & Associates), the box Tokyo Metro's. A 12 m island
platform (the old one had two of 6 m) under a roof of M-shaped arch frames with no column on the platform: 110 m long,
28 m wide and 9 m high, assembled from 44 spans, 1,500 t in all (Railway Gazette 2019-01; Japan Times 2019-02-07;
Tokyo Metro news 2019-10-28; trafficnews.jp 92628). A roof block lifted into place in 2019 was 25.2 m by 22.5 m and
7.7 m high, 290 t (the same reports). In the photographs listed under "Miyamasu" and the press photographs of the
works: a white deck edge in large flat panels, a glazed band where the frames' feet stand, and over it the frames,
white, rib after rib, glass up their steep feet and white panels over the crowns.

**What was built** (`cities/shibuya/hero_ginza.py`, a level of its own: `python blender/build_hero.py --city shibuya
--level ginza`):

- **The deck's edge**: the box girders clad in white panels 1.8 m wide with open joints, from 1.15 m under the deck to
  1.4 m over it, round the station's whole outline (this was the Miyamasu level's, within its reach only; it moved here
  so the station is whole wherever it is seen).
- **The glazed band** over it to the frames' feet, 3.2 m: glass on a white sill, a transom a metre up, a mullion every
  1.25 m and a frame's foot every 2.5 m, a white cornice over it, the box's top closed in white panels inside it.
- **The roof**: 45 frames, 44 spans of 2.5 m over 110 m from the station's west end over Meiji-dori, each a white box
  section 0.28 m by 0.42 m swept along the M across the station (steep at the eaves, the crowns two fifths of the way
  in, a valley 1.1 m lower over the platform's middle; 8.6 m from the feet to the crowns), standing 0.15 m proud of the
  skin; the skin glass up the frames' feet and white panels over the crowns, a glazing bar along each leg, a gutter in
  the valley, the end frames heavier, and the gables in glass with a mullion every 1.25 m. Past the 110 m, the box (the
  concourse's way east) keeps the band's flat top.
- **The glass** is clear (`glass_ginza`, `mirror`): the sky mirrored on it at full strength over the station inside,
  open to its vault, whose light lines light the platform after dark (docs/RAIL.md, "The stations"; until December
  2026 it was `win_ginza`, an opaque glow lit with the evening, over a flat ceiling at the frames' feet).
- **The city's box under it** is capped at the frames' feet (`pipeline/stations.py` `TOP`, 11.4 m over the ground):
  the record's flat top stood through the arches.

4,600 triangles and 5,600 vertices, 0.13 MB, in plain materials only (no picture), and a fine model of 5,600
triangles, 0.14 MB: the frames' sides and feet (the end frames' stay in the level, seen across the gables), the light
mullions and transoms, the glazing bars, the gables' mullions and the cladding's joints, drawn within 110 m of the
camera and never fetched on a phone. A phone at frame 5 holds the Scramble's and Miyamasu's levels beside it, and main
had come to 270 MB of the 270 budget there (`tools/mem_check.js` `AT=521.9,-1074.1`; issue 105), so what it holds of
this level was cut until the frame measured no more than main: a frame is drawn only where it stands proud of the
skin, its back as a strip that shares its points along the M; the cladding's panels are one face to a wall; the M has
eleven points to a half. 35,500 vertices became 5,600 on a phone, with no change a still shows. It is seen from far (frame 4's roof, the helicopter), so it is fetched as Scramble Square's skin is, wherever the
story walks (`game.hero[].load_m` 900).

Its stills: `station`, `west` and `ginza_air` in `tools/views/shibuya-miyamasu.json`, and frame 5's beat.

Sources (looked at and measured from, compared and not copied; no photograph is reproduced and no texture taken from
one): Railway Gazette, "Tokyo Metro's Shibuya roof in place" (2019) and "Shibuya station shift sorted" (2020); The
Japan Times, 2019-02-07, "Distinctive new roof placed on Shibuya Station platform"; Tokyo Metro news releases
2019-10-28 and 2021-02-18 (metroNews20191028_105.pdf, metroNews210218_06.pdf); trafficnews.jp/post/92628 and 83304;
Shinkenchiku 2020-04 (SK_2020_04_046), all rights reserved by their publishers: facts and dimensions taken, nothing
else. The Wikimedia Commons photographs under "Miyamasu" (CC BY-SA 4.0 and CC0) for the elevations.

Where it falls short: the frames are a designed M drawn from the published height and the photographs, not from
drawings; the width is the record's box, 21.8 m between its walls, not the published 28 m of the roof (the record's
outline is what the city's piers and deck stand on, and the level keeps to it); the platform inside, its lights and its
trains are not modelled, only their light on the glass; and it has been seen on a software renderer only.

## SKY's street entrance (Shibuya): frame 4's way up (issue 53)

Frame 4 and the walk send the player from the crossing to the lift at Shibuya Scramble Square that goes up to SHIBUYA
SKY. Its lobby was set dressing in the story's flat, self-lit material (the old `blender/build_set.py`): stone, steel
and the lift's doors read as flat colour, nothing reflected its lines of light, the indicator said 46F, and the way in
was an open 10 m mouth in the tower's generic wall, 17 m west of where the real entrance is. It is now a small hero
level of its own, `cities/shibuya/hero_skylobby.py` (`python blender/build_hero.py --city shibuya --level skylobby`),
and the set dressing is gone.

**The place, from the research** (November 2026; sources below). The street lift is "館外1階": a lift hall of its own,
outside the building's doors, at the far east end of the tower's north face, practically at its north-east corner and
a few metres east of the Hikarie-side entrance, under the overhang of the station deck over the east exit (the 1F
plan, `access_entrance_floormap_1f.png`, marks it "SHIBUYA SKY エレベーター 14Fへ", entered from the west; the section
drawing shows its shaft as glass outside the tower's east face). It goes to 14F, stopping at 2F on weekdays when it is
not busy. Elevator Journal 28's schedule has one bank that fits: E3-1 and E3-2, two Fujitec scenic cars, 24 people,
150 m a minute, 1F to 14F. In the photographs (2019 to 2020): a glass wall in stainless frames, its lower lites
fritted white, with two single framed doors about 2 m apart; over it a dark metal soffit with one line of round
downlights; in front of it pale square tiles of about 600 mm, then the forecourt's striped planks; to its west a
free-standing square pillar in light warm grey panels with the lit SKY disc and the name over a portrait screen;
retractable belts in front at busy times. No photograph of the hall's inside, its lift doors or its indicator was
found.

**How it is entered, read again** (the owner's question, November 2026: "you queue inside, and face the outside as you
board"). The official plan draws the SKY lift as its own small box *outside* the shop's outline at its north-east corner,
east of the east wall's line and mostly north of the north face's, with its entrance marker (▷) on its **west** side;
the section drawing has the shaft as glass outside the tower's east face; the schedule's E3 cars are scenic. So the hall
is entered from the west, the queue faces east, and a visitor boards a car whose back is glass onto Meiji-dori and
Hikarie. A first pass had cut the lobby 8 m into the tower with its glass to the north and the cars on its back wall:
wrong, and redone.

**What was built**:

- **The hall where it is.** `pipeline/lobby.py` takes a lobby that stands outside its building (city.json
  `game.lobbies` `"outside": {"door", "at"}`): the lobby once cut into the tower is filled back (each solid keeps its
  index; the ground floor's two solids take their passages' feet again) and the stop put at the hall's doors and before
  its cars. scene.json's `shibuya_sky.door` moved with it, and Yuna stands by the pillar.
- **The hall, open** (November 2026). It was built first as a box under its own roof: a glass west front in stainless
  frames with two doorways, a glass north side, a roof carried out over the doors as a canopy with downlights, inside
  SKY's black, a polished charcoal floor and lines of light in a black ceiling, all of it solid but the doorways. The
  owner, from the street lift as it is, asked for no roof and none of the glass, and found the box an odd thing to walk
  into (the chase camera came down inside it). Now: a floor 6.2 m by 4.2 m open to the sky and to the west and the
  north, in honed granite slabs 1.2 by 0.6 m a step darker than the tiles before it (the polished charcoal, under the open
  sky, read as a black hole in the street); a step down into it from the forecourt's planks along its north side, whose
  floor stands 0.2 to 0.4 m higher, in the hall's stone with a stainless nosing; a stainless kick plate where the ground
  falls away at its south-west corner; to the south the black lacquered wall against the tower, an 8 mm reveal between
  its panels and a line of light at its foot, capped in stainless. Solid where it is wall and shaft (`game.hero[].posts`,
  138 to 108).
- **Its stone and its ground** (issue 239, after the rain was settled): the hall's slabs, the tiles and the planks were
  ambientCG's Granite005A (CC0), a coarse granite whose centimetre crystals and cloudy patches read from a few metres as
  blotches on the floor. They are now one stone drawn here (`honed`, 0.6 m a repeat on 512 texels, a colour map alone: a drawn picture is
  the level's own and not shared with the other levels as the scanned ones are, so it is kept to what frame 3's and frame
  6's memory budgets hold; honed stone is flat, and a normal map added nothing): a honed light grey granite of a
  fine even grain, the kind of Inada's stone Japanese floors are laid in, its only changes of tone the feldspar's and
  the quartz's grains and the black mica's specks a millimetre or two across, everything wider than 3 cm taken out, so
  that every hand's breadth of it is one tone and each slab, tile and plank keeps the one tint it is given. No
  photograph of the hall's inside was found (above); the photographs of the entrance show pale square tiles and the
  forecourt's honed planks, and nothing in them is mottled. And the "flat untextured grey" beside the hall in the QA
  still was not a wall: it was the game's ground and the grout. The model was built before the terrain was graded again
  on 24 November, and three things let the ground or the grout over the stone: the grout under the planks was one quad
  over the forecourt, its height taken between its four corners, 2 cm over the planks where the ground rises between them
  (the joints' lines of light drawn across it); the last two courses of tiles before the doors come down to the hall's
  floor, under the ground where it rises to the north, and the ground came through them in grey patches with a slanting
  edge. Now the grout is laid in cells on the paving's own heights 12 mm under it (1.2 m under the planks, the tiles' own
  0.6 m under the tiles, whose height where they come down to the floor is no plane over a wider cell), the lines of
  light in 1.2 m pieces on the planks, and those two courses are the hall's own floor (`room_floor_tile`), where the game does not draw
  its ground (game.js heroCover); the model is built from today's terrain, its floor's height unchanged (15.827 m).
- **The same in the Scramble's level and Miyamasu's** (issue 262, `tools/hero_ground.mjs`): both models were built
  before the ground was graded again, and the Scramble's paving lay up to 45 cm under the game's ground over 1,140 m2
  along the rail's bed east of the crossing (the open floor under the station's east side, where frame 6's guide
  walks), Miyamasu's 15 cm over 38 m2; and Miyamasu's forecourt, which carries SKY's planks on west, had the same one
  quad of grout over the planks (81 m2 of them in one dark grey) and three planks of one tone in a coarse granite. The
  cause under the first was in the kit as well as the date: `hero_open.Parts.cover` laid its 2 m grid across the
  terrain's 5 m one, its height taken between points the ground creased between, so that even built again the paving
  lay up to 9 cm under the ground on the rail's graded bed. A cover draped on the terrain is now the terrain's own cells
  divided evenly (2.5 m for 2), aligned to them and split along their diagonal, cut cells too, so each triangle lies in
  one of the terrain's, parallel to it. Miyamasu's planks are SKY's honed stone in SKY's three tints (`honed_texture`,
  `OEHoned001`, now in `hero_open.py` and held once by the page for both levels), its grout in 1.2 m cells 2 cm under
  them, its lines of light in pieces. Both levels built again: 0 m2 under the ground, Miyamasu's grout 0.06 m2 (the
  joint where the planks meet the pavers), and the check holds every level to that with no allowance.
- **The lifts**: two cars on the east wall in stainless portals with hairline-brushed leaves (`hairline`, drawn here),
  each with its indicator (the arrow and **14F**) and call plate, SHIBUYA SKY lit between them at the eye's height;
  behind them the shaft outside the tower's east face, glass in stainless frames with a transom at each shop floor, up
  to 14F, over the cars' wall a stainless lintel and the shaft's glass on to its top, a stainless post at each corner
  where the hall meets it; at its foot the two cabins standing at the street, their ceilings lit. No queue belts: two
  ran east to the cars and a third along the front 1.5 m out, as the line is held at busy times in the photographs, and
  with nobody queuing they were ropes in a player's way (one across the way in, one fencing the open north side). The
  owner took them away (November 2026: "the route has to be completely smooth"); `game.hero[].belts` is empty, and
  `tools/sky_walk.js` walks the player in from the west, the south-west, the pillar, the north-west and the north and
  fails on a path longer than 1.25 times the straight line, a hold, or no lift offered at the end.
- **In front**: the tiles from 2.4 m out to the doors (granite tinted a pale beige, 600 mm laid square), coming to the
  hall's floor over the last 1.2 m; the pillar north-west of the doors with its disc on its west face and its north side
  (an opal face lit from behind, sky blue over warm white: the hall's mark as a disc of light, not its logo drawn), its
  name printed on its panels and an invented screen; and the forecourt's planks out along the tower's north face and
  round the hall's north side.
- **Its floor is walked on.** The ground rises half a metre to the north under the hall, and a hall is level. A level
  with `"floor": true` is stood on where its model draws a floor (game.js `heroCover` reads its `room_floor_*` and
  `ground_*` meshes into a height grid, `h.height`; nav.js `lift` returns that height less the ground's, under it or
  over it).

3,600 triangles, 0.67 MB (its granite is the Scramble's and Miyamasu's picture, held once: hero.js `share`). Fetched
within 140 m of its edge (frame 4's walk from Miyamasuzaka and frame 5's place) and let go past 170 m. Its checks:
`tools/lobby_check.py` (its posts inside its lobby, clear of every solid), `tools/sky_walk.js` (walked into from five
sides, above), `tools/lobby_shot.js` (the entrance from the street and either side, the threshold, the hall),
`tools/walk_play.js` (the
hall drawn round you in the lobby, then the ride), frame 4 of `tools/story_play.js`.

### The ride up: the city, not the wall (issue 144)

The lift is ridden from outside the tower (issue 99: one shot from the shoulder you had to the shoulder you get; the
owner found the dark pod odd and the tower climbed from outside the better, and asked again in November 2026 for the
camera going up all the way with the night in it). On main the shot looked up the tower's face for seven tenths of its
length, curtain wall and sky, with the night it rose through behind the lens, and the map's labels over it. Now
(`web/game/game.js` `rideLift`; stills `docs/images/sky/ride-144.jpg`, a desktop and a phone, before and after):

- **It rises out of the hall first.** The hall is open to the sky beside the tower's overhanging base. A camera that set
  off across at once went through the overhang (a frame of pale panel from edge to edge) or was put on the tower's
  roofline for a frame by the shot's clamp, 230 m up and back: a jump. The way across is now held back while the camera
  rises where it stands, by as much as it takes for the whole way to be clear (`nav.clearFraction` along it, either
  side, the first of four holds that is clear), and a lift's climb is left out of the roofline clamp.
- **Then it turns out to the city.** Once clear of the base the view turns from the face to the place the story is
  played (a lift's own `view`, else where the map starts: the Scramble), which opens under the frame as the floors go
  by: the screens, the crossing, then the far city in its amber. Over the last third it comes round to where you step
  out, over the glass, as before. It is the direction of the view that turns, never a point looked at.
- **It lasts as long as it has to show** (11 s here, 7 before; a key or a tap still ends it), and the map's labels are
  put away for it, as the rest of the interface is in a shot.
- **The checks look at the picture.** `tools/walk_play.js` fails on a hall or a climb whose frame is one flat tone
  (`tools/tone.js`: the luma of the still a player would see) and on a camera that jumps on the way up;
  `tools/lift_top_shot.js` settles the opening's crane before it rides (its stills of the ride were taken from the air,
  which no player sees), fails on a jump, and with `WELL=1` prints how high the air stands clear over the hall.

- **In the hall the view goes to the lift.** Come to the stop with the view left facing away (set down there, or
  walked in backwards), the frame was the hall's lacquered wall from edge to edge behind the offer of the lift, the
  camera outside the hall: 73% of the frame one tone, which the first check let by at 85% (`docs/images/sky/hall-144.jpg`).
  As the lift is offered at a stop that has a hall and a door, the view now turns to the way in, the cars ahead and the
  hall round you, unless a hand has been on it within the second (`game.js`, the prompt's lift); the hall's check is
  held to 60%, and `tools/lift_top_shot.js` `HALL=1` comes in with the view left each of four ways round.
- **No story's name over a shot.** A story of the walk put away has its name over the street for five seconds of the
  walk's frames; under a shot or the camera it is put away (`story.css`).

Not seen: a real GPU, Safari or iOS. The hall's inside is still designed, not seen (below).

Sources (looked at, none reproduced, no texture taken from one): SHIBUYA SKY access (shibuya-scramble-square.com/sky/access/,
its 1F and 2F plans and the section drawing of the lift); Elevator Journal 28 (n-elekyo.or.jp, the lift schedule);
Shibuya Scramble Square Level 1 Entrance, 2019-12-23 (Wpcpey, Wikimedia Commons, CC BY 4.0: the forecourt, the pillar
and the soffit at dusk); SHIBUYA SKY Logo, 2022-12 (稲妻ノ歯鯨, Commons, CC BY-SA 4.0: the disc's colours, which are not
drawn); and, all rights reserved, compared only: eki-kara-access.tokyo/shibuya-sky-ikikata/ (2019, twelve views of the
entrance and the pillar), 1rankup.jp/shibuya/sky.html (the doors at night, the belts), skyticket.jp/guide/405506/.

Where it still falls short: the hall's inside, its lift doors and its indicator are designed, not seen, and its size is
the plan's, read at its scale; the doors do not slide as you come; the hall's height is the station deck's here, which
is lower than the real 2F deck (7.7 m over 1F); the forecourt's striped planks with lights in their joints and its faceted mirror ceiling are
the Miyamasu level's and the city's plainer ground and the station's soffit; and it has been seen on a software
renderer only.

### Taro on the roof: what the stills had looked at (issue 145)

The walk's review found Taro's talk a blurred pale surface with nobody in it, and no Taro from twelve metres. The talk
was not at fault: `tools/walk_people.js` stood its player with `spawn([x, y])`, on the ground whatever floor the person
stands on, so Taro, on the roof at 242 m, was looked at from the street 226 m under him. On the roof his talk is
framed as the others are, his face on a third over the words, your shoulder on the other, the city behind
(`docs/images/sky/taro-145.jpg`, a desktop and a phone). The stills' player now stands at the person's own height on
the first side of them where a player can stand with nothing between the two heads, and the tool prints where the face
is in the shot the game cut to. `tools/walk_play.js` stands beside him on the roof, takes the still (`8-taro-talk`) and
fails when his face is not in front of the lens, inside the frame and over the words, or a wall or a body is before it.

## SKY STAGE: the roof frame 4 is played on (Shibuya, issue 72)

Frame 4 of the story is played on the roof of Shibuya Scramble Square (the lift up, Kanbara at the glass, the find, the
frame looking down on the scramble) and frame 5 lifts off from its pad. The roof was the city's landmark mesh in flat
colours (`city.py` `sky_meshes`): pale tiles in two random tones, a grey block for GEO COMPASS under a small picture of
its compass, nets as a coarse grid, a glass fence on posts; at 17:31 it read as a pale void with nothing on it to give
the eye its size. It is now a hero level of its own, `cities/shibuya/hero_skyroof.py` (`python blender/build_hero.py
--city shibuya --level skyroof`).

**The place, from the research** (November 2026; sources below). SKY STAGE is about 2,500 m² open to the sky at
229 m, walled in tall glass; the heliport is part of the roof's walk (Travel Watch's report from the opening, 2019),
raised in its middle as GEO COMPASS, the highest point, whose floor points the way to far places; CLOUD HAMMOCK is
nets to lie in over a bed of lawn; SKY EDGE is the corner over the scramble where the glass is lowest; CROSSING LIGHT is
18 searchlights after dark; in the photographs the deck is dark grey, benches stand along the glass, and at night the
roof is lit low, by lines of light at the glass's foot and under the steps, the city being the light. No plan with the
furniture's dimensions is published: the deck's size and the channels are the city's (PLATEAU and OpenStreetMap,
`sky_plan`), the pad is the landmark's 24 m square 2 m up, the paint is a heliport's (ICAO Annex 14's touchdown circle
and H, the edge line), and the compass's places and bearings are the ones `city.py` `COMPASS_TO` already names.

**What was built** (in the roof's frame, scene.json `landmarks.shibuya_sky`):

- **The deck**: dark grey porcelain pavers 600 mm square in straight courses, 5 mm open joints over a dark slab, each
  paver its own part of the stone (one tone, the stone's own speckle: no random tones), cut clean round the channels,
  the pad and its steps; a 0.3 m slot drain of dark steel along the glass's foot.
- **GEO COMPASS**: its top in a drawn picture (`skypad`, 2048 px over 24 m, about 1.2 cm a pixel): a dark non-slip coat
  whose only grain is its aggregate's, the heliport's white edge line, yellow touchdown circle and white H, and round
  them the compass (a white ring, its degrees, N, E, S and W at true north, a gold line to each far place with its
  name and distance set beside it, each name in the first place along its line clear of the others: Mt Fuji, Osaka,
  Kyoto and Hong Kong lie within 14° of one another). The paint stands half a millimetre proud in the normal map and
  is a little smoother than the coat. A stainless coping round the edge; the sides in dark metal panels 1.2 m wide
  over a reveal; green flush lights round the edge, as a heliport has. The steps up each side in the deck's stone
  with a pale honed nosing and a line of light in the shadow under each.
- **The glass**: frameless panes 1.5 m wide and 2 m high on a dark aluminium shoe, a slim stainless cap, and in the
  shoe's face toward the deck a line of warm light, baked onto the deck after dark (its face held low, 0.5, so it
  glows instead of drawing a white bar). Where the channels run out and at SKY EDGE the city's lower glass stays.
- **CLOUD HAMMOCK**: the landmark's three, at its places and its net's sag (the poses lie in it): a bed of short
  artificial lawn in a timber kerb, four dark steel posts and rails at 0.9 m, and the net as white ropes 12 cm apart.
- **Benches**: 3 m of oiled timber slats on dark flat steel, 1 m in from the glass wherever its foot is clear of the
  searchlights, the nets, the channels' ends and the steps, and 6 m clear past each flight's head (ten).
- **CROSSING LIGHT**: at each of the landmark's 18 points (the beams `lights.js` throws) a plinth, a turntable, a yoke
  and a finned drum tilted 20° out over the city, its lens lit after dark (`lamp*`).
- **The escalators' heads**: a stainless landing plate and a yellow line before each.

46,000 triangles, 3.0 MB (the granite is the Scramble's, held once); no fine model. While it is shown it hides the
landmark meshes it draws again (`sky_deck`, `sky_deck_light`, `sky_glass`, `sky_steel_dark`, `sky_compass_atlas`,
`sky_steps_deck_light`, `sky_net`, `sky_lit_lamp`); the channels, the escalators and the stairs stay the landmark's,
and so does the walking: the level is drawn 5 cm over the deck's solids.

**What stands on it is solid** (November 2026). The landmark under the level has no benches, and its nets and
searchlights are thinner than the level's, so the walking knew nothing of what the level adds: the owner's phone showed
the walk's player standing in a bench to the knee at the glass, and a walker went through every bench and partly into
the nets' frames (17 of 53 walks at them, `tools/roof_props_walk.js`). The level now says what it stands on the deck as
boxes, `game.hero[].boxes` (`python cities/shibuya/hero_skyroof.py --boxes` writes them into `city.json` from the same
layout the model is built from, without Blender; `build()` carries them in its meta too): the ten benches, the three
nets with their kerbs and the eighteen searchlights, each to over a walker's knee however low it is, so that it is a
thing to walk round and never a step to take onto it; and the cheeks of the four flights up to the pad, from the second
step to the top (the landmark has the steps as a floor and nothing as their sides, so a walker going along beside a
flight was kept off it by their middle alone and half their body went into it: the owner's screenshot, November 2026;
the first step, 0.2 m, stays open to be stepped onto from the side). `tools/sky_walk.js` walks into each cheek and along
it, and fails if the walker's middle comes within 0.28 m of it. `game.js` lays them into the collision world as walls, for the player, the guide and the camera alike. None of the walks
gets in now (0 of 46). Any hero level can carry boxes; the Scramble's own furniture was already solid (its guard
pipes are the landmarks' runs, its posts and planters `posts` and `rounds`). Two benches stood 3 m in line past the
escalators' heads, where a walker stepping off was then stopped by one: the benches keep 6 m clear past each flight's
head, the whole width of the channel (ten benches, not twelve).

**The black cover over the west flight.** The owner's phone, climbing to the roof from 46F, showed the character under
a black sheet at the deck's height. It was the joints' dark slab under the pavers: laid as rectangles over the free deck
(`rects`, the deck cut into strips at its corners' u), and the corners' u were rounded to 0.1 mm. The west channel's notch
began a hair past its rounded u, the strip beside it was an L of the deck and a hairline up the notch, and the L's bounds
laid 44 m² of the near-black slab over the top of the west flight. `rects` now cuts at the corners' exact u and cuts a
strip that is not one rectangle again at its own corners' v, so a rectangle is never more than the polygon: the slab
covers the free deck exactly (3,122.87 m², nothing over a channel). `tools/what_covers.js` names what a ray from the
camera meets through each point of a grid over a still, and found it.

**The white bar along the glass.** At night a hard white line ran along every edge of the deck at the glass's foot, on
the landmark's deck as on this level's: the night's crown wash (`night.js`, a tower's top storeys lit from its setback
with a fine line along the parapet), drawn 0.3 m outside the tower's walls up to the deck, seen through the glass. A
tower whose roof is walked on (a scene.json landmark with a `deck_z` inside its top's ring) was then given no crown at
all, and the city's tallest tower, the one the walk's opening names, stood dark among lit crowns from the street and the
air (the owner, 27 November 2026): the roof's own lights are this level's, fetched only near the roof. Its crown is now
drawn as any tower's, always lit and in white, as a draw of its own that `night.js` lets go while the camera is up on
that roof (within 40 m of its top's ring, from 25 m under the deck to 60 m over it), where this level lights the roof.

**Only near, in height too.** The roof stands within 80 m in plan of frame 5's place at the tower's foot, and a level
was fetched by its distance in plan. `hero.js` now takes a level's `zr` (its half-height about its `z`): the camera's
height off it is counted as well (`d = hypot(max(0, plan), dz)`), and the opening's anchor, which is a point on the
ground, does not fetch it. SKY STAGE is fetched once the camera is within 90 m of it (in SKY GATE's lift, on the way
up the tower's face), shown within 100 m, and let go past 110 m: on the flight out in frame 5, once the helicopter is
over the Scramble, never from the street. (It was let go past 160 m: at 5-flight-scramble the helicopter is 116 m off
with the roof behind it, and a phone held its 9.4 MB there, 262.1 MB of frame 5's budget of 262 in a play from the
title; now 252.8.)

Sources (looked at, none reproduced, no texture taken from one): SHIBUYA SKY's pages (shibuya-scramble-square.com/sky/:
the zones SKY STAGE, SKY EDGE, CLOUD HAMMOCK, GEO COMPASS, CROSSING LIGHT; about 2,500 m²); Travel Watch (Impress),
the opening's report, 2019 (travel.watch.impress.co.jp, docs 1214943: the heliport within the roof's walk, the glass
round it, photographs 16 to 19); nippon.com's guide (gu900265) and Go Tokyo (gotokyo.org, 191015); ICAO Annex 14 vol. II
(heliports: the touchdown/positioning circle, the H, the TLOF and FATO edge markings). Photographs on Wikimedia Commons
of SKY STAGE, 2019-2024, looked at for the deck's tone, the glass and the benches.

Where it still falls short: the furniture's sizes and places are read from photographs and the landmark's plan, not
measured; whether the heliport's paint is the H and circle drawn here, or the compass alone, could not be settled from
the photographs found; its visitors stand at the glass and sit on two benches (`game.visitors`, docs/STORY.md "The people of the
places"), but nobody lies in the nets; and it has been seen on a software renderer only.

### SHIBUYA SKY from the sources, again (November 2026, issues 137, 139, 144)

Read again before the roof's second pass, with what each source is and may be used for. Nothing is reproduced; no
texture is taken from any of them.

- **SKY GATE** (14F to 45F) is the official "transition space" in three parts: SENSING HALL, the 14F lift hall, a black
  room under a luminous textile ceiling of about 3 by 7 m driven by two LiDAR sensors, with 21 speakers and thin lines
  of light on its walls (PAN's work page, p4n.jp/works/shibuya-sky; Dick Thomas Johnson, `Shibuya Scramble Square
  (49997629637).jpg`, 2 January 2020, CC BY 2.0); TRANSITION POD, two Hitachi shuttle lifts, 360 m a minute, 1,850 kg,
  28 people, about 30 seconds, the car black inside and its whole ceiling a picture that keeps pace with the climb, a
  vortex of white and pale blue streaks on black (Hitachi's press release of 28 October 2019 and its case study, all
  rights reserved; Abstract Engine's work page, abstractengine.com/work/shibuya-sky, its credits: Rhizomatiks Design for
  the space, the light and the picture, TANGRAM and cai for the pod's CG, Setsuya Kurotaki for the sound; Dick Thomas
  Johnson, `Shibuya Scramble Square SHIBUYA SKY (53002088401).jpg`, 23 February 2023, CC BY 2.0); and LEADING LINE, the
  escalator from 45F to 46F between dark blue-grey walls with frames of white light stepping up to daylight (Dick Thomas
  Johnson, `Shibuya Scramble Square (49997376121).jpg`, CC BY 2.0). The 14F ticket hall: a back-lit white glass wall,
  a charcoal counter, a black open ceiling with track lights (Syced, `Shibuya Sky entrance, 14F.jpg`, 6 September 2024,
  CC0). The ride here is not the pod: the owner chose the tower climbed from outside (above), and the pod's ceiling of
  light is what that shot leaves out.
- **46F to the roof**: the outdoor escalators rise 8.98 m (Hitachi), so the deck stands about 9 m over 46F, as
  `city.py` SKY `floor_46_below_m` has it.
- **The heliport** is raised in the roof's middle, its top artificial turf in one mid-green, every mark on it yellow
  laid into the turf: a ring with an H in it about 6 to 7 m across, the square boundary doubled on one side, long arrows
  along one side (Travel Watch, 28 October 2019, and Shibuya Keizai Shimbun, 25 and 30 October 2019, all rights
  reserved, read only; Kanchi1979, `JP-The-Roof-Shibuya-Sky-Heliport.jpg`, 3 May 2022, CC BY-SA 4.0; RuinDig,
  `SHIBUYA-SKY Tokyo Heliport01.jpg`, 14 December 2020, CC BY 4.0). No published size or weight was found; "MAX 5t" is
  in Wei-Te Wong's photograph of 2019 (above).
- **GEO COMPASS** is not on the heliport: a low square plinth beside it at the head of the steps on the side toward
  Yoyogi Park and Shinjuku, about 6 m square, pale stone slabs edged in timber, a dark metal compass star and a ring of
  metal about 0.4 m wide with names cut in it round a relief world map in azimuthal equidistant projection under a
  clear cover (Real Estate Japan, `Shibuya scramble square sky compass (48995414732).jpg`, 1 November 2019, CC BY 2.0;
  Kakidai, `Shibuya Scramble Square - SHIBUYA SKY 8.jpg`, November 2019, CC BY-SA 4.0; nippon.com's guide; Abstract
  Engine's credits name its georama). Its sizes are read from those photographs, not measured.
- **The glass**: tall clear panes on round pale steel posts under a slim top rail along most of the deck, low and
  frameless at SKY EDGE (Kakidai, `SHIBUYA SKY 10.jpg`, CC BY-SA 4.0; Dick Thomas Johnson, `(52978516616).jpg`, 29
  December 2022, CC BY 2.0); laminated low-iron glass (Nippon Sheet Glass, glass-wonderland.jp/case/8260). No height in
  metres is published.
- **The deck** in the photographs is wood-look boards in long courses on the walks and the stepped terraces round the
  heliport, white toward SKY EDGE; the dark porcelain pavers drawn here (issue 72) are not what it is, and are left for
  their own piece of work. CROSSING LIGHT's hardware is not described anywhere found.
- **Official figures**: 229 m (the official site), about 2,500 m² of roof, 47 floors over ground (Nikkei xTECH, 28
  October 2019).

### The first view of the roof in frame 5 (issue 139)

Frame 5 begins where frame 4's photograph was taken, 0.9 m from the roof's east glass, and the story turns the view to
the helicopter's pad behind her. The chase camera's place for that view is outside the glass, which it cannot look in
through, so only its highest lift cleared the pane: the first view of the roof was straight down on her head, the pad
not in it, until she had walked a few metres off the glass. Of the two ways the issue set out (the camera looking in
through glass, or the frame beginning a few steps in), the second was taken: a lens that stands outside the tower
230 m up to look back in is a view nobody on the roof has.

The story's `look` can now ask for room (`game.js` `look(at, level, room)`, `lookRoom`): where the camera has no place
behind her shoulder for the view asked, the game walks her toward what is looked at, to the first place within 6 m
where it has (its own walk, `player.auto`; a step of the player's ends it), and turns the view as she stops. In frame
5 she turns from the glass and walks in while the office rings, seen from the deck with the city she photographed
behind her, and the view comes round to the pad and the helicopter over her shoulder: the lens 2.6 m over her feet
(6 m before), the helicopter in the middle of the frame, on a desktop and a phone
(`docs/images/sky/roof-first-139.jpg`). `tools/story_play.js` holds it there: at the board's beat the lens is no more
than 3.6 m over her feet with the helicopter inside the frame, five frames given no time do not move it, and five
stills a second apart (`5-board-held-0` to `4`) show it standing still.

Where it still falls short: the first second of the frame is still frame 4's look down over the glass, while she
turns; the story's caption from the print before stands across the middle of a phone's frame as the view arrives.
Not seen: a real GPU, Safari or iOS.

### SKY STAGE at blue hour (issue 125)

From the launch review: at 17:31 the roof was a near-black floor with no material to read, the glass a thin line, and
from above (frame 5's walk to the helicopter) black with the dog's ring on it. What the photographs taken on the roof
at dusk show, and what was changed to it:

- **The floor is dark, and gives back the sky.** In every photograph the deck is near black, far darker than the sky or
  the city, and reads by the sky's sheen at a low angle, in which its courses show. The pavers were matt (roughness
  0.62, half of the sky mirrored): now honed (0.44, 0.85), the steps with them. Nothing lights the deck from above: the
  roof is lit low, and it is the lines of light that draw it.
- **The lines of light are the brightest thing on the roof**: warm white under every step's nosing and along the glass's
  foot, each with its light on the stone beside it. They were there, their light on the deck too faint to see on a
  stone this dark: the level's baked light is eight times what it was (`bake_gain`), the lines themselves brighter.
- **CLOUD HAMMOCK is lit from beneath**, amber, the net and whoever lies in it dark over a glowing bed: a line of light
  along the inside of each long kerb (`lamp_under`) and its light on the lawn.
- **The glass is nearly invisible, and is drawn by its top edge.** A thin bright line along the top, faint joints, the
  sky in the pane: the cap is brighter and mirrors all of the sky, the pane a little more of it.
- **The city under it** has its air (docs/NIGHT.md, "The air between").

Photographs (Wikimedia Commons; looked at, set beside the stills, nothing taken from them into the model):
Wei-Te Wong, 21 December 2019, CC BY-SA 2.0: `Shibuya Sky (49287086252).jpg` (west-south-west, 18 minutes after
sunset: Cerulean Tower, Route 246 in amber, the haze), `(49287081607)` (north: Yoyogi Park and Shinjuku),
`(49287094497)` (south), `(49286403613)` (the heliport at dusk), `(49287104532)` (GEO COMPASS). Dick Thomas Johnson,
CC BY 2.0: `Shibuya Scramble Square SHIBUYA SKY (53002565398).jpg` (23 February 2023, 30 minutes after sunset: the lit
hammock, the deck, the glass), `(53002565413)` (the steps' lines of light), `(53443766384)` (2 December 2023: SKY
EDGE's glass, its reflections and the glow at its foot), `(53443585538)` (east, 6 minutes after sunset). Read only, all
rights reserved: Impress Watch (docs/news/1203947), nippon.com (gu900265), Time Out Tokyo.

Where it still falls short. The heliport and GEO COMPASS, and the glass's reflections, are the next section's (issue
137). CROSSING LIGHT's lamps stand
along the glass on plinths; the photographs show moving heads under clear domes in a trench. The photographs are of
December and February, not October. Seen on a software renderer only.

### The heliport, GEO COMPASS and the glass (issue 137)

`docs/images/sky/stage-137.jpg`: from above and over GEO COMPASS at 14:00, 17:31 and 19:30, and the east glass at
19:30, main beside this.

- **The heliport** is what the photographs show: artificial turf in one mid-green (its pile a pixel's grain in its colour
  and nothing larger; no relief in the normal map, which was 1.4 MB of noise), every mark yellow laid into the turf: the
  ring and the H (7 m), the square boundary a metre in, doubled on the side away from the compass, a diagonal at each
  corner, two arrows toward the compass, MAX 5t. Matt (0.94 in its roughness map), a quarter of the sky in it.
- **GEO COMPASS** is no longer the pad: a plinth 6.4 m square at the pad's edge at the head of the steps toward Yoyogi
  Park and Shinjuku (`compass_side`: the side that looks most nearly north-north-west), pale stone slabs laid radially
  and edged in timber, a dark metal star with a long point to each wind, a metal ring 0.4 m wide with N, E, S and W and
  the far places cut in it, each as near its true bearing as the ring has room (a tick at the bearing itself), round a
  world map as it lies from the roof (azimuthal equidistant: a place's bearing on the map is its bearing from here),
  land over a pale sea with a ring every 5,000 km, under a polished cover. It is drawn in the pad's top, flush with the
  turf; the photographs have it a step up, which the next pass on the roof's terraces can give it.
- **The glass mirrors the roof and the city.** A level can carry a reflection probe (`city.json` `game.hero[].probe`,
  `web/game/hero.js` `probeOf`, `probe`): a cube of the scene taken from one place in it with the glass left out,
  256 on a side on a desktop (3 MB in half floats), 64 on a phone (0.2 MB), when the level is first shown and again
  when the night has moved on by a twelfth (a phone's by a quarter), never more than once in three seconds: six draws
  of the scene now and then, never every frame. SKY STAGE's is 18 m over the pad, high enough that the helicopter on it
  is only in the cube's lowest face. The glass takes it as its environment, and is drawn premultiplied so that what
  it mirrors goes over the pane at full strength (held to 0.7) instead of at the pane's opacity, a fifth. At night the
  far towers' lights and the sky are in the pane over the city behind it.
  **The cube is of the place, not of who is in it** (issue 203). Whoever moves is left out of it: people with what
  they carry, the cars, the guide (`people.js` `uncovered`, the list the rain's cover map leaves out). It is one
  picture kept for the beat, so someone caught in it would stand in the glass after they had walked away; and a cube's
  cameras are not the screen's. three.js gives a `CubeCamera` a field of view of -90, so `projectionMatrix[1][1]` is -1
  in it, and the guide's whiskers, which work their width in pixels from that term (`companion.js` `thin`), came out
  with a negative width: each was thrown a million times its offset from its axis, with a negative alpha, and lay
  over 29 to 42% of the cube's sky at the half float's ceiling (65504). The sky-light map three.js makes of the cube
  was garbage, the glass mirrored it (black on a Mac's GPU, a bright noise on Mesa's), and the lens's blur and bloom
  carried it over whoever stood at the glass: the man at the east glass had a black mask for a face. It was seen only
  after a play from the title, because only then is the guide on the roof before the cube is taken. `?probe=all`
  draws the cube with them in it, to set beside. A shader that reads the projection for a size in pixels takes its
  absolute value (`weather.js`'s rain floors its width, so it was never thrown).

Where it still falls short: one place's picture cannot show whoever stands at the glass, nor the roof as seen from
where you are; the probe is low-resolution, and a far tower's red light reads as a soft blot in it. The deck is still
the dark pavers, not the wood-look boards and stepped terraces round the heliport that the photographs show, and the
heliport's sides are still dark panels rather than those terraces; CROSSING LIGHT's lamps are still on plinths. Seen
on a software renderer only: not on a real GPU, Safari or iOS, where the probe's cost and the turf's look at dusk have
not been measured.

## Scramble Square's curtain wall (Shibuya)

The owner's ask (November 2026): the building the story climbs should be the real one. The city drew Shibuya Scramble
Square as every tower is drawn: PLATEAU's 227 m on OpenStreetMap's footprint, the generic curtain wall in a grey-blue.
What the research found (sources below):

- **Massing.** GL+229.7 m, 47 floors over 7 below and two on the roof (Nikken Sekkei; Komaihaltec's report). Shops
  B2 to 14F (12F and 13F restaurants), SHIBUYA SKY's counter on 14F, SHIBUYA QWS on 15F, the sky lobby on 17F, offices
  17F to 45F, SKY GALLERY on 45F and 46F, SKY STAGE on the roof. Floor to floor, from the escalators' rises
  (Elevator Journal 28): 1F to 2F 7.7 m, 2F to 3F 5.6, 3F to 4F 6.0, then 5.0 to 5.7 to 14F (14F about 71 m over 1F),
  17F about 84 m, the offices about 4.55 m. A standard office floor 2,815 m², ceilings 2.9 m (CASBEE). The footprint is
  OpenStreetMap's (way 617560918), about 60 by 68 m, its long sides NNW-SSE.
- **The skin.** The tower by Nikken Sekkei, the lower part by Kengo Kuma & Associates (Shinkenchiku 2019-12). Low-E
  panes over 4 m tall, a white ceramic frit printed on their outer face that thins toward the corners, mullions that
  shift with the cut-and-expanded form (KKAA, designboom, gooood); in the photographs a blue-green glass whose joints
  step across each face in diagonals, every pane giving back the sky in its own tone.
- **The base.** The official floor plans show the north edge changing floor by floor (1F straight with a shallow kink,
  3F curved round the Ginza line's concourse, 4F an undulating S-curve reaching further north over the Urban Core); in
  the photographs from the crossing and from Hikarie the north face is carved below 15F by a concave glass sweep either
  side of the 550 m² LED screen that faces the crossing (Panasonic). No elevation or dimension of it is published.

**What was built** (`cities/shibuya/hero_scramblesq.py`, `python blender/build_hero.py --city shibuya --level
scramblesq`): a skin 6 cm outside the city's walls of the tower, from the street to the roof's deck, 62 triangles in one
material (`win_scrsq`: hero.js win*, the glass mirroring the sky) on a tile drawn here, 12 m across and eight office
storeys high: each 1.5 m pane its own tone within a few percent and its own small tilt in the normal map (the tilt is
the cause of the tone), the mullions as ribs, every second heavier, the joints stepping 0.75 m at each floor, the
spandrel recessed and fritted, the frit thinning up each pane. The floors under 17F take the same tile at their real
storeys. The tower's wing outside its ring (PLATEAU's slab on the west, over the crossing, from the street to 218 m)
takes the same skin, its faces against the tower left out: drawn as the city's generic wall, it was the face the
crossing and the flight see, dark among lit floors. Fetched anywhere in the story's streets (load_m 900): 0.04 MB, the
tile's colour, normal and roughness pictures (the colour alone on a phone, at a quarter). The ground floor round SKY's
lobby is left to the lobby's own level.

### Its floors after dark

The owner's ask (November 2026, from a phone's still of the flight): the tower read as a dark block among lit ones; each
storey should have a real interior's light, as the city's other buildings do. On seeing the first passes: the rooms
should be plain, not busy, and the tower's light one family, not cool offices over warm shop floors. Before, the tile
carried an emissive picture of lit bays, eight storeys of it repeated up the tower, flat and without depth; on a phone it
did not show at all.

Now the page draws the storeys (`web/interior.js` offices, called by `web/game/hero.js` for a win* material whose level
has `offices` in game.json; `hero_scramblesq.py` offices() writes it). Each storey is a room the eye's ray is traced
into, as the city's own windows are (`buildings.js`, interior mapping: Joost van Dongen, "Interior Mapping", CGI 2008;
the same idea as Unreal's InteriorCubemap and the cities of recent open-world games, which draw a room behind a pane
without a model of it; ideas only, no code taken). A storey is open along the facade, so a ray through one pane can end
deeper in the next. Every storey is the same plain room: an evenly lit floor, a white ceiling with unbroken rows of
line luminaires along the glass (3.2 m apart in the offices, the system ceilings of Japanese offices; 2.4 m in the
halls), the core's wall at the back (15 m in), and the plenum over the ceiling dark. The shops to 11F and SKY's counter
on 14F, the restaurants on 12F and 13F, the sky lobby on 17F and SKY GALLERY on 45F and 46F differ only in their height
and depth, the tone of their floor and how bright they are (shops a little brighter, the restaurants lower, the gallery
dim for the view out); the plant over it is dark.

What was tried and taken out, and why (the AAA read of a hero tower at night: one silhouette with one light, its storeys
told apart by value and rhythm, never by hue; colour and detail are kept for the street, the signs and the screens):

- desks, monitors, chairs, partitions and doors: through the glass, at the distances the story sees the tower from,
  they read as clutter;
- warm shop and restaurant floors (3000 K and 2700 K under 4500 K offices): two buildings stacked, not one;
- lighting zones along a floor, a dark zone beside a lit one: seen into the room at a slant the edge read as a cut, and
  softened, as a smudge. A storey is lit whole or dark;
- the shops' downlights in a grid and the restaurants' pendants: from outside, a field of bright dots; and blinds
  lowered here and there: pale patches. Every storey has the same unbroken lines of light instead;
- the rows of light deep in a room at a graze, filtered by a guess at their footprint: they broke into dots. They are
  filtered over the pixel's own neighbours (`fwidth` of where the ray ends) and settle into an even glow.

So: the rooms plain and of one family. The office storeys are lit by the city's own rule for an office tower's
windows (`buildings.js`), not a storey at a time: lit a storey whole in one even cool white, nine in ten of them lit at
the blue hour, the tower read as a grey ribbed column among lit ones, as if dark (the owner, 27 November 2026: "at least
as the other buildings are"). Now each office floor is lit in runs of 6 m (four panes, cut at the panes' mullions, where
the glass is), the floors mostly lit or dark together with some runs apart, an odd pane dark, each run at its own
brightness (most at office light, a few bright) under cool white or, one in four, a warmer white, as the city's towers
are; what is lit is settled at the glass, not where the ray ends in the room. The other floors are lit a storey whole by
their hours, as the city's shop floors are. Offices empty through the evening as the city's do (buildings.js occupancy,
the tower a little busier: `busy` 1.15); shops until 21:00, the restaurants
until 23:00, the gallery until 22:30, the sky lobby until midnight. The glass in front is the tile's own, drawn again in the same
places: no light through the spandrel or a mullion (stepping along at each storey as the tile steps them), less through
the frit and a haze of the room's light on it. Farther off the room settles to its mean, and where a storey is under a
pixel or two its light to the share lit, so a far tower keeps its tone and does not sparkle. The same shader on every
tier.

**Its base (issue 66)** is in the next section.

Sources: nikken.co.jp (Shibuya Scramble Square, first phase), kkaa.co.jp (the project page), data.shinkenchiku.online
(SK 2019-12), designboom 2021-05-04, gooood.cn, komaihaltec.co.jp (vol10_2-2.pdf), ibecs.or.jp (CASBEE
RE_DAIWA-F-00241), n-elekyo.or.jp (Elevator Journal 28), panasonic.biz (Shibuya SS Vision), the official floor guide's
1F to 4F plans (shibuya-scramble-square.com/floorguide/, all rights reserved: looked at). Photographs (Wikimedia
Commons, looked at, none reproduced): SHIBUYA SCRAMBLE SQUARE East Tower, 2023-05 (Sakura Torch, CC BY-SA 4.0);
Shibuya Station 191129a (江戸村のとくぞう, CC BY-SA 4.0); Shibuya Scramble Square, seen from Hikarie, 2025-03 (Syced,
CC0); Hikarie and Shibuya scramble square buildings, 2025-06 (Nesnad, CC BY 4.0); Shibuya Scramble Square building,
taken from Shibuya Stream, 2022-06 (Syced, CC0); Shibuya Scramble Square Level 1 Entrance, 2019-12 (Wpcpey, CC BY 4.0);
Shibuya Scramble Square 191101a1 (江戸村のとくぞう, CC BY-SA 4.0).

## Scramble Square's base: the skirts, the screen and the overhang (issue 66)

The city stood the tower straight down to the street. The real north face, the one the crossing, Miyamasuzaka-shita and
Hikarie look at, is straight from the roof to 15F and below it carries the Urban Core's "くぼみ": a stepped void seen from
the plaza over the Ginza line, behind two glass skirts that flare out of the face as they come down, with the screen
between them and the floors 2F to 4F carried out over the forecourt in front of SKY's street lift.

**What the research found** (November 2026). No elevation, section or dimension of the base is published online. The
2013 urban-plan drawings (都市再生特別地区 渋谷駅街区: 計画図, 壁面の位置) are not online; Shibuya City's urban-planning section
shows them only at the ward office. The 2012-13 environmental assessment is no longer online either (the developer
asked for its web publication to end). What there is:

- Shibuya City's design council summary for the east building (渋谷駅中心地区デザイン会議, "東口アーバン・コア"): the recess
  was carved so that the Urban Core is seen from the plaza over the Ginza line, "a stepped void cut from underground to
  the upper floors, with stacked soffits"; its renders show a skirt sweeping from the Skyway deck at 4F up to the corner
  at about 15F, and a lower glass lobe at the other end. Its corners are to differ, the north-west one, toward Hachiko,
  "large and distinctive".
- Tokyo's environmental assessment change notice of July 2025 (変更届, 渋谷駅街区開発事業): ground level T.P.+15.5 m, the
  east building GL+230 m (約), a 1:2000 site plan and an east-west section (schematic: no recess drawn); Shibuya City's
  district page: the height limits (GL+230, 80, 65 and 35 m).
- Elevator Journal 28: the escalators' rises, so the storeys over 1F: 2F 7.7 m, 3F 13.3, 4F 19.3, 5F 25.0, 6F 30.0,
  7F 35.0, 8F 40.0, 9F 45.0, 10F 50.5, 11F 55.5, 12F 60.5, 13F 65.9, 14F 71.3, 15F 76.5, 17F 84.0.
- The screen: Shibuya Scramble Square Vision (Panasonic LS Engineering, August 2019): LEDs behind the windows, the
  mullions' width of pixels skipped so the picture is not stretched, 16 mm pitch, about 550 m2, "irregular"; Tokyu OOH's
  sheet gives 552.6 m2 in a box 40.05 by 25.24 m. The box was entered in city.py as 25.24 wide and 40.05 high; the
  photographs show it wider than high, so it is 40.05 wide.
- KKAA and secondary sources: the lower volume "carved out at the Urban Core", an organic curtain wall carrying
  aluminium fins 250, 400 and 550 mm deep, graded across it.

**How it was measured.** The face is 59.3 m from the west slab's north-west corner (PLATEAU's slab over the crossing,
whose north edge and the tower's are one straight line) to the tower's north-east corner, on OpenStreetMap's footprint.
The edges were read off a near-frontal photograph from the north ("Shibuya Scramble Square-1", 2019-01, the north face
bare before the screen went in), where the skirt stands on the right, the west (a first reading put it on the left, and
the stills from Miyamasuzaka-shita beside "Shibuya Station 191129a" showed the mirror image): the skirt's top at 15F and its big terrace at 4F give the storey scale (eleven storeys
of 52 to 60 px between them), the face's width the scale across (595 px), so each edge point is a share of the width at
a counted storey. Then checked from Miyamasuzaka-shita ("Shibuya Station 191129a", 2019-11; "宮益坂下交差点 ...
IMG 0569", 2026-02, at night): the screen's top straight across about 44 m up, its foot hidden behind the Ginza line's
roof, its lower left cut by the tent and its right by the skirt; and against the screen's published box, which fits
between the skirt's edge at its top and the tent.

| Part | Measure | Uncertainty |
|---|---|---|
| North-west skirt | from 15F (76.5 m) down to 4F (19.3 m); its east edge on the face, measured from the north-east corner, at 53.5 m at 15F, 52.4 at 61 m, 46.8 at 43 m, 42.6 at 29 m, 38.7 at 4F (so 21 m in from the north-west corner at its foot) | +-1.5 m along, +-1 storey |
| Its flare | 6.5 m out of the face at the corner at 4F, growing as (depth below 15F)^1.6; it stops at the west face's line | +-2 m: the least certain number, seen edge-on in no photograph |
| North-east tent | 4F to a point at 38 m, its foot from the north-east corner to 17.7 m along, 4 m out at its ridge, over the Urban Core | +-2 m up, +-1.5 m out |
| Screen | 40.05 x 25.24 m box from 4F, its west side 47.3 m from the north-east corner; its outline (847 m2) the windows' between the tent and the skirt, stepping by storey; 552.6 m2 of it LEDs (the rest the windows' frames and the slabs) | the box published; the outline +-1 storey at each step |
| Overhang | 2F (7.7 m) to 4F, 6.5 m out from the north-east corner (the east face's line, past which SKY's hall and lift stand) to 17.4 m along, then on an S back to the face at 35 m; a slot of sky left to the Ginza line's station; kept clear of SKY's street hall, its canopy and the way to its doors (4.6 m either side of the hall's axis, from 6 m in front of its doors to past its shaft), since its edge ran through the lift's door point, where a walker is stood on the highest floor | +-2 m out |
| Forecourt ceiling | from 5.6 m over 1F at the shop fronts up to 7.35 m at the overhang's edge | read off the photograph at the entrance, +-0.5 m |

**What was built**:

- **The solids** (`cities/shibuya/scrsq_base.py`, run after `pipeline/lobby.py`, then `pipeline/pack.py`): the flares
  as new solids of the tower's building, three bands a storey from 4F to 15F and one for the overhang, each the outline
  at its band's top (so the glass drawn through the outlines stands outside it), all passages (an underside, no posts),
  half a metre clear of every other building's solid (the Ginza line's station, the station's concourse); every solid
  keeps its index, and running the pass again rewrites them in place. Only the overhang stands clear of SKY's street
  hall; the tent from 4F up stands over the hall's apron, its solid where its glass is. Issue 249: the tent's solids were
  cut by the hall as well, so its glass stood 3.5 m outside what the game holds 20 m over the apron, and with a band a
  storey high the narrowing skirt and tent left the glass at a band's foot up to 0.9 m outside it; a camera kept off the
  solids could stand behind the glass. With the tent whole and a band a third of a storey, `tools/nav_gaps.js` finds no
  gap along frame 4's lift ride, the Scramble's beats, SKY's roof, the hall and frame 5's flight. The tower's own solids are untouched: its roof
  is SHIBUYA SKY's deck, its curtain wall and rooms are built on them.
- **The glass** (`hero_scramblesq.py` `base_glass`): the north-west skirt and the north-east tent as smooth surfaces
  through their outlines, three rows a storey, in the tower's own glass (its offices traced behind it after dark, its
  joints running down the trumpet in diagonals as its girth grows), with aluminium fins along them, 250 mm deep at the
  skirt's edge to 550 mm at the corner; the skirt's side in the west face's plane; their undersides at 4F; the
  overhang's walls in the same skin. 3,600 triangles in all, 0.12 MB.
- **The screen** (city.py `CROSSING_SCREENS`, built by `pipeline/landmarks.py`): on the north face's line, its box as
  published, its parts the outline's rows (`scrsq_base.screen_parts`).
- **The forecourt's ceiling** (`hero_skylobby.py` `soffit`): under the overhang, long facets of mirror-polished steel
  0.34 m wide and 1.6 to 4.8 m long, laid at 32 degrees to the face, each tipped a few degrees about its long axis (the
  cause of each one's tone) in two finishes a shade apart, on a dark backing; a slot of blue-white light under one joint
  in seven (as the photograph at dusk, and the joints' lines in the planks under it); a fascia at the edge up to the
  overhang's underside. 1,000 triangles.

Stills: `tools/views/scrsq-base-66.json` (`tools/game_shot.js`): from Hachiko, Miyamasuzaka-shita, the deck to Hikarie,
the forecourt and under its ceiling, and the face from the north, at dusk and at night, on a desktop and a phone.

![The base from the north at dusk, from Miyamasuzaka-shita at night, from the deck to Hikarie, under the forecourt's ceiling at night, the forecourt, and Hachiko](images/shibuya/scrsq-base-66-desktop.jpg)

![The same on a phone (390 x 844)](images/shibuya/scrsq-base-66-phone.jpg)

### Why the base read as twisted, and what straightened it (November 2026)

The owner's still from the walk's helicopter, 64 m up at 17:53 on 10 October, of the NOVA advert on the north face: "why
does this building feel a bit distorted?" The building is Scramble Square (the screen is Shibuya Scramble Square Vision,
city.py `CROSSING_SCREENS`, whose programme carries the NOVA clip; the arched, ribbed roof in front is the Ginza line's
station over Meiji-dori; Hikarie carries no screen in the data). Taken apart, from first principles, against the
photograph from Miyamasuzaka-shita ("Shibuya Station 191129a", 江戸村のとくぞう, CC BY-SA 4.0, looked at, not reproduced),
in which every floor line runs level across the face and both skirts and the screen's sides run straight along the
tent's edge and the skirt's:

- **Two sets of floor lines crossing.** The skin's tile laid its storeys at an even 5.4 m up to 71.3 m, the rooms traced
  behind it after dark the same, while the skirts' slab edges, their rows and the screen stood on the real storeys (2F
  7.7 m, 3F 13.3, 4F 19.3 ...). The two drifted up to 2.6 m apart and met again: on the skirts the tile's white spandrels
  ran between the slab edges and crossed them, and the bands seemed to wave. Now the tile, the rooms (`web/interior.js`
  offices, `levels`) and the slabs share one list of storeys (`hero_scramblesq.LEVELS`, the escalators' rises; 16F half way
  to 17F, the offices' even 4.55 m from 17F), every skin quad cut at each storey so its v runs true.
- **Fins across the joints.** The skirts' fins stood at fixed shares of each row, so as the skirt widened downward they
  fanned out and slanted across the glass's joints, which are measured in metres from the corner. Now the fins stand at
  every pane's width from the corner, as the joints do, each ending where the skirt's edge comes in past it.
- **A sawtooth beside the screen.** The screen's outline was cut in whole storeys, each row its mean width: against the
  skirt's sweep and the tent's slope each storey left a wedge of glass on one side and ran under the skirt on the other.
  Now its parts are trapezoids whose sides run along the tent's foot and the skirt's edge (`scrsq_base.screen_parts`;
  `pipeline/screens.py` takes a part of six numbers as a trapezoid).

Checked and found sound: the face's frame (straight, its verticals plumb), the facets on the curves (14 a row on the
skirt), the screen's plane (0.43 to 0.45 m off its wall across all of it), its box within the face. The same mistakes
were looked for on the other landmarks with banded or curved fronts: SHIBUYA109's cylinder measures its texture by arc
and height, QFRONT's panels carry no texture, and the city's own walls keep their bands by height. Every screen's
placement is now measured by `tools/screen_fit.py`: the wall behind a wall screen across its width at its foot, middle and
top, and every leg of a roof screen on its roof. It found Rakuten Vision on an edge typed at 45 degrees, 0.8 to 1.4 m off
the mapped wall and askew to it (now on the wall's own edge, its published 10.24 m overhanging the mapped 8.6 m face by
0.84 m each end, on its frame), and the Toei Plaza's two Synchro7 faces hanging past the ends of their roof (their sizes
estimates: now 8.4 m each). Shibuya Ekimae Vision hung about 5 m past the north end of the Ekimae building's mapped roof
(issue 172). Its sizes are right: 21.6 x 12.144 m over a 21.6 x 4.176 m banner, one 16.32 m panel at 16 mm pitch (Tokyu's
release of 20 December 2018 and the TOKYU OOH media sheet of 17 March 2023), on the roof of the Shibuya Ekimae building
(Dogenzaka 2-3-1) "facing the Scramble crossing"; Shibuhachi Hit Vision (24.32 x 17.28 m) is on the Osoto building next to
it (2-3-2), and the two are one footprint in the open data (OSM way 60739635). The place was wrong: it was set 12.5 m north
along the 34 m east face, 21.6 m on the 17.6 m left of it beside HIT's screen. It now faces the crossing on the 15.7 m face
that cuts the corner, 2 m back on the roof (`back`, pipeline/screens.py), its ends past that face's on legs over the roof
behind them; every leg stands on the roof.

Stills: `tools/views/nova-tower.json` (`tools/game_shot.js`): from the helicopter's height north of the face and from
Miyamasuzaka-shita, at 17:53 and 21:00 on 10 October, on a desktop and a phone.

**Where it still falls short**: the skirts' depth and the tent are measured from photographs, not drawn from plans
(above); the skirt's lowest band, 4F to 5F, is clipped where the station's concourse blocks stand by the north-west
corner (its glass is drawn whole, through their roofs); the overhang and its ceiling stop short of SKY's hall, which in
the photographs stands under them; the Urban Core's stepped void behind the glass (the stacked floors seen through it) is the offices'
traced rooms, not the void; the Skyway's deck at 4F along the face, and the Ginza line's station in front (a white box
with glass bands under an M-shaped roof, drawn with the city's generic office wall; issue 66's comment) are not
modelled here; it has been seen on a software renderer only.

Sources (looked at, none reproduced, no texture taken): files.city.shibuya.tokyo.jp (渋谷駅中心地区デザイン会議 協議内容,
the east building: municipal publication, the developers' copyright); kankyo.metro.tokyo.lg.jp and
assess-toshokohyo.metro.tokyo.lg.jp (環境影響評価 変更届, 渋谷駅街区開発事業, 2025-07: public filing, for viewing);
city.shibuya.tokyo.jp (都市再生特別地区 概要); n-elekyo.or.jp (Elevator Journal 28); www2.panasonic.biz (Shibuya SS Vision,
the works page and its PDF); w0w.co.jp (the screen's opening programme, 2020); shibuya-scramble-square.com (the 2014
construction release); ja.wikipedia.org (渋谷スクランブルスクエア, CC BY-SA). Photographs (Wikimedia Commons, compared,
none reproduced): Shibuya Scramble Square-1, 2019-01-26 (江戸村のとくぞう, CC BY-SA 4.0); Shibuya Station 191129a,
2019-11-29 (江戸村のとくぞう, CC BY-SA 4.0); 宮益坂下交差点 2026年2月19日の渋谷 202602191904 IMG 0569 (ウィ貴公子, CC BY-SA
4.0); SHIBUYA SCRAMBLE SQUARE East Tower, 2023-05-05 (Sakura Torch, CC BY-SA 4.0); Shibuya Scramble Square 191101a,
2019-11-01 (江戸村のとくぞう, CC BY-SA 4.0); Hikarie and Shibuya scramble square buildings 2025 June 15 (Nesnad, CC BY 4.0);
Shibuya Scramble Square, seen from Hikarie (23784), 2025-03-11 (Syced, CC0); Shibuya Scramble Square Level 1 Entrance
2019, 2019-12 (Wpcpey, CC BY 4.0); Shibuya scramble square from in front of Shibuya Station - Oct 28 2019 (Nesnad, CC BY
4.0); 渋谷スクランブル交差点 2026年11月5日の渋谷 202611051900 IMG 8322 (ウィ貴公子, CC BY-SA 4.0). Page:
https://commons.wikimedia.org/wiki/File: and the title.

## Only what the first frame sees (issue 358)

The levels by a map's spawn (Kamakura's first) apply issue 358's rule to detail: memory and shading go to
what the player can see, and the rest of the map pays nothing.

- **The level is the spawn's view, not a radius.** It is drawn from where the game opens: the road ahead, the
  walls and banks that face it, what stands in front of the horizon. Nothing behind the camera, behind a
  wall's face or past the first bend is modelled. Nissaka is 34,000 triangles and a 3.9 MB file.
- **Fine textures only there.** Seven 1K PBR sets and one 1K atlas exist only while the level is loaded
  (about 120 MB of GPU memory on a desktop with their mipmaps); on the low tier their normal and roughness
  maps are dropped and the colour halved (about 11 MB), and all of it is freed 520 m away (`hero.js`).
- **Light is distilled offline.** The street lights' pools on the road are in the vertices (`hero_kit.bake`):
  no light is added to the frame for them.
- **One surface, not layers.** The asphalt of the hill road and the lanes that meet it is one mesh on a 1 m
  grid cut to the roads' outline (`hero_open.Parts.cover`), so the terrain cannot show through it and no
  pixel of road is shaded twice; markings and patches are the only overdraw.
  It is draped on the ground the game draws (`hero_open.Ground`: game.json's 5 m terrain on each cell's two
  triangles, as `web/game/nav.js` reads it), not on the viewer's 10 m grid, which lies up to 0.3 m off it on
  this slope: enough for the hill to come through the road at the start. `tools/top_probe.js <city>
  "x,y;x,y"` names what lies on top at a point of the running game.
- **Measured.** `tools/mem_check.js kamakura` (an iPhone emulated, low tier) peaks at 379 MB of GPU memory
  with the level loaded, under the 700 MB budget.

## Research: how the games build a street like this, and what runs in a browser

Learned from, never copied (no look, asset or layout of theirs is used):

| Work | What it does at street level | Adopted here |
|---|---|---|
| A Tokyo crime-saga series' fictional red-light district | Kabukicho itself, reduced to a few blocks; reusable pieces built round the multi-tenant *zakkyo* building, one tenant a floor; an engine made "for a nighttime mecca", its lighting set per time of day after measuring Kabukicho's lamps (interviews with its developers, 80.lv and Automaton) | A front made of the same few parts (shop front, floors, stack) varied per building; a small, dense level rather than a large thin one; light set by the hour |
| A supernatural action game set in Shibuya (UE 4.27) | City blocks as level units with merged materials and batch-built LODs; landmarks by hand; rain's wetness as global material parameters; ray-traced reflections, with screen-space ones smearing on wet streets ([4Gamer, CEDEC 2022](https://www.4gamer.net/games/514/G051472/20220607065/), a developer interview on Unreal Engine's site) | One model per level, merged by material (40 draw calls for the street); wetness from the weather's global state (`weather.js`); planar rather than screen-space reflection for a flat street (`mirror.js`) |
| A futuristic open-world role-playing game | Buildings and adverts placed by hand; decals over low texture density; props of known size to set the scale; colours grouped so the eye can rest (an interview on how its city was built almost entirely by hand, 80.lv) | Stains, manholes and grates as decals over the paving; vending machines, crates, bicycles and cones at their real sizes; the signs' colours by trade, not at random |
| A superhero open world in New York and its sequel | Buildings from shared kits; windows widely thought to be interior-mapped in the first, real interiors ray-traced in the second ([GDC](https://gdcvault.com/play/1026495), [Game Developer](https://gamedeveloper.com/programming/interior-mapping-rendering-real-rooms-without-geometry)) | Windows show rooms (a drawn room per window from a set of 16, lit or dark); parallax interior mapping is now shared in `web/interior.js` |
| UE5 *City Sample* (Epic) | Shape-grammar buildings from modular kits (corner, wall, entrance modules), street decals and props as meshes, light from sun, sky and emissive surfaces ([Epic](https://dev.epicgames.com/documentation/unreal-engine/city-sample-project-unreal-engine-demonstration)) | The front as a grammar (street floor, floors, parapet, stack); emissive surfaces as the night's light, baked |

In a browser (three.js r186, `WebGLRenderer`):

| Technique | Licence | Here |
|---|---|---|
| Baked light: three.js `lightMap`, or bakers such as pmndrs/react-three-lightmap | MIT | Baked offline into vertex attributes instead: no second UV set or texture, and smooth for light that changes over metres |
| CC0 PBR textures: ambientCG, Poly Haven | CC0 1.0 | Adopted (ambientCG, 1K, WebP) |
| `KTX2Loader` with Basis Universal (GPU-compressed textures) | MIT, Apache-2.0 | Not yet: the transcoder and an encoder are not in the repository; halving on the low tier stands in. The first thing to add for phones' memory |
| Interior mapping (van Dongen 2008; mohsenheydari/three-interior-mapping, three-fenestra) | technique free; MIT | Built, shared: `web/interior.js` (the Marunouchi section below) |
| `DecalGeometry` | MIT | Not needed: the level's decals lie on its own flat paving |
| `Reflector`-style planar reflection | MIT | Already the game's (`mirror.js`); the level's paving takes it |
| `SSRPass`, SSR/SSGI nodes | MIT | Not adopted: desktop-only, or WebGPU-only |
| `UnrealBloomPass` | MIT | The game's own bloom: the lit signs bloom at night |
| `LightProbe` | MIT | Not needed: the bake carries the street's own light |

## A landmark modelled finely: what it takes from the shared code

A landmark built as the map's landmark meshes (`pipeline/landmarks.py`) rather than as a streamed street on
the kit above takes the shared PBR surfaces (`web/pbr.js`) and rooms behind its glass (`web/interior.js`),
which the kit's `win*` materials can take too.

### What AAA cities do, and what was taken

None of the studios below published assets that can be used. What was taken from them is the way
they build a city, not how their cities look.

- **A Tokyo crime-saga series (its red-light district).** One small district built at very high density, every
  frontage its own. Taken: the level's scope. One room is finished to the bar; the rest of the
  map is left as the open-data model.
- **A superhero open world's sequel.** Modular building kits, and fake interiors behind windows
  drawn with cubemaps.
  - Taken: the facade as a kit. One bay, opening and storey grammar is applied to the measured
    outline, so the station follows OpenStreetMap/PLATEAU's footprint instead of a hand layout.
  - Interior mapping is already in `web/buildings.js` for the generic buildings. The station's
    windows are real openings: a 0.45 m deep reveal, a sash and glass, with a share lit after dark,
    and behind the glass a room drawn by interior mapping (`web/interior.js`, below).
- **UE5 City Sample (Epic's city demo).** Rule-built buildings from kits, with detail by LOD.
  Taken: detail by tier. The finest meshes (sashes, reveals, kerbs) carry `detail` and are not
  drawn on the low tier.
- **A futuristic open-world role-playing game, a supernatural action game set in Shibuya.** Layered materials, grime at the foot of walls, wet streets
  that reflect. Taken:
  - weathering at the foot of each wall in the PBR shader (`grime_m`);
  - the wet-street mirror already in `web/mirror.js`, which the plaza's paving takes because it
    is `street_lit` paving.
- **A large city sandbox game.** Hand-made LOD chains, decals and props. Taken: street furniture as instanced props,
  one draw call per part (`landmarks.json` `props`).

In the browser:

- **PBR textures.** three.js `MeshStandardMaterial` with colour, normal and roughness maps from
  Poly Haven (CC0; ambientCG is also CC0 and is the next source), shipped as WebP.
- **KTX2/Basis.** Not adopted yet: there is no encoder in the pipeline. WebP keeps the downloads
  small (1.8 MB for every set at both sizes). The GPU cost is bounded by size per tier: 512 px and
  no roughness map on phones. KTX2 would cut that GPU memory by about 4–8×; it is the next step if
  phones need it.
- **SSR, GTAO, light probes.** The game already has contact shadows (`web/game/ao.js`), the wet
  mirror and an environment from its sky. Nothing new was added.

### The shared PBR surfaces (`web/pbr.js`)

A landmark material names a set, and the textures are repeated every `tile_m` metres of the
mesh's texture coordinates:

```json
"pbr": {"set": "brick", "tile_m": [1.4, 1.4], "vary": 0.2, "grime_m": 1.6, "grime_z": 3.2, "normal": 1}
```

- **Sets.** `web/assets/pbr/`, fetched and sized by `python pipeline/fetch_pbr.py`. Sources and
  licence are in `web/assets/pbr/LICENSE-PolyHaven.txt`.

  | Set | Poly Haven texture |
  |---|---|
  | `brick` | `red_brick` |
  | `granite_paving` | `granite_tile` |
  | `slate` | `roof_slates_03` |
  | `stucco` | `plastered_wall_04` |
  | `concrete_pavers` | `concrete_pavers_02` |

  To add a set, add it to `SETS` and run the script.
- **Colour and roughness.** The maps are divided by their set's mean (`sets.json`), so a material
  still averages to its own `color` and `roughness`. A city tunes a surface by its colour, and the
  mesh reads the same before its maps arrive.
- **Breaking the repeat.**
  - `vary` adds a slow variation of tone, taken from the world position.
  - `grime_m` darkens and roughens the foot of a wall, `grime_m` metres up from `grime_z`.
- **By tier.** High and medium load 1024 px colour, normal and roughness maps. The low tier loads
  512 px colour and normal maps only. Meshes marked `detail` (`meshkit.Mesh.detail`) are not drawn
  on the low tier.

### Rooms behind the glass (`web/interior.js`)

A landmark material with `"interior": {"room_m": [w, h, d], "win_m": [w, h]}` draws a box room behind
its glass: a ray from the eye through the pane meets the back wall, the floor, the ceiling or a side
wall. The glass's texture coordinates are metres from the opening's left jamb and sill. By day the room
is dim; after dark it takes the material's floodlit glow as its lamps, brightest under the ceiling's
light. Each room's walls are a shade of their own, some with a cabinet or a picture. Where a window
is a pixel or two the room fades to its mean colour.

### Floodlighting from below (`web/world.js` `floodFrom`)

`"flood": [from_m, to_m, roof, top, cone_m]` lights a material from the foot of its walls. The fifth
value, `cone_m`, stands a fitting every `cone_m` metres along the wall's foot, and each throws a cone
of light up the wall: bright over the fitting, widening and evening out as it rises. This is the
scalloped light a floodlit facade shows in night photographs. The station's brick and stone take one
at every 3.6 m bay.

While this was built, the floodlit copy of every landmark material was found to have lost its
shader: its `onBeforeCompile` had ended up inside a comment. So since 8 November, every city's
floodlit landmarks had lost their pattern and their fall-off after dark. It is code again.

### The Akita who leads the player

The guide has two upright ears above a broad skull. Each ear has a wide root, a rounded tip
leaning slightly outward, a pale rim and a darker recessed opening. Their silhouette follows
the front-facing portrait supplied for the guide. He has a short muzzle, compact toes,
a cream bib and a layer of tapered guard hairs.
The coat follows the jaw down the cheeks, lies back along the saddle and turns around the tail.
The relative coat lengths and the cream markings follow the
[Japanese Akita breed standard](https://www.wuac.info/akita/standard/index.email.shtml).
The pale muzzle and orbital markings follow the surface around the head. The neck reaches forward at rest.
The [Akita preservation society's description](https://akitainunosato.jp/publics/index/27/)
informs the broad forehead, shallow central furrow, full cheeks and straight nasal bridge.
The [Japanese Akitainu Club's illustrated guide](https://akita-inu.com/wp-content/uploads/securepdfs/2022/08/JACA-AKC-General-Guide-Electronic.pdf)
shows the muzzle at about two fifths of the head length. These references inform the sculpt; no images are
shipped from them.
The standing silhouette was compared with [Dog - Akita Inu](https://www.cgtrader.com/3d-models/animal/mammal/dog-akita-inu), a commercial visual reference. No assets from the pack are used.
The hair roots share the skin's bone weights. Each lock carries a cutout of fine strands above
a tiled undercoat with directional relief. Both textures are generated at build time.
The corneas and lid creases are sculpted into the same surface so the skin turns as one.
The eyes and nose use a lower roughness than the surrounding coat.

**The head, measured again and set beside photographs (20 November 2026).** In review the forehead looked
pressed in, and the owner asked for the head to match photographs of the breed from the front and the side.

*What was wrong, measured.* Sampling the sculpt's distance field across the head: above the eyes the brows stood
16 to 20 mm higher than the middle of the forehead, a trough some 9 cm wide running back from the stop (the roof
that shapes the stop was lifted at the sides across the whole forehead), and between the eyes they still stood
15 to 16 mm above it, two ridges with a dark trough between them that read from the front as a hollow. And the
skull's front, the cheeks and the brows reached so far forward that the eyes sat on a flat face some 4 cm in front
of the stop, on the muzzle: from the side the muzzle looked short and the head like a seal's.

*What the breed is.* The [Japanese Akitainu Club's page of standards](https://akita-inu.com/?p=333) (it carries
the AKC's Japanese Akitainu standard and the Akitainu Hozonkai's): "the forehead is broad and flat, preferably
with a distinct furrow extending from the stop to the top of the skull"; a moderate stop; a head that is "a
slightly rounded octagon" from the front; the muzzle 40 percent of the head's length; the eyes deep-set,
almond-shaped (the Hozonkai: somewhat triangular), relatively small, raised at the outer corners, with black
rims; the ears small, thick, triangular, wide-set and tilted forward, "at a 75 to 90 degree angle to a line drawn
along the bridge of the muzzle". Three photographs on Wikimedia Commons were the models for the views, all
red Japanese Akitas: a head from the front, [Akita Tête](https://commons.wikimedia.org/wiki/File:Akita_T%C3%AAte.jpg)
(Azurfrog, CC BY 4.0); one standing in profile, [Japanese Akita red 2](https://commons.wikimedia.org/wiki/File:Japanese_Akita_red_2.jpg),
and one at three-quarters, [Japaneseakita-red](https://commons.wikimedia.org/wiki/File:Japaneseakita-red.jpg)
(both Canarian, CC BY-SA 4.0). They are looked at, not shipped: `tools/head_shot.js` films the model from the
angles they were taken from, with a long lens, and with `REFS=` a folder holding them as `front.jpg`,
`profile.jpg` and `three.jpg` sets each still beside its photograph (`HIDE=` leaves meshes out, to tell what a
mark in a still is made of).

*What changed* (`blender/build_dog.py`). The forehead is flat across and falls gently forward, with a 2 mm furrow
from the stop to the crown; between the eyes the brows stand 2 to 4 mm above the middle (`portrait_head`, the roof
in `face`). The skull's front and the cheeks are drawn back so that the eyes sit at the stop, and the brows sit over
the eyes rather than out past their corners (there they overhung the temple, and the skin beneath, facing down,
showed from a few metres as a black streak running back from each eye). The muzzle is sculpted short and drawn out
forward of the eyes by 1.45 (`sculpted()`, `built()`: the markings, the lips, the eyes' frame, the whiskers and where
the coat stops all go through it): from the eye to the nose it is now about the height of the ear above the eye, as
in the photograph in profile (it was 0.86 of it, and half the depth of the head at the eye), the muzzle 44 percent
of the head's length against the standard's 40, and the lower jaw is shallower and rises to the chin. The eyes are
almond to three-cornered, the lower lid nearly straight up to a raised outer corner, set some 2.5 mm back under a
slightly overhanging upper lid, a third of the head's width apart; the sculpt presses them in along each vertex's
own normal, with a thin black rim (it had been a quarter of the eye wide and read as black fur), in a ring of pale
fur, and on a wet material of their own (roughness 0.1) that holds a point of the sky (`orbit`, `sculpt_features`,
the material "Eyes"). The upper lips sit back under the nose, so that from the side the nose stands in front of
the muzzle, and the seam of the lips falls a little all the way back to the corner of the mouth (`MOUTH`), black its
whole length: it had turned up at its ends into a smile. The ears are longer, lean forward over the eyes and splay
out, so that from the front they carry on the lines of the cheeks (`EAR`, `ear_frame`). The cheeks are fuller, the
head widest below the eyes. The coat's markings follow the photographs: the red comes down the forehead to a point
between the eyes and wraps the outer corner of each eye and the temple; the whole muzzle is white, its bridge too;
the cheeks are white below a line from under the eye back to the angle of the jaw, and above it the side of the
head is red out to the ear; a pale patch sits over the inner half of each eye; the throat is white and the sides of
the neck red. The red is redder than the tan it was. The whiskers' dark keratin is set on their shader, since the
exporter of Blender 5.2.3 (the version the builds use) reads the shader rather than the viewport colour, and they
had come out white.

**The whiskers on a phone** (November 2026). A whisker is a tube 0.5 mm across at its root and 0.04 mm at its tip: at
the story's close shot a third of a pixel. A desktop's four samples a pixel caught it as a faint line; a phone draws
without multisampling, and a strand that narrow fell between the pixels' centres and came out as broken dark dots
round the muzzle (the owner, on an iPhone: "black dots round the cheeks"). `web/game/companion.js` `thin()` draws each
whisker at least a pixel wide and as faint as the share of that pixel it really covers (phone-wire anti-aliasing,
Emil Persson, 2011: the method, no code): each vertex's offset from the middle of its ring (its two nearest vertices,
found as the model loads) is stretched in the vertex shader after the skin has posed it, until the tube is 0.6 px
either side, and the fragment's alpha is the true width over the drawn one. A phone and a desktop now draw the same
faint lines (`tools/coat_shot.js FACE=1`, with `AA=1` for a desktop's samples).

## What a real GPU showed at each beat (issue 13, the M3's play of 23 November 2026)

A play of the whole episode on the owner's M3 (Metal, real time) found two things the software renderer's stills had
let pass. Each was reproduced here (llvmpipe, 1440 x 900 on the high tier and 390 x 844 on the phone's low tier, the
beats at the hours they are set) before it was changed. Stills: `docs/images/hero/issue-13-words.jpg`.

**The words over a lit sign.** The story's lines carry the story's night under them (`--halo`, the keys' and the goal's
radial shade, docs in `web/game/story.css`), but two had too little: a line said during a talk, which a phone puts at
the top of the screen, had a shade 0.62 deep at its middle and almost none at the ends of its words (an ellipse no
wider than the line), and it ran across a lit shop sign and MAGNET's; and the lift's prompt had no shade at all and lay
over the player's legs and the dog. Both now have the ground the keys have (0.84 at the middle, 0.74 two thirds out,
nothing at the edge, reaching past the last letter); by touch the prompt is a button and its pill is filled with the
night. On a phone a word said while the camera is taught ("In the frame · the planetarium's board") was set at a fixed
height over the teaching card and lay half under it when the card's step took three lines: the card's top is measured
(`story.js`, `--teach-up`) and the word set above it. And on a desktop the goal's corner shade, an ellipse 140% of its
box wide, was still at half strength where the box ends, so that its right and bottom edges were drawn on pale paving
(`2-find`): the box is wider than its words now and the shade comes to nothing inside it.

**The flat dark volumes.** Named with the still tool's ray probe (`PROBE=fx,fy tools/scramble_shot.js`, which now also
names a phone's meshes whose arrays were let go, by their bounds):

- behind Shun's talk (`2-said-go-talk-shun`), QFRONT's floor bands and fins (`x_fin`, `x_qf_panel`): flat lilac and navy;
- at the kerb by Center Gai, the gate's posts (`x_gate`): a navy column with nothing on it;
- at frame 3's Stop (`3-stop`), Shibuchika exit 8's pavilion beside the police box: its aluminium waist panels and
  frame (`x_panel`, `x_frame`) a near-black block, the glass above them navy.

One cause: the level's coated metals are drawn as bare metal (metalness 0.45 to 0.7 in `scramble.py`'s materials). A
metal has no colour of its own in a renderer, only what it mirrors, and the environment the game gives it is the sky
alone; at dusk and at night that is a dark blue, so every such face is the sky's colour, flat, and no lamp or sign
lights it (a metal takes no diffuse light). What they are in the street is paint: powder-coated or PVDF-finished
aluminium (the fins, the bands, the cladding panels, the window frames) and painted steel (the gate, the fences, the
railway's girders), and a paint is a dielectric with a colour of its own that the lamps and the shops' light fall on.
Tried in the page on four of them (metalness 0.25, the sky's share 0.5) the bands and fins came back to their grey at
dusk and at night.

What was changed (`cities/shibuya/scramble.py` `MATERIALS`, which the landmarks build, `pipeline/landmarks.py`; only
these eight materials differ in `landmarks.json`): a silver finish (`x_fin`, `x_qf_panel`, `x_panel`, `x_alu`) at
metalness 0.1, roughness 0.45 to 0.5; a painted colour (`x_frame` 0.05, `x_gate`, `x_fence`, `x_jr_steel`) at 0, 0.55 to
0.6. What stands at a walker's height (the gate's posts, the fences, an entrance's panels and frame) takes the street
lights (`lamp_lit`, world.js). A facade does not: tried on QFRONT's fins and bands, the street lights lit the tower to
its top as if floodlit, cream-white over the crossing, which no photograph of it at night shows. And the entrances'
stair wells, a black hole beside the police box at frame 3's Stop, are lit by their own tubes as the station's passage
is (`x_tile`, `x_tread`, `x_riser`: an emission in their own tone, in `LIT`). Stills at dusk and night, desktop and
phone, before and after: `docs/images/hero/issue-13-coated.jpg` (`tools/views/coated-13.json`). Compared with the
photographs this page already names (QFRONT from the crosswalk, 2025-02; Hachiko Square, 2020-04): the floor bands read
as the light silver they are there, the gate's posts as grey paint.
