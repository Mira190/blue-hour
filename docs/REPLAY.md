# The walk's replay

A player who saw something on the walk (a crossing emptying under rain, a taxi swinging round them, the
helicopter lifting off SHIBUYA SKY) can play it again, direct it, and send it to someone as a short film. A game
travels when what happened in it can be shown; photo mode (`web/game/photo.js`) gave stills, this gives moving
pictures. The replay is the walk's only: a story episode has its own film system and is left alone (the record
never runs while an episode plays, `replay.js` `allowed`).

`web/game/replay.js` (the camera part, `contracts/parts.json`), its look in `web/game/replay.css`, its words under
`replay.*` and `dyn.replay.cam.*` in `web/i18n/{en,zh,ja}.json`. Open with **U** or the walk's **Replay** button.

## Research: how a browser keeps and replays a game, and makes a film of it

| Approach | What it keeps | Fits Blue Hour? | Licence |
|---|---|---|---|
| Input replay (lockstep: keep the inputs, run the simulation again) | the player's inputs and a seed | No: the crowd, the traffic and the signals draw `Math.random`, step by frame-dependent `dt` and skip people out of view (actors.js `inPic`); a re-run diverges in seconds | (a technique) |
| State snapshots at a fixed rate, interpolated (how engine replay systems record replicated actors: a stream of their state at intervals, mixed on playback) | each drawn thing's place and pose, a few times a second | **Adopted.** Independent of how the world was stepped; scrubbing and reverse are a lookup | (a technique) |
| DOM session replay (rrweb) | DOM mutations | No: the picture is a WebGL canvas | MIT |
| Pixels: a rolling video buffer (MediaRecorder always on) | encoded frames | No: an encoder running all through the walk costs a phone's GPU and battery and leaves nothing to direct; a camera cannot be moved after the fact | browser API |
| Film out: `MediaRecorder` on `canvas.captureStream()` | encoded frames while the replay plays in real time | **Adopted.** In every current browser; mp4 (H.264) in Safari and recent Chrome, WebM in Firefox; no library | browser API (W3C) |
| Film out: WebCodecs `VideoEncoder` with a muxer (Mediabunny; its predecessors mp4-muxer and webm-muxer, now deprecated in its favour) | encoded frames, frame-exact, faster or slower than real time | Not now: a dependency of some 100 KB for frame-exact timing that a real-time film does not need. The way to go if a film is to be rendered offline at a fixed rate | Mediabunny MPL-2.0; mp4-muxer and webm-muxer MIT |
| ffmpeg.wasm | anything | No: some 30 MB to a phone | MIT wrapper; the core LGPL/GPL by build |
| CCapture.js (time stepped by replacing the page's timers, frames to WebM/GIF) | frames at a fixed rate | No: replaces timers the whole page runs on | MIT |
| Web Share API Level 2 (`navigator.canShare({ files })`, `navigator.share`) | sharing the file to the phone's apps | **Adopted**, with a download link where it is missing (Firefox on a desktop, older desktops) | browser API (W3C Recommendation, 2023) |

Nothing was copied in; the design is our own. Sources: MDN's MediaRecorder `isTypeSupported` pages; Chromium's
intent to ship MP4 for MediaRecorder (H.264 and AAC); the Mediabunny README (MPL-2.0) and the mp4-muxer and
webm-muxer migration guides; web.dev "How to share files"; the W3C Web Share API.

## The record

Twelve samples a second, in a ring allocated once when the game is made (no garbage while you walk):

| | Desktop | Phone |
|---|---|---|
| Kept | 60 s | 30 s |
| People of the crowd per sample | 260 nearest within 80 m | 120 within 55 m |
| Cars of the traffic | 72 within 160 m | 40 within 110 m |
| The street's own people | 24 within 60 m | 12 |
| Memory (typed arrays) | 3.0 MB | 0.8 MB |

Each sample is a header of 48 floats (the record's own time, the world's `uTime`, the hour, your mode, your figure's
place and turn in the world, your pace and gait, the camera, your car and the helicopter as drawn) and 12 bytes for
each person and car: an index, a place in centimetres from you, a height, a heading, a pace, and flags (moving,
seated; brake and indicator lamps). The record runs only while the walk is played and the world steps (never on the
title, in a menu, in photo mode or in an episode), and in a harness's held steps too (`advance`).

## Playback

The world is held, as for a photograph (`paused` in game.js `frame`), and each frame the two samples either side of
the playhead are mixed (places and headings eased, someone put somewhere else between the two not slid there) and
written where the drawing reads them:

- you: the figure's root in the world (taken out of your car's group for the replay and put back after), its clip run
  at the pace kept; your car's group and its wheels and lamps (`cars.js` `animate`); the helicopter's group;
