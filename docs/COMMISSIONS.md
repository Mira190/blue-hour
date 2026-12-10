# Commissions: photographs people ask for

The story is played through a camera: its core verb is framing a thing and taking it (docs/STORY.md, the viewfinder).
The walk had photo mode (`web/game/photo.js`), the notebook's finds taken by photograph (docs/FINDS.md) and the views
of Shibuya (`walktalk.js`), but nobody on the walk wanted a picture of anything in particular. Commissions give the
camera an errand: a person of the evening leaves a note asking for one picture of something real round the Scramble, at
an hour or in a sky, and pays for it.

`web/game/commissions.js` (`OECommissions`), its notes in the field notebook's own tab, paid through the walk's purse
(`purse.js`, docs/PURSE.md). The walk only, never the story.

## How it plays

- **The notes.** Eight, each from someone of the evening, in their own voice: what they want, and what it pays. Three
  are in the notebook at the walk's first start; each one answered brings the next. The notebook's tab
  *Commissions* (J, or the walk's notebook button) holds them, the open ones as slips of paper, the answered ones with
  the print taped above the client's thanks and the day it was paid.
- **Taken in photo mode.** Any shot (photo mode's shutter, `photo.js` `snapPhoto`) is read against every open note.
- **Judged as the story judges a frame** (`story.js` `framed`), not by a score: either the picture is what was asked for
  or it is not. A note is met when, at the moment of the shot,
  - its subject is in the print, inside the middle 72% of the frame each way (off its edges, as the story's bright lines
    keep a subject in the print);
  - it is big enough to be read and not cut: its size over the frame's height between a least and a most (the
    subject's real size in metres over the distance and the lens's field of view, so a longer lens from further off
    meets it as well as standing close);
  - from near enough (each note's most metres: a lane of Nonbei Yokocho from in it, 109 from anywhere in sight of it);
  - nothing stands between: a ray from the lens through the walking grid's solids (`collision.js` `pick`, a hit within
    the subject's own walls being its own), and not your own body (`marks.js`, the rule every mark of the page keeps);
  - in its light: after dark for a lit sign (the sun 2 degrees under) or a lamp and a lane (6 under), in the rain for
    Hachiko, while the scramble's walk is lit for the crossing from above, and from high enough for that one (25 m
    over it).
- **Met: kept and paid.** The print, a copy 480 pixels wide, is kept on its note; the fee is paid into the purse as cash
  (`earn`, the purse's plate shown for a moment with the cash line), the notebook's slip says who it was for and what it
  paid, and the next note comes.
- **Missed: said once, in the note's words.** A shot with an open note's subject in the frame that does not meet it
  says what the note still wants, as the story's goal line says what a frame lacks: *too small to read: closer, or a
  longer lens*; *something's in front of it*; *not at this hour: after dark, when the lamps are on*; *it has to be
  raining*. Only the first thing missing, and only for a subject in the frame. No stars, no percentage.
- **Kept in this browser**, versioned: `localStorage` `bh.commissions.v1` = `{ v: 1, open: [id], done: { id: { t, d, m,
  min, img, pay } } }`. A full store lets the oldest print go first and keeps the note answered.

## The notes

Each subject is something the map draws, measured where it is drawn.

| Note | From | The subject, as the map has it | Wants | Pays |
|---|---|---|---|---|
| A Yamanote train on the viaduct | Ms Kudo, a rail zine | a car of the line, found where the timetable has it at the shot (`trains.js` `live`, each car's middle on its course, only on the stretch its cars are drawn) | any hour; a car at least 7% of the frame | ¥3,000 |
| The yellow car under the M arches | Mr Sato, once a driver on the line | a Ginza line car on the station's stretch over Meiji-dori, 140 to 256 m along its course (the stop at 202 m; docs/RAIL.md) | any hour | ¥3,000 |
| 109's name, lit | Rina, at the vintage shop | the name on the cylinder's crown, 38.5 to 48.4 m up, on the face toward the crossing (`scramble.py` `S109`) | after dark | ¥2,500 |
| The crossing at the green, from above | the postcard press in Udagawacho | the scramble's box, about 40 m across, at the crowd's plaza of it (`junctions.js`) | the walk lit, from 25 m over it or higher: a roof, the lift, the helicopter | ¥3,500 |
| Rain on Hachiko | Mr Ueno, who sweeps the square | the bronze and its pedestal, about 2.2 m, at the statue's point | rain; from within 16 m | ¥2,500 |
| The koban's red lamp after dark | the koban's night officer | the box at the station's square, 6.6 m to its roof (`scramble.py` `KOBAN`) | after dark; its front filling a fifth of the frame or more | ¥2,000 |
| The lane at night | Kiyo, the mama of a bar in Nonbei Yokocho (docs/BAR.md) | the lane by the tracks where the bars are | after dark; from in it, within 14 m | ¥2,000 |
| The calico | Aya, at the corner shop | the cat where she is: the stray (docs/STRAY.md) or the notebook's cat of the hour (docs/FINDS.md) | any hour | ¥1,500 |

The fees are small, as everything on the walk's purse is: a little more than a drink from a machine and a rice ball for
a picture a zine or a shop will use. A night behind the bar's counter pays ¥6,000 (docs/BAR.md); eight commissions pay
¥20,000 in all, once.

## Research: what was looked at, and what was adopted

Photography as a game's verb has a long line of shipped work, from rail-shooters built round a camera and scored
photographs, to open worlds with a photo mode and quests that ask for a picture, to recent games made wholly of taking
photographs. They are learnt from here by their design; none is named or copied (AGENTS.md).

| Looked at | What it does | Adopted |
|---|---|---|
| Games that score a photograph (the subject's size, how near the middle it is, its pose, a rule of thirds), and the critique of it in Game Developer's *The eye of the beholder: measuring player success in photography games* | a number for each shot, and a better number replacing a worse one | the tests only (in the frame, its size, nothing in front), as pass or not; **not** the score. A score turns a city into a shooting gallery, and throws away a picture the player liked for one with a higher number |
| Open worlds whose quests ask for a photograph and accept any shot handed in with the subject in it | the errand without a judgement | the errand, and that a note never fails or expires; **not** accepting any shot: a picture asked for at night is not met by day, or the hour means nothing |
| Games built wholly of photographs that a character asks for, the subject checked against a list of things in the frame | a person's request in their voice, a picture taken for them, their reply | the note in the client's voice, the print kept with their thanks; the reward a word and a small payment rather than a level |
| Game Developer, *How to help players shoot better in-game photos for no cost*; the photo modes of current games | the lens's controls (focal length, aperture, time of day) as a photographer has them | nothing new: photo mode already has them (`photo.js`). A miss names what to change in those terms: closer, a longer lens, a wider one |
| three.js's frustum and raycasting (MIT), the page's own `marks.js` and `collision.js` | a point in the frame; a ray through the solids | the judgement is made from these, in the page: no new library |

## Checks

- `tools/commissions_play.js` (desktop 1440×900, and `VW=390 VH=844` for a phone): every note at its hour and sky, the
  walk set down near its subject, photo mode turned onto it from a ring of places round it until the frame meets the
  note (or fails, saying which test every place missed); the shot taken, kept on its note with its print, and the purse
  paid its fee to the yen. Then the koban by day: not kept, and the note says *after dark*. Then the notebook's tab with
  its notes and prints. Stills of each kept shot and of the page: `docs/images/commissions-*.jpg`.
- `tools/walk_play.js` has the commissions' beat on the walk's own play: the notebook's tab, one note met by a shot and
  paid.
- `tools/i18n_check.py`: every word of the notes in English, Chinese and Japanese.

## Left open

- A note handed over in person: the client met on the street to show them the picture, as the walk's people with a
  story are (`walktalk.js`). The note pays when the shot is taken, as a print posted.
- More subjects once their things are finished: Scramble Square's glass at blue hour from SHIBUYA SKY (the views have
  it), the Q-FRONT screen.
