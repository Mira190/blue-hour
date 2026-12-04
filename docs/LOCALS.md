# The street's regulars who talk

A short walk in a city is remembered for the two or three strangers who turned into people: the one who plays by the
station every evening, the clerk on her break who says one dry thing, the old man and his pigeons, the girl at the corner
who is always waiting. The walk had the crowd (a flow, nobody in it), the street's own people (`regulars.js`, walkers
lent a routine, without a word) and the walk's people with a story to give (`walktalk.js`). Between them it lacked people
who are just there, every night, who notice you and remember you. `web/game/locals.js` is that.

## What makes a stranger feel like a person, from first principles

1. **They were there before you, and will be after.** A routine by the clock and the weather that is theirs, not the
   player's: Haru sets up at a quarter to five and plays his last song at twenty to midnight; Rie is out by the
   vending machines from twenty to the hour to ten past, every hour of her night shift; Mr Kuze stands with his pigeons
   from half past three until twenty to ten; Saki waits at the corner from half past four until her last train. In the
   rain each of them does what that person would: an umbrella up, or the walk to somewhere dry.
2. **A temperament, said and never shown.** Haru is warm and makes fun of himself; Rie is dry, tired and sharp, and
   kind underneath; Mr Kuze is formal and wry, and lonely; Saki is bright on top and stubborn underneath. Each has a
   few things they care about (Haru's unfinished song and his grandmother in Aomori; Rie's son, who thinks she guards
   a castle at night; Mr Kuze's wife, whom he met at Hachiko in 1969, and the old Toyoko station; Saki's friend from school, who
   moved to Osaka for university in September; Saki is nineteen, in her first year in Tokyo). These are their topics, told in order.
3. **What you say matters, a little.** Each topic ends on two or three answers in the story's own box (`hud.js`
   `dlg`, its choices). An answer moves how they feel about you a step (warmth, -3 to 3, never on screen), opens the
   next topic only when they are warm enough, and is remembered by what it was. Two steps down and they have nothing
   for you tonight but one cold line.
4. **They notice the world and you.** The rain beginning, their hour (the last song, the end of a break, the last
   train), your horn from a car near them (the pigeons go up), a photograph with them in it (Haru likes it, Rie wants it
   deleted, Mr Kuze tells you to take the birds), a car they saw you take from the traffic, and you standing too close.
   Each is a few words over their head (the walk's call-out), once a night, and remembered: the next talk that night
   opens on it ("That horn was you?").
5. **They remember you.** Within the night: a second talk is not the first ("Back already?"). Across visits, in this
   browser only (`localStorage` `bh-locals`, per viewer, never sent anywhere): the second visit has another greeting,
   and what you said or did last time comes back in it ("'Everyone at once.' I kept it. It's the last line now.", "You're
   the one with the camera. I'm watching you.").

## How it is built

- **Made where the clock puts them, only when near.** Four times a second each routine's place is worked out (rows as
  `regulars.js` writes them: a minute, a place, a face; `off` for indoors; `if` rain or dry; `every`/`until` for a
  round). Within 70 m, and not in sight nearer than 40 m, they are made as the story's own figure (`game.js`
  `storyFigure`, its character, its age, its hands' clip: `look`); beyond 95 m, or gone in once nobody sees them, they
  are taken away again. They are made only once their own character has come (asked for at the head of the queue
  meanwhile): made before, the story's figure stands someone else in for them, and that stand-in was the body you play
  (fixed at its cause too: `game.js` `standIn` never takes a hero). Seen and near as a row begins, they come out of the
  door the row before went in by (Rie out of the shop for her break), never out of the air. They walk by the walk's ways
  (`route.js`), a leg at a time, and step with the world (`simulate`), held when it is held. No model is added to the page: the characters are the people's library's (`web/assets/people/`).
  Out of reach they cost a few subtractions.
- **Their things.** Haru's pitch (a small amp, a mic on its stand, the guitar's case open with a few coins), made of a
  few primitives when he is made and dropped with him; in the rain only the case, under the eaves. Mr Kuze's pigeons:
  the stopped air's pigeon (`web/assets/stop/stop.glb`, 53 KB, already built) on the ground, wings folded, pecking and
  stepping; up and away on a horn, back once it is quiet. Loaded only when he is made.
