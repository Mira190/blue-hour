# The seams

The page is one story on one map, and it is made of parts: the people's models, the hero levels, the map's packs,
the story's data, and the scripts that play them. A change to one part should cost what that part can reach, not
what the whole game costs to check (issue 131; [CHECKS.md](CHECKS.md), "Checks by reach"). What a part can reach is
decided at its seams: what the rest may ask of it. Each seam here is a file under `contracts/` and a check that
holds it in seconds, with the static checks of `tools/check.sh`. A change that keeps its seam runs the seam's check
and its own part's; a change that moves a seam shows as a change to the contract, in the diff.

| Part | What the rest may ask of it | Contract | Held by | A change that keeps the seam runs |
|---|---|---|---|---|
| The people's models and clips | joints by name, clips by name, materials by the end of their name, a face's shapes, height, feet at the origin | `contracts/people.json` | `tools/people_contract.py` | `static`, `look`, `mem` |
| The hero levels' models | nodes, materials and flags by name; where the ground lies | the model's own interface at the commit before | `tools/model_contract.py` | `static`, `look`, `mem` |
| Any other model, picture or sound | names, flags, attributes, clips | the same | `tools/model_contract.py` | `static`, `look`, `mem` |
| The map's packs | the JSON they are packed from, decoded to the same values | the JSON itself | `pipeline/pack.py --check`, `tools/pack_check.js` | what the JSON's change reaches |
| The story's data | its frames; a frame's prose is read by the play of that frame only | `cities/shibuya/city.json` `game.story` | `tools/voice_check.py`, `tools/goals_check.js`, the rule for words in `tools/check_cache.py` | `static` and the story's part with that frame |
| The scripts, part by part | a global and the names on it | `contracts/parts.json` | `tools/seams.py` | the checks that ran the functions changed |

## The scripts' parts

`contracts/parts.json` lists twelve parts, the scripts of each, and for every global a part defines
(`window.OEAudio`, `window.OEStory` ...) the names other parts ask of it: 228 names across 69 globals in November
2026. `tools/seams.py` reads the scripts as they are and fails when a script asks another part for a name its
contract does not offer, when a contract offers a name its part no longer says, or when a script belongs to no part.

    python3 tools/seams.py            # the check
    python3 tools/seams.py --uses     # who asks what of whom
    python3 tools/seams.py --write    # the offers as the scripts ask for them now: a seam widened, said so in the diff
    python3 tools/seams.py part web/game/cars.js

| Part | For |
|---|---|
| game | The composition root, `web/game/game.js`: loads the map, makes every other part, runs the loop and the title |
| story | The story's engine: episodes, frames, the Stop, the dialogue and its log, the goals, the walk's talk |
| camera | Where the lens stands and how it moves: scripted shots, the talk's two-shot, a seat to watch from, the grade |
| people | The people drawn: rigs and clips, the crowd's copies, faces, the things carried |
| crowd | Who walks where: the crowd, the NPCs, the walking grid, the ways, the guide |
| traffic | Cars and their drivers, the junctions' lights, the helicopter, the trains |
| sound | Everything heard, made on the audio thread |
| hud | What is laid over the picture: the goal line, the cards, the viewfinder, the touch pad |
| light | The hour and the weather: sun, sky, night's lights, rain, ambient occlusion, the street's mirror |
| hero | The hero levels' loading round the player |
| world | The map drawn from its packs: buildings, streets, trees, materials, textures, visibility |
| device | The device's tier, the governor, the care of the WebGL context, telemetry |

What a name on a global returns (the object `OEStory.create` gives back, say) is not listed: its methods are asked
for through a local name, which a reader of the script's text cannot follow soundly. That seam is held the other
way, by what ran: the browser counts which functions each check runs, and a change inside a function a check never
ran does not send that check again ([CHECKS.md](CHECKS.md), "Checks by reach"). So the two together: the contract
says where one part may touch another, and the count says how far a change inside a part went.

`game.js` is the one part that may ask all the others, and it is 8,700 lines in one closure. It is being cut along
these seams, a section at a time (issue 131), so that a change's reach can be read from the files it touches and
fifteen sessions stop meeting in one file.

## A local name

