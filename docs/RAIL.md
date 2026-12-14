# The railway at Shibuya

The lines the player sees in and round the hero level, built from Japan's real network. This doc holds what the
real railway is (with a source for every figure and the licence of every data set), what the map draws and runs of it,
and what is still to do. Facts read 8 December 2026. A figure no source confirmed says so; nothing here is guessed.

The facts the builders and the page read are data, not prose: `cities/shibuya/rail_lines.json` (each line's gauge,
power, operator, station number). `tools/rail_check.py`, one of `tools/check.sh`'s static checks, fails where
game.json's tracks, OpenStreetMap's ways or a builder disagree with it.

## The data and its licences

| Source | What it gives here | Licence and credit |
|---|---|---|
| **OpenStreetMap** (ways read 27 November 2026 into `cities/shibuya/rail_osm.json` by `pipeline/rail_osm.py`; the tags checked again 7 December 2026) | Every track's centre line (`railway=rail`, `usage=main`), `gauge`, `electrified` and `voltage`, `bridge`/`embankment`/`layer`, platforms (`railway=platform`, `ref`), stopping points (`railway=stop`). The courses the trains run on are these ways. | ODbL 1.0, "© OpenStreetMap contributors" (in the page's credits). The Yamanote's `railway:track_ref` still names the two side platforms used before January 2023: read the platform layout from the works, below, not from that tag. |
| **MLIT National Land Numerical Information, railways (N02)** (国土数値情報 鉄道データ; newest edition 2025, JGD2011 latitude and longitude) | Line and station centre lines with the operator and the line's name; no gauge, power, track count or height. Digitised from GSI's 1:25,000 maps, so metres off at the hero level's scale. Used as a cross-check of which line is which, not as geometry. | Open data under CC BY 4.0 since 2020 (MLIT's terms of 1 April 2020), commercial use allowed. Credit: 出典：国土交通省国土数値情報ダウンロードサイト, and say that it was edited. |
| **PLATEAU, Shibuya-ku** (2023 edition spec 4.1, and the 2025 edition spec 5.0) | No railway model in either (its `tran` is roads only); bridges at LOD2.1 and the underground mall. Whether the bridge set holds the rail viaducts is not yet checked. The buildings the map stands on are PLATEAU's (docs/BUILDINGS.md). | PLATEAU's site policy (PDL 1.0, compatible with CC BY 4.0): free, commercial use included, with a credit and a note of edits. |
| **The operators and the press** | Gauges, power, platforms, works, rolling stock: JR East press release 2020-02-18 (the Saikyo platform's move); Impress Travel Watch 1227270 (2019-12-28) and 1548092 (2023-11-18); 乗りものニュース 92628 (2020-01-03); 鉄道コム column 1526 (2026-03-29); 鉄道チャンネル 13022970 and 13003369; Railway Gazette (2019, 2020) and The Japan Times (2019-02-07) for the Ginza line's roof; Japanese Wikipedia (渋谷駅, 山手線, 京王井の頭線, 東京メトロ銀座線, E235系, E233系, 東京メトロ1000系, 京王1000系) for the operators' published tables. | Facts, not copied text or images. |

## The lines

| Line (station no.) | Gauge | Power | At Shibuya | Platform doors | Evening trains |
|---|---|---|---|---|---|
| JR Yamanote (JY20) | 1,067 mm | 1,500 V DC, overhead | One island platform, tracks 1 and 2, on the second floor over the Shibuya River's valley, since 9 January 2023 (up to 16 m wide); raised up to 22 cm in November 2023, about 93 cm planned in all | **None** (JR East's target: the end of FY2028; 鉄道コム, March 2026) | every 4 to 5 minutes each way (D-ATC; 90 km/h) |
| JR Saikyo (JA10) and Shonan-Shinjuku (JS19), on the Yamanote Freight Line's tracks | 1,067 mm | 1,500 V DC, overhead | An island, tracks 3 and 4, moved about 350 m north to stand beside the Yamanote's from 1 June 2020 | none known | not confirmed: the map runs one Saikyo train each way in ten minutes and a Shonan-Shinjuku in fifteen |
| Tokyo Metro Ginza (G01) | **1,435 mm** | **600 V DC, third rail** (no wires) | One island, two tracks, on the third floor over Meiji-dori under the M-shaped arches, since 3 January 2020 (moved about 130 m east; about 12 m wide; 45 arches at 2.5 m) | yes, by 2023 (type not confirmed) | every 4 minutes by day (evening not confirmed); 65 km/h |
| Keio Inokashira (IN01) | 1,067 mm | 1,500 V DC, overhead | A terminal of two tracks on Shibuya Mark City's second floor | yes (2018-19; the arrival side 2023) | 20 an hour (express and local each every 6 minutes) |
| Tokyu Den-en-toshi (DT01), Tokyo Metro Hanzomon (Z01) | 1,067 mm | 1,500 V DC | B3F, one island; only the entrances and vents show above ground | yes (2019) | — |
| Tokyu Toyoko (TY01), Tokyo Metro Fukutoshin (F16) | 1,067 mm | 1,500 V DC | B5F, two islands; only the entrances, vents and the Hikarie's signs show above ground | not confirmed | — |

Kilometre posts: the Yamanote's Shibuya is 7.2 km from Shinagawa (Ebisu 1.6 km away, Harajuku 1.2 km); the Ginza
line's 14.2 km from Asakusa.

**Track.** The Yamanote's station track is ballasted on its deck and girders (ballast was laid by the works trains in
November 2023, Impress 1548092). The rail profile (50N or 60 kg), the sleepers and their spacing are not confirmed;
the map lays concrete sleepers every 0.6 m. Platform height over the rail: JNR's 1958 rule was 1,100 mm for electric
trains and no national standard has replaced it; the map's is 1.1 m (`rail.py` DECK_M). Platform edges carry the
yellow dot blocks with the inner line (内方線付き点状ブロック) MLIT's guideline asks for.

