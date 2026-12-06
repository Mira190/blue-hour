# The walk's air challenges

Asked for by the owner in December 2026: on the walk (never in the story's episodes), a helicopter course to fly against
the clock, and a parachute jump onto a target. The tone was decided with the ask: **no floating coins or glowing icons.**
The city stays real. Every gate and every mark is a thing that exists over Shibuya:

- the **red aircraft warning lights** on the towers' tops (Japan's Civil Aeronautics Act art. 51: every structure 60 m or
  more over the ground carries them; web/night.js already draws them where the map's towers stand);
- the **searchlights** the city's rooftops shine into the sky for an event;
- the **fire service's H and R** painted on the high roofs (pipeline/roofkit.py), and the **crossing's own stripes**,
  where its diagonals meet, lit at night by a light from the screens' roof.

| What | Where |
|---|---|
| The courses and the jumps, from the map | `pipeline/air_courses.py` → `cities/shibuya/city.json` `game.walk.air` → `game.json` (game_text.py, pack.py; district.py cuts it for a phone) |
| The helicopter's courses: the lamps, the gates passed, the time, the wind | `web/game/aerial.js` (part `air`, contracts/parts.json) |
| The parachute: the kit, the flight, the landing, the jumper's pose, its camera | `web/game/chute.js` (part `air`) |
| The helicopter carried by the wind | `web/game/vehicles.js` `update` (`inp.wind`) |
| The helicopter flown home once you have jumped | `web/game/game.js` `heliLeft` (and `heliHomeStep`, from its climb) |
| The sound | `web/game/audio.js` `canopy()`, `crack()`, and `wind()` and `rotor()` as before |
| The words | `web/i18n/{en,zh,ja}.json` `air.*`, `dyn.air.*` |
| The look on the screen | `web/game/pastimes.css` `.g-air*` |
| The check | `tools/air_play.js` (`tools/check.sh air`, a desktop and a phone), its beat in `tools/walk_play.js`; the stills `tools/air_shot.js` |

![The courses and a jump from the air at dusk and at night, on a desktop (tools/air_shot.js)](images/air-stills.jpg)

![The same on a phone, at dusk and at night](images/air-stills-phone.jpg)

## Keys

| | Desktop | Phone |
|---|---|---|
| The challenges (in the helicopter; on SKY's roof, the jump from it) | G | the second button |
| Fly | W/S, A/D, Space up, C or Shift down | the stick, the up and down buttons |
| Jump (a jump armed, high enough) | J | the second button |
| Open the canopy | Space | the second button |
| Under the canopy: turn, brakes | A/D, S | the stick to the side, back |
| Flare | Space, held | the second button (a flare held as long as one takes) |

## The helicopter's courses: a light check

Three rounds of the towers round the station, a gate at each tower's warning light, made from the map by
`pipeline/air_courses.py`; nothing is placed by hand.

| Course | Tier | Gates | Length | Heights | Gate radius | The course's own gusts |
|---|---|---|---|---|---|---|
| Station round | easy | 6 | 518 m | 134 to 244 m | 18 m | none |
| Over the hill | harder | 6 | 761 m | 131 to 244 m | 13 m | some |
| The crowns | hard | 9 | 1108 m | 128 to 244 m | 9 m | strong |

- **A gate.** The script finds each tower's warning lights as web/night.js does (the highest solid of every building over
  100 m; a light at each of its four corners furthest out on the diagonals, one on a slender top, 0.6 m over the roof).
  For each tower in a course it tries every light, set out from the tower through it by three distances and at two
  heights (the light's, and a little over it), and keeps the places whose disc has room. It then searches the whole line
  for the shortest course whose every way between two gates is clear of the map's solids, with a rotor's width and a
  margin (a Viterbi search over the candidates). It fails, and writes nothing, where a gate has no room, a way meets a
  wall, two gates stand under 40 m apart, or a gate lies more than 380 m from the hero level's middle.
- **Its lamp.** A searchlight on that roof corner (a drum on a yoke, its lens lit) shines from the light through the
  gate's middle and on into the sky. Its shaft is a searchlight's, under two degrees across: a metre or so wide where it
  crosses the way, some nine at its far end. A first try drew it as wide as the gate, and seen near its axis it was a
  grey veil over half the picture. The gate is the air round the shaft there: its sight on the screen is as wide as the
  gate, and a pass anywhere inside it counts. The shaft is drawn as a volumetric spotlight is: brightest along its axis,
  fading at its edges as seen side-on and along its length. By day it is faint, at dusk and at night it is what you fly
  by, and in the rain the drops light it more.
- **The next and the one after.** The gate to fly has its beam swung down across your way. The one after shows its beam
  pointing up into the sky, dimmer, so the player always sees two ahead. Passed, the tower's warning light answers: it
  blinks four times, with a white flash at the first, as a lamp under test does. Then the beam swings back up into the
  sky at a searchlight's pace (its yoke turned by a motor, some 40 degrees a second), and the next roof's swings down.
- **Passing.** A gate is a disc facing the way through it, from the gate before to the gate after. It is passed when the
  helicopter's cabin crosses its plane, going the course's way, within its radius. Wide of it (within four radii) it is
  not passed, the screen says by how much, and the gate must be flown again: a missed gate never ends the run.
- **The clock** runs from the first gate to the last. The best time of each course is kept in this browser
  (`localStorage` `bh-air-best`). The first finished round of a course is paid for as the light check it is: the
  building managers pay ¥3,000 for the report, and ¥500 for a faster one (the purse, docs/PURSE.md).
- **On the screen.** The round's line sits at the top in the story's goal style: the kicker, the light it is on, the
  time and the best. A sight in the viewfinder's corners stands round the next gate's lit width, with its distance; out
  of the picture, it sits at the screen's edge on the way to it.
- **Wind and rain.** While a course is flown, the air the helicopter flies in moves (`inp.wind` in vehicles.js `update`).
  The weather's wind (OEWeather) is made stronger with height by the power law of the wind over a city (exponent 0.28 to
  300 m), and taken at a share of it by tier (0.55, 0.8, 1). Over it go the course's own gusts, a few slow sines: lulls
  and swells, not noise, and a little up and down. Rain makes the gusts half again as strong.

## The parachute

Three jumps, each onto a mark the city has painted:

| Jump | Tier | From | Onto | Ring |
|---|---|---|---|---|
| Onto the crossing, from SKY | easy | SHIBUYA SKY's roof, 230 m (a short opening, as from a roof) | the Scramble's middle, where its diagonal stripes meet | 25 m |
| Onto the store's R | harder | the helicopter, over 450 m above the ground | the fire service's R on the Seibu store's roof, 47 m up | 10 m |
| Onto Sakura Stage's H | hard | the helicopter, over 600 m | the H pad on the Sakura Stage tower, 192 m up among towers | 12 m |

A jump is armed from the menu; in the helicopter, J (or the second button) jumps once it is high enough. Out of its door,
you leave it hovering and its own pilot flies it home to its pad over every roof on the way. A free jump, onto nothing,
is offered over 150 m.

### How it flies

- **Free fall.** Gravity against the air's drag, k |v| v with k = g / 55² (belly to earth, terminal about 200 km/h,
  FAI). The air mass carries you with the wind. A turn of the body (A/D) turns the heading. A track (W) turns some of
  the fall into way across, up to 14 m/s. The body is laid belly down, arched: the arms out to the side and up towards
  the head, the knees bent, the feet up behind, the head up.