A script may give a global a short local name (`const A = window.OEAudio` in `web/game/game.js`), and `tools/seams.py`
reads every `A.name` in that script as `OEAudio.name`: it does not resolve names by scope. So a local variable or a
parameter called `A` in another function of the same script (a head's vector, `A.y`) is read as the sound's `y`, and the
static checks fail with `asks the sound for OEAudio.y, read as A.y`. Give that variable another name. Where the global's
name is meant, add it to the contract as for any name (`python3 tools/seams.py --write`). In `game.js`, `A` is the
sound's.

## A new avatar set

The owner's example: "if I change the people's models next time, it should not touch the story at all, and the
story should not be played again." What the page asks of a person's model is `contracts/people.json`; a set that
gives it replaces the one in use and runs `static` (where `tools/people_contract.py` is), `look` and `mem`:
minutes. The story is not played. Exactly what a set has to provide:

1. **The index**, `web/assets/people/people.json`: for who you play (`heroes.characters`) a `file`, `height_m`,
   `ground_speed` for `Walk`, `Run` and `Sprint`, `clips`, and `neck_camera` (`lugs`, `lens`, `top`, `centre`, `old`:
   where the camera hangs); for everyone else (`npcs.characters`) a `file`, `sex` and `height_m`, under the ids the
   map casts (`cities/shibuya/city.json`: `character` in the story's cast and afterimages, `game.npcs[].look`,
   `game.crowd.cast`); and for each of the two a `bones` map from the eighteen logical names the code asks for
   (`Head`, `Chest`, `Abdomen`, `Hips`, `WristR`, `WristL`, and the upper and lower leg, foot, upper and lower arm
   and wrist of each side) to the set's own bone names.
2. **Each model**: in metres, y up, facing +z, its origin between the feet on the ground (within 6 cm) and as tall
   as the index says (within 6 cm, between 1.45 and 1.98 m); one skin whose joints include every bone the `bones`
   map names, one joint ending `LEye`, `REye`, `Neck`, `Head`, and `Pelvis` or `Spine`, and a finger to grip with on
   each hand (`<hand's stem>_Finger2` or `_Finger01`); a material ending `_body` (its texture's alpha marks skin from
   cloth) and one ending `_head`; hair cards on a material ending `_opacity`.
3. **Clips.** Who you play carries their own: `Idle`, `Idle_Neutral`, `Walk`, `Run`, `Sprint`, `Wave`, `Talk`, walked
   and run on the spot. Everyone else shares one file a sex (`npcs.clips`: `Idle`, `Idle_Neutral`, `Walk`, `Wave`,
   `Talk`, `Listen`, `Nod`, and every clip a person of the map is cast with; `npcs.field`: `Run`), bound by bone
   name, so every bone a clip drives must be a node of every model of that sex.
4. **Faces.** A model the index gives a `face`, and both of who you play, has a mesh with the fourteen shapes
   `face.js` moves (`eyeBlink`, `eyeSquint`, `eyeWide`, the three brows, `mouthSmile`, `mouthFrown`, `mouthPress`,
   and the visemes `aa`, `E`, `O`, `U`, `PP`).
5. **Who you play only**: the camera's materials (`camera_camera`, `camera_strap`, and `camera_strap1964` for the
   frames of 1964).
6. **The far crowd**: `crowd_cast.glb` with a node for each of the crowd's cast and its `~coarse` copy
   (`pipeline/crowd_cast.py --check`, as before).
7. **The guide dog** (`story.episodes[].guide.model`): clips `idle`, `walk`, `trot`, `sit`, bones `head` and `neck`,
   looking along +x.

What the contract does not hold, and a session still owes: how the set looks in the street at the episode's hour, in
stills beside the people already there, on a desktop and a phone (AGENTS.md, "Checking your own work"); and main's
full tier plays the story with it after it lands.

The contract has a place for an exception (`cast_clips_known`: someone cast with a clip their sex's file has not, who
stands in `Idle`), and none is in it: Mr Oda's `Drink` was the last, and the men's file has it since issue 177. A
rebuild of the clips keeps every clip the file already had (`build_people.py`), so a clip asked for by the regulars or
the walk's events, which no city's cast names, is not dropped.

## The hero levels

