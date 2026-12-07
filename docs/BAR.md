# A night behind the counter in Nonbei Yokocho

A job on the walk that fits the game's tone: an evening alone in a crowd, and a little warmth found in a small thing. The
bar's mama, Kiyo, has a bad knee tonight and has left you the key, an envelope and a note. You raise the shutter, light
the lantern, and mind a six-seat bar in the lane beside the Yamanote line's tracks until half past midnight. Four people
come in, one at a time. You hand each a hot towel, set the small dish, make what they ask for, and mostly you listen.
What you answer changes how they leave. A train goes by on the embankment and the glasses rattle; when it rains, the rain
runs down the door's glass. Last orders, the shutter down, and the envelope goes into the purse. The walk only, never the
story (`web/game/nonbei.js`, made and placed by `pastimes.js` as the karaoke box and the ramen counter are,
docs/PASTIMES.md).

## The place

Nonbei Yokocho (のんべい横丁, "Drunkard's Alley"), Shibuya 1-25, on the east side of the Yamanote and freight tracks,
between the old Oyama Kaido and Miyashita Park.

| What | Figure | Source |
|---|---|---|
| Two lanes, side by side, about 7 m apart: the trackside lane (線路側通り) and the middle lane (中通り), each about 38 m long, joined at both ends | OSM ways 1115659359 and 1115659357 | OpenStreetMap (© OpenStreetMap contributors, ODbL 1.0) |
| A middle block of shops back to back, about 5 m deep (about 2.5 m a shop), and an east row 2.5 to 3 m deep; two storeys, 5.0 to 6.0 m high | OSM ways 138670870, 138670891, 138670898, 138670882, 138670888, 138670868; the map's own footprints (`buildings.json`) are the same ways | OpenStreetMap; PLATEAU via the map's pipeline |
| 39 shops, about 40 by other counts | | CAMPFIRE project 260281 (2020); Tokyo Shimbun; GO TOKYO |
| The land, about 100 tsubo (330 m²), bought from the city by the shop owners' cooperative; each shop under 3 tsubo, "the size of one stall" | | Tokyo Shimbun, article 469805 |
| A lane about 2 m wide | | Magical Trip |
| 4 to 8 seats a shop, mostly at a counter; some with a steep stair to a tiny upper room | | Magical Trip; gltjp; Japanistry |
| 67 paper lanterns: 7 on the station-side gate, 15 on the Miyashita Park side, 24 along the trackside lane, 21 along the middle lane; each shop's own lit sign box | | CAMPFIRE project 260281 |
| 1950: GHQ ordered the street stalls cleared from round Dogenzaka; Tokyo set out this plot for them; about two years later the owners formed a cooperative and bought it. The last of the alleys that once stood on all four sides of the station | | Tokyo Shimbun |

What the walk has of it:

- **The bar's door** is on the west front of the middle block (OSM way 138670891), facing the trackside lane: the lane
  with one row of fronts, the tracks' wall across it (`places.json` `bar`). The middle lane is about 1 m wide in the
  walking grid, which is cut from the footprints, too narrow to stand back in. The trackside lane is open in it and
  is the one the trains pass.
- **The front** (2.3 m of frontage, a shop's width): dark boards and a plaster panel, a sliding door of two wooden leaves,
  the upper panes clear with a lattice and the lower frosted, a short noren of dark plum with the bar's name, a rolled
  shutter in its box and guides, a red paper lantern with 酒 on it, the bar's lit sign box on its bracket, a potted
  plant. The bar is this game's own: 止まり木 (*Tomarigi*, "the perch", the old word for a bar's stools).
- **The lane round it**: paper lanterns hung under the eaves along the fronts' side about every 1.6 m (some fronts hang
  none), with the cable that feeds them; the neighbours' sign boxes at eye height, with names of this game's own; and the
  lane's name on a lit board over its north end, with the gate's lanterns under it. The gate's colours (a cream board
  with black letters) are taken from photographs and not confirmed by a second source.