- **The opening.** The pilot chute, the bag and the lines paying out, line stretch a third of the way in (the crack),
  then the slider coming down the lines as the cells fill. It takes about 3 s, and 2 s from the roof's short delay. The
  drag rises over it and takes the fall's speed down to the canopy's. The device that opens it for you fires at 140 m
  over what is under you, and from the roof after 3.2 s of fall.
- **The wing.** A nine-cell ram-air canopy of some 21 m² (230 sq ft), flown by its brake setting from the USFS table:

  | Brakes | Across | Down |
  |---|---|---|
  | none (full flight) | 10 m/s | 4.0 m/s |
  | a quarter | 6.7 | 3.55 |
  | half | 4.7 | 2.75 |
  | three quarters | 2.9 | 3.0 |
  | full | 1.0 | 5.2 |

  The airspeed lags the setting: it gathers over about 2.2 s, and bleeds off faster the deeper the brakes, whose drag it
  is (1.2 s with none, 0.5 s at full brakes). The sink is the table's at the setting's own airspeed, divided by
  (airspeed / the setting's airspeed)²: the wing's lift goes as the square of its speed, its lift coefficient set by
  the brakes. So with speed in hand it is held up (the flare, and the surge when the brakes go down from full flight),
  and with less it dives when the brakes are let up, to at most a third more sink.
  - A toggle turn (one side down) yaws it up to 1.4 rad/s (a full turn in about 4.5 s at full flight). A turn sinks it
    more, and the jumper swings out under it, banked by the turn: tan(bank) = speed × turn rate / g.
  - The way over the ground is the wing's airspeed plus the weather's wind, which is stronger with height.
  - A canopy that brushes a wall is swung off along it and fills again: turned away, its airspeed knocked down to 3 to
    6 m/s but never to a stall. A first try stalled it against the glass, and it slid down Scramble Square's facade at
    the full brakes' sink.
- **The flare.** Both toggles down fast from full flight turn the airspeed the wing has in hand into lift. For a
  second or two it barely comes down, and then it sinks as at full brakes. The timing is the skill:
  - begun 2 to 3 m over the ground (about 0.65 s from it at the final's sink), it lands under 2 m/s down and 3.5 across;
  - begun higher, it drops; lower, it lands hard.
  Tuned offline against the USFS's 1 to 2 s of float.
- **The landing.** On the walk's ground or a roof (nav.floorAt), with the walk's own solids holding you off walls on the
  way. It is soft under 2 m/s down and 4 m/s across, and rough otherwise: a parachute landing fall, the knees deep. It is
  scored by how far from the mark's middle the feet came down, and only on the mark's own roof or ground. A rough
  landing counts 2 m more. The best of each jump is kept (`bh-air-jumps`). The first landing on a mark pays ¥2,000, and
  a better one ¥300. The canopy settles forward onto the ground and is gathered up.
- **The mark's lights.** A pad's square has 16 green perimeter lights round its edge, as a helipad's touchdown area is
  lit. The paint is roofkit's. The crossing's middle has a pool of light from a rooftop spot, brightest at its rim as a
  spot's pool is. Both are faint by day and clear at night.

### The kit

It is built in three.js by `chute.js`, and only when a jump is made:

- **The wing.** Nine cells across an arc of radius 9.5 m (the tips lower than the centre, as a ram-air wing hangs). Its
  section is a thick, round-nosed airfoil (a NACA four-digit thickness of 16 per cent with a little camber). Each cell is
  puffed between its ribs, and the trailing edge is drawn down by that side's brake, more towards the tip. It flutters
  as it fills.
  - Its colours are the walk's own card: the night's indigo, a cream cell either side of an amber centre, and amber tips.
    It is an original scheme, no maker's.
  - It is rebuilt each frame from its shape: 55 by 29 vertices.
- **The lines.** Four rows (A to D) on ten line ribs, down to the four risers at the shoulders, with the fronts carrying
  A and B and the rears C and D. Five brake lines a side run from the trailing edge to the toggles on the rear risers,
  pulled down with the hands.
- **The rest.** The slider comes down the lines as it opens. The pilot chute is a small dome and its mesh, on its bridle
  from the wing's top centre. The deployment bag is seen for a moment.
- **The harness and container.** They are on the jumper's own bones: the container and its flap on the chest's back,
  the chest strap, the leg straps round the thighs, and the main's handle.

### The jumper

- **The rig.** The player's own rig is posed each frame over its clip by two-bone IK (the law of cosines, as bike.js):
  - the arch in free fall;
  - under the canopy, the hands on the toggles, down with each brake and both at the flare, and the legs hanging forward
    and together, lifted at the flare;
  - at the landing, the knees deep.
- **Poses laid over the clip.** Every bone turned is kept as the clip left it and put back before the next
  `rig.animate` (AGENTS.md, "A pose laid over an animation is taken off before the next frame").
  `tools/air_play.js` holds the world and fails on a pose that drifts.
- **The camera.** It sits behind the jumper: above and behind in free fall, looking down past you, and behind and a
  little below the wing under the canopy, with the way ahead and the mark in the picture. It is drawn in along the way
  to the jumper where it meets a wall (nav.clearFraction) and kept over what is under the lens.

## Sound

Every sound is made on the audio thread, from oscillators, filters and gains (docs/SOUND.md, "Every sound on the audio
thread"):

- **The fall's roar.** The wind bed (`audio.js wind`), at the fall's speed.
- **The opening's crack.** `crack()` is a burst of low-passed noise over a short low knock, ducking the rest a moment.
- **Under the canopy.** `canopy(level, flutter)` is the air through the lines and over the fabric (low noise that opens
  with the speed), and the fabric's flutter (a band of noise beaten by a slow oscillator, faster as the wing is worked).
- **The rotor.** As before; it is heard from where you are once you have jumped, going home.

## Found on the way: the walk's floor on a parapeted roof

The check found the jumper standing 1.15 m over the drawn H on Sakura Stage's roof. Seibu's roof agreed to 6 cm.

- **The cause.** A flat roof with a parapet is drawn with its deck the parapet's height under the solid's top, with
  the coping round it (`web/buildings-geo.js`, by style: 0.5 to 1.3 m). The walk's solid for the building
  (`web/game/nav.js`) ended at the solid's top. So on every such roof the walk's floor was the coping's height.
- **What it affected.** A walker on a roof, the helicopter's skids set down on one (`vehicles.js` skidFloor reads
  `nav.groundBelow`), and a jumper all stood on the air over the drawn deck. That is every parapeted flat roof on the
  desktop's set; the phone's lighter set draws no parapet, and was not affected.
- **The fix.** One rule now decides both: `OEBuildingsGeo.parapetOf(B, si, small)` gives how far under the top the
  deck is drawn (none for a pitched roof, a walked deck, a low part, a ring too small to inset, or the lighter set).
  The drawing uses it, and nav's building solid ends at that deck. The coping's ring, a few centimetres of the roof's
  edge, is no longer a wall to the walk.
- **Not under a landmark's deck.** A roof whose deck a landmark furnishes keeps its top: SHIBUYA SKY on Scramble Square.
  There the walk stands on the landmark's floor and the solid's top that meets it. The first fix dropped that roof too,
  and story1 found frame 4's player held 50 m from the guide behind a 1.5 m step. nav reads its landmark cells at the
  roof's middle and eight points out towards its corners.
- **The check.** `tools/air_play.js` lands on two roofs with marks and reads the feet against the drawn meshes,
  instanced ones included, since the painted mark is the roof kit's.

## Only over the hero level

The courses and the marks are kept within 380 m of the hero level's middle (docs/HERO.md: the drawn ground runs 320 m
past its circle). The far map is simplified, and it was judged ugly from the air. `pipeline/air_courses.py` fails on a
gate or a mark past that, and `--check` fails when city.json is not what the map gives now.

## Research, and what was adopted

Surveyed in December 2026: the frontier and open-source work that runs in a browser, real canopy flight and skydiving,
and how the best-regarded games design flight and landing challenges.

| Work | What it is | Licence | Adopted |
|---|---|---|---|
| USFS, *Ram-Air Parachute Training Guide* (2018), pp. 111–118 | Measured speeds of a ram-air canopy by brake setting; turns; the dynamic flare | a US government work (public domain) | The wing's polar (the table above); the turn's 4 to 6 s a revolution; the flare's 1 to 2 s and the drop after it flared high |
| USPA, *Skydiver's Information Manual* 5-9 and glossary | Landing: glide about 2.5 to 1, the flare from about twice body height, the final turn under 45°, the PLF | © USPA (read) | The flare's height in the harness's steady hand; the rough landing's PLF |
| FAI ISC (fai.org) | Terminal speeds: belly about 200 km/h, head down 240 to 290 | © FAI (read) | The free fall's drag (terminal 55 m/s) |
| CSPA, "Hard Openings"; dropzone.com safety articles | The opening: 3 to 4 s, from 110 to 130 mph down to 20 to 30 | © (read) | The opening's time and its drag |
| FAI/ISC, *Style & Accuracy Landing Competition Rules* 2025, §5.1 | Accuracy: a 2 cm dead centre, scored by the distance to it; a 20 m circle; wind to 7.5 m/s | © FAI (read) | Scored by distance from the middle; ringed targets of 10 to 25 m for a game's hand |
| Japan's Civil Aeronautics Act art. 51, Enforcement Regulations art. 127 (e-Gov) | Aircraft warning lights from 60 m; a building from 150 m flashes red at its top | law text (no copyright) | Warning lights as the gates; the towers' red lights |
| Tokyo Fire Department, 予防事務審査・検査基準 2-2-10 (2022) | Rooftop H pads (17, 20, 24 m square) and R spaces (10 m square), yellow on green | © TFD (read) | The marks to land on (painted by roofkit) |
| Robinson R44 figures; FAA *Helicopter Flying Handbook*; NTSB SA-062 | A light helicopter's speeds and climb; wind in the hover | public | The courses' scale; wind as drift and gusts |
| Gultepe et al. (2010), rain and visibility | Visibility against the rain's rate | a paper | The rain hazing the far beams |
| threex.volumetricspotlight (Jerome Etienne), after John Chapman's "Good Enough Volumetrics for Spotlights" | A cone whose shader fades with the view's angle and the distance | MIT | The searchlight's shaft (the idea, written again here for this page's three.js and its fog) |
| three-good-godrays, pmndrs postprocessing | Screen-space god rays from shadow maps | Zlib | Not used: a post pass and shadow maps per light, too dear for a phone, for three beams |
| three.js `webgpu_volume_lighting` | Raymarched volumetric fog | MIT | Not used: WebGPU only |
| cannon-es, rapier, ammo.js | Rigid-body (and soft-body) physics in a browser | MIT, Apache-2.0, zlib | Not used: a canopy's flight is a table-driven model, and cloth was not needed to draw it |
| JSBSim (wasm ports) | Full flight dynamics | LGPL-2.1 | Not used: heavy, early in the browser, and no canopy model |

