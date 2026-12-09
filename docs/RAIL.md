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

## What is still to do

In order: the hero first, depth before breadth (AGENTS.md).

1. **The hero stretch at the hero bar**: the viaduct, track and lineside in view of the Scramble (ballast in its
   shoulders, sleepers with fastenings, the twin simple catenary with its feeder, the cable troughs and the walls'
   cast panels), the Yamanote and Saikyo islands, and the Ginza line's platform with trains under the M arches.
2. **The cars**: the Ginza 1000 series and the Keio 1000 series added; every saloon lit at night as a photograph of a
   passing train shows it.
3. **The timetable pattern** of each line at the blue hour, and the sound of each kind of train.
4. **The middle distance** simplified by quality tier.
