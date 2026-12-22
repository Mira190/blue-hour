# Sound

Everything the game sounds is made in the browser with Web Audio (`web/game/audio.js`; the score is
`web/game/music.js`), but for the music a phone plays from files, the radio and the coda, which this repository's own
scripts render. Issue 6 asked for sound "designed and recorded, with the
Stop as the signature"; this page says how it is built, what it learned from, and how its levels are
checked.

## What the frontier does, and what was taken

A short survey, November 2026, of what games with a reputation for sound do and what of it runs in a
browser on a phone.

| Practice | Where it comes from | Taken here |
|---|---|---|
| Time slowed as sound: the world's audio pitched and filtered down with the clock, a held tail under it | Action games' bullet time and time stutters, a shooter where time moves only when you move; the DJ's and producer's "tape stop" | **The Stop** (below): the street's own sound braked from a ring buffer at the story's clock, k² |
| A "freeze" of the last moment as a cloud of grains | Granular synthesis (Curtis Roads, *Microsound*, MIT Press 2001); Mutable Instruments Clouds' freeze (firmware MIT licence); PaulStretch (GPL-2) | The held shimmer: grains of the frozen ring. The idea only; no code was copied from either |
| Layered one-shots: transient, body, tail, each its own layer | Standard practice in AAA sound design (Rob Bridgett, *Game Audio Mixing*, 2021; GDC talks on story-driven third-person action games) | Every story cue (`sfx`): a millisecond of filtered noise for the strike, a sine resonance for the body, the room or the mechanism for the tail |
| Procedural sound from physical behaviour | Andy Farnell, *Designing Sound* (MIT Press, 2010) | The shutter as the mechanism's sequence, the strap's creak as stick-slip, the ratchet's teeth |
| A convolution reverb per space, swapped as the player moves | Frostbite, Wwise's Reflect and convolution, Unreal's submix reverbs; the impulse response as exponentially decaying noise (J. A. Moorer, "About this reverberation business", 1979) | Four rooms (open crossing, the viaduct, inside, the deck at 230 m), impulse responses made at start from noise, crossfaded in 0.3 s. Tone.js (MIT) renders its reverb's IR the same way |
| On a phone, algorithmic late reverb after a convolved head | Moorer 1979 (early reflections, then low-passed combs); M. R. Schroeder, "Natural sounding artificial reverberation" (1962); mobile game engines' algorithmic reverbs (Wwise RoomVerb, FMOD's) | `reverb()` on a touch screen: the head convolved, the tail from six combs a side fitted to the response (Every sound on the audio thread). A feedback delay network (Jot and Chaigne, 1991) and swaying delays (J. Dattorro, "Effect Design", 1997) were tried and measured, and dropped. The ideas only: no code was taken |
| HRTF spatialisation of point sources | Wwise and FMOD's 3D panners, Steam Audio (Apache-2.0), Resonance Audio (Apache-2.0) | Web Audio's own HRTF `PannerNode` for the walk signals' calls with a mouse; a stereo pan on a touch screen. Resonance Audio and Omnitone (ambisonics, Apache-2.0) were considered and not adopted: a dependency and a cost a phone does not need for a handful of sources |
| Ducking (sidechain) of ambience and score under dialogue | Wwise auto-ducking and HDR audio (DICE's) | The street and the score step back 8 dB under each line of dialogue and the preface's type (25 ms in), released half a second after it. It was 5 dB, which left the ticks under the score: "Listened to", below |
| A sound's path to the ear: attenuation by distance, the air's loss of the highs, occlusion by what stands between, read by rays at a slower rate than the frame and eased | Unreal's Sound Attenuation (its air absorption low-pass and its occlusion trace, volume and low-pass, interpolated); Wwise's obstruction and occlusion and Spatial Audio's diffraction round edges; Steam Audio's air absorption (Apache-2.0: three bands' exponential loss a metre, 0.0002, 0.0017 and 0.0182); ISO 9613-1 (the air) and 9613-2 (a barrier's loss); Bullington's single knife edge (ITU-R P.526) | **Distance, the air and what stands between** (below): each street sound heard from where it is made, through the air, with the height in it; the middle band's loss and the high band's as one low-pass; the line to the ear read against the collision world and the ground, the edge that most lengthens the way round it taken as the one it bends over, and ISO 9613-2's loss for that path difference, muffled with it. The ideas and the published coefficients only: no code was taken |
| Several points for a long source | Wwise's multi-position emitters, Unreal's spread and its focus | A train heard from its nearest car and from whichever of its cars the air and the city leave the most of |
| Loudness targets | ITU-R BS.1770-4 (K-weighting, gating), EBU R128; the Audio Standards Working Group's ASWG-R001 for games (−24 LUFS ±2 at home, −18 on a phone) | `tools/sound_render.js` measures every cue's peak, its loudest 400 ms (momentary) and its gated integrated loudness, with BS.1770's filters |

## The mix

```
street sources ─► their bus (near, rail, weather, self, city: the mix of the place) ─► master (the world's bus) ─► tape (AudioWorklet; the deck on a touch screen) ─┬─► duck ─► main (Sound switch) ─► out
                                                                    └─► place's room (reverb(): convolver, or on a touch screen its head and combs) ─► duck
score (music.js), the opening's score ─► musicBus ─────────────────────► duck
story cues, dialogue ticks ─► storyBus ─────────────────────────────────────────────────────────────► out
```

- **The street** (screens, walk calls, footsteps, rain, wind, horns, trains) is braked by
  the Stop. **The score** is not braked but goes silent in a Stop (The score, below). **The story's own sound** is never
  braked or ducked: it is what is heard in a stopped street, and in a Stop the player's footsteps join it.
- **Off** (the Sound switch) suspends the context after the fade, so a muted phone computes nothing.
- **The street's beds** (the rotor, an engine, the wind, a car, its tyres, the rain) are made the first time each is
  asked to be heard, not with the context: made with it, a dozen sources and filters ran silent on a phone's audio
  thread from the loading screen on, while the page loaded.
- **On iOS the context is made in the first touch** (a key, a tap), the one that would have resumed it, and not with
  the page: a context iOS was not given leave for has come up at the wrong rate and played distorted (WebKit bug
  154538). Until then `OEAudio.pending` says sound is wanted and the loading screen asks for the touch as before;
  `OEAudio.made(fn)` runs fn when the context is made (the loading cue waits on it). Elsewhere it is made with the
  page and resumed by the touch.

### How loud the whole is

(22 December 2026. Offered for the owner's ear; every level elsewhere on this page was read before it, and stands 9 dB higher at
the speaker.) Nobody had decided it. The gain that meets the speakers was 0.55 when this repository began, and no commit, document
or issue says why. What the owner has said of loudness was each time of one sound: the crowd's murmur and the
screens' song too loud and always there, the rain and the wind grating. The page's own target is ASWG-R001's, -24 LUFS at home and
-18 on a phone, and the cues were set against each other and the street, never against it.

As heard at the speakers, whole recordings of play (`tools/sound_rec.js`): frame 1 -34.5 LUFS, frames 4 and 5 with the flight
-32.1, frame 7 to the walk -35.3 on a desktop's page and -35.5 on a phone's; range 17 to 22 LU, true peak at most -11.1 dBTP.
Beside them: the opening's scores -27 to -28, the loading cue -35, the radio -18.

So the whole is 9 dB up, by one figure (`audio.js` `LOUD`) in the two gains that were there: about -23 to -26.5 LUFS. No node
is added, on a phone or anywhere. No limiter is needed either: the loudest the game can be, a storm with thunder overhead, a horn
beside you and a train, is -2.3 dBTP, and `tools/loud_peaks.js` (target `audio`) fails over -1; it does not add the score to
these. What plays past the two gains is moved by the same 9 dB in its file: the loading cue, the three film scores, the coda. What is a
record keeps a record's level: the radio, the karaoke box's songs, the busker's and the live house's (with a mouse they now stand
where a phone's stood, 0.9 of the file, 5 dB over what they were). The browser's own voices
(a platform's announcement) are the system's and do not move. A phone's -18 is 5 dB further up and would need a limiter on its audio thread; it
was not taken.

## The Stop

`hush(true)` (story.js, as time is held) sets the tape's one parameter, `held`, at a time; `hush(false)`
lets it go. The tape keeps the last five seconds of the world's bus in a ring and, held:

1. **brakes** over 0.95 s, the speed of the story's clock (`st.k` from 1 to 0, the world's time k²): it
   plays the ring back at speed k², so pitch and rate fall together, through two one-pole low-passes
   closing from 11 kHz to 150 Hz, at a gain of √k;
2. **holds**: under the brake, as k falls, grains of the ring round where it stopped (80 to 300 ms,
   at the pitch, a fifth, an octave and a twelfth over, high-passed at 900 Hz) rise into a shimmer made
   of nothing but the last sound the street made, about 11 dB under the live street, and die away once the
   tape has stopped (a time constant of 0.8 s: 29 dB down in 2.7 s, gone in 5.5), an afterimage of the street and
   not a bed under the Stop;
3. **spins up** on release over 0.6 s (k from 0 to 1) from where it stopped, and crosses into the
   live street in 0.25 s.

**What is heard in a Stop.** The owner, 25 November 2026: "after time stops there is still sound; should the music stop
too? How would a AAA game do it?" Four layers were sounding in a held street: the score (the pad on one chord and the
theme, about 20 dB over the braked street), the choir, the tape's shimmer for as long as time was held, and on a phone
whose frames had fallen under 18 fps for eight seconds the loading cue's piano (`cue-phone.mp3`, a media element outside
the graph, so never braked); and the player's own steps were braked with the street, so walking through a Stop was
silent. What games do (time stutters and bullet time in action games; film's "subjective silence") is take the world's
sound away and leave the protagonist's. So now:

- the score is out within half a second (`music.js`: every layer to nothing, no note written while held) and stays out
  as time runs on: the street comes back alone, and the next frame brings its own cue;
- the shimmer dies away (above); the choir is the one bed left, 6 dB under what it was;
- the player's steps go to the story's bus while time is held, past the tape, in the long room on a desktop, dry on a
  phone;
- on a desktop only, the player's breath (a looped breath of shaped noise, close and dry, from 2.6 s in) and the
  afterimage's voice while she is to be found (`ghost()`: a soft bell of her theme's G sharp, now and then the C sharp
  over it, every 2.2 to 3.1 s, panned to her side as the camera sees her and louder as she nears; game.js gives her
  side and distance from the story's tick), so a player can find her by ear;
- a phone's loading-cue bed is never begun in a Stop and stopped under the Stop's cue if it is playing.

**A phone only loses sound in a Stop** (the owner: phones get subtraction only): no breath, no afterimage's voice, no
send of the steps to the long room. `DESKTOP=1 tools/sound_render.js out stop-long` renders a 13 s Stop walked
through towards her as a mouse's page hears it; unset, as a phone's.

**On a touch screen, the deck.** The owner played the episode on an iPhone (iOS 27, November 2026) and heard, from
the opening on, a noise "as if the phone were broken". The tape was the one thing in the mix a phone does not do
well. An AudioWorklet takes the whole of a context's rendering onto its own thread, which is not a real-time one
(Chromium's design notes; WebKit renders the same way): under a page loading the map or compiling its shaders it
misses blocks, and a missed block is a click, a run of them a roar. And iOS has more than once left a whole context
distorted, at full level, once a worklet was added to it (WebKit bugs 251091, 274507; each fixed, each a regression
of the one before). So a touch screen (`maxTouchPoints`, as the HRTF panner is chosen) brakes the street with the
browser's own nodes instead (`deckOf` in audio.js): the street read through a DelayNode whose delay grows as the tape
slows is heard at the speed 1 − d′(t), pitch and rate falling together; the delay follows ∫(1 − k²), so the speed is
k² as the worklet's is, through a low-pass of Q 0.5 closing from 11 kHz to 150 Hz (the worklet's two one-pole
sections), at a gain of √k, laid on the parameters in straight segments a fortieth of a second long. Held, the deck
is silent where the worklet has its shimmer of grains (about −50 dB in the render): a phone hears the held street as
the room's tail, the story's choir and its glass. `?tape=worklet` or `?tape=deck` picks one on any device.
`TAPE=worklet|deck tools/sound_render.js` renders either (unset, a phone's, the deck): rendered side by side, the
engine's note brakes on the same curve (47, 44, 35, 26 Hz at 2.0 to 2.2 s), spins up on the same one, and neither
clicks. The episode recorded through on a phone with the deck (`GESTURE=1 tools/sound_rec.js`, 390×844, low tier):
no sample at full scale, no peak over −1 dBFS (the peak −10.6 dBFS), no dropout, no click or strike outside the test
machine's stalls; the rises as time runs on and the lines close to the score are those under "Listened to". Not
heard on an iPhone: `tools/load_score.js` with `IOS=1` checks the page as one (no context before the touch, the deck,
the score on the bus after it), in Chromium.

The story's own cue `stop` lays over it air drawn in that swells to the moment time stops, a breath of
low air as the floor goes (noise, never a falling tone: a falling tone was tried in stopfx.js and was "a
telephone running out of battery"), and three notes of glass in a long room. `found`, a frame in the
viewfinder, is made of the same glass, grains of it crystallising. Where there is no AudioWorklet (an
old browser, or a page that is not a secure context) the Stop only hushes the street, as before.

## Rooms

`place(kind)` (game.js, every frame from `weatherTick`; it acts only on a change): `inside` in a lift
or a room (`doors.roomAt`), `roof` with the ears more than 40 m over the ground (the deck, the
helicopter), `viaduct` on foot under a roof (the surface model over the ears: `game.js` `roofOver`), `open` otherwise. What the place does to each kind of sound is "The mix, place by place", below.

| Room | RT60 | Wet (against the dry sound) | Early reflections |
|---|---|---|---|
| open (the crossing's faces, open sky) | 1.5 s | −15 dB | slaps at 31 to 190 ms |
| viaduct (concrete overhead) | 1.9 s | −9 dB | dense, 9 to 45 ms |
| inside (a lobby, a lift) | 0.7 s | −12 dB | 6 to 24 ms |
| roof (230 m up) | 0.4 s | −26 dB | one, faint |

On a touch screen each room is the hybrid of "Every sound on the audio thread" (below): its first quarter of a second
convolved as it is, which holds every early reflection in the table, and the rest from feedback combs fitted to it. The
roof's response is 37 dB down by then: a phone hears its head alone.

## Distance, the air and what stands between

On SHIBUYA SKY's roof the owner heard the street below as if standing in it (November 2026): "theoretically you can't
hear the trains up there any more; set how near or far a sound is, or whether it is heard at all, as AAA games do".
What came up was the station's announcement, which was read in plan: the roof is 104 m from the station in plan, so it
played at nine tenths of its level, though the station is 250 m away through the air with the tower between. Each sound
had its own way of reading its distance (in plan for the announcements, a honk and a level crossing's bell; through the
air for the trains and the walk signals' calls), and nothing stood between any of them and the ear.

So every street sound with a place is heard from it through `audio.js` `reach(src, ear)`, as a game's sound engine
treats an emitter:

- **The distance** through the air, height in it. Each sound keeps its own curve (the trains' `(1 − d/240)^2.2`, the
  announcements' `(260 − d)/160`, the calls' `ref/d`), now on the true distance.
- **The air** takes the high sound first: Steam Audio's default coefficients (ISO 9613-1's at 20 °C), its middle band's
  loss as a gain (`exp(−0.0017 d)`) and its high band's as a second-order low-pass, `18 kHz · exp(−0.0083 d)`: 7 kHz at
  100 m, 2 kHz at 250 m.
- **What stands between**: the line from the sound to the ear is read in plan every 3 m (60 reads at most) against the
  collision world (the buildings as published, the landmarks' cells: SHIBUYA SKY's deck and glass among them) and the
  ground. Where it passes through something, the way over that thing's top; where it is clear, by how much. The point
  that most lengthens the way round is the edge the sound bends over (Bullington's single knife edge), and its path
  difference δ gives ISO 9613-2's barrier loss, `10 lg(3 + 20 δ/λ)` at 500 Hz, at most 25 dB (the standard's limit for a
  thick barrier, a building or a roof's two edges), nothing where the line clears with room to spare and a little where it
  grazes. The sound is muffled with it, its low-pass falling to 1.8 kHz at the full loss. The solids say what blocks, not
  the 2 m surface model alone: that is a height field, solid under a platform's canopy or a viaduct, and a train under
  Shibuya's platform roof lost 18 dB to the roof over it. Not the first 6 m from the sound (a train's viaduct, its
  station's canopy), nor 45 m round the station for its announcements (they come out of its doors all round it), nor
  the metre and a half round the ear.
- A sound that goes on (a train) reads its line four times a second and eases to it, as games read occlusion rays at a
  slower rate than the frame; a short one reads it once. A train is 200 m of sound: it is heard from its nearest car and
  from whichever of its cars (every third and the last) the air and the city leave the most of.

What the street sounds like from where (`tools/roof_hear.js`, which reads the page's own `reach`; levels against a sound
at its loudest):

| Where | Announcement, was → now | A train passing, was → now |
|---|---|---|
| the Scramble, at Hachiko | 0 → −1 dB (65 m, in the open) | −4 → −28 dB (behind the station's west front and the buildings north of it, 8 m round them) |
| the street by the station | 0 → 0 dB | +2 → +2 dB (8 m off, in the open) |
| SHIBUYA SKY, the deck's middle | −1 → −62 dB (26 m round the roof's edge) | −67 → −95 dB |
| SHIBUYA SKY, at the glass over the station | 0 → −46 dB | −52 → −75 dB |
| SHIBUYA SKY, at the east glass | −3 → silent | −72 → −101 dB |

On the roof the street is gone, as it is from a real observation deck, and **the wind** is what the deck is heard as:
the weather's wind is the wind at 10 m, and over a city it grows with height by the power law (Hellmann's exponent 0.3),
2.5 times as strong at 230 m, and never quite still there (`game.js` `weatherTick`: at least 0.34 of the wind's level from
200 m up, none in a lift or a room). A honk is heard within 90 m of its car, the walk signals' calls and a level
crossing's bell through `reach` too. One line costs about 0.1 ms on a software renderer (the trains, at most 84 a second:
under 10 ms a second).

## Every sound on the audio thread

**The principle.** iOS plays Web Audio in blocks of 128 frames, 2.7 ms at 48 kHz: whenever a page's Web Audio plays,
WebKit asks the hardware for one render quantum at a time (`MediaSessionManagerCocoa.mm`: `if (webAudioCount) bufferSize =
renderQuantumSize`), and a page's `latencyHint` is not used (`AudioContext.cpp`: "FIXME: Figure out where latencyHint
should go"). A block the audio thread has not made in time is a click; a run of them is a phone that sounds broken. The
context's own render thread is a real-time one (`RealtimeAudioThread.cpp`: time-constraint policy, priority 60); every
other thread is not, and a busy page starves it, and the page is busiest exactly where the story is most a film: the
opening over the crowd, the flight. So on a phone **nothing that sounds may wait on another thread**, and what runs on the
audio thread must cost what it costs whatever the scene. Twice this was broken without anyone seeing it in the code, and
both times the owner heard it on an iPhone first:

1. *The Stop's tape as an AudioWorklet* (November 2026): a worklet takes the whole context's rendering onto a thread of its
   own that is not real time (`AudioWorkletThread.cpp`: user-interactive at best). A touch screen brakes the street with
   the deck instead (The Stop, above).
2. *The reverbs as ConvolverNodes with long responses* (found the day after, when the owner heard the noise again at the
   opening's shot of the crossing from above): WebKit convolves the first 12,288 frames of a response on the audio thread
   and the rest on a "convolution background thread" of default priority (`ReverbConvolver.cpp`, `RealtimeFrameLimit`;
   its own comment: "would be better to up the thread priority here"), whose part of the tail is written late into a
   buffer the audio thread has already read when it is starved for more than a quarter of a second. Four rooms (1.6 to
   2.1 s), the story's hall (4.2 s) and the score's own room (3.6 s, `music.js`, under the score from the first frame on)
   all had such tails.

**What a phone hears now** (`audio.js` `reverb()`, used by the rooms, the hall and the score). Cutting a response into
pieces short enough for the audio thread is exact (tried: within −97 dB of the browser's own convolver) but costs that
thread a pair of 2,048-point FFTs per 1,024 frames for every 1,024 frames of response, since WebKit gives each stage its
own FFTs: the rooms, the hall and the score's room together came to most of a phone's core, which would miss blocks the
other way. So on a touch screen a reverb is a hybrid, as Moorer's paper (the one the impulse responses come from) proposed:

- its **head**, the first quarter of a second (11,025 frames at 44.1 kHz, 12,000 at 48), convolved as it is: every early
  reflection in the rooms' table, at the cost the realtime part of the old convolver had;
- its **tail** from six feedback combs a side (Schroeder 1962; Moorer's low-passed combs), each a delay of 67 to 132 ms
  feeding back into itself, losing in one pass what the response loses below 1 kHz in that time, through a high shelf at
  3 kHz for what it loses faster above (each band's rate a straight line through the first 30 dB of its energy decay
  curve), fed with the response's own last tenth of a second (Hann-windowed) and set to the level of the response's own
  tail. The level is found by running the combs in the page, sample by sample, once for each response (`tailOf`), and is
  what the browser renders within 0.01 dB. Every other comb is fed upside down, so they sum flatter;
- a response 30 dB down by the end of its head (the roof's) is its head alone.

Its cost does not grow with the tail: 12 delays, up to 12 shelves and 12 gains a reverb, nothing off the audio thread.
Fitting and building one takes the page 15 to 21 ms here, once for each response; handing the whole response to a
ConvolverNode, as before, took it 12 to 31 ms (the browser prepares every stage's FFTs when its buffer is set).
With a mouse the whole response is still convolved; `?verb=hybrid` or `?verb=whole` picks one on any device.

Two things were tried and dropped, both measured: a feedback delay network (Jot and Chaigne, 1991; four delays mixed by a
Hadamard matrix), which ran away in Chromium and in WebKit alike. Both engines add a render quantum to some of the edges
of interlocking loops and not to others (a 2×2 rotation scaled by 0.9 grew by 9 dB a second), which at 187 Hz turns a
negative entry of the matrix positive. Each comb is a loop of one delay of its own, and a loop of one delay goes round in
its delay and one quantum more in both engines, which the page's run of the combs counts. And delays that sway by a
fraction of a millisecond (Dattorro; Lexicon), so that no pass repeats the last: a delay read between samples dulls the
tail a little on every pass, 19 dB above 3 kHz by the end of the hall's fifty. Unswayed, the tail repeats itself no more
than 0.12 at any lag from 40 to 160 ms (the whole convolution's: up to 0.07).

**How close it is** (`tools/reverb_check.js`, the impulse responses rendered offline both ways in Chromium, whose
convolver is exact; WebKit's Linux build puts a Nyquist-rate pattern out of every FFT stage even for a silent response, so
it cannot judge, and iOS's WebKit uses Apple's vDSP instead; the four rooms' and the hall's noise comes from a fixed seed
for each room and channel since November 2026, so every page hears the room that was measured and a run gives the same
figures; the score's room is still drawn afresh and moves by a few tenths. Drawn afresh, the inside's low band at 48 kHz
once came out at 3.9 dB, past its 3.7):

| Reverb | Energy decay after the head, broadband (below 500 Hz, above 3 kHz) | Seam | Echo density (whole) | Left/right |
|---|---|---|---|---|
| open | within 0.6 dB (2.4, 1.5) | 1.6 dB | 1.04 (1.11) | 0.01 |
| viaduct | 0.6 (2.1, 1.6) | 1.6 | 1.04 (1.12) | 0.02 |
| inside | 1.3 (3.4, 1.4) | 2.1 | 1.03 (1.10) | 0.02 |
| roof | its head alone: the whole's energy within 0.2 dB | | | |
| hall | 3.7 (3.9, 3.7): its own envelope, (1 − t/4.2)^2.6, bends 3.3 dB away from any exponential, and a tail of loops is a sum of exponentials | 2.8 | 1.06 (1.33) | 0.00 |
| score's room | 1.0 (1.3, 0.6) | 1.6 | 1.00 (1.02) | 0.05 |

Echo density is Abel and Huang's (2006): the share of samples over one standard deviation in 20 ms windows against a
Gaussian's; 1 is noise. The seam is the largest difference of 60 ms windows from 0.15 to 0.6 s.

**The guards.** `tools/check.sh` runs both halves for a change to the sound (`audio`), and the static half always:

- `tools/audio_thread_check.py` reads `web/` and fails on an AudioWorklet, a ScriptProcessorNode, a ConvolverNode, an
  AudioContext made, or a media element's or stream's sound anywhere but the one place each is allowed, with the reason
  it is allowed there (the desktop's tape; `reverb()`; the offline renders; the one context). A stream taken *out* of the
  context (`createMediaStreamDestination`) is allowed once: the walk's replay making a film with the street's sound, on a
  desktop only; a phone's film is silent and says so (`replay.js` `canSound`; docs/REPLAY.md);
- `tools/phone_audio.js` plays the page as an iPhone (its user agent, touch, a phone's viewport, the loading screen
  touched for sound): the opening shot by shot, then a Stop and its choir, a frame found, every room and the live score,
  and fails on a convolver on the live context longer than the realtime limit, a second context, a worklet, the deck or the
  hybrid not chosen, or anything given to speechSynthesis in the opening. Played with `?verb=whole` (the reverbs as they
  were) it fails: seven convolvers of 20,286 to 185,220 frames. Run again touched first on the title (`FIRST=title`), it
  fails on two pieces of music at once in the opening (below);
- `tools/reverb_check.js` holds the hybrid to the table above.
- `tools/opening_audio.js` plays a phone's opening with the main thread throttled and fails on a context before the
  film's end, on music that is not an element's or stalls, and on a street left without sound after it;
  `tools/snd_probe_check.js` holds the probe to a clock held back.

**Seen from a phone.** A browser says nothing of the blocks it missed. What a page can see is two clocks against the
wall's, read ten times a second while the sound runs and the page is seen (`audio.js` `health()`, given to telemetry.js with
each `time` event):

- *the context's own* (`currentTime`), which moves only as blocks are made: while the audio thread is held up it falls
  behind and then jumps. `snd_late` is how far, in ms, the gap rose over its least (the two clocks' drift taken out by a
  straight line through it), `snd_stall` how many readings were 25 ms or more behind, `snd_at` where the worst was (the
  opening's shot, or the story's frame and beat);
- *the output's* (`getOutputTimestamp`: the frame at the speaker and when it is heard). WebKit's `currentTime` counts the
  frames the page's thread has made, not the ones heard: a block made too late for the output leaves it as it was, and the
  output plays that block late and everything after it with it ("Underruns in WebContent Process audio thread lead to extra
  latency", WebKit bug 293296). So a crackle, a run of blocks each a little late, never showed in `snd_late`. The gap
  between the output's clock and the wall's steps up at each and stays: `snd_xrun` counts the steps of 2 ms or more,
  `snd_gap` is their ms in all, `snd_xat` the three places with most;
- and `snd_off`, the seconds the context was not running while sound was wanted and the page seen (iOS leaves it
  `interrupted` after a call or another app's sound; the page now asks for it back every two seconds while it is seen,
  as well as at the next touch), `snd_mute` with the Sound switch off; with `snd` (the tape, the reverb and the rate:
  `deck hybrid 48000`). A phone's story read no clock at all for six minutes (19 November): the context was not running,
  or the sound was off, and nothing said which.

**What WebKit does, and what a page can see of it** (issue 166, 21 November 2026; read from WebKit's source at `main`
and its bug tracker, not measured on an iPhone). The owner's words for the fault: "a sudden, very loud noise, like a
television that has broken". That is not a click.

- *The path.* The page's graph is rendered in the page's own process (WebContent) by one thread
  (`RemoteAudioDestinationProxy.cpp`, "render thread", real time where the process is allowed it). The output lives in the
  GPU process, the one that also runs the page's WebGL (`RemoteAudioDestinationManager.cpp`). For every hardware cycle
  the output takes that cycle's frames from a ring the two share, adds the cycle to a shared count and signals a
  semaphore; the page's thread wakes, reads the count and renders every frame asked for since it last looked. With Web
  Audio playing the hardware cycle is one block, 128 frames, 2.7 ms (`MediaSessionManagerCocoa.mm`: `if (webAudioCount)
  bufferSize = renderQuantumSize`), whatever `latencyHint` says, and the ring has that one block in hand.
- *A late render.* When the frames are not in the ring, the output has nothing to play for that cycle. Until WebKit
  317968@main (27 July 2026, bug 320149, "RemoteAudioDestination plays stale buffer contents instead of silence on ring
  buffer underrun") it played **whatever the output buffer held**. Since that change it fades to silence, and still
  resumes at full level in one sample (bug 328063, open). An iPhone on iOS 27.0 or 27.1 was cut before July: there, every
  cycle the page's thread misses is a burst of stale samples at whatever level they have. Bug 255949 (open since 2023:
  "AudioContext huge crackling/pops sound during user actions") has a report of October 2026 with recordings from an
  iPhone: gaps one or two cycles long, the sound after each delayed by the gap, "not graph cost", the same with
  pre-rendered buffers as with live oscillators.
- *What starves that thread.* Anything that keeps the page's process or the GPU process from running for 2.7 ms: a
  second tab of the game (two WebContent processes and one GPU process on four cores), the GPU process itself short of
  memory (on 21 November both of the owner's tabs lost their WebGL context in the same second, which is the GPU process
  going down, and the output goes down with it), a phone throttled by Low Power Mode, the page's own load and opening.
  None of it is the graph's cost, which is why three fixes of the graph's cost each removed a cause and not the fault.
- *Why the readings saw none.* The page's thread renders every frame it missed as soon as it runs, so `currentTime` is
  back in step with the wall a moment after a break, and `getOutputTimestamp` with it (its time is stamped as a block is
  rendered). `health()` read both ten times a second, took the median of three readings, and took a straight line out
  of the result: a break that lasted 3 to 50 ms and then healed was not in it. In the 20 s of the walk's opening that
  the owner reported, the phone sent `snd_xrun 0, snd_stall 0, snd_late 3`.
- *What can be seen* (`audio.js`, "the probe"): the moment itself, `currentTime` behind the wall by more than its least
  of the last 20 to 40 s, read on every frame, on a timer every 25 ms and on a worker's tick (which also says for how long
  the main thread, `snd_main`, and the whole process, `snd_wk`, stood still). Each time the clock falls behind and
  comes back is one break, counted by how far it fell: `snd_lag` (`a/b/c`: 6 ms and more, 25, 100; the first is two
  blocks and a reading's error on iOS, and one and a half of the output's own steps where it asks for more at a time),
  `snd_lag_max` and `snd_lag_at` (the worst and where), `snd_lost` (ms that never came back: Chromium drops the time,
  WebKit plays it late), `snd_olate` (the latest a block was stamped), `snd_under` and `snd_under_ms` (Chromium's own
  count, `playbackStats`), `snd_states` (the context's states in order: `r`unning, `s`uspended, `i`nterrupted),
  `snd_lat` (base and output latency, ms), `snd_polls`. **It is a floor, not a count**: a reading catches a break only if
  it falls inside it, so a 6 ms break between readings 16 ms apart is seen one time in three, and a break shorter than a
  stall of the main thread that covers it is not seen at all. Nothing a page can read on iOS counts the output's own
  misses; Safari has no `playbackStats`.
- *On the phone*: any page with `?snd=1` shows the same readings in its corner as it plays (the counts since it loaded,
  the last four breaks with where they fell, the release). `tools/snd_probe_check.js` holds the context's clock back and
  reads the counts.

**A phone's music, and an opening without Web Audio** (issue 166; `audio.js`, "music outside the context"). The fault
is in the path between the page's render thread and the output, and a page cannot make that thread come on time on a
phone that is loading a level, drawing the city from the air, or sharing its cores with a second tab. What a page can do
is not be on that path where it matters most:

- **On an iPhone the music is played by media elements** (`tune()`): the loading cue from the loading screen on, and the
  opening's score. A media element's sound is decoded and played by the system's player in another process, buffered
  seconds ahead; nothing in it waits on the page, and with no Web Audio playing WebKit no longer asks the hardware for one
  block at a time. This is the one use of a media element the rule allows (`tools/audio_thread_check.py`): by itself,
  never brought into the context (`createMediaElementSource` would put it back on the page's thread).
- **Until the opening's film is over there is no AudioContext at all** (`quiet()`; `game.js` lets it go when the film
  ends, or two seconds into a start that has none). No render thread, nothing to come late, nothing stale to play. The
  context is then made in the player's next touch (iOS wants a touch for it; a tap that skipped the film is one), and
  the street, the story's cues and the live score play on it as before. What a phone's film loses is the street under
  it: the train behind the station from the kerb, at −35 dBFS under the score.
- **What iOS does not allow an element**, and what was done about each. Its volume cannot be set from a page: the
  level is in the file (`cue-phone.mp3`: one turn of the loop six times over at the cue's level on the bus, 0.33, written
  by `tools/load_cue.js`; the opening's score as a 16-bit WAV at 0.8 made in the page from the same render,
  `tuneWav()`), the score does not duck under a line while it is an element's, and a tune that cannot fade stops at once
  (the loading cue as the first frame's score comes in over it). An element sounds only if a touch began it: three are
  made and begun on a moment of silence in the first touch, and given their files later. A looped element has a gap at
  its join: the file is three and a half minutes long. An element ignores the ringer's switch where the context obeys
  it: the page asks for the `ambient` audio session (`navigator.audioSession.type`, Safari 16.4), so all of the game's
  sound is silent with the switch, as a game's is. The Sound switch and a page put away pause the elements.
- `?music=web` plays it as it was, `?music=el` this way on any device, `?session=auto|playback|ambient` the session's
  type: for a comparison on the phone itself, with `?snd=1` showing the readings.
- Telemetry: `snd_music` (`el 1`: on elements, how many playing; `fixed` where the volume cannot be set), `snd_el`
  (`stalls/worst ms`: an element's own clock 400 ms and more behind the wall's, and still behind at a reading 150 ms
  later: a main thread held for seconds reads the clock as cached before the hold, behind once and not again), `snd_quiet` while there is no context.

**One music element at a time** (issue 166, 24 November 2026). The owner's iPhone heard the noise again in the story's
opening on Vercel (build `0.1+3745ecd`, 23 November 21:19 UTC) with `snd` reading `no context` and `snd_music` reading
`el 2`: the loading cue and the opening's score on two elements at once. That was by design: a film's score was rendered
`under` whatever music already played (film-score.js `plan.under`, `game.js` `makeFilm`), and on a phone the loading cue
was always playing when the story's film was made, so it went on under the score for the whole film, each on its own
element mixed by the system. Their levels are not the fault (`tools/tune_levels.js`, which renders each opening's score
as the page does and decodes the cue): the cue peaks at −22.3 dBFS, the story's score as it was rendered under it at
−13.6, alone at −12.0, the walk's at −11.4, and the cue and a score summed at every phase of the cue at −11.4 at most;
nothing reaches full scale, nothing is clipped by `tuneWav`. What is left is two players at once on the device that
broke, and two tunes in two tempos over each other. So now:

- `tune()` plays one tune at a time. A new one lets the one before it go: that one fades out over 1.2 s (at once where
  the volume is fixed, or if it had not begun), and the new one begins when it has ended, joined where it would have
  been by then. The opening's score swells from silence over its first two seconds, so the hand-over has no gap to hear.
- On a phone a film's score is never rendered `under` the loading cue: it has its own bed, and the cue is let go as the
  film begins (`game.js` `open()`, `cueOut`). A desktop is as it was, both on the context's music bus.
- The bed a phone gets in place of a street that gave up (`sndBed`) and the cue are forgotten when a film's score lets
  them go, and the bed comes back after the film.
- `tools/opening_audio.js` counts every media element the page makes and fails when two sound at once at any reading, or
  when a tune written for one (`tuneWav`) peaks over −1 dBFS; `tools/tune_levels.js` (in the `audio` target) fails when
  a tune a phone plays alone does.

**A phone renders no music: its scores are files** (issue 166, 24 November 2026). The owner's iPhone (Safari 27, build
`0.1+a1e5349`, 20:45 UTC) heard a strong noise in the story's opening, at the first aerial and at the shot from above,
like the city's old bed. Its telemetry through the film: `snd` `no context`, `snd_music` `el 1`, `snd_quiet`. With no
AudioContext there was nothing to render late; the noise was in what the one element played, the score, which the
phone had rendered itself in WebKit's OfflineAudioContext (film-score.js) and written as a WAV (`tuneWav`). The same render
here, in Chromium, is clean: in every half second its spectral flatness is 0.000 and nothing is above 3 kHz. A session
cannot run WebKit's render, so where in it the noise came from is not known; Safari's fingerprinting protection adds
about 0.1 % of each sample to audio a page reads back, too little alone. So a phone renders nothing:
`tools/score_files.js` renders each score here (the story's opening, the walk's, frame 5's flight) by the same
code from the same plan, and ships it as `web/assets/story/late/score-<key>.mp3`, the key a
hash of the score's spec and its shots (`scores.json`, with a hash of film-score.js). `overture.js` `prepareScore` plays
that file on a phone, and where no file matches plays the film without its score, never a render of its own (`tools/score_files.js --check`, in the static
checks, fails then). `tools/tune_levels.js` decodes every file a phone plays and fails on broadband noise (the energy of
the sample-to-sample difference against the signal's over 0.25 in any half second; the files read 0.05 to 0.09) and on
a peak over −1 dBFS; `tools/opening_audio.js` fails when a phone renders a score in the page or an element plays any file
but the cue and a score's.

**The noise heard again with no context at all** (22 November 2026, build 0.1.215, which had all of the above; read again under "The guard" below: the walk's second play and the story's had a context, made two seconds into a start without a film, and it broke). The owner
heard a loud noise, not a crackle, in both openings on the iPhone: the walk's at its title, the story's at the shot from
above, where its title is; once in the street it was gone. The telemetry of those plays: in the walk's film `snd` read
`no context` and `snd_quiet` true, and eight seconds in the WebGL context was lost (`gl_lost`, step `late trees`) and the
page reloaded itself; in the story's, no loss, the level the story starts in still loading at the film's end
(`level_wait`) and the main thread held 1.3 s. The score itself is clean: `tools/score_peaks.js` renders it as a phone
plays it and measures what `tuneWav()` writes, and the story's peaks at 0.21, nothing cut. So the noise is not the
context's and not the file's. On an iPhone WebKit draws WebGL and plays a media element in one GPU process; what was
loading under the film was the phone's late parts (the near people, cars and trees, the far aerial tiles), fetched from
the title on and, on main, every one of them under the film, over the city seen whole from the air, the most a phone
holds. They now wait for the film to end (`game.js` afterPlayable), and `tools/opening_audio.js` fails when one begins
under it. What only the owner's iPhone can say is whether that was all of it: the story's own level still comes in under
its film when Play is pressed before it is ready.

After the opening the street and the live score are still Web Audio's, on the same path. Their breaks are what the
probe counts from then on, and the sound still gives up its own load when they come ("Giving up sound before a click").
A phone whose WebKit has 317968@main plays silence for a late block instead of its stale buffer.

**The guard: the street waits for a page with room for it** (issue 166, 22 November 2026; `audio.js` "the street waits",
`game.js` `sndHold`). The 0.1.215 plays above, read again event by event, were not all without a context. The walk's first
play had none and lost its WebGL context at `late trees`. Its second (the next page) made the context two seconds into the
start, as `quiet` then did for a start without a film, while the scramble level was being sent to the GPU (`upload` 2.7 s,
`warm` 2.6 s): one break of 110 ms, and a minute later one of 1,025 ms with 4 s of the sound's time lost. The story's play
(taken up from the walk, no film) made it the same way: `snd_lag` 32/0/0 in its first two seconds and 98/1/0 in the next
six, at 17 frames a second held by the GPU. Build 0.1.233's walk (23 November): one break of 142 ms at the start, while the
level was still being warmed, then none at 27 to 34 frames a second. The breaks follow the page's load and a GPU at its
limit, not the graph: the context at frame 1 rendered a few voices. So on a phone whose music is its elements' the street
is a guest of the page's frames, and gives way to them:

- *Held while the page is busy*: a level being fetched and sent to the GPU (`hero.js` `loading`, the veil's `levelHold`), a
  person's character coming in (`npcLoad`), the phone's late parts (`afterPlayable`, until `late in`), or frames slower
  than 18 a second (the governor's smoothed frame time over 55 ms, back under 45 to end it). `A.hold(true)` fades the
  street out in 40 ms and suspends the context, which plays nothing: there is no block to come late. Three seconds after
  the last of these it is let go: resumed, and up again in a tenth of a second. The two-second wake and a touch do not
  resume a held context. A hold longer than eight seconds (a phone drawing a heavy beat at its limit) brings the loading
  cue's loop in on its element until the street plays again (`sndBed`, below), so the phone has music rather than nothing.
- *Made only then*: the context is first made once the film is over **and** the street is not held (`sndQuiet`), at the
  touch after that (iOS wants one). On the walk the loading cue plays on its element until the street does, rather than
  stopping at the start (`sndCueOut`), so the minutes the late parts take are not silent.
- *The guard*: a break the probe counts while the street plays and the page is seen, of 100 ms, or two of 25 ms within half
  a minute, or six of any size within four seconds, and the street **gives up** for the page: faded out, suspended, kept so.
  The player is told once, in one short line at the foot of the frame ("Street sound off to keep the frame smooth · Menu › Sound to retry"), and the whole of it stays under the menu's Sound,
  and the loading cue's loop comes back on its element in the street's place (`sndBed`), so play is never silent. The Sound
  switch turned off and on asks again.
  A break the system made is not the street's, and is kept (`EXCUSE`, telemetry `snd_kept`): the guard waits three seconds
  on a break that would give up and lets it go when, within them either side, the context left `running` (iOS's
  interruption, a suspension it did not ask for) or a WebGL context was lost (the GPU process the output lives in going
  down). The owner's iPhone on 24 November gave the street up on 262 ms two seconds before its WebGL context was lost,
  and on the page after on 1016 ms as iOS interrupted the context (states `isrs`): two give-ups, and the street was off on
  the next page, on a phone that keeps it at 26 to 40 frames a second (`tools/snd_guard_check.js` holds both cases).
  A context's first second and a half, made or let go again, is not read (`SETTLE`): its clock runs ahead of its output
  until the output has begun and then steps back to it for good, 180 to 240 ms in WebKit on a Mac, and read as a break that
  step gave the street up within a second of every start (four runs of four; `tools/opening_audio.js` with `ENGINE=webkit`
  fails on it). Not yet heard on an iPhone.
- *Remembered*: each give-up is noted on the device (`bh-snd-gave`, three days); a phone noted twice makes no context at
  all from the next page on (`streetOff`): its music is its elements', the street is silent and never breaks. Three minutes
  of the street played without a break clear the note.
- Telemetry: `snd_held` (seconds held) and `snd_holds`, `snd_gave` (why and where), `snd: street off`. `?snd=1` shows
  "held: page busy", "GAVE UP" and "street off" on the page. `?guard=0` turns it off on a phone, `?guard=1` on with a mouse,
  `?guardfps=1` counts frames under automation (where a software renderer's frames say nothing of a device, as the
  governor's do not).
- Checked by `tools/snd_guard_check.js` (the page's audio alone: held through a touch and the wake, let go, given up on a
  held clock, asked again, off on the next page after two give-ups) and `tools/opening_audio.js` (as an iPhone: no context
  running while the late parts come in after the film, the context made at the first touch once they are in). What only
  the owner's iPhone can say: whether the street, once let go, stays clean at the frame rates a phone plays at, and how
  often a phone gives up. If it is often, the next step is the one above: the street's beds as rendered loops on elements.

**One tab** (`game.js`, `web/tab.html`). A phone has the memory, the GPU and the cores for one world. On a touch screen
the world is held under a lock of the site's (the Web Locks API); a second tab of the game asks the first to give way
(a BroadcastChannel), and the first becomes `tab.html`, a page of a few kilobytes with "Play in this tab" on it. If the
first does not answer in two seconds (iOS has frozen it), the second becomes `tab.html?wait=1` and starts by itself when
the first is closed. Tabs on two sites (the two hosts) cannot see each other: nothing a page has reaches across origins.

**Measured, and where** (`tools/opening_audio.js`: the page as an iPhone in Chromium on a session's machine, software
WebGL, the main thread's CPU throttled from the title on, the story's opening and the walk's; the figures are in issue
166). It holds what the page asks for: no context from the page's load to the film's end, music on an element at every
reading without a stall, the context made at the first touch after it. **It is not an iPhone**: Chromium's audio has no
ring between two processes, no 128-frame hardware cycle and no stale buffer, and its throttle slows the main thread, not
the audio thread or the system. Playwright's WebKit is not on a session's machine, and its Linux build plays through
GStreamer, not the Cocoa path the fault is in. Low Power Mode, a second tab and the phone's own speaker are the
owner's to hear: `?snd=1`, both openings, both hosts.

**A page put away is silent.** The context is suspended as the page is hidden and resumed as it is seen again (and asked
again every two seconds while it is seen, should the resume not take). The game stands still in a tab put away, and its
street's beds had gone on behind another tab or app; on a phone a context left running there is an audio thread beside the
page being played. The owner's iPhone had two tabs of the story open on 21 November 2026 when the one in front read three
underruns and a 32.6 s step of the output's clock in the opening's shot from above, as the WebGL contexts of both were
lost. `tools/audio_graph_check.js` puts the page away and back.

The readings of the owner's iPhone from 19 to 21 November (every phone `time` event with sound): three to six underruns a
minute wherever the phone was, walking the map as much as in the opening (20 in 242 s in 渋谷, 35 in 240 s in 原宿), most at
frame 1's Stop (21 in 62 s), and none in some long pieces at the same frame rate (frame 3's approach, 60 s at 18 fps). The
page's load starving the audio thread, as issue 59 put it first, but everywhere and not in step with the frame rate.

A reading from the last second before the page is hidden or the context stops is dropped. The owner's iPhone (iOS 27,
19 November 2026, the episode played to its first Stop and left for a screenshot) read `snd_late 258, snd_stall 3`:
three readings 58, 158 and 258 ms behind, one tenth of a second apart, and then the page hidden. That is not the audio
thread held up and catching up but its clock stopped while the wall's went on, as iOS stops the sound of a page being left
a moment before it says the page is hidden. The same play's opening read 11 ms, another's 38: the opening's crackle, which
the owner heard both times at the shot of the crossing from above, was not in that clock at all. On this machine's headless
browser, whose audio device is a timer sharing the CPU with a software renderer, the clocks say nothing; a phone's are the
first true readings (`tools/audio_graph_check.js` checks the readings against an output clock made to step).

**The graph does not grow.** A node left connected to the mix is visited by the audio thread in every block, silent or not,
until the page lets go of it. WebKit's sound has crackled once a page had left a couple of thousand there (WebKit bug 222098,
fixed for the nodes with tails in 2021; its own advice: take nodes out of the graph once they are no longer useful), and
the street left them by the hundred: every one-shot's last gain stayed on its bus (a beep, a step, a horn, a call's notes
and its own pan, a bogie's wheels, a chime, the story's tones), and the screens' kick left one a beat, two a second for as
long as you stood at the crossing. Every one-shot now takes itself off its bus as it ends (`free`, and a call's own level
and pan after its length). `tools/audio_graph_check.js` plays every one the street and the story make six times over with
the street's beds running, and the screens' song and a train's wheels for six seconds: the graph the audio thread visits
went from 164 nodes to 2,710 and stayed there; it now comes back to what it was (131, with the story's hall, which is made
once and kept).

**Nothing begins before it can be taken up.** The audio thread takes up what the page has made only between blocks, and
only when the page is not changing the graph at that moment. A sound begun at the context's own time was taken up a block
or two late on a busy page, part way up its attack: a click, and over a crowd of them a crackle. Every one-shot begins
`LEAD` (12 ms, about four blocks) after now, the beep's, the step's and the stamp's 2 ms attack in place of the full level
in their first sample, and the deck's brake is laid from the same lead. A bogie's roll swelled up from 0.12 s before the
axle, which put its start in the past: it came in at nine tenths of its level in one sample at every bogie; it now begins
at the lead and the axle after it. The opening's score, joined late where the picture is, comes up over 40 ms.
`tools/audio_graph_check.js` fails on any source begun at or before the context's time.

**What each part costs the audio thread** (`tools/audio_cost.js`: each part on its own in an OfflineAudioContext at 48 kHz,
best of three, as a share of a 2.7 ms block on this machine; a phone's core differs, the shares between parts do not): a
room's hybrid reverb 1.9 %, the hall's 1.4 %, the score's room 1.9 %, the live score with its room 6.8 %, the held choir
1.4 %. (The crowd's beds, 0.3 %, were taken out on 24 November 2026.) Everything at once at a Stop is about 13 %; the opening (a room, the deck, two buffers of
music, a train's rumble) about 3 %. Cost is not what broke the opening.

**What the opening asks of the sound on a phone** (`tools/phone_audio.js`, shot by shot, the loading screen touched): the
loading cue alone through the aerial shot; from the kerb a train on the viaduct about 100 m off (its rumble is what the
room's reverb carries, −35 to −37 dBFS out of the convolver); the opening's own score silent until the title over the
crossing from above (it leaves the bed to the loading cue), where it rises with the title's chord; nothing spoken, no
walk calls until the green. The mix is quiet (its loudest second −24 dBFS RMS, its peak −14.7 dBFS) and mostly low: 50 to
80% of its energy under 150 Hz, which a phone's speaker does not play. Not checked: a real iPhone's audio thread, its
speaker, WebKit's real-time scheduling, its vDSP convolver.

## Giving up sound before a click

A block missed is a click whatever the sound costs, because what starves the audio thread (a busy page, heat, a
low-power mode, a page being killed for memory) is not the page's to lift. What the page can do is ask less of the thread
while it is starved. On a touch screen (`audio.js` `shed`; `?shed=0..3` fixes a level on any device, for the tools):

- the street's one-shots (steps, beeps of the world, calls, horns, chimes) are capped at 28 at once, taken from `take()`;
  the dialogue's beeps, the story's bus and the score are never given up;
- when the output's clock steps three times within twenty seconds (`snd_xrun`, above), the sound gives up a level, and at
  least eight seconds later another: **1** lets go of the room's reverb and halves the street's voices (14), **2** lets go
  of the screens' song, the cicadas and the animals (8 voices), **3** keeps four voices of the street;
- ninety seconds without a step bring a level back, and the room with it;
- telemetry says what the phone is (`snd_dev`) and what was given up (`snd_shed`, `snd_shed_s`, `snd_drop`).

`tools/audio_shed_check.js` plays it as a phone's page. **What this does not do:** a page killed for memory. On 21 November
2026 an iPhone's page was taken twice within a minute of entering the story (`gl_lost` at `late trees` and `late in`,
then `crash`), its audio clock stepping by 32 s in the opening just before: the crackle there was the page dying, and no
sound's cost explains it (docs/PERFORMANCE.md, "On a phone").

## The mix, place by place

Issue 127, the owner on SHIBUYA SKY's roof (21 November 2026): the trains and the light rail were heard there as at
the kerb, "not real"; the background sound is to stand beside a AAA game's. `reach` (above) had by then taken each
*point* of sound through the air and round what stands between. What was left is what a *place* does to every sound of
a kind at once, and that is how games mix: every sound belongs to a bus, and where the listener is sets each bus's level
and low-pass.

**What was learned from** (November 2026; the ideas and the published figures only, no code and no recording was taken):

| Practice or measurement | Source | Taken here |
|---|---|---|
| A mix per place: buses by kind of sound, their levels and filters set by the listener's state | Wwise's states over bus volume and low-pass, FMOD's snapshots, Unreal's sound mixes and interior volumes (all proprietary; their documented design only) | `audio.js` `mix(place, up)`: five buses in the world's bus, six places |
| A loudness window: what is far under the loudest thing at the listener is not played | DICE's HDR audio (Frostbite, GDC 2009) | In the cabin and the lift the street's buses are shut, not merely lowered: under a rotor nothing of the city is audible |
| A city heard from height | W. Meyerson's 39-storey tower (USDA Forest Service, 1977): low floors hear the street below, high floors a wide area; Benocci and others, *Noise Mapping* 2020 (a balloon over Milan: 3 to 9 dB between 20 and 150 m); a GDC 2019 talk on a superhero open world's New York (the city falls away and calms as you rise; known here from summaries of it, not the talk) | From 25 to 150 m over the street the `near` and `rail` buses fall to nothing and the `city` bus rises: 229 m up the city is its far events alone, late and dulled (its bed of low noise, the "one sound" this row once took from Meyerson, was taken out on 24 November 2026) |
| The air | ISO 9613-1 at 20 C, 70 %: 1.1 dB a kilometre at 250 Hz, 5.0 at 1 kHz, 9.0 at 2 kHz, 23 at 4 kHz, 78 at 8 kHz. Over 229 m that is 1 dB at 1 kHz and 5 at 4 kHz: the air is not what dulls a roof, the geometry is | A far event's level and low-pass (`far`); the roof's dullness is the mix, not an air filter |
| Sound is late | 343 m a second: 0.67 s from the street to the deck, 2 s from 700 m | `far(kind, d)` begins d / 343 s after it is asked for |
| A railway bridge | Thompson, *Railway Noise and Vibration* (2009), ch. 11; Liu, Thompson and others, *J. Sound Vib.* 2020: a bridge is about 5 dB (concrete) to 10 dB (steel) louder than plain track, the concrete's sound under 200 Hz, the steel's 200 Hz to 1 kHz | Under the deck the `rail` bus is 3 dB up through a low-pass at 300 Hz, the deck's drum and each axle's boom reach to 70 m, and the wheels' edge is a fifth of what it is beside the viaduct |
| A closed cabin | Car door panels are built for 25 dB or more of transmission loss from 100 Hz to 1 kHz (Akyol, Keller and Geissler, Institute of Acoustics); structure-borne sound under 400 Hz comes through | In the car the street is 12 to 14 dB down through a low-pass at 900 Hz (350 Hz for the trains): the level set against the engine's so that the street is still there, the slope by the figure |
| A helicopter's cabin | AS350: main rotor blade-pass 19.5 Hz; cabin noise is the gearbox's and the turbine's tones, 500 Hz to 3 kHz (NASA's SA 365 study) | The rotor's bed has a turbine's whine and a gearbox's tone in it, and in the cabin stands 8 dB up, the loudest place in the episode |

**Listened to as references** (their pages read, not adopted: nothing is sampled, every sound is still made in the
browser): the crossing, Freesound 79670 by daniele-salvati (CC BY-NC 4.0) and 31791 by Heigh-hoo (CC0); under a metal
railway bridge, Freesound pack 31484 by Pfannkuchn (Berlin's S-Bahn, CC BY 4.0); a car's cabin in night traffic with
its indicator, Freesound 149429 by conleec (CC0); a small helicopter's cabin, Freesound 390647 by gladkiy (CC0). No
recording from a high roof or an observation deck, nor one from under a Tokyo viaduct, was found. These were read as
descriptions and by their uploaders' notes from a session that cannot hear: nobody has yet compared them by ear with
the page.

**The buses** (each a level and a low-pass into the world's bus, so all of it is braked by the Stop):

| Bus | What plays into it |
|---|---|
| `near` | the walk signals' calls, horns, the station's announcements, the crossing's bell, the birds (the screens' song with `?noise=1`) |
| `rail` | the trains (rumble, wheels, the deck under them), the platforms' chimes and melodies |
| `weather` | rain, wind, thunder, cicadas |
| `self` | your steps, the car's engine, its tyres on the road (`road`), its indicator (`indicator`), the lift's hum and chime (`lift`, `liftChime`), the rotor with its turbine |
| `city` | the city's far events (`far`: an ambulance's two notes or a train's horn from 350 to 900 m, every minute or two), each carrying the air's own loss. Its bed of low noise was taken out on 24 November 2026 |

**The places** (`game.js` `weatherTick` says which, each frame; `audio.js` `MIX`: level in dB and low-pass for each bus):

| Place | Frames | What is heard | `near` | `rail` | `weather` | `self` | `city` |
|---|---|---|---|---|---|---|---|
| The kerb, the crossing | 1, 2, 3, 6, 7 | The walk signals' calls from their own posts, a train on the viaduct at its distance and behind the station, the station's announcements, a far siren now and then, your steps, in frame 7 the rain | 0 | 0 | 0 | 0 | −10 dB, 3 kHz |
| Under the railway's deck | 5, 6 | A train overhead is the deck: its drum and a boom at every axle, no wheels' edge; the street's voices a little down; the viaduct's close reflections (its room) | −3 dB, 9 kHz | +3 dB, 300 Hz | −4 dB, 6 kHz | 0 | −6 dB, 1.5 kHz |
| A lift, a room | 4 | The street gone; the machine's hum, the fan's air, two notes as it arrives; the doors open on the roof's wind | shut | shut | shut | 0 | shut |
| The roof, 229 m | 4, 5 | Wind first; no car, voice or train; a siren or a horn, far, dulled and late; the helicopter's rotor when it is there | shut | shut | 0 | 0 | −2 dB, 2.5 kHz |
| The helicopter's cabin | 5 | Rotor, turbine and gearbox over everything, the air's rush with speed; the city silent | shut | shut | −8 dB, 1.8 kHz | +8 dB | shut |
| A car's cabin | 6 | Engine, the road under the tyres, the indicator's relay; the street outside low and dull; rain on the roof | −12 dB, 900 Hz | −14 dB, 350 Hz | −6 dB, 2.5 kHz | −5 dB | −14 dB, 700 Hz |

A phone's cap on voices holds: the far events and the indicator take a voice from the cap as every one-shot of the
street does, and the far events are given up at level 2 with the street's beds ("Giving up sound before a click"). Nothing here is off the audio thread: gains, biquads, oscillators, looped noise and a stereo
pan (`tools/audio_thread_check.py`).

Between the kerb and the roof the mix follows the ears' height over the ground (25 to 150 m), so a helicopter rising
from the street loses it by degrees. "Under a deck" is read from the surface model (something 2.5 to 14 m over the ears
and over three of the four points round them): the weather's own answer is drawn only while it rains, lags a walker and
stands after the rain has stopped: on a dry evening the street under the deck had been heard, and had rung, as the
open crossing, and the listening points' check found the roof mixed as under a deck once rain had fallen. The tall lift of SHIBUYA SKY is
ridden as a camera's move outside the tower; it is mixed as the lift for as long as the ride lasts.

**The same train, three places**: at the kerb beside the viaduct a pass-by (its bogies' rhythm, 3 % of its power over
500 Hz); under the deck 4 dB louder and all weight (0.1 to 0.2 % over 500 Hz); on the roof not played at all.

**The Stop.** Every bus is inside the world's bus, before the tape, so nothing of the moving world can pass a Stop:
measured past the tape with a train going by, a touch screen's deck is digitally silent while held (the world's bus
still at −26 dBFS behind it) and a mouse's tape plays only its shimmer of the last moment, 14 to 20 dB under the running
street; let go, the street is back within a decibel. One sound was outside the graph and went on through a Stop: a
platform's announcement spoken by the browser's own voice (`trains.js`). A Stop now cuts it, and the place's mix is
taken off its level, so none is spoken into a lift, a cabin or the roof.

**Levels at the listening points** (`tools/sound_places.js`, in `tools/check.sh`'s `audio`, as a desktop and as a touch
screen): the player stood at each point on the real page (`?walk=1`, 17:30, clear unless the row says rain), the game
driving its own sound, a train run past the nearest point of the real tracks at 54 km/h on a voice of its own, and each
bus's level read from the graph (an AnalyserNode on its output, RMS over four seconds, dBFS). The check reads this
table and fails on a bus outside its range, on a place the game takes for another, on a train under the deck that
still has its wheels in it, and on anything heard past the tape at a Stop. "Silent" is under −70 dBFS.

<!-- sound_places:table -->
| Listening point | near | rail | weather | self | city |
|---|---|---|---|---|---|
| `kerb` Hachiko's kerb, about 160 people round you, the train 40 m off behind the station | silent, a call up to −36 | −67 to −30 | silent | silent | silent, a far event up to −40 |
| `kerb-station` the kerb by the station, the train 6 m off on the viaduct | silent, a call up to −36 | −36 to −21 | silent | silent | silent, a far event up to −40 |
| `deck` under the railway's deck, the train 8 m overhead | silent, a call up to −39 | −31 to −20 | silent | silent | silent, a far event up to −40 |
| `kerb-rain` Hachiko's kerb in frame 7's rain | silent, a call up to −36 | −67 to −30 | −48 to −36 | silent | silent, a far event up to −40 |
| `roof` SHIBUYA SKY's deck, 229 m, the train 235 m below | silent | silent | −47 to −36 | silent | silent, a far event up to −36 |
| `lift` SHIBUYA SKY's lift, riding | silent | silent | silent | −43 to −32 | silent |
| `heli` the helicopter's cabin, hovering over the pad | silent | silent | silent | −37 to −26 | silent |
| `car` the car's cabin, standing at the kerb, its engine running | silent, a call up to −45 | −78 to −55 | silent | −43 to −32 | silent, a far event up to −50 |

The `near` and `city` columns were ranges until 24 November 2026, when the crowd's murmur and the city's bed were taken
out ("No bed without a source", below): with them gone the `near` bus at a kerb is silent between the walk signals'
calls, the announcements and a honk, and the `city` bus between its far events, so each cell says silent and allows the
event that may fall inside the four seconds read (and the traffic going by, faint at these points: the nearest moving
car is 40 to 90 m off). The rain's `weather` range is 10 dB lower than it was: the rain was made softer and 8 dB quieter
("Soft air"). Measured on the branch that took them out, desktop and phone alike:
the near bus silent at every point (a red signal in each reading), the city bus silent, every other bus as before.

At Hachiko the `rail` bus moves by 25 dB from run to run (−35 to −61 in the runs so far): the check's train is behind
the station there, and the game's own trains on the open viaduct, and a platform's departure melody 65 m off (−35),
come and go over it. `self` is silent on foot because the player stands still (steps are its only sound there); the helicopter hovers, so
the air's rush with speed (`weather`) is not in its row.

**Not checked by anyone yet**: how any of this sounds. The levels are read from the graph on a machine with no
speaker; nobody has listened on the owner's iPhone speaker or on headphones. What to listen for, place by place, is in issue
127's closing note.

## No bed without a source

The owner, 24 November 2026: are the ambient noise and the city noise needed? A car going by or a train should stay. The
rule the eye keeps in AGENTS.md ("detail that the material explains, never noise") is the ear's too: a sound the ear can
pin to a source reads as the place, and a sound with none reads as hiss, or as a fault. Two sounds had no source:

- **the city's bed** (`audio.js` `city()`): two beds of low noise, one a side, under 260 Hz at the kerb and the whole of
  the city on the roof. On a phone's speaker, which plays little under 300 Hz, it was all but absent; on headphones it
  was a rumble with nothing to see making it;
- **the crowd's murmur** (`murmur()`): noise through two voice bands with a syllable's pulse, the crowd's level by how
  many stood round you. The owner had once found it too loud and always there, and it had been cut to a third.

Both are gone, on a desktop and a phone alike. The `city` bus keeps its far events (an ambulance's two notes, a train's
horn, 350 to 900 m off and late by the distance), and its low-pass at each place is opened to let them through (the
kerb's 260 Hz had been the bed's, and swallowed a siren whole): the events carry the air's loss themselves (`far`).
Everything else is as it was. A crowd heard as footsteps, from the walkers near you, was drawn up and dropped before it
was built: the owner asked for no new system, and the player's own experience first.

**What is left, and what it shows** (`tools/beds_listen.js`: the walk's page at 17:30, the player held at each place,
the speakers' output recorded for main and for the change, the same 18 dB on both for the ear; levels are RMS of what
the speakers get, before the 18 dB, on a desktop):

| Place | Before | After | What is heard after |
|---|---|---|---|
| Hachiko's kerb, 200 s across a green's end and a red | −49 dBFS | −63 | the walk signals' calls on green, a train on the viaduct and behind the station, the station's announcements |
| the red alone, 20 s | −49 | −65 | a distant train's rumble, little else |
| the Stop at that kerb | −46 | −47 | the street up to the Stop, the hush, the cue; the Stop lands as before (past the tape: silent held, on the deck) |
| SHIBUYA SKY's deck, 229 m | −43 | −45 | the wind, a far siren |
| the kerb in frame 7's rain | −37 | −37 | the rain, as before |

What the change uncovered, and did not cause: **the traffic at the crossing makes no sound.** The cars, taxis and buses
the player sees have no engine or tyre voice; a honk, when one dodges the player's car, is the only one. Under the murmur
that went unheard. At a red signal, when the traffic is what moves, the kerb is now a distant train and little else.
The remedy, when the owner wants it, is the attributable one: the nearby traffic's own sound, not a bed.

Learned from (the design only; nothing taken): the eye's rule in AGENTS.md; the frontier's practice of building an
ambience from point emitters placed in the world rather than from a stereo loop (Wwise's and FMOD's spatial emitters,
the survey at the top of this page); the owner's own ear on 21 November (issue 127: the street to stand beside a AAA
game's) and on 24 November.

## Soft air

The owner, 24 November 2026, on the roof's wind and frame 7's rain once the beds were gone: still grating; softer, as
other AAA games do it, or take them out. Both were white noise left open at the top: the wind a wide band round 900 Hz
with most of its power from 1 to 8 kHz, the rain a hiss high-passed at 3.2 kHz with a third of its power over 8 kHz.
The ear is most sensitive, and least forgiving of a sound with no grain, from 2 to 5 kHz.

What games with a name for their weather do (their published talks and their middleware's documentation; the design
only): the rain is layers mixed by intensity and distance, a far wash that is low and soft, a near surface layer, and
the near drops as discrete impacts on what you can see, never one hiss turned up (Wwise's and FMOD's layered
ambiences; the GDC talks on the weather of story-driven open-world and action games); the wind is a low body of air
moved slowly by gusts, its whistle a separate emitter at an edge or a railing (Audiokinetic's SoundSeed Air Wind, with
its deflectors). Both sit under the scene, not in front of it.

**The owner's test, and its measure.** "To the ear it is not sharp; it is soft." The psychoacoustic name for what
fails that test is sharpness (Zwicker; DIN 45692): the centre of gravity of a sound's loudness along the ear's critical
bands, weighted up steeply above 15.8 Bark, about 3 kHz, where a sound is heard as shrill; 1 acum is a band of noise at
1 kHz. `tools/sharpness.py` reads it from a WAV (Zwicker's specific loudness against the threshold of hearing, no
masking between bands: a ranking, not a meter), and `tools/sound_render.js` renders each bed alone (`bed-rain`,
`bed-rain-open`, `bed-wind`, `bed-traffic`). The owner accepted the wind at 0.64 to 0.73 acum and refused the rain at
1.57 and 1.72; the street's background is held near the accepted figure:

| Sound | Before | Refused | Now |
|---|---|---|---|
| the wind alone | 1.99 | | 0.73 (accepted) |
| the rain alone | 2.64 | 1.57 to 1.72 | 0.87 |
| the traffic alone | | 1.27 | 0.63 |
| Hachiko's kerb, recorded | 1.68 | | 0.70 |
| the kerb in frame 7's rain, recorded | 2.46 | | 0.86 |

Taken here: the wind through two low-passes, 260 to 840 Hz with the gust and 1.1 kHz; the rain's wash between 200 Hz
and 1.3 kHz, its patter at 600 Hz with a slower, shallower flutter, and all three of its layers (the drumming on
umbrellas too, whose band-pass skirts had left a hiss over 2 kHz) through one more low-pass at 900 Hz; the rain 8 dB
quieter, as it stood 25 dB over the rest of the kerb. A sound's own character (a walk call's chirp, the Stop's glass)
is a thing to hear and is not held to this; a bed, a texture with no event in it, is.

**The traffic going by** (`audio.js` `traffic`, `game.js` `trafficSound`). The owner named a car going by as a sound to
keep, and the traffic had none: only a honk when a car dodged the player's. The three nearest moving cars and buses
within 90 m now each have the voice the player's car has (an engine of two saws a fifth apart, the tyres a band of
noise), on a slot of their own while they stay among the three, panned to their side, quieter and duller with distance;
a bus lower and rougher; given up at level 2. Softened as the rain was: 0.63 acum. At the Scramble's red the nearest
moving car is 40 to 90 m off in the simulation, so the red is still mostly quiet: the traffic there is sparser than
the place's own, which is the traffic's to fix, not the sound's.

**What a red light sounds like** (22 December 2026; `tools/street_probe.js`, the world stepped through a signal's cycle at
Hachiko's kerb). The red was quiet because only what moved had a voice: 15 to 30 m from the ear stood two to four cars
in the queue, seen and silent. So a car at a light has its engine's idle, one pulling away has it under load, and a bus come to
rest from driving lets the air out of its brakes (`airBrake`, a one-shot under the voices' cap). All of it is on the
three voices the traffic had, with no node added that stays, and one taken away (an engine's two saws are one
wave now): the traffic's share of a block on a phone's page went from 6.2 to 5.7 %, a session's machine; what moves takes a voice before what stands. What does not sound,
and why: a taxi and every second car at a stand (a hybrid's engine is off), and whatever has stood a minute and a half (parked,
its engine off, as Tokyo asks); a case on wheels (nobody in the crowd has one); other people's steps (drawn up and
dropped in November, at the owner's word: no new system); a bed of any kind. The walk signal's birds stop with the green, as they
do there, and the stop is heard for what it is.

Measured on one list of what the game asked for, played with and without what stands (`tools/street_listen.js`: the
world stepped by its own clock, since a software-drawn page runs it at a fifth of its pace and a recording of that is a street
slowed down): the middle of the red, 8 s at -79 to -97 dBFS RMS, is now an idle at -63 to -66; the queue leaving goes from
-48 to -43; the green's gaps between the birds from -68 to -85 to about -67. The first try had three engines at one pitch and 13 dB
more, and was a hum: a bed by another name. Each engine has its own pitch since. The page to judge it from is `docs/score/street.html`.

## Trains

A train going by is told from a jet by its wheels. What the ear takes for a train, from the way railway noise is made
(D. Thompson, *Railway Noise and Vibration*, 2009: the impact of wheels at joints, the rolling noise of the wheels and
rail, and a steel bridge's own sound, radiated low by its plates): a bogie at a time over the rail's joints and a
deck's, its two axles a wheelbase (2.1 m) apart; a car's two bogies 0.69 of its length apart and the next car's front
bogie close behind the last one's rear, so that at a joint it goes *ta-tan . . . ta-tan ta-tan . . . ta-tan*; the roll of
the wheels swelling with each bogie as it passes, since the wheels are where it comes from; and overhead on a steel
deck, the deck struck by every axle, a low boom under the clatter. Far off, only the rumble: the air takes the high
sound first. The inverter's whine is heard while the motors work, pulling away or braking, and not while the train
coasts.

What it was: a bed of low noise with a hiss over it (a bandpass round 1.5 kHz, Q 0.5) swelling slowly from 240 m off
and falling as slowly, the wheels once a car length and soft (a low-passed thud), and the whine left on at a fixed
pitch as the train coasted, a thin steady tone at 1.2 kHz through the whole passage: a turbine. Under the bridge it was
an aircraft going over, as the owner heard it (November 2026).

So (`audio.js` `trainAt`, driven by `trains.js` with the distance to the nearest car, how far the rail is over your ears,
the speed and a car's length): the bogies' rhythm, each a tick, the wheel's body and the axle's knock, with the roll
swelling past under it; the roll's hiss only within 45 m; the deck's drum (50 to 80 Hz) and each axle's boom on it when
the rail is more than 3 m over you within 30 m; and no whine while it coasts. `tools/train_sound.js` renders eleven
cars at 54 km/h under the bridge and in the street beside the viaduct, offline, to WAV, and reads the rhythm (the
envelope's autocorrelation while it is by: 0.48 and 0.50 as it was, 0.75 and 0.66 now), the share of the sound over
1 kHz from 60 to 150 m off (10 to 11 %, now 5 %) and, under the bridge, the share under 110 Hz while it is overhead
(35 %, now 59 %). Its loudest 400 ms is −28.6 LUFS under the bridge and −30.6 beside the viaduct, 2.7 and 1.6 dB over
what it was: the rhythm, not the level, was what was missing.

Each kind of train has its own inverter (December 2026, `trains.js` STOCK `vvvf`, `audio.js` `train`): the E233's IGBT
inverter a rasping tone climbing from about 180 Hz with a fifth over it, the E235's silicon-carbide one higher and
cleaner (from 320 Hz, a major third over it, a fifth quieter), the Ginza 1000's permanent-magnet synchronous motors a
thin high hum (from 420 Hz, under half the level). And the wheels squeal on a tight curve as they do on the Ginza line's
turns and the freight curves: a ring round 2.65 kHz with a partial at 4.1 kHz, wavering at 5.5 Hz as the flange works,
only on a curve tighter than 300 m (`trains.js` `curveAt`, the course's heading 10 m either side of the nearest car) and
only at 2 to 16 m/s. Both are oscillators in the train's own channel, on the audio thread. `tools/train_sound.js` renders
a train pulling away round a 180 m curve with each inverter: the squeal is 0.4 to 1.2 % of the sound there and none
on the straight, and the E233 pulling away is louder than the E235 or the Ginza 1000.

The rhythm the measure read fell to 0.12 to 0.20 between 18 and 29 November 2026 and stayed there, unseen, until
December, because nothing checked it. The sound had not lost it: the measure had. From 29 November `audio.js` hands
each one-shot a voice from a budget (`take`) and disconnects its nodes after its life (`out`, `into`), both with a
`setTimeout`; `tools/train_sound.js` scheduled forty seconds of a train at once and rendered after, so those timers came
on the wall's clock while the render ran and cut each clack out of the graph before it sounded. The game runs in time
and was not touched. The 18 November `audio.js` and today's read the same rhythm on a render that runs as the game
does (0.70 and 0.57 then, 0.69 and 0.57 now, under the bridge and beside the viaduct): `tools/offline_clock.js` puts the
page's timers on the render's clock and does each step when the render reaches it, for `train_sound.js`,
`sound_render.js` and `walkcalls_wav.js`. `train_sound.js` now fails, in the `audio` target, a rhythm under 0.5 going
by, a squeal on the straight, and none on a 180 m curve.

## Levels

`NODE_PATH=$(npm root -g) node tools/sound_render.js <dir>` renders each cue offline (Chromium's
OfflineAudioContext, audio.js unchanged; the tape needs the page to be https, which the harness fakes; the calls are
panned in stereo, as a phone hears them, because the HRTF panner's lazily loaded database can stall an offline render)
to a WAV at the level the game plays it, and prints its peak, its loudest 400 ms and its integrated
loudness. The street at a full crossing is about −36 LUFS momentary; the cues are trimmed (`TRIM` in
audio.js) to sit over it:

| Cue | Loudest 400 ms (LUFS) | |
|---|---|---|
| shutter + film advance, stamp, right | −33 to −34 | the story's moments: over the street |
| found, stop, run | −32 to −36 | |
| wrong, ghost | −36 to −37 | |
| cam-up, cam-down | −38 to −40 | handled, close, quiet |
| goal | about −38 | a breath, no chime |
| end | −31 | the evening resolved |

Peaks stay under −11 dBFS. The renders also hold `the-stop` (the street, braked, held five seconds, let
go), `tape` (the brake with no cues over it), `tape-engine` (a steady note braked, to read its pitch
curve) and `place-*` (footsteps and a call in each room, with its tail).

## The score

The story's score is `web/game/music.js`: seven cues, one a frame (`CUES`), written out bar by bar and all made of one
tune. `story.js` drives it through `ctx.score` and `ctx.sting`. The page to judge it from, each frame as it was beside
as it is, is `docs/score/index.html`.

**The tune.** Hers: G♯ E D♯ C♯ E in C♯ minor (the overture's motif, and 遅かったね), in the rhythm the words are said
in, two short, one long, a short, a long: two crotchets before the bar line, the third note held on it. With two notes
of it known the tune stops at the bar line, which is where the first frame leaves it. His is hers upside down, and ends
on the same note. The second half of the tune (`ANSWER`, down the scale from the top to that note) is kept for frame 7.

**What was wrong** (December 2026; before that, until November, the story played another city's map music). The score
was read as a composer and a mixer would, and measured (`REF=eb5b695 node tools/score_sheet.js`):

| Asked | Found |
|---|---|
| Is there a tune to hum? | Five notes of one length, 2.2 s each: a row, not a tune |
| Does it come back changed? | Only longer, a note a frame. Frames 1 to 3 played one pair of progressions and frames 4 to 7 another, all with one piano, at 54 and 50 bpm |
| Does silence do any work? | Only in a Stop. Outside it the score never rested: 0 s of silence in every 96 s render |
| Do cues begin and end on the story's beats? | No. A new frame changed nothing until the loop came round; after a Stop the score came back on what was left of a bar, up to 4.4 s late, faded in over two seconds more |
| Does the mix leave room for voices? | The duck does (8 dB). But nothing in the score knew that anyone was speaking: the tune was begun under a line wherever it fell, and the piano went on under a question |
| Does it end? | No. The last card had two notes of the tune, over the rain's loop, which went on for as long as the card was up |

The cause was the engine. `music.js` was the score of a map of many cities: six palettes, four times of day, a tune
walked at random from a seed. The story was one palette of it, so all it could change was what a palette could. The other
cities went in November; their music stayed, in the download before the title. It is gone (`music.js` is 15 kB gzipped,
from 19), and what is left is written for the story.

**What the frontier does, and what was taken.** Nothing was copied from any of these: the notes, the voices and the code are ours.

| Practice | Where it comes from | Taken here |
|---|---|---|
| A theme assembled by the player's progress | An exploration game's score (A. Prahlow): each traveller found adds an instrument to one tune | The score knows two notes before the first frame and one more for each frame taken; a print's sting (`note`) is the note just earned |
| Leitmotif, and a second theme derived from the first | Film practice since Wagner; J. Williams; a story-driven action game's score (G. Santaolalla): very few notes, one instrument | Hers and his, in contrary motion to one note: two people who mirrored each other for sixty years |
| The same tune over other chords | Film scoring's reharmonised return | Each frame's third note lands on a chord of its own: on E in frame 2, on A over a bass that will not move in frame 3, on E major at last in the coda |
| Spotting: where music stops is scored | W. Murch on film sound; a deduction game's score (L. Pope): music only at the memory, cut dead after | A cue is said once and rests. Nothing in a Stop, nothing as time runs on until the next frame. No percussion anywhere |
| Stingers at story beats, in key and made of the theme | Courtroom and detective games (the turn of a cross-examination) | `turn`, `doubt` (her first three notes with two of them a semitone flat), `meet`, `title`, `note` |
| One major key, kept for the end | T. Newman, J. Hisaishi: a minor score that earns one resolution | `meet` ends on E major, the chord on the note the two lines meet on, and the coda is what it opens |

**By frame.** Levels are what a player hears (integrated, EBU R128); before, every cue stood between -34.9 and -32.9.
The key is C♯ minor throughout.

| Frame | Pace | Said, then rests | Level, true peak | What it does |
|---|---|---|---|---|
| 1, the job | 54 | 71 s, 18 s | -35.3 LUFS, -22.0 dBTP | Rolled chords and two notes, before a bar line on which only the next chord comes. Its first eight bars are the loading screen's |
| 2, the boy's pitch | 60 | 64 s, 16 s | -34.2, -20.6 | The piano walks in crotchets and misses a step every second bar |
| 3, the police box | 52 | 74 s, 28 s | -34.3, -20.8 | A clock on one note over a bass that will not move from under the chords |
| 4, the roof | 46 | 83 s, 21 s | -34.3, -21.3 | No piano, no bass; the whole tune for the first time |
| 5, her brother | 48 | 80 s, 20 s | -34.5, -20.5 | A bass that goes down a step at a time under low octaves; the tune sung low, then high |
| 6, his kerb | 54 | 71 s, 18 s | -34.8, -21.0 | Frame 1's chords, rocking, and his line over them; hers answers |
| 7, the rain | 52, 49 in rain | 79 s, 10 s | -32.9, -17.0 | The two lines together, then the tune's second half, over a chord that wants E major and is not given it |

| Beat | What plays |
|---|---|
| A frame begins | Its cue from the first bar: 0.4 s after the goal comes when time has run on, on the next bar line out of another cue |
| Someone speaks | The tune is not begun. The rain's broken chord stops under a voice, and while a question waits for its answer the piano waits too: the pad and the bass hold the chord |
| The first picture taken, which stops the world (frame 1's job) | `release`: the bar line the frame's two notes stop before, struck at last and by the player's hand. An open fifth, low, no note of the tune, damped: gone in 1.1 s, as time is, and the Stop's glass comes in where it was |
| A Stop | Nothing: the score is out within half a second (The Stop, "What is heard in a Stop") |
| A print taken | `note`, 1.5 s after the shutter, under the postmark |
| A print that answers a question (frames 5, 6) | `turn` |
| Time runs on | The street comes back alone, and the score stays out over what is said: after frames 4 and 5 `turn` under the first line, after frame 3 `doubt`, after frame 1 `title` |
| Frame 5's flight | Its own score with its own bed, and nothing under it; the frame's cue begins as you land |
| They meet | `meet`: both lines in the tune's rhythm to one note, then the major chord, 5.9 s in; the Stop holds until it has sounded |
| The last card | `end`, then the coda, with the look into the first photograph: it begins as the picture is on the screen, and the lens comes to rest on her, 8.6 s in, on the last note of the first phrase (static `score_coda` holds the piece to the sheet's seconds). With no such picture, as the ticket comes up; where the picture is not on the screen (on a phone it is under the ticket) the piece begins 4 s in, and the look, when the player comes to it, waits so that it rests on the end of a phrase within 5 s, or else on the next bar line (`story.js` `CODA`, `ctx.codaAt`). The page to judge both from is `docs/score/beats.html` |

**The coda** (`tools/coda_render.js`, `web/assets/story/late/coda.mp3`; `game.js` `coda`): 1 min 52 s, 58 bpm, -28.4 LUFS,
true peak -12.2 dBTP, 1.3 MB, fetched as the last frame resolves. The tune said whole for the first time, on a felt piano, strings, a cello
and a bell from a synthesiser of its own (no sample): hers alone; his under it on the cello; then the same five notes
with E major under them; and last the two notes the loading screen began with, with the chord they were waiting for. It
ends, and the card has the rain. It is a file so that on a phone it is a media element's, by itself, and the live score writes
nothing under it. Its level is the opening scores', about 6 dB over a cue: it is the one piece with nothing to make room for.
Walking on from the card, a desktop lets it go with the score over eight seconds; a phone plays it to its end, since an
iPhone's element can only be cut.

**What it costs a phone.** The live score runs on a phone's audio thread, so each cue was rendered beside the one it
replaced, alternating, the best of four (`OfflineAudioContext`, 40 s of written bars, share of a block on a session's
machine): frame 1 7.8 to 6.9 %, 2 8.0 to 7.3, 3 7.9 to 7.4, 4 7.6 to 6.5, 5 8.2 to 6.9, 6 8.3 to 7.5, 7 8.4 to 7.7. A
rest and the time after a Stop cost less still: nothing is written. What paid for it is the room tone (a loop of low noise under the
score, a bed without a source) taken out, and the pad's three oscillators made two at the same power.

**Before the first frame.** The loading screen, the title and the prologue play the score as it is before a
frame is taken: the felt piano's rolled chords, the pad, and the two notes of the theme the score knows so far,
so that the first frame's score is the same music going on, not a second piece. Two things decided how.

- *A file, not the live score.* The live score writes its notes 300 ms ahead from a timer, and a page that is
  parsing and building the map holds the main thread for longer than that: notes would drop. Bouncing it in
  the page was measured too: thirteen seconds for eight bars on a desktop with nothing else to do, which a
  load cannot spare. So `tools/load_cue.js` bounces eight bars (35.6 s at 54) with the score's own code,
  lays the render's tail over its start so the loop has no seam, and writes
  `web/assets/story/late/cue.mp3` (342 kB). `OEMusic.loop` plays it as one looping buffer on the audio
  thread, through the music bus, so it ducks under the prologue's voice like the score. Run the tool again
  after a change to the `bluehour` palette.
- *A browser gives a page no sound before it is touched.* Where it does (a site the visitor has played
  before, a browser set to allow it), the cue starts with the page. Where it does not, the loading screen's
  lower bar says "Click for sound" ("Tap" on a phone) beside a speaker, and the first key or touch anywhere
  starts it. The file is decoded only once the context runs, so a page nobody touches keeps no samples.
  The browser's leave is kept per site, so the same build can sound at once on one host and wait on another:
  Chrome lets a site it has seen the visitor play media on (its Media Engagement Index, `chrome://media-engagement`)
  sound before a touch, and a new host has none of that. In November 2026 the page sounded at once on the
  owner's GitHub Pages site, a host their browser knew, and waited on the new Vercel one,
  where the ask then sat dimmed in the corner of the upper bar and went unread: a silent load was taken for a
  broken deployment. So it was moved to the lower bar, where a game's loading screen says "press any key", in
  the bar's own type, with a speaker drawn beside it so it reads as a thing to do and not as a caption.

The loop was rendered at 54.2 bpm (a palette's hour moved its tempo) and cut at 54, and the bar after its last was laid over its
first: every turn came round 0.15 s late, with two first bars at once. Since December 2026 it is rendered at the cue's own
tempo, writes its eight bars and rings into its own start (L90). At the first frame the cue fades over five seconds under the score coming in (the same key, the same tempo)
and its buffer is let go. `?walk=1` has no cue. `tools/load_score.js` checks it as a browser that asks for
the touch: the lower bar says so where it can be read (on screen, clear of the roll) and stops saying so, the score is on the bus within a second or two of the
touch and still there on the title, and the loop's join is smoother than the steps inside it.

**Checked.** `tools/music_check.js --static` (static `score_cues`) plays each cue in Node on a context that only writes
down what it is asked for, and fails on a frame that knows more or fewer notes of the tune than the roll has earned, two
frames with the same music, a note begun in a rest or in a Stop, the tune begun under a voice, the piano going on while a
question waits, or a cue that begins more than 0.6 s after time runs. `tools/music_check.js` (target `audio`) renders
them: peak under -8 dBFS, dark above 4 kHz, silent in the rests and a Stop and nowhere else, the same twice, and the
loading cue's file and the coda's what the score is now. `tools/score_sheet.js` measures every cue, for the table above.
The last frame was recorded
through on the page (`FROM=6 tools/sound_rec.js`, a desktop's, 22 December 2026): nothing over -13.5 dBFS, the loading cue's join
smooth twice, the score out in the Stop and until the coda, the coda within 0.3 dB of its file; 8 of 23 lines still stood less than 6 dB
over the bed, which is why the rain's piano now stops under a voice (that change was measured on the notes, not recorded again).
Not checked by ear: a session cannot listen, and the owner's own judgement is what `docs/score/index.html` is for.

**The opening and the flight** (`web/film-score.js`, the episode's `overture.score` and frame 5's `flight.score`).
The opening's score was silent for its first eighteen seconds and then struck an eight-note chord in 40 ms as the
title fell: 25 dB over the second before it, 33 dB over it in its first 50 ms, at -18 dBFS where the game's score
sits at -27. The owner heard it as a jolt. It is rearranged (`swell` on the plan) so that nothing arrives:

- a low bed from the first second (the root, its octave and the fifth between them, no third; one high fifth held
  far off), rising slowly to the title;
- her first two notes on the piano before the title, which falls where the third would;
- the title's chord and the finale's rise over two seconds and more, the low notes first, at under half their
  old level;
- no hush before the title: with nothing loud after it, there is nothing to hold a breath for.

When the game's score is already playing (on a desktop the loading cue runs through the opening; a flight has had the score out
under it since December 2026), `game.js` sets `under` on the plan and the film's score leaves the bed and the two notes to it: one piece
of music, with the title rising out of it.

On an iPhone the context is made in the first touch, and the plan is decided when the page loads: a player who never
touched the loading screen has no loading cue then, so the opening's score is rendered with its own bed, and the touch
that makes the context (on the title, or Play itself) began the cue as well. Two pieces of music played through the
opening, the cue's piano over the score's bed of low sines (its lowest at 35 Hz). Now the cue is let go as the opening
starts, before it has sounded, whenever the opening's score has its own bed (`game.js` `open`). `FIRST=title
tools/phone_audio.js` touches the title first and fails on two pieces at once (before: two from the first shot to the
last; now: one).

`tools/overture_levels.js` renders the opening's score and prints its level second by second; it fails on a rise
of more than 8 dB from one second to the next, a 50 ms window more than 12 dB over the second before it, or a
peak over -8 dBFS (`UNDER=1`: as it plays over the loading cue). Now: largest rise 7.5 dB at the very start
(from -47 to -39 dBFS), loudest second -22 dBFS at the title, peak -12 dBFS.


## The radio

On the walk, a car has a radio (`web/game/radio.js`). Never in a story episode: the game asks for it only on the walk,
only for the car you drive or the one you have just stepped out of. Four stations, each a sound of the city at night
and an ident of its own, three songs each, all made in this repository from arithmetic: no sample, no recording, no voice.

| Station | Sound | Its songs | Its ident |
|---|---|---|---|
| AVENUE 82.4 | City pop and AOR: slap and fretted basses, a muted funk guitar, tine keys through a chorus, brass, strings | *Glass Avenue*: a shuffle at 96, slap bass, a glide synth lead. *Last Train, Slow Lane*: an AOR ballad at 74 in half time, tine arpeggios, strings, the tune on an acoustic piano. *Neon in the Rain*: minor-key disco at 122, four on the floor, octave bass, string stabs, a clavinet, the tune on a brass section | a tine chord rising into a brass hit |
| KISSA TSUKI 79.6 | A coffee house's records down a flight of stairs: a piano trio, vibes, a nylon guitar, a little crackle | *Basement, 11 p.m.*: a ballad at 66 on brushes, the tune on vibes. *Coffee After the Last Train*: a minor blues swung at 112, a piano's tune and solo. *Umbrella Bossa*: a bossa at 138, a cross-stick, the tune on the nylon guitar | three notes on the vibes over a ride |
| DRIZZLE 85.9 | Lo-fi for the rain on the glass: a worn tape (wow, flutter, saturation), a record's crackle and hiss | *window seat*: boom-bap at 78, sixteenths swung 58 %, a Rhodes, a plucked string's tune, a tape stop. *puddle light*: jazz-hop at 90 in a minor key, a cross-stick, a double bass, a piano comping, vibes. *kerbside, 2 a.m.*: near ambient at 62, a slow pad, felt-piano chords, a heartbeat of a kick only in its middle, the tune high on a piano, a tape stop | the tape coming up to speed under a felt chord |
| SCRAMBLE 90.1 | Electronic from the crossing: a bass the kick pumps (sidechain), stabs and arpeggios thrown into a ping-pong echo, a riser into the drop | *Green Man*: melodic at 126, a rolling resonant bass, a bright arpeggio. *After the Last Bus*: deep house at 116, offbeat bass, stabs, a shaker, darker. *Overpass*: a night drive at 104 in half time, a climbing bass, a saw lead in the echo | an arpeggio into the echo over a sweep |

**One genre, songs of their own.** The owner, 4 December 2026, on AVENUE: "the first station's three songs are too
alike". The cause was the generator, not the three songs: a station had one composer and every song went through it the
same way, one drum pattern, one bass line, one lead, one form, tempos in a narrow band, the keys all major, only the
chords and the seed its own (DRIZZLE's first two were as alike; KISSA and SCRAMBLE varied by feel but two of their songs
shared a lead or stood within 10 bpm). Now each song's plan names its feel, its lead and its form (`form`: the intro's
bars, the outro's, whether A comes back), and each station's composer plays each feel its own way, as a station's
playlist runs from a ballad to an uptempo track within one genre. `tools/radio_files.js` holds it: two songs of a station
differ in feel and lead and by 10 bpm or more, and their sound (`describe` in the synthesiser, kept in `stations.json`:
onsets a second, brightness, the low end's share) is not within 15 % on all three; the old AVENUE set fails it on all its
pairs.

**What the frontier does, and what was taken.** A survey of December 2026 of what runs in a browser, and of what the
radios of open-world games get right (no game is named or followed here; the stations, their names, their music and
their look are this project's own):

| Work | Licence | Taken here |
|---|---|---|
| Tone.js | MIT | The designs of three of its voices, written again: the two-operator FM voice (the tine piano), a sine whose pitch falls (the kicks), inharmonic squares through a band-pass (the hats, the ride). Not used as a library: the songs are rendered ahead, and the page needs no synth to play them |
| Freeverb (Jezar at Dreampoint) | public domain | The reverb: eight damped combs and four allpasses a side, its published tunings |
| Karplus and Strong (1983) | a paper | The guitars and the plucked melody |
| Zavalishin, *The Art of VA Filter Design* (2012) | a book | The state-variable filter every voice's tone goes through |
| Välimäki and Huovilainen, polyBLEP (2007) | a paper | Saws and squares without aliasing |
| Strudel (TidalCycles in the browser) | AGPL-3.0 | Looked at for its patterns of rhythm; not adopted (its licence, and a live engine on a phone's main thread) |
| Elementary Audio, Glicol, Gibber | MIT | Looked at; not adopted: each is a live engine, and a phone's music must not be the page's thread's (above) |
| WebAudioFont, soundfont-player and the FluidR3 sound font | GPL-3.0; MIT with CC-BY-3.0 samples | Not adopted: recorded samples, a download of megabytes per instrument, and a licence on the samples |
| ZzFXM | MIT | Not adopted: a tracker for tiny games; its voices are too thin for a station |

**How they are made.** `tools/radio_synth.js` is a small synthesiser in Node: every voice a loop over a Float32Array
(a two-operator FM piano, an acoustic piano of stretched partials in pairs, vibes with the motor's tremolo, a plucked
double bass, an electric bass and a slap, a sub, a resonant saw bass, a detuned-saw pad, a brass stab, a glide lead, a
pluck, a Karplus-Strong string; kick, snare, clap, hats, ride, brushes, cross-stick, shaker, crash, riser), each song
written by a composer per station (progressions of the idiom, a groove per instrument, a melody of a two-bar motif said,
answered and closed on a chord tone, a jazz solo of running eighths with chord tones on the beat), mixed on buses with
sends to the reverb and an echo, a sidechain, a tape and a record where the station has them, and a glue compressor.
The same seed makes the same bits. `node tools/radio_render.js` renders every song with its station's ident before it,
four at a time (12 songs in about 40 s on four cores), brings each to -18 LUFS by EBU R128's two passes (ffmpeg's
`loudnorm`, linear: one gain, true peak under -1.5 dBTP), and writes `web/assets/radio/<station>-<n>.mp3` (96 kb/s,
11.7 MB for the twelve, 63 to 106 s each) and `stations.json`, the list the page reads. One loudness for every file is
what makes a turn of the dial change the music and not the level, on an iPhone too, where the level in the file is the
level heard. `WAV=dir` keeps each render to listen to.

**How it is heard.**

- *A station is live.* Each has its own clock through its songs (an offset of its own on the wall's clock): a turn of
  the dial joins a song where the station has got to, and a station left and found again has moved on.
- *A car keeps its station.* Your own car what you last chose (kept in this browser, `bh-radio`; AVENUE the first
  time). A car taken from the traffic what its driver had on, by the car (`stationFor`): a taxi's driver KISSA most
  often, then AVENUE or DRIZZLE, now and then nothing; any other car any station, now and then nothing.
- *The dial.* Z the next station, Shift Z the one before, round to Off and on again; on a touch screen the Radio button
  at the wheel (a tap a station); on a pad right and left. A card comes up at the right edge (on a phone under the walk's
  corner): the frequency large in the station's colour, its name and its line, the song on now with a small meter, and at
  a turn of the dial the dial itself, every station and Off. A new song brings the card without the dial. With a mouse a
  breath of band-passed noise sounds between two stations.
- *Where the ear is.* At the wheel from the cabin, all of it; from the chase camera a little less (to -2 dB at 9.5 m)
  and duller (its low-pass from 18 to 7.5 kHz as the camera draws back): the car is heard from outside. Out of the car,
  through the glass: half the level and under a low-pass of 650 to 1550 Hz beside it, falling as the square of the way
  left to thirty metres; let go 1.5 s after it is no longer heard, and its buffer with it.
- *The score steps back.* While the radio is heard, the score's bus (music.js, after its own bus: `mduck`) goes down by
  as much as 85 % of the radio's level, eased over half a second; on the walk the score has mostly let go already. On a
  phone where the loading cue's bed would come in for a page at its limit, it does not while the radio plays.
- *A line of dialogue* is heard over the radio as over the score: the radio's bus goes into the duck.

**Earphones, on foot.** On the walk, on foot, the same keys (Z, Shift Z, a pad's right and left, on a touch screen the
Radio button) put the earphones in at your own station and turn round the stations; Off takes them out. Heard close and
dry (0.85 of the level, no low-pass), the street stepped back by about 7 dB (the world's bus, `audio.js` `radioLevel`'s
`street`) but there; the card says Earphones under the frequency. They come out by themselves, with a card that says so,
when someone talks to you, a film or a closer look takes the screen, or you get into a car (whose radio then plays). On a
phone they are the same media element.

*Their model and the gesture* (`people.js` `earbuds`, `game.js` `earTick`). A pair of wireless buds, made in three.js: a
glossy shell of 19 by 15 mm, a soft grey tip into the ear, a small grille slot, a slightly flat stem of 23 mm leaning
forward to the jaw and a metal end. They are hung on the head where that head's own ears are, read once from its skin as
it is built (the head's mesh a little under and behind the eyes, each side's farthest point out, the rim; the bud just in
from it, in the bowl), not fitted from a general head; `tools/earbud_shot.js` holds each bud's middle within -6 to 12 mm
of the drawn skin. An ear covered by hair (a bob: the head's shell carries on down past the ear nearly as wide, where an
open ear stands out of a narrower jaw) has its bud in it under the hair and nothing of it drawn: drawn on the hair it was a
bud stuck on a wig through its strands. So on Kagami as a man they are seen, on Kagami as a woman, under her bob, they are
not, as in life. Putting them in or taking them out is a gesture of a second: the right hand rises (the arm's hold that
holds an umbrella, `rig.hold`, by a share `rig.holdW` that rises and falls), the fingers reach the ear, the buds appear or
go as they are there, and the hand comes down. `tools/earbud_shot.js` (desktop and phone, both people) takes the gesture
at its three moments and each head close from both sides and in front.

**On a phone.** On any touch screen the radio is a media element's (`audio.js` `tune`, `?radio=el|web` to pick), as a
phone's music is ("A phone's music"): the system's own player decodes the file in another process, a few seconds ahead,
whatever the page does, and nothing of it is the page's audio thread's. One tune at a time: the radio's song lets the
loading cue's bed go, and a station turned lets the last song go over 1.2 s. Its volume is the radio's to set where the
browser lets it (Android); where it does not (an iPhone), the file's level is the level, the chase camera is heard as the
cabin, and the radio stops when you step out rather than play at full through the glass. A file is streamed by the
element, not decoded whole: measured on a bare page with the radio alone (`tools/radio_check.js`, Chromium as a phone),
the browser holds 7 to 9 MB more with a station playing than with it off. With a mouse one song at a time is decoded on
the context, and the next fifteen seconds before the end, begun on the same sample as the last one ends (no gap, as a
station has none): 26 to 36 MB more while one song plays, 64 MB in the fifteen seconds that hold two (a 124 s song is
about 48 MB of samples at 48 kHz); all of it let go when the radio is. A song joined is put where the station's clock is
once it is ready to play, not where it was when asked: a slow decode or a slow load joins the next song if the station
has got there (an element is put there by a seek, which the host must answer with byte ranges: GitHub Pages and Vercel
do, python's `http.server` does not, so `tools/radio_check.js` serves the page itself).

**Checked.** `tools/radio_check.js` (desktop 1440×900, phone 390×844; `HOUR=night|blue|live`) measures the radio's memory
by itself, then plays it at the wheel: on with its card, round the dial through every station and Off with a still of
the card at each, a station joined where its clock is, a song taken to its end followed by the next with its card, the
cabin against the chase camera, out of the car beside it and forty metres off, and a taken car's station over 800 cars.
`node tools/radio_files.js` (with the static checks) holds the list and the files to the synthesiser: the same stations
and songs, rendered from the synthesiser as it is now (its hash in `stations.json`), every station and song with its
words in three languages, the files under 16 MB together. `tools/walk_play.js` has its beat at the wheel of your car (on, the dial to the next with its card, round
to Off and on again, heard through the glass once out). `python3 tools/audio_thread_check.py` holds that the radio adds
nothing that waits on another thread (no new element: the pool's three; no node outside the context's own). Not checked:
heard on an iPhone's speaker or any real device; Safari; how the radio sits against the street at every place (it is
mixed at -18 LUFS and the street ducks for nothing).

## Listened to

Issue 7: the sound had been checked by level and timing, cue by cue, and never heard through. It is now recorded
through, the episode from the loading screen to the last card, as a player hears it, and read for what grates.

**How it is recorded.** `tools/sound_rec.js` plays the episode with `tools/story_play.js` unchanged, in a browser
whose every AudioContext is tapped where it meets the speakers (`tools/sound_tap.js`, added to the page before its own
scripts): a gain in place of `destination`, into an AudioWorklet that copies what it gets to the harness. The
worklet runs on the audio thread, so a busy main thread loses nothing; each block carries the context's frame and its
output timestamp, so two contexts land on one timeline. The same worklet keeps the level every 512 frames of the score
(before the duck), the street with the score (after it) and the story's own bus, each also round 2 kHz, so what masks
what can be read afterwards; and the page posts what it asked the sound to do (cues, voices, the Stop, the score's
state and stings) and the story's beats, on the same clock.

```
NODE_PATH=$(npm root -g) DRAW=300 xvfb-run -a node tools/sound_rec.js out/desktop 1440x900
NODE_PATH=$(npm root -g) DRAW=300 GESTURE=1 xvfb-run -a node tools/sound_rec.js out/phone 390x844
node tools/sound_page.js out/page desktop-before=... desktop-after=... phone-before=... phone-after=...
```

`GESTURE=1` gives the page no sound until it is touched, and touches the loading screen once, as a player does; the
recording fails if the sound is not running after it. No stills are taken (`SHOTS=1` to take them): on a software
renderer a still holds the main thread for seconds, and the score, which writes its notes 300 ms ahead from a timer,
drops them in the hold. The main thread's remaining stalls (a timer asked for every 100 ms that came 350 ms late or
more) are recorded, and what falls in one is listed apart, not counted: it is the test machine's, not the game's.

**What is listened for** (`tools/sound_analyse.js`, run by the recorder; alone: `node tools/sound_analyse.js out/desktop`):

| | Measured as | Counts as grating |
|---|---|---|
| A click | the waveform's second difference against the 20 ms round it | 30 times its neighbourhood and over 0.02, and not within half a second of a mechanism's own cue (the shutter's curtains, the strap, the ratchet) |
| A cue that strikes | the level of 6 ms against the 60 ms before it | 20 dB up to over −42 dBFS (listed), 30 dB (grates) |
| Clipping | the float samples before the 16-bit clamp | any at full scale, any peak over −1 dBFS |
| A dropout | digital silence in the recording once the sound has run three seconds | 20 ms or more |
| A loop seam | the loading cue's join against the same window at twenty places in its turn | a step half as big again, or a level step over 6 dB |
| A voice under the score | each tick of type (a `voice` call, a key of the preface) as what it adds to the story bus round 2 kHz, against the street and the score in that band while it sounds | a line whose median tick stands less than 6 dB over them |
| A level that jumps | momentary loudness (BS.1770 K-weighting, 400 ms, every 100 ms) | up 10 LU in half a second (not out of silence), or down 14 |

`tools/sound_page.js` makes a page of two runs: each recording whole as an MP3, its loudness from the first card to
the last over the story's beats with the findings marked, the findings side by side, and the same moments of each
(the preface, the opening's end, the first line, the first Stop, the first photograph, time running on) found by what
the story did, so that two runs at different paces line up.

**What it heard (November 2026), and what was done.** Main as it was, recorded through on a desktop and a phone, then
this change (`tools/sound_page.js` of the four runs is the page the owner listened to):

| | Desktop before | after | Phone before | after |
|---|---|---|---|---|
| Clicks | 2 | 0 | 1 | 0 |
| Lines whose ticks are under the score | 28 of 39 | 12 of 43 | 33 of 39 | 19 of 49 |
| Ticks over the bed round 2 kHz, median | +1.1 dB | +10.5 dB | −1.4 dB | +7.6 dB |
| Peaks over −1 dBFS, samples at full scale | 0, 0 | 0, 0 | 0, 0 | 0, 0 |
| AudioContexts | 3 | 1 | 3 | 1 |

- *Voices under the score.* The type's ticks (a line's `voice`, the preface's `key`) were set by their level alone, and
  in the mix they sat 3 to 11 dB under the score in their own band. They are 13 dB up (the keys 12), the duck is 8 dB
  (was 5) and comes in in 25 ms (was 50), and the preface's keys duck the score as a line does.
- *The opening ended on a cut.* Its render stops at its length plus two seconds while the last chord and the room
  still ring, and the fade at its end (three seconds) outlasted what was left: a step of 0.07 as the prologue began.
  `film-score.js` fades the render's last 1.5 s.
- *Two more AudioContexts.* The opening's and the flight's scores each made one of their own (`overture.js`): one a
  phone (iOS) leaves suspended when it is made outside a touch, and one the Sound switch and the duck did not reach.
  They play on the game's context, through the music bus, at the level they had.
- *Cues that struck.* The postmark's thump rose 30 dB over a stopped street in 12 ms, with the score's note under it;
  the finder's catch as the camera comes up rose 22. The thump is 6 ms in and 3 dB lower, the slap 3 ms in, the catch
  6 dB down.
- *A sample's tick* where a cue's later layer began (the goal's second breath, 80 ms in): three in each run. Every node
  of a cue is silent, and its filter at its frequency, from the moment it is made; none since.
- *A touch.* The sound resumed on a pointerdown or a key; the spec and WebKit count a touch at its end. It resumes on
  any pointerup, touchend, click or key, and when the page is seen again (iOS leaves a context interrupted). Chromium's
  phone emulation started on the first tap before and after; Safari was not run.
- *A typed line* (the preface's keys, a tick for every second letter) was the same tick each time, a machine gun
  once it was loud enough to hear: no two are alike now (a few per cent of pitch, a few dB, one in five struck
  harder), and two never come within 45 ms.
- *Stops before silence.* The held choir was stopped 3.2 s into a fade with a time constant of 0.9 s (31 dB down), the
  loading cue at five time constants: both now wait for eight.

Still marked and listened to: the rises left are the story's own cues over a stopped street (time running on, the
stings for a turn and a right answer, the stamp with the score's note, the frame found), 11 to 14 LU in half a second,
each rising over 25 ms or more and peaking under −20 dBFS: the moments, heard over the hush, as they are meant to be.
A third of the lines, in the score's fuller bars, stand over it by less than 6 dB. Counts move between runs with the
software renderer's pace. Main with the story's later calls (the ghost when the clear umbrella turns, a goal on a
choice, found and the score's note when two prints argue in the roll) was recorded through again on a desktop: no
clicks, no dropouts, nothing over −1 dBFS, ticks a median 7 dB over the bed. `wrong` on the fail card, which a played
route does not reach, was recorded alone: clean. Not checked: a real GPU or audio device, Safari or iOS, a phone's own speaker, headphones.