No open browser simulator of a canopy or a paraglider was found worth adopting. A table-driven wing with the wind added
as a vector is simpler and closer to the measured figures.

How games design these challenges was studied for their principles, not their look. This is what was adopted:

- the gate to fly is lit and the next shown dimmer, so that two are always seen;
- an off-screen gate is pointed to at the screen's edge;
- gates are generous for their tier: a pass not counted is the commonest complaint;
- a missed gate is flown again, never an instant failure;
- a personal best is kept for each course;
- wind is the main lever of difficulty (calm, then steady, then gusts, then rain), shown in the world and by an arrow;
- a landing is scored by its distance and its softness.

No other game's look, names or designs were copied.

## What it was checked with, and what was not

- `tools/air_play.js`, run by `tools/check.sh air` on a desktop and a phone. The wind is pinned so that every run
  flies the same air (2.5 m/s at 10 m from the north-west for the courses; `WIND=x,y`). It flies each course gate to
  gate on a steady hand through that wind and the course's gusts, and fails on:
  - a gate not reached, not counted, or counted out of order;
  - the helicopter inside a building;
  - the camera behind something drawn near a gate;
  - a best time not kept.
- It also jumps onto each mark and once away from one, and fails on the list below.
  - The marks are flown for in still air. The jump leaves from the side whose glide line to the mark is clear (of
    eight bearings, the one that stays 6 m over every roof longest), 400 m out, and pulls 300 m over the mark.
  - Under the canopy a homing hand chooses its brakes every half second by flying the next minute ahead for eight
    settings. It lets them up 35 m over the mark and flares 0.65 s from the ground.
  - The wind's own work is checked apart: in a pinned wind the canopy's way over the ground must be its airspeed
    plus the wind at its height.
  - A first harness flew patterns into the wind and missed. The pilot was not the thing under test.
  - a landing off its ring or not soft;
  - one counted on the mark when it was not;
  - feet that sink or float more than 0.15 m against the drawn meshes (a ray down, as tools/drawn_seat.js);
  - a pose that drifts in a held world.
- `pipeline/air_courses.py --check` (static) fails when the courses in city.json are not what the map gives.
- Stills from the air at dusk and at night, on a desktop and a phone (`tools/air_shot.js`, a contact sheet).
- Not checked: a real GPU, WebGPU, Safari or iOS. The canopy's sound on an iPhone has not been heard.
