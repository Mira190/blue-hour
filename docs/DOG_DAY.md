# A dog's day

A day of an Akita in the hundred metres round the Shibuya Scramble, behind `?dog=1`. Nothing of it is loaded without that
switch, and the story and the walk do not know it is there. What is decided is one stretch, five minutes from 17:00; the
rest of the day is a plan on paper until the owner has played that stretch.

- `web/game/dogbus.js`: the one signal between the dog and everything that answers him.
- `web/game/dogday.js`: the director: which event comes next, where, and what is left of it afterwards.
- `web/game/dogstage.js`, `web/game/dogwire.js`: what a beat looks like in the street, and the joining to the game.
- `web/game/dog.js`: the dog himself ([DOG.md](DOG.md)).
- `tools/dogday_unit.js`: the check on density, twenty days walked at random and by greed.

## What was learned, by design

From reviews, store pages and one interview with developers, read in December 2026 by the session that coordinates this
work; none of the works was played for this note. They are described by their design only.

| A work | What it showed | What is taken |
|---|---|---|
| A mischievous bird loose in a village | People keep routines the player can learn and break, and the player holds the timing of the joke. The button that only makes a noise is the best part | Eight people with habits; bark is always there and somebody always answers it |
| A stray cat in a neon city; a kitten in a big town | Being the animal delights for about two hours, then wears off if the play under it is fetching and jumping | No fetching errands. A thing in his mouth is a joke, a theft or a present, never a delivery |
| A cat against one grandmother, on phones | Anything topples, and one person answers loudly at once. Its complaints: advertisements, thin content | One cause, one loud and particular answer, at once |
| A goat on an open map | Praised by some for density, called empty by others: size shows the limits of a joke | A hundred metres |
| A comic town by a small team | Dropped its open world: people got lost and missed the jokes. Kept a loop through the same streets, changed each time | The same loop three or four times, changed by the hour and by what he did |
| A dog of 2003 who saw smells | Reviewers call the smells its best idea, wasted on collecting coloured dots | Smell is the way: a trail is a person or a dish, and there is nothing to collect |

## The rules

1. **Smell is the way.** Hold to sniff: the street's colour draws back and trails of scent stand in the air. No marker, no
   list, no arrow. The day says what smells and from where (`bus.scent`); the dog's side draws it.
2. **A loop, not a map.** Hachiko's square, the station's wall, the crossing, the north-west corner and the mouth of
   Center Gai, about a hundred metres across, passed again and again.
3. **Eight people, known well.** Every other event hangs on one of them.
4. **An event is four beats.** Something catches him; he does something a dog can do; somebody answers; something is
   changed. Doing nothing, or something else, is the event's other ending and never a failure.
5. **What is changed comes back.** Each event leaves an echo that a later moment plays.
6. **Never a gap, never a heap.** From 17:00 on, something new within every fifteen seconds; never three at once, which
   nobody can read. After a big one, a breath, inside those fifteen seconds.
7. **Nothing comes twice in a day.**
8. **A real animal, loved, with dignity.** Nobody hurt, no animal in danger, no traffic jokes. No scores, coins, gauges,
   hats or chores, and no machine a dog could not work.
9. **The camera turned round.** People photograph him all day. At the end the day is told back in their pictures of him,
   the only record kept.

## The eight

| Who | Habit | What they care about | How they mind |
|---|---|---|---|
| Mr Kuze, 79 (`locals.js`) | Stands with the pigeons south of the bronze, 15:30 to 21:40 | Ippon, the pigeon with a bad foot | Formally: he addresses the dog as an equal who has let himself down |
| Haru, 26 (`locals.js`) | Plays from 16:45 to 23:40 by the station plaza | One unfinished song | Sings the complaint, into the microphone |
| Rie, 34 (`locals.js`) | Out by the machines from twenty to the hour until ten past | Her ten minutes, and what she is eating | One flat word. Then half of it |
| Saki, 19 (`locals.js`) | Waits at the crossing's west corner until her last train | A friend who moved to Osaka | A shriek, then she films it |
| The attendant (`regulars.js` `staff`) | At the station's wall until the last train | Everything in its place | Points and calls it aloud, as at a platform: *Dog. Sitting. Good.* |
| The tissue hander (`regulars.js` `tissue`) | At the north-west kerb, 16:30 to 20:00, dry evenings | An empty basket by eight | Laughs, and gives chase for three steps |
| The man who waits (`regulars.js` `waits`) | By the bronze from 17:30 until she comes | Getting the first sentence right | Goes silent, and starts the sentence again |
| The old woman at the kerb (Hayase Sumiko, docs/STORY.md) | One evening a year, the tenth of October, an hour round sunset at the north-west corner, looking east | An old white glove and a camera she has never opened | *Let me see what you know.* One hand held out |

