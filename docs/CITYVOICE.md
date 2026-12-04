# The city's voice

On the walk the city talks back. Round the Scramble the big screens keep their programmes (docs/NIGHT.md, "LED
screens"), and a few times a minute one of them gives way to the crossing's own channel; the banners under them run its
news line; the night's news is what you did on the walk; the phone has a feed of your photographs that Shibuya answers.
Walk only: inside a story episode nothing of this is drawn, said or kept (`on()` is the walk's own `walkUi.walking`).

`web/game/voice.js` (`OEVoice`: the channel, the news, the phone's pages), `web/game/feed.js` (`OEFeed`: the feed). Both
are in the story's part (`contracts/parts.json`).

## Why

A place feels alive when what you do in it comes back to you from the place itself, in its own voice: a line on a
screen, a word on the radio, a comment under a photograph. It costs little and it is the cheapest way to tell a player
the world noticed. Shibuya's screens are among the most photographed sights in Tokyo, so they are where the city's voice
belongs. The rule for its tone: light, local, on your side. It notices, it is amused, it is never cross and never mocks
the player (a car taken is "a car sets off before its owner does"; the koban's whistle is "the green man is worth the
wait").

## Tsuji TV (辻テレビ)

*Tsuji* is a crossroads. The channel's pages, drawn in a canvas a few times a second while a screen shows them:

| Page | What it shows |
|---|---|
| ident | 辻 over a crossing's stripes, TSUJI TV, "the crossing's own channel" |
| weather | tonight's weather as the walk has it (`OEWeather.S`: its kind, temperature, wind), its next three hours, a chance of rain by its kind |
| clock | the walk's time and date, and the last Yamanote train's countdown (`game.js` `trainNext`, `game.json` `tonight.trains`); amber in its last 45 minutes, the first train after it has gone |
| ad | five local firms of the channel's own invention, two frames each: a pet insurer ("We're good at waiting"), an umbrella share that says one thing in the rain and another in the dry, a coffee shop that knows the last train, a rice-ball shop that knows your order, a bath house for the tired crosser |
| mv | a music video for the radio: a dancer, the stage's beams, a floor of bars on the beat, the track and its station. `create({ radio })` takes the car radio's `{ station, title, artist }` when it has one; until then three stations and songs of the channel's own |
| news | the last piece of news, in Japanese, with the player's language under it |
| photo | the last photograph you took, framed, with its likes from the feed |

Every SLOT (32 s) the next of the three main screens (Q'S EYE, the station-front vision, Scramble Square's vision) takes
the channel for 24 s; fresh news, then a new photograph, go first. The banners (Q'S EYE's, the station-front's, 109
Forum's) run the news line in turn, all three at once for two and a half minutes after news.

The screens' words are part of the place, as its signs are: Japanese, with English as Shibuya's screens carry it. The
news is said again in the player's own language (`dyn.voice.news.*`, three languages) on the line and on the phone.

### How it is drawn

- **One canvas, one texture.** The channel's 16:9 frame (1024 x 576; 512 x 288 on the low tier) over a news line laid
  out in seven rows of the canvas's width (64 px high; 32), as one line that wraps from row to row. Uploaded with
  mipmaps when it changes: the frame at most 12, 8 or 5 times a second by tier while a main screen shows it, the line
  when its words change. 4 MB on the GPU at the high tier, 1 MB on a phone's low tier.
- **The screens' shader takes it in** (`world.js` "led_screen"): each screen's `C.z` is how far the channel's wipe has
  come and `C.w` its layout (0 the frame, cropped to the screen's shape as a keyframe is; 1 the line, scrolled along a
  banner by `uLiveS`). The wipe is the programme's own slanted wipe with its bright edge, and the picture goes through
  the same LED grid, the same hours (dark after midnight) and the same dimming after dark as the programme: it is
  lit as the screens are, not painted on. The synchronised slot keeps its screens.
- **The light they throw** (`neon.js` `colourOf`) takes the channel's mean colour as far as its wipe has come, so the
  pavement under Q'S EYE goes blue with the weather and amber with the last-train countdown.
- **Not blown out.** The pages are designed to the programme's own levels: mid-tone grounds, white kept to type and
  small marks, no full-frame white; the night's dimming does the rest.
- Nothing is drawn more than 900 m from the crossing, nor off the walk.

## The news

`voice.event(kind)` from what happens on the walk:

| Kind | From |
|---|---|
| take | a car taken from the traffic (`game.js` `takeNow`) |
| koban | the koban's officer's word (`koban.js` `say`, as `game.js` wraps it); not within 20 s of a car taken: one story, not two |
| hachiko, view | a photograph holding Hachiko or one of the walk's views (`game.walk.views`, the view's radius by 1.6, in frame) |
| heli | your helicopter more than 35 m up within 170 m of the crossing (once in ten minutes) |
| rain | the rain coming on (once in fifteen) |
| last | half an hour to the last train |

Each kind cools down for 45 s (more for the world's own); twelve stories are kept, and New walk forgets them.

## The phone

On the walk the phone (N, or the corner's Phone button) is the city's: the latest news runs along its top (a marquee,
still for reduced motion), then Your feed and Tonight's news; no ride is ordered from it (the walk's taxis are the
traffic's). A red dot on the corner's button while something is new. On a phone the panel opens beside the corner's
buttons at the top, clear of the stick.

## The feed

A photograph taken on the walk (photo mode's shutter) is posted: a 360 px JPEG cut above the photograph's caption, the
walk's minute, what it holds, the sky. Likes come in over the next half hour (more for Hachiko and the views from high,
more at night and in the rain); up to five comments come in over eleven minutes from ten locals of Shibuya (invented
handles), picked for the post by its id from what it holds, the sky and the hour, some in Japanese with the player's
language under them (`dyn.voice.c.*`). Kept in this browser's `localStorage` (`bh-feed`), twelve posts, the oldest
picture given up first when the store is full. Nothing goes to a network (`tools/cityvoice_check.py`).

## Checks

- `tools/cityvoice_check.py` (static): the screens voice.js gives the channel are the faces they were written for (their
  place and aspect in `landmarks.json`); every news line and comment has its words in the player's language; every view
  has its name on the feed; neither script reaches a network or keeps anything but its own key.
- `tools/cityvoice_play.js` (the `ride` target, on a phone at night): the pages each on Q'S EYE and out again at the end
  of the turn; a car taken and the koban's word as news on the banners, the channel and the phone; a photograph of
  Hachiko posted with his name, its likes and comments eleven minutes on, kept across a page load; nothing to a network.
  Stills: the screens from Hachiko with the weather, the time and the news, the banner's line, the phone's home and feed.
- `tools/walk_play.js`: the walk's photograph of Hachiko is on the feed and is news.

## What was looked at

- Broadcast graphics are built from keyframes and a few moves (a push, a wipe, a strap); the programme's sheet already
  works that way, and the channel keeps its grammar so the two read as one place.
- Diegetic interfaces in open-world games: the city's own media (screens, radio, papers, feeds) as the voice that echoes
  the player, with a humour of its own. Learned from as design; no look or text copied.
- three.js `CanvasTexture` (MIT, already vendored) for the picture; nothing else adopted. All words, firms, stations,
  songs and handles are this project's own invention. Fonts are the page's own (Inter Tight, Zalando Sans Expanded: SIL
  OFL) and the system's Japanese sans.
