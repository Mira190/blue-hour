# Furnishing the flat

Asked for by the owner in December 2026, as "building houses". Decided from first principles: Blue Hour is a real place
(AGENTS.md "The bar"), and a house built on the map would be a building Shibuya does not have. What a person who lives
there can make their own is their room. So the form is **furnishing room 801** (docs/HOME.md): buying furniture, placing,
moving, turning and recolouring it, putting it away, and living with the light it gives. On the walk only.

| What | Where |
|---|---|
| The catalogue and its models | `web/game/furnikit.js` (`OEFurniKit`): thirteen pieces in three styles, made in three.js at real sizes |
| Placing, the light, the screen, what is kept | `web/game/furnish.js` (`OEFurnish`), made by `home.js` with the flat's model |
| The room as the furniture sees it | `web/assets/home/home.json` `room` (from `blender/build_home.py` `plan()`): its corner, axes and size, what is built in (`fixed`) and what must stay clear (`clear`) |
| The lamps' light | `home.js` `bake()`: four placed lamps mixed into the same shader as the bake (`uHLp`, `uHLc`) |
| The words | `web/i18n/{en,zh,ja}.json` `furnish.*`, `dyn.furnish.*`, `home.act.arrange` |
| The look | `web/game/furnish.css`, in the story's tokens |
| Its check | `tools/furnish_play.js` on a desktop and a phone (`tools/check.sh flat`); the walk's beat in `tools/walk_play.js` |

## Research

Surveyed in December 2026, before building: the browser's own work on placing objects, and what designers of the best
home-decorating and moving-in games have said about why theirs satisfy. No code was copied from any of these; what was
taken is the design, and each is named with its licence.

**Placement in the browser.**

| Work | What it does well | Licence |
|---|---|---|
| three.js `TransformControls`, `DragControls` (github.com/mrdoob/three.js) | snapping by `translationSnap` and `rotationSnap` (90° or 15° steps); a pick-and-drag with drag events. An editor's gizmo: its handles are too small for a phone, so a reference, not the player's control | MIT |
| Blueprint3D (github.com/furnishup/blueprint3d) and its maintained fork blueprint-js | item classes by how a piece stands: on the floor and blocking (`FloorItem`, `isValidPosition` against the room and the others), on the floor and walked over (a rug), against a wall (turned to face out), on a wall. The model for `furnish.js` `why()` | MIT |
| react-planner (github.com/cvdlab/react-planner) | snapping in layers, by priority: a point, a line, the grid | MIT |
| Sweet Home 3D's JS viewer | a wall's magnetism, lining up with neighbours, stacking by elevation. Its licence makes a web use a redistribution: learned from, nothing taken | GPL |
| model-viewer (github.com/google/model-viewer) | the AR placement: one finger drags along the floor, two fingers twist; motion damped over about 150 ms so a piece never jumps; a contact shadow under it | Apache-2.0 |
| WebXR hit-test samples (github.com/immersive-web/webxr-samples) | a reticle where it will go, then a tap to place | MIT |
| Babylon.js `PointerDragBehavior` (github.com/BabylonJS/Babylon.js) | dragging on a chosen plane (the floor), not a plane facing the camera | Apache-2.0 |

**What makes decorating satisfying** (from: Wren Brier, GDC 2023, "Designing a Game Without Fail States or Scores", and
Brier and Tim Dawson, GDC 2022, written up in Game Developer; Jeff van Dyck, GDC 2022, on a moving-house puzzle game's
sound, Game Developer, 30 March 2022; the Project Horseshoe 2017 report "Coziness in Games", Tanya X. Short, Daniel Cook
and others; a furniture lead's interview on a game studio's recruiting site on a hidden grid of cells; an EA interview with a
build-mode designer; Jonasson and Purho, "Juice it or lose it", 2012):

1. **No fail state, no score.** A place where a piece may not go simply does not take it; the piece stays in hand or goes
   back where it was. Taken: `settle()`; nothing is lost and nothing is punished.