- **Inside** (a scene of its own, 2.9 by 2.8 m, 2.22 m to the ceiling): six stools of oxblood vinyl on black steel,
  elbow to elbow, 44 cm apart; a counter of one pale cypress plank with a clear coat worn by elbows, its front of dark
  boards and a brass foot rail; on your side a steel work board under the overhang, the sink and tap, the ice bin, the
  warmer (an aluminium pot of water on a gas ring's low blue flame, steaming); the back shelf of three boards: the
  customers' kept bottles with their names on tags at the necks, the mama's sake, a strip of warm light under each board;
  the kamidana (a small plain-wood shrine) with its sakaki, rope and papers above the middle; a maneki-neko by the till;
  the menu in brushed strips of paper on the left wall; the calendar, a faded photograph of the mama and her regulars,
  and the curtain over the stair on the right; the TV on its bracket in the corner, sound down; a coat rail over the
  stools; an umbrella stand by the door (wet umbrellas in it when it rains); the floor terrazzo before the counter and
  duckboards behind it; a ceiling of boards darkened by the warmer's steam. The light comes from the lamps: a white paper
  lantern over the counter and two bulbs in enamel shades. The environment only reflects (`envMapIntensity` a third on
  matt surfaces), so the corners go dark. Through the door's glass and the window, the lane's red lanterns.

Ceiling height and frontage are estimates: two storeys in 5 to 6 m give 2.5 to 2.7 m floor to floor; three rows of
fronts of about 38 m for 39 shops give about 2.9 m each, some upper rooms having their own door. No published figure was
found for either.

## The night

`OENonbei.create`. The phases, in order:

1. **In the lane**, from a shot along it (the lane is too narrow to step back in, `streetShot`): Kiyo's key; raise the
   shutter (it rolls up into its box, 2.2 s, a rattle round the drum); light the lantern (it flickers on). In at the door.
2. **Alone**: Kiyo's note on the counter (*highball: ice, whisky, soda, stir once; Kuze-san, nurukan; don't let Haru
   sing*), the envelope under the till. Wipe the counter and wait.