**Overhead.** JR East's standard catenary is twin simple (two contact wires with their messengers and a feeder); which
the Yamanote has at Shibuya is not confirmed. The contact wire about 5.0 m over the rail; mast spacing not confirmed
(the map's are 46 m). The Yamanote signals by D-ATC in the cab, so few lineside signals stand; the freight tracks have
ATS-P beacons between the rails.

**Line colours** (no operator publishes hex values; these agree between OpenStreetMap's `colour` tags and Mini Tokyo
3D's data): Yamanote yellow-green (`#80C342` to `#B1CB39`; 黄緑6号 on the trains), Saikyo green (`#00B48D`), Ginza orange
`#FF9500`, Inokashira Keio blue (`#000088`), Hanzomon purple `#8F76D6`, Fukutoshin brown `#9C5E31`, Toyoko red
`#DA0442`, Den-en-toshi green `#20A288`.

## The rolling stock

Each modelled as this project's own build in `blender/build_railstock.py`, to the published dimensions; no maker's
drawing, artwork or logo is copied.

| Series (line) | Cars | Body | Livery | Lights |
|---|---|---|---|---|
| E235-0 (Yamanote) | 11 | 19.5 m (19.57 m end cars), 2,950 mm wide, 3,620 mm to the roof; four double doors a side | stainless; 黄緑6号 on the doors and the band over them, with a dot gradient, and on the face | LED head lamps |
| E233-7000 (Saikyo) | 10 | 20 m, 2,950 mm | stainless, a green band; green seats | — |
| E233-3000 (Shonan-Shinjuku) | 10 + 5 | 20 m, 2,950 mm | orange (黄かん色) over dark green | — |
| Tokyo Metro 1000 (Ginza) | 6 | 16 m, 2,550 mm wide, 3,465 mm high | aluminium, all lemon yellow, a red-lead roof, orange, white and dark blue accents | the first LED main head lamps in Japan, high on the face; a saloon of about 5,000 K LED light; brown brick-pattern seats |
| Keio 1000 (Inokashira) | 5 | 20 m, 2,810 mm wide | light stainless with a steel front whose mask is one of seven colours | LED saloon lights |

## What the map draws and runs

- **The courses** (`cities/shibuya/rail.py`, from `rail_osm.json`): the Yamanote's two tracks and the freight line's
  two, at rail level in the direction of travel, keeping left; levelled at the stations, the Scramble's bed held at its
  rail height; written to game.json `trains` (`web/game/trains.js` runs them).
- **The bed, rails and lineside** outside the stations: `rail.py meshes()` (embankment walls, street bridges, masts and
  the contact wire), and over the Scramble `cities/shibuya/scramble.py` (the girder bridge, its rails and sleepers, a
  portal every 46 m: an H-section column each side on its footing, a lattice beam between them, and over each track a
  simple catenary hung from it on porcelain insulators: the messenger sagging 0.22 m between portals, the contact wire
  5.1 m over the rail zigzagged 0.2 m either side of the track's middle from portal to portal, a dropper every 5 m, a
  steady arm at each portal, and two feeders along each side's column tops; `scramble.py jr_overhead`). The Ginza line's viaduct to its station: `scramble.py ginza_viaduct()`, its two tracks at
  1,435 mm with the third rail; the station's box and its M arches: `cities/shibuya/hero_ginza.py` (docs/HERO.md).
- **The trains**: E235, E233-7000 and E233-3000 sets and the Ginza line's 1000 series (`trains.js` STOCK,
  `railstock.glb`, `blender/build_railstock.py` `build_ginza`), timetabled as a function of the clock; their sound and
  the platform's announcements.
- **The Ginza line's running** (`rail.py ginza_tracks`, December 2026): its two tracks from OpenStreetMap, each a
  course from its tunnel's mouth into the station; six-car trains on each every 6 minutes (a train every 3), in at 12 m/s,
  a layover of 150 s at the island, and back out the way they came (`trains.js` a service's `turn`: the tail leads and
  the lamps change colour). A course is dark where a building or the ground holds the rail: the hillside of
  Miyamasuzaka over the first 116 m from the tunnel's mouth, the building the line runs through and the station's box,
  so a train shows on the 54 m between that building and the station, between tall buildings. The stations session
  opens the station's box (docs/RAIL.md's station sections); the dark stretch inside it then goes.
- **The Ginza line's track** (`rail.py ginza_track`): where its trains are drawn, a subway's slab track: a concrete slab
  2.6 m wide, rubber-booted twin blocks every 0.6 m under the 1,435 mm rails, and the third rail 1.25 m off the track's
  middle on the side away from the island, on insulators under its pale cover board (600 V DC). Inside the station it
  lies on the stations session's deck (26.0 m), the rail at 26.2 m.
- **The other cities' rail** (Hong Kong's trams, the Peak Tram, Queenstown's gondola, the Enoden: `rail.js`,
  `game_rail.py`, `build_trains.py`, `trains.glb`) was cut in December 2026: Shibuya runs none of it.

## The courses against their sources

`tools/rail_check.py` holds every track of game.json to OpenStreetMap's ways of its line: within 0.5 m, except where
the difference has a cause it can name (a freight track pushed out to 3.8 m from a track beside it, a gap of a few
metres between two ways that do not meet, a single sample at a join), no two tracks nearer than 3.4 m outside a
station's box (two trains 2.95 m wide pass there), and no gradient steeper than 3% over 20 m.

It found, on its first run, that `rail.py _freight` pushed each freight track out from the Yamanote's alone: north of
Harajuku OpenStreetMap has the inner freight track 2.5 m from the Yamanote's, the push took it 1.3 m out towards the
outer, and the Saikyo line's two tracks were 2.4 m apart there, so two trains passing would have been in each other.
The inner track is now placed first and the outer pushed from it as well; the outer moved up to 1.3 m over 170 m
there, nothing else moved.

## The Ginza line in the map (measured December 2026)

OpenStreetMap's two tracks (`metro_osm.json`) run from the west end of the station's box (x 495, over the east exit's
bus terminal) through the box (x 469 to 600, its deck's underside 21.9 m, its top 26.3 m) and on east to the tunnel's
mouth at (139.70466, 35.65965), x 739. East of the box the ground climbs Miyamasuzaka to 24 m by the mouth, about where
the rail is, and the tracks pass 47 m through a building the city model stands there (PLATEAU's, 18.3 to 40.8 m). So
the line is in the open for only some 20 m between the box and that building: a Ginza train is seen from the street
mostly as the light in the station's glazed band, as the hero level draws it. Running its trains (a terminal: in on
one track, reversing at the platform) pays where the station's band shows the platform; that comes with the station's
inside, after the Yamanote's stretch.

### The Ginza line's height (settled December 2026)

Two estimates disagreed by 4 to 5 m: the viaduct west of the station had its rail 12 m over the street (27.8 m), and
the station's deck over Meiji-dori had its underside 7.0 m over the street (21.9 m, read from photographs), which with
the deck under its rail put the rail at about 23.5 m. The survey settles it. PLATEAU's bridge model (brid, 2023
edition) has the JR viaduct's deck at 21.3 m where the Ginza line crosses over it, 52 m west of the platform's end, and
`scramble.py` draws the JR rail at 21.7 m, which agrees with it. To pass over the JR wires there (the JR rail 0.55 m
over its deck, a contact wire 4.6 m over the rail under a structure, 0.3 m clear of it, the Ginza deck 1.2 m deep under
its rail), the Ginza rail must be at least 28.0 m. At the line's steepest grade, 3.5%, it can then be no lower than
26.2 m at the platform. That is 11.3 m over Meiji-dori, which agrees with the old station: 12 m over the street on the
Toyoko building's third floor (乗りものニュース 92325), the track lowered by up to 2 m in the move (日経クロステック,
2020). One further figure was read and set aside. A construction deck "11 m over Meiji-dori and 5 m over the Ginza
line's track" (railf.jp, 2019-02-07) would put a track 6 m over the street. It cannot be the line's track over the
JR viaduct, so it was some other level during the works.