2. **Feedback that the material explains.** The sound of a thing put down is the sound of that thing on that surface,
   short and at once for a pick-up. Taken: a click as a piece is lifted, a soft knock as it is put down (`audio.js`
   `click`, `thump`, on the audio thread as every sound is). A sound for each material is a follow-up.
3. **A ghost before committing.** The piece shows where it will land before it does, and says when it cannot. Taken: a
   held piece is lifted 2 cm and tinted where it may not be, and the top line says why in words ("Keep the doorway
   clear").
4. **A grid by default, an escape from it.** Taken: 5 cm on the floor, 1 cm on a top, quarter turns, fifteen degrees with
   Shift, the wheel or a twist.
5. **Snapping that reads as intent.** Backs go to walls, small things to tops. Taken: a wall's pull within 12 cm
   (`MAGNET`), a piece bought new turning its back to the nearest wall until you turn it (`faceOut`), small things
   standing on the top under the pointer.
6. **Pick up, put down, undo.** Taken: thirty steps of undo, and Esc or a release where it may not be puts it back.
7. **Objects carry a story; a collection is shown.** Taken: the keepsakes on the open shelves.
8. **Cosy is light with a visible source, natural materials, human scale.** Taken: the room is lit by the lamps you place.

**Touch.** Apple's Human Interface Guidelines (augmented reality; buttons: a hit region of at least 44 × 44 pt) and
Material's 48 × 48 dp; Google's ARCore design guide on telling a drag from a twist. Taken: one finger drags, two twist,
and every control a phone is given is 48 px or more, with Turn left, Turn right, Put away and Put down as buttons.

## How it works

**The room's measure.** `home.json` `room`: a corner (the window wall's end by the closet), u along the window wall,
n into the room, 3.5 by 3.37 m and 2.45 m high. A piece is `{ kind, style, col, a, b, r, on }`: its middle in the room's
metres, its turn (0 faces the window), and the piece it stands on, if any.

**Where a piece may go** (`why()`): inside the room's walls; not in the closet; not across what must stay clear (the
doorway, the half of the window that opens onto the balcony, the closet's doors, the light switch); not in another piece
(a rug lies under things and things stand on it); a small thing (a table lamp, a pot plant) inside the top it stands on.
Each refusal has its words.

**Solid to the walk.** On "Done" the pieces go to the walking grid as prisms (`spots.walls`, `nav.setRooms`); a rug is
walked on. The flat's own offers follow the furniture: the futon's or the bed's side to lay it, sleep and fold it, the
nearest lamp's switch, the low table (or the desk) for the mug and the bowl, the sofa's seat at the window (`perch.js`;
it looks at the crossing when the sofa faces the window, along its own front when it does not).

**The light.** The flat is lit by a bake (docs/HOME.md "How it is drawn"). The furniture was taken out of the bake
(`build_home.py`): a piece that can move cannot have its shadow baked into the floor. Instead:

- an **irradiance volume** (25 cm cells) is made once from the bake's own vertices in the room, the empty middle filled
  from the surfaces round it; each vertex of a piece reads it where it stands, more of the sky's channel on a face
  turned to the window, less on a face turned down;
- **its shade on the room**: the floor's and the walls' feet's baked light is taken down round each piece, under a solid
  base more than under legs, fading over 20 to 30 cm (`shade`), written into the bake's own vertex attributes, the way
  a bake with the piece in it would have it; the pieces shade each other the same way;
- **the lamps**: the bake's lamp channel is dark; up to four placed lamps are points of light in the same shader, each
  face lit by how it faces the lamp and the rest by the lamp's light off the walls, and each shade glows with its lamp.
  Switched beside the lamp, eased on and off.

No light is added to the scene and nothing new is compiled for the city: every piece uses the flat's own program.