## The heart, and what the story allows

The brief for this day had her wait by the bronze every evening, and cross the road because of the dog. The story says
otherwise, and the story is not changed (docs/STORY.md, sections 5 and 6):

- she stands at her own kerb at the north-west corner, not by the bronze, and only on the tenth of October;
- she never once crosses until the last frame of 10 October 2026. If a dog had made her cross before, that frame is spent;
- the darned glove went into a police file in 1964. What she can have in her bag is the other one of the pair.

**Proposed.** The dog's day is **10 October 2025**, a year before the story. By the story's own dates that is the last
evening they are both alive and both there: she at her corner, and he, ill, on the station's kerb, where the light goes
green and he steps back. Nobody in the crowd knows it. The dog has smelt the same thing on two people.

At sunset he can take the glove from the top of her bag. She does what she has not done in sixty-one years: she steps off the
kerb after him, four steps on to the crossing. Then the light flashes, she stops, she holds out her hand, and he brings it
or lays it down. She goes back to her corner. Across the road an old man has put one foot on the crossing and taken it
back. Nothing is said about it. Someone who has not played the story sees an old woman and her glove; someone who has
sees how near it came.

So she steps on to the road and does not cross it. If the owner wants her across, the day has to come after the story
(any evening from 11 October 2026), where she is free to cross and it costs nothing; that is the lesser scene.

## What there is to build on

Read from the source at commit f45e2831; nothing here was run in a browser.

| System | What it does now | What an animal at 0.5 m could do with it as it is | What is missing |
|---|---|---|---|
| `happen.js` | Five street moments: a dropped pass or glove, a visitor asking the way, a crowd round Haru, a shared umbrella, waking the salaryman. One at a time, 4 to 8 min apart, each once or twice a night. Earliest 16:00 | Stand beside them. The dropped pass or glove fits best: a real object on the ground, an owner who stops and searches for 50 s, thanks at the end | Take and give are E prompts and dialogue boxes; the object is hidden when held, not carried. The pacing is the opposite of dense. Worth reusing: arriving from out of sight, routes, the stuck guard, borrowed walkers |
| `regulars.js` | Ten silent people on clock routines, on borrowed crowd walkers, 6 at most | Find the same people at the same place and hour, follow them. Only the tourist notices anyone (9 s within 4.5 m) | No reaction to an animal, no memory. Earliest row 16:30 |
| `locals.js` | Four who talk and remember: Haru, Rie, Mr Kuze with 7 pigeons (4 on a phone), Saki | Be near them. Under 0.85 m for 1.6 s gets the "too close" line | Everything is dialogue with a person. The pigeons go up only for a car's horn. Earliest row 15:30 |
| `stray.js` | The calico, 24 h, four haunts by the hour | Meet her; follow her when the hour moves her on within 35 m | She does not react to a dog. Clips: idle, walk, trot, sit, eat |
| `konbini.js` | A shop front on Center Gai, open all night; the door slides within 2.4 m; the counter is a scene of its own | Make the door slide, stand in its light | No floor inside to walk, nothing at nose height, and the clerk exists only in there |
| `busk.js` | The player's own set at two pitches, 16:30 to 23:40, dry | Nothing as it is | Haru's own playing is the usable music; the ring of listeners and the clap can be reused |
| `ramen.js` | A shop front with its noren off Center Gai; the counter is a scene of its own | Stand at the door | No steam outside, no smell, nobody at the door |
| `koban.js` | A whistle, a line and a mark for crossing against the light and for knocking over three things in 2 min | It would all fire at him | The wrong tone. Off for the dog |
| `trains.js` | Trains as a function of time; doors, melodies, announcements, the first and last train | Hear and see them | Nobody gets off, nobody is at a window. Whether an animal can reach the platform is not checked |
| `weather.js` | Rain, wind, puddles, snow with tracks, thunder; umbrellas go up | Wet ground, umbrellas, a dry place | A wet coat, the shake, people dodging it |
| `tonight.js` | A timetable shown as text | See the real changes, which other scripts make | Captions, evening only. No shutters going up at dawn |
| `loose.js` | Physics within 16 m: 28 placed things near the crossing, and the works yard. Staff come out to right a fallen board | The best fit today: push it and it rolls, falls and sounds right, and a person answers | The pusher is a standing person; nothing can be carried; 28 is thin for three within 15 m |

