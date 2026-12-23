# What is built, and in what order

What the page loads is built: packs from JSON, models from Blender scripts, the map's buildings from open data through
passes that depend on each other. AGENTS.md says only never to edit a built file and where to look; this is the list. The
checks that hold it: static `passes`, `levels`, `packs`, `meshopt`; docs/LESSONS.md L24 to L26.

- The browser loads the map's buildings from `web/data/shibuya/buildings.bin`, packed from
  `buildings.json` (a quarter of its gzipped size), and its landmarks and game from
  `landmarks.bin` and `game.bin`, decoded in a Worker. The JSON stays the pipeline's source; after
  any step that writes `buildings.json`, `landmarks.json` or `game.json`, run `python pipeline/pack.py`
  (it packs what is stale and updates `cities.json`). `tools/check.sh` fails on a stale pack. Never
  hand-merge a `.bin`: repack it. The same command makes the map's `vis.bin` and `skyvis.webp`
  again when its `buildings.json` changed (`pipeline/visibility.py`: the occluder raster the page's
  visibility sweep reads, a minute or two; `pipeline/skyvis.py`: the sky its ground
  sees; docs/PERFORMANCE.md). And the map's district for phones (`web/data/shibuya/d/`,
  `pipeline/district.py`: the same packs cut to the rectangle in `cities/shibuya/city.json`
  `phone_district`, which a phone's game loads and plays inside). Never edit a file under `d/`:
  it is cut from the packs. A new list in `game.json` that places things on the map needs its
  line in `district.py` `cut_game`, or a phone keeps what lies outside its district.

- The helicopter and car models (`web/assets/vehicles/`), the trees (`web/assets/trees/`) and
  the people (`web/assets/people/`) are shared files, built by scripts. The map picks its
  liveries, its helicopter registration, its taxis' and buses' colours, the player's car
  (`game.vehicles.car`), the side of the road it keeps to in `game.keep`, and its tree species
  in `trees.mix`, all in `cities/shibuya/city.json`.
- The shared models are meshopt-compressed as the last step of each build script (`pipeline/meshopt.py`; another model:
  `node pipeline/meshopt_glb.mjs <file.glb>`), and every `GLTFLoader` the page makes has `MeshoptDecoder` set. Held by
  static `meshopt`; docs/LESSONS.md L24.
- The trains (`web/assets/vehicles/railstock.glb`, the stock of the lines through Shibuya) are built by
  `python blender/build_railstock.py`; `web/game/trains.js` runs them, and docs/RAIL.md holds the real lines they
  are built from.
- To change a vehicle, edit `blender/build_vehicles.py` and rebuild with
  `python blender/build_vehicles.py` (or `--only cars`, needs `pip install bpy==5.2.3`).
  For the trees, edit `blender/build_trees.py` and run `python blender/build_trees.py`.
  Both scripts also write the parts the pages load before playable and after (`cars_far.glb`,
  `trees_far.glb`, `trees_near.glb`: `python pipeline/meshopt.py split <model.glb>`);
  `tools/check.sh` fails on a stale part.
- Everything built reads one ground (docs/LEVELS.md, issue 163): a generator of a wall, a fence, a hoarding, a rail,
  a mast or anything else with a top or a foot takes its heights from `pipeline/levels.py` (`Levels`, `stepped`,
  `footing`), never from a ground sampler of its own plus a height. After a step that changes the ground, the
  buildings or the landmarks' feet, `tools/job.sh run regrade -- tools/regrade.sh` makes the levels again in the order
  they depend on each other (the grading, the four passes below, the
  landmarks, the packs, then the road plan, `tools/road_plan.sh`, which plays the page: serve `web/` first) and ends on
  `tools/levels_check.py`.
- After a step that writes `buildings.json`, first `python pipeline/proportion.py --city shibuya` (a building with
  no class styled by its proportions: a long low footprint is a shed or a walk-up block, not a house; docs/BUILDINGS.md),
  then four passes keep what the map's raw data lacks:
  `python pipeline/stations.py --city shibuya` (Japan's stations in panel and glass, and piers under a
  building that stands off the ground), `python pipeline/lobby.py --city shibuya` (a lift's street
  door set inside its building: `game.lobbies` in `cities/shibuya/city.json`),
  `python cities/shibuya/scrsq_base.py` (Scramble Square's base as measured: its skirts and its overhang, docs/HERO.md)
  and, last, `python pipeline/roofkit.py --city shibuya` (the stair huts, condenser rows and the fire service's R and H
  on the flat roofs, docs/BUILDINGS.md). All four change nothing when run again.
- A road piece is as wide as the survey has its carriageway, a bus runs its own line, and the planned area holds its
  own drives (docs/ROADS.md "From the base", issue 196). After a step that writes the roads of `game.json`
  (`game_data.py`, `road_plan.py`): first `python pipeline/bus_ways.py --city shibuya` (the bus terminals the city
  names, bus-only: game_data has no service road), then `python pipeline/road_width.py --city shibuya` (PLATEAU's surveyed carriageway,
  `cities/shibuya/road_surface.json`, onto each piece: `cw`, `st`), `python pipeline/bus_lines.py --city shibuya` (each
  bus route's ordered line, `cities/shibuya/bus_lines.json`, onto the pieces: `bl`), `python pipeline/bounds.py --city
  shibuya` and `game_text.py` (the area with room for the drives), then `pipeline/pack.py`; `tools/road_plan.sh` runs
  them in order. In the page a road's width is `OEStreets.widthOf(piece)`, never a table by class.
- What hangs in the air of a stopped world (`web/assets/stop/stop.glb`: a ginkgo leaf, a zelkova leaf, a
  handbill, and a pigeon in five parts) is built by `blender -b -P blender/build_stop.py`;
  `web/game/stopfx.js` places it. What only the story's camera sees (`web/assets/past/past.glb`: the things
  of 1964 a frame's `task.relic` names) is built by `blender -b -P blender/build_past.py`; `web/game/past.js`
  draws it. A flight's way is checked by `python tools/flight_clear.py`.
- The main characters (the people you play) are Microsoft Rocketbox avatars and clips (MIT;
  keep `web/assets/people/LICENSE-Rocketbox.txt` with them), built by `blender/build_people.py`
  (`python pipeline/fetch_rocketbox.py` first).
- The NPCs are Rocketbox avatars too. The map casts each in `game.npcs[].look` in
  `cities/shibuya/city.json`: `character` `R_<avatar>[_<head>][_<tag>...]` and `clip`. Build them
  with `python blender/build_people.py --npcs`, then `python pipeline/npc_looks.py` to copy the
  looks into `web/data/shibuya/game.json`.
- `web/game/vehicles.js` and `web/game/cars.js` run on three.js r128 and r186. Keep them
  free of version-specific calls, so they stay shared whichever version a branch uses.
