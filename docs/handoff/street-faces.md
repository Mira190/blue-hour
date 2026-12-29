# Handoff: street-faces

The Scramble's walls and its light after dark. The branch holds main (f3e4123e) as of the merge 51089401 and is meant to land
whole. For somebody who has read AGENTS.md.

## What a player sees, beside main

By day (13:00)
- The ground is main's: within 1 of 255 at the plaza and the crossing, on a desktop and a phone.
- Behind the street's glass stand eight shops, not one white room: rooms with depth, a display at the pane, a board over each.
- The station front (the corner by Hachiko's bus stop) has four stacks of tenants' signs, boxes between floors and one invented poster.

In the first minutes after sunset
- A warm band over where the sun went down. It fades from sunset + 5 and is gone by + 20. docs/images/hero/dusk-sky.jpg.

At sunset + 20
- The sky is main's: the same median colour in the western view. The ground is brighter than main's, by the shop fronts' pools and the
  gleam: the plaza 51 to 61 of 255 on a phone and 62 to 73 on a desktop, the crossing 52 to 59 and 36 to 42 (measured before the
  band was shortened).

At night
- 21:00: the plaza 33 to 67 on a phone, 42 to 73 on a desktop; the crossing 34 to 50, 21 to 33. The signs over the shops light it.
- 01:00: the plaza 25 to 57, 40 to 68; the crossing 22 to 38, 18 to 30. The signs stay lit all night; the lamps are as they were.
- Lamps, fronts, signals and brake lights gleam on the ground; joints show in a low light. Trees take the street's light.
- Windows upstairs are rooms by trade, a tenant to a floor, and go out by the hour. Shops shut at theirs; signs on a building do not.

In rain
- Road paint stays white: the zebras can be read on a wet night. Streaks have no hard edge and no checkerboard.

Sheets: docs/images/hero/night-beside-main.jpg, ground-light.jpg, station-front-desktop.jpg, station-front-phone.jpg,
crossing-desktop.jpg, crossing-phone.jpg, shops-*.jpg, upstairs-*.jpg, beside-photographs.jpg.

## What it costs

- Download: 208 KB more over every file changed (packs as they are, scripts and JSON gzipped), of which scramble.glb 107 and
  miyamasu.glb 59. A player fetches some of these, not all.
- A phone's GPU memory: peak 235 MB of 270 with the signs, before the ground's light. The light map has since grown by 192 rows, at
  most 1 MB on a phone and 2 on a desktop by its size; that was not measured.
- Frame, software renderer, the picture held and the street emptied, each frame over a fixed piece of work timed beside it, main and
  this branch in turn, two plays each at 21:00
  (an earlier pair at the crossing on low: main 9.3 and 11.0, here 11.9 and 12.2):
  - low, the crossing: main 9.4 and 9.2, here 11.2 and 10.5; the plaza: main 10.1 and 10.4, here 10.7 and 11.7. So 9 to 17 % more
    by the means. With web/sheen.js off it is main's again: the gleam is the cost.
  - medium, the crossing: main 27.6 and 27.5, here 26.8 and 29.6. No difference shown.
  - 13:00: low the same; medium 21.2 and 23.2 on main, 22.4 and 23.1 here.
  - 24 December, branch `gleam-phone`: about half the gleam's cost is off a phone's dry street and a third off a wet one, and
    main's picture stays. Low at 21:00, main, the branch and no gleam drawn in turn in one held page, 20 rounds, the median of the
    pairs: the crossing 461 ms on main, 32 less here, 64 less with no gleam; the plaza 367, 21 less, 48 less (the phone's
    whole canvas, each draw waited for, so slower than the frames above). The shader alone on one floor, the crossing's lights:
    25.1 ms to 12.5 dry, 13.6 to 9.1 wet.
  No GPU was timed. A plain frame time is no use on such a machine: one build differed from itself by 30 %.
- Loading: the signs' part of the light map takes 26 to 43 ms, once.

## Built data, and how to make it again

Sources first, in this order (docs/PIPELINE.md):
1. `python3 blender/build_shops.py` (bpy 5.2.3; people from data/raw/rocketbox, `python3 pipeline/fetch_rocketbox.py`): the rooms and
   the shops, cities/shibuya/shops.png and .json, upstairs.png and .json. Only when a room changes: the pictures are committed.
2. `python3 blender/build_hero.py --city shibuya`, and `--level miyamasu`: the two levels' .glb. About two minutes each.
3. `python3 pipeline/street_emitters.py --city shibuya`: the lit faces, into cities/shibuya/city.json.
4. `python3 pipeline/game_text.py shibuya`, then `python3 pipeline/pack.py`: game.json, the packs, the district and setup.bin.
After the merge, steps 3 (its check) and 4 were run. game.json is main's plus the crossing's list of lights, compared key by key.

## Where things are

- web/interior.js `pictures`: the rooms behind glass. web/sheen.js: the gleam. web/night.js: the light map.
- web/night.js `HIGH_SIGN`, `HIGH_REACH`: the high signs' light, in a square under the map's last row, up between the sun 7 and 13
  degrees down. The figures are also in pipeline/light_levels.json, and a check holds the two together.
- web/world.js `uArchK`: the west's band. web/game/weather.js `sealed`, web/mirror.js: paint in the rain.
- cities/shibuya/hero.py `CROSSING`, `POSTERS`, `PANELS`: the station front's signs.

## Decisions, and whose

- The owner: the walls and their light worked before anything else here; one front of signs first, then the light on the ground at
  night after seeing it; and the deep blue sky at sunset + 20, the band gone by then, on 23 December 2026 after seeing the versions.
- The coordinating session: the dusk's ground as this branch has it; the signs' light only after dark; the lamps not to follow the
  shops; night_ground's bounds on each hour's light in place of night over dusk.
- This session: 47 signs at 42 times what they are drawn at, by eye against photographs; the poster and every name on the signs
  (all invented); signs lit all night.

## Open, with the next step

1. The gleam's cost on a phone at night: about half is back (docs/LOOK.md, "What it costs a phone"). What is left is the five lights
   themselves. Four show at the plaza. Next, if a real phone still feels it: time it there first.
2. Two more fronts face the crossing bare: the bookshop's block and the block east of the glass tower. Code for them and for the
   lanes is in 18dc8677, never built into a model or seen. The poster's atlas has room for about two more.
3. The glass tower reads as pale ribs by day; the photograph is dark glass holding the street. Not started.
4. The bridge and the station side at night are dark beside the photograph. Not started.
5. The poster is soft close to on a phone (106 by 212 pixels).
6. Not looked at: the light between 02:00 and dawn, the story's own frames with this ground, snow, a real phone, a real GPU, Safari.

## Traps

- Two lights on one channel of a map cannot be held apart later: the lamps dimmed with the shops for a day.
- The screens play one clip together for 18 s of every 150. A still that holds their clock at second 5 shows one card on all:
  `SCREEN_T=60`.
- Shaders that place a pixel in the world need the batch's matrix (L131), and a blank page that draws plain meshes will not show it.
- A hero level's glow_shop takes a shop's hours. A sign that is no shop says so by a whole turn down the atlas (`turned`).
- night_ground's figures move by up to 0.1 between plays of one build; bounds nearer than that will flake.
- One browser at a time: two make every timing worthless. A wait on a marker in a log needs a writer that has stopped.

## Checks

- 51089401, the merge: preflight, 142 rules pass. The full check is run 51415513333 (GitHub Actions): 28 jobs had passed and none had
  failed when it was left, with `finds` and `launch` still playing.
- da2b4f10, the sky's fade, its bound and counterexample, stills and this document: run 51439147397. `ride6` failed on a phone,
  "after the replay you do not walk (0.86 m in 2 s)". The cause is the check's, and main has it: the walk it keeps had ended at a
  railing (425.2, -894.5), and it turned you to where the ground 1.5 m off is open, which is the far side of the railing. Put at that
  spot, this branch and main gave the same figures: 0.66 to 1.01 m by the old rule, 5.4 to 5.5 m when the whole way has to be open.
  `tools/replay_check.js` now asks for the whole way; `ride6.replay.walks` holds the walk after the replay and is seen to fail.
- ceec9dc3, with that: run 51456669366, every check passed, `ride6` played again and the others kept where nothing they read had changed.
- night_ground on the sky, on stills at sunset + 20, a desktop and a phone: this build and main 0.422 and 0.404 of blue in red, under
  0.46; the old curve 0.645 and 0.587, over it. `night.arch` puts that curve back and is listed; the build that had it stands for it.
- Counterexamples of the ground: `night.signs`, `night.card` and `night.lamps_shut` were each seen to fail, the last on a phone only.
