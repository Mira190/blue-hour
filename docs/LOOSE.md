# The street's loose things and the works yard

On the walk (never in a story episode), the street's loose things answer what touches them as the real ones would:
traffic cones and the bars between them, the yellow-and-black A-type barriers, the A-frame boards outside shops, the
recycling boxes by shop fronts and the cans beside them, cardboard put out by a door, a row of parked bicycles on their
stands, a clear vinyl umbrella let go of in a gale, and the works yard's stacked materials. Push them on foot or bump
them with your car: they tip, fall, roll and slide, sound as what they are made of on dry or wet paving, and settle.
`web/game/loose.js` (the things), `web/game/site.js` (the yard), `web/data/shibuya/loose.json` (where each stands).

## Why, from first principles

Games that let every material break and fall went viral because the world answered honestly: play came out of physics
rather than rules. Blue Hour is quiet and knocks nothing down; the same pleasure at a human scale, and in its tone, is
the street's loose things moving as they really would. Shibuya is also always under construction (the station's
rebuilding runs to fiscal 2031), so a works yard you can walk round and nudge is true to the place.

## The engine: what was surveyed, what was adopted

| Engine | Kind | Licence | Size (gzip) | For this |
|---|---|---|---|---|
| Rapier (`@dimforge/rapier3d-compat` 0.21.0) | Rust → WASM | Apache-2.0 | 1.17 MB wasm + 35 KB glue | fastest and deterministic, but a megabyte for a few dozen small bodies near you |
| Jolt (`jolt-physics` 1.1.2) | C++ → WASM | MIT | several MB | built for whole worlds; far more than needed |
| ammo.js (Bullet) | C++ → asm/WASM | zlib | ~1.9 MB | old API, large |
| oimo.js | JS | MIT | ~50 KB | unmaintained; boxes and spheres only |
| **cannon-es 0.20.0** | **JS** | **MIT** | **75 KB** | convex shapes, compounds, heightfields, sleeping, constraints, collision events: all that's needed |

Adopted: **cannon-es 0.20.0** (MIT, `web/vendor/cannon-es/`, its `LICENSE` beside it), unchanged from the npm package's
`dist/cannon-es.js`. It is loaded by `import()` the first time the walk brings you within reach of a thing (never on
the title, never in the story), so the page's first load is unchanged. Learnt from the others' design, not copied:
Rapier's and Jolt's "only simulate what is active" (islands put to sleep, a small active set), which is the whole of
this system's budget.

## What is not seen costs nothing

- A thing is **drawn** within 140 m of you (cans within 45 m), each kind as **one instanced draw** (13 kinds at most,
  one atlas texture for all of them, drawn once by the canvas).
- A thing is **given a body** within 16 m of you and loses it beyond 22 m. Bodies start asleep: a street of standing
  cones costs nothing until something touches one.
- The **ground** is a heightfield 40 m a side at 0.5 m round you, sampled from the walking grid over a few frames
  (1,800 samples a frame) and made again when you have walked 7 m from its middle; a wall is a 3.2 m rise in it. The
  lamp posts and trunks within it are fixed cylinders. Nothing of it exists when no thing is within 24 m.
- You on foot are a kinematic capsule (three spheres); your car and up to six cars of the traffic near you are
  kinematic boxes moved where the game puts them, their speed given, so what they meet is pushed as by a real mass.
- The step is a fixed 60 Hz, three steps a frame at most.
- A mover's speed is taken from where the game had it the frame before, never read back from the body: the step moves a
  kinematic body on by its own speed, so read back it was already where the game would put it next, and the speed came
  out near nothing every other frame. A walker pushed one frame in two and went through a shop's board about one try in
  five (walk4 on the runners, twice on 4 December). `tools/loose_play.js` now walks through the board six times and fails
  on any try that leaves it, throws it, or finds the walker's collider below half its pace.