- the crowd: each person's place, heading, pace and seat into `crowd.P`, then the crowd's renderer as a step would
  call it (`people.js` `begin`, `place`, `hide`, `end`), which picks the whole figures near the camera as in play;
- the traffic: each car's matrix and lamps, then `actors.js` `review()`, which draws them for the camera as it is;
- the street's people: their rigs' roots;
- the world's time (`uTime`), so the rain, the water, the far crowd's steps and the signs move as they did; the hour
  only if it moved (a perch's time-lapse).

Everything written is kept at open and put back on close (`save`, `restore`); a test plays a moment back and holds
people, cars and you to 2 cm of where they stood.

Not kept, and so as they stand when the replay opens: the junctions' lights, the trains, a ride's car, a car another
driver took, the helicopter's rotor turning, and someone of the crowd replaced out of sight by another (the same slot,
another look). The sound is the street's as it sounds with the world held.

## The director

| Camera | Key | What it does |
|---|---|---|
| As played | 1 | the camera as it was |
| Free | 2 | flown by W A S D, Q/E or C, a drag turns it; any drag in another camera cuts to Free from where the view is |
| Orbit | 3 | round you at 6.5 m (9 m in a car), a turn in 28 s |
| Long lens | 4 | a fixed place 55 to 90 m off ahead and to a side, the first clear of eight; the field of view keeps you some 3 m of the frame's height (4 to 18 degrees) |
| Dolly | 5 | on a rail at hip height, 4.5 m to the clearer side of the way you go, a little behind |
| Drone | 6 | 26 m behind and 32 m up from where the shot starts, drifting forward |
| Keys | 7 | flies through the views you keyed (K): Catmull-Rom through their places, their turns eased |

A camera chosen with the playhead somewhere is a **cut** there; a speed (¼, ½, 1, 2×) chosen is a cut too, so a
slow-motion stretch is a cut to ¼ and another back to 1. A cut's long lens and drone take their place from where you
were at the cut, so a scrub or a film plays the same shot every time. Every place is pulled in from the walls
(`nav.clearFraction`) and kept above the ground. **I** and **O** (Start here, End here) mark the film's stretch;
**F** or the Focus chip the depth of field (photo mode's `lensBlur`, focused on you); the grade is the story's (a
`lens.trim`: a touch warmer, softer colour, a fuller glow); **Bars** cuts a wide frame to 2.39:1 with the controls in
the bars, off the picture. A tall frame (a phone held upright) has no bars and the controls in a strip at its foot.

## The film

Make a film plays the stretch from Start to End in real time, with its cuts, and records the canvas through a
canvas of the film's frame: 16:9 (1920 wide at most) or 9:16 (1920 tall at most), cut from the middle of the
picture, the bars drawn in for a wide film with them on. Over its first three seconds a title card in the story's
type: the place in amber capitals (`replay.card.place`), the hour and the rain under it in the serif, and a short
amber rule. Nothing else is written on it. The file is mp4 (H.264) where the browser records it, else WebM; named
`blue-hour-shibuya-<date>-<hour>-<vertical|wide>.<ext>`. Then Share (the Web Share API, with the file) where the
browser can share files, and Save (a download) always.

**Sound.** On a desktop the film carries the street's sound: the world's bus (`audio.js` `tap('world')`) into a
`MediaStreamAudioDestinationNode`, made for the film and let go after. On a phone the film is silent, and says so
before and after: every sound there is made on the audio thread alone (docs/SOUND.md, "Every sound on the audio
thread"), and a stream taken out of the context is work that thread would wait on. `tools/audio_thread_check.py`
allows the one `createMediaStreamDestination` in `replay.js` and no other.

## Cost

Measured by `tools/replay_check.js` (see the branch's report for the figures of its last run): a sample's cost and
the record's memory against their budgets (1 ms and 4 MB on a desktop, 2 ms and 1.5 MB on a phone), and a playback
frame's cost. Recording costs nothing on the GPU; playback draws what play draws.

## Checks

- `tools/replay_check.js out [WxH] [hour] [sky]`: a walk of 24 s through the Scramble kept; the replay opened by U (by
  the walk's button on a phone); a moment played back against where everyone stood; each camera's still; a quarter
  speed cut; two keyed views; a 3 s film with a cut, read back with ffprobe (its frame and length; a desktop's sound,
  a phone's silence) and its title card and cut taken out as stills; closed, the world given back and walking on.
- `tools/walk_play.js` has the replay's beat: opened from the walk, played, closed.
- Not checked here: a real GPU, Safari and iOS (whether iOS Safari's MediaRecorder takes a canvas stream at this
  size), the Web Share sheet itself (headless Chromium has none: the Save link is what a harness sees).
