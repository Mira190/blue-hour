# Blue Hour

One story, in episodes, on one map: the Shibuya Scramble, rebuilt from open data and played in a
browser. Seven evenings at the crossing, one camera with seven frames left in it: the world stops,
and someone who should not be there asks you for a photograph. [docs/STORY.md](docs/STORY.md) is the
story bible; episode 1 is built. On the title, beside the episode, *Walk Shibuya* is the same map with no story in it,
at an hour and under a sky you pick, and the story's last card takes it up in the night the case ends in.

The map is Sangenjaya to Shibuya, Harajuku and Yoyogi Park: some 48,000 buildings at
PLATEAU-surveyed heights, the scramble and Hachiko modelled finely as a hero level, SHIBUYA SKY's
roof, Center Gai, the trains, the traffic and a crowd, by day, at dusk, at night and in the rain.
It is three.js in one page, with no build step.

## Where things are

| Path | What |
|---|---|
| `web/` | the page: `index.html`, the engine (`world.js`, `buildings*.js`, ...), and `web/game/`, the game |
| `web/game/story.js`, `story.css` | the story's engine and its interface: frames, the Stop, the camera, the roll |
| `web/game/past.js`, `stopfx.js`, `companion.js` | what only the camera sees, what hangs in a stopped street, the guide dog |
| `web/game/audio.js`, `music.js`, `overture.js` | the sound, the score, the films (the opening, the way down from the roof) |
| `cities/shibuya/city.json` | the map's settings and, under `game.story`, the episode as data: every frame, line and place |
| `web/data/shibuya/` | the built map (packs made by `pipeline/pack.py`; `d/` is the phone's district) |
| `web/assets/` | models: people, vehicles, trees, `past/` (1964), `story/` (the lift, key art), `stop/`, `animals/` |
| `blender/` | the scripts that build the models (`build_past.py`, `build_stop.py`, `build_dog.py`, ...) |
| `pipeline/` | the scripts that build the map from open data |
| `tools/` | checks and harnesses: `story_play.js` plays the whole case, `story_ride.js` takes the car, `key_shot.js` films the loader's pictures, `trailer.js` films the trailers ([docs/TRAILER.md](docs/TRAILER.md)) |
| `docs/STORY.md` | the story bible |

This repository was split from Open Earth 3D (its `story-only` branch) in November 2026.

## Run it

The built map is in the repository:

```bash
python3 -m http.server 8800 --directory web
# http://localhost:8800/            the story, or Walk Shibuya on its title: the map with no story, at an hour and sky you pick
# http://localhost:8800/?walk=1     the old free game, a tool for building and checking: walk, drive, fly, ride the trains
```

It needs WebGL 2. A phone loads its own district of the map (`web/data/shibuya/d/`).

## Check it

```bash
pip install -r requirements.txt     # the static checks need numpy, shapely, pyproj and pillow
tools/check.sh static               # the checks that open no browser
tools/check.sh story                # the first episode played through in Chromium (needs Playwright)
tools/check.sh all                  # everything but the free game's long scenario
```

[docs/CHECKS.md](docs/CHECKS.md) lists every check and what runs on main after landing. For a
visual change, take stills and look at them: `tools/game_shot.js`, `tools/story_play.js`.

## Rebuild the map

Only needed to change the data. The raw downloads go to `data/raw/shibuya/`, the outputs to
`web/data/shibuya/`.

```bash
# downloads (Overture over anonymous S3; unset injected AWS credentials if your shell has any)
env -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN \
  python pipeline/fetch_overture.py --city shibuya
python pipeline/fetch_tiles.py --city shibuya        # GSI aerial photographs and terrain
python pipeline/fetch_plateau.py --city shibuya      # PLATEAU building heights

python pipeline/build_scene.py --city shibuya        # buildings, terrain, ground, scene
python pipeline/landmarks.py --city shibuya          # the landmarks, from cities/shibuya/city.py
python pipeline/game_data.py --city shibuya          # paths, roads, the game's data
python pipeline/game_text.py shibuya                 # the game's and the story's text, from city.json alone
python pipeline/pack.py                              # the .bin packs, vis.bin, skyvis.webp and the phone's district
python blender/build_hero.py --city shibuya          # the hero level (pip install bpy==5.2.3)
```

The shared models are built by `blender/build_vehicles.py`, `build_trees.py`, `build_trains.py`,
`build_railstock.py` and `build_people.py`. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) describes
the pipeline and the renderer, [docs/HERO.md](docs/HERO.md) the hero level, [docs/ROADS.md](docs/ROADS.md) the road network's plan,
[docs/cities/shibuya.md](docs/cities/shibuya.md) the map and its sources.