Across all of them: almost nothing here starts before 15:30; the player's only verb is E and a dialogue box; each paces
itself alone; people can be borrowed cheaply (`crowd.enlist`) but only walk straight, and the clips everyone shares are
Idle, Walk, Run, Wave, Talk, Listen, Nod, LookAround, Phone, Photo, Drink, Reading, Thoughtful, Work, Present, with
Cheer and Stretch for men and Documents for women. **Nobody can crouch, pet or hold food down to him.** The Akita has
idle, walk, trot, run and sit, and no bones for a jaw or ears.

## The one signal

`web/game/dogbus.js`. The dog writes where he is and says what he did; a system answers him with one line,
`bus.on('bark', e => ...)`, and neither side holds the other. Its header is its contract.

## Forty events

`17` in the first column marks the twelve of the stretch. **Cost**: *ready* (what is in the repository plays it, with
the signal and the director); *staging* (people or props to be placed and timed, no new model or clip); *clip* (named);
*model*; *rig* (a change to the Akita's bones). Costs are read from the sources, not tried.

### 5:00, before anyone

| # | Event: what catches him / what he does / who answers / what is changed | Where | Reuses | Feeds | Cost |
|---|---|---|---|---|---|
| 1 | Crows at a rubbish net / bark or creep / they go up, one stays and looks at him / that crow knows him | Center Gai's mouth | the pigeons' flight | 14, 34 | model: crow, net |
| 2 | A shutter rattles up / look, sit / the shopkeeper says good morning to him before anyone else / a door he is known at | Center Gai | `doors.js` | 8, 31 | staging: a shutter that opens |
| 3 | Mr Kuze's slow walk to the square / walk beside, or ahead / he shortens his step for the dog / they have walked together | the square's south side | `locals.js` | 15, 40 | staging |
| 4 | The first train over the bridge / run along under it / a driver's white glove lifts / he is seen from the line | by the viaduct | `trains.js` | 39 | staging: a driver in the window |
| 5 | A milk crate left at a door / sniff, nose it / a delivery man moves it one step up, looks at him, moves it another / the crate stands high all day | Center Gai | `loose.js` | 12 | staging: a crate |

### 8:00, a river of legs

| # | Event | Where | Reuses | Feeds | Cost |
|---|---|---|---|---|---|
| 6 | The whole crossing sets off / stand still in the middle / the river parts round him / a photograph from above | the Scramble | `actors.js` | 36, 40 | ready |
| 7 | A bag with a sandwich in it swings by at nose height / follow it / its owner feels watched, walks faster, gives up a crust / the owner looks for him at noon | the station's gate | `crowd.enlist` | 10 | staging: a bag |
| 8 | The attendant straightens one cone / knock it, or sit by it / *Cone. Good.* / he checks that cone all day | the station's wall | `loose.js`, `staff` | 21 | ready |
| 9 | Someone asleep on their feet at the kerb as the light turns / bark / they wake, run, bow while running / they are the one asleep at 23:50 | the south kerb | `regulars.js` `last` | 35 | ready |

### 12:00, lunch

| # | Event | Where | Reuses | Feeds | Cost |
|---|---|---|---|---|---|
| 10 | A rice ball rolls off a knee / take it / its owner eats the wrapper's half in silence, then laughs / a friend at the stone bench | Hachiko's square | `seats.js` | 27 | staging: a rice ball; clip: eat |
| 11 | A bento van's window goes up / sit where the queue starts / the queue forms behind him / the seller serves him first | the square's edge | `cars.js` | 31 | model: a van's hatch |
| 12 | A crow has the rice ball he wanted / bark / it drops it on a businessman's shoe / the man eats elsewhere tomorrow | the square | 1 | 34 | model: crow |
| 13 | Rie arrives for her shift, asleep / walk her to the door / *You're early too* / she knows him by five | Center Gai's mouth | `locals.js` | 18 | ready |

### 15:00, and 17:00: the stretch

| # | Event | Where | Reuses | Feeds | Cost |
|---|---|---|---|---|---|
| 14 | A balloon's string along the ground / take it / a child holds out a hand / the child waves from the last train | the square | the signal | 39 | model: a child |
| 15 **17** | Seven pigeons round an old man's shoes / run through, bark, or sit / they go up; he speaks to the dog as to a colleague / Ippon walks behind the dog | Mr Kuze, [366, -1058] | `locals.js` | 28, 40 | ready |
| 16 **17** | A queue to photograph the bronze, and he is beside it / sit / heads turn: bronze, dog, bronze / his picture is on somebody's phone | Hachiko, [374.8, -1046.5] | `crowd.enlist`, Photo | 36, 40 | ready |
| 17 **17** | A song that stops at the same line every time / bark or sit there / Haru puts the bark in the song / the song has a dog in it | Haru, [392, -1034] | `locals.js` | 33 | ready |
| 18 **17** | Fried chicken, on the air / sit and look, or take / one flat word, then half of it / a dish by the machines | Rie, [363.6, -971.6] | `locals.js` | 31 | ready; better with clip: eat |
| 19 **17** | A girl filming an empty corner / walk into the picture / a shriek, then she sends it / Osaka answers | Saki, [334, -1008] | `locals.js` | 32 | ready |
| 20 **17** | A basket of tissue packets / take one / three steps of chase; then a stranger takes it from his mouth and bows / she sends him out with another | the tissue hander, [362.5, -984] | `regulars.js` | 26 | ready |
| 21 **17** | A shop's board in his way / knock it over / the shop comes out, stands it up, looks round / they come out when he only walks past | Center Gai's mouth, [338.7, -982.9] | `loose.js` | 30 | ready: needs a dog's body as pusher |
| 22 **17** | A train pass falls from a pocket / take it, or run with it / its owner pats every pocket, looks down / it hangs on a cord round their neck tonight | near him | `happen.js` `drop` | 35 | ready |
| 23 **17** | A can rolls by in the wind / chase it / it goes under a foot; a stranger kicks it back / they have a game | near him | `loose.js` | 30 | ready |
| 24 **17** | The calico on her way to the warm machines / stand still, or run / she sits down and washes, or is on the other side of a fence / she lets him sit nearer | near him, toward Center Gai | `stray.js` | 28 | ready |
| 25 **17** | An old white glove on the clasp of a bag / take it / she steps off the kerb / the glove has the scent of two people on it | the old woman, [359.4, -983] | the story's cast | 40 | ready; decided by the owner |
| 26 | He has been handed tissues all day / a man with hay fever / takes the packet, bows / the man bows whenever he sees him | the crossing | 20 | 40 | ready |
| 27 **17** | A man with flowers saying one sentence to nobody / sit in front of him / he says it to the dog / he gets it right | the man who waits, [384, -1033], 17:30 | `regulars.js` | 29 | ready |

### 19:00, rain

| # | Event | Where | Reuses | Feeds | Cost |
|---|---|---|---|---|---|
| 28 | One dry place, and the calico has it / sit down a metre off / she moves over / they keep the place together | the station's eaves, [415, -1036] | `stray.js`, `weather.js` | 38 | staging |
| 29 | She comes out of the station / sit, look / the man forgets the sentence; she reads it from the dog's face / two people who say hello to him by a name | the square | `regulars.js` `comes` | 37 | ready |
| 30 | He is soaked, and six umbrellas wait for the light / shake / six people dance / one of them holds an umbrella over him | the south kerb | `weather.js` | 40 | clip: shake |
| 31 | A dish by the drink machines, rain in it / eat, or leave it for the calico / the shop's door slides and nobody comes out / it is filled again at ten | the machines, [286, -938] | `konbini.js` | 38 | staging: a dish |
| 32 | Saki's phone lights up / lean on her / she reads Osaka's answer aloud to him / she goes home by an earlier train | Saki's dry corner, [348.5, -981.5] | `locals.js` | 39 | ready |

### 22:00

| # | Event | Where | Reuses | Feeds | Cost |
|---|---|---|---|---|---|
| 33 | Haru plays the song through / bark where it goes / the ring of people laughs and claps / it has an ending | Haru | `happen.js` `crowd` | 40 | ready |
| 34 | A paper lantern's light, steam at a door / sit in it / the cook puts a bowl of water out without a word / a door to pass at midnight | the ramen shop | `ramen.js` | 38 | staging: steam, a cook at the door |
| 35 | The salaryman on the step tells him everything / stay / he takes off his tie, tells him the good part / he makes his train | [380, -1030] | `regulars.js` `last` | 39 | ready |
| 36 | A big screen shows a dog on the crossing / look up / so does everyone; then they look down / the whole crossing knows him | the Scramble | `voice.js` | 40 | staging: a picture on a screen |
| 37 | The two who met come back arm in arm / follow / they argue over what he is called / he has two names | the square | `crowd.enlist` | 40 | ready |

### The last train

| # | Event | Where | Reuses | Feeds | Cost |
|---|---|---|---|---|---|
| 38 | The street goes quiet; the calico walks a way with him / walk / nobody / she goes left, he goes to the gate | Center Gai to the square | `stray.js` | 40 | ready |
| 39 | Those of the day go home past him / sit / each has their own word or gesture for him, by what he did / the square is empty | the gate, [404, -1031] | every person above | 40 | staging |
| 40 | The last train's doors / wait / see below / the pictures | the gate | `trains.js` | - | staging |

Everything he carries, bites or eats is drawn better with a jaw (*rig*), and every kindness with a hand coming down to
him: one *clip*, a person crouching to pet, would serve more of these events than any other single thing.

**What the day would cost, counted from the table.** Of the forty: 23 are marked ready, the twelve of the stretch among
them; 12 need staging (one of those a clip too), 4 need a model and 1 a clip. By hour, ready of all: 5:00 none of five,
8:00 three of four, 12:00 one of four, 15:00 to 17:40 thirteen of fourteen, 19:00 two of five, 22:00 three of five, the
last train one of three. So the evening exists and the morning does not.

## Two ways to end it

**One: somebody gets off.** All day one faint scent has stood in the air at the gate and led nowhere, the only trail with
nobody at its end. The last train's doors open, the scent has a person in it, a cleaner from the night line with a lead
in their coat pocket, and he is up before they are through the gate. The bronze dog waited nearly ten years for someone
who did not come; tonight, one did. Then the pictures.

**Two: nobody gets off.** The doors open and close. One by one the people of the day, who had gone past, come back and
stand with him, and he walks home beside Mr Kuze, who shortens his step. Then the pictures.

**The first.** The second is kinder to the eight and sadder than it means to be: a dog nobody came for. The first uses the
one thing every visitor knows about this square and gives it the other ending, and it is paid for all day by a smell.

## The stretch

17:00 to 17:40 on the street's clock in five minutes of play, so that the sun goes down (17:13) while he is there and the
man with the flowers comes at 17:30. The twelve marked **17**, and their echoes.

### The director

`web/game/dogday.js` with `web/data/shibuya/dogday.json`. An event is data: where and when, what it is noticed by, what he can do
about it and how each of those goes, the lines, and the echo each ending leaves. Another ending, or another line, is a
change to the data.

- **The next event** is the one nearest his way, not of the person just met; what belongs to an hour comes before what can wait;
  what can be staged anywhere is kept for where there is nothing else.
- **Walked away from**, an event he had not yet done anything about waits as it is, and goes on from there if he comes back.
- **Tempo.** The breath after an ending is the time left shared among the beats left where he is, so that a dog who
  does everything at once does not come to an empty street.
- **Somebody notices him.** Sixteen people of the crowd look round at him, once each; most take his picture. They fill the
  silences between events. Without them twelve events do not fill five minutes.

### The stage

`web/game/dogstage.js` turns a beat into someone doing something. Whoever is there already plays it (`locals.js`, `regulars.js`,
`stray.js`, `loose.js`); everyone else is one of the crowd already walking there, stopped where they are and let go again.
Two figures are made: the old woman, and the man across the road. Added to other scripts for it, a line or a few each:
`locals.js` `birdsUp` and `look`, `loose.js` `toss`, `stray.js` `pass`.

### How it is checked

`tools/dogday_unit.js` (static `dogday`, four counterexamples): eighty days of five minutes by a dog who wanders, one who goes by
greed, one who lies still and one who never stops. It fails on fifteen seconds without anything new he could notice, on
three things at once, on anything played twice, and on fewer than three things within fifteen metres of him. A trail of scent
that passes there counts as one of the three. He walks straight between places: walls are not in it.

`tools/dogday_play.js` plays it in the page, the dog driven as a player drives him (`web/game/dog.js`), and counts the beats nobody was
there to play and the words that were not on the picture. It is run by hand (`tools/unrun.json`): the day is behind its switch.

### How it is joined

`web/game/dogwire.js`, called by `game.js` beside the dog's own `begin()`: under `?dog=1` the walk has not run, so what it would have
made of the street (its regulars, its loose things) is made there for him. The stretch keeps its own clock: 40 minutes of the
street in 300 seconds, on 10 October 2025. After it the street goes on and nothing more is called.

### The road

A dog may be anywhere on the crossing when the light turns, and nobody jokes about traffic by danger. A driver's rule for a person
(`actors.js` `passPerson`) takes one more thing of the person asked about, `room` (3 m for him, nothing for anyone else): he is
seen from 45 m, slowed for by how far off he is and how fast he comes, stopped for three metres short of where he is and will
be in a second and a half, and waited on for as long as he stays, whatever the light. A car near him may crawl by at a walk. One
who has waited a while says something, four times in a day at the most. `tools/dog_road.js` (target `ride1`) runs him out into the
cars' green again and again, stands him a minute in front of one, and fails on a car faster than a walk within 2.5 m of him, on
braking over 4.5 m/s², and on one that turns round or goes on.

### The smells drawn

`web/game/dogscent.js`: while he has his nose down the street's colour draws back, and the nearest five people or dishes stand in
the air as short threads near the ground, drifting towards whoever left them; over somebody who is there they go up. The day's
trails stay when the five minutes are over.

### As played, 22 December 2026

On a session's machine, WebGL in software, each the whole five minutes by a hand that goes by greed:

| | Longest silence | Beats | With nobody to play them | Events begun | Words on the picture | People held at once |
|---|---|---|---|---|---|---|
| 1440x900, high | 10.0 s | 51 | 0 | 11 of 12 (not the chicken) | 22 of 22 | 4 |
| 390x844, low | 11.0 s | 52 | 0 | 10 of 12 (not the pigeons, the statue) | 23 of 23 | 5 |

![Desktop: the bronze, Saki, the tissue hander, Haru](images/dog_day_desk.jpg)
![Phone: the man who waits](images/dog_day_phone.jpg)

**Not yet:** the pictures people take of him are noted (who, from where, when) and not
kept as pictures. The man who waits carries no flowers. A frame's cost on a phone is under "For the next hand"; nothing
was measured on a real phone or a real GPU.

## For the next hand (22 December 2026)

The work stopped here on the owner's word: the dog's camera and smoothness come first (branch `claude/who-with-whom`). This branch
is `claude/dog-day`; it has that branch in it up to 7763d97e, and what came after is to be merged before anything else.

### The beats and their timing

Written from `web/data/shibuya/dogday.json`, which is the source. The five minutes are 300 s of play over 40 street minutes, so a
street minute is 7.5 s. Every event is shown at 0 s, tries again at 8 s and ends by itself at 16 s (`other`); once he has done
something, the seconds below count from there. Standing by it for 2.5 s is `stay` (5 s where there is something to take), and
taking it after that still counts. After an ending: 4 s at the least, 8 s after a big one; after 11 s of silence an echo or somebody
noticing him is brought on.

| Event | Who and where | Street hour | Noticed by; how near to act | What he does | Its beats |
|---|---|---|---|---|---|
| pigeons | kuze, [366, -1058] | 17:00 to 17:40 | sight, 4.5 m | bark/dash → up; stay → sat | up: 0.4 s pigeons.up, 4 s kuze.bow, 11 s pigeons.back (echo from 45 s after); sat: 0.8 s kuze.crumb, 7 s pigeons.round, 13 s a word (echo from 45 s after); other: 0 s a word (echo from 60 s after) |
| statue | visitors, [374.8, -1046.5] | 17:00 to 17:40 | sight, 6 m | sit/stay → same; bark → spoke | same: 0.8 s visitors.turn, 6 s visitors.photo, 13 s visitors.bow (echo from 50 s after); spoke: 0.4 s visitors.jump, 6 s visitors.photo, 12 s a word (echo from 50 s after); other: 0 s visitors.photo_tail (echo from 60 s after) |
| song | haru, [392, -1034] | 17:00 to 17:40 | sound, 7 m | bark → bark; sit/stay → sat | bark: 0.5 s haru.laugh, 3 s a word, 11 s haru.line_dog (echo from 50 s after); sat: 1 s a word, 8 s haru.line_soft, 14 s haru.nod (echo from 50 s after); other: 0 s haru.line (echo from 60 s after) |
| chicken | rie, [363.6, -971.6] | 17:00 to 17:09 | smell, 3.5 m | take → took; sit/stay → asked; bark → told | took: 0.4 s rie.hand, 6 s a word, 12 s rie.empty_bag (echo from 70 s after); asked: 2 s rie.not_looking, 7 s rie.half, 14 s a word (echo from 70 s after); told: 0.6 s a word, 8 s rie.half (echo from 70 s after); other: 0 s rie.eats (echo from 70 s after) |
| film | saki, [334, -1008] | 17:00 to 17:40 | sound, 5 m | come/sit/stay → in; bark → loud | in: 0.5 s saki.shriek, 5 s saki.photo, 12 s saki.send (echo from 45 s after); loud: 0.4 s saki.shriek, 6 s a word, 12 s saki.send (echo from 45 s after); other: 0 s saki.lower (echo from 55 s after) |
| tissue | tissue, [362.5, -984] | 17:00 to 17:40 | sight, 3.5 m | take → took; bark/sit/stay → asked | took: 0.4 s tissue.chase, 6 s tissue.laugh, 12 s stranger.takes_tissue (echo from 40 s after); asked: 1 s tissue.holds_out, 8 s tissue.laugh (echo from 40 s after); other: 0 s tissue.picks_up (echo from 60 s after) |
| board | shop, [338.7, -982.9] | 17:00 to 17:40 | sound, 2.5 m | knock/dash → fell; bark → barked | fell: 0.2 s board.fall, 4.5 s shop.out, 12 s shop.rights (echo from 40 s after); barked: 1.5 s shop.out, 8 s shop.in (echo from 40 s after); other: 0 s shop.sweeps (echo from 60 s after) |
| pass | passer, near him | 17:00 to 17:40 | sound, 3 m | take → took; bark → called; sit → sat | took: 0.6 s passer.sees, 6 s passer.kneeless_hand, 13 s passer.takes (echo from 45 s after); called: 0.6 s passer.turns, 5 s passer.takes (echo from 45 s after); sat: 1 s passer.turns, 6 s passer.takes (echo from 45 s after); other: 0 s passer.takes (echo from 60 s after) |
| can | student, near him | 17:00 to 17:40 | sound, 2.5 m | dash/knock → chased; take → kept; bark → barked | chased: 1 s can.under_shoe, 5 s student.kick, 12 s can.bin (echo from 40 s after); kept: 0.8 s student.hand, 7 s student.laugh, 13 s can.bin (echo from 40 s after); barked: 1 s student.kick, 8 s can.bin (echo from 40 s after); other: 0 s can.stops (echo from 60 s after) |
| calico | calico, near him | 17:00 to 17:40 | smell, 7 m | stay/sit → still; dash/bark → ran | still: 1 s calico.sits, 7 s calico.washes, 14 s calico.passes_close (echo from 45 s after); ran: 0.3 s calico.up, 6 s calico.looks_down, 13 s calico.goes (echo from 45 s after); other: 0 s calico.goes (echo from 60 s after) |
| glove | sumiko, [359.4, -983] | 17:10 to 17:26 | smell, 4 m | take → took; sit/stay → sat; bark → told | took: 0.6 s sumiko.steps_off, 6 s sumiko.hand, 13 s sumiko.back (echo from 50 s after); sat: 2 s sumiko.looks, 9 s sumiko.lets_smell (echo from 50 s after); told: 0.8 s sumiko.looks, 8 s sumiko.east (echo from 50 s after); other: 0 s sumiko.east (echo from 60 s after) |
| sentence | waits, [384, -1033] | 17:30 to 17:40 | sound, 4 m | sit/stay/come → heard; bark → barked | heard: 1 s waits.stops, 5 s waits.says, 12 s waits.breath (echo from 600 s after); barked: 0.4 s waits.stops, 7 s waits.says (echo from 600 s after); other: 0 s waits.says (echo from 600 s after) |

### What the dog's branch asks of the day now

Told by that branch at 9174020d, and not merged, read or tried here. The stage was written for the lens and the town before it.

- **Begin later.** Nothing of the day before `dogPlay.intro` reaches 4.6 s (the loader stands until `dogPlay.ready()`, then an opening
  of 4.6 s). `dogwire.js` `tick` opens the day as soon as its data is in: that is to wait.
- **Have it in before.** What the first minute needs is to be fetched and warmed inside `ready()`: the old woman
  (`R_Female_Adult_09_f011_grey_handbag`), the man (`R_Male_Adult_03_m008_grey`), `web/assets/animals/calico.glb`, Haru, Rie, Mr Kuze
  (with his pigeons) and Saki, Haru's kit (`locals.js`), and the things for a mouth (`dogstage.js` `MAKE`, not seen until a few
  frames after they are made).
