# The walk's purse

On the walk the city's small things can be bought: a can from a drink machine, a rice ball and a coffee at the corner
shop, an umbrella when it rains, a turn of a capsule machine, a go on the crane. Driving a taxi earns money, and riding
in one costs it. The game is quiet, an evening alone in a crowd, not a crime game. The money is there because buying a
hot can from a lit machine on a cold side street is part of an evening in Tokyo. It is not a score. The story never
shows any of it: its episodes keep their own world.

- `web/game/purse.js`: the purse (`OEPurse`).
- `web/game/vending.js`: the drink machines and the station's card machine (`OEVending`).
- `web/game/konbini.js`: the corner shop's door and counter (`OEKonbini`).
- `web/assets/pastimes/shops.json`: where the machines and the shop stand.
- They are made and played through `pastimes.js`, as the game centre is (docs/PASTIMES.md).

## The purse

- **What you carry.** An IC transit card and a little cash. At the walk's first start the card has ¥1,240 (used on the
  way here) and the cash is ¥2,300 (two notes and some coins).
- **The card is this game's own.** It is the YŪ card (夕, the evening), drawn as a small indigo card going to amber at
  its edge. It works as the city's cards do, but it is not any of them.
  - The balance lives on the card. It holds at most ¥20,000.
  - It is tapped on a reader: one short note when paid, two lower ones when there is not enough on it.
  - It is topped up at the station's card machine, from your notes, a thousand at a time (¥1,000, ¥2,000, ¥3,000 or
    ¥5,000), never past the limit.
- **Cash is coins and notes.**
  - The capsule machines and the game centre's crane and sticker booth take only coins, as the street's do.
  - The drink machines and the shop take either the card or coins.
  - A taxi takes the card first and cash if the card is short. A Tokyo taxi's reader takes IC cards.
- **Where money comes from and where it goes.** Each source and each spend is small and easy to read.
  - It comes from the fares you drive (`fares.js` `arrive`): what the passenger paid, change kept and all, paid in as
    cash.
  - It comes from a night's work behind the counter in Nonbei Yokocho (`nonbei.js`, docs/BAR.md): the mama's envelope,
    ¥6,000, and what a customer leaves for you, paid in as cash.
  - It also comes from the shop's ATM: once a day, ¥5,000 from your own account, so a player who never drives a taxi is
    never stuck.
  - It goes on everyday things. Before this branch the capsule machines were free and the fares were a tally with
    nowhere to keep the money.
- **Its API** (`OEPurse.create({ stage, A, touch })`). Every call goes to one purse per page.
  - `balance()`: the card's balance, the cash, and their total.
  - `earn(yen, why, by)`: money in, as cash unless `by` says card.
  - `spend(yen, what, { by })`: `by` is `'card'`, `'cash'` or `'any'` (the card first). It returns
    `{ ok: true, by, card, cash }` or `{ ok: false, reason }`, where reason is `'short'`, `'card'`, `'cash'` or `'bad'`.
  - `topUp(yen)`: from the cash onto the card.
  - `history(n)`: the last sixty entries, newest first. Each has when, the amount, card or cash, what it was for, and
    what was left of each.
  - `show({ for, which })` and `hide()`: the balance's plate.
  - `on(fn)`: called on every change.
- **Kept in this browser.** `localStorage` key `bh.purse.v1`. The version is in the key and in the value (`v: 1`), so a
  later shape reads an older purse through `migrate()` and nobody's yen are lost. A browser that blocks storage gets a
  purse for that page.
- **Shown only while it matters.** A small glass plate at the frame's right edge (`pastimes.css` `.g-purse`), in the
  story's tokens: the HUD's glass and hairline, the mono figures, the amber accent.
  - It shows the card's small face, the card's balance, the cash, and what just changed, rising and fading.
  - It comes up at a machine, at the counter, at the card machine, and for the moment a fare is paid. It goes when you
    step away.
  - There is no money counter on the screen all evening. Where only coins will do (a capsule machine, the crane), the
    card's line is dimmed.

