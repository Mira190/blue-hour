# The road network as a designed thing

Issue 167. The owner's report (21 November 2026): on the walk at 17:57, driving the errand "Drive to 109, at the foot
of Dogenzaka" with 400 m to go, the street ended at a low building standing across it; three buses and two cars were
packed into that end, one bus through another, the nearest car on a mound at the kerb, and traffic kept coming out of
the closed end. "Plan the whole city's routes, so that a drive never ends without reason in a dead end with a pile of
cars coming out of it; set the design against the survey."

![The road plan round the start](images/roads/centre.jpg)

The whole map: [images/roads/whole.jpg](images/roads/whole.jpg). Both are drawn by `python tools/road_map.py shibuya
docs/images/roads` from the data the game loads.

## What was wrong

Measured in the game's own road graph (`tools/road_net_dump.js`) and seen in stills, in order of cause:

1. **The roads and what is built did not agree, and the thing in the way was the railway.** The place in the report
   is the street that runs west from Meiji-dori at Miyashita Park and passes under the Yamanote Line (tertiary, at
   about 445, -713; 340 m from 109 in a straight line). The railway's builder drew its embankment wall across every
   street, and the game ends a road where it meets a solid: two dead ends facing each other across 9 m. The same at
   the next street north and at three towards Ebisu. Elsewhere: Meiji-dori's southbound carriageway ended under a
   deck that stood 1.7 m over it; Route 246 ended either side of the JR viaduct, 40 m apart, because the data maps
   it there as a tunnel and the builder drops tunnels; 41 stretches of road in a wall map-wide, 240 m.
2. **Traffic was made on streets that lead nowhere.** A vehicle was put on any street in a ring round the player,
   and only a one-way street with no way on was refused. Of the graph's 596 loose ends, 218 were at the map's edge,
   24 at a wall and 354 inside the map (residential culs-de-sac, and the trunk road's eight ends at the viaduct).
3. **Buses took any street they fitted.** Nothing said where a bus goes.
4. **Nine back streets of Dogenzaka were two-way in the data and are one-way as surveyed.** Overture's segments lose
   a one-way that OpenStreetMap gives with a condition beside it.
5. **Wide junctions ran without their lights.** A junction took a mapped signal only within 22 m of where its roads'
   lines meet; a wide junction's signals are mapped at its stop lines, further back. Miyamasuzaka's crossing of
   Meiji-dori gave way instead of cycling. This did not show while Meiji-dori was cut 70 m south of it. Once the
   roads were joined its cross street starved and the queue stood back through the Scramble to 109.
6. **A driver waited for good on someone standing on the pavement** beside its way: the walk's people stand at the
   corners its drives turn round.
7. **Nothing checked any of it.**

## The survey, and what was taken from it

| Source | What it gives | Licence | Used for |
|---|---|---|---|
| OpenStreetMap, through Overture Maps' segments (`pipeline/game_data.py`, `road_rules.py`, `road_lanes.py`) | the roads' lines, class, one-way, banned turns, lanes, signals | ODbL | the graph itself, as before |
| OpenStreetMap, the API's map call over the map's box, fetched 21 November 2026 (`pipeline/road_osm.py` → `cities/shibuya/roads_osm.json`) | 6,283 highway ways with `oneway`, `lanes`, `access`, `service`, `tunnel`, `covered`; the ways of 113 `route=bus` relations (735 ways: Toei, Tokyu, Keio, Odakyu and the Hachiko community bus); 7 `amenity=taxi`; 86 barrier nodes on roads | ODbL | the audit of class and one-way; one-ways the data lost; the bus streets |
| Toei Bus GTFS (Bureau of Transportation, Tokyo Metropolitan Government; the Public Transportation Open Data Center, `api-public.odpt.org`, no key needed), feed version 20261122 | `shapes.txt`: 34 route shapes inside the map | CC BY 4.0 | the bus streets, beside OSM's relations |
| PLATEAU (the city model already built: `buildings.json`) and the game's collision | what stands where | CC BY 4.0 | whether a carriageway is clear: measured in the game, and held statically against the footprints |

Tokyu's own GTFS is published through the same centre behind a developer key, which this build does not have; its
routes come from OpenStreetMap's relations instead. PLATEAU's road surfaces (`tran`) were not used then: the carriageway's width was the class's. They are now
("From the base", below).

How others do it, and what was adopted:

- **OpenStreetMap's tagging** (the wiki's `Key:oneway`, `Key:access`, `Key:service`, `Relation:restriction`,
  `Relation:route`): a road's direction and who may use it are the way's tags; a bus route is a relation whose
  members are the ways it runs along, in order. Adopted as the authority for one-way, and for where a bus goes.
- **Traffic simulators** (SUMO's "fringe" edges and its `netconvert --remove-edges.isolated`, MATSim's network
  cleaner): demand enters and leaves at the edges cut by the network's boundary, and parts of the network that are
  not strongly connected to it are removed before any vehicle is routed. Adopted: every loose end is classed, the
  ends at the edge are the gates, and a piece is open to traffic only if a way along it leads from a gate to a gate.
- **Open-world games.** The large city sandbox games' path nodes carry flags (a node can be switched off, marked a
  dead end, or closed to ambient traffic), ambient vehicles are created on nodes out of the camera's sight in a band
  ahead of the player and removed behind, and roads are closed with what a city closes them with: barriers, works,
  a police line. A city-building game feeds its traffic through "outside connections" at the map's edge, and its
  well-known jams come from dead ends and missing links, which its traffic tools flag. Adopted: vehicles made only
  on open streets in the ring out of sight; a closed street is named in the data with its reason so that it can be
  dressed and read from the junction before it; quiet streets take no ambient traffic. Nothing of any game's look or
  data is used.
- **Signals.** OpenStreetMap's guidance for a wide junction is to tag `highway=traffic_signals` on each approach at
  its stop line, not on one node in the middle. Adopted in how a junction finds its signals.

## The plan

`pipeline/road_plan.py` writes the decision on the road pieces of `game.json` (`paths.road`):

