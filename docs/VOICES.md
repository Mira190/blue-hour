# Voices and faces: the plan

Issue 10 names faces that hold a close shot and recorded Japanese voices with English text as the largest single
step in how the story is received. Neither can be finished in a container: a voice is a person in a booth, and a face
is judged on a real GPU at the distance the story frames it. This page is what can be decided before that: what the
story needs, what is adopted from the open work that runs in a browser, the licences, and the order of the work. The
work itself is issue 11 (voices) and issue 12 (faces).

## What the story has now

- Every line is text, typed in at 55 characters a second (`web/game/hud.js` `dialogue`), with a voice of its own
  under it: not words, the sound of someone saying them, a pitch and a breath per speaker (`web/game/audio.js`
  `voice`, set in `web/game/story.js` `voiceOf`). Someone of 1964 is heard twice, the second fainter.
- Every line is kept in the log of the evening (`web/game/log.js`: L, a pad's View button, or from the roll).
- The people are Microsoft Rocketbox avatars (MIT; `web/assets/people/LICENSE-Rocketbox.txt`), built by
  `blender/build_people.py` with their bodies' skeletons and clips. The speaking cast's faces move (issue 12, below:
  blinks, eyes, brows and a jaw while a line is typed); the crowd's do not.

## Voices

**What is wanted.** Each character's lines recorded in Japanese by a Japanese actor, with the English on screen as
subtitles; Kagami's lines stay unvoiced (the player's own words are read, not heard). About 140 lines in episode one,
under 15 minutes of finished audio. The typing of a line follows its recording: a line's text is shown whole as its
audio starts, so the reader is never held to the speaker.

**What is adopted, and the licences.**

| Need | Adopted | Licence | Notes |
|---|---|---|---|
| Recording | Professional actors through an agency, recorded at 48 kHz, 24-bit, dry (no room), one take per line chosen | A buyout contract per actor: use in the game and its trailers, worldwide, no term; and no use of the recordings to train or clone a voice | The owner's decision: money and a contract (AGENTS.md, Ask only) |
| The script for the booth | Generated from the episodes in `cities/shibuya/city.json` `game.story`: one row per line, its speaker, the English, the Japanese, the beat and what the speaker knows at that moment | Ours | A tool to write it: `tools/voice_script.py`, issue 11 |
| Translation | A native Japanese writer, from the English and the story bible (STORY.md), not machine translation | Work for hire | Sumiko's first words each evening are already Japanese |
| Delivery to the browser | Opus in WebM at 48 kbit/s mono (Ogg Opus where Safari needs it), one file per line, fetched when the frame before it begins | Opus: BSD; WebM: BSD | About 2.5 MB for the episode; nothing loads before it can be heard (docs/PERFORMANCE.md) |
| Loudness | The cues' rule (docs/SOUND.md): −24 LUFS integrated at home, dialogue the anchor the street and the score duck under | ITU-R BS.1770-4 | `tools/sound_render.js` measures it |
| Timing for the mouths | Rhubarb Lip Sync, offline, from each line's audio and text to mouth shapes with times | MIT | Its recogniser is English; for Japanese it is run in its phonetic mode, which needs no language model. Checked against a forced alignment from the Montreal Forced Aligner (MIT) and its Japanese model where a shot holds on a mouth |

**Not adopted.** Synthetic voices for the finished story: the owner asked for recorded ones. A synthetic Japanese
voice could stand in while the script is tried (VOICEVOX's characters each carry their own terms of use and a credit;
the code of Style-BERT-VITS2 is AGPL and its models vary): only as a placeholder, never shipped, and each model's
terms read before it is used at all.

## Faces

**What is wanted.** A face that holds the story's closest shot (the afterimage's head and shoulders at the
lower third, about 2 m from the lens): eyes that blink and look at the player, a mouth that follows the voice, brows
that move with what is said. Not a new cast: the same Rocketbox people, given faces that move.

**What is adopted, and the licences.**

