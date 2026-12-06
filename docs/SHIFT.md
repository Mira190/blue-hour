# The night shift

On the walk the corner shop up Center Gai (あかりマート, AKARI MART; docs/PURSE.md "The corner shop") has a staff door
in its front's right bay. Step to it and press E or tap: **Night shift: clock in**. Inside it is the same room you buy
in, seen from the other side of the counter. The card goes into the time clock at ten. Until five in the morning you
serve the night's strangers: scan what they bring, warm a bento, ladle the oden, ask about a bag and pick its size, take
a card on the reader or count the change out of the drawer. Between them you fill and face the shelves. At five the
card comes out of the clock, the night's pay goes into the purse, and a few lines in your own voice say what the night
was.

The story's episodes never show it. It is the walk's, like the purse.

- `web/game/shift.js`: the shift (`OEShift`): the night's people, its steps, its clock, the tally and the note.
- `web/game/goods.js`: the shop's goods (`OEGoods`), one model each at its real size. Both sides of the counter draw
  them: the chilled shelf's rice balls, the island shelf's drinks, noodles and crisps, what is set on the counter.
- `web/game/konbini.js`: the shop. Its room is now one model with a staff side: the front's glass and the lane beyond
  it, the island shelf, the back counter and microwave, the oden pot, the time clock and its rack of cards, the till's
  drawer. Its front has the staff door, and `nearStaff()` and `clockIn()` hand the room to the shift.
- `web/game/audio.js` `toy`: the shift's sounds (`punch`, `micro_door`, `hum`, `ding`, `ladle`, `lid`, `bag`,
  `drawer`, `shelf`, `faced`), each a few oscillators and noise on the audio thread (docs/SOUND.md).
- `tools/i18n_shift.py`: the shift's words in English, Chinese and Japanese, one table merged into `web/i18n/*.json`.
- `tools/shift_play.js`: the check (the `shift` target of `tools/check.sh`, desktop and phone).

## Why a night shift, and what it is for

The owner asked for job experiences, analysed from first principles. Job simulations hold people for clear reasons:
- a goal you can see;
- an action that answers at once;
- stakes low enough to relax into;
- the people you meet.

Self-determination theory names three needs a game can meet (Ryan, Rigby and Przybylski 2006):
- autonomy: you choose;
- competence: you can do it, and see that you did;
- relatedness: someone knows you.

This game is an evening alone in a crowd. A konbini at night is where that loneliness is eased for a moment: a few words
across a counter, with a stranger who becomes a regular. So the shift is about the night's strangers, and the work is
how you meet them.

- **Clear goals, at once.** The bar's head always says what is wanted now ("scan them: 3 items", "count out ¥395",
  "the drinks shelf is low"). Its first button is what the moment asks for (E, or a tap). Nothing waits on a guess, and
  every moment of the night has something to press or something coming through the door.
- **Every action answers.** You get sound and motion for every action, at the size of the thing done:
  - the item lifts, turns once under the scanner and beeps, and the total on the till's display goes up;
  - the microwave's door swings, it hums with its lamp on and the plate turning, and then it dings;
  - the ladle lets the daikon into the cup;
  - the bag opens and takes the things;
  - the drawer runs out on its runners;
  - each coin lands with its own note (a ¥500 lower than a ¥1);
  - a filled slot clicks;
  - a faced shelf pulls every item to the edge in one sweep and plays four soft notes up.
  The design work on game feel (Swink) and on "juice" says to layer small answers on a plain action, and that not all
  juice helps. For a quiet shift it is used sparingly: no screen shake, no particles, nothing louder than the shop.