## The drink machines

- **Sizes.** The makers' sheets give the 20-selection outdoor machine as 1830 mm high, 1030 mm wide and 660 mm deep.
  A combination machine is 1181 × 731 × 1830 mm. The machine is built at 1830 × 1030 × 660 mm.
  - The window's three rows run 0.83 to 1.67 m up.
  - Each row's shelf lip carries the buttons, the price lamps and the hot or cold label.
  - The payment column is on the right: change display, note slot, coin slot (10, 50, 100 and 500 yen), the IC
    reader's plate, the return lever, the change cup.
  - The bin is 14 to 36 cm up, behind a smoked flap hinged at its top.
  - The accessibility guides of Hiroshima, Fukui and Hamamatsu put the coin slot, the buttons and the bin between about
    40 and 125 cm up. The bin's and window's exact heights are not on a sheet: they are set within those guides and
    from photographs.
  - A blue recycling box for cans and bottles stands at the end of the row, as one stands beside nearly every machine.
- **The drinks are the operator's own.** The operator is this game's, ひとやすみ ("a short rest"), and its drinks are
  named for what they are: black coffee, café au lait, green tea, barley tea, water, milk tea, soda, corn soup, cocoa
  and a sports drink. Cans are 185 g and 350 ml shapes, and the PET bottle is 500 ml. No maker's name or livery is
  used. The liveries are plain red, white and blue.
- **Prices of 2026.** The makers raised prices on 1 October 2025: a 500 ml PET bottle went from about ¥180 to about
  ¥200, and is about ¥200 to ¥220 in a machine. The machine charges:

  | Drink | Price |
  |---|---|
  | Coffee in a can | ¥150 |
  | Soda | ¥160 |
  | Tea in a bottle | ¥180 to ¥200 |
  | Water | ¥140 |
  | Corn soup and cocoa | ¥150 |

- **Hot in the cold months.** Hot drinks sit under red labels (あたたか〜い) and cold ones under blue (つめた〜い).
  - The Japan Meteorological Agency's study of Tokyo found hot-coffee sales start to rise in the second half of
    September, and found that operators who switch late lose sales. Its trial on 31 Tokyo machines switched around
    17 October.
  - In the game, the bottom row is hot from October to April, by the walk's own date (`clock.m`). The hot drinks are the
    coffees, the green tea and the milk tea in bottles, the corn soup and the cocoa.
  - When the hot drinks go back out in spring is not published. April is this game's choice.
- **The play.**
  - Stand before a machine, facing it, and press E or tap. The camera stands before its window.
  - The bar lists the season's choices, at most six, with their prices; keys 1 to 6 pick one.
  - Choose one, then **Tap card** (E) or **Coins** (C). The card plays the reader's note. Coins clink in, and the
    change drops a moment later.
  - The chosen button blinks while the column's motor runs. The can falls into the bin under gravity, knocks twice and
    lies still.
  - **Take it** pushes the flap in and brings the can up. You drink it where you stand.
  - The drinking is the NPCs' own Drink clip, borrowed onto your rig: it is the same Rocketbox skeleton, all 52 bones
    named alike (`people.js` `lib.gestures`, `rig.borrow`; `game.js` `playerDrink`). The can is in your hand for half a
    minute, and the ring pull's hiss plays.
- **Lit at night.** No light is added to the city.
  - The window's backlit board, the header, the lamps and the reader glow by their own emissive, more as the evening
    darkens.
  - Once it is dark, a pool of the window's cool white light lies on the paving before each machine.
  - The industry moved its machines to LED lighting, and many dim at off-peak hours; this game's stay fully lit. How
    far the glow reaches on the pavement (about 2 m) is taken from photographs, not a sheet.

## The station's card machine

