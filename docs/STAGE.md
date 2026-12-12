# From the street to the stage

A small arc on the walk, never in the story's episodes: you busk by Hachiko or on the Scramble's corner, a clip of the
set brings followers night by night, and when enough people follow you a live house in a basement off Center Gai
gives you its open slot for three songs. Afterwards the crossing's big screens play your clip one evening.

Why it is this small: an idol agency's management game (contracts, rivals, training stats, a schedule of weeks) would
be a second game, louder than this one, with no place on one map in one evening. The way from a pavement to a
basement stage is a real Shibuya story, it fits in a few evenings of the walk, and every step of it happens on the
streets the walk already has.

- `web/game/perform.js` (`OEPerform`): what the three performing places share. It holds the rhythm lane and its
  judging, the copy of your figure and its reaches, the instruments, the dance, and the followers.
- `web/game/busk.js` (`OEBusk`): the busk, at two pitches on the street.
- `web/game/livehouse.js` (`OELive`): LIVE HOUSE HOTARU B1, a door on the street and a room of its own behind it, as
  the karaoke box is (docs/PASTIMES.md).
- `web/assets/stage/songs.json`: four songs written for this game, each with Japanese words and a line in the page's
  language under each (`dyn.stage.song.*`).
- The connections: `music.js` (`band`, `part`, `duo`, `applause`; the `pluck` and `clap` voices), `feed.js` (a clip
  post), `voice.js` (the `stage` page on the big screens, and the news `busk` and `live`), `audio.js` (`toy('clap')`),
  `karaoke.js` (now uses the shared lane), and `pastimes.js`, which creates both, offers them and hands them the bar,
  the keys and the camera.

## The busk

- **Where.** There are two pitches. Buskers stand on these pavements in photographs of them.
  - Beside Haru's pitch (`locals.js`), across the station plaza from the dog.
  - On the corner of Center Gai's mouth, facing the crossing.
  - Each is the nearest open paving to its point that also has 2.5 m of paving in front for the case and the
    listeners (`findPitches`, the same `walkable` test as `happen.js`).
- **When.** On foot, from 16:30 to 23:40. Never in the rain: an amp and a guitar do not go out in it.
- **Never in the way.** The busk is offered only on the pitch itself (2.2 m), and after every other offer the walk has
  there (a pass dropped at your feet, someone to talk to, a car, a stamp stand): only a passer-by's hello comes after it.
  On this branch's runs a pass dropped by the corner pitch was not picked up because the busk took the press; this is
  why. `tools/locals_play.js` plays that pass.
  - Busking at Hachiko is not permitted. The police move performers on as an obstruction under the Road Traffic Act
    (Japan Times, 2002). Tokyo's Heaven Artist licence covers only designated parks and facilities.
  - So a set is short: three songs at most, then "better to stop before the koban notices".
- **What you play.** A guitar, a stage piano on its stand, or your voice alone. Each gives the song its own
  arrangement (`music.js` `band`):
  - the guitar is strummed down on the beat and up on the off-beat, with a picked bass note on one and three;
  - the piano plays two hands of felt piano and soft keys;
  - the voice alone sings over a hum, with fingers snapped on two and four.
- **The figure.** It is a copy of the one you walk as. The guitar is slung across the body, the left hand on the neck
  moving with the chords, the right hand strumming at the sound hole. The hands are on the keys, or one is on the mic
  and the other out to the street at a line's end.
  - The pose is restored to the copy's own every frame before anything is laid over it (AGENTS.md).
  - The copy follows yours: when your model is swapped (the walk can begin on a stand-in, with no bones, while your model
    comes in, and on a slow machine a busk once began on it, the guitar left on the ground), the busk and the live house
    copy you again. Till yours is in, the stand-in cannot hold the guitar, and it stands against the amp instead of
    lying where it was set down. `tools/stage_play.js` waits for your own model as a player would, checks the guitar against
    the amp if it met the stand-in, swaps you at the pitch and asks for the guitar still in your hands.
  - The walk's own figure is hidden while you play (`pastimes.js` camera `me: false`).
- **The street answers.**
  - Two passers-by stop at the first song. One more stops for each line mostly sung, up to seven (four on a phone).
  - They are the crowd's own walkers, lent with `crowd.enlist` as `happen.js` lends them to Haru. Each comes from the
    stream going past, 5 to 10 m off and out of sight where anywhere is, along a clear line, so that they arrive within
    a few seconds of the line that brought them.
  - One in three holds a phone up to film, one in three takes a photo.
  - At a song's end they clap. A few throw a coin (10, 50, 100 or, rarely, 500 yen), which arcs into the case.
  - When you pack up, the coins go into the purse as cash (`purse.js` `earn`).