- **Low stakes, still a little at stake.**
  - A bag too small: "It won't all go in that one", and you choose again.
  - A wrong count: the customer says "I think that's ¥10 short", and you put it right.
  - Nothing is ever lost.

  The research on the closest precedent found the opposite fault too: work with no consequence at all feels like
  "something to do while waiting for the next customer", and relationships the player did nothing for feel unearned.
  So a few things turn on what you do:
  - The man for the last train (the Den-en-toshi's 0:42) makes it if he is served within 45 seconds of reaching the
    till, and misses it otherwise.
  - The tourist at twenty to five asks the way, and you point her right or wrong.
  - The change you counted, and how many times you got it wrong, are in the night's note.
- **Autonomy, within a counter's width.** Most of the night is the job as it is. The choices are small and yours:
  - when to wait and when to let the hours go faster (Wait);
  - how to answer a question;
  - which bag;
  - when to clock out (Esc, paid for the hours worked).

  A fuller freedom (choosing the order of the work, a till and a shelf at once) is a follow-up.
- **The people.** Each of the night's people has one or two lines in three languages. Who you served is kept in this
  browser, and on another night they say they remember you:
  - the woman from the office: "You again. We're both still here, then";
  - the driver: "The new night clerk. Same as last time";
  - the man for the last train: "I made it last time".

  Two of the walk's own people come in, in their own bodies (`locals.js`):
  - **Haru**, after his last song at the crossing, pays for his noodles in ten-yen coins from his guitar case.
  - **Rie**, the clerk of the shop by the crossing, comes in on her break because hers has run out of melon bread, and
    gives you half of it. If you have met her by the machines she knows you: "You. From the machines. So you do work."

  The man in the grey coat is the one Rie talks about on her break ("buys one rice ball at eleven and one at two.
  Never two at once"). He comes in at eleven and at two.

## The night

The shift's own clock runs from 22:00 to 05:00. It is quick when the shop is empty (2.2 of its minutes a second, 9 on
Wait) and slow while someone is at the till or a shelf is being faced (0.18 a second). A night plays in 10 to 15
minutes. The walk's clock is set to ten as you clock in and to five the next morning as you come out, into the blue of
the dawn.

| Time | Who | What they bring | Pays | The step that is theirs |
|---|---|---|---|---|
| 22:12 | a woman from the office | a fried-chicken bento, green tea | card | warm the bento; a medium bag |
| 22:46 | a student | crisps, soda, cup noodles | ¥1,000 note | a large bag; change |
| 23:02 | the man in the grey coat | one salmon rice ball | exact coins | none |
| 23:31 | a taxi driver | oden (daikon, egg, konbu) and a can of coffee; out of season a rice ball | ¥1,000 note | the ladle |
| 23:56 | Haru | water, cup noodles | ten-yen coins | none |
| 00:30–00:34 | the rush | the man for the last train (energy drink, rice ball); a woman with two coffees and a sandwich; when it rains, a man soaked to the collar (umbrella), else a young man a little drunk (water) | card, card, note | the last train's 45 seconds; a queue of three |
| 01:04 | none | none | none | the drinks shelf after the rush: fill and face |
| 01:58 | the man in the grey coat | the second rice ball | exact coins | none |
| 02:38 | Rie | melon bread, milk tea | exact coins | none |
| 03:12 | the delivery | three crates of rice balls | none | sign; fill and face the chilled shelf |
| 04:12 | an old woman | the morning paper, milk tea | ¥1,000 note | change |
| 04:36 | a traveller | a rice ball and tea, or an umbrella when it rains | card | the way to the first train |
| 05:00 | the morning clerk | none | none | clock out; the tally |

- **Rain.** If the walk's weather is wet when you clock in:
  - the rain runs down the front's glass;
  - the yellow wet-floor sign stands by the door;
  - the rush brings an umbrella buyer, and the traveller buys one too.
- **Oden is seasonal.** The pot is on the counter from September to February, the chains' season (Lawson from early
  September, FamilyMart from mid-September, most ending at the end of February). Out of season its place is bare, and
  the driver buys a rice ball instead.