A standing charge machine at the station's front by the Hachiko gate: a steel case, a screen and a reader on a sloped
desk. It tops up from your notes, a thousand at a time. JR East's rules: cash only, in steps of ¥500 to ¥10,000, at
most ¥20,000 on a card, and a new card carries a ¥500 deposit. The game uses the ¥1,000 to ¥5,000 steps and the limit.
The deposit is left out.

## The corner shop

- **The shop is this game's own.** It is あかりマート, AKARI MART: amber and charcoal, open all night.
- **Where it stands.** At OpenStreetMap's convenience store up Center Gai (node 1669745918, Udagawacho, about 165 m
  north-west of the crossing). It is the nearest store to the crossing on Center Gai.
- **The front.** Its glazed front is built on the street as the walk comes near (`konbini.js` `exterior`):
  - a sliding glass door, with the shop's band across it at eye height;
  - the lit shop seen through the glass;
  - the fascia;
  - the white pool of its light on the paving at night.
  The door slides open as you come to it, with the two soft notes of its sensor chime. The chime is the game's own,
  not any chain's.
- **Inside**, the counter is a room of the module's own, drawn in the street's place, as the game centre is. In it:
  - the clerk, one of the crowd's Rocketbox cast in the shop's amber apron;
  - the till: its screen, the customer's green display, the reader, the change tray;
  - the hot case;
  - the coffee machine and its cups;
  - the chilled shelf of rice balls;
  - the stand of clear umbrellas;
  - the numbered shelves behind the counter;
  - the bank's ATM.
- **What it sells.** Prices of 2025–26 (pricey.jp's survey of the three chains; the coffees' July 2025 rises):

  | Item | Price | Chains' 2025–26 prices |
  |---|---|---|
  | Rice ball, salmon | ¥210 | 7-Eleven's grilled salmon was about ¥213 |
  | Rice ball, tuna mayo | ¥190 | ¥178 to ¥198 |
  | Small hot coffee | ¥140 | 7-Eleven's regular became ¥140 |
  | Clear umbrella | ¥650 | ¥550 to ¥750 |

  - Buying: the clerk scans the item and the total is on the display. **Tap card** or **Cash**, then the till's
    print.
  - The coffee: you are handed an empty cup, set it in the machine yourself and press the button.
  - The umbrella is the wardrobe's (`wardrobe.js`). Bought, your umbrella is the clear one, and it goes up in the rain
    on foot. It is set even where you had chosen none.
  - What you bought is had outside. The coffee is drunk where you stand (the Drink clip, with the cup). A rice ball is
    eaten on the step.
- **The staff door.** In the front's right bay, a steel door marked STAFF ONLY: the night shift's way in (docs/SHIFT.md).
  The room behind the counter is the same room, one model, with a staff side.
- **The ATM.** Once a calendar day, ¥5,000 from your own account (`bh.purse.atm`).

## Taxis

- **A taxi that brings you** (`rides.js`) is paid at the door. The fare is the meter's (`fares.js` `fare`, the city's
  tariff): ¥500 for the first stretch, then ¥100 a step.
  - The game uses the 2022 tariff, ¥500 for 1.096 km and ¥100 a 255 m.
  - The tariff of 20 April 2026 (¥500 for 1 km, ¥100 a 232 m) is a follow-up for `fares.js`.
- **How it is paid.** By card first, else cash. Short of both, the driver waves it away ("Next time").
- **The fares you drive** pay into the purse as cash.

## What was looked at, and what was adopted