- **Haru** comes in on your second song if he is out at his pitch beside yours. His guitar is picked in eighths under
  your strum (`music.js` `duo`), he says so (`dyn.locals.haru.bark.join`), and the clip reaches further.
- **The shots.** The camera cuts on each two-bar line: the street's view of you, over your shoulder to the listeners
  and the street behind them, low on the hands, wide, and from the side.

## You play the song

The design rules are learned from the most admired music and rhythm games and from the frontier of browser rhythm
work (research of 6 December 2026, sources below). Nothing is copied from any of them.

- **One clock: the audio's.** The song's time is read from the context (`ctx.currentTime` less the buffer's start)
  where it plays on the audio thread, or from the tune's media element on a phone. It is advanced by frames between
  readings and corrected when it drifts by more than 40 ms (the "conductor" pattern; "A Tale of Two Clocks").
- **A press keeps its own time.** It is timed by the event's own stamp (`event.timeStamp`, the page's clock), mapped
  back from when the frame read it, not by the frame (`perform.js` `pressAt`). The stamp is believed back a full second
  (`MAX_AGO`). A key's stamp and a touch's are both the moment the press was made, even when the page is busy: measured
  with the page held 700 ms. It was first capped at a quarter second, so a press made during a hitch (a shader compiled,
  a model coming in) was judged late and lost; the runner's phone sang 5 of 13 presses. Karaoke judged at the last
  frame's song time with no stamp at all, and now uses `pressAt` too. `tools/stage_play.js` presses a note while the page
  is held for 1.1 s and wants it sung (counterexample `ride5.held_press`).
- **The lane learns your lean.** Each press moves a running offset by a little of its error, never past 90 ms
  (`learn`). This is a calibration with no screen to sit through. The usual practice is a tap test with a slider.
- **Generous windows, no misses.** A press within 160 ms is sung brightly and within 320 ms softly. A gentle game
  usually uses about ±70 ms for "great" and ±140 ms for "good". These are wider because nothing here punishes:
  - a note let go is let go;
  - nothing stops the song;
  - the crowd grows with what is sung but never leaves for what is not.
- **You play the song.** On a desktop the song is two buffers on the audio thread: the backing, and the tune alone in
  the same room (`music.js` `part`).
  - Each note sung opens your voice over the backing. It falls back under the backing when you stop singing.
  - This makes each press part of the music rather than a sound on top of it. Games that let a hit unmute a stem make
    the player feel they are playing the song.
  - A phone plays the song as one tune, with the guide voice in it, because a phone's music is a media element by
    itself (docs/SOUND.md).
- **Feedback in layers.** Each hit has several answers:
  - the ring blooms (gold when bright, pink when soft);
  - the mark turns gold;
  - the voice opens;
  - the lights pulse on the beat;
  - the listeners and the light sticks rise with the songs.
- **One button, anywhere.** E, Space, Enter, J or F on a desktop. On a phone, a tap anywhere on the frame.
- **No cue carried by colour alone** (Xbox Accessibility Guideline 103). Each mark has its place on the lane and the
  ring, the light-stick colour is cosmetic, and every cue is shape, place and sound as well.
- **Shared with the karaoke box.** `karaoke.js` uses the same lane and judge, with the same constants and the same
  markup (`gk-lane`, `gk-ring`, `gk-marks`), so its checks see no difference.

## Followers

`perform.js` `book()` keeps them in `localStorage` (`bh.stage.v1`), for this viewer only. Growth is Bass's diffusion,
taken a night at a time: (p + q·F/M)(M − F).

- **p, the reach.** Each clip has a reach set by the set: (30 + 14 per peak listener + 60 × the share sung) × 1.2 at
  night × 1.3 with Haru × ½ for each set already played that evening.
  - Half of a clip's reach comes that evening, as the minutes go by.
  - A further 30 % comes the next night and 20 % the night after.
- **q, word of mouth.** q = 0.32 of F/M × (M − F) each new night.
- **M, the ceiling.** 1,200 before the live and 5,000 after it.
- **What it gives.** A slow start, a take-off and a levelling, instead of a grind.
  - A good busk of two songs before a few people takes about four nights to reach the invitation at **300**.
  - Two busks on two evenings take three nights.