**Keepsakes.** The open shelves (the plain shelf's upper board, the mid-century bookcase's open half) show what the walk
gave you, read from this browser as each part keeps it: the capsule miniatures (`bh.gacha.v1`, `OEGacha.mini`), the field
notebook and its latest photograph (`bh-notebook`, `finds.js`, on its branch), and the photo-sticker sheet (`arcade.js`
keeps a small copy of the last one printed, `sheetImg`). A Showa tansu has no open shelf: it is a chest.

**Kept.** `localStorage` `bh.home.furnish`, `{ v: 1, items, seq }`; `migrate()` reads an older shape into the current one.
Storage blocked: kept for the page. A room never saved is furnished as it was when you moved in (`DEFAULT`), so the flat
looks as it did before this feature.

**Money.** The catalogue is a second-hand shop's on Udagawa-chō (the city's recycle shops, at their prices: ¥500 for a
pot plant to ¥12,800 for a bed), paid from the purse (docs/PURSE.md), the card first. What is put away is in the closet
and taken out for nothing.

## The pieces

Each at a real size, in three styles, recolourable within what its material comes in (`OEFurniKit.PAL`): woods (pale oak,
oak, ash, teak, walnut, keyaki), upholstery, futon covers, lamp shades (linen, washi, amber glass), glazes, rugs.
Detail the material explains: wood has a grain along its length, cloth a weave at its thread's scale, rush its rows,
a ticking or a kasuri pattern is woven in; nothing random is laid over a surface.

| Piece | Plain wood | Mid-century | Showa retro |
|---|---|---|---|
| Futon (1.1 × 2.0) | cotton, a plain cover | a woven ticking stripe | a kasuri cross |
| Bed | a low pale oak platform | walnut, tapered legs, a headboard | keyaki, a slatted headboard |
| Sofa | a two-seater on oak feet | a walnut frame, buttoned cushions | low, rolled arms with piping |
| Low table | oak, 95 × 50 | a rounded walnut top, a shelf | a round chabudai |
| Desk | oak on black steel | walnut, a drawer | a study desk with three drawers |
| Chair | oak | a moulded seat on teak | bentwood |
| Shelf | open oak, books and keepsakes | a walnut bookcase | a keyaki tansu |
| Record player | a turntable on an ash unit | a walnut console | a keyaki stereo |
| Floor lamp | an oak stem, a linen drum | a walnut tripod, a cone | an andon in washi |
| Table lamp | ceramic and linen | brass and amber glass | a washi globe |
| Plant | a fiddle-leaf fig | a snake plant on a stand | an aspidistra |
| Small plant | a pothos | a column cactus | rosemary |
| Rug | oatmeal wool | wool with a woven border | a rush mat |

## Budgets

The flat's model fell from 101,000 vertices (2.4 MB) to 54,000 (1.1 MB) with the furniture taken out of it; the furniture
as you moved in is made on the page (no download) and is about 40 meshes. Every piece is one mesh a material, drawn only
while the flat is loaded (within its `load_m`), let go with it. The phone's beats are counted by `tools/check.sh`.

## Checked, and not

- `tools/furnish_play.js`, on a desktop (1440 × 900, the mouse and keys) and a phone (390 × 844, touch): the room as you
  moved in, then every move, refusal, purchase, recolour, putting away, taking out and undo, each followed by the
  **drawn check**: every vertex of every piece, read from the meshes as drawn, inside the room's walls, floor and ceiling,
  no two pieces' drawn shapes in each other, none in the closet. Then solid to the walk, the lamp's switch, and the room as
  left after the page is opened again.
- Stills of the furnished flat at dusk and at night, on a desktop and a phone.
- Not checked: a real GPU, WebGPU, Safari or iOS.

## Follow-ups

- The record player plays nothing yet: music in the flat has to keep to a phone's audio rules (AGENTS.md: a phone's
  music is a media element's), and so is its own piece of work.
- A sound for each material put down on each surface (wood on wood, a cushion on a rug).
- The crane game's plush prizes on the shelf (their model is `arcade.js`'s own and not offered).
- Pictures and things on the walls.