## Online, and its version

A commit on main is published once the checks pass on it (`.github/workflows/checks.yml`, then
`.github/workflows/pages.yml`): `web/` goes to GitHub Pages, and the branch `live` moves to the commit,
which Vercel's production deploys (`vercel.json`). A main the checks fail is not published. Each
deploy gets a version: the major.minor in `VERSION` plus the workflow's run number (`0.1.42`),
written with the commit and the build time to `web/version.json` and tagged. The Credits screen
shows it (`web/version.js`), with a link to the commit. Both deploys stamp the page (`tools/stamp.js`): every
address it asks for carries the hash of its file, so one page load is of one commit whatever a browser kept from
the one before (docs/CHECKS.md, "A load is of one commit").

## The world before

Until November 2026 this repository was Open Earth 3D: a globe, some twenty-five city maps, reef
and alpine sites, films, fishing, postcards and a city model viewer. All of it is kept at the tag
`archive/world-2026-11`:

```bash
git checkout archive/world-2026-11
```

Some of the docs still describe that wider world where the code they explain is shared; each says
so at its top.

## How it is made

Blue Hour is made by one author with AI coding agents. The author sets the direction, the story and the bar,
and decides what ships; the agents write nearly all of the code and the words, the Chinese and Japanese
translations among them, and the issues here are mostly their working notes. No image, music or voice model
made what you see and hear: the city comes from open data, its models from the scripts in `blender/`, the
people from Microsoft Rocketbox, and the sound is synthesised in code (see Data and licences below).

## Data and licences

The page says this itself: its Credits screen (the title's menu, the pause menu, the story's last card;
`web/credits.js`) shows the map's sources as the pipeline wrote them (`web/data/shibuya/scene.json`
`sources`), the third-party works it ships with their licences (`web/credits.json`), what it measures
with a switch for it, and its version. `tools/credits_check.py` holds the list, the licence texts and
this section together.

- **Buildings, land use, water, roads, trees:** Overture Maps Foundation, which is OpenStreetMap
  contributors (ODbL) and Microsoft ML Buildings (ODbL). A derived database must stay under ODbL.
- **Building heights and massing:** MLIT Project PLATEAU, Tokyo 23 wards LOD2 building models
  (CC BY 4.0; 出典：国土交通省 PLATEAU), read as the vector tiles published by indigo-lab (MIT).
- **Terrain:** Geospatial Information Authority of Japan (GSI), Fundamental Geospatial Data DEM5A,
  5 m airborne laser survey, bare earth; the 10 m DEM where 5A is absent (GSI terms of use).
- **Aerial photographs:** Tokyo Metropolitan Government, Digital Twin project: the 2023 aerial survey's
  ortho photographs at 0.2 m (CC BY 4.0), through `pipeline/fetch_tokyo_ortho.py`; outside the map's
  frame, GSI seamless aerial photographs (GSI terms of use, source attribution; 出典：国土地理院).
- **Landmarks:** modelled in code from published dimensions and checked against photographs:
  SHIBUYA SKY (229 m), the scramble's screens at their operators' published sizes, Yoyogi National
  Gymnasium from OpenStreetMap and Tange's drawings. Signs, screens and shop fronts are indicative.
- **Reference photographs** (for checking models, never as textures): Wikimedia Commons
  (`tools/commons.py`) and Openverse (`tools/photos.py`); each photograph's author, licence and
  page are in [docs/cities/shibuya.md](docs/cities/shibuya.md).
- **Woods and park canopy:** Meta and World Resources Institute High Resolution Canopy Height Maps
  (Tolan et al. 2024, CC BY 4.0), through `pipeline/woods.py`.
- **Land past the map's frame:** Copernicus DEM GLO-30 (© DLR e.V. 2010-2014 and © Airbus Defence
  and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA); ESA
  WorldCover 10 m 2021 v200 (CC BY 4.0); the annual VIIRS night lights of 2024 (Elvidge et al.
  2021; Earth Observation Group, Colorado School of Mines; CC BY 4.0), through
  `pipeline/far_land.py`. Open water past the frame: Overture's base water and land themes (ODbL),
  through `pipeline/open_sea.py`.
