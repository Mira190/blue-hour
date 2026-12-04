# The wardrobe and the garage

What you wear and what you drive on the walk (`web/game/wardrobe.js`). Shibuya is Tokyo's fashion district, 109 stands
at the Scramble, and dressing up belongs here more than almost anywhere. The story keeps its own looks: in an episode
Kagami wears the story's jacket and the car is as it came. Everything here is kept per viewer, in `localStorage`
(`bh.wardrobe.v1`, `bh.garage.v1`).

## Clothes

- **Outfits.** Four for each of the two you may play, each a Microsoft Rocketbox body (MIT, as the rest of the people)
  wearing Kagami's head: she has the story's camel jacket, a long knit coat (`Female_Adult_14`), a down jacket for the
  cold and the rain (`Female_Adult_15`) and a leather jacket (`Female_Adult_04`); he has the story's chore jacket, a
  down jacket (`Male_Adult_06`), a tweed jacket (`Male_Adult_03`) and a track jacket (`Male_Adult_10`). Built by
  `blender/build_people.py` (`OUTFITS`), meshopt-compressed as every model is; each is 1.4 to 1.7 MB and is fetched
  only when the walk asks for it: while the walk's hour and sky are being chosen (`game.js wardrobeAhead`), or when it
  is chosen at the fitting. A player of the story never loads one.
- **Colours.** Each dress entry of a main character is a slot (outer, inner, trousers, shoes). The build writes beside
  the model a lossless map of its garments (`<character>_garments.webp`, `garment_map`): a channel a garment, the
  share of each texel that is that garment (the fourth as its complement, since a texel of alpha 0 loses its colour in a
  WebP and in a browser's upload). The page colours a garment again on the body's own material (a copy per rig) by the
  ratio of each texel's lightness to the colour it was dyed, so folds, weave and seams stay as the build left them.
  The new outfits are dyed a middle grey (0.42) so that any colour can be reached; the story's two keep their own
  colours, and their dark garments are offered only the colours a dark texture can carry (four times its lightness at
  most): a black knit taken to ecru showed the picture's compression as blotches.
- **The palette** is a Tokyo street's in the evening (docs/LOOK.md, "A Tokyo street's colours"): black, charcoal,
  navy, indigo and grey, ecru, oatmeal, stone, camel, khaki, tan and chocolate, some olive and forest, wine and rust.
  No brights and no pastels.
- **The umbrella**: none, the clear vinyl every konbini sells, or black, navy or wine. Up on foot under the sky when it
  rains or snows (`game.js playerRain`, the same reading the crowd's umbrellas take), held as the crowd's are
  (people.js `umbrella_open`, issue 165), and tried open at the fitting.

## Your car

The supercar you are lent (`game.vehicles.car`), restyled in place on its own materials (`cars.js restyle`): no other
car changes and no program is compiled but its plate's, once; its far copies are made again in the new colours.

- **Paint**: carbon under lacquer as it came, or a Japanese factory colour by its maker's code (Mazda 46V Soul Red
  Crystal, 46G Machine Grey, 25D Snowflake White Pearl; Toyota 070 White Pearl Crystal Shine, 218 Attitude Black,
  1F7 Silver; Subaru K7X WR Blue Pearl; Nissan TV2 Bayside Blue, KH3 Super Black; Honda R-81 Milano Red, NH-0
  Championship White). The colours are our own sRGB readings of each, with the flake as metalness and a pearl's or a
  deep metallic's turn at a glancing angle as the paint's flip; painted, the carbon's aero stays bare.
- **Wheels**: forged bronze as it came, silver, gunmetal, gloss black, champagne gold.
- **Glass**: as it came, smoked, dark.
- **Plate**: a private car's (green on white), Shinagawa (Shibuya's cars are registered there), class 300, the kana
  さ and the number you ask for, 1 to 9999, laid out as a plate lays it out: a dot for a missing digit, a hyphen once
  there are four. Drawn on a canvas and laid over each plate's own rectangle (the model's plates carry no UVs).

## The fitting and the garage

The world holds as it does in photo mode; the camera turns round you at the height of your chest (or round the car,
a little over its roof), with the street behind soft through the tier's depth of field, and the card stands beside
you in the who-you-play screen's type (story.css). On a desktop the card is at the right and you stand in the other two
thirds; on a phone held upright it is a sheet over the lower half and you stand above it. Drag, or A and D, to turn;
the wheel to come closer; Esc or Done to leave, the camera craning back. The crowd steps out of the line from the
camera to you (people.js `still(clear)`). Everything else over the picture steps aside.

They open from the walk's menu (Wardrobe, Garage: the garage beside your car at a kerb). A home's mirror (home.js, on
its own branch) opens the fitting through the small API this file offers, without either reading the other's files:

    OEWardrobe.available()                 // true when the fitting can open where you stand
    OEWardrobe.open({ from: 'mirror' })    // a Promise that resolves when it closes
    document.dispatchEvent(new CustomEvent('bh-wardrobe', { detail: { from: 'mirror' } }))

## Checked by

`tools/wardrobe_shot.js` (stills of every outfit at the fitting, the umbrella, the garage; the story's looks before the
walk; each outfit's head under the car's roof at the wheel, animated as a driver; the umbrella's hold), and a beat of
`tools/walk_play.js` (the menu's Wardrobe opens the fitting, an outfit and a colour chosen there are worn).

## Not done yet

- Clothes are whole outfits, not garments mixed across bodies: a Rocketbox body is one skinned mesh, and a jacket taken
  from one body onto another would need its own fitting and weights.
- No hat or bag; the neck camera stays (Kagami is a photographer).
- The garage's glass darkens every window alike: the model has one glass material for the windscreen and the sides.