So the station's deck is where its rail puts it: one profile in `rail_lines.json` (lines.ginza.profile), read by
`pipeline/stations.py` (the deck's underside 9.5 m over the street, its box's top 13.9 m), `hero_ginza.py` (the
station's level) and `scramble.py` (the viaduct west of it, its rail 28.0 m). `tools/rail_check.py` fails where the
rail would not clear the JR wires, where the fall to the platform is steeper than 3.5%, or where the station's deck
in the city's record is not where its rail puts it. After changing the profile, make again, in order: `pipeline/stations.py`, `lobby.py`, `scrsq_base.py`, `roofkit.py`,
`landmarks.py`, `game_extras.py`, `lobby.py`, `cities/shibuya/hero_ginza.py --boxes` (the roof's solids in city.json, which
`tools/hero_solid.mjs` holds the station's lit glass to: they had kept the old height and the glass stood 2.5 m out of
them), `game_text.py`, `pack.py`, and the `ginza` and `miyamasu` hero levels. `stations.py` had lowered the box's top with a minimum, so a deck
that rose kept its old top under it. It now sets the top.

## The stations

What a passenger stands among on the platforms the player sees, and the faces the stations turn to the rail. The
measured figures are data (`cities/shibuya/stations.json`, each with its source or "not confirmed");
`tools/platform_check.py`, one of `tools/check.sh`'s static checks, fails where a platform's floor or edge departs
from them, in game.json (to the decimetre it is stored in) or in the builder's own figures (to 2 cm), or where a
builder writes a figure of its own.

**JR's two islands over Route 246** (`cities/shibuya/jr_platform.py`, drawn into the Scramble's kit, its words and pictures an atlas of their own, `jr_platform.webp`, 1024 x 512: the Scramble's was full). The
Yamanote's (tracks 1 and 2) and the Saikyo and Shonan-Shinjuku lines' (3 and 4) run south out of the works-site box
over Route 246, under Shuto Route 3's deck (29 m; the platforms' floor is 22.8 m), towards the new south exit.
`rail.py platforms()` lays each out between its tracks, from its own entry in stations.json; `rail.py platform()`
draws its slab, faces, underside and the railing across a free end; `jr_platform.py` the rest:

- the floor in grey slip-resistant tiles on a 30 cm grid (their joints in one grid from the platform's middle line), a
  pale precast coping, and 0.8 to 1.1 m in from each edge the yellow dot blocks with the inner line
  (内方線付き点状ブロック, JIS T 9251, MLIT's guideline): in Japan the "yellow line" is these blocks;
- the roof's columns down the middle every 12 m where a roof is over it, off-white steel on a base plate, with a
  cross-head under the roof; the roof's underside in aluminium panels with two rows of LED line lights along it, which
  light the floor, the columns and the seats in neutral white at night, not in the street lamps' warm light;
- the name boards (駅名標) parallel to each track: 渋谷, しぶや, Shibuya, the station number in the line's colour (JY 20;
  JA 10), the stations either side on the band in the direction they lie (原宿 JY 19 and 恵比寿 JY 21; 新宿 JA 11 and
  恵比寿 JA 09);
- a departure board (発車標) at each end of the roof, read along the platform both ways: each track's number in the
  line's colour, the train's kind, its loop and direction (外回り 新宿・池袋方面, 内回り 品川・東京方面; 3 新宿・池袋・
  大宮方面, 4 大崎・新木場方面), its cars, and the English under it. No clock time: a still picture would be wrong at
  every other hour. The platforms' numbers beside it;
- benches of single moulded seats on a steel beam, back to back down the middle between the columns where the island
  is 7.5 m wide or more, and a pair of lit drink machines (no brand) at the box's end, their window lit and the painted
  body round it lit only by that, about a fifth of the departure boards' light (`pf_vend`; they shared the boards'
  material and glared as white slabs at night).

Their materials (December 2026). Each tile's joint is a groove in the normal as well as a line in the colour, and each
tile's tone is a touch its own, 2.5% (`web/world.js` granite `relief`, `tile_vary`: opt-in, so that the granite's one
program stays one for the rest of the map). After dark the floor is lit in a pool 1.25 m wide under each of the two
line lights, 2.2 m either side of the middle (`pools`), the rest at an eighth of it, and the lines' reflection is in
the glaze where a line 4.1 m over the floor mirrors at the eye (`gloss`). The roofs over and beside the islands are
drawn as built over the city's boxes of them (OpenStreetMap's building=roof, which the city drew as a blank near-white
underside and a brown wall): as the Yamanote island's photograph of May 2026 shows them, dark grey I-girders across the
roof every 6 m under a cream ribbed soffit, the line lights in steel housings, a fascia of painted panels 1.2 m wide,
and the roof's top (`canopies`; a sliver of a few square metres the envelope's carving left of a roof is not drawn). A
platform's floor, its columns and its seats take 0.45 of the sky's light and the soffit 0.15 to 0.18 (the meshes'
`sky`, `bounce`): taking it all, the floor and the soffit read as a grey veil after dark and the soffit as blown at
dusk. 渋谷駅新南口, the station building the Saikyo island runs into, was an office's box with punched windows, dark
at night; it is clad in aluminium panels 1.5 by 3.6 m with open joints, a glazed band of its concourse lit after dark,
and a soffit under its raised parts (`south_exit`; its walls that cross an island are left out, where the platform runs
on into the building). Simplified: its massing is the map's; its entrances, its signs and its stairs are not drawn.

Every word and number is set in an open font (Zen Kaku Gothic New, DotGothic16, Bebas Neue: SIL OFL 1.1) from the
real information; no operator's logo, artwork or typeface is copied.