- **People:** Microsoft Rocketbox avatars and animations (MIT, © 2020 Microsoft;
  `web/assets/people/LICENSE-Rocketbox.txt`) for the people you play and meet; Quaternius, Ultimate
  Modular Men and Women (CC0 1.0), for the crowd.
- **Vehicles, trains and trees:** modelled from code in this repository (`blender/build_vehicles.py`,
  `build_trains.py`, `build_railstock.py`, `build_trees.py`), with no third-party assets.
- **Surfaces:** Poly Haven's CC0 textures for the landmarks' tiled PBR materials
  (`pipeline/fetch_pbr.py`; `web/assets/pbr/LICENSE-PolyHaven.txt`); ambientCG's CC0 PBR sets for
  the hero level's surfaces (`blender/hero_kit.py`, the list in [docs/HERO.md](docs/HERO.md)) and for
  the trees' bark near the camera (`web/assets/trees/bark/`, `blender/build_trees.py`).
- **Music and sound:** written for Blue Hour and synthesised with Web Audio by the page's own code
  (`web/game/music.js`, `web/game/audio.js`); there are no recordings and no samples. The one sound
  file, `web/assets/story/late/cue.mp3` (the loading screen's music), is eight bars of that same
  score rendered offline by `tools/load_cue.js` and encoded to MP3, so it has no third-party source
  ([docs/SOUND.md](docs/SOUND.md)).
- **Live weather** (the walk's "now" only): Open-Meteo (CC BY 4.0).
- **Water:** the wave spectrum and FFT are ported from Tidewater by Daniel Greenheck
  (github.com/dgreenheck/tidewater, MIT, © 2026 DRG Software Solutions LLC); its licence notice is
  at the top of `web/water.js`.
- **3D library:** three.js r186 (MIT), three-mesh-bvh 0.9.16 (MIT) and meshoptimizer's decoder (MIT),
  vendored in `web/vendor`, each beside its licence (`web/vendor/three/LICENSE`,
  `web/vendor/three-mesh-bvh/LICENSE`, `web/vendor/meshoptimizer/LICENSE.md`).
- **Fonts:** Google Fonts under the SIL Open Font License, for the interface
  (`web/assets/fonts/`, with each font's copyright line and the licence's text in
  `web/assets/fonts/OFL.txt`) and for the lettering on signs, plaques and ema (listed in
  `cities/shibuya/city.json` `sources.fonts`).
- **Measurements:** the page counts visits and measures how it runs (load times, frame rate, errors,
  the kind of device, how far the story was played) to find where it is slow or broken; the events go
  to PostHog (EU) under a random id kept in the browser, with no name, account or cookie
  (`web/telemetry.js`, [docs/OBSERVABILITY.md](docs/OBSERVABILITY.md)). Do Not Track and Global
  Privacy Control switch it off, and so does the switch on the Credits screen, which also removes
  the id.

### This project's licence

Blue Hour's own work is under the MIT License ([LICENSE](LICENSE)): the code (`web/`, `pipeline/`,
`blender/`, `tools/`), the story and its text in every language, the score, and the models and pictures
the repository's scripts build. MIT is the licence of everything the page stands on (three.js,
three-mesh-bvh, meshoptimizer, Rocketbox, Tidewater), so the project and its stack can be reused on one
set of terms.

What the project did not make keeps its own licence, listed above, and MIT does not change it:

- **Map data** derived from OpenStreetMap and Overture (`web/data/`, the OSM extracts under `cities/`)
  is a derived database under the ODbL: shared or published, it stays under the ODbL and credits
  © OpenStreetMap contributors. PLATEAU, the Tokyo Metropolitan Government's survey, GSI and the other
  open data keep their attribution terms (CC BY 4.0, GSI terms of use).
- **Third-party assets and vendored code** (Rocketbox, Poly Haven, ambientCG, Quaternius, the fonts,
  `web/vendor/`, `pipeline/vendor/`) stay under the licence shipped beside each.

## Limitations

- **Heights are measured, shapes are inferred.** PLATEAU gives each building's height and massing;
  most roof shapes and every facade outside the hero level are drawn from rules.
- **The hero level is small.** The hundred metres round the scramble are modelled finely; the rest
  of the map is the open data as it is.
- **One time slice.** The map is the open data as of its release, not the place on a given date.
- **Not checked on real hardware here.** The checks run Chromium on a software renderer; a real
  GPU, WebGPU, Safari and iOS are checked by hand.
