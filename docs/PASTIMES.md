# The street's pastimes

Between the walk's bigger moments, a minute of play with its own small skill and its own reward, local to the place,
that makes a player stay and come back. Shibuya's own are famous: capsule machines in rows at shopfronts, game centres
with crane machines and photo-sticker booths, karaoke. The walk has the first two (`web/game/pastimes.js`,
`web/game/gacha.js`, `web/game/arcade.js`); the walk only, never the story.

## Where they stand

`web/assets/pastimes/places.json`: the shopfront of the corner block on the south-west side of Center Gai's mouth, by
the arch (the footprint's east edge, map metres from `web/data/shibuya/buildings.json`, 37.7 m along Center Gai). A
capsule-toy shop stands at that corner of Center Gai by the Scramble (Udagawacho 21-8, its machines on the ground
floor and below), and capsule machines in rows at the doors of the street's shops and game centres are what the
street's photographs show. The row stands 2.6 m in from the corner: two tiers of six, backs to the wall, on a 12 cm
plinth, under a lit fascia. The game centre's door is further up the same front, 7.4 m from the corner. The building's front is drawn on its footprint's line here
(its glazed ground floor shows rooms drawn in the glass, `interior.js`, which read as a recess and are not one), and the
walking grid has the building's solid from that line: the machines' backs stand against it, inside the grid's margin,
so nobody walks through them (`places.json` `drawn`, held by `tools/pastime_play.js`). Nothing is
named after a real shop, maker or brand: the shop's fascia says カプセルトイ, the game centre is this game's own
(夜光, GAME YAKO).

## The capsule machines

- **The machine** (`gacha.js` `unit`): the common form of the type, 44 × 40 × 86 cm: a clear window with the series'
  card at its top and a pile of capsules under it, a steel coin plate with three slots and the price, a crank, a chute
  with a hinged flap. Twelve machines share one geometry for each shape.
- **The play** (`pastimes.js`): E (or a tap) facing a lower machine. ¥300 goes in, in coins from the walk's purse
  (`purse.js`, docs/PURSE.md: the machines take coins only, the card's line dimmed on the purse's plate). Short of
  coins, the machine is not turned and says so, and Again is not given either (it once set the crank going whatever
  the coins said: `pay` now answers, and `tools/pastime_play.js` plays Again with ¥200 left). Then the crank is turned two full turns, clockwise, against
  its ratchet (a click every 30 degrees): E held, or the dial dragged round on a phone or with the mouse, an
  anticlockwise drag holding as a ratchet holds. The turn's end lets a capsule go: it falls under gravity down the
  chute, bounces twice and rolls to the flap. Take it out: the capsule comes to the lens, the halves twist on their
  seam and part, and the miniature rises and turns on its base, with a card: its number in the series, its name, a
  line about it, and whether it is new, rare, or another of one you had.
- **The draw**: a machine's pile, the rare one of each series one capsule in twelve and the rest even. No pity
  counter, no weighting by what you lack: the duplicates are part of it, as on the street.
- **The series**: two of six, this game's own, modelled in three.js to be looked at from a hand's length (painted PVC:
  a clear coat over matt paint, `MeshPhysicalMaterial`). *The Crossing*: a faithful dog (cream, one ear down, after
  the real one; the rare one, on brass), a taxi in an indigo and gold livery of this game's, the walk signal, a pigeon
  with an iridescent neck, a clear umbrella wet with rain, a drinks machine. *Night Street*: late ramen, a red lantern
  with 渋谷 on it, the koban, a black cat, a crow on a street lamp, the last train (the rare one).
- **The collection**: C, or the button: twelve cells in two sets, what you have lit with how many, what you lack a
  silhouette; a set completed is marked with the day. Kept in this browser: `localStorage` `bh.gacha.v1`
  (`have`, `turns`, `first`, `done`, and the game centre's `prizes` and `sheets`).

## The game centre

- **The door** (`arcade.js` `exterior`): an aluminium frame and two glass leaves lit from behind, the name in light
  over them; the leaves slide aside as you go in (`doors.js`, the same doors the map's interiors use).
- **The room**: a scene of its own, with its own lights, drawn in the frame's place while you are in (`covers`: the
  street is not drawn under it). A carpet, the ceiling's panels, tubes of colour on the walls, a row of video cabinets,
  three crane machines, the booth. A copy of your own figure stands in it (`SkeletonUtils.clone` of the rig you walk
  as, so in the clothes you wear). The interiors session's system (doors and streamed rooms) was not on any branch
  when this was built; when it lands, this room moves to its API.
- **The crane**: ¥100 a go. The first button (D or →, held) moves the gantry along, the second (W or ↑, held) moves it
  back; let go of the second and the claw drops. It stops when a prong touches a prize or the floor, closes until its
  jaws bite (the motor stalls on contact), lifts, carries to the chute and opens. The claw hangs on its cable as a
  damped pendulum the gantry's acceleration swings. The prizes (nine plush, four kinds) are spheres under gravity, solved
  by position six times a step: against each other, the glass, the floor, the chute's low wall and each prong as a
  capsule. Whether one is carried is down to where the claw came down, how it swung and how the prizes lay; there is
  no chance in it. A prize down the chute is yours (`prizes` in the collection's store).
- **The photo-sticker booth**: ¥400. Choose a backdrop (neon, sakura, the crossing at dusk), four shots counted down
  (3, 2, 1, the flash), each a different pose; then a frame and stamps, tapped onto the photographs where you want
  them; Print saves the sheet as the photo mode saves a photograph (a PNG, inside the press). The shots are drawn
  from the booth's own lens into a render target and graded as these machines grade (a little brighter, smoother).

## The karaoke box

Its lane and its judging of a press are shared with a busk on the street and the live house's set (`web/game/perform.js`,
[STAGE.md](STAGE.md)), with the same windows and markup.

A small room of your own for half an hour, up a stair off Center Gai (`web/game/karaoke.js`). Its tone is the game's:
a lonely evening in a crowd, and a little warmth found in a small thing. Nothing in it can be failed.

- **The door** (`exterior`): on the south-west front of 渋谷平和クワトロビル, facing the street 20 m up from the capsule
  machines (`places.json` `karaoke`). A narrow steel door whose glass shows the stair going up, lit warm from the landing;
  the box's name in light over it (カラオケ 月あかり, this game's own); a sign that hangs out over the street and is read
  from along it (a crescent, カラオケ in pink, 3F), as the street's karaoke signs hang; a chalked stand on the paving: 30分
  ¥550, a drink with it, おひとり様歓迎. ¥550 is paid from the walk's purse (purse.js, docs/PURSE.md), by the card or in cash.
- **The room**: a scene of its own, drawn in the street's place (`covers`), 2.6 by 3.2 m. A striped paper on the walls, a
  carpet of a small regular figure, an L of burgundy vinyl buttoned in channels, a lacquered table with the tablet you
  choose on, a glass of oolong with ice, the second mic in its cradle, the drinks card, the tambourine; the screen and its
  speakers on the far wall, the machine's blue light; a window on the lane's neon (スナック, 居酒屋, BAR) with the rain
  on its pane when it rains; a cove of light round the ceiling, two downlights over the table. Its lights are its own
  (lights in the city's scene would make every program again).
- **The songs** (`web/assets/pastimes/songs.json`): three of this game's own, written for it. 青い時間 (*The Blue Hour*,
  a ballad at 72), 傘をひとつ (*One Umbrella*, a shuffle at 88: a stranger shares her umbrella under a konbini's eaves),
  終電まで (*Until the Last Train*, pop at 116). Each is eight lines of two bars, its chords two a line, its tune the
  lyric's segments (a segment is the words shown and one note). The music is written when the room opens, on an offline
  context by the score's own voices (`music.js` `song()`: the pad, the soft electric keys, the felt piano, the sub bass,
  a soft kit of kick, brushed snare and hat, and a guide voice through the formants of an open "ah" for the tune), each
  note made only as the render comes to it. A desktop plays it as a buffer on the music's bus; a phone as its tune, the
  system's player (`audio.js` `tune`, docs/SOUND.md "A phone's music"), and the walk's own music bed is held off while
  it plays (`pastimes.music`).
- **The words**: on the room's screen as the machines show them, two lines, the one being sung wiped from white to pink
  note by note; and over the frame, large, the Japanese wiped the same way (gold where you sang in time), the line in
  the page's language under it (a Japanese page has none: the line is its own), and the next line waiting. The
  translations are the page's (`dyn.karaoke.<song>.<line>`).
- **Singing by keeping time**: each note is a mark that comes along a line to a ring. E, Space or Enter on a desktop, a
  tap anywhere on a phone, sings the nearest note not yet sung within 0.32 s: within 0.16 s it is sung in time (gold),
  further off softly (pink). A press with no note near only shakes the tambourine; a note let go goes by. The song never
  stops for a miss. The song's clock is the audio's own where it plays (the buffer's start on the context, the tune's
  element), else the frames'.
- **You**: a copy of the figure you walk as, in your clothes, stood before the screen and turned a little to the room.
  The pose is laid over the copy's each frame from the pose it was copied in (never added to the last): the legs
  straight under the hips, the weight moved from foot to foot on the bar, a nod on the beat; the right hand brought to a
  point before the chin by two bones and the mic aimed at the mouth; the tambourine from the table in the left hand
  while a song plays, shaken as you sing. The cove's light breathes on the beat and warms toward amber with each note
  sung; the shots go round the room a line at a time (over the shoulder to the screen, from the screen's side, from the
  window, wide, close for the last line).
- **The score**: as the machines give one, out of a hundred: sixty for being there and forty for the notes, so never under
  sixty; with a line said warmly by how it went, and your best for the song kept (`localStorage` `bh.karaoke.v1`).

## The ramen counter

A narrow shop on the lane that runs north off Center Gai's bend, opposite Seibu's A building (`web/game/ramen.js`,
`places.json` `ramen`): the east front of a two-storey building, as the lane's small shops are.

- **The front**: indigo noren of three panels with 中華そば across them, stirred by the street's air, over a wooden
  door of two glass leaves misted from inside; a lit sign (中華そば ゆげ, 食券制, 深夜一時まで); the menu in the window
  with the three bowls and their prices; a paper lantern; the pool of the shop's light on the paving.
- **Inside** (a scene of its own, 4.2 by 3 m): plaster walls and, in the kitchen, white tile in courses; quarry tiles on
  the floor and planks over; a counter of pale wood with its grain along its length and a raised shelf behind it where
  the bowls are put up; seven red stools on chrome; the chopsticks in their pot, the vinegar, the chilli oil, the pepper
  and a cup of water at each place; a steel bench with two stock pots and the noodle boiler steaming, the hood and its
  lamp, the bowls stacked on a shelf; paper pendants over the counter; the window at the counter's end on the lane, a
  vending machine's glow across it, the evening's rain on its pane when it rains (drops that sit and drops that run).
- **The ticket**: the machine inside the door. 中華そば ¥850, 味玉中華そば ¥1,000, チャーシュー麺 ¥1,200, from the
  walk's purse in cash, as a ticket machine takes it (purse.js). The ticket drops, you take the fourth stool and hand it over the counter.
- **The people**: the cook at his pots with his back to you (one of the crowd's cast, a white band round his head and a
  navy apron: people.js's own accessories), and on the stool to your left someone of the city, seated as the walk's
  seated people are (`rig.seatH`). Both are made by game.js's `person()` hook from the crowd's loaded cast.
- **The bowl** (`OERamen.bowl`), modelled to be seen from a hand's length: a lathed bowl in a white glaze with the red
  meander band (雷文) round the outside under the rim and a red line inside it, its foot ring unglazed; a soy broth,
  clear and dark, with its fat in rounds of every size on top and a slow ripple in its normals; four dozen wavy noodles
  folded under the surface; rolled pork sliced, the fat in a spiral; half an egg marinated to the colour of the tare, its
  yolk soft; nori standing at the back, menma in a fan, a slice of naruto with its pink spiral and its notched edge,
  spring onion. Its steam is soft sprites that rise, spread, curl and fade; the pots steam the same way, larger.
- **Eating**: the bowl comes down from the shelf; a shot from above. Each press (E, or the button) is a bite: the
  chopsticks go in and lift the noodles, a slurp; between bites the shots go round (the bowl at the counter's height, the
  cook's back over it, the rain on the pane if it rains, the person beside you). After the second bite the person on
  the next stool may say one line; the fourth is the broth; then the cook's thanks and the street. Bowls eaten are kept
  (`bh.ramen.v1`).

### The closing rush

From half past nine until one the machine has a fourth button: help the master at closing (ramen.js `rushStart`). You
stand behind the counter at the bench's end, over the boiler and its three baskets, the bowls and the shelf, the counter
and the door beyond, and for a minute and a half tickets come off the machine faster than one cook keeps up with (24,
closer and closer: seven seconds apart at first, three at the end). Each bowl is a chain of five steps, a button each
(keys 1 to 5 on a desktop, the bar's buttons on a phone): noodles into a basket (they want five to ten seconds in the
boiling water, past thirteen they go soft), a bowl with its tare, the broth ladled over it, the basket that has been in
longest lifted, drained and folded into the oldest bowl with its broth, the toppings laid on and the bowl put up on the
shelf, where its customer takes it to a stool. There is no timer and no score on the screen: the tickets wait on the
rail over the shelf (one left past twenty seconds curls its corner), the people who came in before the noren was taken
down stand inside the door until their bowl goes up, and the master nods at a good bowl in good time or glances over
for a soft one, a hard one or a long wait, with a word now and then. A slow bowl or a soft one costs nothing. At the end
the noren comes in, he finishes what is left on the rail himself, pays you ¥1,000 for the hour into the walk's purse
(purse.js `earn`, in cash) and puts the staff's own bowl in front of you at your stool, on the house. The number of
closings helped and bowls served is kept (`bh.ramen.v1` `rush`, `served`).

## The bar in Nonbei Yokocho

A night's work behind the counter of a six-seat bar in the lane by the tracks: the shutter, the lantern, four customers
served and listened to, a train, last orders and the envelope into the purse (`web/game/nonbei.js`, made and placed
here as the two rooms above are, `places.json` `bar`). Its own page: docs/BAR.md.

## What was looked at first

| What | Where it came from (licence) | What was taken |
|---|---|---|
| A karaoke game's note-level lyric sync, a line of words over a lane of notes | UltraStar Deluxe and Vocaluxe (GPL-2.0) | The idea of a song as lines of timed syllables, each a note, and of judging timing per note. No code or data: their pitch scoring (a mic's pitch against the note's) is not used; here a press keeps time |
| The colour wipe of a sung line | The karaoke machines' convention; ASS subtitles' `\k` karaoke timing as libass renders it (ISC) | A syllable's wipe from its note's start to its end, the next line waiting. Drawn with CSS (`background-clip: text`) and on the room's screen with a canvas clip |
| Timing windows that forgive | Rhythm games' hit windows, e.g. osu!'s judgement windows (MIT) | Two windows, generous (0.16 s and 0.32 s), no miss counted against you: the game's tone, not a test |
| The audio's clock as the master clock | Chris Wilson, "A tale of two clocks" (web.dev; text CC BY 4.0, code Apache 2.0) | The song's time read from the context (or the tune's element) and the frames slewed to it. The song is written ahead on an offline context instead of scheduled live, so a busy page cannot drop a note |
| A rush of orders a cook cannot keep up with | Kitchen rush games, from the cafeteria and diner management games of the 2000s to the cooperative kitchens of the 2010s (design only) | Orders as chains of short steps at stations, more orders than hands, and pressure read from the room (the queue, the tickets) rather than from a timer bar; the master's nod as the only judgement. No failure state, after this game's tone |
| Soft steam | Soft particles (Lorach, NVIDIA 2007; Wolfire's notes, 2010) | Sprites with a soft round falloff, no depth writes, growing and fading as they rise; no depth-buffer fade (the bowl's steam is drawn over a dark ground in its own scene) |

## Built round you

Nothing is fetched or made until the walk is within `load_m` (110 m) of the shopfront; past half as far again it is let
go, the game centre's room with it. No light is added to the city's scene (a light makes every material's program
again): the machines' paint, the cards and the fascia glow by their own emissive, turned up as the evening darkens,
with a pool of light on the paving; the capsule's opening is drawn in a little studio of its own over the frame, and
the game centre's room is its own scene.

## Sound

`audio.js` `toy(name)`: the coins, the ratchet, the catch, the capsule's clunk and roll, the flap, the twist and the
pop, a little chord for a new one (and a brighter one for the rare one, a run for a set), the crane's motor and claw,
the prize bell, the booth's count. Short notes and noise on the street's own bus, nothing running between them
(docs/SOUND.md, "Every sound on the audio thread").

## Checked by

`tools/pastime_play.js` (desktop and phone; `STILLS=1` for stills): the shopfront built and on the ground, the offer
facing a machine, the crank turned by a held key or a dragged dial, a capsule at the flap, opened and counted and
kept, again, the collection, the walk handed back; the game centre's door, its room, the crane's buttons held, a claw
come down square over a prize lifting it, the booth's four shots, stamps and print, out to the street; the shopfront let
go when you walk away. `tools/walk_play.js` has a beat at Center Gai's mouth: the shopfront built and a machine
offered, and one at the karaoke box's door and the ramen shop's: each built and offering to go in.

`tools/sitdown_play.js` (desktop and phone; `STILLS=1` for stills, `SKY=rain`): each door built, its sill on the paving,
against its building as walked (the solid behind it, the paving before it) and as drawn (rays through the city's own
meshes find its front within 25 cm of the door); its offer; the karaoke box's room, its songs, a song chosen and begun,
its words on the screen in Japanese with the page's line under them, the mic at your figure's mouth, the notes sung by
keeping time (Space, or a tap), the score of sixty or more and its line, kept; the ramen shop's machine, a ticket, the
stool, the bowl on the counter before you, four bites, the neighbour's word, the cook's thanks, kept; the walk handed
back by each door; at half past ten, the closing rush played by a cook who takes each next step (`rushState().hint`: the first steps by the
keys or the buttons, the rest inside the page through `rushAct`, the rooms' own clock stepped by `pastimes.update`, which
the page calls from its drawn frames and `__game.frame` does not, and the run bounded by the rush's clock, not the wall's): at
least fourteen tickets, four bowls served, a line of two, the master's nod, his word at closing, ¥1,000 into the purse, and the
staff's bowl not charged; both let go when you walk away. `tools/song_check.js`: each song rendered as the box renders it, its
length, its level, no sample past 0.9, each line's first note within 60 ms of its lyric, and every line translated.

## Not yet

- The karaoke box has three songs; a song of a duet (the second mic) and a key change by the tablet are not built.
- The ramen shop's cook does not reach into his pots: he moves along his bench in his idle clip.
- The room is not walked: you are set at its three places (the hall, the crane, the booth) and move between them.