| Figure | Map | Source |
|---|---|---|
| Yamanote island's width | 7.9 to 12.6 m where it is out of the box | up to 16 m: 渋谷経済新聞 headline 17216 (2023-01-09), Data-Max 61459 (2023-01-11) |
| Floor over the rail | 1.1 m | not confirmed. JNR's 1958 rule (1,100 mm for electric trains). The island has stood on a temporary floor (panels on steel pipes) since the track was raised up to 0.2 m on 18-19 November 2023; the permanent floor is to follow (鉄道コム report 434, 2023-11-25) |
| Edge from the track's middle | 1.6 m | not confirmed: the E235 and E233 are 2,950 mm wide (JR East), leaving 0.125 m |
| Platform screen doors | none | JR East's target, the end of FY2028 (鉄道コム column 1526, 2026-03-29); Tokyo's barrier-free plan lists Shibuya's Yamanote platform "by FY2031" (東京都 都市整備局, tetsudo_bfree_fd_01.pdf). None announced for tracks 3 and 4 |
| Saikyo island's place | beside the Yamanote's | moved about 350 m north from 1 June 2020 (JR East press release 2020-02-18; 乗りものニュース 93862) |

**The Ginza line's island under the M arches** (`cities/shibuya/hero_ginza.py` `interior`, `island`). The station's
glazed band was opaque glass that glowed, in front of the city's box, whose walls stood to the frames' feet. Now the box
stops at the band's foot (`pipeline/stations.py` `TOP`, from the level's own `EDGE_UP`), the band is clear glass
(`glass_ginza`), and through it the street sees the station inside. The island is laid between OpenStreetMap's two
tracks of the line (`metro_osm.json`; its platform way 759134298), 107 m long and 6.2 to 13.1 m wide, its floor and
edges from stations.json `shibuya-ginza`. The platform doors' line runs along both edges, 1.3 m high.

Since December 2026 the station is open to its roof, as it is built. The roof's glass up the frames' feet and the gables
are the band's clear glass (`glass_ginza`, where they were an opaque cream glow, `win_ginza`, that read as panels and
looked the same at dusk as at night), and the flat ceiling at the frames' feet is gone, with the three light lines it
hung 1.7 m over the floor. Under the vault: the panels' underside (`lamp_ginza_vault`), every frame's depth (its face
toward the platform in the level, its sides in the fine model, which a phone does not fetch) and a downlight in every
span inside each crown and each side of the valley, whose light on the platform, the frames and the vault is baked. The
frames stand flush with the skin outside, and the skin over the crowns is graphite standing-seam metal: the station's
photographs (below) show the white frames inside, between them a steel lattice and small downlights, no light lines,
the floor in white tiles, and from Hikarie a dark metal roof with its glazing along the shoulders. The glass is `mirror` (`blender/hero_kit.py`, `web/game/hero.js`): its
reflection of the sky is laid over the pane at full strength, as the probe's glass of SKY's roof has it, so that at
dusk the sky's blue is on the glass over the lit station and after dark the station is what it shows. A pane 0.2
opaque blended in the ordinary way showed a fifth of its reflection. Four materials of its own (glass, the floor, the
vault, the light lines), one more than before.

Meiji-dori under it: the carriageways of the Scramble's and Miyamasu's levels were laid in `OEAsphalt031d`, Asphalt031
with its aggregate at 1.5 times its contrast and a touch warm under a normal map at 1.8, and at a few metres they read
as brown gravel. Now `OEAsphalt031e` (`cities/shibuya/hero.py` `asphalt_texture`): Tokyo's fine dark drainage asphalt,
the aggregate under the photograph's contrast, neutral, its normal at 0.9. And a one-way carriageway that the game
drives in two lanes had no paint along it (only a two-way road had its centre line), so Meiji-dori, mapped as two
one-way carriageways 11 and 13 m wide, ran bare under the station: it has its lane line, broken, between the game's
two lanes (`hero.py` `markings`), on every such carriageway of both levels. The east exit's bus apron under the
station's west end was bare asphalt: PLATEAU's road model has it as one plain of carriageway. In the 2023 orthophoto
its west part is laid out by raised islands and its east part by paint (December 2026). The islands are traced
(`cities/shibuya/road_islands.json`: the central island under its shelter, the platform between the two eastern berths,
the kerb strip by the first berth) and `pipeline/road_survey.py` `load()` adds them to the survey's islands and cuts
them from its carriageway, so the page's ground, the levels' kerbs and paving and the road widths all take them (no road
piece crosses them: the game drives no bus through the berths). The east part's paint is traced as the Hachiko stand's
was (`cities/shibuya/apron_paint.json`: the stop line across the lanes' head, the lanes' edge and lane lines, the lines
4 m and longer, which the photo shows whole) and laid by `hero.py` `traced_paint`.