`web/game/hero.js` finds a level's materials by the start of their name (`ground`, `glow`, `tube`, `chase`, `refl`,
`paper`, `lamp`, `win`) and its nodes by name (`nocast`, what the city hides for it); `game.js` takes the walking
heights from the meshes whose material is named `ground*`. So a level's interface is its names, flags and
attributes, as for any model, and where its ground lies: each ground primitive's vertex count, bounds and placing
(`tools/model_contract.py`, read from the GLB's header in milliseconds). A level rebuilt with all of that as it was
(a facade sculpted, a sign redrawn, an atlas repainted) is loaded, looked at and weighed; one that lost a name is
played, and one whose ground moved is played and the guide led over it (`guide1`: his feet against what is drawn
under them; a forecourt's new planks left him 7.7 cm in the air on main, issue 155, before the ground was a seam). Until November 2026 any change to a hero level played the story.

## The story's data

A frame's prose (what is said, the goal's line, a note) is read when that frame is played and by nothing else. When
all that differs in the game's data since a check passed is prose inside the story's frames, the packs made from it
reach only the play of those frames: `story1` plays frames 1 to 4, `story2` 5 and 6, `story3` 7 and the last card
(which offers frame 1 again). A name, a clip, an hour or a place is not prose, and reaches whatever read the pack.
`tools/voice_check.py` reads every line with the static checks, whatever is played.

## The cut of game.js

`web/game/game.js` was 8,700 lines in one closure: every function in it can name every variable of it, so nothing
said what a section needs of the rest. It is cut a section at a time by `tools/cut.js`, which reads the closure with
TypeScript's checker and moves the statements between two lines into a script of their own, a function of one
argument: `g`, the rest of the game by name. Every use in the section of a name the rest declares becomes `g.name`,
and the line left in `game.js` hands over an object with a getter for each (and a setter for a `let`); the names the
rest uses of the section come back from the call, by name. So the part's surface is two lists, written at the top of
its file, kept in `contracts/parts.json` (`asks_of_game`) and held by `tools/seams.py`: a `g.name` the contract does
not list, or one `game.js` does not hand over, fails the static checks instead of being `undefined` in the page.
Nothing outside the section moves and nothing inside it is reformatted, so a branch that did not edit the section
merges cleanly; a branch that did carries its edit over to the new file by hand, with `g.` before the game's names.

    node tools/cut_survey.js                         # each section: its lines, what it would offer, what it would ask
    node tools/cut.js web/game/game.js 1600 1941     # the same for two lines, by the checker: exact
    KEEP=pilotEnd node tools/cut.js web/game/game.js 1600 1941 web/game/pilot.js OEGamePilot   # the cut

| Cut | Lines | Part | Asks of the game | Gives back |
|---|---|---|---|---|
| `web/game/pilot.js`, November 2026 | 342 (the autopilot of your own car, the driver assists) | traffic | 38 names | 11 |
| `web/game/rides.js`, November 2026 | 1,005 (taxis and rides: the drivers' step, the story's car, boarding, the helicopter's reach) | traffic | 60 | 24 |
| `web/game/routeline.js`, November 2026 | 165 (the route to go: the gold line, the way on foot) | crowd | 21 | 3 |
| `web/game/handset.js`, 23 November 2026 | 75 (the phone, N: order a ride, bring your car) | traffic | 17 | 5 |
| `web/game/trig.js`, 23 November 2026 | 20 (the trig stations' pillars) | world | 6 | 2 |
| `web/game/modeltext.js`, 23 November 2026 | 83 (text from the model: what a place says of itself, small talk) | story | 17 | 7 |
| `web/game/quests.js`, 23 November 2026 | 107 (the quests in parallel lines: what the game shows when a line moves on) | story | 34 | 21 |
| `web/game/heights.js`, 23 November 2026 | 51 (the height challenge) | hud | 13 | 3 |
| `web/game/photo.js`, 23 November 2026 | 125 (photo mode) | camera | 36 | 6 |
| `web/game/fishing.js`, 23 November 2026 | 29 (fishing from the shore; `viewingNoted` kept in `game.js`) | world | 29 | 5 |
| `web/game/objective.js`, 23 November 2026 | 34 (the objective's marker and the route's line in the world; `routeMode`, `routePeek` kept) | hud | 18 | 6 |
| `web/game/clock.js`, 23 November 2026 | 30 (the place's own clock; `sun`, `clockUtc` kept) | light | 14 | 3 |
| `web/game/benches.js`, 23 November 2026 | 70 (benches in the sun, the hour's presets; `benchBudget` kept) | light | 13 | 6 |
| `web/game/survey.js`, 23 November 2026 | 101 (surveying from a trig station; `surveyLabels`, `surveyFov` kept) | camera | 30 | 2 |
| `web/game/menus.js`, 23 November 2026 | 58 (the menu, the map, the passport; `bigView`, `waypoint`, `bigPins`, `picked`, `travelKey` kept) | hud | 14 | 5 |
| `web/game/region.js`, 23 November 2026 | 972 (the region round this map: the big map and its districts, travel, who you play, the title's screen; `titleKeyed`, `bigChips`, `bigNames`, `mapDrag`, `dragged` kept) | hud | 108 | 28 |
| `web/game/cardrive.js`, 9 December 2026 | 613 (your own car, the taxis' fares, the Scramble's boxes, the cars prepared to be taken, the car called; its 17 `let`s the rest reads kept; `carHome()` run after it, `AFTER`) | traffic | 83 | 40 |
| `web/game/helihome.js`, 9 December 2026 | 159 (the helicopter: made, its pad, its block over the road, its flight home unseen; its 6 `let`s the rest reads kept) | traffic | 24 | 8 |
| `web/game/seats.js`, 10 December 2026 | 113 (the walk's seats, sitting down and standing up, waiting with someone on Hachiko's wall, the lift's stops; `waitRun`, `liftAt`, `liftTurn`, `liftLeft` kept) | camera | 23 | 9 |
| `web/game/walkwire.js`, 11 December 2026 | 185 (the walk's hooks into walk.js: the block `if (story && window.OEWalk)`, 31 of 85 commits to `game.js` since 28 November; it gives nothing back) | story | 126 | 0 |
| `web/game/interact.js`, 11 December 2026 | 471 (what E does where you stand: `currentAction` and its offers, boarding and alighting, the helm, the closer look and the lens; `closeup`, `coachHeli` kept; the names the rest asks above it run only in later frames and handlers, `EARLY_OK`) | hud | 111 | 24 |

A `let` of a section that the rest of the game reads or sets stays in `game.js` (`KEEP=name`): the part asks for it
like any other name, through a getter and a setter, so both sides see one variable. Cut several sections from the
highest lines down: each cut moves the lines after it.

A local of a section's own called `g` (a canvas's context, a group, a parameter) would hide the part's `g` from every
name of the game's beside it (`g.world.add(g)`): the tool renames it `g_`, by its symbol. Found on 23 November 2026,
when three of six sections had one and `tools/seams.py` failed on `g.add` and `g.fillText`, which no contract offers:
the seam's check is what caught a cut that would have thrown in the page.

**What a cut buys, measured** (23 November 2026, from the counts of the functions each check ran on the six parts
of that day's first landing, the checks a page change asks for: the story's three parts, a phone's three budget
parts, `walk1`, `ride`, `mem`):

| Part | Functions | No check runs | A change to one function, minutes of checks (median, mean) |
|---|---|---|---|
| `handset.js` | 9 | 7 | 0, 20 |
| `modeltext.js` | 15 | 9 | 0, 24 |
| `quests.js` | 40 | 25 | 0, 32 |
| `heights.js` | 7 | 5 | 0, 25 |
| `photo.js` | 27 | 13 | 15, 16 |
| `pilot.js` | 20 | 15 | 0, 22 |
| `rides.js` | 98 | 30 | 20, 15 |
| `routeline.js` | 18 | 7 | 53, 46 |
| `game.js`, what is left | 1,512 | 553 | 15, 36 |

Read plainly: a cut does not shorten the checks of a change to one function. The reach rule already judged `game.js`
function by function, so a function reaches the same checks in a part's file as it did in the closure, and a
statement at a part's own level still runs in every check, as one at the closure's level did. What a cut buys is
elsewhere: the part's surface is written and held (a name used across it that is not offered fails in a second, as
the local `g` did); two sessions in two sections no longer share a file, so main moving under a branch is the
file-level rule (55 to 65 s, measured on each of that day's landings) with no function to compare; and the count
shows what nothing plays: 64 of the 102 functions of the six small parts are run by no check, the old free game's
tools that the story and the walk never reach. Those are candidates to be cut from the product, the owner's call
(AGENTS.md, "Nothing comes back by itself"), not to be kept green for nobody.

**What runs back** (9 December 2026). The closure's functions were hoisted, so a statement of a section that called a
function of the rest, which called a function of the section, worked: the cars' `carHome()`, at the section's level,
calls the game's `carHome`, which calls the section's `kerbNear`. Cut, the section's functions reach the rest only when
the part's call has returned, by the names it gives back; the first cut of the cars stopped the page at its load on
"Cannot access 'kerbNear' before initialization", with the static checks green. So `tools/cut.js` follows the
statements a part runs as it is made through every function they call or hand on (their own and the rest's), and
refuses a cut where a function of the rest that they reach names what the part gives back, with the way to it;
`AFTER=line` leaves such a call in `game.js`, after the part's line (where `carHome()` only sets where the car is to
wait, the same either side of the section's other statements). It refuses too where the rest names what the part
gives back above the section (`EARLY_OK=1` once a person has seen it cannot run before the part is made: `game.js`
waits on its loads above most sections, and a handler or a timer could run in that wait). And a cut is played before
it lands: the page loaded once (`tools/check.sh` does), not the static checks alone.

## What to cut next

Ranked on 9 December 2026 by `node tools/cut_churn.js` (the commits to `game.js` since 28 November, merges left out:
85, each counted once in each section and statement it changed) against `node tools/cut_survey.js` (what a section
would ask and offer) and `node tools/cut_churn.js --branches --since 2026-12-01` (the statements the open branches
change: a cut waits until they land, or takes the lines round them).

| Section | Lines | Commits | Asks, offers | In flight | Verdict |
|---|---|---|---|---|---|
| cars (your own, taxis' fares) | 613 | 20 | 83, 40 | none | cut: `cardrive.js` |
| vehicles (the helicopter's home, ferries, trains, rooms, seats, pastimes) | 437 | 17 | 65, 55 | `pastimes` (stage) | the helicopter's home cut: `helihome.js`; the seats and waits: `seats.js`; the rooms round `pastimes` wait for it to land |
| the walk | 486 | 32 | 87, 54 | its `if (story && OEWalk)` block (online-layer, then-view) | the block cut, 11 December: `walkwire.js` |
| interaction | 471 | 16 | 102, 26 | `currentActionAny` (stage, main-red-4) | after those land |
| camera shots | 704 | 23 | 303, 20 | `vehicleHudFill` (then-view) | woven: its state gathered first |
| the loop (`simulate`, `frame`, `rig`) | 1,917 | 37 | 278, 34 | `simulate`, `frame` (three branches) | last: the composition root's own loop |
| load | 1,270 | 12 | 19, 76 | `npcLoad` | not by `cut.js`: it awaits at the closure's level |
| the story | 1,258 | 13 | 109, 66 | `walk`, `air` | woven |
| people and traffic, input, start | 465, 467, 396 | 6, 7, 7 | 39 to 165 | `pendingRig` (root-yaw) | small gains |

The churn sits in four places: the loop's `simulate` and `frame` (21 commits each), the walk's block (31), the camera
shots' one statement of hooks (21) and the interaction's `currentActionAny` (15). They are where every feature plugs
in, and they are what is in flight; a cut of them while three branches edit them would move those branches' work
under them. The sections cut first are the ones whose churn was a feature's own lines (the cars), so that a branch
on the traffic no longer opens `game.js` at all.

What a cut is not: a redesign. The section asks for what it used, which for the sections woven into the loop is most
of the game (`tools/cut_survey.js`: the loop asks 198 names, the camera's shots 249). Those want their state gathered
first; the order by which the survey says a cut is cheap is the traffic (cars, taxis and rides: lines no branch was
in), the old free game's tools (the height guess, the survey, the phone), the route, the input, and last the story's
section, the loop and the camera.