- **Steps at the till, in the order a clerk asks them** (the standard phrases):
  1. the oden first, if asked for;
  2. each item scanned;
  3. 「温めますか？」 for a bento;
  4. 「袋はご利用ですか？」;
  5. the payment.

  The point card and the chopsticks are left out.
- **Bags.**
  - Japan has charged for plastic bags since 1 July 2020, at a minimum of ¥1 with each shop setting its price. The
    chains charge ¥3 to ¥5; the game charges ¥3 for S and M and ¥5 for L.
  - The right bag is the least that holds it all and that each item fits (`OEGoods.bagFor`): a bento or crisps need at
    least M.
  - A bag that is too big is taken, with a word.
- **Change.** The drawer gives ¥500, ¥100, ¥50, ¥10, ¥5 and ¥1 coins. Hand over the count when it is the change owed.
  The next coin a careful clerk would take is the one the bar offers first.

## The pay

- **The rate.** A real listing for a Center Gai konbini (FamilyMart, baitoru.com, 2026) pays ¥1,625 an hour from 22:00
  to 05:00, "including the night premium". That is ¥1,300 by day with the legal night premium of at least 25% (Labour
  Standards Act art. 37). Tokyo's minimum wage is ¥1,226 from October 2025 and ¥1,280 from October 2026. The shift
  pays ¥1,300 × 1.25 = ¥1,625 an hour.
- **A whole night is 7 hours: ¥11,375.** A shift clocked out early is paid for the minutes worked. The labour
  ministry does not allow worked time to be rounded down, so the shift pays by the minute, not by the quarter hour.
- **The break is left out.** The Act gives a shift over six hours a 45-minute break, as the purse leaves out a new
  card's deposit. A follow-up could make the quiet hour after three a break with Rie.
- **Paid by the day, in cash.** Some shops pay this way (日払い). It goes into the purse with `earn(pay, 'shift', 'cash')`.
- **The tally.** It is shown on the collector's card's plate (`pastimes.css` `.gs-tally`) and holds:
  - which night it was;
  - the pay and how it was reckoned;
  - the people served, the things scanned, the shelves faced;
  - the note.

## The note

A few lines in the player's voice, made from what happened. Each line is a key under `shift.note.*`:
- the hours;
- whether the man made his last train;
- the man in the grey coat, if he came twice;
- Haru's ten-yen coins;
- Rie's half a melon bread (and whether she knew you);
- the umbrellas sold in the rain;
- the way pointed;
- the change counted, and how often it was wrong;
- the close: "At five the sky over the street went blue, and I walked out into it past the people coming in."

## What this browser keeps

`localStorage` `bh.shift.v1`: `{ v: 1, nights, paid, met: { who: times }, notes: [{ t, pay, served }] }`. The night
reads `bh-locals` (locals.js) only to know whether Rie has met you.

## The goods

Each item is modelled at its real size in three.js (`goods.js`), with packaging drawn on a canvas as this game's own. No
maker's name, brand or livery is used.