| Need | Adopted | Licence | Notes |
|---|---|---|---|
| Blendshapes on the Rocketbox heads | HeadBox (Volonte et al., 2022): ARKit-style blendshapes and visemes made for the Rocketbox library | MIT, as the library | Built into `blender/build_people.py` for the speaking cast only; the crowd keeps faces without morphs (memory: docs/PERFORMANCE.md) |
| Morph targets in the browser | three.js `morphTargetInfluences` on the skinned mesh, in the glTF the build already writes (`export_morph=True` for the cast) | MIT | Visemes as morph targets, driven per frame from the line's Rhubarb track |
| Eyes | A look-at laid over the clip after the mixer has posed the head, taken off before the next frame (AGENTS.md: a pose laid over an animation), saccades and blinks on a timer | Ours | The same pattern as the guide dog's head (`web/game/companion.js`) |
| Skin at a close shot | three.js `MeshPhysicalMaterial` with sheen and a thin subsurface term (`transmission` off), a detail normal from the Rocketbox textures | MIT | Judged on a real GPU against a photograph of a face at the same distance and light, at dusk and at night |

**Not adopted.** MetaHuman (its licence ties the assets to Epic's terms and its faces are far beyond a phone's
budget), photogrammetry of real people (a likeness needs a release, and the story's people are not real ones), and a
face generated from a photograph of anyone.

**What landed (issue 12, November 2026).**

- *The shapes.* Every Rocketbox avatar in Microsoft's repository has a `*_facial.fbx` beside its `*.fbx`: the same mesh
  with HeadBox's 176 shapes (15 visemes `AA_VI_*`, the 52 ARKit shapes `AK_*`, FACS action units `AU_*`, HeadBox's own
  `HB_*` and VIVE's `SR_*`). `pipeline/fetch_rocketbox.py` fetches it for the head each speaking character wears
  (`face_cast`: the story's people, the NPCs a frame meets, the walk's talkers, and both Kagamis), and
  `build_people.py` `add_face` lays fourteen of them on the built mesh: the offsets read on the facial mesh, moved where
  `swap_head` moved the head, and matched vertex to vertex (a head is a copy of that mesh). Each eye's or side's pair is
  summed into one (`eyeBlink`, `eyeSquint`, `eyeWide`, `browInnerUp`, `browDown`, `browOuterUp`, `mouthSmile`,
  `mouthFrown`, `mouthPress`) with five visemes (`viseme_aa`, `_E`, `_O`, `_U`, `_PP`: what Rhubarb's mouths A to F map
  to). The face is a mesh of its own, so the body carries no shapes (PERFORMANCE.md, "The speaking cast's faces").
- *Eyes and blinks* (`web/game/face.js`). The eyes turn with their bones (`Bip01 LEye`, `REye`, which every Rocketbox
  head has), laid over the clip and taken off before the mixer as AGENTS.md asks; each timer runs on the frame's own dt,
  so a held world holds every face (`tools/face_check.js`: five seconds of stills with time held, nothing moves). Gaze in
  saccades: a jump of a few hundredths of a second, then still; held on a face it goes between its eyes and now and then
  its mouth; a speaker's eyes leave for a moment as a line begins (gaze aversion); without a target they wander a little.
  Eyes go 19 degrees each way, 13 up and 18 down before the head would have to turn; the lids follow the eyes down. Blinks
  every 2 to 6 s, more often while speaking and at a phrase's end, one in eight doubled, often with a big saccade; 70 ms to
  close, 130 to open.
- *Expressions at the lines.* Each speaker has a temper under every line (`TEMPER`: the detective's set mouth, Mizuno's
  small smile), and a line's words lay a mood over it (`CUES`: grief draws the inner brows up and the mouth down, a refusal
  sets it, something kind smiles; a question lifts the brows), eased in over a third of a second, with a lift of the brows
  as each line begins. While a line is typed the jaw opens and closes a syllable at a time (4 to 5 a second), each shaped by
  the vowel being typed (kana too), the lips meeting before an m, b or p, shut at a comma or a stop: a placeholder for the
  recorded mouths, which replace it from Rhubarb's track (issue 11).
- *Who is animated.* The one whose line is on screen, the player (in a talk, or with the camera close), and the nearest
  one other within 8 m of the camera on a phone (two within 14 m on a desktop); the rest keep still faces (`game.js`
  `faceChoose`).

