# The walk's bicycle

Between walking and driving, Tokyo rides a bicycle: the mamachari, a step-through city bicycle with a basket on the
front, ridden on the footways at a walking pace and in the road with the traffic, and parked in rows by every station.
On the walk a share cycle can be taken from its port, ridden, rung through the crowd, walked beside you where the crowd
is thick, and stood on its stand or docked again. The city reads differently at that pace: faster than on foot, close
enough to hear the street, slow enough to see faces.

Never in a story's episode: `web/game/bike.js` is made on the walk only (`game.js` `bike`, `bikeOn`), its ports drawn and
its keys heard only while the walk is being walked.

| What | Where |
|---|---|
| The model | `blender/build_bikes.py` → `web/assets/bikes/bikes.glb` (meshopt) |
| The ports and stands | `pipeline/bikes.py` → `cities/shibuya/city.json` `game.walk.bikes` → `game.json` (game_text.py, pack.py; district.py cuts it for a phone) |
| Riding, the rider's pose, the crowd, the lamp, the spray | `web/game/bike.js` (part `traffic`, contracts/parts.json) |
| The sound | `web/game/audio.js` `bike()`, `bikeBell()` |
| The koban | `web/game/koban.js`: an umbrella held riding, a footway at a road's pace, the scramble against the light |
| The words | `web/i18n/{en,zh,ja}.json` `bike.*`, `dyn.bike.*`, `dyn.koban.say.umbrella.*`, `dyn.koban.say.pavement.*` |
| The check | `tools/bike_play.js`, and its beat in `tools/walk_play.js` |

## Keys

| | Desktop | Phone |
|---|---|---|
| Take a share cycle, get on, get off when slow | E | the prompt's button |
| Pedal, brake, steer | W, S (or Space), A/D | the stick |
| Push hard | Shift | the stick to its edge |
| The bell | B | the prompt's button while riding |
| Off to walk it; stand it, or dock it at a free bay | X | the second button |
| An umbrella up or down in the rain | U | the second button |

## The model