Its furniture (`cities/shibuya/apron_kit.json`, built by `hero_miyamasu.py` `apron()`, December 2026). PLATEAU 2025's
city furniture of Shibuya ward (frn, LOD3, 3D Tiles; Project PLATEAU, MLIT, under PLATEAU's terms of use, CC BY 4.0
compatible) measures the apron's road paint and its bus stops: `pipeline/apron_kit.py` reads its tiles over the apron and
writes the taxi lanes' legends (新宿・池袋 in each, 道路標示) and their arrows (規制標示) as outlines, moved 0.4 m west and
0.2 m north, the offset at which they fall best on the orthophoto's paint the lane lines were traced from, and the two
shelters on the north pavement (停留所: a slab 0.1 m thick, its soffit 3.05 m over the posts' feet). Their roofs are 6.1 m
long as the photograph has them (PLATEAU's slab, 4.92 m, and its post grid are its library model's). What the furniture
does not have is traced from the photograph: the three shelters on the islands (the central island's long one of three
bays, 11.5 m), the platform under the second of them (one more island in `road_islands.json`), and the sawtooth berth
kerb at the apron's south-east, a granite kerb 0.25 m wide and 0.15 m high. A shelter is a flat roof of pale steel panels
with an aluminium fascia on square steel posts, two rows at most 3.8 m apart, an LED batten down its soffit, and a bench in
each bay along its back (the side away from the carriageway); its posts are solid. `tools/apron_kit_check.py` (static
`apron_kit`) fails when a post stands on the carriageway or a roof runs into a building, when a legend or a kerb leaves the
carriageway, or when the level was not built from the kit as it is.

![The apron's furniture on a desktop, dusk over night: the north shelters on foot, the islands' shelters on foot, the taxi lanes from a car, the sawtooth kerb from a car, all of it from the helicopter](images/apron-kit-desktop.jpg)

![The same on a phone](images/apron-kit-phone.jpg)

Its life (December 2026). The apron was empty because no bus could reach it: the bus terminals were not in the road
graph (docs/ROADS.md, "The bus terminals"). Now the Toei lines run round it and stand at the north shelter's pole (OSM's
stop 56), at their line's first stop for a layover of 25 to 60 s (`actors.js`). The crowd waits there: near you, at
each stop a bus line serves, two to four of those walking by turn off to a spot by the pole and stand turned to the road,
and a bus that stops takes them all on (`actors.js` busWait, waitTick, board); the guard fence along the kerb opens
4.5 m either side of the kerb by a stop's pole, where they cross to its door (`scramble.py` guard_runs, static
`stop_gap`). Played by `tools/stop_wait.js`. Left as the data has it: no taxi rank (OpenStreetMap maps none at the east
exit; the lanes marked 新宿・池袋 are Meiji-dori's northbound through lanes) and no bus at the islands' berths (no
route's relation runs them, and their shelters have no stop pole), so no one waits there.

![The apron alive on a desktop, dusk over night: people waiting at the north shelter as a bus comes in, the islands, the taxi lanes from a car, the sawtooth kerb from a car, from the helicopter](images/apron-life-desktop.jpg)

![The same on a phone](images/apron-life-phone.jpg)

The west exit's terminal (December 2026). Its ways are in the road graph as the east's are (docs/ROADS.md, "The bus
terminals"). PLATEAU's city furniture has nothing there, and the 2023 orthophoto shows no shelter: its north end, inside
the Scramble level, is a bus pool laid out in paint, buses standing at its berths, and its south end under and beyond
the Inokashira line's building the same. The pool is the bus stand in front of Hachiko, and its paint is traced once
(`cities/shibuya/terminal_paint.json`): its outline one line, up the west side, round the north end in one arc and back
south-west across the pool, laid 0.45 m wide; the bay lines the buses stand between, along their axis and cut to the
loop's inside; the dotted lane edge beside the loop's west side; the hatched wedge in its mouth at the north-east. Each
curve is rounded by cutting its corners and laid in even chords of 0.6 m (`hero.py` curve, traced_paint), in the
level's one paint material, and the level's generic markings keep out of it (no diamonds in the pool). Until December
2026 the pool was traced twice, as Hachiko's stand (a U of two strands) and as the west terminal's loop (three more),
and both were painted: from the air a slack lasso of strands that met and crossed. And `paint()` drops a piece under
0.3 m, which the rounding had cut the north arc into, so the arc was missing. `tools/traced_paint_check.py` (static
`traced_paint`) holds both: no two traced files paint the same place, and no traced curve is laid in pieces paint()
drops. Left out: the legend in the lane west of it (バスのりば under characters the photograph does not resolve) and
the berths' numbers.

The buses lay over in the pool's berths, between the lines the level paints (December 2026; docs/ROADS.md, "The bus
terminals"): two berths, the centre and the east one, a bus turning into each off the pool's head on a circle of about
6 m, standing two and a half to eight minutes with its nose at the berth's end, and leaving across the pool's mouth onto
the terminal's way into Mark City. Before, the buses of the views stood on the street west of the pool and the pool
was empty. The west berth the photograph has is narrower than a bus inside the traced outline and is left out.
`tools/berth_play.js` (the `roads` check) holds it.

![The pool from above beside the orthophoto: buses in its two berths, between the painted bay lines](images/pool-layover-cmp.jpg)

![The pool with its buses on a desktop: from above, from the helicopter, on foot, from a bus in the loop and under the building; day, dusk, night](images/pool-layover-d.jpg)

![The same on a phone](images/pool-layover-p.jpg)

Over the terminal's south end the Inokashira line's building stands on piers, and its underside is what a player under
it sees most. It was drawn in the pale colour of a shop's awning and lit whole after dark, a flat glowing slab
(`web/buildings-geo.js` gave every building's underside the awning's colour). A building's underside now takes the
tone of exposed concrete (`underC`), and the shader lays it in panels 1.8 m square with their joints, and one panel in
nine carries a fitting 0.6 by 1.2 m that is lit at night, so the soffit reads as made and lit as a soffit is
(`web/buildings.js`, the soffit's kind). By day it took the sky map's lower half as a roof takes the sky, blue and
nearly as bright, and read paler than the sunlit street under it; a soffit sees the street, so it now takes a neutral
fraction (0.4) of that light, the street's bounce. It holds for every raised building, passage and pier of the map, not
only this one; a shop's awning keeps its own colour.

![The west terminal from above beside the orthophoto it was traced from](images/west-terminal-cmp.jpg)

![The west terminal on a desktop: from above, from the helicopter, on foot, from a bus in the loop and under the building; day, dusk, night](images/west-terminal-d.jpg)

![The same on a phone](images/west-terminal-p.jpg)

![The apron on a desktop, dusk over night: its east part's lanes from over the taxi rank, its islands from the north-east, the taxi lanes on foot](images/apron-islands-desktop.jpg)

![The same on a phone](images/apron-islands-phone.jpg)

| Figure | Map | Source |
|---|---|---|
| Island's width | 6.2 to 13.1 m | about 12 m at its widest, about 6 m before; it widens toward one end (JFCC Award 2022 sheet; 新建築 2020-04). OpenStreetMap's tracks put it at 13.1 m; held to 12 m with 1.2 m for "about" and the tracks' precision |
| Length | 107 m | about 100 m (東洋経済オンライン 322930) |
| Rail | 26.2 m | `rail_lines.json` `lines.ginza.profile` (the rail session's) |
| Floor over the rail, edge from the track | 1.1 m, 1.4 m | not confirmed; the 1000 series is 2,550 mm wide |
| Platform doors | fitted, 1.3 m | fitted at every Ginza line station by the end of August 2020 (Tokyo Metro, metroNews 2020-09-04); their type, maker and height at Shibuya not confirmed |

![The Ginza line's station from Meiji-dori at dusk and at night, and from the air at dusk and at night](images/rail-ginza-desktop.jpg)

![The same on the phone's tier](images/rail-ginza-phone.jpg)

Not drawn yet: the doors' leaves and posts in detail, the stairs and escalators down to the concourse, and the trains in
the station. Those run on the rail session's tracks, which treat the box as dark until it shows its platform.

Not confirmed by any published source, and drawn from the general type until photographs of the place settle them:
the roof's structure and column spacing, the platform's full length, the stairs' and escalators' count and places
(they are inside the box, where the platform is not drawn), the boards' places. The sources above are news and
company pages: their facts are used, none of their text or pictures.

Photographs set beside the stills (Wikimedia Commons, in `docs/images/ref/`, with their authors, licences and dates in
`SOURCES.md`): the Ginza line's platform (MaedaAkihiko, CC BY-SA 4.0, 2022) and its roof from Hikarie (Syced, CC0,
2022); the Yamanote island (Asanagi, CC0, May 2026); the Saikyo island's canopy over its name board (LERK, CC BY-SA 4.0,
2022); 渋谷駅新南口's gates (MaedaAkihiko, CC0, 2024: no photograph of its outside since the exit moved in 2023 is on
Commons, so its faces are the general type); a drink machine on a platform at night (CC0, 2025). Commons answered
most searches with HTTP 429 for an hour (backed off to 240 s); a street-level photograph of the station over
Meiji-dori since 2020 was not found.

Stills: `tools/views/shibuya-rail.json` (`pf_*`: on each island, across the tracks, along Route 246 on foot and from a
car, and from the air).

![The islands on a desktop, dusk over night: the Yamanote's along it, the Saikyo's, across the tracks, Route 246 on foot and from a car](images/rail-platforms-desktop.jpg)

![The same on the phone's tier](images/rail-platforms-phone.jpg)

December 2026, the ground round them (branch station-ground): Route 246 under the decks with its lane paint drawn by
the ground's shader to the pixel, its lamps hung under the Shuto and the JR box and none of a deck's pools on it, and
the sky it sees darkened under them (docs/NIGHT.md "Under a deck", docs/HERO.md); no roof kit on the islands'
canopies (`pipeline/roofkit.py`: none on a canopy, a shelter or a slab); and `pf_heli` from 600 m with a 16 degree lens,
over the towers round the islands. Desktop and phone, dusk over night: the Yamanote island, the Saikyo's, Route 246 on
foot and from a car, and from the air.

![station-ground on a desktop](images/station-ground-desktop.jpg)

![station-ground on a phone](images/station-ground-phone.jpg)

## The JR viaduct's lineside

What stands on the deck by the Scramble (`scramble.py` `jr_track_form`, December 2026), as the lines through Shibuya
are laid: each track on its own ballast bed, the crib up to the sleepers' tops and a shoulder falling at about 1 in 2
to the deck; prestressed concrete sleepers every 0.6 m with a baseplate under each rail; the 50 kg rail as it stands,
its head on the sleeper 0.175 m below the rail top, the web and foot rusted brown under the rubbed head (before, the
rail had been a round bar 0.25 m over sleepers lying flat on the ballast); a cable trough with precast lids along each
parapet; a three-light colour signal (red at the foot, yellow, green at the top) on the left of each outer track,
facing its trains (Japan runs on the left: the west track northbound, showing green; the east southbound, showing
yellow), its head 2.06 m from the track's centre, outside the cars' 1.9 m; and ATS-P's yellow beacons between the rails
20, 80 and 180 m before each signal. About 17,000 triangles more in the hero level. `tools/rail_clear.py` finds no
solid in a train's way; views `jr_track`, `jr_signal` and `jr_signal_s` in `tools/views/shibuya-rail.json`.

## What a train shows only at a halt

The trains' warm-up (`trains.js`, after the first frame: game.js `warmFor`) compiles every stock's cars before one is
drawn. What a train shows only at a halt or after dark (the open doorways, the platform doors' leaves, the head and tail
lamps) is made when first shown and hidden till then, and the warm-up had not been given it: when the stations session
opened the Ginza line's station (December 2026), a 1000 series stood at its platform in view, opened its doors, and the
doorways' material was compiled in that frame, 2.2 and 3.0 s on the runners' mem check. On main it had never been seen,
the station being dark. The warm-up now makes them and hands them over, hidden. `tools/train_warm.js` (in the `mem`
target) opens the walk, waits for the warm-up and fails where any material of a train's mesh (`train-*`, `psd-*`) has
no program yet, or where the doorways or a lamp were not made: without the fix it fails on the doorways.

## The displays

Every car's destination displays, front and side, show its line and where it goes as a full-colour LED matrix 16 dots
high, turning between Japanese and English every 4 s as the lines' displays do (December 2026). The picture is made by
`pipeline/rail_led.py` (`web/assets/vehicles/railstock_led.webp`, 256 by 160, a pixel a lamp, 0.2 MB on the GPU): a
row a stock and a language, the display's shader drawing each pixel as a round lamp with dark between (at four pixels a
drawn lamp the picture had been 1024 by 640, 3.5 MB, and a phone's budget at frame 7 was over by 1 MB); the glyphs are GNU Unifont's Japanese build (16 dots high,
the grid an LED display's characters are drawn on; SIL Open Font License 1.1, Debian's fonts-unifont), the words ours:
E235 山手線 · 渋谷・新宿 (JY · for Shinjuku), E233 埼京線 · 各停 大宮 (JA · Local Omiya), 湘南新宿 · 小田原 (JS ·
Rapid Odawara), the 1000 series 銀座線 · 浅草 (G · Asakusa). `blender/build_railstock.py` (`led_front`, `led_side`) maps
each display's face onto a row's height, the text reading left to right from outside on either side; `trains.js`
(`ledGeos`) puts each stock's row into its own display faces, so every stock shares one display material, one pool and
one program (a material a stock had held four pools more, 0.7 MB over a phone's budget at frame 7), and `ledTurn` turns
the language by the texture's offset. The rows have 2 dark pixels above and below, so that a far display's smaller
mipmap does not take the next row's colours. The display's program (a texture in a batch) shares nothing with another,
and the pools are hidden till a car is placed in one: each pool is shown, empty, till its warm-up is done, or the
program was compiled in the frame a pool first showed (3 s on the runners' mem check; `tools/train_warm.js` holds it).

## The saloons lit at night

A standing train's windows were black at night from its platform. The saloon is drawn by interior mapping
(`trains.js` `saloon`): each pixel of the glass follows the ray from the eye into the car's inside, in the car's own
frame. The eye was taken into that frame through `instanceMatrix` for an instanced car and `modelMatrix` alone
otherwise, and the cars near a desktop's camera are drawn from a batch (`BatchedMesh`), whose car's place is its
`batchingMatrix`: the eye was taken in the batch's frame, the rays went astray and met the saloon's walls far off, where
its light had fallen to nothing. The same gap was in the weather's wet and snow (`weather.js`), the surface's detail
(`surface.js`) and the beams' softness (`lights.js`); all four now take the batch's matrix in a batch, and
`tools/batch_frame_check.py` (static) fails a shader block that takes an object's frame from `instanceMatrix` with no
`USE_BATCHING` case. Seen level from a platform, the windows look straight through to the far ones: after dark those
now give back the saloon's light, dimmed, as a carriage's glass does at night, where they had been black.

**What is in the saloon** (`trains.js` `saloon`, December 2026). The box was a far wall, a floor and a ceiling, the
windows running the car's whole length. It is now the car's own layout (the doors' centres and the body's length from
`blender/build_railstock.py`: 4.82 m apart on the 20 m cars, 5.1 m on the Ginza line's 16 m), and the ray from the eye is
tested against what stands in it before the shell:
- the far side: each pair of door leaves, stainless with their windows and the black line where they meet, and the two
  screens over them (the line's information on the left, an advert on the right); between the doors the bench's back,
  the windows, the shadow under the rack and the adverts over it;
- the car's ends with the gangway door and its window on the next car's light;
- the benches, a cushion 0.43 m over the floor and 0.55 m deep with a seam every 0.465 m (seven places between two
  doors, three at the car's ends), the shade under them on the floor;
- a frosted partition in a stainless frame at each bench's end by the doors, 1.72 m high; a stainless pole at each, and
  one between the third and fourth places of a bench between two doors;
- the strap rails over the benches' front edge, 0.15 m under the ceiling, and a strap every 0.27 m with its white
  triangle of a handle; the racks over the benches, seen from under;
- the ceiling's two lines of lamps and the air duct's louvres between them.

- people seated on the benches, about two places in five taken (by the car, the bench and the place): the crowd's own
  walkers, seated and baked (below).

**The cars at a platform after dark.** A car's stainless side is 0.88 metal: it is lit by what it mirrors, and at night
that was a dark sky. So under a platform's lights the cars stood nearly black, where a photograph has them a bright,
cool silver-grey with the line's colour, lighter than the platform's ceiling
([Takanawa Gateway Station Platform Yamanote Line at night](https://commons.wikimedia.org/wiki/File:Takanawa_Gateway_Station_Platform_Yamanote_Line_at_night.jpg),
SuFlyer, CC0; [JR East E233-T40 Local 1885M to Tokyo](https://commons.wikimedia.org/wiki/File:JR_East_E233-T40_Local_1885M_to_Tokyo.JPG),
Tx2151, CC BY 3.0). The platforms are lit by their own two rows of LED line lights, neutral white, built into the
platform's material (`pools`); the cars took none of it. Now every car body's material (`trains.js` `litBody`: the
steel, the paints, the roof, the underframe, the bogies, the face's frame) takes that light after dark wherever it stands
at a platform. Each platform of the trains' data (`G.trains.platforms`, its ring) becomes a box along its length, widened
3.5 m a side for its tracks, and the light is 0.65 of the car's colour. The street lamps' light (`world.js` `streetLit`)
was tried first and is the wrong one: warm, and strong on a viaduct, it turned the cars orange.

After dark a train's lit windows are the brightest thing on its side, brighter than its steel under the platform's
lights. Once the steel took the platform's light, the windows had come down to its grey: the saloon's exposure was 0.62,
set when the glass read as flat near-white panels with nothing in them. The saloon has its benches, people and straps
now, and its exposure is 1.35 (`trains.js` `S_EXPO`, every saloon). `tools/saloon_window.sh` measures it at night along
the cars of a train held at the Yamanote island. It masks the windows and the stainless side in the frame and reads their
light before the screen's tone mapping (`tools/saloon_window.js`). The windows are 2.8 times the steel on a desktop and
1.7 times on a phone's lean tier (1.07 and 0.82 at 0.62). It fails under 1.5.

A standing train's face on a phone's lean tier was a black block with a flat orange bar. The lean tier had the plain lit
panel for the destination display, and its head lamps' glow was a fixed 0.9 m: from a platform, a disc a metre and a
half across over the face. The lean tier now has the display's picture (0.2 MB), and the glow is as wide on the screen at
any distance (0.012 of it, 0.12 to 0.9 m): a small bright core near, and still a light to be seen far off.

The seated people sat high: their heads in the middle of the window and their bodies to the waist in it, as if standing
in a case. They had been baked at a chair's height and the scale of 1. Now they are seated on the bench's own height
(`rig.seatH` 0.43 m: the hip joint just over the cushion) at the crowd's scales (a woman 0.915, a man 0.94). The head's
top is then 1.27 m over the floor for a woman and 1.39 to 1.40 m for a man; a seated Japanese adult's is 1.28 and 1.34 m
from a 0.43 m seat. `tools/bake_saloon_people.py` fails a figure outside 1.22 to 1.40 m. From the platform a head and
shoulders now show in the lower part of the window, the sill at 0.8 m.

**Fine things by the pixel.** Each pixel's footprint is the glass's own on the screen (its derivatives, `fwidth`),
carried on along the ray to the depth it meets. Every edge is softened over it. What repeats finer than a few pixels is
drawn as its average from there on: the straps 0.27 m apart under four pixels, the seats' seams, the windows' mullions and
the adverts' frames under eight, the screens' rows of 2.6 cm under two, the rack's slats and the duct's louvres. The
Ginza line's far windows had shown a striped, noisy pattern (straps and rings finer than a pixel), which crawled as the
eye moved. `tools/saloon_flicker.py` measures this. It takes two stills a step apart (`tools/views/shibuya-saloon.json`:
the eye moved 5 mm, the train held by `tools/saloon_halt.js`) and counts the lit pixels whose colour changed by more
than 12% that no shift of a pixel or less explains:

| Still (night) | main e036f467 | now |
|---|---|---|
| pf_led, a desktop | 0.87% | 0.47 to 0.71% |
| pf_side, a desktop | | 0.07% |
| pf_side, a phone's lean tier | | 0.18% (0.01% at dusk) |
| pf_led, a phone's lean tier | | 0.05% (0.02% at dusk) |

**The people in the saloons.** They are the crowd's own: six of the Rocketbox walkers of `game.crowd.cast` (three women
and three men, business and casual). `tools/bake_saloon_people.js` makes each as the crowd makes a real walker, seats them
as the crowd seats them (`rig.animate` 'sit') and draws them from the front, three-quarters and the back, lit from above as
the saloon's lamps light them. `tools/bake_saloon_people.py` lays them in an atlas: `web/assets/vehicles/saloon_people.webp`,
432 x 600, a row a view and a column a person, the colour bled into the clear texels so a far mipmap has no dark fringe;
about 1.4 MB of a GPU's memory with its mipmaps. The saloon meets them in the plane over the cushion. The far side's turn
their front to the glass, or three-quarters when the ray comes along the car; the near side's their back. Each is sampled
at the pixel's own footprint (`textureGrad`), so a far one is the average of its picture. The Rocketbox avatars are MIT
(`web/assets/people/LICENSE-Rocketbox.txt`). These replace a figure drawn in the shader, a disc and a block in one flat
tone, which read as a paper cut-out at platform distance.

**The saloons as photographed.** Each stock's colours are taken from a photograph of its saloon (Wikimedia Commons):

| Stock | Photograph | Licence | What was taken from it |
|---|---|---|---|
| E235 (Yamanote) | [Yamanote E235 interior](https://commons.wikimedia.org/wiki/File:Yamanote_E235_interior.jpg), Traininteriorguy, 2026; [Inside a E235 Yamanote Line train night](https://commons.wikimedia.org/wiki/File:Inside_a_E235_Yamanote_Line_train_night_Feb_10_2019_10-47PM.jpeg), Nesnad, 2019 | CC BY 4.0 | bright green backs, dark grey cushions, a dark grey floor, the yellow line inside the doors, green rings on green straps, white partitions |
| E233 (Saikyo, Shonan-Shinjuku) | [JRE-Series-E233-7000 Inside](https://commons.wikimedia.org/wiki/File:JRE-Series-E233-7000_Inside.jpg), MaedaAkihiko, 2021 | CC BY-SA 4.0 | teal moquette, a beige floor, dark grey triangles |
| Tokyo Metro 1000 (Ginza) | [Tokyo Metro 1000 Inside](https://commons.wikimedia.org/wiki/File:Tokyo_Metro_1000_Inside.jpg), Rsa, 2012 | CC BY-SA 3.0 | orange benches, a cream floor, white rings |

Commons holds no night photograph of these saloons seen from a platform, so the sheet sets each saloon photographed
from inside beside the still seen from the platform. The exposure is set against the platform photographs at night
([JR Kanda Station platforms - night](https://commons.wikimedia.org/wiki/File:JR_Kanda_Station_platforms_-_night_-_Sep_26_2020_10-49PM.jpeg),
Nesnad, 2020, CC BY 4.0; [JR East E233-T40 Local 1885M to Tokyo](https://commons.wikimedia.org/wiki/File:JR_East_E233-T40_Local_1885M_to_Tokyo.JPG),
Tx2151, 2008, CC BY 3.0). There the lit saloon is under white through the glass, and the lamps' lines alone near it.
The saloon's light is taken to 0.62 of what it was, so the walls read grey-white, the seats' colour and the floor's
darker tone below the window line show, and the people stand dark against the far windows.

![Photographs (left; Wikimedia Commons, credited above) beside the stills at night (right): an E235 at Takanawa Gateway's platform and the E235 across the Yamanote island (pf_led); a seated row in an E235 and the same car close; the E235's saloon and the car along its length (pf_side); the 1000 series with its seated passengers and the Ginza line's station under the M arches; at the bottom, an E233 at a platform at night beside the E235's face and its side on a phone's lean tier. As it holds CC BY-SA photographs, this sheet is CC BY-SA 4.0](images/rail-saloon.jpg)

**What each tier draws, and what it costs.** On a desktop's tiers the saloon is whole. On a phone's lean tier it is the
shell, the benches and the people: no partitions, poles, straps or racks, which are a few pixels wide on a phone's screen
and the most of the cost (`S_LEAN`). The mode is written into the shader's text and its cache key, not the material's
defines. The cars' glass are copies of the saloon materials, and a `MeshStandardMaterial`'s copy sets its defines back to
three.js's own, so a define never reached a car. `tools/saloon_cost.sh` measures it, here on Mesa's llvmpipe (relative
figures, not a phone's):

| Phone's lean tier, 760 x 1644 | ms |
|---|---|
| The glass filling the screen, the saloon whole | 36.5 |
| ... as the lean tier draws it (the people from their atlas) | 15.1 |
| ... the shell alone | 9.0 |
| ... plain lit glass | 7.2 |
| A standing E235 filling most of the frame (pf_led), the whole scene drawn: full / lean / shell | 257-284 / 265 / 269 |

The whole scene's figures lie within one another's spread: the windows are a small share of a frame.

## The cars as they are seen

![The E235 and the Shonan-Shinjuku E233 at the Yamanote platform, the 1000 series in the Ginza line's station, dusk and night, on a desktop; the side displays enlarged](images/rail-cars-desktop.jpg)

![The same on a phone's tier: the E235's front display enlarged](images/rail-cars-phone.jpg)

Taken with `tools/scramble_shot.js` (views `pf_led`, `pf_across`, `ginza_station` in `tools/views/shibuya-rail.json`, a
train set standing at its platform through `EVAL`, the desktop at twice the pixels). The phone's Ginza stills here are
from a run without an `EVAL`, and no 1000 series stands at the platform in them: in a run with one, the first still
had faced the street beside the station. The film eases the camera's direction as well as its place, and the
harness held its place alone; every draw through the game's camera at a still is now made from the view, place and
direction (`scramble_shot.js`).

## What a phone is spared

Main went red on a phone's GPU memory at frame 5 (262.1 MB of 262) after the rail work of December 2026. Played here
on the phone's tier, drawn as main's full tier draws it, against the last green main, the rail's own share of that
beat was 2.2 MB: the 1000 series' near copies (a head car's 0.9 MB, sent when a train first came within 15 m and held
for good, and a middle car's) and the car pools' floats; the rest of the difference was which people the crowd had
loaded. So, on a phone's lean tier: the 1000 series draws its far copy alone (its cars run on a viaduct and in a station
a phone's player is seldom within 15 m of); a stock's near copy is given back 20 s after its last car near; the
displays are the plain lit panel. And on every tier the cars' normals are kept in 16 bits and their occlusion in 8
(`trains.js` `flat`), the same to the eye. Frame 5 here, the crowd's share taken out: 254.3 MB before, 251.4 after.

## The Inokashira line

Keio's Inokashira line is not drawn, for a reason in the data: OpenStreetMap (ways 33477279, 356970915, 1349961229 and
1349961230, fetched December 2026) has it covered (`tunnel=yes`, `layer=-1`) from its platforms inside Mark City past
Shinsen, its only open stretch 20 m at 139.6940 E, outside the hero level. Nothing of it is seen from the street the
story is played in. It returns if the walk is taken west along Dogenzaka to Shinsen.
## A still from inside a building

The "untextured pink slab" over the lane east of the Yamanote's viaduct (a car view at eye (456, -930, 1.25), December
2026) was no missing material: the eye stood inside a 5.8 m PLATEAU building (w138670891), and the slab was its roof seen
from beneath. No road or footway runs through it; the game's cameras are never there. Found by drawing the buildings
with their `bid` as colour and reading the pixel, since neither a raycast (the buildings' vertices are let go once
uploaded) nor the collision world's pick sees a solid from within. `tools/scramble_shot.js` now says so for every still
whose eye stands inside a solid (`EYE INSIDE <view>`, exit 3), unless the view is meant to be inside one (`"inside": true`:
the JR islands' views, inside the new south exit's building, which the platforms run into).

## What is still to do

In order: the hero first, depth before breadth (AGENTS.md).

1. **The hero stretch at the hero bar**: the viaduct, track and lineside in view of the Scramble (ballast in its
   shoulders, sleepers with fastenings, the twin simple catenary with its feeder, the cable troughs and the walls'
   cast panels), the Yamanote and Saikyo islands, and the Ginza line's platform with trains under the M arches.
2. **The cars**: the Ginza 1000 series added (the Keio 1000 series waits on the Inokashira line being seen, above); every saloon lit at night as a photograph of a
   passing train shows it.
3. **The timetable pattern** of each line at the blue hour. (The sound of each kind of train, its inverter and the
   wheels' squeal on a tight curve, is in: docs/SOUND.md.)
4. **The middle distance** simplified by quality tier.