**Prior art surveyed, and what was taken.** Nothing below is copied; the ideas are.

| Work | Licence | Taken |
|---|---|---|
| HeadBox (openVRlab/Headbox; Volonte, Ofek, Jakubzak, Bruner, Gonzalez-Franco, IEEE VR 2022 workshops) | MIT, as Rocketbox | The shapes themselves, as Microsoft ships them in each avatar's `*_facial.fbx` |
| three.js `morphTargetInfluences` and its facecap example (ARKit shape names on a glTF head) | MIT | ARKit names for the shapes, one dictionary shared by the face's meshes |
| TalkingHead (met4citizen, three.js; lip-sync from text or a voice's visemes, blinks, eye contact, head moves) | MIT | Visemes driven from the text's letters while there is no recording; looking at the listener, and away while finding words |
| three-vrm (pixiv) `VRMLookAt` (bone or expression appliers, range limits) and its examples' automatic blink | MIT | Eyes turned by bone within a range, the lids following the eyes' pitch; a blink as one weight eased closed and open |
| Lee, Badler and Badler, "Eyes Alive" (SIGGRAPH 2002), and the literature on blink rates in conversation | (a paper) | Saccades as jumps with still intervals between them, more blinks while speaking than listening, blinks with large gaze shifts |

**Still open.** Skin at the lower-third distance, judged on a real GPU against a photograph at dusk and at night (a
software renderer here can't judge skin, nor the timing of a blink on screen); the mouths from the recordings, after
issue 11.

## The talks as a whole (December 2026)

A review of the walk's and the story's talks found that ten who speak had no face at all: Saki, Rie, Haru and Mr Kuze
(the regulars), Nagi, Aoi, Ren, Chloe, Sam and the second Haru (the walk's people), and the strangers of the street's
moments (`happen.js`) and the konbini. Their heads were the crowd's: no shapes, so no blink, no mouth, eyes fixed in a
stare. **The cause** was the list of faces (`pipeline/fetch_rocketbox.py` `face_cast`), which read speakers from the
story and from the walk by the keys `npc`, `by` and `who` only, and never read the regulars' script, a story's giver, a
person with idle lines or a street moment; and the list of models (`npc_cast`), which read the reef's scripts (gone with
the archive) instead of the game's, so the regulars' and strangers' models had been built once by hand and a full build
would have deleted them. Both now read every place a person is named: the city's whole game and every script under
`web/game/`, and every one of those people with words gets a face. Held by static `people` (`tools/people_contract.py`:
each who speaks has a model with the face's shapes; counterexample `static.people_faces`).

**What a Rocketbox person carries**, read from the built models' joints: eye bones (`Bip01 LEye`, `REye`), lid bones
(`LEyeBlinkTop`, `LEyeBlinkBottom` and the right's), a jaw (`Bip01 MJaw`), a tongue, the mouth's corners and lower lip,
and three brow bones a side, on every avatar, crowd included; and, in Microsoft's `*_facial.fbx` beside each avatar,
HeadBox's 176 blendshapes (above). So a head without shapes can still blink and open its jaw by bone: a cheaper face for
the crowd, if one of them is ever to speak at a distance, without the shapes' memory.

**Surveyed for the rest of a talk** (performances and the camera), what was taken and the licences:

| Work | Licence | Taken |
|---|---|---|
| A mouth from the text, not from phonemes: TalkingHead's text-to-viseme rules (met4citizen) are per language (English, Finnish, ...) | MIT | Not the rules: a phoneme model of English is wrong for kana and hanzi, and the page speaks three languages. The jaw opens a syllable at a time as the line is typed, shaped by the vowel only where the script writes one (Latin vowels, kana), open-and-shut for hanzi, and shut at punctuation (`face.js`, as above) |
| Cassell, Vilhjalmsson and Bickmore, "BEAT: the Behavior Expression Animation Toolkit" (SIGGRAPH 2001) | (a paper) | Behaviour timed to the text: a beat gesture on the new information of a long line, brows with emphasis, gaze away at a turn's start and back at its end |
| Maatman, Gratch and Marsella, "Natural behavior of a listening agent" (IVA 2005); the backchannel literature | (a paper) | The listener nods at the speaker's pauses (a comma, a stop) and shifts weight now and then, never on every pause |
| Ruhland et al., "A Review of Eye Gaze in Virtual Agents, Social Robotics and HCI" (Eurographics STAR 2014); Itti, Dhavale and Pighin (2003) | (papers) | Saccade sizes and rates, the head following a large gaze shift, blink with a big saccade (in `face.js` since issue 12) |
| SmartBody and BML (USC ICT) | LGPL / open | The vocabulary (a gesture's stroke on a word, a nod, a gaze shift), not the code: it is a C++ engine, not a browser one |
| He, Cohen and Salesin, "The Virtual Cinematographer" (SIGGRAPH 1996); Arijon, *Grammar of the Film Language* (1976) | (a paper, a book) | Conversation as idioms: an establishing two-shot, then singles and over-the-shoulder shots, the 180 degree line kept, a cut at a change of speaker, a closer single for the line that turns the talk (`talkcam.js`, issue 15) |

**What landed with it.** A listener nods at the speaker's pauses (a comma, a stop), with a chance of under a half and
never twice inside two seconds; a speaker's head beats once on a line over 60 characters, at its first capital or kana
word past the first third (`face.js`, the head's pitch laid over the clip and taken off before the mixer, as the eyes
are; the listener is given the line it hears, `game.js` `faceChoose` `heard`). The walk's check holds a talk's face to
it: at Taro's talk on the roof, `tools/talk_mouth.js` (from `tools/walk_play.js`, walk4) fails if no face is chosen as
speaking, if the mouth does not open while the line is typed or is not shut half a second after, if the lids do not
close once in eight seconds, or if the head or the eyes move with time held (counterexamples `walk.mouth_still`,
`walk.mouth_after`, `walk.no_blink`). `tools/talk_face_shot.js` takes stills of Saki's and Taro's faces through a line: before (top row of each, Saki without a face) and after, `docs/images/talk-faces.jpg`.

**The eyes at rest.** A Rocketbox head keeps its lids where its artist left them, and nine of the speaking cast's
heads, all women's, had the upper lid above the iris (+0.4 to +1.8 mm of white over it: Saki's, Rie's, the clerk's):
white all round the iris, a stare that read as shock whatever was said (the coordinator's review of the sheet). The
build measures it on each head's facial mesh (`build_people.py` `lid_rest`: the eyeball as its eye bone carries it, the
iris's top at 0.48 of its radius over the middle, the lid's edge as the dozen vertices its blink moves furthest) and
lowers each upper lid into the face's rest until it covers 1.5 mm of the iris, never raising one; the blink is what is
left of the way down, so shut is shut as before. Every faced head's measure is in `people.json` `lids`, and
`people_contract.py` fails on a face whose lid at rest covers less than a millimetre (counterexample `static.lids_wide`).
The men's heads were already 2 to 3 mm over; the lids follow the eyes down as before (`face.js`). Saki before the lids (first) and after (two), Rie, Nagi, Taro and the konbini's clerk: `docs/images/talk-faces-lids.jpg`.

**Who speaks outside the box.** The konbini's clerk spoke only in the shop's caption, and was whichever crowd head was
loaded, most of them without the face's shapes: a face that never moved as it thanked you. The clerk is now one with a
face (`people.faced`), and what it says is given to its face (`game.js` `faceSpeak`: typed at the dialogue's pace from
when it is said, the eyes on the lens; `konbini.js` `clerkSay`).

**Not adopted.** Audio-driven lip sync (Rhubarb, wawa-lipsync, Oculus' visemes) waits for the voices (issue 11); a
learned gesture model (Gesticulator, the GENEA challenge's systems) needs speech audio and a GPU on the server.

## The order of the work

1. The script for the booth from the episodes, and its translation (no money spent until the owner says).
2. The faces' blendshapes and eyes, judged on a real GPU at the lower third: they make the story better even before
   it has voices.
3. The recordings, the delivery and the loudness; the typing of a line follows its audio.
4. The mouths from the recordings.

Each step adds its beat to `tools/story_play.js` (a line's audio requested and played; a face's morphs moving while
it speaks) and its stills beside the existing people in the same shot.