| Item | Size | Source |
|---|---|---|
| Rice ball | 80 × 70 × 35 mm | konbini-lab.com |
| 500 ml PET bottle | 65 mm across, 205 mm high (a lathe of its profile: the waist, the shoulder, the neck, the cap) | macaro-ni.jp |
| 350 ml can | 66 × 122 mm | Crown's specification |
| 185 g coffee can | 53 mm across (the "202" diameter class), 104 mm high; the height is from photographs | Daiwa Can |
| Cup of noodles | 96 mm at the rim, 66 at the foot, 107 high | the maker's listing |
| Bento | 200 × 150 × 50 mm | no published size: from photographs |
| Sandwich wedge, crisps, melon bun, paper | sizes from photographs | none |
| Island shelf | 1,350 mm high, 450 mm deep | the fixture makers' catalogues |
| Counter | about 1,000 mm (the room's counter is 975) | the fixture makers' catalogues |

The names on the packaging are the game's own. A shelf is drawn as InstancedMeshes, a few draws a row (`OEGoods.many`).
Each slot has its own matrix, so the shift can empty a slot, push it back crooked, fill it and face it.

## What was looked at, and what was adopted

| Work | Licence | Adopted |
|---|---|---|
| Ryan, Rigby & Przybylski, "The Motivational Pull of Video Games: A Self-Determination Theory Approach" (*Motivation and Emotion* 30, 2006) | read only | the frame: autonomy, competence, relatedness |
| Steve Swink, *Game Feel* (2008); Jonasson & Purho, "Juice it or lose it" (2012); Nijman, "The Art of Screenshake" (2013) | read only | an answer to every action in sound and motion, layered on a plain action, used sparingly |
| Lucas Pope's design notes on his document-inspection game (Game Developer, 2013) | read only | the handling of the things carries the game; an explicit button for each act |
| Bycer, "The calming effect of low-stakes games" (Game Developer, 2020); Consalvo, Boudreau & Phelps, "Making cozy games" (DiGRA 2025) | read only | mistakes said and put right, never lost |
| Reviews of a 2026 konbini night-shift game (Game Informer, Inven Global) | read only | its two faults avoided: work with no consequence, and relationships the player did nothing for |
| tsunagujapan.com, "12 phrases at convenience stores" | facts | the clerk's phrases and their order |
| METI and Time Out Tokyo on the 2020 bag charge; BCN Retail and Money Post on the chains' bag prices | facts | ¥3 and ¥5 bags |
| aumo.jp, weekly.ascii.jp and macaro-ni.jp on oden seasons and 2025 prices | facts | the season; daikon ¥130, egg ¥150 |
| The Tokyo Labour Bureau (minimum wage); JETRO and MHLW on the Labour Standards Act; a baitoru.com listing for a Center Gai konbini | facts | the pay |
| LIVE JAPAN and JR East timetables for Shibuya's last and first trains | facts | the Den-en-toshi's 0:42; the first train at 4:49 |
| three.js `LatheGeometry`, `ExtrudeGeometry`, `InstancedMesh`, `CanvasTexture` | MIT (already the page's) | the goods |
| ZzFX (MIT), jsfx (MIT) | MIT | the approach only, as for the purse: the sounds are written in `audio.js` `toy`. No library added. |
| three-mesh-bvh, troika-three-text | MIT | nothing: not needed at this size |

No other game is named in the game or copied. The shop, its goods, its people and its words are this game's.

## Checks

- `tools/shift_play.js`: the `shift` target of `tools/check.sh`, on a desktop and on a phone. It plays a whole night on
  the walk from the staff door, pressing the bar's buttons as a person would: a click on a desktop, a tap on a phone.
  It fails on:
  - no offer at the staff door;
  - the room not drawn;
  - a dead end (nothing to press and nothing coming for 45 s);
  - a bag too small being taken, or a wrong count of change being accepted (it makes both mistakes on purpose once);
  - fewer than the night's 12 visits served;
  - the two shelves not faced;
  - pay that is not ¥11,375 in cash;
  - the night not kept;
  - an empty note;
  - the walk not handed back at 05:00;
  - fewer than half of the night's people in a body;
  - a page error.
- `tools/walk_play.js` has the beat of the staff door on the walk: clock in, serve the first customer, clock out
  early, paid for the time worked.

## Follow-ups

- Choose the order of the work: a customer may wait at the till while you finish a shelf, and the till's bell calls you.
- Hands: a pair of hands for the scanner and the change, in the player's own sleeves.
- Tap the thing itself: scan an item by tapping it on the counter, pick a coin from the drawer's tray (three.js
  `Raycaster` with pointer events, which serve a mouse and a touch alike).
- The legal 45-minute break, in the quiet after three, perhaps out by the machines with Rie.
- More nights that differ: the people's order and their wants drawn from a larger cast, a regular's story told across
  nights.
- The hot case's fried chicken, the fryer, and expired food pulled off the shelf (ロス).