A 26-inch mamachari as sold in Japan (JIS D 9111): 26 x 1-3/8 tyres (660 mm), a 1.08 m wheelbase, a 66 degree head
angle with a 45 mm rake, a 165 mm crank, a 33-tooth ring and a 14-tooth sprocket. Modelled finely: the twin-tube
step-through frame, the swept-back city bar with its rod levers and grips, the bell (a dome and its striker), the wire
basket on its stays, the hub dynamo and the lamp on the fork crown, the sprung saddle on its two coils, the rear
carrier, full mudguards with the red reflector, the chain (rollers and side plates, a link every 12.7 mm) under its
half guard, the band brake's drum, the ring lock on the seat stays, the two-legged stand, 36 spokes laced to the
flanges, the tyre's tread. The share cycle is the same bicycle with a motor at the bottom bracket, its battery behind
the seat tube and the dock's terminal on the carrier, in the scheme's own livery (deep teal and a pale grey: an
original scheme, no operator's colours or name). Every part that moves is a node at its pivot (the steering on its
axis, given in the node's extras; the wheels, the cranks, each pedal, the stand), and empty nodes mark the saddle's top
and the grips for the rider.

Each bicycle has a far model too (`*_far`: a fifth of the triangles, no spokes, treads or chain links). The ports and
stands draw every bicycle by its far model, instanced, one draw a material, and of them only those the camera has
(`cull`, asked as each frame is drawn); the few within 9 m of the camera are drawn whole, and the one you ride always is. The lamp lights no light (one more light recompiles every material): its lens
glows and a pool of warm light lies on the ground ahead, brighter with speed as a hub dynamo's is.

## How it rides

A kinematic bicycle with the lean a steady turn balances, and a rider who corrects it:

- **The push.** Power over speed (a commuter's 170 W, near twice that held hard), against rolling resistance
  (Crr 0.009) and the air (CdA 0.62 m²): about 18 km/h on the level. The share cycle's motor helps as Japan's rule
  for power-assisted bicycles lets it: up to twice your push to 10 km/h, falling to nothing at 24.
- **Steering and lean.** The curvature asked of the stick is no tighter than the bars allow at a walking pace (a 0.62 rad
  lock) nor the lean at speed (30 degrees, where a mamachari's pedal meets the ground). The yaw rate is v tan(steer) /
  wheelbase. The lean is the one that balances the turn, tan(lean) = v² curvature / g, reached through a damped spring;
  the bars show the countersteer that starts it (a moment's turn the other way while the lean catches up).
- **The wobble.** Below the speed at which a bicycle steadies itself (the weave speed of the benchmark bicycle, about
  4.3 m/s) the rider keeps it up with the bars: small corrections at the bars and the sway they bring, larger the
  slower. At a stop a foot goes down and the bicycle leans onto it.
- **The pedals.** Turned with the rear wheel through the gears (v / 4.6 m a turn) while you pedal; coasting they stop
  (a freewheel), settling level, and the freewheel's pawls tick.
- **Braking.** 3.6 m/s² with both levers dry, less in the wet (the rim and the band lose grip), with the band brake's
  squeal when it bites wet.
- **The ground.** The walk's own grid (nav.slide, nav.walk) for the middle and the front wheel: slid along a wall, up a
  kerb with a jolt and some speed lost, stopped at steps (get off and walk it), pushed out of a car's box or a post's
  ring with the speed it costs.
- **The crowd.** You are a body to the crowd moving at your pace (actors.js, as on foot and as a car), a wider one for
  two seconds after the bell, so they step aside before you get there. Ride into someone and you stop; ride a footway
  fast through people and someone says so; ring and someone answers.

## The rider

The player's own rig, posed each frame over its idle clip by two-bone IK (the law of cosines for the knee or the elbow,
bent towards a pole): the hips set on the saddle, the back leant over the bars (more as you push), the head kept level,
each foot on its pedal with the knee forward and a little out, each hand on its grip with the elbow down and out. A foot
down at a stop. Walking it, the walk's clip, and the right hand across to the near grip. Every bone turned is kept as
the clip left it and put back before the next `rig.animate` (AGENTS.md, "A pose laid over an animation is taken off
before the next frame"); `tools/bike_play.js` holds the world and fails on a pose that drifts. `people.js` gives the bones
by their logical names (`rig.joint`).

## The rain and the koban

On a wet street the tyres hiss and throw a fine spray behind them. In the rain U holds an umbrella up as you ride, as
people do, though Tokyo's rules forbid it (one hand off the brakes): within sight of the koban its officer notices, as
for a walk against the light, and says so. So does a footway taken at a road's pace (over about 12 km/h): a bicycle on
a footway goes at walking pace or near it. The scramble's box against the light is the same offence on a bicycle as on
foot; the carriageway is where a bicycle belongs, and is no offence.

## The ports

The share cycles' ports and the neighbourhood's stands are OpenStreetMap's (`amenity=bicycle_rental`, `amenity=bicycle_parking`
round the scramble, `cities/shibuya/scramble_osm.json`), written into the walk's data by `pipeline/bikes.py`. A port keeps
its place's name in both scripts and the scheme's reference, never an operator's brand. The page lays each out on the
ground it finds there: a row of bays along the nearest wall, the front wheels to it, every bay on ground a walker can
stand on and none on the carriageway; two bays in eight left free. A share cycle left away from a port is taken back to
the nearest free bay once you are far from it. The neighbourhood's own mamachari at the stands are locked (their ring
locks).

## Research, and what was adopted

Surveyed in December 2026 for what runs in a browser:

| Work | What it is | Licence | Adopted |
|---|---|---|---|
| Meijaard, Papadopoulos, Ruina, Schwab, "Linearized dynamics equations for the balance and steer of a bicycle: a benchmark and review", Proc. R. Soc. A 463 (2007) | The Whipple-Carvallo benchmark bicycle and its eigenvalues | a paper | The weave speed (about 4.3 m/s) below which the wobble grows; the countersteer that starts a lean |
| BicycleParameters (mechmotum, moorepants) | Python: the Whipple model's parameters and its linear analysis, a Dash web app on a server | BSD-2-Clause | Read for the benchmark's numbers; no code (Python, not in the page) |
| PyDy's Carvallo-Whipple example | The nonlinear model in SymPy | BSD-3-Clause | Read; the full model is more than a game's step needs and is unstable at a walking pace without a rider model |
| BRiM (TU Delft) | Modular bicycle-rider models in Python | BSD-3-Clause | Read for how a rider's lean is modelled; no code |
| three.js `CCDIKSolver` | Iterative IK for skinned meshes | MIT (three.js) | Not used: a limb of two bones has a closed form; CCD drifts frame to frame and needs its links declared on the rig |
| Two-bone IK by the law of cosines | The textbook closed form | none (mathematics) | Written here (`bike.js` `limb`), as `people.js` already does for the umbrella's hold |
| JIS D 9111 and Japan's rules for power-assisted bicycles | Sizes of a city bicycle; the motor's help by speed | a standard and a regulation | The sizes of the model; the share cycle's assist curve |

No browser bicycle simulator was found that models balance well enough at a walking pace with a rider; games keep a
kinematic bicycle with a lean model and animate the rider over it, as here. Nothing of another game's look or design was
copied.

## What it does not do yet

- Other cyclists in the crowd who ring back and pass (the crowd answers the bell in words only).
- A road bike: the model's builder is ready for one, and nothing in the walk asks for it.
- A real GPU, Safari and iOS have not been seen riding it.