- Nothing is sent across the ground faster than what moved it could. A walker, ten times a thing's weight and more,
  gives it at most (1 + its bounce) times the walker's pace; a car its speed and a half. The wind's speed is added only
  for what the wind can carry (an umbrella, a can, a card: drag over mass above 0.1). Each thing is held to the movers
  within reach of it, not the fastest anywhere, and keeps what a blow allowed it for half a second. What is over that
  after a step is the solver pushing a thing out of an overlap, not a blow. (At twice the pace, plus the wind, and by
  the fastest mover within 24 m, a car passing included, a 7 kg board the walker pushed went at 9 m/s on wet paving and
  slid 5 to 9.5 m: main's walk2 at night in the rain, December 2026. `SKY=rain HOUR=night tools/loose_play.js` plays it.) A thing
  lying flat stays stepped over until it stands again or lies still, so it is never let back in under your feet.

## How they behave

| Kind | Mass | Made of (sound) | Notes |
|---|---|---|---|
| cone (700 mm) | 2.4 kg, weighted base | PVC | red with two white bands; its top holds a bar's ring |
| cone bar | 0.9 kg | PVC | held on its two cones by joints that let go when a cone tips past 30 degrees |
| A-type barrier | 6.5 kg | steel | two banded boards on splayed legs |
| A-frame shop board | 7 kg | steel | fallen, someone from the shop comes out and sets it right |
| recycling box | 3.2 kg | PVC | the white-and-blue box by a shop front |
| can (350 ml, empty) | 30 g | aluminium | four labels |
| cardboard box | 0.45 kg | card | moved by the wind |
| bicycle on its stand | 17 kg | frame and bell | a mamachari; falls on its side and lies there |
| clear umbrella | 0.38 kg | vinyl | only in rain with a gale, let go of upwind of you; taken away again out of sight |
| sandbag | 20 kg | sacking | too heavy for a walker (a post you stop at); your car moves it |
| paint pail | 1.1 kg | plastic | stacked in the yard |
| four nested cones | 8.5 kg | PVC | as the works keep them |
| scaffold pipes, banded | 12 kg | steel | heavy, like the sandbags |

- **Wind** (`weather.js` `OEWeather.S.wind`, about half the 10 m wind near the ground): a drag force on each body,
  `½ ρ C_d A |v_rel| v_rel`, with its `C_d A` per kind; the umbrella and cardboard are moved by an ordinary gust, a
  cone only by a gale. **Rain**: the paving's grip falls by a fifth at its wettest, and every hit on it carries a slap of
  water (`audio.js` `strike`, `wet`).
- **Sound** (`audio.js` `strike(mat, level, pan, wet)`): a struck body's few modes (a sine each with its own decay, by
  material) over the contact's short band of noise; a steel frame's second contact a moment later (the clatter); on wet
  paving the bright modes dulled and a hiss of water. All on the audio thread (oscillators and buffers only, docs/SOUND.md).
- **The crowd steps round** whatever stands on the pavement: each thing is a *soft* post (`streets.js` `posts`), which
  walkers and the traffic avoid through `near()`, while `pushOut()` passes it by, so you and your car are not stopped by a
  cone: the cone is what moves. A thing lying in the carriageway is no post (the traffic's cars are bodies near you, and
  push it aside).
- **Put back**: a moved thing out of your sight for 40 s, and more than 10 m from you, is put back where it belongs
  (or after ten minutes even in sight, when you are not near it); things that lose their bodies out of reach go back the
  moment they are unseen. Nothing stays strewn for good.
- **Staff**: a fallen shop board, still for four seconds, brings someone out of the shop's door, who walks to it, stands
  it up and goes back in.
- **The koban** (`koban.js` `note('strew')`): three things knocked over by you within two minutes, within its sight,
  and the officer says so (three lines, in the three languages).

## The works yard

The east exit plaza is a works site while the station is rebuilt (渋谷駅街区: phase II, the central and west buildings,
begun May 2025, due fiscal 2031; the east exit's bus rotary "under construction" in the operator's rules of April 2025;
docs/HERO.md "The place, from the research"). In the map the plaza between the station block and the Miyamasuzaka hoarding
(`hero_miyamasu.py`) was bare paving. The yard is set in it, north of that hoarding and clear of every walking line and
the two subway entrances (`tools/loose_survey.js`):

- **The hoarding**: white steel panels 0.5 m wide and 3 m high on posts (the 仮囲い rental size), green-and-white end
  posts, a gate on its north face; on its street faces the works' own picture, an invented developer's, not a brand: a
  blue hour over the station's towers to come in line drawing, the plaza with people in it, ここから、つぎの渋谷。 and the
  works' name and dates. LED battens on arms light it after dark.
- **The new pier's core**: board-marked concrete cast to its third lift, starter bars out of its top, and on its north
  face a frame scaffold (枠組足場: standards, ledgers, yellow braces, steel planks, handrails, a grey mesh sheet).
- **The tower crane**: a white lattice mast 50 m, a 40 m jib with its tip banded red and white, counter-jib, cab and
  counterweight. **By the clock**: from 8:00 to 18:00 it lifts a bundle of scaffold pipes from the yard to the station's
  roof and comes back (a pick, a swing, a set-down: about four minutes each), at a crane's own pace (0.6 rpm, a trolley
  of 0.8 m/s, a hook of 0.6 m/s); out of hours it is left free and weathervanes slowly into the wind's lee, as a tower crane
  is, its hook drawn up. **At night** its three red obstruction lights burn steady: quiet, no flashing.
- **The lay-down** outside the gate: cones and bars along its front, a barrier at each end, sandbags three-two-one, two
  pipe bundles, stacked pails, nested cones and a box: all loose things.
- The hoarding, the core and the mast are solid for walkers and the camera (posts, as a hero level's hoarding is), on the
  walk only.

## Checks

- `tools/loose_play.js`: the walk set out, then a shop's board approached (the physics loaded, its body made, standing
  still on the drawn ground: a ray through the drawn meshes, not the walking grid), walked into (it falls, a hit is
  heard), set right by the shop; the pavement works' cones walked through (a bar let go), the koban told; everything put
  back out of sight; your car through the cones; the yard's crane working at 10:00 and free with its lights at 23:00;
  an umbrella let go of in a storm and blown; the step's cost. `STILLS=1` for stills, `CPU_SLOW=4` for a phone's main
  thread, `ONLY=board|works|yard|wind`.
- `tools/loose_survey.js`: the walk's ground over a box of the map, cell by cell, and what is under each thing of the
  list (a floor, no wall).
- `tools/walk_play.js`: a beat on the walk (the board pushed over, put right).