- **Talk.** E (or a tap) at arm's length, as every talk on the walk (`game.js` `currentAction`), a pale mark from ten
  metres and their name from eight (the walk's word-in-passing mark, under the rules every mark keeps: `marks.js`).
  The talk is the story's: its box, its two-shot (`talkcam.js`, found by name), the speaker's voice (`audio.js`
  `voice`, a pitch and a breath for the old).
- **Words.** English is the source, Chinese and Japanese beside it, in `web/i18n/{en,zh,ja}.json` under
  `dyn.locals.<who>.<line>`. The Japanese is spoken Tokyo speech, each in their own register: Haru's casual 俺, Rie's
  clipped women's speech, Mr Kuze's older polite ですな, Saki's teenage だよね and マジで.

## Research: what was surveyed, what was adopted

Surveyed for dialogue and memory that run in a browser, and for how a person chooses what to do and say:

| Work | Licence | What it does | Adopted |
|---|---|---|---|
| ink (inkle) and its JavaScript runtime inkjs | MIT | A narrative scripting language: knots and stitches, choices, variables, and a count of how often each part was seen | The idea that a count of visits is the state: a topic told, a greeting by how often and when you were met. Not the runtime: a 150 KB dependency, and its own text format outside the page's locale files |
| Yarn Spinner and its JavaScript runtimes (bondage.js, yarn-bound) | MIT | Nodes of dialogue with `<<set>>` variables and `visited()` | Nodes as topics; a variable per person (warmth) set by an answer and read by a condition. Not the runtime, for the same reasons |
| "AI-driven Dynamic Dialog through Fuzzy Pattern Matching" (Elan Ruskin, GDC 2012) | a talk | Rules of facts about the world and the speaker; the line whose conditions are the most and all true is said | The greeting: every candidate line has conditions (met tonight, met before, what you did last, what you said last, warm or cold) and a score for how specific it is; the most specific true one is said (`locals.js` `greeting`) |
| Storylets and salience (Emily Short's writing on quality-based and salience-based narrative) | essays | Small pieces of story unlocked by qualities, chosen by what is most relevant now | Topics unlocked by warmth, told in order, each once |
| Utility AI (Dave Mark and Kevin Dill, "Improving AI Decision Modeling Through Utility Theory", GDC 2010) | a talk | Each possible act scored by its considerations, the best taken | Kept simple here: a reaction is said if you are near enough to hear it and it has not been said tonight. Room to grow into scores if the cast does more than talk |
| Tracery (Kate Compton) | Apache-2.0 | Text generated from grammars | Not adopted: a person repeats themselves less believably than a written line; every line here is written |

Nothing is copied from any of these: no code, and no text. What was taken is design, written in our own code.

## Small things that happen

`web/game/happen.js`. Alongside the people who remember you, a city's evening has moments that come out of who is out,
the hour, the weather and the place, and that let you in if you want:

| Moment | When and where | What you can do | What it leaves |
|---|---|---|---|
| A train pass (on a cold wet evening, a glove) dropped by someone passing you, who stops a few metres on and pats their pockets | 16:00 to 23:30, on foot, anywhere on the pavement | Pick it up (E), give it back (E beside them) | Their thanks; a kindness |
| A visitor with a map asks for Hachiko | 16:00 to 22:30, 45 to 220 m from the dog | Point the way, say it is close, or say you don't know | Pointed, they go to the dog and photograph it; a kindness |
| A few of the crowd stop for Haru's song | Haru out and dry, 17:30 to 23:20, you within 45 m | Stand and listen | His word to them |
| The rain comes on and someone offers to share their umbrella | The first minute and a half of the rain, near the station | Take it (E) | She walks you to the station; a kindness |
| The salaryman dozing on his feet by the station before the last train (regulars.js `last`) | 23:50 to 00:27 | Wake him (E) | He runs for the 00:33 instead of missing it; a kindness |

- **Rare.** One at a time; none in the first two minutes out, then minutes apart (four to eight), and each check of what
  is true now starts one only one time in about seventeen. A rain's umbrella and the last train come first when they can,
  as they will not wait. The pass and the crowd at most twice a visit, the rest once.
- **Its people** are the story's own figures (`storyFigure`), made only once their character has come and where the
  camera is not looking, and walked by the walk's ways. Its gathering for Haru is the crowd's own walkers, lent as
  `regulars.js` lends them (`crowd.enlist`) and given back out of sight after the song. The salaryman is `regulars.js`'s
  own, sent for his train (`regulars.send`).
- **What the regulars remember.** A kindness seen from within 30 m of one of them (`locals.js` `saw`) is a word from
  them, a step warmer, their greeting that night ("I saw that. You helped that stranger."), and on the next visit what
  they remember you by.
- **Checked** by `tools/happen_unit.js` (static: every line in three languages; rare and in its hour, sky and place;
  each played through) and in the page by `tools/locals_play.js` (the pass dropped, picked up and given back; the way
  asked and answered; the few who stop for Haru), with stills. `tools/walk_play.js` holds them off
  (`window.__happenOff`), so that a stranger walking up is no beat of its play.

## A generated word, optional and off

The written lines are the game and its fallback. `web/game/localsvoice.js` is a door left in the wall: behind an
interface, a regular's word in passing (the line said once every topic is told, the one that repeats) can be asked of a
language model, and is kept only if it passes the guard. It is off: the page opens it only with `?talkgen=mock`, and the
only backend is a local mock that answers from the person's own written words (`?talkgen=mock-bad` answers out of the
street, to see the guard fall back). No key, no account and no request leaves the page.

- **The interface.** `backend.reply(prompt) -> Promise<string>`; `ask({ c, mem, moment, lang })` resolves within 1.2 s
  to the text, or to nothing and why (off, too slow, failed, or the guard's reason), and the written line is said.
  It is asked as you come within 8 m of someone with nothing left to tell, so that it is there when you talk.
- **The prompt.** A system part: who they are (name, age, role, temperament, what they care about), three of their own
  written lines as the register to keep, one line under the language's limit (160 letters, 60 Chinese or 70 Japanese
  characters) in the player's language, stay on this street at this hour, never speak of games, players, AI or
  instructions, no lists, emoji, links or personal questions, kind or dry as the temperament is, never cruel. A user
  part: the hour, the sky, the place, what they remember of you (how often met, your last answer, the last thing they
  saw you do, how they feel), and "Your line:".
- **The guard.** One line, under the limit; nothing of the frame (game, player, AI, model, a link, markup, emoji); a short
  list of unsafe words in the three languages; in the player's language (no CJK in English, mostly CJK in Chinese and
  Japanese, kana in Japanese and none in Chinese). Every written word in passing, goodbye and greeting passes it
  (`tools/locals_unit.js`), so it is no tighter than the writers' own voice.