- **What a night is.** A night is the walk's date, which runs on until four in the morning. It moves on when the
  clock does: through the evening, or by a night's sleep in the flat (`home.js`).
  - The new night's growth is told in a toast ("Overnight: N more people follow you").
- **The clip** is posted to the phone's feed with a play mark over its still, and the city comments (`feed.js` pools
  `busk`, `live`). The channel's news says so (`voice.js` `busk`, `live`).

## The live house

- **The place.** A basement stair on a lane off Center Gai: the south front of a five-storey block behind the
  street's south-west side, 53 m up from the capsule shop's corner (`places.json` `live`). The first place tried, the
  north-east front of 高木ビルディング, faced a solid as the walking grid has it; the harness's door check found it.
  - Over the door is a lightbox: ホタル B1, the firefly, in its green. The name is invented.
  - Beside the door stands an A-frame board with tonight's bill: four acts, one of them the open slot. Your name goes
    on it when you are invited.
  - Tokyo has about 300 live houses. The small ones hold 100 to 300 people, and many are below the street.
- **The gate.** Until you are invited, the door's offer is to ask about the open slot. The man at the door says how
  many followers are still needed.
  - Small venues often make a band sell a quota of tickets (*noruma*). Here the open slot is given for a following
    instead, and the door's share is paid to you (¥2,000 and ¥30 a head).
- **The room.** It is a scene of its own, drawn in the street's place, as the karaoke box's is.
  - Black walls and ceiling, a stage 60 cm high with its spike mark, monitors at the lip, amp stacks, and a curtain
    with the venue's name lit over it.
  - A truss of six moving heads, whose beams are drawn as light in the haze (additive cones). Only three lights are
    added: a front wash on you, a back light in the song's colour, and a wash over the room.
  - The PA's booth is at the back. As at a small idol live, the music is a backing track and you sing over it with a
    headset mic, so both hands are free to dance.
- **The room's people.** 110 of them (70 on a phone), standing close and backlit, as people look from a stage.
  - Each has a body and an arm raised with a light stick, instanced, with the stick's glow as a point.
  - They swing on the beat. The keen ones raise their sticks first, and all of them do by the last song.
  - The sticks are in your colour: at your first live you choose sky blue, pink, lemon or mint, and the room takes it
    up. An idol's colour (*oshi-iro*) is waved by fans on penlights; one in six waves white.
- **The set.** Three songs: ネオンの海, 待ち合わせ and 地下の星 (`songs.json` `set`). They are played on the same lane, as
  the band arrangement with a guitar under the keys and the room's applause rendered at each song's end.
- **The dance** is laid over the stood pose on the song's beat. It is a few moves of eight counts (`perform.js`
  `MOVES`), each landing on the beat and easing between beats, with the knees dipping on each beat:
  - a step-touch with claps;
  - a point up to the room, one hand and then the other, then both overhead;
  - the hands to a heart and then thrown open;
  - both arms overhead, swayed as the sticks are;
  - a bow at the end.
- **The shots** cut on the bar lines, never mid-beat:
  - from the back over the room's sticks;
  - close on you;
  - from behind you over the stage to the room, the shot of the night;
  - from the side, and wide.
  - The back light changes colour every two bars. The beams pulse on the beat.
- **Afterwards.** You get followers (0.8 per person in the room, plus 260 × the share sung), the door's share, and a
  clip on the feed.
  - The crossing's channel shows the clip in the evenings, three times, every third turn of its programme (`voice.js`
    `stage`).

## Research, and what was adopted

Searched on 6 December 2026. Learned from in design only. No code, art or music was taken from any of them.

| Work | What was learned | Licence |
|---|---|---|
| "A Tale of Two Clocks" (web.dev) | Read the time from the audio clock and schedule ahead of it. | Article |
| Godot docs, "Sync the gameplay with audio" | The song's clock as a conductor that never runs backwards. | CC BY 3.0 |
| MDN `outputLatency`, `getOutputTimestamp`; WebKit bugs 232728 and 264247 | `getOutputTimestamp` gives a wrong `contextTime` on iOS 15.1 and later, so it is not used here. Latency is learned from the presses instead. | Documentation |
| Rhythm Quest devlog 10 | Calibrate audio and video apart. Do not pre-schedule visual effects. | Article |
| Bemuse | Its published timing windows, wider for beginners. | AGPL-3.0: design only, no code |
| Tone.js | `Transport` and `Draw`: visuals drawn at the audio's time. | MIT |
| osu! (lazer) | Hit windows by difficulty. | Code MIT, assets separate |
| A Haxe rhythm game's HTML5 build | A song position taken from the music's time; a safe zone of 166 ms. | Apache-2.0 code |
| StepMania | Judgement windows scaled by a multiplier. | MIT |
| Accessibility settings of rhythm action games; Xbox Accessibility Guideline 103 | One-button play, assist modes, no cue by colour alone. | Documentation |
| three.js `AnimationUtils.makeClipAdditive` | Additive poses over a base clip. This game's dance is absolute reaches laid over a restored pose instead, as AGENTS.md asks. | MIT |
| Microsoft Rocketbox | The figures and their clips. It has no dance clip, so the dance is authored here. | MIT |
| Bass diffusion model | The followers' growth. | Model |
| Sources on penlight culture, live houses and *noruma*, and Shibuya busking | The room's colour, its size, the open slot, a busk's length. | Articles |