- **Stage beyond him or beside him.** Whoever is between the lens and him, or within 1.5 m of the lens, dissolves, and the crowd keeps
  off that line and out of a patch round him. `near` and `lend` in `dogstage.js` take anybody from 3.5 to 15 m on any side.
- **Almost no room to draw in.** 1.09 M triangles a frame at the mean and 1.19 M at the most, of 1.2 M, on a 1440x900 page
  (`TIER=medium tools/dog_cost.js`; `tools/dog_seen.js` for whether he is seen). 280 people within 110 m: what `lend` finds near him
  is to be counted again.

### State of each thing

| Thing | State | Where |
|---|---|---|
| Cars stopping 3 m from him | Written and played: over runs with three seeds no car faster than a walk (1.3 m/s) within 2.5 m, no braking over 4.5 m/s², and one car waited 54 s of a minute without turning or going on. The counterexample failed as it should when last run whole; two earlier runs of it ended at once with an error that was not traced. **The drivers' rule belongs to `claude/yielding-core`**: it is to take `passWary` in `actors.js` over or replace it. What the day asks of it is `room` (3 m), his velocity, no clock that lets a waiting car go, and `c.q` for those behind | `actors.js` `passWary`, `game.js` `blockers`, `tools/dog_road.js` in `ride1` |
| The smells | Drawn, and seen in stills on the crossing on a desktop. Not looked at since the threads were made softer, nor on a phone | `dogscent.js` |
| What he can take | Nothing offered was ever drawn before b7fd57fd. The chicken's bag has been seen by Rie since; the glove, the pass and the tissues have not been looked at in a still | `dogstage.js` `MAKE` |
| The board | Seen lying on the paving. Lies away from a wall | `loose.js` `tip` |
| The old man | Seen across the road, taking a step. That he reaches the kerb and puts a foot over it was written after that still | `dogstage.js` `sumiko.steps_off` |
| Somebody crouching to him | The dog's side; `bus.busy` asks it to send nobody while an event is on, and that branch had not read it yet | `dogbus.js` |
| Drivers' words | Written, never seen or heard | `dogstage.js` `drivers` |
| The pictures people take of him | Noted (who, from where, when), not kept as pictures | `dogstage.js` `pictures` |
| The man who waits | Carries no flowers | |
| Anything heard | Not listened to by anybody | |