| Work | Licence | Adopted |
|---|---|---|
| The makers' specification sheets (Suntory's standard and combination machines, Fuji Electric's universal-design machine) | facts | the machine's dimensions |
| The prefectures' accessibility guides (Hiroshima, Fukui; Hamamatsu city) | facts | the heights of the slot, the buttons and the bin |
| The Japan Meteorological Agency, "Soft drinks and the weather" | facts | when the machines turn to hot |
| JR East's IC card rules | facts | the ¥20,000 limit, the top-up steps |
| The price surveys of 2025–26 (nippon.com, pricey.jp, financial-field.com) | facts | the prices |
| Time Out Tokyo on the April 2026 taxi tariff | facts | a follow-up: the fares are still the 2022 tariff |
| A photograph of three drink machines on a Shibuya street at night, Vitor Nisida (Flickr 52742792375, found through Openverse, `tools/photos.py`) | public domain mark | the checking still: the window's three lit rows high in the front, the payment column at the window's right, the wide dark bin low down, the cool light on the paving; never a texture |
| OpenStreetMap (Overpass API) | ODbL | the shop's site; the absence of drink machines round the crossing in the data |
| A sinks-and-faucets survey of game economies (1kx), and a GDC talk on sink design | read only | the design: one small source you choose (fares), one fixed source (the ATM, once a day), small everyday sinks, nothing that grows |
| A CC0 Japanese vending machine on BlendSwap, and CC-BY ones on Sketchfab | CC0 / CC-BY | nothing: modelled here at the measured size instead, lighter and in the page's own materials |
| ZzFX (MIT), jsfx (MIT), jfxr (BSD) | MIT / BSD | the approach only: each sound is a few oscillators and a burst of filtered noise on the audio thread. The sounds themselves are written in `audio.js` `toy` (`tap`, `tapno`, `vend`, `can`, `flapm`, `pull`, `cash`, `change`, `till`, `scan`, `door`), as docs/SOUND.md requires. No library added. |

No other game is named or copied. The card, the operator, the drinks and the shop are this game's.

## Where they stand

- **How a site is placed.** `shops.json` gives a point on the pavement for each site. `vending.js` `seat()` finds the
  nearest wall on the walking grid: rays every 4 degrees, stepped 4 cm, and the wall's line fitted through the hits
  each side of the nearest. The machine is stood 4 cm off that line, facing out.
- **How the sites were chosen.** `tools/purse_sites.js` lists the spots round a centre that have a straight wall of the
  width wanted, the pavement free 1.2 m in front, and no carriageway.
- **What OpenStreetMap has.** No drink machine within 150 m of the crossing. The nearest is 230 m east, past the
  tracks, at node 5133172793. The photographs looked for did not place one at Hachiko Square, at Center Gai's mouth or
  under the tracks either.
- **So the machines stand where the city's commonly do.**
  - A pair, with its recycling box, against a side wall 45 m into Center Gai.
  - One at the head of the lane by the corner of Udagawacho at the crossing's west side.
  - A pair at the foot of Dogenzaka by the 7-Eleven of OpenStreetMap's node 3745365123.
- **Still to be done by hand:** checking each spot against street-level photographs (see the follow-ups).
- **The card machine** stands at the station's front, against the wall by the Hachiko gate (`game.json` `walk` wall
  `gate`).
- **The shop** is at its OpenStreetMap node.

## Checks

- `tools/purse_play.js` (the `purse` target of `tools/check.sh`) plays all of it on a desktop and on a phone, on the
  walk:
  - the purse kept in this browser;
  - the plate shown only while it matters;
  - each machine 1830 mm high, on the ground, and with its back on the walking grid's wall;
  - a ray through the city's drawn meshes finding the drawn wall within 12 cm of each machine's back;
  - a drink bought with the card, the can in the bin, taken and drunk;
  - an empty card taking nothing;
  - the card topped up, and never past ¥20,000;
  - the shop's door, its counter drawn in the street's place, a rice ball in cash, the umbrella the wardrobe's, the
    walk handed back;
  - a capsule's coins, and a fare paid in.
- `tools/walk_play.js` has the beat of a can bought at Center Gai on the walk.

## Follow-ups

- Check each machine's spot against street-level photographs and move any that a photograph does not support.
- Move the fares to the April 2026 tariff.
- Show a purse's history on the walk's menu.
- A paper receipt at the station's machine.
- The rest of the customer's side of the counter: oden in winter (the pot and its wells are in the room now, built for
  the night shift, docs/SHIFT.md), the hot case's things.