Sources: web.dev/articles/audio-scheduling; web.dev/articles/audio-output-latency; developer.mozilla.org (outputLatency,
getOutputTimestamp); bugs.webkit.org 232728, 264247; docs.godotengine.org "Sync the gameplay with audio and music";
rhythmquestgame.com/devlog/10.html; bemuse.ninja docs "Scoring and judgment"; github.com/Tonejs/Tone.js;
osu.ppy.sh/wiki "Overall difficulty"; learn.microsoft.com Xbox Accessibility Guideline 103; github.com/microsoft/
Microsoft-Rocketbox; en.wikipedia.org "Bass diffusion model", "Live house"; japantimes.co.jp 2002-02-10 "The street
beat goes on"; artscouncil-tokyo.jp (Heaven Artist).

## Checks

- `tools/stage_play.js` plays the whole arc on a desktop by the keys and on a phone by touch (check.sh target
  `ride5`):
  - a busk of two songs at Haru's pitch, with the guitar in the figure's hands;
  - the followers, night by night, up to the invitation;
  - the live house's door, on the ground and on its building's front as walked and as drawn;
  - the three songs, the figure dancing, the room's sticks, the bow;
  - the walk handed back;
  - the clip on the big screen.
  - `STILLS=1` takes stills of each beat.
- `tools/walk_play.js` has a beat at the pitch by Haru's:
  - in the rain, no busk is offered;
  - in the evening when it is dry, a busk is set up and begun, someone comes to listen, and the walk is handed back;
  - the live house's door offers.
- `tools/sitdown_play.js` still plays the karaoke box, which now uses the shared lane.
- `tools/page_probe.js` keeps one page open on the walk and runs each script put in its folder, for looking into a
  fault step by step without loading the map again (five minutes a load on a session's machine).

## Not done here

- A tap test for latency, on top of the learned lean, for a player whose device has a long output latency (Bluetooth).
- Calls from the room (コール) between lines, and an encore, would make the live louder. They are left out until the
  owner hears the set.
- Not heard on a real phone: the busk's tune and the live's tune on iOS. They are a media element's, as the karaoke
  box's song is.

- **A harness taps the prompt's action.** The ride5 phone check failed on main's runners one run in a few: the prompt's
  bar (`#g-prompt`) held hail-a-taxi or the bicycle's button (`#gp-alt`) beside the busk's (`#gp-main`) as the street
  passed, and a tap at the bar's middle landed on whichever stood there. Seven harnesses tapped the bar so; all now tap
  `#gp-main`, held by static `prompt_tap` (`tools/prompt_tap_check.py`, counterexample `static.prompt_tap`).
- **The street speaks unbidden.** Haru at his pitch, or a passer-by asking the way (`locals.js`, `happen.js`), can open a
  talk as you reach the pitch. The action's prompt waits while a talk is up, which is right: a player hears it out and then
  plays. The phone's prompt was found empty on main's runner with `dlg: true` for this reason. The harness now hears the
  talk out, says who spoke, and waits for the prompt.
- **The figure is posed in the drawn frame.** The busk and the live house pose your figure in the page's own frame
  (`frame(now)` in game.js, where `pastimes.update` runs), not in the step a harness calls (`__game.frame`: `simulate`
  and the camera only). A phone's page left untouched draws a frame only now and then (the frame cap, and the hold while
  nobody is looking), so the hands were once measured before the busk had posed the guitar even once: "the guitar is
  not in your figure's hands", about a metre off, the guitar still at your feet (ride5's phone on main). The busk and the
  live house now count their poses (`posed`), and `tools/stage_play.js` waits for two before each measurement of the
  figure (counterexample `ride5.unposed`).
