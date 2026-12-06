# The field notebook

The walk's way of rewarding a player who looks closely (`web/game/finds.js`, `web/game/findkit.js`; the data in
`cities/shibuya/city.json` `game.finds`). Round the Scramble and its streets are 29 small things a walker in Shibuya
notices if they look: the art on the manhole covers, stickers on the backs of signs and on lamp posts, a cat on the
stone by Hachiko and the same cat at night in Nonbei Yokocho, an Inari's fox in its red bib between the hotels of
Dogenzaka, the marker of Love Letter Alley, a column number the 1964 terminal left, the koban's lost-property notice,
old signs showing through their paint, the blue address plates, a mitten put on a rail, とまれ in the road.

The tone is the game's: noticing the city, not hoarding icons. Nothing is marked on a map or over the picture, nothing
pulses or glows, there is no counter on the screen. A quiet chime, a slip of the notebook's paper at the corner, and a
page are the reward.

## How it plays

- **Noticed by looking.** A thing is noticed when the eye has rested on it: within its own reach (`see`, set by its
  size: a sticker 3 m, a lid 5 m, a sign high on a wall 16 to 18 m), its face towards the eye, near the middle of the
  frame (within 42% of the half-width and half-height), big enough to be read (2.2% of the frame's height or more),
  nothing between (`marks.js see`: the city's solids and your own body), for 1.1 s. A glance that passes does not count;
  the time held falls back twice as fast as it gathers. On foot, seated or on a bicycle, never at the wheel or in the
  air, under a dialogue, a film, a menu or photo mode.
- **Or photographed.** Photo mode's shot (`photo.js` `snapPhoto`) gives the clean frame, before its caption, to
  `finds.photo`: every thing in the frame within two and a half times its reach and big enough to be read in the
  photograph (1.8% of its height) is noticed with the photograph, or takes it on a page that had none. The page keeps a
  copy 480 pixels wide.
- **The notebook** (J on foot, or the corner's notebook button; on a phone the button): the story's kraft paper and
  hand (story.css "the file"), held open over the street. The index on the left in the order the things were found,
  the page on the right: what kind of thing (Underfoot, Stuck on, The cat, Between buildings, The old city, At the
  koban, Old signs, The street), its name in the hand, your photograph taped in or a pencil sketch of its kind where you
  took none, a line in your own voice in the pen's blue-black, and where, the day and the hour, and the sky if it was not
  clear. On a phone one page at a time: the index, then a page, Back to the index. The arrows turn the pages; J or Esc
  close it.
- **A light trail.** Four of the stickers are one artist's, KUMO, this game's own: a cloud with dot eyes and rain under
  it, `1/4` to `3/4` and an arrow to the next, from the Scramble's north corner to the mouth of Center Gai to a stop sign
  in Udagawacho; the fourth is a whole poster pasted on a wall across the lane, the crossing from above in ink dots and
  the cloud raining on it. Each page's line says where the arrow points.
- **The cat's two hours.** The day's cat is made only while the sun is up enough (`daylight` over a quarter), the
  night's only after; the night's page says it is almost sure it is her: the same calico coat, the same cut ear.
- **The station stamps.** Japan's stations keep a commemorative stamp (記念スタンプ) at the gate, a rubber stamp in a
  box on a small stand with its ink pad beside it. Five stand at the real ways in round the Scramble, each line's own,
  1.3 m in front of the stand (`game.finds.stamps`): JR's Hachiko gate (OSM `train_station_entrance` ハチ公口), the Keio
  Inokashira line's way in from the Hachiko side by Mark City's passage (its own gate is upstairs in Mark City, which the
  walk does not enter), the Ginza line's ground-level way in on the Hikarie side, the Toyoko and Fukutoshin lines' exit
  C3 by Shibuya Stream, and the Den-en-toshi and Hanzomon lines' exit A6a by the Scramble. Within 1.6 m, facing it, on
  foot: E (a phone's main button) presses it; the notebook opens on its stamp page with the print in the line's ink,
  mottled and turned a little as a hand presses it, the day under it. Each design is the game's own, drawn in
  `findkit.js` `stampArt` from what the place is known for, never a railway's own stamp or mark: an Akita by the Hachiko
  gate (JR green, a circle), a hydrangea (Keio purple, a flower), the viaduct the Ginza line runs in on (its orange, an
  arch), the river at Stream under the 1964 terminal's round roof (Toyoko red, a square), the crossing over the line
  underground (Den-en-toshi blue, an octagon). A stamp pressed again keeps its first day. A stand is made as a thing is: only once the walk
  is yours (never in its opening's film), one a look, and shown and offered once its pictures and programs are in
  through the page's queue (`warmFor`; `tools/whole_watch.js` `findsReport` fails on one made before).
- **The capsule toys.** The notebook's second tab reads the capsule machines' own record (`bh.gacha.v1`, `gacha.js`,
  read only): each series, its twelve as capsules, the ones you have in their colours with the day of the first and
  how many, the rest as an empty capsule and a question mark in pencil.
- **Kept in this browser**, versioned: `localStorage` `bh-notebook` = `{ v: 1, found: { id: { t, min, d, m, sky,
  where, img } }, stamps: { id: { t, min, d, m, rot } } }`. A thing taken out of the map since is not shown; a store that is full lets the oldest photograph
  go first and keeps its page. A version that is not this one starts a new notebook rather than misread an old one.

## The things

Each is a real kind of thing a walker in Shibuya would notice, placed where photographs and open data say such a thing
is, at the size it has (`src` in `game.finds` says what says so). Where nothing more than the kind is known (a ghost
sign, an enamel sign), the placing is a liberty, recorded in its `src` and below.

| Kind | What it is drawn from | Placed |
|---|---|---|
| The 23 wards' design sewer lid | Tokyo Sewerage Bureau's design of 2000, laid from 2001: Somei-Yoshino blossom, ginkgo leaves, black-headed gulls, a separate centre cap; 60 cm inside its frame (Sewerage Bureau 60/90 cm specification; Nijinogesuidokan's panel) | Center Gai's footway |
| The house connection's small lid ("five dogs at a dish") | The same design shrunk; one is by the lift at Exit A6a on the Dogenzaka side (enjoytokyo.jp 201095) | by a building's wall at the foot of Dogenzaka, where a house connection is |
| DOG・EN・SAKA | Dogenzaka's covers of the 1980s: a gold centre, a trick picture of a crowd crossing that reads as dogs turned a quarter (walkerplus.com 1212468) | two on Dogenzaka, the second laid a quarter turn round |
| Hachiko's square lid | Square covers with Hachiko standing, several round the statue (enjoytokyo.jp; planmyjapan.com); the statue at OSM 35.659060, 139.700628 | on the setts north-east of the statue. One source says one is painted red: unconfirmed, so plain iron |
| 消火栓, NTT, ガス | The water bureau's hydrant lid painted yellow; a telephone handhole's chequered square; a gas valve's small round lid (general knowledge) | typical places in footways: Center Gai, Inokashira-dori, Spain-zaka |
| Stickers | Stickers and slap tags on the backs of signs and on poles round Center Gai and Udagawacho, at hand height (Tokyo Art Beat, *Sticker bombing Tokyo*; halcyonrealms.com); sign posts 60.5 mm galvanised steel (prefectural specifications) | on the hero level's lamp posts, measured in the drawn model, and on a 止まれ sign at a lane's mouth in Udagawacho where OpenStreetMap has `highway=stop` (the map does not draw stop signs: the find brings its sign, 80 cm, on a 60.5 mm post) |
| The cat | An alley cat asleep in the shade of Hachiko's plinth (SoraNews24, 18 August 2015); the sakura cut, a TNR cat's ear tip (city of Kumamoto's leaflet); calico, Tokyo's common coats | by the plinth by day; by a bar's door in Nonbei Yokocho at night (no colony is recorded there: a likely place) |
| Chiyoda Inari's torii and fox | Dogenzaka 2-20-8, between the hotels of the Hyakkendana pocket; a vermilion torii, foxes one in a red bib (rodsshinto.com 13-113-12; TV Tokyo, *Adomachi*, 30 March 2024) | before the map's own 千代田稲荷神社 |
| 恋文横丁 此処にありき | The stainless marker on the LABI lot past 109, OSM `historic=monument` at 35.659833, 139.698489 (Daily Sports, 13 June 2021) | at its OSM point |
| A column number of 1964 | The old Toyoko line terminal (Sakakura Junzo, opened 1964, closed 2013), its viaduct reused for Shibuya Stream with its columns' numbers kept (san-tatsu.jp 127432; Tokyu's history 3-6-2) | on the Stream's base by Inari-bashi plaza; the number is illustrative |
| The koban's notices | Shibuya Ekimae koban (OSM 35.659316, 139.701036); a lost-property notice (things kept three months, 遺失物法 2007) and the precinct's accident board, 交通事故発生状況 (general knowledge) | on the koban's south and west faces, measured in the drawn model |
| Old signs | Showa Tokyo's painted shop signs and enamel signs (琺瑯看板), Nonbei Yokocho's lane of the 1950s (gltjp.com 10870) | a tobacconist's たばこ high on a side wall in Udagawacho over the KUMO paste-up, an inn's name up Dogenzaka, a mosquito-coil enamel sign in Nonbei Yokocho: **liberties of the kind**, no photograph places these ones |
| Address plates | 街区表示板, 66 × 12 cm, white on a dark ground (city of Minato's page) | Center Gai and Dogenzaka. Shibuya's own colour is unconfirmed: blue, as most wards' |
| A mitten on a rail | The Japanese habit of putting a lost thing at eye height for its owner (general knowledge) | on the white guard pipes by Hachiko Square, measured |
| とまれ | The road's stop marking at a lane's mouth | before the Udagawacho stop sign above |

**What the 1964 city left.** The story's through-time view (the branch `then-view`, docs/PAST.md there) draws what is
gone; nothing of its 1964 is still on the street round the crossing. The research found the old Toyoko terminal's
viaduct column numbers kept at Shibuya Stream as the most credible small remnant; Stream's deck is not walkable on this
map, so the number is on the building's base at street level by the plaza.

**Not placed, and why.** Miyamasu Mitake's wolf guardians (its coordinates are not confirmed and its stair is not drawn);
the Dogenzaka Jizo (no address found); Udagawa koban's owl (the map draws it as a box).

## The things, made

All in three.js, our own geometry, at the real size, made when the walk comes within `load_m` (45 m) and let go at half
as far again (docs/PERFORMANCE.md "What is not seen costs nothing"); a phone and the low tier draw their textures at
256 pixels instead of 512. No light is added: every material is the city's lighting's. Each change of tone has a cause
("The bar" in AGENTS.md):

- **Cast iron.** A height field drawn for each design (blossoms, leaves, gulls, the walkers or the dogs, the dog standing,
  the grip patterns, the lettering), softened as a mould and wear soften it, and from it: a normal map of the relief,
  the colour (raised parts a polished grey, hollows dark iron), the roughness and the metal (polished tops shine, hollows
  are matt). A painted lid keeps its paint in the hollows and loses it on the tops, where shoes cross it; DOG・EN・SAKA's
  centre is gold. Each lid sits in the paving with its top 6 mm proud, as a frame is cast.
- **Print.** A sticker is laid round its post's curve 0.6 mm off it; a paste-up and the koban's notice are paper held by
  tape; a plate has its thickness and edge; a sign painted on a wall is laid as paint (no depth written) and its
  overcoat is thinned in vertical runs, as rain runs down a wall, so the letters show through more where it ran.
- **The cat.** A loaf: body, haunches, chest and tucked paws, the head wider at the cheeks, the muzzle, the nose, eyes
  with slit pupils, the ears (the left one's tip cut straight across), the tail round her side to her paw, tapering. A
  calico coat in patches on white with the fur's grain. She breathes about twenty times a minute, an ear turns to a
  sound now and then, her tail's tip moves, she turns her head to you when you come within six metres, and when your
  eye rests on her she shuts her eyes slowly, as a cat does to say it is at ease.
- **Stone.** The fox on a dressed granite plinth, sitting up, tail raised like a flame, a red cloth bib; granite as a fine
  even grain of crystals, never blotched. The torii vermilion, the kasagi capped in black, the nuki, the gakuzuka.

## Placing

Every thing is set on what the player sees. `tools/finds_survey.js` asks the drawn world, on the walk, for the ground
under a point (a ray down through the meshes), a face along a heading, a top under a height, a post's middle and radius
(sixteen rays in at the height a sticker is put); the numbers in `game.finds` are its answers. The hero level's meshes
keep their vertices and are asked directly; the city's buildings do not (the page lets them go once drawn), and their
faces are their footprints, as the city draws them. A ground is asked once the walk's near tiles are in: the first answer at a spot can be a
coarser ground that a finer one replaces seconds later (6 cm under DOG・EN・SAKA's lower cover, December 2026), so
`tools/finds_play.js` measures each thing twice, three seconds apart, and judges it on the second.

## Checks

- `tools/finds_play.js` (the `finds` target of `tools/check.sh`, desktop 1440×900 and phone 390×844): every thing
  visited from its stand at its hour; it fails on one floating or buried against the drawn meshes, one unreachable on
  foot (its stand not a place a walker stands, out of its reach, or no walk on the grid from it to the walk's start),
  one not noticed with the chase camera turned to it, a photographed one whose page did not take the photograph, a thing
  of the day made at night, the notebook not opening whole, not closing, or not kept.
- The same run goes to each stamp's stand: its foot on the drawn ground, the stand reachable on foot, the offer on
  screen, E or the main button pressed, the stamp page open with its print shown; and the capsule page with a record
  laid in (three of twelve, one twice).
- `pipeline/finds.py` checks the list's shape (ids, kinds, places, a stand and a source for each) and copies it into
  `game.json`; `pipeline/district.py` keeps those inside the phone's district.
- `tools/walk_play.js` has the notebook's beat: a thing noticed on the walk, the slip, the notebook opened and closed.
- Stills of a dozen finds at day, dusk and night on a desktop and a phone, on a contact sheet: `tools/finds_shots.sh`
  (each as it was noticed from its stand, the chase camera turned to it; rows: 13:00, 17:20, 22:00).

![A desktop's stills, the first six: Hachiko's lid, DOG・EN・SAKA, the hydrant, KUMO 1, KUMO 4 under たばこ, three stickers deep](images/finds-1440x900-a.jpg)
![A desktop's stills, the next six: the torii, the fox, Love Letter Alley, the koban's notice, the enamel sign, the mitten](images/finds-1440x900-b.jpg)
![A phone's stills, the first six](images/finds-390x844-a.jpg)
![A phone's stills, the next six](images/finds-390x844-b.jpg)

## Adopted, and licences

| What | Where from | Licence |
|---|---|---|
| Dwell to select: a gaze resting on a target for a set time, the time falling away when it leaves | A-Frame's `cursor` component, its `fuse` (1500 ms by default); the technique, not the code | MIT |
| Projected decals for marks on uneven surfaces | three.js `DecalGeometry` was considered and not used: on a post's curve or a flat face a strip of the cylinder or a plane is exact and cheaper | MIT |
| Normal maps from a height field by central differences | the standard technique | — |
| Caveat (the hand), JetBrains Mono, Inter Tight | already the page's (web/fonts.css) | SIL OFL |
| Every reference listed above | consulted for what is there and its size; nothing of theirs is copied | — |

No other game's look was taken. The KUMO stickers, the slap tag's name, the paste-up and the ghost signs' words are
this game's own, and so
are the five station stamps: drawn from what each place is known for, never a railway's stamp, mark or lettering.
OpenStreetMap's station entrances (ODbL) placed the stands.