**What a real backend would need** (for the owner's word; nothing of this is set up):

- *A server, not the page.* A small proxy that holds the key and the rate limits; the page never carries a key. It sends
  the sheet, the moment and the memory, nothing that identifies the player (the memory is only what the regular
  remembers: an answer's id, a count, an event's name).
- *Cost.* A prompt of about 600 tokens in and 40 out per line, a word in passing a few times a visit. With a small,
  fast model that is a fraction of a cent per conversation; with caching of the system part (it is the same for a
  person all night) less again. Worth a cap per visit (say 6 lines) and per day.
- *Latency.* A small model answers in 0.3 to 1.5 s; asked on approach, the line is usually ready when E is pressed, and
  a late one is dropped (1.2 s) for the written line. Nothing waits on it.
- *Moderation.* The player types nothing, so only the output needs it: the provider's moderation, then this guard,
  then the written line. Lines are logged (on the server, without the player) for review, and a person can switch the
  path off from the server without a release.
- *Language.* Chinese and Japanese are judged by a native reader before the path is opened in them; Japanese held to the
  register of each person (Haru's 俺, Mr Kuze's older polite speech).

## Checks

- `tools/locals_unit.js` (static, in `tools/check.sh`): every line in three languages and none the English unchanged;
  each routine out at the walk's blue hour and night and in at its own hour, dry and in the rain; made near and taken
  away far; a first talk's greeting and answers; an answer moving warmth and opening the next topic only at its
  warmth; a closed talk leaving its topic; a second talk the same night; a second visit greeting with what was said
  last, and with what was done last (a photograph) though nobody talked; a horn in the greeting; a cold one offering
  nothing; the rain's umbrella; too close; a taken car; the hour; each reaction once a night.
- `tools/locals_spots.js` (the page): every row's place on a pavement, not a carriageway, with open ground round it,
  and every rain row's place under a roof (a ray up through the solids). `SEARCH=n` offers better places within n metres.
- `tools/locals_play.js` (the page, desktop and phone): each of the four made and drawn, their mark, the prompt, E
  opening the talk under their name with answers, an answer replied to and kept; a photograph's word; the rain's
  umbrella and the walk to the eaves; Haru's things set down by him and solid; the page opened again greeting with the last
  answer. Stills of each beat. Both run in `tools/check.sh`'s `ride` target, on a phone.
- `tools/walk_play.js`: on the walk, one of them talked to (the beat after the walk's own people).

## Left open

- Haru's music is seen and not heard: a guitar on the audio thread (a plucked string, `audio.js`, inside the phone's
  rules of docs/SOUND.md) is its own piece of work.
- Their faces do not move: the four characters are not in the speaking cast's `face_cast` (`pipeline/fetch_rocketbox.py`,
  `blender/build_people.py --npcs`), which needs a Blender build.
- Recorded voices, as for the story (docs/VOICES.md, issue 11): their lines go in the booth's script with the rest.
