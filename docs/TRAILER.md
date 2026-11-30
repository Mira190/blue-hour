# The trailers

Two films made from the game itself, frame by frame: **Blue Hour**, the story's trailer (about 110 seconds), and
**Walk Shibuya**, the map with no story in it at any hour and under any sky (about 80 seconds, with no face near the
lens: the owner's ask, November 2026). Nothing in them is painted over or composited from elsewhere: every picture is
the page as a player's browser draws it, from cameras a player's cannot reach, and every sound is synthesised from the
same shot list, so each hit falls on its cut.

| | |
|---|---|
| Shot lists | `tools/views/trailer-story.json`, `tools/views/trailer-walk.json` (the shots, their type and the score's cues) |
| Director | `tools/trailer/director.js`, run inside the game page: the camera, the clock, the world's pace, the grade, the cast, the type |
| Score | `tools/trailer/score.js`, an OfflineAudioContext in a blank page: every instrument synthesised, no samples |
| Runner | `tools/trailer.js`: stills, the film, the score and the cut (ffmpeg); `tools/trailer/render_score.js` renders a score to a wav |
| Short cuts | `tools/trailer_short.js` and `tools/views/short-*.json`: the films cut again for a phone held upright, from their frames |

```bash
python3 -m http.server 8800 --directory web &
xvfb-run -a node tools/trailer.js tools/views/trailer-story.json --stills --k 0.5        # a still of each shot
xvfb-run -a node tools/trailer.js tools/views/trailer-story.json --stills --shots girl   # one shot
xvfb-run -a node tools/trailer.js tools/views/trailer-story.json                         # the film, its score, the cut
xvfb-run -a node tools/trailer.js tools/views/trailer-story.json --from dog --to meet    # those shots again
node tools/trailer.js tools/views/trailer-story.json --score                             # the score alone
node tools/trailer.js tools/views/trailer-story.json --cut                               # the cut from the frames on disk
```

The film is drawn at 1920×804 (2.39:1, the scope frame) and padded to 1920×1080 by the cut, with a fine grain laid on in
motion and the score under it; a 720p copy is made beside it for a phone. On a session's machine (four cores, Mesa's
llvmpipe) a frame takes about 3.5 seconds, so a film of 75 seconds of picture takes about 1¾ hours; a card on black
costs almost nothing. Frames are numbered by the film's time, so `--from`/`--to` films a few shots again into the same
folder and `--cut` puts the whole together.

## What a blockbuster trailer does, and what is taken from it

| Craft | What it does | Here |
|---|---|---|
| Three movements | The world as it is; the thing that breaks it; the stakes, cut faster and louder to the title | Story: the crossing at the blue hour; the Stop and the girl of 1964; the seven frames counted down to the last. Walk: golden hour; the city lit; rain and a storm to the night |
| The cold open | A held picture or a black card and one sound before any music | A card at 17:14 over a low boom; the walk opens on its coordinates |
| Cards between pictures | Two to four words each, wide-tracked, one idea a card, the tracking breathing open while it is up | The story's own card style (`web/game/story.css` `#g-story-card`: amber mono eyebrow, a rule, Zalando Sans Expanded 200 in caps) extended to the trailer's cards, title and closing plate |
| The cut that stops | Silence is the loudest sound: everything drops out on the turn | The shutter on the Stop, then nothing but a sub falling away and a glass chord; the city's air is taken out with it |
| The braam | Low brass in octaves, the filter opening and closing (after *Inception*, 2010) | Synthesised: saws an octave apart, driven, under a swept low-pass |
| The countdown montage | Short shots on a grid, each cut on a hit | The story's own clock: the frames left on the roll, 6 to 1, a shutter and a hit on each card, every cut on a 120 bpm grid |
| The title drop | After the climax, a beat of black, then the title on the biggest hit | 1.1 s of silence, then the title with an anamorphic streak on a hit and a braam |
| The button | One quiet moment after the title, often a line | The girl at her kerb in the held rain: *Sixty years I have stood on this kerb. I was not waiting for you.* |
| The scope frame, grain | 2.39:1, a film's grain | Drawn at 2.39:1, grain in the cut (`grain` in the shot list), not in the picture the encoder compresses |

Learned from the craft, not copied from any film: no music, picture, type or line of another work is used.

## How a shot is made

Each shot is data (the header of `tools/trailer/director.js` lists every field): a camera move (an orbit, a dolly, a
curve, or a black card), the hour (minutes after the blue hour on the story's date, a named light, or two of them for a
time-lapse), the weather and lightning, the world's pace (1 running, a fraction for slow motion, 0 for time held), the
Stop (the ring, the cold drained street of `story.css` `#g-story-veil`, the air held: `web/game/stopfx.js`), the crowd
(gathered at the Scramble's kerbs, or put round a point, with a wedge in front of the lens kept clear), the signal's
red and green, the story's people (`storyFigure`: an afterimage moves in a stopped world; it can walk, turn to the lens,
or be there only once time stops), the dog (`web/game/companion.js`), a thing of 1964 formed out of grain
(`web/game/past.js`), the helicopter along a path, a train due past a point, depth of field and the camera's motion blur
(`atmosphere.js` camFx), a trim on the hour's own grade, a hand-held drift, a hit felt in the lens, fades and flashes,
and the type.

What the game itself would do is kept: the light and grade for the hour (`atmosphere.js`), its night tone, bloom and
ambient occlusion, its flare when the sun is in the frame (a shot with no `grade`), the crowd, traffic and signals as
they run, the rain and the wet street. Under a harness the game's camera, clock and pace are the director's: the page's
`requestAnimationFrame` and `performance.now` are held by `tools/film/clock.js`, and each frame is given exactly the
world time the shot asks for (none while time is held). The governor is pinned (`?gov=1/1`), so no frame is drawn at a
lower resolution because the last one was slow.

Before a shot is filmed its set is built: the world is simulated for its `preroll` (a crowd mid-crossing, the green
already given), and frames are run without being drawn until the hero level and the characters it needs have come (a
texture goes up a frame, and a drawn frame takes seconds here). A frame is read through the DevTools protocol
(Playwright's own screenshot waits for the page to settle: two seconds a frame).

## The short cuts

For a phone held upright (a short-video feed: 9:16, 20 to 30 seconds), each film has a short cut made from its frames
already on disk, with no filming: `tools/trailer_short.js` and the cut lists `tools/views/short-story.json` (28.5 s)
and `tools/views/short-walk.json` (23 s).

```bash
node tools/trailer_short.js tools/views/short-story.json --film-frames <the film's frames> [--stills 0.5,9.6]
```

| Craft of the feed | Here |
|---|---|
| The first second decides | The story opens on the Stop itself (the crowd crossing, the shutter, time held); the walk on the drop from SHIBUYA SKY's edge |
| A line on screen over every picture | A hook line above the picture for each segment, held over the next while it is the same thought (`head`) |
| Cut on the beat | Every segment a multiple of half a second at 120 bpm, a hit or a shutter on each cut, a push in on the hit (`punch`) |
| Faster, not slower | A stretch of a shot played at its own pace or faster (`speed`): a time-lapse at three times, a crowd at one and a half; never slower, which would show a frame twice |
| The screen filled | A 4:5 window of the film, cropped round its subject (`cx`, or a pair of them to follow it across the frame: the two of the story's meeting walk in from the edges), over the same picture blurred to the edges; the cards drawn again for the upright frame |
| The app's own buttons | No type in the right edge or the bottom of the screen, where the feed puts its buttons and caption |
| A drop on the title | A riser into the last frame's flash, a beat of nothing, the title on the biggest hit |

The film's own type is in its frames (its subtitles, centred, stay inside the window; a card over a picture is not
used, its words would be cut), so the short cut takes its stretches where the film has none or only a centred line.

## The score

`tools/trailer/score.js` renders the shot list's `score.events` in an OfflineAudioContext at 48 kHz: a felt piano (the
story's own motif, `game.overture.score.motif`, in its key), a drone, the braam, impacts, risers and reversed cymbals, a
taiko ensemble and a low string ostinato on the montage's grid, a choir, string swells, a rangefinder's shutter and its
film advance, the Scramble's crossing calls (the chick and the cuckoo), the city's air, rain and thunder. An event's
time names a shot (`"meet@0.909"`: that far through it), so a shot made longer moves its sound with it. It is mixed
through a glue compressor and a limiter, high-passed at 30 Hz, and set to -1 dBFS. The story is in C♯ minor, the walk
in E Lydian. This is a tool, not the game: none of it runs in a player's page (the game's own sound is
`web/game/audio.js`, which keeps the rules for a phone's audio thread).

## The night promo

**Walk Shibuya, after dark** (`tools/views/promo-night.json`, about 51 s with its cards): a trailer for the walk (the map a
player is given with no story in it, the title's second way in), for the owner's asks of 29 November 2026: a promo of
Shibuya's towers at night, mostly from the air, its look after the skies of Makoto Shinkai's films; then held to a
Hollywood trailer's bar, the walk its subject, scenery and no person near the lens (the crowd only from high above).
Drawn at 1920×1080, the full 16:9 frame (the frame those films are made in is 1.78:1, not scope), so the cut's pad is a
no-op and the 720p copy is made beside it as before.

```bash
xvfb-run -a node tools/trailer.js tools/views/promo-night.json --stills --k 0.5    # a still of each shot
tools/job.sh run promo -- xvfb-run -a node tools/trailer.js tools/views/promo-night.json
```

Three movements, from first principles: what the walk offers is to be in Shibuya at any hour, under any sky, on foot or
from the air, so the film arrives, makes that promise in three cards, and descends into the city to the title.

1. **The arrival.** No music and no words: a Yamanote train glides into Shibuya along the Scramble's east side at the
   blue hour, seen from above the crossing, under the city's air and the wheels, a low swell rising and cut to nothing
   for the last half beat (the hook of an earlier storyboard of the owner's, "Next Station: Shibuya", 13 November 2026).
   A next-station caption and a synthesised announcement were tried here and taken out at the owner's word: the
   synthetic voice stood out against a picture this quiet, and the caption box sat on the picture like a game's HUD.
   The first hit cuts to the towers against the west's last light.
2. **The promise.** ANY HOUR: a time-lapse from off SHIBUYA SKY's edge down onto the Scramble, the blue hour into night,
   and the crossing from 100 m straight down. ANY SKY: a storm over QFRONT, lightning, the streets running with rain;
   the roof of Scramble Square after it. FROM THE AIR: behind the helicopter as it flies toward the towers.
3. **The descent.** From 700 m down onto the Scramble on everything the score has, a beat of nothing, the title on the
   biggest hit, the closing plate.

What was cut from the earlier proposals, and why: data cards ("48,000 buildings": a specification, not a feeling); any
shot of people close (Hachiko's crowd, Center Gai, the kerb); a camera sliding along the viaduct between flat walls with
no train in it; any aerial frame whose horizon shows the map's edge (below).

### The upright cut

`tools/views/promo-night-upright.json` (27 s, 1080×1920, its copy 720×1280): the night promo for a phone held upright,
filmed again with upright cameras rather than cropped from the wide film (a crop of a wide aerial keeps a third of its
width and none of its sky). The runner cuts an upright film into 1080×1920 and the director sizes its type by the
frame's width there, where a title sized by the height ran off both edges. In a feed the first second decides, so it
opens on the dive on a hit with no cold open; the cuts shorten as the drums come in, the storm's thunder is the turn,
the ascent with the searchlights is the longest shot, then half a second of silence and the title. A look up at
Scramble Square's crown into the night's lit clouds was filmed for it and cut: the cloud cover that reads best at night
is 0.6 (0.3 left dark blotches, 0.9 a flat grey sheet), but the crown was a dark wall and stalled the cut.

### The visibility sweep in a film

The night promos were first filmed with `query: "vis=off"`: from 200 to 600 m up whole blocks were missing, their
pale ground and their trees left standing (issue 279). The cause was the director's: it places the game's camera
inside the draw (`director.js` `atmos.render`), and the sweep had judged the camera where the game's step left it,
in the street. Since issue 279 each draw of the city is judged from the eye it is drawn from (`visibility.js`,
docs/PERFORMANCE.md), so the lists no longer turn the sweep off. `TRAILER_QUERY=vis=off` still compares.

### What the look learned, and from what

Surveyed from what is public about the photographic stage (撮影, *satsuei*: the compositing pass where light, lens and
grade are laid over the drawn picture) of the Japanese animated films best known for their skies and cities, Makoto
Shinkai's above all (*The Garden of Words*, *Your Name.*, *Weathering with You*, *Suzume*), from making-of interviews and
reviews. What makes the language, and what of it is done here with the game's own picture:

| In that craft | Here |
|---|---|
| The sky as the subject: wide frames with the horizon low, the sky taking half the picture or more | The towers against the west's last light (`p_west`); elsewhere the camera looks down, where the map's far edge would show (below) |
| A colour script from magic hour into night: the blue hour's deep blue and its warm horizon, then the city's own lights taking over | The shots in time order on 10 October, from the blue hour (time 0) to 75 minutes after it, a time-lapse in the roof's orbit |
| Saturated but soft light, never grey or blown; cool shadows, warm practicals | One grade trim for the whole film: saturation 1.14, the sky 1.2, a cool tint, bloom 1.3 (`grade`), on the game's own grade for the hour |
| Glints, bloom and flare on the lights; wet streets mirroring them | The game's bloom; the streets wet after rain with no rain falling (`weather: {cloud, wet}`) |
| Trains sliding through the frame, overhead wires, a carriage's interior as a world | The Yamanote train gliding past the Scramble into the station (`train` cue) |
| Slow high drifts, the held wide, rack focus | Linear and eased drifts at 30 to 700 m, no hand-held except a breath in the ride; no rack focus (the film's depth of field is fixed per shot) |
| Felt piano and strings rising to the title | The score's own felt piano, strings and choir in D Lydian, the city's air, bells for glints (`tools/trailer/score.js`) |

Learned from the design, not copied: no frame, composition, character, title, music or image of any film was used or
looked at frame by frame, and nothing was downloaded from one.

### The announcement (not in the film)

Tried in the arrival and cut (above); the cue stays for a later film. The line is synthesised, not recorded from a railway: Piper (`piper-tts`, MIT) with its `en_US-ljspeech-high` voice,
trained on the LJ Speech dataset (public domain), at a length scale of 1.12, into `tools/trailer/voice/next-station-shibuya.wav`;
the score's `voice` cue plays it through a carriage speaker's band. No railway company's recording and no station's
departure melody (a melody has an author) is used; the chime is three notes of the score's own bells. The display's
words are facts (the line, the station and its number, JY20). To make the line again:

```bash
pip install piper-tts    # and the voice from rhasspy/piper-voices: en/en_US/ljspeech/high
echo "The next station is Shibuya." | python3 -m piper -m en_US-ljspeech-high.onnx --length-scale 1.12 -f next-station-shibuya.wav
```

### Framing round the map's edge

From above the roofs a camera that looks at the horizon sees past the map's built city: the far city's blocks on a flat
brown ground that reads as a photograph (issue 273). So the aerial shots look down, the horizon out of
the frame, except where the horizon is the west's lit city and mountains.

## The score's instruments

The orchestra's parts are played by recordings where they are on the machine: the VSCO 2 Community Edition (Versilian
Studios, CC0 1.0), fetched by `tools/trailer/fetch_samples.sh` into `~/.cache/blue-hour/VSCO-2-CE` (about 1 GB, kept out
of the repository; `TRAILER_SAMPLES` points elsewhere). `tools/trailer/render_score.js` lists one recording a note,
the loudest layer, and serves them to the score's page; `score.js` plays each note from the recording nearest its pitch,
retuned, and holds it past its end by looping its middle. The parts: the strings by register (contrabass, cello section,
viola section, violin section, all sustained with vibrato) for `strings` and, softly with the horns, for `choir`; the
upright piano for `piano`, `motif` and `arp`, or the harp for an `arp` with `harp: true`; horns and trombones over a tuba
for `braam`, the synthesised sub kept under them; timpani and the concert bass drum under `hit`, `boom` and `drums`; the
glockenspiel for `bell`. The library names a note an octave low: its A3 sounds at 440 Hz (measured), so a note's MIDI
number is 12 x (octave + 2) + its pitch class. Without the recordings, or with `score.synth: true`, every part is
synthesised as before. The city's air, the rain, the thunder, a train, a rotor and the risers stay synthesised.

Why: every instrument of the first scores was an oscillator (saws and sines through filters), and no mix makes that
sound like an orchestra; the owner heard the score as cheap. Measured on the upright cut: the same loudness as before
(-12.2 LUFS against -11.9), its spectrum the uneven overtones of bowed and blown instruments, not stacked sine lines.

## Licences

Everything in the films is the repository's own: the map and its models (their licences are in `docs/BUILDINGS.md` and
beside each asset; the people are Microsoft Rocketbox, MIT, `web/assets/people/LICENSE-Rocketbox.txt`), the fonts in
`web/assets/fonts` (SIL Open Font License), and the sound, synthesised here, except the score's recorded instruments: the VSCO 2 Community Edition, CC0 1.0 (above), fetched at render time and not redistributed in the repository.

## What is not checked

The films are drawn by Mesa's llvmpipe, not a GPU: what a real GPU draws (its antialiasing, its precision) can differ a
little. They are filmed at the desktop tier. The story's dog is the remodelled Akita (`web/assets/animals/akita.glb`,
November 2026), filmed from its branch before it reached main; main now has the same model.