| Key | Meaning |
|---|---|
| `x: 1` | Closed to cars: the built model stands across it or no car fits along it (the game's own measure, `cities/shibuya/road_measured.json`), or the city closes it by decision (`city.json` `game.road_plan.closed`). Out of the traffic's graph and the routes'. Still painted, still walked. |
| `e: [a, b]` | What each end is where no other open piece joins it: 1 a **gate** (the street leaves the map there: within 60 m of the edge of the roads' extent, or named in `game.road_plan.gates`), 2 a **dead end** (it ends there in the city too), 3 a **closure** (the street goes on and the level closes it: a closed piece lies beyond, or the city names the place). |
| `q: 1` | **Quiet**: no way along it leads from a gate to a gate without turning round: a cul-de-sac and the streets only it serves, a stub before a closure. No traffic is made on it and none turns into it; a route takes it only to a place on it. |
| `b: 1` | A **bus street**: 70 % of it lies within 9 m of a bus route's line. |
| `o`, `ow: 1` | One-way from OpenStreetMap where the data had none. |
| `j: 1` | A piece joined under cover (`game.road_plan.under`): the survey's road goes on, the data left it out. |

Shibuya, as planned (`cities/shibuya/road_plan.json` has the report and every end):

- 4,905 pieces, 360 km. Against OpenStreetMap as fetched: class agrees on all 4,895 pieces matched to a way, one-way
  on 4,894.
- 9 pieces closed (0.8 km): lanes through a block near Hikarie and at Sakuragaoka, streets at Ebisu Garden Place's
  south edge that the model builds over, two residential lanes a house's footprint stands in.
- 363 quiet (23.6 km).
- 1,206 bus streets (97.9 km).
- Ends: 230 gates, 329 dead ends, 2 closures. Nodes by degree: 561 of one, 145 of two, 2,130 of three, 586 of four,
  40 of five or more.
- On a phone the plan is made again on the roads its district cuts (`pipeline/district.py`): 1,131 pieces, 100
  gates, 59 dead ends, 2 closures, 64 quiet, 351 bus streets.

## What was built to make the roads true

- **The Yamanote's bridges over streets** (`cities/shibuya/rail.py` `underbridges()`): where a street of the graph
  crosses the line with 3 m or more under the bed, the embankment's wall is not drawn across it; the bed is carried
  on a plate girder between two abutments, over the carriageway and a footway either side. Six bridges: Miyashita
  Park's street, the next north, three towards Ebisu, and Route 246.
- **Route 246 under the JR viaduct** (`game.road_plan.under`): the four one-way lines that ended either side are
  joined, and the viaduct's solids raised to stand 4.7 m over the road. Closing it there was tried first: all of the
  trunk road's traffic then turned at the junction before, which jammed, and the autopilot's drive to 109 was handed
  back there three times out of three.
- **Footprints stood back, posts out of the carriageway** (`pipeline/road_passages.py`, as before; its loop never made
  the packs between passes, so nothing it carved had reached the page: `tools/road_passages.sh` now does).
- **Lights**: a signal mapped up to 50 m back on a junction's own arm is that junction's; a primary or trunk road
  crossed by a road of tertiary class or above has lights whether the map has them or not; a scramble's turns run
  their length (they gapped out after 4 or 5 s, because a car is seen coming only on the last piece of an arm, and
  109's fork passed one car in 80 s from Bunkamura-dori) (`web/game/junctions.js`).

`tools/road_plan.sh shibuya` makes all of it again in order (join, landmarks, passages with packs between, measure,
plan, measure again, check, map), about five minutes.

## In the game

- **Where traffic is made** (`web/game/actors.js` `respawn`): only on a street that is not quiet and not cut at a
  wall, in the ring 330 to 550 m from the player, a main road four times in five; a bus only on a bus street. The
  gates of a simulated ring are its rim on the open streets; the map's gates are what make a street open.
- **Where it goes** (`web/game/junctions.js`): a junction offers no quiet street while another way goes on; a bus
  takes a bus street where one goes on from the junction.
- **Routes** (`web/game/cars.js` `router`, unchanged): the route line, the autopilot, the rides and the car brought to
  the kerb are all computed on the same graph, which no longer holds a closed piece; a quiet street is taken only
  to a place on it, since nothing shorter passes through one.
- A banned turn is now looked up by the piece's place in `game.json` (it was looked up by its place after the cuts
  at walls, which shifted every index after the first cut).

## The checks

Static, with `tools/check.sh`'s static checks, 3 s (`python pipeline/road_plan.py --city shibuya --check`):

- the plan in `game.json` is the one the roads, the measure and the bus data give now;
- no open piece's line runs more than 3 m through a building's solid that stands on the ground;
- every loose end is a gate, a dead end or a closure;
- no bus street is quiet or closed;
- every place a drive is asked to (`game.road_plan.drives`, the walk's drive errands, where your car starts) is on
  an open road, and each can be driven to from every other.

In the browser, the `roads` target (`tools/check.sh roads`; routed when the traffic, the drivers, the junctions or
the plan change):

- `tools/road_traffic_watch.js`: from two kerbs for three minutes each, no vehicle made on a quiet street, at a wall
  or within 120 m; no bus made off the bus streets, and under 15 % of the buses' time off them; no two vehicles one
  inside the other for over 3 s; no more than three held 150 s; traffic coming in and going out.
- `tools/road_drive.js` with `TO` and `FROM`: the walk's drive to 109 on the autopilot from three starts (the
  Scramble's kerb, the street in the report, Meiji-dori by SKY GATE) and one back across the Scramble, each arriving
  within the errand's 35 m without leaving the carriageway or standing in a wall, and within its time (issue 175).
- `tools/junction_flow.js`: the Scramble's cycle and what each arm passes of its queue ("The junctions' capacity").

By hand: `xvfb-run -a node tools/road_drive.js shibuya 320` drives every piece within 320 m of the start once, a leg
at a time, and fails where no route is found, the car stands 150 s, leaves the carriageway or meets a wall.

## Measured

Five minutes at each of two kerbs at 17:57 (`tools/road_traffic_watch.js shibuya 5`), main before this work against
the branch:

| | Before | After |
|---|---|---|
| Buses' time off the bus streets | 100 % (no bus streets) | 0 to 5 % |
| Vehicles made on a quiet street or at a wall | not known to the game; 1 at a wall | 0 |
| Round Miyashita Park's junction: in, out | 116, 106 | 150, 145 |
| Held 150 s near 109 | 1 | 0 on a desktop's page, 3 on a phone's (12 to 15 before the lights were mended) |

The drive to 109 on the autopilot at 17:57, on a desktop's page and a phone's: from the Scramble's kerb 595 m, 112
and 280 s; from the street in the report 493 m, under the railway, 165 and 106 s (before: no road under the
railway); from Meiji-dori by SKY GATE 364 m, 401 and 155 s.

## From the base: the carriageway as surveyed, the bus on its line, the drive inside the area

Issue 196. The owner's ask (23 November 2026): design the road pipeline again from first principles, so that a player
can drive Shibuya and believe it: every road on the protagonist's routes open, the buses on their real routes, widths
and one-ways as the real network has them.

![The surveyed carriageway under the road pieces](images/roads/widths.jpg)

Drawn by `python tools/road_width_map.py shibuya docs/images/roads/widths.jpg`: the survey's carriageways, junctions,
footways and islands, and each piece's band at the width it now carries (magenta: a piece that keeps its class's).

### What a road is made of, and what the plan had of each

| What a driver believes | Where it comes from | Before | Now |
|---|---|---|---|
| The street goes where it goes | OpenStreetMap's line, through Overture | had | had |
| Its direction | OpenStreetMap's `oneway`, audited (4,894 of 4,895) | had | had |
| **How wide it is, kerb to kerb** | a survey of the road itself | its class's width, in five tables | measured |
| How many lanes | OpenStreetMap's `lanes`, where tagged | by class, taken down by a tag | by class, taken down by a tag or by the width |
| **Where each bus goes** | each route as an ordered thing | any street any route takes | its own line, piece by piece |
| **That the drive asked of you can be made** | the routes, inside the area the player is kept to | reachable somewhere on the map | reachable inside the planned area |

### The survey

| Source | What it gives | Licence | Used for |
|---|---|---|---|
| Project PLATEAU (MLIT Japan), Shibuya-ku road model 2025, `13113_tran_lod2`, as vector tiles from the catalogue at `api.plateauview.mlit.go.jp/datacatalog/plateau-datasets` (`pipeline/road_survey.py` → `cities/shibuya/road_surface.json`) | every public road cut into carriageway (車道部), junction (車道交差部), footway (歩道部) and island (島), from the 1:2,500 public survey (数値地形図, 公共測量成果): 29.3 ha of carriageway, 8.6 ha of junctions, 10.2 ha of footway over the phone's district | CC BY 4.0 | each piece's width |
| OpenStreetMap, the API's map call over the planned area and the traffic's ring, fetched 23 November 2026 (`pipeline/bus_lines.py --fetch` → `cities/shibuya/bus_lines.json`) | 85 `route=bus` relations, each one's ways in the order it runs them (the public transport schema, version 2), with its number, operator and destination | ODbL | the bus lines |
| Tokyo Metropolitan Government, Digital Twin project, 2023 ortho photographs at 0.20 m (sheets 09LD2659, 2669, 2750, 2760; `pipeline/fetch_tokyo_ortho.py`, laid under the ground by `tools/ortho_overlay.py`) | what is painted on the survey's carriageway, and whether an island is raised: the bus stand in front of Hachiko has none, it is one plain laid out in paint (`cities/shibuya/terminal_paint.json`, traced to within half a metre) | CC BY 4.0 (credited on the Credits screen) | the markings a hero level paints that neither PLATEAU's LOD2 nor OpenStreetMap carries |

How others do it, and what was adopted:

- **Survey-first road models** (PLATEAU's own LOD2 road specification; CityGML's `TrafficArea` and
  `AuxiliaryTrafficArea`; OpenDRIVE and Lanelet2, which driving simulators such as CARLA and SUMO read): a road is
  its surface cut by function, and the centre line with a width is only a reference to it. Adopted as far as the
  width: the piece keeps the map's line, and takes its width from the surface. Not adopted: lanes as surveyed
  geometry (the survey has no lane lines at LOD2; LOD3 has, issue 90).
- **Width from tags** (OpenStreetMap's `width`, `lanes`; osm2streets, A/B Street): lanes times a nominal lane.
  Not adopted: 925 of 6,283 ways here carry `lanes` and almost none `width`, and a nominal lane is the class table
  again.
- **Transit in open-world and simulation games** (a city-building game's lines, which are ordered stops with a path
  between; GTFS `shapes.txt`; the city sandbox games' buses, which run fixed node routes): a bus belongs to a
  line and the line is an ordered path. Adopted. Nothing of any game's data or look is used.

### The width (`pipeline/road_width.py`)

Each piece is measured every 4 m: the chord square to its line across the surveyed carriageway, outside the
junctions' own areas (a mouth is wider than the street that comes to it). Where two pieces run in one carriageway
(the two ways of Meiji-dori, a slip beside its road) each takes its side, to half way between the lines. Written on
the piece:

| Key | Meaning |
|---|---|
| `cw: w` | The carriageway's width, kerb to kerb, in metres. Never more than puts the band's edge 1.5 m past the nearer kerb (the line is the map's, the kerbs the survey's, and the two agree within a metre over 83 % of the length); a forecourt or a terminal's apron is a lane across it (14 m one-way, 26 m two-way at most). |
| `st: 1` | A single track: two ways, under 5.2 m, so two cars do not pass. Driven down its middle; no traffic is made on it and none turns in. |

Shibuya, as measured (`cities/shibuya/road_width.json`): 555 pieces, 40.6 km.

| Class | Drawn before | Surveyed: 10th percentile, median, 90th | Length |
|---|---|---|---|
| trunk | 12 m | 4.3, 8.8, 13.2 m (each line of Route 246 its share) | 4.2 km |
| primary | 12 m | 7.8, 9.0, 14.0 m | 2.8 km |
| secondary | 10 m | 7.0, 9.4, 10.5 m | 1.0 km |
| tertiary | 9 m | 7.0, 9.1, 13.5 m | 9.7 km |
| unclassified | 6 m | 4.2, 6.1, 7.8 m | 13.6 km |
| residential | 7 m | 3.6, 4.6, 6.5 m | 9.3 km |

Dogenzaka above 109 is 11 to 12 m (was 9), Miyamasuzaka 12 to 14 m (was 9), the back streets of Dogenzaka and
Udagawacho 4 to 6 m (were 6 and 7). 66 pieces are single track.

In the game one function gives a piece's width (`OEStreets.widthOf`, `web/streets.js`: `cw`, else the class's), and
the five tables read it: the asphalt, the kerb line and the paint (`game.js`), where things stand back from a
carriageway (`streets.js`), a junction's reach, its stop lines and its signal posts (`junctions.js`), where a car
pulls in (`cars.js` `kerbOf`: its side at the surveyed kerb), and whether a ride is on the road (`rides.js`). The
lanes follow (`junctions.js`): a carriageway under 11.2 m two-way or 6.4 m one-way has one lane each way whatever
its class; on a two-way street under 6.8 m each lane's middle is a quarter of the way across; a single track is
driven down the middle.

### The bus lines (`pipeline/bus_lines.py`)

A relation's ways are joined end to end into a line. From where the line first meets a road piece it is walked
through the road graph: at each node the piece that lies along the line ahead (within 7 m on average, the way the
piece may be driven) is the next. Written as `game.bus_lines` (`[{ref, to, by}]`) and on each piece `bl: [line,
step, way, ...]`. The steps are places in an order, not indices, so a piece dropped later (the game's cut at a wall,
a phone's district) leaves the order whole.

Shibuya: 51 lines on 308 pieces, 28.3 km (Toei, Tokyu, Keio, Odakyu, the Hachiko community bus, two long-distance
coaches on the expressway), each matched over its whole run in the area but for a few metres at the ends
(`cities/shibuya/bus_lines_report.json`).

In the game a bus is made where a line runs its way and is that line's (`actors.js` `respawn`); at a junction it
takes the piece with its line's next step (`junctions.js` `choose`); where its line ends (a terminal, the edge of
what the lines were read over) it takes up a line that goes on from there, and failing that keeps to the bus streets
as before. The look-ahead that chooses a car's exit two junctions on was not told the car was a bus: it is now.

### The bus terminals (`pipeline/bus_ways.py`, December 2026)

No bus terminal was in the road graph: `game_data.py` makes the pieces from Overture's segments of the classes a car
drives, and a service road is none of them, while a terminal is mapped as service ways only (OpenStreetMap
`highway=service`, `access=private` or `no`, `psv=yes` or `bus=yes`). At Shibuya's east exit the Toei lines (渋88,
学03, 田87, 都06, 都01, RH01) come in off Meiji-dori under the Ginza line's station, run round the apron past their
stops and go out again; in the game every line ended at the terminal's edge and the apron stood empty.
`pipeline/bus_ways.py` lays the terminals the city names (`city.json` `game.road_plan.terminals`: `[x, y, r, why]`)
from `roads_osm.json`: the service ways a `route=bus` relation runs along that are tagged for buses, and those joined
to them, not a bay along a street (`service=busstop`, the street's own stop). Each run between junctions becomes one
piece `{c: service, b: 1, bw: 1, tb: shut at every hour}`: the timed-access rule `junctions.js` already reads, so no
car is made on it or turns into it while another way is open and the rides' router keeps off it, and a bus on its
line takes it. Where a terminal's way ends with no other there it is joined to the nearest open street within 20 m,
which is split at that point (its second half appended, so no other piece's index moves). It runs first in
`tools/road_plan.sh`, and `pipeline/stations.py` after it: the piers it sets under a raised building keep off the roads,
and a terminal laid after them found them in its lane. Under Mark City the west exit's lane met two (342.6, -1075 and
-1085): the game cut the lane at them as at a wall, and the plan closed it. Under the Ginza line's station one stood in
the east terminal's way in (503.3, -1071.7). Static `decks` (`tools/deck_check.py`) now fails on a pier in a road's way.
Shibuya: the east exit's terminal, 9 ways in one piece of 220 m, its mouths on Meiji-dori's two carriageways (渋88, 田87
and RH01 run it, and the stop at the north shelters, OSM's 56, serves them), and the west exit's under Mark City, 7 ways
in one piece of 128 m off the west exit's street (渋11, 渋63). A terminal's way is one lane (`nl` 1). Junction ids are
unchanged (801, the Scramble, and its neighbours are met before the split pieces). Checked by static `busways` (the
pieces are what the terminals' ways make now; a piece of its with the same ends is kept as `road_fit.py` and
`bus_lines.py` left it).

The west exit's pool (December 2026). North of Mark City, inside Jingu-dori's loop in front of Hachiko, the buses lay
over in a pool laid out in paint (`cities/shibuya/terminal_paint.json`, docs/RAIL.md): the photograph has buses standing
in its bays, and in the game they stood on the street west of it, the pool empty. Its berths are the spaces the
painted bay lines part (`pipeline/traced.py` `berths`: between the two lines and one beyond each, each cut to the
outline's inside 1.4 m from it and kept where it is longer than a bus; the west one is 9 m inside the traced outline and
is left out, so two). The hero level paints the lines from the same module, so the buses stand between the lines it
draws. `bus_ways.py` lays each as a piece of its own (`by`: 1, one way down the buses' axis, `bs`: where along it a bus's
nose stands): driven into off the street round the pool's head on a circle, the widest of 8 to 5.5 m that leaves 8 m of
the berth straight after it and turns 60 to 140 degrees (on each straight of the street, the point a circle of that
radius runs tangent onto the berth's line from is a linear equation's root, so a second run finds the cut the first
made; off the arc at its nearest point a bus turned a right angle in 4 m, and from the junction below the arc it was a
hairpin of 4 m), and left onto the terminal's own way out across the pool's mouth, cut there before it is laid. A
berth belongs to the terminal whose way it leaves by. Shibuya: two berths, swings of 6.2 and 6.0 m off the pool's head.
In the game (`junctions.js` choose, `actors.js`): a bus at its line's first few pieces or its last, at a junction with a
free berth, takes it three times in four; a bus made where the traffic makes its buses out of sight takes a free berth
in range first; in a berth it draws up with its nose at `bs` and stands 2.5 to 8 minutes, then takes up a line where the
berth comes out. Few buses come round to the pool (only the lines out of Mark City pass its head): with a minute or
three of layover and only arrivals, the berths were full a twelfth of the time. `tools/berth_play.js` (the `roads`
check) plays it as a player meets it: three minutes 150 m off facing away, then six watching from Hachiko; it fails
where no bus stands in a berth, the berths are under half full as the player comes, a corner stands over half a metre
past the painted line, two buses share a berth, a bus stands on a minute after its layover, or a berth's hold is kept
by a bus that no longer goes to it. Its average over the watch is reported, not held: no bus drives in while the pool is
watched from 28 m (none in 36 samples; an arrival made 125 m out waits in the junctions south of Mark City, issue 324),
so the average is the luck of how long the two made there stand, 39 to 68 %, and a bar of 40 % on it failed train-4.

### The drives (`pipeline/road_routes.py`, `pipeline/bounds.py`)

The plan's check held that every place a drive is asked to can be reached from every other, anywhere on the map.
The player is kept to the planned area (docs/BOUNDS.md), and the router knows nothing of its edge. Measured: SKY
GATE's kerb is on Meiji-dori's northbound side, which is entered only from the south; the way there from the
Scramble is round the station's west side, along Route 246 under the railway and up Meiji-dori, and it left the hull
of the story's places by 57 m. A player sent there was stopped at the road works with the route line going on.

The planned area is now the hull of its places **and of the roads the drives between them take**, each with 40 m of
room (the easing at the edge, a carriageway, a car): its south edge moves from y -1223 to -1282. `road_routes.py`
finds, for every pair of the places a drive is asked to, the shortest way by road on all the roads and on the roads
inside the area alone, and fails where there is none inside or where the shortest leaves it.

| From | To | Inside the area | Narrowest |
|---|---|---|---|
| 109 | SKY GATE's kerb | 473 m | 9.0 m |
| 109 | where your car starts | 110 m | 9.0 m |
| SKY GATE's kerb | 109 | 241 m | 9.0 m |
| SKY GATE's kerb | where your car starts | 195 m | 9.0 m |
| where your car starts | 109 | 221 m | 6.0 m |
| where your car starts | SKY GATE's kerb | 300 m | 6.2 m |

### Every vehicle has somewhere to go (`web/game/trips.js`)

Asked whether every vehicle now drives by a logic and a path of its own, the answer on reading the code was no. The
game has always asked for `OETrips` (`game.js`: `if (window.OETrips) junctions.setTrips(...)`), docs/GAME.md
describes it, and the file was not in this repository: it was lost when the story was split from the world, the
guard passed in silence, and every car and taxi picked an exit by chance at every junction. A random walk turns back
on itself and circles a block, and the flow on a street is what chance left there.

What each kind of vehicle drives by now:

| Vehicle | Where it is going | How it gets there |
|---|---|---|
| A car, a van, a taxi of the traffic | a place: one of eight gates on the main roads at the map's edge (out of town), or a street by one of the places the map names (into town); seven in ten are bound, by the hour (three quarters into town in the morning, a quarter in the evening) | a field per place, worked out once: at a junction the exit that brings it nearest by road, one 64 m dearer a third as likely |
| A bus | its line's end | the piece with its line's next step |
| Your car on the autopilot, a ride, the car sent for you | the place asked | a route searched on the same graph (`cars.js` `router`) and driven |

The field is a search back from the place over the road graph as it may be driven (one-ways, banned turns, the roads
to keep off, no turning round at a junction). A metre of back street costs 2.5 of a main road's, a surveyed
carriageway under 5.5 m 1.6 times that again, a quiet street or a single track three times: through traffic keeps to
the roads that carry it. A trip into town is over 110 m by road from its place (the car park is round there, not on
the place), and its place is a street of 6 m or more. The first version sent each trip to the nearest back street
and ended it only on that street: thirteen cars at a time made for one lane, and the block behind 109 locked in a
ring, each junction waiting for room in the next (19 vehicles stood 150 s; none after).

`tools/trips_probe.js shibuya 120` (a desktop's page, 17:57, two minutes): 140 of 192 cars bound for one of 18
places; a car coming onto a new piece is nearer its place by road 22 times of 22; none went back onto the piece it
had just left. `tools/road_traffic_watch.js` with the trips on: 0 and 3 vehicles stood 150 s at the two kerbs (three
is the limit; the three wait at 109's lights, issue 175).

### The checks, and what was measured

Static, with `tools/check.sh`'s static checks:

- `python pipeline/road_width.py --city shibuya --check`: the widths in `game.json` are what the survey gives now,
  and no open piece is narrower than a car;
- `python pipeline/bus_lines.py --city shibuya --check`: the lines are what the relations give now, none on a
  closed piece or against a one-way;
- `python pipeline/road_routes.py shibuya --check`: every drive between the places inside the planned area.

In the browser (software WebGL on a session's machine, a desktop's page, 17:57):

- `tools/road_traffic_watch.js shibuya 3`, three minutes at each of two kerbs: each bus on a line of its own, the way
  the line runs, for 94.0 % and 99.0 % of the buses' time (a new line of the check: under 20 % off); the buses' time
  off the bus streets 4.9 % and 0 %; no vehicle made on a quiet street, at a wall or in sight; none inside another;
  none stood 150 s.
- `TO=535,-1078 FROM="372,-1041" node tools/road_drive.js shibuya`: your car on the autopilot from the Scramble's
  kerb to SKY GATE's: 492 m by road with two turns, 210 s, arrived.

Not checked: a real GPU, a phone in hand, Safari.

### Not done here

- **The survey is Shibuya-ku's.** 34 km of streets in the phone's district lie in Minato, Meguro and Setagaya and
  keep their class's width; each ward has a road model of its own in the same catalogue.
- **A bus shows no number or destination**; `game.bus_lines` carries both.

## The ground as surveyed: the hero levels, and the planned area's streets

Issue 196, its second part. The owner's ask (23 November 2026): "Rebuild the road surface of the Scramble's core area
at the surveyed widths too. Follow the actual survey and the real road network; at the very least the protagonist's
radius of action must reproduce Shibuya completely."

A band along a centre line cannot be a road's ground: it has no junction mouth, no corner radius and no island, and
it lies off any carriageway whose middle is not the map's line. The survey's polygons are the ground itself. So
inside the planned area nothing is a band any more: `pipeline/road_ground.py` sorts the survey's polygons by what
the road pieces say of them, and the hero levels, the page's drawing of the streets and the checks all read it.

| What | Is |
|---|---|
| asphalt | the survey's carriageways (車道部) and junctions (車道交差部) that a road piece on the ground runs through |
| shared | those no piece runs through, or only one closed to cars with the crowd's own line down it: a pedestrian street the survey has as a road (Center Gai). Paved, with no kerb |
| walk | the footways (歩道部) |
| island | the islands (島): Route 246's and Meiji-dori's medians |
| a piece's own band | only where the survey has no ground (a private way) |

### Measured before anything was changed

![The Scramble's level on the survey, before and after](images/roads/hero-survey.jpg)

`python tools/hero_survey_map.py shibuya out.jpg [cx cy r]` draws a level's carriageway (cyan) on the survey, its
crosswalks (white) and OpenStreetMap's crossings (yellow), and gives the figures:

| The Scramble's level (r 100 m) | Before | Now |
|---|---|---|
| Carriageway drawn | 6,200 m² | 8,194 m² |
| The survey's carriageway not drawn as one | 3,612 m² | 0 |
| Drawn as carriageway on a surveyed footway | 198 m² | 0 |
| Kerb within the survey's accuracy (1.75 m at map level 2500) | 34 % of 779 m | 100 % of 637 m |
| Mean distance between the two kerb lines | 4.6 m (worst 29.5 m) | 0 |

What that was on the street: Dogenzaka-shita 9 m wide where it is 16.7 m; the road south of the junction, past
Hachiko, drawn as two lanes round a paved island 15 m by 40 m that does not exist (the two one-way pieces' bands with
the gap between them paved); Koen-dori's foot two 9 m bands where one carriageway of 14.7 m is; the road under the
tracks 9 m against 14.4 m. Miyamasu (r 50 m): 2,607 m² drawn, the survey 4,097 m² (the east exit's bus apron).

**The sources against each other.** The five crosswalks were placed from OpenStreetMap's crossing ways and GSI's
aerial photograph. Taken to the surveyed kerbs (`scramble.fit_walk`), nine of their ten ends move 0.01 to 0.82 m:
two independent surveys agree to well inside either's accuracy. The tenth, the south crosswalk's end at Hachiko
Square, moves 2.82 m, more than the survey's 1.75 m, so it was checked against a third: on GSI's seamless photograph
(zoom 18, `tools/aerial_local.py shibuya 365 -1010 45`) the bars run to x 372.5; the survey's kerb is at 371.6 and
OpenStreetMap's way ends at 368.9. The survey is right, and the map's way is short. The crowd waits at the ends of
those ways, so its walkers stood 2.8 m out in the carriageway there: the game now takes the lines kerb to kerb
(`road_ground.x`).

| Crosswalk | Length kerb to kerb | As drawn before | Width (the photograph's) |
|---|---|---|---|
| The diagonal, QFRONT to Hachiko | 31.9 m | 32.0 m | 9.4 m |
| North, QFRONT to MAGNET | 15.2 m | 15.0 m | 9.2 m |
| East, MAGNET to Hachiko | 15.7 m | 16.5 m | 9.0 m |
| South, Hachiko to the Ekimae building | 29.3 m | 25.6 m | 7.8 m |
| West, across Dogenzaka-shita | 17.6 m | 17.7 m | 7.2 m |

Not done: PLATEAU's LOD3 road tiles for the same streets (`13113_tran_lod3`, 3D Tiles; issue 90) were not read. They
would add the lane lines as surveyed; the kerbs are settled by the three sources above.

### The hero levels (`cities/shibuya/scramble.py`, `hero.py`)

- `road_bands(D)` is the survey's asphalt; `junction_area` the same inside the crosswalks' hull. Everything that
  follows the kerb is generated from it as before, and so moved with it: the gutter, the granite kerb, the guard
  pipes, the bollards along QFRONT's forecourt, the lamp posts, the tactile lines' ends, the gully grates.
- The crosswalks end at the surveyed kerbs, and their bars are laid from kerb to kerb where the kerb runs askew.
  Crossings OpenStreetMap maps as marked that lie whole inside a level are painted too (`zebras`), 4 m wide.
- A stop line is read from the road pieces that cross it (`stop_line`): from the line dividing the two ways to the
  left kerb. The table it replaces had the road from the south as one-way and stopped its whole width.
- A piece inside a level carries its surveyed width like any other (`road_width.py` has no exception left), and two
  lanes each way are driven and painted where the survey has room for them (13.6 m two-way, 9.6 m one-way,
  `OEStreets.roomForTwo`): Dogenzaka-shita, Koen-dori's foot, Miyamasuzaka, the station's west side.
- Each level's plan is kept beside it (`cities/shibuya/hero_plan.json`) when it is built.

### The planned area's streets (`game.json` `road_ground`, `web/game/game.js` `streetTexture`)

![The planned area's ground as surveyed](images/roads/ground.jpg)

`python pipeline/road_ground.py --city shibuya` writes the planned area's ground and 60 m round it (25 kB: 5
carriageways, 10 shared streets, 50 footways, 4 islands, the zebra crossings each from kerb to kerb). Inside that ring
the page fills the polygons: footways, shared streets and islands in the paving's tone, a kerb line round the asphalt,
the asphalt, an edge line half a metre in from the surveyed kerb; a piece's band is painted only outside the ring.
Centre and lane lines stay on the pieces' lines, which is where the traffic drives. It costs a phone nothing new:
the same drawing at the same size.

### A line inside its kerbs (`pipeline/road_fit.py`)

The surveyed ground showed what a centred band had hidden. A piece's line is the map's and the traffic drives at fixed
places off it; the road past Hachiko is 29 m wide and the map's line runs 2.5 m from its east kerb, so the lane 1.7 m
to the left of it had its wheels on the kerb, and the ride back to Hachiko set you down with two corners of the car
on the square (`tools/ride_people.js` found it: the first full run of the checks on this branch). `road_fit.py` moves
each vertex of a piece in the planned area square to its line until the lanes driven there have their room on both
sides (half a car, the gutter and a hand past the outer lane's middle), a node once for every piece that ends on it:
92 vertices of 37 pieces, 1.3 m or less but for one of 1.8 m (Meiji-dori by Scramble Square). A street with no room
for its lanes at all is left as it is. The widths, the bus lines and the levels are made again on the lines as moved.

### Nothing stands on the road (`pipeline/stations.py`, `tools/deck_check.py`)

The owner's report (24 November 2026, on the deployed page, frame 3): south of Hachiko the paving ended against a
wide stretch of asphalt that ran up to the face of a low building of shops, with no road in or out of it. The building
was Shibuya's west exit deck (しぶにしデッキ, OpenStreetMap w1333409445: `man_made=bridge`, `layer=1`, 10 m), which the
map's data gives a height and a footprint and no underside: the game built it from the ground up, across the bus
terminal's carriageway, with the road (piece 1693) running through it. While the ground was a band per piece the
paving round it hid that; on the surveyed ground the carriageway runs on to its walls.

From first principles: where the survey has a driven carriageway (pipeline/road_ground.py: its carriageway with a
piece of the map's roads through it), nothing stands on the ground. `tools/deck_check.py` lists every solid with
30 m2 or more, and two fifths of its footprint, on one: 6 in or near the planned area, 10 on the map. `stations.py`
`over_roads` raises each to stand over the road, its underside at 4.7 m (Japan's 4.5 m clearance, 道路構造令 第12条,
and a little more; the west exit deck at 6.0 m, its walkway at the second floor's level as the east side's decks
are), on piers kept off the carriageway where nothing of its building touches the ground. Raised: the west exit deck
(three solids), a structure over the lane at 617,-1003 that a piece runs 29 m through, and four parts of buildings over
back lanes. Two solids past the planned area are lower than a vehicle passes under (a shelter, a kiosk) and are listed,
not raised. Views: `tools/views/deck-196.json`.

Where the grading then reached the ground under the raised parts, it moved 445 nodes, none inside a hero level; at
617,-1003 the ground east of the lane, under what had been a building, now steps down 3.7 m to the lot beside it.

### A deck drawn as a deck (issue 212)

Raised over the road, the west exit deck was still its building's box: walls and rows of windows on piers, a pale
underside that glowed grey over the road at dusk, and nothing down to the footways. Now a solid raised over a road
(`stations.py` `over_roads`, buildings.json `over_roads`) of a building with no foot on the ground and no deeper than
6 m is a deck (`stations.py` `decks`, buildings.json `decks`), and `web/buildings-geo.js` `deck()` draws it as one, in the
cells' own batches (no draws added): its underside in the concrete's grey, lit by its downlights after dark; the
slab's edge, 0.9 m; the walkway; a glass parapet 1.1 m high with its steel rail; and where it is deep enough, a canopy
on slim posts every 7.2 m. Past the middle distance it is its box, as every building is.

Its stairs and the walkways that join it to them are landmarks (`cities/shibuya/city.py` `deck_stairs`), from what
OpenStreetMap maps by the decks: each `highway=steps` on a layer, as a straight flight on its mapped line from the
ground the game draws (`pipeline/levels.py`) to the deck's walkway, its head at the end OpenStreetMap joins to a
walkway up on a layer, 16 cm risers and 30 cm treads, granite on a cast flight with one sloped soffit, steel stringers
and handrails; each `bridge=yes` footway the deck's outline does not take in, as a 3 m slab at the walkway's level with
a glass parapet each side and round piers every 12 m kept off the surveyed carriageway (the deck's arm to its stair at
370,-1103, and the deck to Shibuya Fukuras).

![The west exit deck before and after: from frame 3's place at dusk, from beneath it, from the terminal's footway at dusk, from the air, and its stair by day and at dusk](images/roads/deck-212.jpg)
![On a phone at dusk: frame 3's place and the stair](images/roads/deck-212-phone.jpg)

Not done: the bus bays and their shelters under the deck (the map has no bus stop polygons there: a separate job);
the four parts of buildings raised over back lanes keep their walls (they are rooms over a lane, not decks), not
checked against photographs; the deck at 211,-1151 (a PLATEAU solid with no OpenStreetMap record) is drawn as a deck by
the rule and was not checked against a photograph.

**Walked on, and gone up to (issue 212).** Drawn as a deck, it was still walked as its box: the walking world held the
raised solid from its underside to its canopy, and a flight's treads (0.3 m deep, under the 2 m² a landmark's top must
have to be stood on) and a walkway 6 m up were each a wall, so from the foot of しぶにしデッキ's stair nobody went up. Now:

- `pipeline/stations.py` `deck_openings` writes where a deck's parapet is open (`buildings.json` `deck_open`, by solid):
  at the head of each mapped flight, where a walkway up on a layer crosses or ends at its edge, and along an edge it
  shares with another deck. `buildings-geo.js` `deckRuns` reads it for the glass that is drawn (`deck()`) and for the
  glass a walker meets (`nav.js`, which holds a deck as its slab, walked on at its walkway, its parapet's runs and its
  canopy overhead).
- `cities/shibuya/city.py` `deck_ways` is the one list of the flights and the walkways: `deck_stairs` draws them and
  `deck_surfaces` gives each to the walking world as a strip (`game.json` `surfaces`, `pipeline/game_surfaces.py`),
  claiming its meshes (`p5_deck_steps`, `p5_deck_walk`). A walkway is drawn only outside the decks: drawn whole, its
  glass stood as two walls across the middle of しぶにしデッキ.
- `tools/deck_walk.js` (in `tools/walk_play.js`'s first part, check.sh `walk1`) samples every deck's walkway for a floor
  a walker may stand on, and walks from the foot of しぶにしデッキ's stair up the flight, along its walkway and across the
  deck on its mapped footway: 86 m, on the first run after the change.

### The checks

- `python tools/deck_check.py shibuya`: no solid stands on a driven surveyed carriageway in or near the planned area;
- `python pipeline/road_fit.py --city shibuya --check`: no lane driven in the planned area lies over a surveyed kerb;
- `python pipeline/road_ground.py --city shibuya --check`: `road_ground` is what the survey gives now;
- `python tools/hero_survey_map.py shibuya --check`: every level that draws ground, as built, against the survey:
  its carriageway's overlap, its kerb within 1.75 m, none of it on a surveyed footway, every crosswalk's end on a kerb;
- `python pipeline/road_width.py --city shibuya --check`, with no hero exception.

## The first drive, and the streets inside the playable area

The owner's report (22 November 2026), on the walk at 17:39, just set out: the road ahead ended in buildings with a
lane between them that no car could take, and the car was put on it. "Either move where your car waits so that the
drive from it goes on, or build the place as it is. Change what is on the blade's edge."

What the player meets first is the car: "YOUR CAR [C]" is on the screen from the first second. Measured in the game
(`tools/first_drive.js`) and in the graph (`tools/first_drive.py`), the first drive went wrong in three ways:

1. **The car faced the edge.** It waited on Jingu-dori's southbound carriageway by the west exit (piece 1693, the
   survey's real three-lane road). 105 m south of it the street crosses the playable area's edge, where the road works
   stand (docs/BOUNDS.md), and the only way off it before them, the link round the bus terminal's island (piece 1700),
   is shut to cars from 06:00 to 22:00 (Overture's timed access, `road_rules.py`). So at every hour of the story the
   first drive could only end at the barriers on a one-way street, where no car may turn round.
2. **Lanes no car fits were open to it.** Inside the area, Dogenzaka's back lanes (pieces 1668 and 1686, OpenStreetMap
   `unclassified` and two-way) have 4.4 to 4.6 m between the shopfronts in the built model; the autopilot's drive to 109
   went through one (the alley in the report), and the piece joining them to the Mark City street (1687) led only there.
3. **One-way streets into a dead end.** Center Gai's mouth is 25 m of one-way carriageway from the Scramble into a
   street the data maps as a footway beyond; a lane at the area's north-west corner and a service stub on Route 246's
   north side were the same. A car that took one could not leave it.

![Before and after, from the car's start along the first drive, desktop and phone, at 17:38](images/roads/first_drive.jpg)

What was done, the least change for each:

- **The car waits on the other carriageway** (`city.json` `game.start.car`, its note says why): Jingu-dori's
  northbound side by the west exit, facing the Scramble, 77 m from the junction where Dogenzaka (and 109, and
  Bunkamura-dori past it), Jingu-dori north and the old Oyama road to Meiji-dori all go on. It is 80 m' walk from the
  start, and its ring in the area's hull is inside the edge as it was, so the edge does not move.
- **A parked car inside the drawn asphalt** (`game.js` `kerbPose`): your car, parked or brought to the kerb (C), stood
  with its centre 4.4 m off a tertiary street's line (`cars.js` `kerbOf`), and the street is drawn 4.5 m out
  (`street_ground.py`): half of it on the kerb wherever no hero level draws the ground. Its outer side now stays 0.25 m
  inside the class's drawn edge, and inside a hero level it pulls in only as far as the kerb the level draws, as the
  rides do (#54).
- **The routes never cross the area's edge** (`bounds.js` `closeRoads` marks the pieces `edge`, `cars.js` router):
  when no legal way was left, the router's search along any street let a shut street through at a cost. That is right
  for a street shut at an hour, but wrong for one the works stand across. The autopilot, held in the Scramble's queue,
  turned round and drove out past the works along the Mark City street, 30 m out of the area.
- **The playable area's own pass in the plan** (`pipeline/road_plan.py` `playable()`): inside `game.bounds.ground`,
  a street with less clear width between its walls along most of its length than a car needs (5.5 m two-way, 3.5 m
  one-way; walls raised 3 m or more over the road, and a footprint the road runs inside, are left to the game's own
  measure) is closed, as is a one-way street into a dead end and a stub left leading only into a closed lane, until
  none is left. Closed means the plan's `x: 1`: out of the traffic's graph and every route, still painted and walked.
  Six pieces, 0.2 km (`road_plan.json` `report.playable_closed` names each with its reason). Outside the area
  nothing changes.

**The check** (`python tools/first_drive.py shibuya`, 4 s, in `tools/check.sh`'s static checks): the graph inside the
area as the game drives it at each hour of the story's day (closed pieces out, one-ways, the turns banned at all
times, the streets shut at that hour, the streets that cross the edge ending at the works; a two-way street may be
turned round in where it ends, a one-way never). It fails where the car's drive does not reach the area's main
group, or the main group begins more than 200 m ahead, or an errand's place is not reached from the car, or a street
open to cars inside the area is a one-way into a dead end, narrower than a car needs, or not a carriageway in the
survey (OpenStreetMap: pedestrian, footway, path, steps, a service road with no access). Put back where it was, the
car fails it at 16 hours, 06:30 to 21:30. It prints every drivable dead end inside the area: two culs-de-sac (a
residential lane at the north-west corner, a service road beside Route 246) and the one-way streets that lead only to
the works at the edge (Meiji-dori's carriageways, Route 246, and, from 06:30 to 21:30, Jingu-dori south of the
Scramble): the area's designed edge, said by the works and their line, not a fault of the roads.

`xvfb-run -a node tools/first_drive.js out_dir [WxH] [hour]` opens the walk as a player does, takes the car where it
waits, and drives it on the autopilot to 109's foot and to SKY GATE's kerb, a still every few seconds.

## The junctions' capacity

Issue 175. With the roads joined, the Scramble and the fork at 109 were what limited a drive: the autopilot's 364 m from
Meiji-dori by SKY GATE to 109 took 401 s. Counted at the stop lines as a traffic engineer counts a junction
(`tools/junction_flow.js`: each phase's green, the vehicles into the box per green against the queue that waited, and
the seconds of green the vehicle at the line stood, by its reason), 17:57, eight minutes, the watcher out of the
scrambles' reach:

| | Before | After |
|---|---|---|
| The Scramble's cycle; walk, east-west, north-south | 73 s; 26, 17, 9 | 77 to 100 s as its queues ask (118 at most); 26, 20 to 22, 14 to 25 |
| East arm (from Miyamasuzaka): into the box an hour, of its queue a green, first away after | 77; 2.0 of 2.0 with 62 s of its greens lost to a car crossing the box; 10.8 s | 108 to 151; 3.0 to 3.3 of 5.3 to 5.7; 2.6 to 5.8 s |
| West arm (from 109): the same | 84; 1.6 of 3.6; 13.3 s | 175 to 192; its queue and those that come up behind it |
| The junction beside 109, westbound to 109 | 0 vehicles in 8 minutes: 173 s of its greens waiting on 109's light, 7 m on | 229 an hour |
| 109's fork: down Dogenzaka, from Bunkamura-dori | 104, 15 an hour | 135, 90 |
| Route 246 under the expressway at Dogenzaka-shita: its cycle; the trunk road's arms; the side street's | 17 s, 3.7 s of green a turn; 94 to 259 an hour, 0.4 to 1.3 cars of queues of 6 a green; 50 | 30 s, 13 and 7 s; 152 to 593, 1.5 to 4.9 a green; 152 |

The drive on the autopilot, a desktop's page, the traffic running, each figure one drive:

| | Before | After |
|---|---|---|
| SKY GATE to 109, 364 m | 72, 203, 401 (the issue's), 557 s; a phone's page 155 (the issue's) | 64, 70, 90 s as landed (49 to 127 over the twenty drives before, median 80) |
| The street under the railway to 109, 493 m | 165 s (the issue's) | 106 s (78 to 130 over six before) |
| The Scramble's kerb to 109 by the station's front, 594 m | 112 s (the issue's) | 168 to 253 s while it was built, 90 to 150 of them at Route 246's junction under the expressway before its lights were mended (8) |
| Back across the Scramble, Bunkamura-dori to Miyamasuzaka, 278 m | not driven; the cars of Bunkamura-dori stood | 47, 121 s |

The drive from SKY GATE to 109 at 17:57 after, a still every 8 s, on a desktop's page (69 s) and a phone's (57 s); the
kerbs' crowds wait off the carriageway through the traffic's turns:

![The drive on a desktop's page](images/roads/junctions-drive-desktop.jpg)
![The drive on a phone's page](images/roads/junctions-drive-phone.jpg)

### What held the queues, in the order the count found them

1. **A way across was held from the line to the far side.** A car let into a junction held every movement its way
   crosses until it had left the junction: 43 to 64 m of the Scramble's box, 8 to 10 s. A car turning across the
   oncoming road took that road's whole green, and one late out of the last turn the first seconds of the next (first
   away after 11 to 13 s of a 17 s green). Now a movement holds another only until its car, tail and 1.5 m more, has
   gone by the stretch where the two ways come within a car's width (`junctions.js` `zoneEnd`, `past`): the conflict
   area of SUMO's internal lanes and of an intersection manager's tiles, not the whole movement. In a scramble's wide
   box a bus sweeps its own way 4.4 m wide, not the whole junction. A car's place on its way is followed from step
   to step: the way of the turn from the station's front round into Dogenzaka doubles back past itself.
2. **The stages were set by the arms' bearings, not by what crosses.** The one-way street out of the station's front
   (the Scramble's south-west arm) lay 41 degrees off the east-west road and was put in its turn, though every way out
   of it cuts both of that road's directions. A scramble's two turns are now the split of its arms that crosses least,
   each crossing pair of ways weighed by how often it is driven (`stages`): east-west, and north-south with the
   station's front, which is how the real junction runs. 109's fork came out with Dogenzaka's downhill arm in a turn of
   its own, which crosses nothing.
3. **Two junctions 7 m apart ran on two cycles.** The junction between the Scramble and 109 (806: the side streets by
   Center-gai) has room for one car before 109's line, so a car crosses the two together and needed both green at
   once: 109's turn was 10 s in 60. A junction whose line is within 12 m of a scramble's now runs from that scramble's
   controller (`follow`): the road they share is green through both of the scramble's turns, the side roads and the
   walkers over the shared road have theirs with the scramble's walk. A car from the side road crosses its own
   junction alone and waits the scramble's turn on the short piece; a bus, which does not fit there, takes another
   way out.
4. **A game's cycle.** The turns were 10 and 8 s (17 and 9 as the queues stretched them). With 3 s of amber, 4 of all red and 4 to 6 before the first car was
   away, a turn passed one or two cars: 55 to 84 an hour a lane, against a saturation flow of 1,800 to 2,000. They are
   now the real cycle's (below), run as an actuated signal runs them: 7 s at least, on while the queue is there, ended
   4 s after the last of it has gone, a turn with nobody waiting passed over (never twice running); the traffic's time
   is split between the two turns by the queues that wait as each begins. With you on foot at a scramble's kerb the
   walk still comes next, and the turn that cannot be passed over for you runs 12 s at most. The all red
   between the two turns is 2 s, since what is late in the box now holds only what it crosses.
5. **The Scramble and 109's fork each ran their own cycle, with room for four cars between them.** Once each passed
   its queue, the 29 m of Dogenzaka between the Scramble's western line and the junction beside 109 was what held: the
   Scramble's east-west green filled it in its first seconds and stood full, 109's emptied it into a red, and a queue
   of fourteen on Miyamasuzaka moved three cars a cycle (306 s to 109 in one drive of the check). A scramble joined to
   a greater one by less than 45 m of road now runs on that one's cycle, in step (`coordinate`). All of 109's own
   traffic has the one turn, with the Scramble's east-west (Bunkamura-dori in a turn of its own, with the Scramble's
   north-south, found the road between full every time and stood 150 s); the junction's rule, the longest waiting
   first, shares it. 109's arm from the Scramble is green through both of the Scramble's turns, nothing of 109's own
   moving in the second, so the tail of the east-west green and what the north-south turn sends round from the
   station's front run on through (a bus let round stood in the middle of the Scramble through the walk when that road
   was full). A lag of a car's time between the two junctions was tried first: it cleared the road westbound and left
   the eastbound cars four a cycle. 109's cycle is then the Scramble's, not shorter as the issue put it: on a cycle of
   its own it could not pass its cars.
6. **The signals saw a queue only on the last piece of an arm.** The Scramble's east arm is 25 m from the junction
   before it and 109's downhill arm 9 m: the cars behind stood unseen, their green ended with three of eight through
   or their turn was passed over (a car stood 150 s at the junction before 109). A car is counted for the line whose
   queue it stands in, through the cars ahead and across a junction without lights (`actors.js` `queuedFor`).
7. **A walker and a driver each waited on the other.** One of the crowd sent to the nearest kerb of the Scramble in a
   straight line, 30 m off and across Dogenzaka, stood in the lane at the western stop line with a car before it for
   150 s. The scramble's crowd no longer steps off the pavement outside its walk; one standing in a driver's way off
   the walk is asked aside after 3 s, as the traffic's cars already asked.
8. **A trunk road's junction turned every 3.7 s.** Route 246's junction under the expressway at Dogenzaka-shita (nine
   arms, a box 50 m across) is where the drive from the Scramble's kerb goes round to come back up the station's
   front, and where it stood behind a car held 150 to 195 s (the comment on issue 175: "a bus that stays in the box
   with no reason given"). With a queue on every arm, the rule that nobody waits at a red longer than 10 s gave each
   turn 3.7 s of green in a cycle of 17 with 10 of it amber and all red. Where a trunk road is crossed the longest
   red is now 20 s (`j.red`).
9. **The autopilot read a long red as a jam.** A car stood 40 s was "longer than a red light lasts", and the drive went
   round by another way (213 s). The limit is now the red of the scramble the road leads to, and a wait in the queue
   for a red is not counted as a road that will not clear.

### The real junctions, and what was taken

| Source | What it gives | Standing | Used for |
|---|---|---|---|
| shingou-saikuru.com, "渋谷駅前" (signal 331-06), timed by stopwatch on 25 August 2020 at 18:00, two cycles alike | cycle 140 s: walk 37 s and 10 flashing, all red 4; east-west (Dogenzaka to Miyamasuzaka) 44, amber 3, all red 3; north-south 33, 3, 3. No arrow. Right turns banned on every approach by day | one observer's timing, not the police's | the order of the stages, the split 44 to 33, the walk's third of the cycle |
| ja.wikipedia, 渋谷スクランブル交差点 (citing the Asahi Shimbun, 2016) | up to 3,000 across in one green, every two minutes; a scramble since 1973 | secondary | the cycle's cap, 120 s |
| shingou-saikuru.com, "道玄坂下" (331-05), 26 August 2020 | by day Bunkamura-dori has a left arrow and no full green, its right turn banned; U-turns banned on Dogenzaka 8 to 20 h. Its cycle is in a picture only | one observer's | not adopted: the game's fork passes Bunkamura-dori in the east arm's turn, which crosses nothing of it |
| 交通工学研究会, 平面交差の計画と設計 (as quoted in Nihon University's proceedings, F-17) | saturation flow 2,000 pcu a green hour for a through lane, 1,800 for a turning one; measured values 10 to 20 % lower | the design manual, at second hand | the bar the count is read against |
| FHWA, Traffic Signal Timing Manual, chapter 3 | 1,900 pc/h/lane ideal, about 2 s lost at start-up, 4 s a phase in all | official | the same; the lost time in the drive's limit |
| Osaka Prefectural Police, signal timing | a walker's 1.0 m/s for the walk | official | not adopted: the game's crowd crosses at 1.45 m/s and its walk is the time that takes |

No official timing of either junction was found, nor traffic counts for these streets, nor whether 109's fork is a
separated-phase signal; the game keeps it a scramble as it was. No signal was found between the Scramble and 109: the
game's junction 806 there has mapped signals in the data and now runs as part of 109's.

How simulators do it, and what was adopted:

- **SUMO** (Eclipse, EPL-2.0; its documentation, no code): a turn waits inside the junction on an internal lane for a
  gap in its foes, and conflicts are held at the place two lanes cross; `keepClear` keeps a junction's box free;
  actuated lights run a phase between a minimum and a maximum and end it a gap after the last vehicle (5 to 50 s,
  `max-gap` 3 s). Adopted: the conflict held at the place the ways cross, and the minimum, extension and maximum.
- **A/B Street** (Apache-2.0; its documentation): a stage lists the turns that may run together, none of its protected
  turns crossing another; a stage's time is fixed or variable (a minimum, extended while there is demand); close
  junctions are crossed as one "uber-turn". Adopted: stages made of what does not cross, and the junction beside a
  scramble run as one with it.
- **traffic-simulation.de** (GPL-3.0; read, nothing taken): the IDM's time gap of 1.5 s, which the game's traffic
  already has near (a headway of 2.2 to 2.4 s from a standing queue where nothing crosses).
- **Closely spaced signals** are run on a common cycle with an offset of the travel time between them, so that a
  platoon released by one meets green at the next (FHWA's Traffic Signal Timing Manual, chapter 6; A/B Street's
  signal groups). Adopted: `coordinate`, and its 16 s.
- Not adopted: gap acceptance for a turn across the oncoming road (the turner still goes in its turn of arrival, and
  holds the oncoming road only while it is on the crossing place: 9 to 18 s of 8 minutes at the Scramble's arms).

### The checks

In the `roads` target: `tools/junction_flow.js` with `CHECK=1` counts the Scramble for four minutes and fails on a
cycle over 130 s, on more than a quarter of an arm's queued greens passing nobody, and on an arm that passes under a
third of its queue. `tools/road_drive.js` with `TIMED=1` fails a drive that takes longer than its road at 6 m/s and
one whole cycle of each scramble on its way (118 s at the Scramble; half as much again for 109's fork, which runs on
the Scramble's cycle: a car that comes to it out of the Scramble's other turn waits the walk and the rest), and
the longest red of each other signal on its way: 226 s for the 364 m from SKY GATE to 109. The three minutes the issue
asks were a limit of their own (`@180` on a start) until issue 204: timed on main after issue 196, six drives of seven
were inside them (46 to 161 s) and one took 193 s, with the Scramble's red and then the walk at 109 both met. The figure is the worst an
undisturbed drive can meet: a mean of 8 m/s between lines with a quarter in hand for queues to start, and a car that
comes up to each scramble as its turn ends waits the rest of that cycle. The fourth start drives back across the
Scramble, from Bunkamura-dori to Miyamasuzaka. `TRACE=1` prints
each stand of a drive: where, how long, behind what, at which light; `CRAWL=1` with it every field of the cars round a
stand, and every five seconds the head of the queue it stands in, the light that head waits on and the movements in
both boxes. `tools/drive_repeat.sh n` plays the check's drives n times (`TIMES=` across hours: at one hour the plays
differ little, ten at 17:57 gave five outcomes). `DUMP=1 node tools/junction_flow.js` prints a
junction as built: arms, stop lines, ways across, which cross and where, and where footways cross its arms.

**A queue held one junction back is the next one's** (issue 204). Junction 807, without signals, lies too close to the
Scramble to wait between, and a car at its line crosses both together. It was counted in the Scramble's arm 1 queue
only while the Scramble's light was red. On its green the head car turned right across the oncoming arm and gave way
(`cross`), and from then on neither it nor the queue behind it counted: the Scramble read the arm as empty, cut the turn
at its minimum, and the queue stood a whole cycle more (149 s in 3 of 15 plays of the check's first drive). `actors.js`
`queuedFor()` now counts a car held at a line without signals for the signalled junction just after, whatever holds it
but room, and the head car itself. On the Scramble at 17:57 the cross turn's green went from 13.3 s to 25.8 s, its arm 1
seen queued in 3 greens of 4 (none of 5 before), the cycle 78 to 82 s, the main turn unchanged. The stand is 61 to 78 s
now, once 150: the turner still waits outside the box, at 807's line, for a gap in a free-flowing oncoming stream,
and cannot take the end of the green as a driver waiting in the box does (left on issue 204, with a lamp post at
370.6,-971.9 that `tools/box_posts.js` finds in the carriageway at the Scramble's north exit, where a car of the
north-south turn stood 8 s).

**One of the Scramble's crowd in the road off the walk gives way as a crosser does** (issue 204). Asked to step aside
by a car that has waited on it, one of the crowd strolling or waiting in the road was only given another spot behind
its kerb: it edged on before the car's nose and the car waited on it 97 to 144 s (the roads check's drive back across
the Scramble over its time in 2 or 3 of 8 plays). It now takes the crosser's sidestep (`sideT`) to the car's side, and
one stranded deeper in the box than 4 m from pavement goes to the nearest kerb its crossings land at
(`tools/box_stranded.js`). The drive back: 8 of 9 plays within time after, the one over (by 11 s) a different route
behind a queue waiting on `cross`.

## The traffic round the player: a ring

Issue 204 (and 220's rule, compute spent where the player looks). Counted at Hachiko's kerb (362, -1012) at 17:57 for
five minutes of the game's time at the real rate (`tools/traffic_near.js`), the traffic round the player was six to nine
times sparser than the real Scramble: the nearest moving vehicle at a median of 60 m, one within 30 m in 28% of the
samples, about 220 vehicles an hour into the Scramble's box, where Shibuya ward's 2017 count has about 1,900 at a
weekday peak, 50 to 65 a signal cycle. The 200 cars were spread over the whole ring of 550 m, 0.95 km², and steering
them (a branch routed three in five through the player and put half of them back within 120 m) moved nothing beyond
the count's noise. What an open world does instead is hold its population by distance to the player:

- **The ring.** The traffic is held within `game.crowd.cars_ring_m` (280 m) of the player on foot, a third wider at the
  wheel, and the whole of `radius_m` + 100 from the helicopter, whose eye takes in the map (`game.js` `trafficRing`,
  `actors.js` `ringStep`, `outRing`). A car past the ring by a seventh leaves it only where nobody sees it go (the
  crowd's `seen()`, sight through the buildings included, looked at every eighth frame), and comes back inside the ring
  out of sight, as before (`respawn`: 0.48 to 1 times the ring off and never within 125 m, `MADE_NEAR`, nor where the camera sees). Past the widest ring
  it leaves whatever the eye sees, as before. The far map holds no cars at all.
- **The count by the hour.** `game.crowd.cars` (200) is the peak's count; `cars_hours` the share of it out by the hour
  (the evening peak whole, the small hours a quarter: an estimate in the shape of a weekday on central Tokyo's
  arterials); times the density setting and the frame governor's share (`game.js` `trafficWant`). More come at once,
  each out of sight; fewer leave from the list's end, each only once out of sight (`api.want`); a cut, `api.fresh`.
- **The count by the tier.** A phone has 0.65 of the slots (`CARS_PHONE`, 130).

Measured, a desktop's page, five minutes from 17:57 (main against the ring tried at 240 cars within 240 m, and as landed,
200 within 280 m):

| | Main | 240 in 240 m | 200 in 280 m |
|---|---|---|---|
| Cars on the streets | 200 within 550 m | 239 within 240 m | 200 within 280 m |
| Within 60 m of you, on average | 10.1 | 10.3 | 10.9 |
| Within 120 m | 22.8 | 40.6 | 25.1 |
| Within 100 m (`tools/traffic_feed.js`), and standing | 12.0, 70% (at the light 3.6, behind a car 2.1) | 29.2, 76% (behind a car 13.2, at the light 4.6) | |
| The nearest moving: median, 90% within; one within 30 m | 60 m, 108 m; 28% | 56 m, 84 m; 28% | 61 m, 137 m; 21% |
| Into the Scramble's box an hour | 216 | 300 | 228 |
| The traffic's step a frame (`tools/crowd_cost.js`, self time, this machine) | 3.3 ms | 4.5 ms | |

What the ring shows: the streets round the Scramble now hold their real queues, every arm full back past the next
junction, and moving cars within 100 m double (3.6 to 7.0). The Scramble's own count is no longer the count's to raise:
its arms are full and it passes what its greens let through, 1.7 to 5 vehicles a green at headways of 5 to 9 s
(`tools/junction_flow.js`, 4 minutes from 17:57: 175, 105, 58 and 122 an hour on its four arms in, the head car
standing for a way across its own: "cross by" 7 to 17 s of a green). A real stop line discharges at about 2 s a
vehicle. That is the junction's capacity (above), the next lever for 1,900 an hour (issue 224).

Why it landed at 200 within 280 m: at 240 within 240 m the queues at Hachiko's kerb held the story's ride still, and its
cut on (`rides.js` `skipRide`, `setDown`: the furthest clear point short of the stop) set it down 8 m short, a rail
between its door and the pavement (`tools/ride_people.js`, issue 208's check); once its pickup was never boarded. The
ring and the count by the hour and the tier are the mechanism; the count is raised once the Scramble discharges at a
real stop line's rate, and its queues no longer spill back onto the story's kerbs.

## Knots: who waits on whom (the owner's report, 27 November 2026)

The owner's picture: their car at the kerb by Hachiko at 17:43, and four cars of the traffic standing in the junction
ahead, nose to side, going nowhere. Counted at 17:43 for five minutes of the game's time at the real rate
(`tools/jam_probe.js`: every car within 250 m that stood 30 s or more, the chain of cars it waited on, the junction's
box as it stood), 141 of 198 cars stood 30 s or more, the longest 203 s. Fewer cars did not undo it (120 asked: 90 of
157 still stood, the longest 106 s), nor did main before the ring (#204: 85 of 200, 160 s). What held them were waits
that came back round to where they began, which no light and no rule clears:

- two cars on a 7 m piece between 804 and 807, each the other's car ahead (`held`), and dozens like them, two by two;
- a car let into 817 that queued on its way out, while the car its movement held out of the box was the one its own
  queue waited on (`cross`);
- a ring of thirteen, two of them waiting for room on a way out that the other eleven filled (`room`).

The traffic had a rule for each kind found before, each "after so many seconds, go on" (some forty of them through
`actors.js` and `junctions.js`), and every new kind was a new jam. What a traffic simulator does instead is look at the
wait itself. Every car standing still now names the one car it waits on: the car ahead (`front`), the car whose
movement holds it out of a junction (`xBy`, from `junctions.js` `may`), the car whose place leaves it no room on its way
out (`roomBy`, from `room`). Followed from car to car, a wait ends at a red light, someone on foot, a stop sign or a
car that moves; one that comes back to a car already on it is a knot (`actors.js` `knots`, every half second, one pass
over the cars). Once every car of it has stood 6 s, the one that has stood longest goes as if the car it waits on were
not there (`c.waive`: not braked for, its movement and its room not counted, squeezing past where it must); out of your
sight one of them leaves the traffic instead. SUMO undoes a deadlock by the vehicle that has waited longest
(`time-to-teleport`); here it is found as it closes. The old rules stay; this undoes whatever they miss.

And a car that leaves the ring no longer comes back at the tail of a queue: it is made only where nothing stands on the
40 m ahead of it (`respawn`), so the queues round the Scramble are fed only by what drives into them.

Measured the same way after (17:43, four minutes, your car brought to the kerb by Hachiko and you in it): 51 to 81 cars
stood 30 s, the longest 90 to 104 s, each at a red light of the Scramble or 109's fork or in the queue behind one
(the Scramble's cycle is up to 120 s); 11 to 21 knots undone out of sight, 21 in sight with every knot taken as seen.

Your car and the guard rails: the white pipes a hero level draws along its kerbs were solid on foot only (`nav`
`addFences`), and a car driven at one stood with it through its bonnet (the owner's second picture, Miyamasuzaka's
kerb). They now hold the car's body as a wall does (`nav.pushFence`, `cars.js` `collide`), and only the body's own step
asks: the search for a place at the kerb, the camera and the sound read the world without them, as before.
`tools/car_rail.js` drives your car at the rails of the Scramble and Miyamasu every few metres (in the `ride` check);
with the rails off it went through five drives of six at Miyamasu, now none.

## Why the knots kept coming back (the owner's report, 28 November 2026)

The knots were undone as they closed, and closed again: main's roads check stood a queue 150 s two runs in three. Each
car standing was followed to what held it (in-browser, three kerbs, five minutes each, 17:57): about half of the cars in
the ring stood at any moment, and the rings that kept re-forming had four causes, each fixed where it starts:

- **The short cycle at the peak.** A junction with signals kept its longest red at RED (10 s) whatever came. Busy, its
  greens were 5 s, two cars each, and 8 s of an 18 s cycle went on amber and all red: the queues grew without end and
  spilled back over the junctions before them (issue 175 doubled RED at one junction for it). The cycle now follows the
  load (`junctions.js` `adapt`, as SCATS follows its degree of saturation): a green that ends with its queue still
  standing raises the junction's load a step, stretching its greens and its longest red together up to `LOAD_MAX`
  times; one that empties its queue gives a little back. Quiet, the game's short cycle stays.
- **Poles where the traffic drives.** Signal poles and walk posts were set clear of the carriageways as drawn, but cars
  drive their lanes and their ways across, which cut corners, put a second lane 4.7 m off a road's line, and ease across
  a narrow one-way street a car's width off its middle. 55 poles and posts stood there; a car came to a stand at one in
  the box and held every way it crossed through their greens (junction 1995's queues, 791's). They are now placed out of
  every way across a junction and of the first 20 m of each of its pieces as wide as their lanes lie (`driven`), or not
  at all; `tools/road_traffic_watch.js` fails on any car standing at a signal's pole.
- **A block that only fills.** Behind 109 three one-way back streets (`road_plan` pieces 1694 to 1696) had for their
  only ways out two single tracks, shut to cars from noon to five. The plan counted them through roads, so traffic was
  made in them and sent into them; one car at a time let out, the block went from 11 cars to 20 in four minutes and
  stood in a ring (13 cars, `room` at 809 and 815), and at the shut hours had no way out at all. A way from gate to gate
  is now over pieces that carry traffic both ways at every hour (`pipeline/road_plan.py`: not a single track, not shut
  at some hours, unless a bus route runs along it): 85 more pieces are quiet, the block's among them.
- **Routes for empty roads, and traffic made into queues.** The trips' fields are worked out once, for empty roads,
  and the made traffic was drawn by pieces, so the back streets, cut into many short pieces, took a large share of it.
  A car choosing its exit now counts each car standing on that exit's piece as 18 m more of its way (`choose`, the
  cars standing counted with the knots, `net.jam`), as route guidance sends traffic round a queue; a car with nowhere
  to be keeps to roads that carry traffic; a back street costs five times its length in a field, not 2.5; and a car is
  not made on a piece where cars stand or that leads onto one with two standing, and on a back street one time in four.

Measured the same way, main against this (five minutes, stood 150 s within 250 m): Miyashita Park's kerb 6, 7, 7, 3,
0, 0 against 0 in five runs, the mean speed 11 to 14 km/h; Dogenzaka's foot 0, 29, 7, 0, 6, 30 against 0, 0, 0, the
13-car ring gone; the Scramble's kerb 8 against 0. At the Scramble's stop lines (`tools/junction_flow.js`, four
minutes) 27 vehicles went through on main, 54 now.

## Passing a person (issue 276)

**What was wrong.** The street's watch (`tools/street_watch.js`, telemetry's `watch`) found drivers stopping for a
person in their way but not slowing for one beside it: with the player standing in the carriageway, cars and taxis went
by at 40 to 54 km/h with 0.3 to 0.5 m between their side and the body. A driver read only the people within its own
half-width and 0.15 m of its way. A car stopped for a walker also edged its box 0.12 m into the walker's 0.3 m after
5 s of waiting (a bumper in someone's legs). And a walker of a scramble's square, jammed 3 s on the crossing, went close
along a car's side at 0.12 m from its middle, 0.13 m into its own body, past the corner of a car standing at its line.

**The rule, and what it was taken from.**
- Japan's Road Traffic Act art. 18(2): a vehicle passing beside a pedestrian keeps a safe interval or goes slowly
  (徐行, a speed it can stop at at once). The law sets no figure; the prefectures' police guidance leaves the interval to
  the situation, and from 1 April 2026 failing to pass a pedestrian safely is an offence with its own fine.
- The UK Highway Code (rules 163 and 212, 2022): pass a pedestrian walking in the road with at least 2 m, at low speed.
- SUMO's sublane model (Eclipse SUMO, EPL-2.0): a desired lateral gap per vehicle type, `minGapLat`, 0.6 m by default,
  kept by slowing or moving across. Only the idea was taken: a lateral band with a speed by clearance. No code.
- Open-world games keep their traffic AI unpublished; what reads as right in them is the same shape: a car slows to a
  crawl beside someone in the road and stops short of a body, never touching it.

**What the drivers do now** (`web/game/actors.js` traffic, the constants `PASS_*` and `STOP_SHORT`). For each person
near a car's way (you on foot, the story's figures, the guide, the map's people and the crowd), the car works out how
far its side will pass from the body (box to a 0.25 m body), and how far on it is abeam of them:
- out in the carriageway (in a hero level its drawn carriageway, `nav.carriageway`; elsewhere the road's width): under
  0.55 m it waits for one standing, as for someone in its way
  (after 5 s it edges on, and a walker of the crowd steps aside), and passes one of the crowd walking by at 0.8 m/s
  and does not slow for one walking by more than a metre off;
  under 1 m it passes at a walking pace, 1.2 m/s; from 1 m to 2.5 m at up to 30 km/h at the band's edge. It slows for
  them at 2 m/s² from far enough back;
- you, a figure of the story or the guide on the footway, by the kerb (a corner the car cuts): 0.8 m/s within 0.55 m,
  a walking pace within 1 m, never waited on (you waiting at the kerb for a ride would hold its lane for good);
- beside its body already (someone who stepped up to it): the same speed, now;
- the crowd on the footway is not slowed for.

Two first tries were taken out, because the drive to 109 from Hachiko (`tools/check.sh roads`, start 1) went over its
time in half its plays: holding for every walker streaming past a car's side kept cars in the Scramble's box, and its
next turn waited on them; and slowing for the crowd on the footway by the kerb (also through the road test's 0.3 m past
the kerb, which reads the kerb's front row as out in the road) stood the narrow one-way street north of Hachiko behind
its queues. Slowing out to 2.5 m for walkers crossing by, too, sent cars out of the Scramble's box at a crawl behind
its last walkers, and the queues behind them waited for room.

A stop for someone leaves 0.55 m from the bumper to the body (`peopleIn`, `walkerDeeper` with a length margin for
people, not for posts), and a square's walker going close along a car keeps its body clear of the box (0.27 m from its
middle). Measured in `tools/street_watch.js` (the vehicles faster than 1.5 m/s within 1 m of the player, each stand's
first 2 s left out, when the player has just been put down by a car) and `tools/traffic_walkers.js` (a stopped car in
a walker's body, and a bumper under 0.5 m short of one). The numbers are on issue 276.

**A ride's driver too (December 2026).** The rule lived in the traffic's loop alone. A ride's driver (`cars.js`
chauffeur, `rides.js` peopleOnWay) braked for someone on its way and for nobody beside it, so it came round the
Scramble at 6 m/s past its crossers and one stepped into its bonnet: ride_people's "a car in a person", the cause under
25 failures read as one about the ride's time (`docs/FAILURES.md`). The rule is now one function, `OEActors.passPerson`,
which the traffic and a ride's driver both ask: in its way the gap, beside it out in the road the speed it may pass at,
left in the driver's `st.pv`. `tools/ride_pass.js` (the `ride` target, ride1) sets you in the road a metre from where
a coming ride's side will pass, every run: 1.6 m/s abeam of you, where the ride before passed at 10.
A ride's driver also reads whoever stands beside its whole body (its box of people to ask takes in the car as well as
its way ahead); the traffic's keeps the way's points and 4 m, as box-room's gate was measured with: given each car's
body, every car in the Scramble's box crept for the crowd streaming past its back half and they stood in the box in
turn (`tools/box_full.js` at 803, 13 December 2026).

## The one-way street north of Hachiko, and cars half way across (after issue 276)

The roads check's drive to 109 from Hachiko (start 1, 599 m, four turns, a 289 s limit) ran 217 to 398 s on main, half
its plays over. Its long stands were all one queue: the one-way street north of Hachiko from junction 802, 4 m short of
the Scramble's line, back past 812 and 813 to 814. `tools/street_jam.js` watched that street from the traffic's own state
(each car stood 8 s and more: its lane, the lane its way needs, what it waits on; `HEAD=802:2` the head car at an arm's
line each second, with the Scramble's phase and each arm's counted queue). Two causes, both at the source:

- **A far car's queue counted on the frames it skips.** A car far off or out of sight steps every second or fourth
  frame (`every`), but the signals rebuild each arm's queue from the traffic every frame (junctions.js `update`, `a.qn`
  from `a.qn1`), so the queue a far car stood in read empty on the frames it skipped. The signals sample that count on one
  frame: whether a turn is wanted as the last ends (`need`), and a scramble's split as a turn begins (`gNow`). So the
  Scramble passed over the turn of the street whose queue stands behind 802, and gave it its shortest green when it came,
  one or two cars a cycle. Each car now keeps what it counted in its last step and counts it every frame (`countQ`, the
  fields `qArm`, `qFull`, `qLost`, `qA2`, `qLA`), at every signalled junction.
- **A lane that ends at a junction, taken from the junction before.** Junction 812's one way on goes from the street's
  second lane, 48 m past 813, and 813 let cars in from either lane: half came to 812's line in the lane that ends and
  waited there for a gap in a queue that stood (60 to 100 s; a bus 337 s). A way onto a stretch under 60 m (the length a
  car needs to move across, as for `room` in junctions.js) whose next junction sends every way on from one lane is now
  given from that lane alone (junctions.js `oneLaneOn`), so cars move across while they still move. A car stood 6 s near
  its line with no gap into the lane its way needs takes a way out its own lane has (not a bus, which runs its line),
  as a driver does who finds no gap (`laneGaveUp` in `stats()`).

Six plays of start 1 each (`tools/drive_six.sh`): main 249, 336, 352, 398, 280, 217 s. With both causes fixed, 42 plays
over the same code and the change below: mean about 200 s, three over the limit (293, 312, 315 s). The stands left are the
Scramble's own red, 109's fork (junctions 800 and 803 on the Scramble's cycle) and junction 938's red.

**Cars drawn inside each other.** Main's street watch saw two cars one inside the other for over 3 s on Meiji-dori at
522,-691 (run 798). `tools/road_traffic_watch.js` now records each overlapping pair as it begins, with both cars' last
6 s, and lists the overlaps of a second or more (`brief`; `tools/inside_watch.sh` plays a stand several times). Every
one seen had one car part way across into the next lane with another beside it:
- held 1.5 s part way across, a car was turned back into the lane it came from with no look at that lane, into a car
  come up there meanwhile; the two ways crossed, the one in the lane went first by the rule for crossing ways and drove
  into the body half in its lane (run 798's pair). It now turns back only into a clear lane (`laneBack`, `laneBackHeld`);
- a lane change asked for room at the target place on the changer's own speed only, so a car coming up in that lane
  caught it half way, the two side by side, each holding the other. The car coming up must now be able to stop short of
  it, braking at 3 m/s² after half a second for an overtake, at 4 m/s² after 0.3 s for the lane its way needs: MOBIL's
  safety criterion (Kesting, Treiber and Helbing, "General lane-changing model MOBIL for car-following models", 2007;
  the criterion only, no code);
- a knot of two was undone by letting the one stood longest go as if the other were not there, which drove a car into
  the corner of one half across. Of two, the one whose own way is clear of the other's body goes.

Four plays of 6 min at 470,-722 each: main 0 overlaps over 3 s and 2 of a second or more; the branch with the first
cause alone fixed 2 and 4; with all three 0 and 0. Cars caught half way and refused the turn back fell from 41 to 104 a
play to 1 to 14.

**A bus at junction 803's kerb.** Run 774 counted a bus with waiting walkers inside its box at 803 (82 steps stopped,
22 moving). That run predates #276's stop-short rules. With the street watch at 803's two stands for 450 s each
(15 minutes of world, the player on the kerb and in the road), main since #276 and this branch both count 0 steps of a
bus into a walker, stopped or moving; `tools/bus_kerb.js` (each bus that passes the kerb, its nearest body) found the
buses turning there 2.1 to 2.7 m clear of the kerb's waiting crowd on this branch. On main one bus stood held in 803's
box as the walk began and its crossers passed it at 0.02 m.

**A signal pole at the mouth of a one-way street.** With the signals now giving the far side streets their turns, the
roads check's watch at 470,-722 found cars turning from junction 1995's side street (arm 3) into its one-way arm 1 stood
at a signal pole there (1 in 1 on the runners, 2 in 4 plays here; never on main). Arm 1 is one lane 4.1 m wide set 1.7 m off
its line; the pole stood 3.42 m off the line, outside the band `driven()` keeps poles out of (3.22 m), but a car turning
in from a two-way street comes out of the box a lane's width out on the far side of that shift and eases across after.
`driven()` now keeps that place clear too, over the metres a car leaves the box by, for each one-way arm a two-way arm of
the junction turns into: the poles kept out of the traffic's ways go from 55 to 63 over the map (two of the drawn poles
moved about 3 m, both over 450 m from the Scramble). Why a car comes out there and not in the exit's lane, as the
junction's ways have it, is a follow-up.

**Measured on a phone** (`tools/crowd_cost.js` 390x844): the traffic's update 1.51 and 1.68 ms a frame on main, 1.65 and
1.64 on this branch; one layout each for the walkers and the cars.

## The crowd's gate, a car's way across its box, the line by 109, and room behind a queue (December 2026)

Issues 277, 285, 251 and 224, each fixed where its cause was made, each with a check that fails on its kind.

**The crowd in a solid or a pole (277).** The square's walkers were gated on walls and posts (`plazaStep`), but a footway's
walker was not: `wallFree` looked for a wall beside its line at two points only, where it was and 1.5 m ahead, every
third step, so a thin solid between them was never seen (a walker at 1.8 m out on Hachiko Square stood with its middle in
a hero level's fine solid every run), and the junctions' signal poles were left out of what it steered round, so the
footways' walkers walked through them. Two moves of the square's walkers (out of the player, and apart under umbrellas)
had no gate either. Now every step of the crowd takes the one gate (`actors.js` `intoSolid`): never deeper into a solid or
into a post of any kind, the signal poles among them, as a gate and not a push, so that nobody beside a pole at the kerb is
pushed out into the road; and `wallFree` samples every half metre. `tools/street_watch.js` counts walkers in a solid
and in a post together and fails over 0.5 s a minute (it counted solids alone, at 1 s). Measured at the six places the
issue named, 8 minutes of a phone's world each: 11 steps in a signal pole on main, 0 on the branch; at the Scramble's
west stand alone 14 on main, 0. Walkers held at a pole now wait behind it, a few beside a car held at its light
(`tools/walker_at_car.js`); none moves into a car.

**A car off its way across a box (285).** A junction works out each movement's way across its box (`wayOf`), and keeps
the other movements and the signal poles out of it (`driven`). Across an ordinary junction the way kept the arm's lane
place to the far line; across a scramble it eased to the exit's lane (issue 175); and the car did neither, holding the place
it went in at (`keepIt`) and easing across only on the piece after. So where a two-way street turns into a one-way one whose
lane keeps to its middle, the car came out of the box a lane's width off its way, at junction 1995 into the pole at its
mouth. The place across a box is now one function, `junctions.js` `wayOff`, from the arm's lane to the exit's lane by how far
along the way the car is, and both the way and the car (`actors.js`, `c.boxD`) read it. The car takes the way's place as
it is, not eased at a lane change's rate (through a short box at 13 m/s the way crosses faster than that), and whatever the
rule for a car straddling the middle of a two-way road says (that rule took over part way across 1995's inner piece and
counted the car's way from its start again). `tools/box_way.js` runs the world at three stands (junction 1995, the
Scramble, 109) and measures every car in a box against its way, across it and along it only (a bus, which swings wide and
for which the junction sweeps 4.4 m, and a car from a lane its exit is not laid for, #144, which has no way, are counted
apart): main 4.4% of car-steps over 0.5 m off, the farthest 1.8 m (1995's 3>1, 109's 801 and 811); the branch 0 of 26,520.
It is in the `roads` check (2% and 1.2 m at most). The widening of `driven()` at one-way mouths (branch `pole-hold`) is
not needed for this. `tools/mv_trace.js` follows one movement's cars step by step across their box.

Then box_way failed once on a runner (train-3, December 2026), and never in 12 plays here of main and of the train: a car
out of the Scramble by arm 2 (3>2) 1.6 m off its way, with 20 m counted across (`c.boxD`) where it had crossed some 40, its
place across still the way's start (lo 0). Its reason was "walk", caught in the box as the walk came on, so
`tools/walk_crawl.js` stages that: a car part way across the Scramble's box on each movement, and the walk put on there
and then. Every movement crawls out on its way, 0.3 m off at most. The crawl was not the fault; the count was. `c.boxD`
was summed from the car's speed. It ran on while the car stood, 1.3 m in 27 s held in the box, and lost part way (null
for a step) it began again at 0. On the arm's own piece the count is read again from where the car stands, so a loss
there heals; on the exit's piece, still in the box, the car is put back at its way's start and eased across the
rest of the way that much behind. Staged once on the exit's piece, with the walk on, main's car was 1.77 m off at the
same place as the runner's. The count is now read from where the car is: the way's pieces before the one it is on and
how far along that one (`acrossAt`, as `wayLen` counts the way). The staged loss is 0.17 m off. Read off the way's own
points instead (the first try), a turn's inner side was read short and the car put 0.6 to 0.74 m off it at junction 1997
in two plays of three, where main had none. What lost the count on the runner was not seen; read from where the car is, any loss is made good at the
next step. walk_crawl is in the roads check, each movement once with the count kept and once lost; its counterexample
`roads.walk_crawl` sums the count again.

**The line and the stop line by 109 (251).** The street from the north to 109's fork (game.json piece 1664; the issue's
1650 before the pieces were numbered again) had two faults, both from the survey's ground against the map's line:
- the line ran 1.0 m from the surveyed east kerb with a building 1.7 m to its west. `pipeline/road_fit.py` moves a line
  inside its kerbs, but refused any move nearer a wall than 1.6 m, so it left this one where a car's corner was over the
  kerb. A line nearer one kerb than a lane needs, with a wall short of the other kerb, is now moved to the middle between
  that kerb and the wall, never past it. Its `--check` found 10 vertices on four pieces (1664, 1695, 1726, 4104); the fit
  moved 13 vertices, 1.4 m at most.
- its stop line stood on a footway: the survey lays the footway across the street's mouth (歩道 carried over a side
  street, the carriageway surveyed on both sides of it), and the cars at the light stood on it with three corners off the
  drawn carriageway. `pipeline/road_width.py` now writes `fw` on a piece, how far from each end a footway laid across its
  mouth reaches, and a junction's stop line on that arm stands behind it (`junctions.js`). Eleven pieces have one.

`tools/traffic_kerb.js` (4 minutes at the Scramble): the issue's place had 26 of main's 39 car-seconds over the kerb, and
none on the branch. What is left is a different place: a car queued inside junction 803's box on its way to Dogenzaka has
a corner over the hero level's drawn kerb where the survey has the junction's floor (followed in its own issue).

**Room behind a queue that moves (224, tried and taken out).** A car is let into a box only with room for it beyond
(`actors.js` `room`), as the law asks (Road Traffic Act art. 50: not into a junction where one would have to stop in it),
and the room is measured from where the car ahead stands. Counting the room a car ahead driving away would make (1.5 s
of its pace, 6 m at most, then no more than its own gap and next stop line) took the Scramble's arm 0 from 5.1 to 3.3 s
between cars, but cars followed moving queues into boxes and were caught there when the queue stopped beyond: on main
the roads check's drive to 109 took 321, 376 and 406 s in three of five plays (289 at most), and one stood 129 s in a
knot in junction 938's box. With the rule off, six drives of six took 99 to 237 s, and with the box way off instead
(the rule on) 210 to 265: the rule was taken out again. `junction_flow.js` with `CHECK=1` (the `roads` check) fails a
scramble whose main arms' queues, pooled over six minutes, go at more than 4 s a car at their lower quartile. Not
at their median, as it first did: the headways fall in two, most cars at 1.8 to 3.8 s and a few at 10 to 26 s where a car
waited at its green for a walker still in the box or for room on its exit, and the median of some 13 lay between the two,
3.5 s on this machine and 7.5 s on a runner for the same commit. The fault this check is for had every car at 5 to 9 s;
the long waits are their own causes, still open under issue 224.
Issue 224 stays open: the main arms' queues were 1.5 to 7.7 cars at a green's start in these minutes, and the largest
loss is a turn across the other main arm (`cross by 3>0`). The real junction bans right turns on every approach by day
(the table above, one observer's timing), which the game does not; whether to adopt that is the owner's call.

## Lanes with no way on, a zip, and room through a junction without signals (issues 224 and 306, December 2026)

**What held the Scramble's arm 3.** `tools/arm_feed.js` follows every car that goes into a junction's box from one arm
back over the 40 s before, with what it stood for and where. At the Scramble's arm 3 (from the east, one lane), the
queue at the line was one or two cars, 2.4 s apart; the rest of it, 8 to 10 cars a green, stood back past junction 1974,
which has no signals: 47 m of road between the two lines, of which the two junctions' stop lines take 31 m, leaves 16 m,
two cars. Each car at 1974's line waited until the one ahead stood clear by a car's length (`room()`, counted from where
it stands), then drove 34 m to the Scramble's line, and the arm let a car away every 4.9 s at the line. And 1974's arm 0
has two lanes whose one way on went from lane 1 alone: lane 0's cars stood `lane`, 48 car-seconds in 8 minutes.

**What held 109's fork (306).** `junctions.js` `exits()` gave each lane with no way on the way nearest straight ahead,
then narrowed it to that lane alone where the road beyond has one lane: narrowing it for lane 1 took it from lane 0.
Junction 800's arm 2, the 26 m between 109's fork and 800, sent its way on from lane 1, and the cars turning onto that
piece from the fork's arm 2 come in lane 0: they stood there for good. `tools/fork_flow.js` (8 minutes): the fork's arm 2
sent 0 to 2 cars onto that piece, its arm 1 33 to 44.

**The fixes, at the source.**
- *A lane on a short piece keeps a way on* (`exits()`, `ZIP_RUN` 40 m): where narrowing the way to one lane would leave
  the other lane with no way on, and the arm's piece is shorter than 40 m, both lanes keep it. On a longer piece the
  cars move across on the way up to the line, as a road that narrows is driven (`actors.js` lanes, up to 150 m before
  it). Zipped on the longer pieces too, junction 812's arm 2 (48 m) had cars caught in its box, and the drive to 109
  failed three times in six; with the 40 m rule, six of six within their time.
- *Two lanes into one zip* (`conflict()`, `past()`, `zips`): two movements of one arm from its two lanes into a road with
  one lane are ordered, and the second goes once the first, tail and all, is by where their two ways come together, then
  follows it out. Held until the first was past the last place they were near (as crossing movements are), the second
  waited for the whole way across, and the fork-flow branch's first try at 306 lost a fifth of the fork's cars. A bus in a
  zip follows the car ahead as anyone does: held out while any car from the lane beside it was in the box (the rule for a
  long vehicle), a bus at 812 stood 112 s.
- *The room on a way out is the longest waiting's, from the lane beside it too* (`actors.js`, `rwC`): the claim of a car
  at its line waiting for room is kept while it waits for the movement into the same way out too (the fork-flow branch's
  change: at the fork, arm 2's head alternated between `room` and `cross` behind arm 1's cars going straight into 1649 and
  lost its claim each time), and the car in the other lane of the same arm gives way to it after 5 s (a bus at 1974
  needing most of the 16 m stood 78 s while the cars beside it took each car's length).
- *Room through a junction without signals, into a green* (`actors.js` `greenOn`, `roomOn`): a car on the way out moving
  over 1 m/s leaves the room it makes while the car behind crosses the box, 3 s of its pace and 12 m at most, where the
  junction the car goes through has no signals and the way out ends at a signalled line that is green with 10 s or more
  of it to come. The queue goes through the junction behind as one. Not at a signalled junction: counted out of the
  Scramble's box too, its arms stood for room at their lines half as long again, and counted into every exit (issue
  224's first room rule) cars followed queues into boxes and were caught when the queue stopped at a red beyond (junction
  938, the drive to 109). Not bounded by the leader's own gap: in a queue just moving off the gap is a car's spacing.

**Measured** (main against the branch; 17:57; the Scramble 12 minutes, `tools/junction_flow.js`; arm 3 10 minutes,
`tools/arm_feed.js`; the fork 8 minutes, `tools/fork_flow.js`; the roads check's drives played here):

| | main | branch |
|---|---|---|
| the fork's arm 2 onto 1649, 8 min | 0, 2 | 9 |
| the fork's arm 1 onto 1649, 8 min | 33, 44 | 32 |
| through 800 onto 1648, 8 min | 33, 44 | 41 |
| arm 3, the median between cars in a green | 3.3, 2.9 s | 2.4, 7.6 s |
| the Scramble's main arms, pooled, median between queued cars | 3.3 s | 2.5 s |
| into the Scramble's box, 12 min | 122 to 131 (four plays) | 140 |
| the four drives, three plays each | 12 of 12 | 11 of 12 |
| the drive to 109 from start 1, six plays | 5 of 6 (91 to 260 s) | 6 of 6 (148 to 231 s) |
| two-lane arms on a piece under 40 m with a lane with no way on | 3 | 0 |

The one drive over its time on the branch was start 4, behind the fork's arm 2 queue, which on main never moved: its
cars stood in lane 0 for good and the drive's car, the autopilot calling its own green, went by them. `tools/lanes_on.js`
(the roads check) fails a short piece's lane with no way on. A 12-minute sample of the Scramble varies by 10% and more;
one play of arm 3 on the branch read 7.6 s, its cars standing for room at the Scramble's own line.

**Issue 224 is not done.** Its own bar is 2 s headways and 8 to 15 cars a green on the main arms, the box well over 1,000
an hour. The main arms carry 5 to 7 cars a green, and arms 0, 1 and 4 have short queues at their greens (1.6 to 3.3 cars):
what comes up to them, not their discharge, now sets what they pass. What is left: the Scramble's exit 2 (31 m, 0.4 m of
it between the two junctions' lines, into junction 811, which has no signals), the long waits at a green for a walker still in
the box and for room on an exit, and the demand round the Scramble (#204's ring).


### The lane a car lands in (issue 306, the rest)

With the zip, 49 lanes of 552 two-lane arms still had no way on, and 24 of those were on a stretch under 60 m.
Most of them are deliberate: a second lane in another arm's way ends before its junction (`prepare`), and its cars
are expected to move across in time. But 13 ways in from the junction before landed their cars in that lane, with 24
to 55 m to move across in a queue. There were two causes.
- **Order.** `oneLaneOn`, which lets a way onto such a stretch go from the one lane the next junction's ways on leave
  from, read the next junction's exits before that junction had ended its second lane. So 1470 let its cars in from
  both lanes onto the 24 m to 1471. The next junction is now prepared first. A junction still being worked out further
  up the stack (two prepared each from the other, 1779 and 1776) answers "not yet". Such a way is answered, and its way
  across redrawn, once that junction is done (`landLater`).
- **The lane given back.** The arm's other lane, left with no way on, is given this way back by "every lane has a way
  on", and kept the lane index it came by. So every car of such a way now lands in the stretch's one lane, whichever
  it came from (`e.land`): its way across ends there (`wayOff`), it takes that lane coming out of the box (`actors.js`),
  and the two lanes zip into it in the box (`zips`), as into a road narrowed to one lane.

`tools/lane_strand.js`, in roads, reads the graph with every junction prepared, and fails on any way in that lands its
cars in a lane with no way on at the next line of a stretch under 60 m: 0 of 24 now, 12 without `land`
(`roads.lane_strand`). 803's arm 2, the issue's first case, was already flowing on train-5 with the zip: fork_flow,
8 minutes at 17:57, put 22 cars onto 1649 from it on the base and 18 with this change, against 5 when the issue was
opened. That difference is one play's spread. box_full, box_lanes, junction_flow and the four timed drives pass.


### A follower's side road into its scramble: the early slot (December 2026)

A junction run from a scramble beside it (`follow`: 800 from 803, which is on 801's cycle) gave its side roads their turn
only in the scramble's walk, when the scramble's arm on the road they share is red. Measured at 17:57, 800's side road
turning onto the 7.6 m to 803, and 803's arm on it, were green together 0 % of the time. A car a cycle got onto the 7.6 m
and waited there for 803's green; the next waited a whole cycle more. The walk's drive from 477,-726 stood 47 to 118 s
at 800 and ran over its limit in a third of its plays.

For every follower:
- **Held in the walk.** A side road's turn onto the shared road, toward its scramble, is held in the scramble's walk
  (`light`): it cannot clear there. Its lantern is red, and its turns away go on a green arrow lit for their own
  direction (`arrow`, and an arrow lantern built for such an arm).
- **The early slot.** Its green is an early slot in the shared road's turn while the scramble's arm on that road is green
  and past its minimum: once a cycle, 6 to 12 s while the side road has a queue (the traffic's count, or your car at the
  line, `want`), with its own amber and all-red either side. At 20 s, twice a cycle, the shared road gave the side road
  43 s of each cycle at 17:57; with the cap it gave 11.3 s.
- **The leaders untouched.** The scrambles' plans are not touched: `follow` writes only the follower.

`tools/follow_slot.js` (roads) puts two cars on each such side road, bound onto the shared road and through the
scramble. Each must be through within two of the scramble's cycles: 25 and 30 s at 800. It records every scramble's
phase times without the slot and with it (`setEarly`), and asserts each walk to the second. It is held at 27 s at 801
and 803, 15 at 767 and 799, 16 at 760. Its counterexample `roads.follow_no_slot` (follow without the slot): no staged
car through in 360 s.

**The arm from the scramble keeps its green in the slot.** First the slot stopped all of the shared road's turn at the
follower, its arm coming from the scramble too (800's arm 2, the 7.6 m from 803 draining west). Held so, the 7.6 m
filled, 803's ways onto it waited for room, its arm was counted full (`coordinate` leaves a full arm's queue out) and
its turn could be passed over. The train's roads (train-5 ad78386a) stood 804's queue 150 s behind 803's arm 1, read
red from 21.5 s to 151 s. That arm's cars cross nothing of the side road's turn into the scramble, so it keeps its green
through the slot (`light`), and nobody walks across its road then (`walk`); the side road's turn crosses that crossing.
follow_slot fails where the arm is held in a slot (`roads.follow_slot_drain`: held 50 s). The 150 s stand itself was
not seen again in 8 plays of the street watch, 5 before the change and 3 after; it is rare, and this is the cause the
logs and the rules point to, not one seen twice.

**An arm with a queue has its green within its cycle.** That is the invariant the 804 stand broke, whatever began it, and
the street watch now holds it over its minutes. `tools/road_traffic_watch.js` reads each signalled arm within 250 m every
half second: how long it has stood red with a queue at its line (`a.redQ`, junctions.js `update`). It fails where that
outlasts the junction's cycle and 10 s (OWED_MARGIN; a follower's cycle is its scramble's). In clean watches the closest
arm came within 3 to 17 s of its cycle (799 arm 3, 59.7 s of 63; 800 arm 0, 96.7 of 113). 803's arm 1, 130 s on 113,
would have failed it. Its counterexample `roads.owed_green` takes the early slot away: 800's side road is red with a
queue 209 s on a 113 s cycle. In `coordinate`, a full arm (its head waiting for room) is counted again once its red with a
queue outlasts the greater scramble's cycle (`owed`). That one is a guard with no counterexample of its own: taken out, the
watch does not fail in a play, since `missed` already gives a passed-over turn its run in the next cycle.

**799's reds.** 799's reds came out longer in the run with the slot: 0r 2.7 to 7 s and 1r 4 to 17.3 s at the mean. Those
are its all-red holding for cars still in its box, not its plan. The tool plays "without" first and "with" after it, in
a fuller street, so the two runs differ by the clock as well as by the slot; this is recorded, not attributed.

**Measured at 800.** Over 10 plays of the drive's start 2 with the slot, before the route changed under it: the stand at
800 fell from 49.8 s (12 plays without) to 27 s at the mean. What remained over the limit stood in the Scramble's arm 3
queue and in a reversing car's knot on 1649, the stray work's.

## Footways inside a carriageway (December 2026)

The Scramble's cycle ran over 130 s on the runners, its arm 0's head held 55 s at its green by walkers in the road
(`tools/junction_flow.js`: 2.4 of the crowd in the carriageway at a time in the traffic's turns, 14 at most). Within
400 m of the Scramble 1,899 m of the crowd's footways lay in a road away from a signalled crossing (`tools/footway_road.js`).
Of that, 1,061 m crosses a road where no crossing is marked: there the crowd already waits at the kerb for a gap (no car
within 3.5 s) and crosses a major road only at a crosswalk (`actors.js` `roadEntries`). The other 838 m ran along a road
inside it: OpenStreetMap's pavement drawn inside the survey's carriageway (south of the Scramble footway 2223 lay 5.5 m
from piece 1670's line, whose surveyed carriageway is 14 m), and its walkers walked in the road at any time.

`pipeline/footway_clear.py` (in `tools/road_plan.sh`, after `road_width.py`) moves each point of a footway that runs along
a road inside its surveyed carriageway square out to the edge and 0.9 m more, a point shared by several footways once for
all of them; less where that stands in a building, and not at all where even the road's edge does (a street with no
pavement, its walkers at its edge: 48 points), nor where it would be in another road, nor more than 6 m. Only where the
survey has the carriageway (`cw`): a class's width is a guess, and over the whole map with class widths 3,692 points would
have moved, many into buildings. 363 points moved (median 1.3 m); within 600 m of the Scramble none of the 214 stands in
a solid. Along a road, inside it, within 400 m: 838 m before, 305 m after (unsurveyed pieces and the streets without a
pavement); the crowd in the Scramble's carriageway in the traffic's turns, 0.1 at a time and 1 at most. The static check
`footways` (`footway_clear.py --check`) fails on a footway left along a road inside its carriageway where it could stand
off it; its counterexample `static.footways` puts the pavement south of the Scramble back where the data had it.

### A stray in the road as the cars' green begins (December 2026)

After that, the roads target still failed at random on its count of the Scramble's own walkers off the walk in its road in
the traffic's turns: 19 walker-seconds one run and none the next on the same commit, 224, 12 and 14 on another branch.
`tools/junction_flow.js` and `tools/road_strollers.js` put a place, a phase and a 30-second history on each. Most were a
stroller still in arm 0's lane behind the western stop line (332,-996) as the cars' green came; the rest were lingerers at
a kerb's rail within the road's 0.3 m slack. A count over minutes of play depends on where the walk's end happens to find
someone, so `tools/stray_clear.js` makes the case each time the same way. As each in-arm's green begins, a walker of the
crowd is set down 4 m behind its stop line, 1.7 m into the lane. Before the fix they stood there 10, 12, 14 and 36 s.
Three faults in `actors.js` `offWalk` made that:

- It waited 3 s before squeezing and 8 s before looking for a way out.
- It looked only 4 m off. The northern arm is wider than that, so the walker headed for a kerb of the box and stayed in the lane.
- It took a place across a kerb's rail as a way out.
- And once sent, it went at a waiter's shuffle, half a metre a second.

Now it squeezes after half a second, looks after one, out to 8 m every 22.5 degrees, and takes only a place reached with
nothing solid on the way (the step's own `solidR`, every half metre). It then goes at a crosser's pace (`xSpeed`).
On a runner one was sent to the pavement across the lane behind it and stood 22 s beside the cars going by, so a way no
car stands on or will reach within 2 s is taken first, any way only after, and one held still 3 s looks again from where
it stands. The staged check sets each down twice, 1.7 m and 3.4 m into the lane.

The third run on the runners held arm 4's green 44 s for walkers standing in its lane and box, mates of groups among them,
so the check also sets down a group, and one walker 7 m out from the box's middle toward each arm. Three more faults:
- A mate keeps its place by its leader. One sent for the kerb behind it, as its leader went for the one ahead, was held
  at its old place 18 s and more, then walked off across the box alone.
- A walker pressed against a standing car's side read 0.36 m/s while walking on the spot, so "held still" never came.
- Each time it looked again it found the same way, through the car.

Now anyone caught there leaves its group and goes its own way (`partGroup`). "Held" is read from where it got to, not its
pace, and it looks again after 1.5 s held, never on a way it was held on before (`outBad`). Of 64 cases in two runs,
63 were off the road within 7.5 s. The slowest, 17.5 s, had its short ways blocked by the cars standing at the kerb's
rails and went round by the crossing's opening. The limits are 25 s in the staged check (`CLEAR_S`) and 30 s at a
stretch in the flow (`STRAY_RUN`).

Sliding a walker's step along a car's margin, as along a wall, instead of refusing it was tried and made the slowest
cases slower (19 to 32 s); it is not in.

Main's roads then failed on it twice at the northern arm (40 s and more, and 36.75), and the cause was in two of the
rescue's own measures:
- A way "no car is on" kept half a metre from a car, but a walker's step is pushed off a car to `KERB` and a quarter
  metre more. One sent past a standing car's corner was held on the spot by that push, the two balanced.
- When no straight way was free, the fallback to the nearest crossing's kerb asked nothing of the way there. It sent
  the walker at the kerb's rail, and every look again sent it at the same rail, for 37 s.

The way's clearance is now the push's own, and the fallback takes the nearest kerb with a free way that it was not held
on before. The northern arm's two cases are off in 6 to 14 s in ten runs, and all 32 cases of two runs within 14.5 s.
Off the road in 2.5 to 5.5 s in each case.

The flow check's limit is now on the case's bound, not on chance: no walker of the Scramble's own off the walk in its
road for more than `STRAY_RUN` seconds at a stretch. The total is still printed. `stray_clear` runs in the
roads target. Its counterexample `roads.stray_shuffle` puts the shuffle back.

Then the northern arm failed on the runners in three plays of five and never in eight plays here (34 s off the road, a
car standing for it 18 s). The runners' trace placed the car: the walker had been set down against its back. Four
faults in the way off, all about a car standing beside the walker:
- A way was looked at every eighth of its length, so a car's corner within the first metre was missed. The way from
  behind the car to the kerb grazed the corner, and the step's own gate (never a step deeper into a car's box) held it
  there, walking on the spot.
- A way counted as through a car wherever it lay within the room kept from one. Standing within that room already, as
  anyone beside a car does, the walker had no way at all, and the second pass took any way, through the car itself.
  The runners' T367.2,-975.1 and T375.5,-1015.9 were two such ways.
- The fallback to a crossing's kerb judged the way to the kerb's middle and then sent the walker to a place to wait
  behind it (`toGate`), whose way can run another line, past the car.
- With none of these free, it took the nearest kerb anyway, through the car.

The two held each other because the walker's way ran into the car: it pressed against the car's box, and the car stood
for the person before it. Now a way is looked at every 0.4 m, and only a way deeper into a car's room than where the
walker stands is a way through it. The last pass still refuses a way through a car's box as the step keeps it. With no
straight way, the walker first takes a step of 1.5 or 3 m clear of the cars toward a place from which a pavement is
reached, and looks again from there. The fallback judges the way it gives. With nothing free, the walker stands and
looks again in half a second, as the traffic moves.

So the walker gives way, by going round the car. Neither waits on the other any more: the car's own rule (after 3 s it
asks the walker to give, `give`, and after 5 s it edges on) now meets a walker whose way leads away from it.

`stray_clear` now also sets a walker down round the first car standing at each in-arm's line, at each eighth of a
turn, 0.6 m off its box. The arm's light is held red, so the car stands for its own reason, and the walk is kept off.
It fails a case whose way off runs through a standing car's box, as well as one not off the road in time. Before the
fix the northern arm failed 5 of 8 of these in a run, one of them the runners' fault itself (40 s on the spot behind the car). The western arm (1) is not
judged: no car came to stand at its line in two minutes of red. Its counterexample `roads.stray_car` gives the last
pass any way again.

Then train-4 on a runner left one standing in arm 4's lane 40 s, between the two cars first at its line, one in each
lane, the kerb's rail beside them. With no straight way off (the rail one side, a car on each other), the step round
the cars looked only every 22.5 degrees, each up to 11 degrees off the cars' heading, and every step of 1.5 or 3 m ran
into one of them, so none was taken and the walker stood. The step round now also goes along each standing car near,
ahead and back. `stray_clear` sets one down between the two cars standing first at each two-lane in-arm's line (the
red held until both have come, up to four minutes; not judged if they don't). Before the fix it stood 40 s in each of
two plays where the cars came, as on the runner; since, off in 6.25 to 7.25 s. Its counterexample `roads.stray_pair`
takes the cars' own ways out of the step round.

## A box only for a car its way out holds (December 2026)

Roads failed on main at random with vehicles standing 150 s (a bus at 803, and on branches that touch no traffic), and
the Scramble's cycle ran over 130 s. `tools/box_stand.js` counts the cars that stand inside a junction's box round the
Scramble and says what each waits on: 500 to 680 car-seconds in 6 minutes. It finds four kinds:
- behind a car on a short way out, the car's tail still in the box;
- at a pair of close junctions (800 and 803, 7.6 m apart);
- held by a car crossing its way inside the box;
- behind a bus pulling in at its stop just past the box.

`tools/box_full.js` stages the first two. Each short piece from a junction to another junction's signalled line has that
line's light held red, as its cars read it (`JN.light` for that arm), for two minutes, and no car may stand in the near
junction's box. The hold begins only once the piece is empty and nobody is let in for it. Begun at once, with no amber,
it caught cars that a green had let in rightly: on main that gave 79 car-seconds in 800's box every run, and on a runner
cars stood in 800's and 1974's boxes from the first second counted. Its counterexample `roads.box_full` takes the room
check away at the stop line.

It judges only the cars going out by the piece (the road is two-way: one coming the other way, stood at the near
junction's own red, is not in its box), and a stand only from its fifth second running, of a car let in while another was
on the piece or let in for it (a car alone, mid-crossing, stopped a moment for room further on is not the fault). A piece
that never empties in two minutes is reported "not judged", and none judged with a car come onto it under the red fails
the check (`MIN_JUDGED`, 1), so a list of pieces it could not judge never reads as a pass.

The case is made, not waited for. Left to their own trips the cars seldom chose these pieces: on main 800's and 803's saw
a car or nobody in 150 s, and the counterexample passed for want of one. So while a case runs, every car but a bus that
comes to the junction by an arm with that way out takes it, and the junctions three deep before those arms send theirs
toward them (`JN.choose`, from before the piece empties; the junction's own arms only once the red is held). A case with
nobody come onto its piece by `SECS` is held on, up to twice that: about one car a case comes onto 800's and 803's,
and on train-4's runner neither saw one in 120 s, so no piece was judged and the floor failed. A car going
out is matched by its piece and direction, not by the exit object, which each arm has its own of: matched by the object,
the cars from 803's arm 2 were neither waited for nor followed. With the cases made, the counterexample fails every run,
and on main 803's piece to 800 had a second car standing in the box one run in two to five (the fourth fault below).

`actors.js` `room()` had four faults, each found by reading why a car stood where it did:
- The ease for a way out shorter than a car (the car may go when the piece's whole length less a metre is free) was
  applied to the whole need, the room of the cars already crossing the box to the same way out included. So a second car
  could be let in behind one still crossing to the 7.6 m between 800 and 803, and stand with its tail in 800's box when
  803 turned red. Now the room those cars will take comes off first, and only the car's own need is eased. The clean
  hold does not make two cars ask within one crossing of the box, so this is held by the rule's arithmetic, not staged.
- On a two-lane way out a car in the other lane was not counted. Now lanes are taken apart only where the piece holds
  four cars' room, for the queue and a change of lane besides. Out of 1974 onto the 16.1 m to the Scramble's arm 3, a car
  let in for the empty lane crossed to the other for its way on and stood with its tail in 1974's box.
- No room is counted from a vehicle about to stop: a bus with its stop ahead (a layover at a terminal's berth included),
  a car pulling in, or one closing on a queue.
- A car that came onto the way out earlier in the same step was counted nowhere. The cars on each piece (`onLine`) are
  read once, at the step's start, and a car in the box for the way out was counted only while its line was not the way
  out's. One that crossed onto it within the step had left the one count and not yet joined the other, and the next
  car asking saw an empty piece. At 803 onto the 7.6 m before 800's red, a car let in across 804 and 803 together while
  the piece was empty met one that had just come onto it at 15 m/s, and stood with its tail in 803's box; box_full
  found it once the cases were made, in one run of two to five. Now a car in the box for the way out is counted until
  the step's count of the piece has it. Six runs of the list since, none failing; the race is too rare to stage as a
  counterexample, so it is held by the rule, as the first.

Every case passes in three runs on the roads check's list. Main's drive to 109 from start 4, which stood 101 s behind a
car held at 803 by one stood in its box, arrives in 218 to 243 s on this branch. Its time is 803's own (next part).



### Its lanes counted apart where nobody changes lane (December 2026)

A way out too short for four cars (`room` in `web/game/actors.js`: two cars' room twice over) was counted lane-blind: a
car let in for the empty lane could cross on it to the other for its next turn and stand with its tail in the box (1974
to the Scramble's arm 3). Blind for everyone, it also held the cars that never change lane there. So a short way out is
counted lane by lane where nobody changes lane on it: the car's next turn, at the line the way out ends at, is chosen as
it is let in (`c.exN`, which it then takes there, as a driver picks the lane for the turn after next), and must go from
the lane it comes in by; a car already in the other lane counts against it only where its own next turn takes it across
into this lane, or is not yet known. A car whose next turn needs the other lane is still counted blind, which keeps
box_full's case.

`tools/box_lanes.js` stages it on the four short two-lane ways out nearest the Scramble that have such a turn: the next
line held red, the first lane filled to its back, a car coming in the second lane with its next turn from that lane. It
must be let in, waiting no more than 3 s for room. Counted blind (`roads.box_lanes_blind`), it waited 5 to 25 s on all
four, or was never let in.

**A red at 867, and why box_lanes replays each case exactly.** On train-5-next cf4cd595 one play in about 22 failed at
867: the lane-1 car was held for room behind a car in lane 0. The page could not replay it. `room` counts a lane-0 car
against a lane-1 one only if it is in that lane, if its own next turn leaves from lane 1 only (it will cross into it), or
if its next turn is not known. A car's turn is chosen on its first step on a piece (`actors.js`, `c.nx === undefined`),
so "not known" lasts a frame at most. The car it waited on was a car of the traffic come onto the staged piece with
lane 1 for its next turn: a lawful hold, the one `room` keeps for box_full's case, let into the case by the old staging.
Each case is now staged apart (`tools/seed_page.js`): reseeded from its seed and junction, the page's own frames stopped,
every car within 150 m of the junction put far off, and the junction's signal begun red with the staged arm's turn next.
The window is 25 s of the staged movement's green: a fixed 25 s failed a car waiting lawfully at 867's red (SEED 7).
The same seed twice gives each staged car's end the same to 1 mm. A loop that plays a check over seeds reads its closing
`ok` line, not the absence of a `FAIL` one: a check that throws prints neither, and 30 seeds were read as passes so.

## A car across the way, and a queue that is not parked (issue 286, December 2026)

Two faults of the autopilot's drive to 109, each from a rule that judged a car by less than the car.

- **A car stood across the way was read by its width.** The driver's look ahead (`web/game/cars.js` `gapAhead`) asked
  whether a car was in its line by the car's centre and half its width, and the line out round a stood car kept a
  hand's width clear of that width. A car standing across the way (on its way out of a junction's box, at an angle at
  the kerb) reaches across by half its length. At junction 938's way out the autopilot swung out round two stood cars on
  a line that ran into the nose of a third, saw nothing ahead ("12 m/s ahead"), and the body's guard (`solid`: never a
  step further into a car) held it there 40 to 114 s, the car it was against itself held in a queue: in 5 of 40 plays,
  one handed back as blocked. Now a car's reach along the way and across it is its box turned as it stands (`reach`), in
  the lane check, the queue's back, the line out round it and the check for a car coming. And a car being gone round
  stays one until the driver's back is past its reach, not only its centre: dropped as the centres passed, the line came
  back in while the car stood alongside, with the same stand.
- **A car stood 10 s was taken for parked.** A ride's guard (`web/game/rides.js` `inTheWay`) marked a car of the traffic
  that had stood over 10 s as there for good (`stay`), and a driver near the end of its way pulls in behind such a car.
  Near 109 that was a car behind a queue's head waiting for room or for someone in its way, and the drive ended 30 to 38
  m short in 5 of 48 plays. Now a car is there for good only when it is parked, or the queue it stands in has a parked
  car at its head (`OECars.forGood`).
- **And a driver held 4 s near its end stopped there.** Within 30 m of the end, a driver held 4 s in a queue stops where
  it is (#264): one picking you up does, and you walk the last metres. With the car no longer taken for parked, the
  drive ended 30 m short by this rule instead. Your car on the autopilot has nobody waiting at its end (`chauffeur`
  `fare: false`, `web/game/pilot.js`): a queue near its end that is not there for good it waits out up to 25 s, as one at
  a signal, and behind a car there for good it stops at once. The rides keep #264.

`tools/pilot_knot.js` (the `roads` check) stages both: a car stood across the way 16 m ahead, its centre 2.9 m off the
line and its nose 0.5 m into the lane, on each side, which the autopilot goes by or waits on, never into it nor standing
against it with its way read as clear (read by its width, `roads.reach_width`, or dropped by its centre,
`roads.round_centre`, it stood against it on both sides); the same car with another stood waiting on it 1.5 and 5 m from
your bonnet, which it gets out from behind before it is there (`st.swing`: no faster than it can be out of its line, a metre
or more back first where the road behind is clear; `roads.swing_blind`) and goes on round though that car now waits on it
(`roads.beside_queue`); and two cars queued 15 and 22 m short of where it drives to, on
the drive to 109's stretch furthest from any junction's line (a queue at 109's fork is a queue for its light, waited in
already), the front one held by a car in its way and the one behind stood in the queue, both held in the traffic's own
step (out of your sight a car stood a few seconds turns round), the parked cars round the place taken away; the
autopilot waits, and pulls in within 12 m of the place (stood time read as parked, `roads.queue_for_good`, or the
4 s stop of a driver picking someone up, `roads.pilot_fare`: 30 to 34 m short). `CRAWL=1 tools/drive_six.sh` now also prints, at a stand's 40th and 80th
second, the last answers of the body's guard (`cars.footprint`): the pose asked, the depth, and the car.

## Who goes first: one rule for vehicles and people (December 2026)

The roads checks kept failing in one family: two bodies, each standing for the other, let go by a clock. By the ledger of
failures (docs/FAILURES.md) the drive to 109, the strays in the Scramble's road, the queues stood for good and the
autopilot's queue make most of them. Each had been fixed where it was found. Traced together, the places that decide who
waits for whom are these.

### What decided it, and by which measure

Room is given as (along, across) in metres, added to the bodies' own boxes.

| Who asks | What it asks | The rule | The room | Where |
|---|---|---|---|---|
| A car, about a car whose way meets its own | who goes first | was a copy of `first` that had fallen behind it: no "can no longer stop", no turn giving way to the oncoming | 0.6, 0.25 | `actors.js`, its way ahead |
| A car, about your car or a ride on the move | who goes first | `first` | 0.6, 0.25; 0.1, 0.05 once it has waited 4 s | the same |
| A ride's driver, your autopilot, about a car | who goes first | `first`, through `junctions.js` | 0.6, 0.25 | `cars.js` crossGap |
| Two cars stood, each the other's front | which backs off, which goes on | its own order | their boxes | `actors.js` goesFirst |
| Two up a narrow street | which waits short of it | the one in it, then the nearer its far end | 0.6, 0.25 | `actors.js` headOn |
| A car, as it steps | may it be there | none: no step deeper into anyone | 0.15, 0.05; 0.5, 0.2 onto the next piece | `actors.js` overlaps |
| The autopilot, as it steps | the same | none | 0.02 deep | `cars.js` solid |
| A car moving across to a lane | is anyone beside it | whoever is beside it; asked only on its way out of a box | 0.2, 0.15; 0.5, 0.25 to turn back | `actors.js` |
| A movement at a junction | may it go into the box | the box's movements, the longest waiting, the greater road, the light | 2.8 m between ways; 4.4 round a bus in a scramble | `junctions.js` may |
| A car, about a person | stop, pass slowly, go | in the road, or on its way | 0.15; stops 0.55 short | `actors.js` passPerson |
| A walker, as it steps | may it be there | no step deeper into a car | 0.3 (0.27 pressed) | `actors.js` plazaStep |
| A walker, steering | keep off a car | pushed off it | 0.7 | the same |
| A stray, looking for its way off the road | is this way clear of cars | not deeper into any one car | 0.7, then 0.3 | the same, carsOn |
| The knots, each half second | who waits on whom | the graph of waits | | `actors.js` knots |

### Where two of them disagreed, and what that explains

1. **`first` promised that of two exactly one goes, and did not keep it.** Of two touching it let go the one in front, by
   the asker's own heading: nose to nose each reads the other as in front, and both waited. Of two million random pairs
   asked both ways round, 22,153 both waited and 22,305 both went. Explains cars stood nose to nose until a clock lets one
   through the other.
2. **The step along the road and the step across it were one, refused whole.** A car on its way over to its lane, with
   somebody beside it, was refused the metres straight ahead too. Explains the drive to 109's start 2: 374 and 396 s, of
   them 165 s in one stand at junction 1971 beside your car (run 50765392377). A walker's step was the same: one that
   leaned into a car was refused, not slid along its side.
3. **A wait by the body was not a wait to the graph.** The knots and the junctions looked for cars that brake for you
   (`why` 'you'), not for one held by your car's body as it steps (`why` 'held'). So the same stand was seen by nobody.
4. **A stray's way was found with one room and walked with another** (issue 336). Between a bus and a car 0.76 m apart the
   way was found at 0.3 m and walked with a push at 0.7 m; and found car by car where the step counts all the cars
   together. It stood there 40 s.

One more came of the lights, not of the bodies. A side road of a junction run from a scramble has its green in a slot the
scramble's turn leaves it, and got it only once that turn had run its whole share. A turn that ended early, its own arms
empty, left none: 800's arm 0 stood red 141 s in a cycle of 113 (run 50949313601, 22 December 2026; staged with turns of
7 s, no green in 300 s). An arm that has stood red with a car for half its cycle is owed the slot now (`junctions.js`
`follow`, `owed`): 109 s at most in the same case. `tools/follow_slot.js` stages it, counterexample `roads.follow_owed`.

What these do not explain, and is still open: a queue's third car that backs out toward your car and pulls in across its
bonnet (`pilot_knot`, traced apart); a light's turn too short for its queue (issue 224); lanes with no way on (issues 306
and 331); the place fields that cost most bound cars nothing (issue 254).

### The model

`web/game/rightofway.js` holds it, and has no state:

- **One order.** `first` for two whose ways meet, `parts` for two already stood against each other. Asked from either side
  exactly one of the two goes. No other file says who goes first.
- **Along and across are asked apart.** Across gives way to whoever is beside (`BESIDE`), and along never waits for it: not
  in the step, not by the turn its way across gives its body (its tail swung into the one beside), and not in what it
  looks for ahead. One stood `alongside` is beside a car, not ahead of it, though its nose is a little in front. A
  walker leaning into a car keeps what of its step runs along the car's side (`faceOf`).
- **One room for a way and for the walking of it.** `EASY_ROOM` (0.7 m) where there is room, `STEP_ROOM` (0.3 m) where
  there is not; a way is walked with the one it was found with, and every way called clear (`wayClear`) is one the step
  walks.
- **Every stand is a wait on somebody.** `forYours` says so of a car held by your car's body as of one that brakes for it.

Still outside it, to be moved over in later steps: the narrow street's order, the junctions' reservations, and the clocks
that part a knot (`faceT`, `bonnetT`, `xWaitT`, `waitOn`, `mutT`, `mutJ`), each to go only when its cases pass without it.

### What was looked at

| Work | Licence | Adopted |
|---|---|---|
| Eclipse SUMO, its documentation on intersections and right of way (no code) | EPL-2.0 | precedence belongs to the pair of movements, not to either driver; two movements both told to pass are an unregulated conflict |
| ORCA, van den Berg and others; the RVO2 library (read, not used) | Apache-2.0 | the two of a pair must reckon from one shared rule. Not its half each: a car keeps to its lane, so one goes and one waits |

### The checks

- Static `right_of_way` (`tools/right_of_way_unit.js`): a million pairs asked both ways round, a second, no browser.
  And 6,000 ways off the road called clear among cars laid at random, each walked by the walker's own step.
  Counterexamples `static.right_of_way`, `static.stray_way`, `static.stray_lean`. This took the place of a play in
  `roads` of one spot behind a bumper (`roads.stray_tail`): its counterexample passed on the train as it stood too, so
  it held nothing. The way-finder's own gate at the step's room, put in for that spot, is gone with it: the step along
  the car's side makes it good.
- `roads`: `tools/side_step.js`, a car part way across with your car, then the narrowest and the widest of the traffic,
  stood 0.12 and 0.06 m beside it. Before: 2.7 m in 12 s beside the traffic's. Now it goes on in 2.8 to 5.4 s, never into
  them. Counterexample `roads.side_step`.
- `roads`: `tools/stray_clear.js` lays a bus beside a car at each two-lane arm. Before: 40 s, 28 s and 40 s at arm 0. Now
  about 7 s. Counterexample `roads.stray_bus`.

## Not done, and why

- **The mounds beside the streets at the embankment** are the survey's ground, left as it is by `street_ground.py`
  where a street would move it more than 4 m. The carriageway under each bridge is level; the paved slopes either
  side of it are issue 163's (the conditioned ground).
- **Dressing a closure** (barriers, works) so that it reads from the junction before: the two closures left are at
  Ebisu Garden Place's south edge, 2 km from the level. The data names each closure and its reason for issue 143 to
  dress where the walk's bounds put one.
- **Taxi ranks**: OpenStreetMap maps seven in the map; taxis do not yet stand at them.
- **Expressway pieces clipped by a tower's corner** on their decks are left to the game's own cut (three, at Ohashi
  and Ikejiri): closing 400 m of expressway for 2 m of footprint would be the larger fault.
- **A pinch on Jingu-dori south of the bus terminal**: for about 20 m the southbound carriageway has 2.6 m between the
  terminal island's solid and the building east of it in the model, which the plan's width test reads as a pinch, not
  a lane (its median width is the street's). The traffic and your car pass it; the island's footprint wants standing
  back (issue 195).
- **The ways across a scramble all pass its node.** The road graph has one node at the Scramble's middle, so ways
  that are 10 m apart on the real junction come within 2 m of each other there, and are read as crossing (the cars
  from the north and from the station's front, both in the north-south turn, take turns at the middle). Shaping the
  ways by the box, not the graph, is the next gain there.
- **Every other junction keeps the game's 10 s red.** Their greens are 6 to 13 s against about 6 s lost at each
  change; what the count found at the scrambles and at Route 246 holds for them in a smaller measure, and
  `tools/junction_flow.js` at a place says how much. Issue 176 has the taxis' ranks, a dressed closure, the clipped
  expressway pieces and Tokyu's GTFS.
- **With you on foot at a scramble's kerb its traffic's turns are 12 s** (20 for the one 109 shares), so that the
  walk comes for you within half a minute: the traffic round you passes about half of what it does with you away.