**A phone's budgets.** A frame counted in the dog's page at 390x844 on the low tier, the second heaviest, beside what the story's heaviest
beat is allowed (`COUNT=1 tools/dogday_play.js`): draws 482 of 618, triangles 1.16 M of 1.346 M, passes 9 of 10, textures 151 MB
of 186, all held 231 MB of 279 (twenty frames over the five minutes; one frame, at 9 s, had 1.51 M triangles). **Pixels shaded: 5.48
canvases of 3.47, over by more than half** (six frames of the first 70 s). Why is not traced; it is as high with his nose up as
down, so it is not the smells. To be found before a phone is given this.

**The dark stills.** The exposure is worked out from the sun's height alone (`world.js`) and the grade from the hour, with nothing
that adapts from frame to frame, so few drawn frames do not make a still darker: by the code it is the hour. A still of the walk
from the same place at the same minute was meant to settle it and was not got: two tries ran out of time.

**Played on what.** The last whole five minutes on a phone's page passed at b01bf7b2; the last on a desktop at 5acfa64e, before the
cars, the smells and the petting. At dde221e2 a phone's first 70 s played, and a desktop's play was stopped unfinished after some ten
minutes. The walk's own browser checks (`tools/check.sh`) have not been run on what this changes in `actors.js`, `loose.js`,
`locals.js`, `stray.js` and `game.js`.

**Ways to look.** `KEEP=1` and `PAGE=1` of `tools/dogday_play.js` keep a page open and play in it again; `DO=glove:take` plays one
event. A change to `dogday.js`, `dogstage.js` or `dogscent.js` is taken up by the next play, any other needs the page again. A thing
first shown needs a few drawn frames before it is in a still.