3. **Four customers**, one at a time, each at a clock hour of the bar's own (19:20, 20:40, 22:05, 23:55): two strangers
   of the city, a different pair each night of the three, then Mr Kuze after his pigeons and Haru after his last song
   (locals.js's regulars: their routines end at 21:50 and 23:55). For each:
   - the door slides and they are on their stool; their greeting;
   - **a hot towel** (oshibori, rolled, steaming on its bamboo tray); their order; **the small dish** (otoshi: simmered
     daikon with mustard, or edamame), charged with the cover;
   - **the drink**, made in close-up:
     - *a highball*: three cubes of ice from the bin, each dropping onto the one below; a stir round to chill the glass,
       and the melt tipped away; the whisky poured from the bottle, stopped at the first line (about 30 ml with the ice
       in); the soda down the spoon, stopped a finger below the rim; one lift of the spoon. Its fizz rises from the
       bottom and the ice, faster as the bubbles grow.
     - *warm sake*: the flask filled from the big bottle, put into the hot water, and lifted out when it reaches the
       warmth asked for. The warmth is shown by its name as it rises, never as a gauge: 冷や, 日向燗 30 °C, 人肌燗
       35 °C, ぬる燗 40 °C, 上燗 45 °C, 熱燗 50 °C, 飛び切り燗 55 °C and over. The water is at about 80 °C, and the flask
       follows it as a body warmed in a bath (80 − 62e^(−0.072t)): about 9 s to nurukan and 12 s to atsukan.
     - **Nothing can be failed.** A pour runs until it is stopped, and is put down before it is a double. The drinker
       says how it came out, kindly, in their own words: just right, or on the strong side, light, short of soda, to the
       brim, hotter or cooler than asked.
   - **their story**: a line at a time ("Listen"), with two choices, each of two or three answers. Each answer has its
     reply, and moves how they feel about you a step. They leave warm or cool by the sum. A warm leaving can leave
     something for you under the glass (the waiting woman's ¥1,000).
   - they pay at the till (the cover and the drink: ¥500 and ¥700; the takings are Kiyo's), and the door slides.
4. **Between them**: the counter cleared, a line of the bar's own quiet. After the first and after the third,
   **a train**. The rumble swells and goes with the wheels over the rail joints, the paper lantern sways, the bottles and
   the glasses rattle on their boards, and the carriages' windows flicker beyond the frosted glass. A train may also pass
   while someone talks, every 90 to 150 s.
5. **Last orders** at half past midnight (or close early from the first wait); the lantern off and the shutter down,
   from the lane; **the envelope**: ¥6,000 (five hours of help at an alley bar, at about ¥1,200 an hour) and what was
   left for you, into the purse in cash (`purse().earn(pay, 'bar', 'cash')`, docs/PURSE.md). A night with nobody served
   pays nothing.

Kept in this browser (`localStorage` `bh.bar.v1`): the nights worked, each customer's visits, how they left and your first
answer, the yen earned. The next night is another pair of strangers, and the regulars remember: Mr Kuze and Haru greet
you by what you said last time (`dyn.bar.<id>.hello.bar`, with your first answer quoted), or, if you have never served
them, by what they remember of you from the street (`bh-locals`, locals.js: met, or the topic heard: Mr Kuze's wife,
Haru's last line).

### The people

| Who | Drinks | Their story | The answers that matter |
|---|---|---|---|
| Mr Tamura, 46 | a highball, not too strong | Twenty-two years at one desk in Shibuya; Osaka on Monday. He came here his first week in Tokyo | Osaka isn't far / you'll miss it / congratulations; does a place remember you? |
| A woman watching the door | sake, atsukan | Meeting a school friend, as they promised at twenty-five, thirty years on, at this bar. She watches the door | she might still come / shall I keep the seat? / could you call her; a note for her kept behind the counter, or one more |
| Ren, 23, a delivery rider off his last shift | a highball, light | Came up from Kagoshima to cook; carries other people's cooking up stairs; sees a hundred kitchens a week through a gap in the door | what would you cook / do you miss home / does it pay; ask Kiyo on a Monday, or eat here first |
| Mr Kuze, 79 (locals.js) | sake, nurukan | On this stool since 1971. The man who had the clothes shop in Center Gai drank three stools down, and said people leave something of themselves where they meant to do a thing and didn't | was he drunk / maybe he was right / what did you leave behind; why he comes in after the birds |
| Haru, 26 (locals.js) | a highball, a proper one | One man stopped for his last song tonight, cried, gave a hundred yen. His grandmother in Aomori is still waiting to hear the song | sing it here / you sound tired / send her a recording; would anyone come to hear it here |

The regulars come in as themselves (game.js `roomPerson` with `extra.character`: Mr Kuze's and Haru's own Rocketbox
characters, Mr Kuze at the story's old scale), seated as the walk's seated people are (`rig.seatH`, the stool 0.66 m up).
The strangers are of the crowd's cast, never in the body of one of locals.js's regulars and never two of one night in
one body. Where a regular's own body has not come in about thirty seconds, one of the cast sits for them, under the
same rule. `tools/bar_play.js` holds both.

### The story's world, without spoiling it

Mr Kuze's clothes-shop man is the grandfather of Shun of frame 2 (docs/STORY.md, "The living who help"), whose sayings
are the story's rules. Mr Kuze repeats the first rule as a barfly's memory (*people leave something of themselves where
they meant to do a thing and didn't; it waits there at the same hour*), and that the man was careful with a camera.
Nothing here names the case, its people, 1964 or what happened. A player who has played the story hears it as an echo;
one who has not hears an old man's story. The waiting woman's thirty-year promise and Haru's grandmother, who is still
waiting to hear the song, keep the story's subject (waiting, and a promise kept or not) without touching its plot.

## What was looked at first

Surveyed before building: the craft of the bar, the design of games of conversation at a counter, and what runs in a
browser.

| What | Where it came from (licence) | What was taken |
|---|---|---|
| The highball's method: a glass filled with ice and chilled, the melt poured off, 30 ml of whisky, soda 3 to 4 to 1 poured down the side or the spoon without touching the ice, one lift | Suntory's own page for its highball; macaro-ni and smartlog's recipes (text, all rights reserved; facts only) | The steps and the proportions (the lines in the glass, `HB`). "Thirteen and a half turns" of the spoon is a bartender's saying, not on any maker's page, and is not used |
| Warm sake by its names and temperatures, the flask warmed in water at about 80 °C | Delish Kitchen; nippon.com's guide to Japan (facts only) | The seven names and their degrees (`KAN`) |
| An alley bar's prices: a cover with the small dish ¥300 to 1,000, beer ¥400 to 700, cash only, about 18:00 to 24:00, ¥3,000 to 5,000 a night a head | Magical Trip; japannook (facts only) | ¥500 cover, ¥700 a drink. No highball price for the alley was found, so ¥700 is set from these ranges and the menu strips say so |
| Conversation-at-a-counter games: the drink as the reply; listening rather than fixing; a small cast of regulars across nights; one story a customer; choices that change how a person leaves, not where the plot goes; quiet beats between customers carried by the room's ambience; "design by subtraction"; clear but quiet feedback on what you made | Developers' postmortems and interviews in Game Developer, 80.lv and Dot Esports (articles; ideas only) | All of these, in our own words and code. The drink is not the reply here: the answers are, and the drink is the craft that earns the listening. A drink made off its mark is said so, kindly, and never punished. The cast is five, two of them the walk's own regulars, so the bar is part of the walk's world, not a world of its own |
| An episodic television drama of a late-night counter, named by one of those developers as its seed | (a broadcast work; its idea only) | One person a visit; the dish and the drink as the door into their story |
| Glass, liquid and ice in three.js | three.js `MeshPhysicalMaterial` (MIT): clear coat, IOR, transparency | Glass and ice as clear-coated transparent materials, the env map as their reflection; transmission is not used (a second pass a phone does not pay for) |
| Rain on glass | raindrop-fx (MIT); the Codrops rain experiments (not redistributable); a well-known rain shader (CC BY-NC-SA) | Not their code: drops that sit and drops that run as two textures on the pane, the runs scrolled, as the ramen counter's window has them |
| Fizz | No open repository found; the common method: bubbles seeded at the glass's floor and the ice, rising faster as they grow, gone at the surface | Sixty instanced spheres, each with its own speed and size by height |
| Steam | Soft particles (Lorach, NVIDIA 2007); a smoke plume in three.js (psrdnoise, MIT) | Soft sprites that rise, spread, curl and fade (the warmer, the towel) |
| The lanterns' paper | three.js's subsurface-scattering example (MIT) | Not used: an emissive map on a ribbed lathe, its brush lettering and the ribs' shadow drawn into it, lit by the evening's darkness |

Nothing is copied from any of these: no code, no text, no art. No other game is named in the game.

## Sound

`audio.js` `toy(name)`, on the street's bus, each a few notes and filtered noise made on the audio thread
(docs/SOUND.md, "Every sound on the audio thread"): `shutter`, `lamp`, `slide`, `bell`, `towel`, `dish`, `ice`, `stir`,
`pour`, `fizz`, `set`, `dip`, `drip`, `train` (the rumble and the wheels over the rail joints, scheduled at once and
counted as one voice for its seven seconds), and the purse's `till` and `cash`.

## Built round you

Nothing is fetched or made until the walk is within 55 m of the door (`load_m`), and it is let go past half as far again.
The front and the lane add no light to the city's scene: the lanterns, the signs, the door's glass and the gate glow by
their own emissive, turned up as the evening darkens. The bar is its own scene with its own lights, drawn only while
you are in it (`covers`). It is made when you go in and kept until the front is let go.

## Checked by

`tools/bar_play.js` (desktop and phone, `STILLS=1` for stills, `SKY=rain`, `UPTO=n` for a short night): the door built,
on the paving, against its building as walked and as drawn; the lane's lanterns hung; the offer; the shutter up; the
lantern lit; the bar drawn in the street's place; every step of the night offers something to press (a step that
offers nothing for 60 s of the bar's own clock is a dead end; the harness steps that clock itself, `pastimes.update`, since the page moves a room only from its drawn frames, and fails if it stands still); four customers in, seated (their hips on the stool), each given a towel and
a dish, served a highball poured to its lines or sake lifted at the warmth asked, told how it came out, asked two
choices, and gone; a train; the envelope paid into the purse; the night kept; the walk handed back with the shutter
down; the bar let go when you walk away. In `tools/check.sh`'s `ride3`, beside the purse's own play.
`tools/walk_play.js`'s rooms beat: the bar's door built in the lane and offering to mind the bar. The words:
`tools/bar_words.py` writes them into `web/i18n/{en,zh,ja}.json`, and `tools/i18n_check.py` holds the three in step.

## Not yet

- You are not seen behind the counter: the bar is shot from your eyes, and the glass, the bottles and the spoon move
  without hands. Hands (the player's rig's, posed at the work board) would be the next step.
- The customers sit in the walk's seated pose and do not lift their glass or turn to the door; their faces do not
  speak (face.js could be given the bar's speaker).
- The bar's clock is its own: going out at 00:45 does not move the walk's clock on.
- The regulars do not yet speak on the street of the night you served them (locals.js could read `bh.bar.v1`).
- Three strangers; a fourth and fifth would keep the pairs fresh past three nights.
