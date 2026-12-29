# The look of a place: grade, neon, wet streets, crowd and sound

> **Scope, November 2026.** The project is now one story on one map: Blue Hour, at the Shibuya Scramble
> ([STORY.md](STORY.md)). This page was written while the project built many maps, a globe and a model viewer.
> Where it names another city, the title screen, the viewer or the reef sites, it describes work kept at the tag
> `archive/world-2026-11`; the shared code it explains is the code Shibuya runs.

Shibuya's scramble is the reference: a hero shot by day, at dusk, at night and at night in the
rain, extending the title screen's lens (`web/lens.js`) rather than restyling it. What is built
here is general: every city's game takes the grade, every city with big LED screens
(`pipeline/screens.py`: Shibuya, Shinjuku, Osaka, Akihabara, Hong Kong) has their light, and any
city can key its own look in `game.look` in `cities/<id>/city.json`.

## What a browser can do now: the survey

Before building, we looked at what renders in a browser on ordinary hardware in 2026.

| Work | What it does | Licence | Here |
|---|---|---|---|
| three.js [SSRNode](https://threejs.org/docs/pages/SSRNode.html) and [SSGINode](https://app.unpkg.com/three@0.184.0/files/examples/jsm/tsl/display/SSGINode.js) (`examples/jsm/tsl/display`) | screen-space reflections and global illumination as TSL nodes, with MRT normals and temporal filtering | MIT | Not adopted: they are WebGPU node-material passes. The game renders through `WebGLRenderer` with an `EffectComposer` stack (bloom, the title's lens) and a reversed float depth buffer; moving it to `WebGPURenderer` is a separate project. SSR also misses everything off screen, and at a crossing the screens behind the camera are half of what a wet street reflects. |
| [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) | merged effect passes (SMAA, SSAO, depth of field, tone mapping) for WebGL | zlib | Not adopted: a second post stack beside three.js's own would double the passes the low tier pays for. Its ideas (merge effects into one pass, keep the HDR chain half-float) are already how `lens.js` works. |
| [realism-effects](https://www.npmjs.com/package/realism-effects) (0beqz) | SSGI, SSR, TRAA and motion blur for WebGL | MIT | Not adopted: built on pmndrs/postprocessing, and its last public release predates three.js r160; the v2 rewrite is unfinished. |
| [N8AO](https://github.com/N8python/n8ao) | fast screen-space ambient occlusion for three.js from the depth buffer alone: normals rebuilt from depth, half-resolution option, depth-aware denoise and upsample | CC0 1.0 | **Adopted** in its approach (`web/game/ao.js`, issue 138), written here rather than imported: N8AO reads ordinary and logarithmic depth but not three.js r186's reversed float depth, which the game draws with. The composer's target now resolves its depth for it on the medium and high tiers. |
| three.js [GTAOPass](https://threejs.org/docs/#examples/en/postprocessing/GTAOPass) (r186, `examples/jsm/postprocessing`) and GTAONode (TSL) | ground-truth AO (Jimenez et al. 2016) with Poisson denoise | MIT | Not adopted: the pass draws the scene again for its own depth and normals (a second pass over the whole city), and the node is WebGPU-only. Its horizon search is a better integral than a sample disc; worth a second look if the game moves to `WebGPURenderer`. |
| three.js [SAOPass](https://threejs.org/docs/#examples/en/postprocessing/SAOPass) (Scalable Ambient Obscurance, McGuire, Mara and Luebke, HPG 2012) | AO from a depth and a normal pass | MIT | Not adopted as a pass (it also draws the scene again for depth and normals); its falloff and estimator are the ones `ao.js` uses. |
| [pmndrs/postprocessing](https://github.com/pmndrs/postprocessing) SSAOEffect | SSAO with a normal pass, in its own effect stack | zlib | Not adopted, for the reason above: a second post stack, and a normal pass. |
| [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) | a progressive path tracer for three.js scenes | MIT | Not in the game: a reference renderer for checking a grade against ground truth, too slow for play. |
| three.js `RectAreaLight` with [linearly transformed cosines](https://eheitz.github.io/research_ltc/) (Heitz, Dupuy, Hill and Neubelt, SIGGRAPH 2016) | analytic area lights: the right spread, falloff and specular shape for a rectangle of light | MIT (three.js and its LTC tables) | **Adopted** (`web/neon.js`): each big screen near the camera is an area light in the colour it is playing. |
| three.js `Reflector` (planar reflection with an oblique clip plane, Lengyel) | a mirror drawn from a mirrored camera | MIT | **Adopted** in its mechanism (`web/mirror.js`): the mirrored camera and its texture matrix, sampled by the ground's own materials in the puddles, with a clipping plane in place of the oblique near plane. |
| Screen-space planar reflections (an open-world shooter's, Unity URP SSPR) | a planar reflection by scattering the frame along the mirror | various | Not adopted: it needs compute or atomics that WebGL 2 lacks. |
| Light probes (three.js `LightProbe`, irradiance volumes) | baked indirect light | MIT | Not needed yet: the scramble's indirect light at night is mostly the screens' and the shopfronts', which the area lights and the light card carry directly. |
| [Poly Haven](https://polyhaven.com) scanned PBR textures (asphalt, worn concrete) | photographed surfaces: colour, normal and roughness of real asphalt and paving | CC0 1.0 | **Adopted** (`pipeline/surfaces.py`, `web/surface.js`): packed into one image each (luminance over the mean, roughness, normal) and sampled in metres on the ground at eye level, so a street up close has real aggregate, tar cracks and wheel polish instead of a procedural grain. |
| Texture bombing / anti-tiling (Inigo Quilez, [*texture repetition*](https://iquilezles.org/articles/texturerepetition/), technique 3) | two offset lookups of a tile blended by a noise, so a repeated texture shows no grid | MIT (the article's shader code) | **Adopted** (`web/surface.js`): the scanned surface is sampled twice at offsets a noise picks across the street and blended, so the 3 m tile does not read as a repeating blotch; value noise stands in for its noise texture. |

### The sky, the grade and an animated film's look: the second survey (issue 353)

Before the clouds, the per-region look and the light shafts were built, we looked at what draws a sky and
grades a picture in a browser, and at what is written about how animated films and games reach the look of
a painted background. Nothing below was copied as code or as art; where a source could not be opened, or its
licence could not be read, it says so.

| Work | What it does | Licence | Here |
|---|---|---|---|
| three.js `Sky` cloud layer (`examples/jsm/objects/Sky.js`, r186) | one layer of 2D gradient noise in the sky's shader: a four-octave fbm and a coverage sample (five noise calls, about twenty lattice hashes a pixel), Beer-powder shade, a Henyey-Greenstein silver lining | MIT | **Replaced** (`web/clouds.js`): its place in the dome's shader, its coverage and density uniforms and its forward lobe are kept; the shapes and the light are new. |
| Schneider and Vos, the real-time volumetric cloudscapes of an open-world action game (SIGGRAPH 2015, Advances in Real-Time Rendering) | Perlin-Worley noise for cumulus shapes, the Beer-powder term, a ray march of up to 64 samples | slides, no code | **Adopted in its noise only**: the texture's billow channel is a Perlin field with Worley heads on it. No march: a phone cannot pay for one in the sky. |
| [takram three-geospatial](https://github.com/takram-design-engineering/three-geospatial) (three-clouds, three-atmosphere) | volumetric clouds and Bruneton's precomputed scattering for three.js | MIT | Not adopted: a ray march and several targets of its own. |
| Shadertoy's cloud shaders (ray-marched volumes) | volumetric noise marched per pixel | CC BY-NC-SA 3.0 unless a shader says otherwise (from the headers of copies; Shadertoy's own terms could not be opened) | Not read for code and not adopted: the licence is non-commercial, and a march is too dear. |
| Hosek and Wilkie, [*An Analytic Model for Full Spectral Sky-Dome Radiance*](https://cgg.mff.cuni.cz/projects/SkylightModelling/) (2012) | a better fit than Preetham at sunset and in haze | the reference code is BSD 3-clause (as carried in Blender; not read here) | Not adopted now: the dome keeps Preetham with the hour's hue laid over it (golden hour, the blue hour, the night), which is where a painted sky departs from a measured one anyway. |
| Bruneton, [precomputed atmospheric scattering](https://github.com/ebruneton/precomputed_atmospheric_scattering); Hillaire, [*A Scalable and Production Ready Sky and Atmosphere*](https://github.com/sebh/UnrealEngineSkyAtmosphere) (EGSR 2020) | look-up tables for the whole atmosphere | BSD 3-clause; MIT | Not adopted: the tables are a render of their own at set-up and on a change of weather; no WebGL 2 port of Hillaire's was found. |
| Mitchell, [*Volumetric Light Scattering as a Post-Process*](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process) (GPU Gems 3, ch. 13) | light shafts: samples summed along the screen ray from a pixel to the light | book text | **Adopted** in the lens pass (`web/lens.js` `OE_SHAFTS`), without its occlusion pass: the bright sky is the light, 6 taps (4 on the medium tier, none on the low), jittered per pixel. |
| three.js `GodRaysShader`, [pmndrs `GodRaysEffect`](https://github.com/pmndrs/postprocessing), [three-good-godrays](https://github.com/Ameobea/three-good-godrays) | shafts as three blur passes, as a render of the light into its own target (60 samples), or as a march of the shadow map | MIT; zlib; zlib-style | Not adopted: each is one or more passes or renders. |
| Jimenez, next-generation post-processing for a first-person shooter (SIGGRAPH 2014, iryoku.com) | interleaved gradient noise | slides | **Adopted** (already the motion blur's): the shafts' taps are offset by it, so six read as haze. |
| [Khronos PBR Neutral](https://github.com/KhronosGroup/ToneMapping) | the tone curve the title's lens is built on | Apache-2.0 | Kept. The look is laid on it as a split tone, a lift and a vibrance, not as another curve. |
| AgX (Sobotka; three.js `AgXToneMapping`), [Narkowicz's ACES fit](https://knarkowicz.wordpress.com/2016/01/06/aces-filmic-tone-mapping-curve/), Uchimura's racing-game curve ([glsl-tone-map](https://github.com/dmnsgn/glsl-tone-map)) | other LUT-free curves | MIT (three.js); CC0 or MIT; MIT | Not adopted: a second curve would part the game from the title screen and the films, which share this one. |
| [Tony McMapface](https://github.com/h3r2tic/tony-mc-mapface) | a display transform shipped as a LUT | MIT or Apache-2.0 | Not adopted: a LUT is a texture and a fetch more a pixel. |
| [HYG star database](https://codeberg.org/astronexus/hyg) | 119,614 stars | CC BY-SA 4.0 | Not adopted: the bright stars here are a hand list of 41 and the rest are scattered towards the galactic plane; the Milky Way is drawn from the clouds' own noise. |

What is written about the look of Makoto Shinkai's backgrounds, and what was taken from it. No frame, painting
or asset of any film or game was used, and none is imitated shot for shot:

- Shade takes the colour of what surrounds it (Shinkai, as quoted in
  [*The World of Makoto Shinkai*](https://tulip651989.wordpress.com/2014/11/20/the-world-of-makoto-shinkai/): under
  a blue sky the shadow is adjusted towards blue), and lens flares are tinted the same way. Here: the light in the
  shade is the sky's colour, the lens lifts the deepest shade towards blue or violet, and the flare takes the sun's
  colour for the hour.
- The clouds and the light carry the feeling of a scene
  ([Hikawa Ryusuke, nippon.com, 2016](https://www.nippon.com/en/views/b06802/the-independent-vision-of-anime-filmmaker-shinkai-makoto.html)).
  Here: the sky is where the work went first.
- Twilight is gradients of violet, magenta and deep gold that reach into the shadows; shadows are rich but open,
  never crushed; the highlights have a soft shoulder; colour is dense in the mid-tones
  ([a colourist's reading of *Your Name*](https://colorculture.org/your-name-cinematography-analysis/): one
  person's analysis, not a statement by the studio). Here: the clouds' palette at dusk, the shade lift, the
  existing highlight roll-off, and vibrance rather than plain saturation.
- Rain is an event: puddles that mirror the street's lights, drops and rings drawn as shapes
  ([Shinkai, JAXA's, no. 80](https://global.jaxa.jp/activity/pr/jaxas/no080/01.html)). Here: already the weather's
  and the wet street's work; the sky under rain is now a sheet with form in it rather than white.
- Nothing was found from the makers on how the stylised open-world and social adventure games draw their clouds, nor on
  the colour design of the Tokyo role-playing game; what circulates is fans' reconstruction. That game is a reference for design in
  [GAME.md](GAME.md)'s work, never for this picture.

## What was built

### The grade through the day (`web/game/atmosphere.js`)

The title's lens takes an exposure, a white balance, a saturation and a contrast keyed on the
sun's height: by day a little warmth and contrast; in the golden hour (sun at 3°) warmer; in the
blue hour (−4°) a lift and a cool balance, so the dusk sky and the first lights read together
rather than the street going grey; at night (−12°) the deepest contrast, with `uNightTone`
taking the shadows to blue and the lights to amber as before. Bloom keeps its high threshold
(6 by day, 1.6 at night), so lit walls do not bloom; only lamps, signs and screens do. All of
it is uniforms of the one pass that ends the frame (`web/lens.js`): a look costs no pass. A city
keys its own: `game.look.grade: {night, blue, golden, day}`, each `{ev, tint, sat, contrast}`.

**Dawn in the shade (Shibuya, Tokyo).** With the sun a degree or two up, a street among towers is all shade,
and the golden key's blue shade over a low exposure gave the whole frame a purple-grey veil. The two maps key
their own `golden` and `blue`: a third of a stop more exposure, a shade that is nearly neutral and warm
highlights. No fill light was added: a light with no source flattens the forms the sky's light gives and has
to be taken out again at every other hour; what the frame lacked was exposure, as a camera would give it.

### The sky and its clouds (`web/clouds.js`, issue 353)

The Sky's own cloud layer was one sheet of soft noise. In its place, in the same shader of the same dome (no
pass, no target, no draw), four layers are composed far to near:

- **cirrus** at 9 km: streaks bent by a slow field (a domain warp) so that they sweep and hook, broken along their
  length into strokes, and read from a coarse mip so that they are wisps rather than fine lines;
- **towers**: cumulus congestus standing on the horizon all round, shaped in azimuth and elevation like a painted
  backdrop's layer (they are tens of kilometres off, so they do not shift as you walk): a skyline of masses with
  heads on them, lit on the side the sun is on, wholly lit when the sun is behind you, rim-lit when it is behind
  them, their feet in the horizon's air;
- **altocumulus** at 5 km, a dappled sheet here and there;
- **the cumulus deck** at 1.5 km, on a sphere's shell, so it closes on the horizon 140 km off instead of running
  to infinity: banks and clear gaps, a lit side found by a second lookup of the density towards the sun, a shaded
  base in the sky's colour, a silver lining towards the sun, and the sun's glow through thin cloud.

All of it reads one tileable 256 x 256 texture made once on the CPU (billows, cells, streaks, regions; each
channel spread evenly by rank, so a cover of 0.3 hides three tenths of the sky): 10 bilinear lookups a sky pixel
against the 20 lattice hashes of the layer it replaces. The layers drift with the weather's wind (`OEWeather.S.wind`, [WEATHER.md](WEATHER.md)); under a thunderstorm the
sheet darkens and lightning lights it from within. They change shape slowly; the cover and density are the weather's
(`cloudCoverage`, `cloudDensity`, as before). Where the layers start is a hash of the map's latitude and longitude and the day, so two maps
at the same hour, or one map on two days, do not show the same sky. After dark the fair-weather cumulus thins out and softens.

The clouds' colours are not worked out per pixel. For each hour `OEClouds.light` sets a lit colour, a shade
colour and a rim colour from the sky's own zenith and horizon (worked out on the CPU, as the haze is), by a
palette keyed on the sun's height: cream and a clear blue shade by day, peach and violet in the golden hour,
rose over indigo after sunset, a pale slate over the city's glow at night, a luminous grey sheet with form in it
under an overcast, darker in rain. A cloud keyed to its sky holds its look through the tone curve at any exposure
and is never grey. The light from the sky (PMREM) is taken from the same dome, so the city is lit by the sky it
stands under; the haze at the model's edge is still the clear sky's horizon.

At night the stars go out behind cloud (each star looks up the cover in its vertex), the **Milky Way** lies where
it is that night (the galactic plane, brightest towards Sagittarius, with its rift), and on a clear night a
**shooting star** crosses now and then; both are a few lines of the dome's shader behind a uniform test.

### A look per region (`game.look.preset`, `web/game/atmosphere.js` `LOOKS`)

Two presets: `shinkai` on every Japanese map (any city whose `country_code` is `JP`, so a new one has it without
a line of configuration) and `film` everywhere else; `game.look.preset` in `cities/<id>/city.json` names another,
and `game.look.grade`, `game.look.light` and `game.sky` still override single numbers. A preset is only numbers
for what is already drawn:

| | `film` | `shinkai` |
|---|---|---|
| Sky | saturation 1.7, low towers, soft edges | saturation 1.95, towers at full height, drawn edges, a stronger rim and glow |
| Clouds' palette | natural: cream, a grey-blue shade | cream to rose lit sides, blue to violet shade |
| Night sky | a faint Milky Way, 6 shooting stars an hour | the Milky Way at full strength, 24 an hour |
| Grade (`lens.js`) | the hour's keys with a little vibrance | more vibrance, a cooler shade and warmer light (the split tone), the deepest shade lifted towards blue by day and violet at dusk |
| Light in the shade (`world.js` `shadeLight`) | the sky's colour, a little | the sky's colour, more; sunlit ground throws warm light back up onto walls (the hemisphere light's ground colour) |
| The sun in the lens | flare 0.55, shafts 0.5 | flare 0.9, shafts 1.0 |

A thunderstorm by day has its own key on top of the preset: the exposure down by nearly half (about a stop), a
harder curve and a cold slate cast (`OEWeather.S.storm`), and the cloud deck's underside darker (`clouds.js` `light`, `look.storm`; issue 381), since the weather lifts the exposure under cloud so that an overcast is never grey,
which left a storm's sky pale. At night it changes nothing.

The lens pass (`web/lens.js`) gained uniforms, not passes: `uShade` and `uHiTint` (the split tone, formerly two
constants), `uShadeLift`, `uVibrance`, `uSunSeen` and `uShafts`. The flare, which the game never drove, now
follows the sun; how much of the sun's disc the frame really shows is read at five points in the lens's *vertex*
shader (twenty lookups a frame, none a pixel), so a building or a cloud in front of the sun puts the flare and the
shafts out. The shafts run only while the sun is in or near the frame and above the horizon, and are compiled
out on the low tier. The Kuwahara lens stays the overture's.

Frame cost against main (`tools/frame_cost.js`, Shibuya on foot, high tier, 1440 x 900): 420 draws, 7.60M
triangles and 70 full-screen passes writing 80.0 MB a frame, before and after: the same passes, targets and
bytes. What changed is the work inside two shaders that already ran: the sky's (fewer operations: lookups for
hashes) and the lens's (the same by night and with the sun out of frame; six more lookups a pixel on the high
tier while the sun is in it). A software renderer's frame times do not tell these apart; a real GPU was not
available.

#### Stills: before and after, every live map

Each sheet is one map from where its game starts, on foot, at 1440 x 900 on the high tier: 13:00, 35 minutes before
sunset, 18 minutes after it, 21:30, and 15:00 in rain. The upper row is main before this work (60ff3b75), the
lower row the same views after it. The eight Japanese maps have the `shinkai` preset, Sydney and Queenstown
`film`.

**Shibuya**

![Shibuya: main above, the look below; day, golden hour, blue hour, night, rain](images/look/shibuya.jpg)

**Tokyo (Marunouchi and Ginza)**

**Shinjuku**

**Kyoto**

**Higashiyama**

**Fushimi Inari**

**Tetsugaku-no-michi**

**Kamakura**

**Sydney**

**Queenstown**

The same views at a phone's size (390 x 844, the look only; five hours across, a map to each block: Fushimi
Inari, Higashiyama, Kamakura, Kyoto, Queenstown, Shibuya, Shinjuku, Sydney, Tetsugaku-no-michi, Tokyo). These were
drawn on the high tier at a phone's frame, not on a phone: a phone picks its own tier, and on the low one the
light shafts are compiled out.

![Ten maps at a phone's size](images/look/phone.jpg)

A day in 24 seconds, from before sunrise to night, over Shibuya and over Higashiyama (960 x 540, 12 frames a
second, the clouds at twelve seconds a frame): [images/look/shibuya-day.mp4](images/look/shibuya-day.mp4) and
images/look/higashiyama-day.mp4, made with
`xvfb-run -a node tools/day_film.js shibuya out.mp4 960x540 24 12` (see the tool's header for the view). (Made before the clouds were seeded by place and day, so both start from the same sky.)

### Follow-ups (issue 372)

- **Glints on the rails.** The rails are their own material (`web/world.js` `railGlint`): each vertex carries its
  rail's direction (`aRail`), worked out, for the landmark rails swept by
  `cities/<id>/rail.py` (material `rail_steel`: Tokyo, Sydney), worked out on load from each long thin triangle's
  longest edge (`railDirections`), and the rail's head takes the hair highlight of Kajiya and Kay
  (1989), sin(T, H) to the 90th, on the sun's light as its diffuse term has it (shadow, colour, angle). A track
  that runs towards a low sun shows a bright thread where the sun's reflection meets it, which moves with the eye.
  The rails had been wound face down and culled from above (only the sleepers showed, on every map with a railway,
  tram or funicular); they now have a head and two sides 0.14 m deep. The contact wire stays without a glint: at
  1.2 cm it is under a pixel from the street, and its rods are merged with the poles'.
- **A bounce that knows its ground.** A wall reads the sky visibility (`skyvis.webp`) of the ground 4 m in front
  of it, takes from it the height of the horizon there (the texture holds its mean cos^2), and asks whether the sun
  clears it; the ground term of the hemisphere light on that wall is scaled from 0.3 (a canyon's foot in shade) to
  1.25 (an open square in sun) (`web/world.js` `groundBounce`, on the city's walls and every material that takes
  the sky visibility). One texture read; nothing at night; `?bounce=off` leaves it out. It is directionless: a
  street that runs along the sun's bearing counts as shaded when it is deep, which the far sun's height field
  (`?farsun=on`) would settle where it is on.
- **Golden-hour violet.** The `shinkai` preset's golden key took shaded paving far towards violet. Its shade went
  from 0.92 / 0.90 / 1.14 to 0.95 / 0.94 / 1.06 and its lift from 0.012 / 0.006 / 0.030 to 0.008 / 0.006 / 0.016:
  still a cool shade, no longer a purple one. The owner's to judge (before/after stills of Kyoto, Shibuya and
  Kamakura were put in front of them); the old numbers are one line back.
- **Shafts at half size.** The light shafts read the bloom's bright pass, which is drawn at half size anyway: its
  alpha, which the bloom's blur never read, now holds each half-size pixel's brightness before the threshold
  (`web/lens.js` `bright`, `tBright`). Six taps of a half-size target in place of six of the full-size scene; the
  plain lens after a camera effect still reads the scene.
- **Cirrus and a sky per place and day** were done in #390.

### The screens light the street (`web/neon.js`)

Each LED screen's programme is followed on the CPU: the mean colour of every keyframe in its
sheet, the clip it is on, its hours and brightness, and the synchronised slot when all the
crossing's screens play together. The nearest screens, weighted by their size, drive a fixed
set of area lights (high tier 8, medium 4, low none), which fade from one screen to the next as
the camera moves. A screen lights the crowd, the cars, the asphalt and the facades across from
it, never what is behind it, and by day very little. The street's static pools of the screens'
light (`night.js`) stay for the far city and the low tier.

A card (`game.look.fill`) is an area light that stands for light no modelled thing gives. It is aimed (`aim`) to
light one thing from its side: a small warm one lights Hachiko's bronze, which lamps drawn as points leave black. A
card over a whole square is no longer used: see "The ground at night" below.

The scramble's card was set (k 1.2, a peach #ffe4c8) before the hero level baked the shopfronts' and signs' own light
into the crossing (`hero.bake`) and took a share of the street lights and the screens' area lights; on top of them it lit
the whole crossing like an overcast afternoon, and its zebra stripes went to a pink white. From the story's first camera
over the crossing at 17:38 (sun 6 degrees down), 13 % of the ground was at white; the Stop's own grade (its blue veil
and half saturation) hid it, so the street seemed to flare up as time ran again. Measured with every other light as it
is (`tools/light_split.js`, a film's camera with the world held): with the card at 1.2 the ground's mean was 0.46 and
13 % of it clipped; at 0.7, 0.39 and none; at 0.5, 0.35 and none; without it, 0.25. It is 0.5 now, in a neutral warm
white (#fff0e2), the light of LED shopfronts rather than of sodium.

A card stood 3.6 m over the paving under the Ginza Line station's slab (508, -1064; k 1.1), for the light the city's
2.8 m underside left out. Frame 5's hero level (`miyamasu`, issue 33) raised the underside to 7 m and bakes its own
linear lights onto that paving, and with the card still on the new paving went cream and 12 % of frame 5's view
clipped at 17:39 (7 % at 20:00). Without it: 0.15 %, all of it lamps, and the paving's mean 0.50 at dusk and 0.45 at
night in its own tones and joints (`tools/light_split.js` `CARDI=3 CARD=0,0.2`). It was taken out.

### The ground at night (December 2026)

At 21:00 the ground round the Scramble's planters and kerb was 0.82 to 0.94 as bright as at sunset+20, a pale grey with
no pools in it, and the frame read as late dusk (docs/images/issues/night-under-lamps.md). Each light was held at zero
in turn at 21:00 on the issue's views (`tools/views/night-parts.json`; the lower half's mean linear luminance). At the
planter, which no lamp stands over: with everything on 0.172; without the hero level's baked light 0.062, without the
card over the square 0.100, without the screens' area lights 0.126, without the lamps' map 0.127, without the fill
round the player 0.137; the lamps' own pools alone, 0.0135. And within the lamps' map there (`night.js` `lightAt`, which
now gives its parts): the screens' discs 0.46, the pools 0.02, the district's glow 0.03.

So the night's ground was not lit by its lights but by estimates of them, each counted again:

- the screens, by their area lights (`neon.js`) and again by the soft discs of their light in the lamps' map;
- the shopfronts, signs and the station's canopy, by the hero level's bake and again by the card over the square that
  stood for "the shopfronts, floodlights and signs round it" from before the level baked them;
- whoever stands there, by the fill that goes with the player and by the spill the map lays round each of the story's
  people where no lamp reaches them, on a level whose bake already lights them.

Together they were an even wash. And they are on at dusk too: at sunset+20 the city's lights are 85 % on (`uNight`
0.85), while the twilight sky's own light was 12 % of the dusk frame (0.021 of 0.178). Removing a wash darkens both
hours alike, so the ratio could not fall while any wash stayed.

Each light is now counted once, from the thing that gives it:

- no card over a square (the Scramble's 60 by 56 m one and Miyamasu's 78 by 46 m one taken out; Hachiko's aimed card
  stays);
- a hero level reads no screens' discs from the lamps' map (`night.js` `OE_NO_GLOW`, set by `hero.js`): its screens light
  it from where they stand, the area lights on a desktop and their pool on a phone;
- the street-level levels take none of the fill (`hero.fill` 0 for the Scramble and Miyamasu: their bake lights the
  people and the paving at your feet), and the map lays no spill round a person standing on a level that bakes.

Measured with `tools/night_ground.py` (below), on the desktop: between the pools 21:00 over dusk went from 0.81 to 0.65
at the planter and from 0.67 to 0.35 on the crossing; on a phone from 0.73 to 0.70 and from 0.65 to 0.47. Still: the
four views at dusk and at 21:00, before and after, on a desktop and a phone, in docs/images/night-ground.jpg. The crossing at 21:00 is dark asphalt with its stripes
lit and the shopfronts carrying the light, as the photographs show it. The station front's paving stays lighter: it is
under the station's canopy and its lamps, which a photograph of Hachiko Square after dark shows lit too.

The references, beside the stills in docs/images/night-ground.jpg: "Shibuya crossing night" by Hide1228 (17:17,
24 February 2016, just before sunset) and "Shibuya Crossing at night during Coronavirus" by Macgills2 (9 March 2020),
both on Wikimedia Commons under CC BY-SA 4.0, shown reduced and unchanged otherwise. At 21:00 the photograph's crossing
is darker than its shopfronts and screens, its asphalt a dark grey (a median of 59 of 255, its stripes 130), with the
lamps and signs as the brightest things in it; ours is now darker still (28 and 63), as its exposure is fixed and a
phone's brightens a night.

`tools/night_ground.py` (target `night`, `tools/night_ground.sh`): each view of `tools/views/night-ground.json` taken at
overcast noon, at sunset+20 and at 21:00 from the same place, on a desktop and a phone. Pixel by pixel on the lower half,
21:00 over noon is the light the ground has at night with the paving's colour cancelled, and 21:00 over dusk how much
darker the night is. The quarter of the ground the night lights most is the pools, the half it lights least the ground
between. It fails when between the pools the night is more than 0.72 of the dusk (0.55 on the crossing, which no lamp
stands over), when in the pools it is more than 0.85 of the dusk, or when the pools are less than 1.1 times the ground
between. Before: between 0.74 to 0.81 on a desktop and 0.65 to 0.76 on a phone, the crossing 0.67 and 0.65; after,
0.64 to 0.66 and 0.68 to 0.70, the crossing 0.35 and 0.47. The phone's margin is the thinner: its frames see mostly the
station front's paving, lit by the canopy's baked light. Its counterexample puts the card back over the Scramble (`night.card`).

**The signs' light, later the same month.** The signs over the shops, most of the light over the crossing, laid none of it on the
ground, and beside a photograph the plaza was half as bright as it should be at 21:00 (docs/images/hero/ground-light.jpg). They are now
in the light map (docs/NIGHT.md, "What a shop front gives its street"), coming up between the sun 7 and 13 degrees down, so that the
dusk the story is played in stays as it was. The night there is then 0.7 to 1.0 of the dusk, for want of the sky and with its signs, and
`night_ground` holds the Scramble's ground views to a band of noon's light at each hour instead of to one over the other: the crossing
at 21:00 from 0.135 to 0.26 of noon (0.17; 0.10 without the signs; 0.40 with the card).

What is left is the twilight sky: at sunset+20 its light on the ground is still a small share of the city's, so a pool
keeps 0.8 of its dusk at 21:00, as a lamp does. The sky's light at dusk is the story's approved look and is not changed
here.

### A reflection has a cause

The owner, flying the helicopter at 219 m over the Scramble at 17:45 (November 2026): on the glass tower to the right
of Scramble Square, half way up the frame, a bright blue-violet smear with blotchy shapes in it, "as if a screen were
pasted onto the glass". It was the screens' area lights (`web/neon.js`): their highlight was drawn on every smooth
surface within the light's 300 m reach, and that tower stood some 250 m from Shibuya Hit Vision, beyond the station's
blocks. An area light here casts no shadow, so its highlight took no account of what stands between: the screen's mean
colour as a soft disc on glass that cannot see it, broken into blotches by the lit and dark rooms behind the panes.

What dusk glass seen from above shows, from first principles: the mirror image of whatever its mirror ray meets. From
the air that ray goes down into the city, so a tower's face gives back the sky's gradient where it tilts up, the dark
and lit city below where it faces out, its own mullions and frit, and a highlight only where the mirror image of a
light really is, with the light's size and the blur of the glass's roughness, or nothing.

How a real-time renderer gets facade reflections, and what each costs in a browser:

| Technique | What it gives | Its limit | Here |
|---|---|---|---|
| Screen-space reflections (Stachowiak, Frostbite, SIGGRAPH 2015; three.js SSRNode, MIT) | the frame's own pixels, mirrored | anything off screen or hidden is missing: from the air the mirror ray goes down into a city that is behind the glass in the frame | not adopted (WebGPU node passes; see the table above) |
| Box-projected / parallax-corrected cube maps (Lagarde and Zanuttini, "Local Image-based Lighting with Parallax-corrected Cubemaps", SIGGRAPH 2012) | a probe of the place, corrected to a proxy box | a probe per place, rendered and stored; right only near its box | not adopted: the sky's PMREM (`world.js`) is the environment, and a hero material's `sky` (hero.js) is the share of it a pane mirrors |
| Planar reflections (three.js `Reflector`, MIT) | the exact mirror image of one plane | one extra scene pass per plane | adopted for the wet street only (`web/mirror.js`); a tower's faces are too many planes |
| Area lights with linearly transformed cosines (Heitz et al. 2016; three.js, MIT) or a representative point (Karis, SIGGRAPH 2013) | a light's highlight with the right size and blur for the roughness | no shadow: the highlight leaks through whatever stands between ("Moving Frostbite to PBR", Lagarde and de Rousiers 2014, on area lights' missing visibility) | adopted (`neon.js`, closed form), and limited as below |

**Adopted** (`web/neon.js`): a screen's highlight is drawn only where its mirror image can be seen: on its own street,
full to 60 m from the screen and gone by 120 m (the crossing is open; past that the blocks stand between). Its diffuse
light keeps the 300 m reach, as before. A light card (`game.look.fill`, a downward or aimed light standing for the
shopfronts round a square) gives diffuse light only, as the night fill does (`lens.js` `diffusePoints`): there is no
thing in the air for a pane to mirror. Both are worked out in the shader's light loop, for every tier that has the area
lights (high 8, medium 4); the low tier has none, only the pools. Stills: `tools/views/glass-reflections.json`, the
helicopter over the Scramble and the street at dusk and night (`tools/scramble_shot.js`).

### Faces and lights: what may burn

A photograph of Shibuya at night has one thing at white: the lights themselves (a lamp's head, a neon tube, the bulbs
round a sign), each with its glow. A lit sign's face, a shop's light box and a lit window are bright, but their images
stay in them: the letters stand off the face. The game set every glowing surface's light in absolute numbers
(`glow` on a landmark material, `glow` on a hero level), and the exposure rises through the evening; so at the blue
hour a white sign's face went past what the screen shows, the lens's roll-off (`lens.js`) took the face and its
lettering to one white and the bloom spread over them (SHIBU HACHI BOX on Hachiko Square, the koban's sign, the
shopfronts' light boxes: 0.2 to 0.6 % of a frame each at white, `WHO=1`).

The root of it is which of the two a surface is, not its number. A **face** (an image that glows, `emissive_map` on a
landmark material; a hero level's `glow*` light boxes and `win*` windows) is held under a ceiling set where the picture
is, not in the scene: `uFaceCap` is `FACE_MAX` (0.9) over the exposure the lens is using (`atmosphere.js`), so that at
any hour the brightest part of a face lands under the tone curve's last stretch (about 0.75) and what is darker on it
keeps its place; it eases in over the top 40 % and scales the colour as a whole, as the lens's roll-off does
(`world.js` `faceCap`). A **light** (`lamp`, `neon_*`, `aviation`, a hero level's `tube*`, `chase*`, `paper*`, the
lamps' points) is not held: it is what the camera exposes against. This is HDRP's split between an emissive surface's
"exposure weight" and a light, and how games author emissive signage (a face's luminance chosen against the camera,
the light's own bloom saying how bright it is); the lens's highlight roll-off stays the net for everything else.

`WHO=1 FAIL=0.3 tools/light_split.js` holds the rule: any surface that is not a light putting more than 0.3 % of a
frame at white fails it, from the views given, at the hours given.

### The camera (`web/game/atmosphere.js` camFx)

Depth of field and motion blur only where a camera would show them: photo mode gets an
Aperture slider (f/1.4 to f/16, focused on the focus point, the circle of confusion of a
full-frame lens at the chosen focal length), and the opening shot of a city has a shallow focus
and the camera's motion blur as it cranes in. In play there is neither. Both read a distance
pass drawn only while they are on.

The motion blur takes 12 taps along each pixel's motion, offset per pixel by interleaved gradient
noise (Jimenez, on next-generation post-processing for a first-person shooter, SIGGRAPH 2014),
so its steps dissolve into a fine grain instead of standing as copies. Its streak is held to 1.2% of
the frame. A sample further off than the pixel itself is weighted down, so a far surface doesn't
smear over a near one (the background-over-foreground rule of McGuire et al., *A Reconstruction
Filter for Plausible Motion Blur*, I3D 2012, in its simplest form). A camera that jumps more than
5% of the frame in a frame (a cut, or the first frame after a stall) draws no blur. Before issue
265 it took 8 even taps up to 3% of the frame: the arrival onto Queenstown's Skyline deck drew
each edge of the rock and the deck as a row of jagged copies.

### A thin thing near the lens seen past (`web/lens.js` peek, `game.js` peekLine)

A post, a column, a tree's trunk or a sign's pole between the chase camera and the one it follows, within 3 m of the
lens, is dithered away to a quarter of itself, as the genre lets the player be seen past it (December 2026: the still
review found a black column across the middle third of frame 3's afterimage). What stands there is merged by material
(a hero level's parts, the city's signs), so the fade is a band, not a whole object: within 0.8 m across the view of
the line from the lens to the one followed, feathered from 0.35 m, up to 4 m over the line and 1.2 m under it, the
depth feathered from 2.2 to 3 m, and only on surfaces that stand upright and face the lens (their own face, from the
derivatives of the place: the floor, a ceiling and a wall along the line stay whole). The trees' leaves stay whole
(userData.noPeek). Every chase view (on foot, on a bike, in a car), never a shot, a talk, the finder, a photograph or a
film, and only for the frame's own render. `?peek=0` turns it off, to compare. Held by `tools/peek_check.js` (mem):
a post on the line at 0.24 of its own on a desktop, a phone and in the car, a floor in the band whole, the fade off
after the frame; stills in `docs/images/occluder-fade.jpg` and `occluder-fade-2x.jpg`.

### A conversation's camera (`web/game/talkcam.js`, issue 15)

While one of the story's people speaks, the view is a conversation's, not the chase camera's: an
over-the-shoulder two-shot on the speaker as the talk opens (40 mm, the speaker's eyes on a third, a little
headroom), a cut to the speaker's single on the next line (50 mm, from the player's side, 25 degrees off the
line between them), a closer single (75 mm) on the line after an answer is judged, and the reverse over the
speaker's shoulder for the player's own question or the roll. A screen held upright takes the vertical angle
instead (a medium close-up for the single, a waist shot over the shoulder for the two-shot and the reverse: 34 and 28
degrees) and puts the eyes on the frame's own upper third, the chin clear of the words. Each change is a cut; the chase view comes back eased over half a
second. The speaker's face is in focus where the tier draws depth of field (f/2.8).

The 180 degree rule is kept for the whole talk: the side of the line is chosen as the talk opens for the one on
which the two-shot, the single and the reverse are all clear, and kept. A shot is clear when no wall (the
camera's own probe, from the face to the lens), tree trunk, crown (from its lowest leaves up, `trees.json`
`clear_m`, `crown_r`), lamp post or body stands within reach of the line from the lens to the eyes. A shot that
is not clear comes in along the same line; only when nothing on that side is clear is the line crossed. The
crowd in a Stop is held and cannot be seen to step aside, so whoever of it still stands in the way is left
undrawn while the shot lasts.

A clear line is not a clear frame (issue 45): a held walker a shoulder's width off the line filled the middle of
the summation's close shot, the old woman pushed to its edge and half hidden, and a stranger with an umbrella
stood at her shoulder in the two-shot as though one of the talk. At each cut the shot is cleared of the crowd it
would show in front of the face (everyone nearer the lens than a pace beyond the face whose body, or an open
umbrella's canopy, comes into the frame) and of anyone within 1.6 m of the face (an umbrella held over a stranger at her back stood over her head): a walker among them is sent on
elsewhere, as one the crowd is done with, and someone waiting at a scramble's kerb is left undrawn until the
next cut. A cut hides the change, in a Stop as in the running street. The street behind the face keeps its
people: they are the life behind a talk.

The words are part of the frame (issue 76). At their largest the dialogue's panel covers the lower 28% of a
desktop's frame and more of a phone's, and a shot composed on the whole frame put Yuna's body under it, her head
at its edge. The shot is told the panel's top every frame (`#gd`, as a share of the canvas's height) and puts the
eyes on the upper third of what the words leave above them, never nearer the top than a fifth of the frame. It
does that with a lens shift (`camera.setViewOffset`): the lens looks level at the eyes and the picture is moved up,
so the shot's perspective and its verticals are the same at every size of the words, as a view camera's rising
front keeps them. The shift is set at a cut, eased as the words grow (a question's answers coming in under
them) and eased off with the blend back to the chase view; the reflection of a wet street (`web/mirror.js`) takes
the frame as shifted. A shot whose face the frame would not show is refused as a wall is, and the next distance
or the other side is tried: the eye outside the frame as composed, or the face behind the head of the one whose
shoulder the shot is over (a head 0.16 m round, hair and all, and a face 0.1 m, as the lens sees them).

The one spoken to is there before the talk opens: a map's person the story asks for (`ctx.person`) is loaded
ahead of the rest, and the talk waits until they have come. Taken up at frame 4, the player was put at SKY GATE
before Yuna's character had loaded, and the shot was of the empty place where she was to stand. A character that
comes is posed before it is put in the world, as the next frame would pose it: one that came in its bind pose
while the Stop held time had its head turned 0.055 rad by the first held frame, and the Stop's check failed on it
(`tools/head_spin.js` holds both).

`tools/talk_check.js` plays the episode and fails a shot whose face is off the screen or occluded, whose lens is
in a wall, or which shows any of the crowd it should have cleared, judged by what the crowd's renderer draws
(not by what the camera meant to clear); a face behind the shoulder's head; and a face under the words or below
the middle of what they leave above them (the log's `panel`). `WORDS=2` plays with the words at their largest from
the start, for a late start (`FROM=3 UPTO=4`).

Learnt from, not copied: film grammar's coverage of a dialogue (master, singles, reverse; the line of action);
the dialogue cameras of the cinematic role-playing games, which cut between a small set of
framings chosen per line and keep the axis; the slow, literary adventure games for when not to move the
camera at all (a voice on the telephone keeps the street).

### The words of a talk, and the HUD that gives way (`web/game/hud.js`, `web/game/story.css`, `tools/talk_face.js`)

The owner's iPhone, 28 November 2026, at Mei's talk on the walk: the dialogue's block lay over her chest and covered the
lower third of the portrait frame, and the clock, the date, the walk's line and three buttons lay over her hair and face.
Hiding the words is not the fix: subtitles stay on while someone speaks (what AAA games do, and what the guidelines ask).
The frame is composed for them instead.

What the guidelines say, and what was taken:
- Xbox Accessibility Guideline 104 (subtitles,
  https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/104): no more than two lines at a
  time, lines of no more than about 40 characters, toward the bottom of the screen, not over important UI or play, a
  background, the speaker's name when the speaker changes. XAG 101 for the size (18 px at 1080p on a PC at least). Taken:
  two lines at most, the name and role over the line, the band at the foot.
- The Game Accessibility Guidelines ("present subtitles clearly",
  https://gameaccessibilityguidelines.com/if-any-subtitles-captions-are-used-present-them-in-a-clear-easy-to-read-way/):
  40 characters a line and two lines, a solid or semi-opaque background, at the bottom with no other UI overlapping, mixed
  case. Taken: the line in mixed case on a soft dark band, nothing else over it.
- A story-driven action game's accessibility options: subtitles with names, a darkened background, a
  direction mark for a speaker off the screen. The story-driven open worlds: the HUD steps back for a
  conversation and the camera cuts between a few framings chosen per line, the axis kept (an open-world role-playing
  game's GDC 2016 talk on its dialogue system, gdcvault.com/play/1022988; the pipeline set its cameras from the script). Taken: the talk is a
  conversation mode, and the HUD gives way.
- Film grammar for a close-up (headroom, the eye line on the upper third, lead room; Wikipedia's "Headroom" and "Lead
  room") and for a frame held upright (the eyes about 30% from the top, the lower quarter kept for captions). Taken: on a
  portrait screen the eyes on the frame's upper third, the chin clear of the words.
Nothing was copied: no code, picture or layout of any of them.

How it is built:
- **The HUD gives way.** While a talk's shot frames a face (game.js marks the stage `talk-on`; a call, hands-free or
  holding you on the line, has no face to frame and keeps the HUD), where you are,
  the hour, the goal, the walk's line, its marks, the frame counter and the buttons fade out over 0.35 s; the walk's menu
  stays as one small mark in its corner (the story's menu was already put away in a talk). A print still developing
  (story.js showPrint, 6.4 s, while the frame's words begin 4.6 s in) is put down as they begin: it covered Kanbara's face
  in frame 4. A notice up as the talk begins goes with it, and one said during it waits until it closes (hud.js toast):
  the walk's notice of the lift to SHIBUYA SKY lay over Taro's face, and the car's over Tanaka's.
- **The band.** The words lie on a soft dark gradient rising from the frame's foot, the name and role small over the
  line, the line in two lines at most: a longer one is cut into pages where the box as laid out would break onto a third
  line, at a sentence's or a clause's end before it where there is one (hud.js pages; the log and the step back keep it
  whole). To go on is offered once the line is typed out, and the step back and the log sit on its row, small: the block
  is about half the height it was.
- **The camera** keeps the face over the band (above, issue 76; the portrait frame's upper third), the chin clear of
  the words on every frame, and opens a long lens just enough for the face to fit between the frame's top and the words
  (a 75 mm close shot over two lines and three answers had the words at Sumiko's chin).
- **Held by** `tools/talk_face.js`: at every talk, twice a second, the speaker's face (chin to crown, a head's width, as
  the talk camera's subject stands) projected through the camera, and any visible element over it, the words' block or a
  HUD element with something to show; covered on two samples running is a failure. `tools/story_play.js` and
  `tools/walk_play.js` carry it on both screens; `tools/talk_shot.js` opens the walk's talks at an hour and a sky and takes
  their stills (game.js `talkAs`).

### What a speaker wears (`blender/build_people.py`, `tools/look_wear.py`)

A look's top and legs colours reach only the old painted characters (actors.js makePerson, people.js paletteMaterial). A
Rocketbox character wears its picture, chosen by casting and retouched at the build by its tags (HAIR, CLOTH, TOP, plain;
a main character's dress parts). Ten looks of the map's people carried colours from when they were painted characters,
and none was ever drawn: Mei's asked for a blue-grey top over a black hoodie with neon cords, and Riko's for mustard
over her green top, which the story names ("a green top"). The colours are taken off, and `tools/look_wear.py` (static)
fails a Rocketbox look that names one. Mei's hoodie was tried at the build, dyed slate by the dress parts with its green
and purple accents taken flat: at a talk's close-up its painted folds came up as dark streaks, the print as a ghost and
the hem as a black band, so it was not kept. She was recast instead (28 November 2026, the owner's choice): her own face
on Female_Adult_02's body, a cream knit over a pale collar and a denim skirt (`R_Female_Adult_02_f013`).

Nobody of the crowd wears a named person's character (game.js realCast now passes over the map's people as well as the
story's, and `tools/look_wear.py` fails a crowd cast that names one): Mei's new character was a walker in the crowd, and
Riko, Aoi, Yuna, Haru and Taro each had their twin there. Their slots took built bodies no named person wears (Female_Adult_01
khaki and 04; Male_Adult_01); two more, whose heads are faces Kagami wears, and Female_Adult_06, whose arms jerk as they are
laid out of her body (tools/hold_check.js), were left out, so the crowd draws seventeen characters on a desktop, not twenty.

### A lit sign's level (first principles)

A light box after dark is tens of times the luminance of a facade lit by the street, more than any camera
holds: in a photograph it is the exposure that decides how it reads, and a well exposed night photograph of a
street puts its lit signs two to three stops over the fronts, the white near the top of the scale and the
printed colour still deep. A sign drawn brighter than that adds nothing a photograph would keep: its white
clips, the bloom spreads its area over everything near it, and the tone curve's roll-off pales its colours. The
cost grows with the lit area, so the largest boxes need the lowest level: Center Gai's bookshop's box sign, the
largest round the crossing and behind a conversation's speaker, has its own level (0.68 against the signs'
common 1.3) and a diffuser's warm white (238) rather than paper's (`cities/shibuya/scramble.py` `x_bk_sign`).
The rule of a film's lighting holds too: a lit practical behind a face may be brighter than the face, but
never so large and blown that the eye goes to it first.

### Steep ground (`web/world.js` STEEP_ROCK, every city)

The aerial photograph is taken from straight above, so on a face steeper than about 45 degrees
each of its pixels is drawn over 1.4 to 4 metres of slope, smeared down the fall line. There the
photograph gives way to rock, blended in between 44 and 60 degrees of slope: the photograph's own
tone, blurred to some 30 m, kept to a weathered schist's albedo, with a detail projected along the
face's three axes (triplanar mapping, so nothing stretches) and a foliation's bands. The game's
ground keeps its pavers off those faces (`oeSteep`). Near the camera, where a photo pixel is
magnified past about four screen pixels, its detail is taken towards the mean over a few of its
pixels and the sky's blue is taken out of its baked shadows: the drawn grain and pavers carry the
detail there instead of a smear of the photo's roof shadows and kerb lines.

### Wet streets (`web/mirror.js`, with the weather of #95)

When the ground is wet (`OEWeather.uniforms.uWet`, the weather's), the high tier draws the city a
second time, at half size, from the camera mirrored in the ground under it, and the ground tiles,
paving and road markings take that picture by Fresnel's law for water: clear in the puddles,
blurred and smeared down the frame on the wet film between them, wavering with the asphalt's
grain and, in the rain, with rings in the puddles. Screens, signs, lamps and headlights then
reflect as long images, as they do in a photograph of Shibuya in the rain. Below the high tier
the wet street (darker, smoother: the weather's own patch) reflects the sky and, through its
lower roughness, the screens' area lights.

### Contact shadows (`web/game/ao.js`, issue 138)

By day the facades and street corners read flat because nothing darkened where they meet. On
the medium and high tiers ambient occlusion is gathered from the depth buffer alone (the city is
not drawn a second time): at half the screen's size each pixel's position comes from depth and its
normal from its neighbours, a spiral of 16 samples (8 on the medium tier) in a disc of up to 1.8 m
near the camera and a little more further off gathers the occlusion with SAO's falloff, and two
depth-aware blurs take the noise out. The frame's one full-resolution pass, the lens, darkens each
pixel by it as it reads the scene, upsampled by depth (issue 352: before, a pass of its own drew
the whole frame again for this). It fades out between 160 and 420 m, so the far city keeps the
photograph's light, and is a third weaker at night, when the light is the street's own. The low
tier is untouched.

The frame-time governor (`web/quality.js`, [PERFORMANCE.md](PERFORMANCE.md)) sets its ceiling on a
device that cannot keep up: the lite level, then off, and back when the frame time allows. `?ao=0`
turns it off, `?ao=1` keeps it whatever the governor says, `?ao=show` shows the occlusion alone;
stills take `"ao"` in their views (`tools/game_shot.js`) and `tools/ao_cost.js` measures what each
level costs.

### The crowd (`web/game/game.js`, `game.crowd`)

On the medium and high tiers a city has room for its peak crowd (`pedestrians_peak`: Shibuya
1,600 walkers, drawn skinned near the camera and as instanced low-detail copies beyond); the low
tier keeps its usual number (640), so a phone draws no more people than before. How many are out
follows the hour (`hours`: the morning commute, lunch, the evening peak, the last trains),
Friday and Saturday nights (`weekend_night`) and the weekend (`weekend`; the Shibuya
Redevelopment Association counted 260,000 people a day on weekdays and 390,000 on holidays in
2014). The crowd's looks are the `tokyo` style of `web/game/people.js`; the NPCs are cast
Rocketbox avatars.

**Real people up close (`web/game/people.js` `crowdRenderer`, `game.crowd.real_from`).** At eye
level the far crowd's own low-detail character read as a doll. The nearest walkers (14 on the
high and medium tiers; 10 on a phone, from a cast of eight there, fewer on its lighter sets, which the
map built round the player left room for: docs/PERFORMANCE.md) are now drawn
as the textured Rocketbox NPCs cast for the city (`game.npcs`) and the casts `real_from` names
(Shibuya takes Tokyo's too), in their everyday clothes — the uniforms (police, delivery, pilot)
are left out. Each near walker keeps its far figure's sex and takes a scanned face, hair and
clothed body; its height is set to the Japanese adult mean (MHLW National Health and Nutrition
Survey 2019: women 1.58 m, men 1.71 m, or `game.crowd.height`) with the figure's own spread. A
city turns it off with `game.crowd.real: false` or the URL `?realcrowd=off`. A near walker whose
cast member is still streaming stands in as a loaded cast member of the same sex rather than the far
crowd's doll, so a dense crossing reads as real at once and swaps to its own character when it comes.

**Arms kept out of the body (`web/game/people.js` `armsClear`).** One clip file per sex drives every avatar of that
sex, so a pose made on one body plays on broader ones: the texting clip that three in ten of the crowd took when they stopped
put the right forearm into a suit jacket's chest at the crossing (the owner's report; the crowd and the map's people no
longer text: a pose with a prop, made on one body, read as an odd gesture on the others even out of the body, and those
three in ten now look about them or shift their weight, each from a moment of their own in the clip), and the drink, the book, the
clipboard and the camera put hands and what they hold into blouses and jackets: 47 of 166 avatar-clips had a limb or a
held thing more than 2 cm inside the torso, up to 7 cm. Each body's own torso, as it was bound, is cut into 3 cm slices
up the spine, each a ring of 24 radii carried by a blend of the spine bones (as the skin is). Each frame a few points of
each forearm and hand (spread over them by farthest-point sampling) and the corners of what the hand holds are looked
for inside the rings; every point inside, or nearer than 2 cm, asks for the turn that takes it out along its ring's
radius, the elbow's half of the forearm of the shoulder (the forearm then aimed back at the wrist, so the hand keeps its
place), the wrist's half, the hand and what it holds of the elbow. The asks are weighed by the square of how far in each
point is, so the correction grows and fades with the pose, and the turn reaches the arm through a critically damped
spring (stiff to push, soft to let go; Lowe's closed form, *Game Programming Gems 4*, 2004), so a hand that meets the
body at speed is not stopped within a frame. It is laid over the clip and taken off before the next frame. About
0.08 ms a person a frame on a session's machine. Learned from the design of contact-aware retargeting, which treats the
skinned body's self-penetration as the thing to remove (Villegas et al., ICCV 2021) and from engines' run-time limb
correction after retargeting (Unreal Engine's IK Rig and Control Rig); nothing was copied. `tools/hold_check.js`
measures every cast avatar through every held clip (docs/CHECKS.md, `hold`).

**The far crowd is the same cast (`pipeline/crowd_cast.py`, `web/assets/people/crowd_cast.glb`, issue 475).**
Past the nearest walkers the crowd was still the instanced dolls recoloured from a palette, and across a street
they read as another kind of person from the scanned ones beside them. Each walker is now drawn far off as the
very cast member it becomes up close (the same hash picks both), at the same height: a copy of the Rocketbox
avatar stood in the first frame of its sex's Idle_Neutral, simplified to about 1,000 to 1,800 triangles with its
texture seams and swung parts kept (meshoptimizer's simplifier, MIT, `pipeline/vendor/meshoptimizer/`), and
its own colour maps in one 128 x 192 picture (the body at 128, the head and the hair cards at 64; the cards cut
out, lit as one head of hair and toned to the hair under them as `people.js` `matchHair` does). It walks on the
far crowd's shader swing as the dolls did, one instanced draw a cast member, so the cast is held to twelve on
the desktop tiers (six women, six men; Shibuya's sixteen came to more draws than the dolls' thirteen) and to
eight on a phone, where the copies' pictures go up at half size. The step from far to near changes
the detail and the gait (the swing to the clip), not the clothes, the face or the height. The dolls stay for a
walker whose cast member has no copy, and for a city with no cast; `?farcast=off` brings them back to compare.
Considered and not taken: octahedral impostors (a picture per view angle: 8 to 16 MB a cast at a readable size,
and a flat card where the crowd's shadows and night lights need a body), and the near walkers' skinned clips on
every walker (a skeleton a person: the cost the instancing exists to avoid).

**The far copy in the whole figure's tone** (December 2026). Passers-by changed tone as they went away: their far copy
was drawn darker than their whole figure, in the same hue (`tools/crowd_colour.js` MODE=swap failed on and off, 29
against 28, on whichever walker stood near the camera). The light was not the cause: the copy and the whole figure take
the one shader (`litMaterial`, the street's light and the cast's key, rim and sheen), and taking away the normal map,
the shadows, the sky's reflection or the change of clothes from both moved nothing. Set beside each other in the game,
every cast member at three distances, the far copies were wrong in four ways, each made where the copy is made:
- **wound inside out where the simplifier folded it.** The avatar is wound as its normals face, all of it; the
  simplifier's collapses fold 2 to 15% of a body over (a skirt's front, a leg under a hem). The whole figure is drawn
  from both sides (the avatars' materials are double-sided) and the copy from its front only, so a folded triangle was
  culled where it faced the camera: the copy showed the inside of its own back through its front, lit from behind.
  `crowd_cast.py` `facing` winds each triangle as its corners' normals face (none against now, from 2 to 15%);
- **simplified out of its legs.** The simplifier stopped at its triangle count or an error of 0.2 of the figure (35 cm),
  and a dress over bare legs could only be brought down by taking the legs and the arms: `R_Female_Adult_11`'s copy was
  a dark dress on two boots. The body and the head now stop at 0.02 (`SHAPE`, 3.5 cm), the hair cards at 0.2 as before: a
  fifth more triangles in the copies, the coarser copies past 60 m as they were;
- **its picture shrunk darker.** The avatar's 1,024 px colour map was made 128 px in sRGB, where the mean of a cloth's
  light and dark texels comes out darker (1 to 4 levels of lightness, never lighter), with the darker gutter between the
  picture's islands mixed into their edges. It is now shrunk in linear light, as the GPU filters it, after the gutter
  is filled from the islands (push-pull); the same holds the GPU's smaller mip levels at their edges;
- **wetted as paving is.** The weather tells a person from a thing by `isSkinnedMesh` (`weather.js` `dress`), and the
  far copies are instanced: in the rain a copy went 26% darker where a person goes 12%, glossier, and took the whole
  snow. `people.js` marks the crowd's meshes as people (`userData.person`) and the weather reads it.
`tools/far_tone.js` holds it: every cast member set down facing the camera at 5, 12 and 25 m, whole and as its far copy
in the same clothes, at day, dusk, night and on a wet street, on a phone and a desktop, read band by band (legs, hips,
chest, head) from the frame as drawn; `crowd_cast.py --check` holds the winding, the shape and the picture's method.

**Where they are** (`game.crowd.places`, issue 494). One number for a whole map (the pool over `radius_m`, about
0.0008 walkers a square metre) left the busiest square of a city as empty as its back streets: at 12:30 nobody
stood within 32 m of the player at Tokyo's or Sydney's start. Three causes, three changes:

- *The opening.* The crowd's first placing was meant to put people anywhere, the player's side too, but it asked
  for the game's first second, and the title card holds the crowd while the game's clock runs under it. Everyone
  was put as a latecomer is: out of sight and 270 m off, or 45 m off where the crowd gathers. Now the crowd's
  first step, and the step after the hour is *set* (a still, the menu's clock, a story's cut), put people anywhere
  (`actors.js` `opened`, `crowd.fresh`); a clock that runs on still brings people in on foot from out of sight.
- *A density by place.* A map lists where its people are: `places: [{id, at, r, share, pull, hours, paths}]`.
  `share` is the part of the walkers put on the street who are put within `r` of the place (by its share among
  the places near the player), `pull` how often a walker near it takes the way towards it at a footway's end,
  `hours` `[hour, weight]` on the share (a station's forecourt at the commute, a quay from mid-morning). They are
  the same walkers, so the pool, and the frame, cost what they did. Tokyo: the Marunouchi side of the station.
  Sydney: Circular Quay's west promenade and the concourse between the station and the wharves. Shibuya's
  scrambles were places already (`crowd.hot`, set from the junctions).
- *Ways across open paving* (`places[].paths`). Footways are mapped as lines, and a quay thirty metres wide has
  two: the crowd walked those in file and left the paving bare. A place adds the ways people take across it (the
  water's edge, the plaza between its lawns), for the crowd only; `game.js` lays them on the ground and
  joins each end to a mapped footway's end within 6 m, and drops what is not ground to walk on.

Tokyo and Sydney have `hours` now (an office district's day; a commuter quay and foreshore's), with
`pedestrians_peak` for the desktop's pool, so the lunch hour is fuller than 3 a.m. Measured with
`tools/crowd_around.js` (`TIER`, `SIM`), `tools/frame_cost.js` and `tools/mem_check.js`; the numbers are in
issue 494. `pipeline/game_sync.py` copies these settings into `game.json` without a rebuild.

**Who is on the street** (`game.crowd.cast`, `web/game/game.js` `realCast`). The walkers drawn as people were the
story's NPCs in the order of their names, which put the office suits first, and three faults made copies of
them: the pick of a character was the walker's number modulo the cast's size, so a group that set out together
was one man eight times; a walker whose character had not streamed stood in as the first one loaded, and stayed
so; and only four of the cast were fetched ahead. A map now names its cast from every character built, in order
(six women and six men on a desktop, four and four on a phone): Shibuya's young crowd in everyday clothes with
every fourth a visitor from abroad, Marunouchi's office workers and shoppers, central Sydney with about a third
of Asian background (the shares are estimates). The pick is a mixed hash, the whole cast is fetched at the start,
and a stand-in gives way as soon as the walker's own character has come. Hair is part of a character's head:
another style is another head built in Blender (`blender/build_people.py` tags), or another cast member's worn at run
time ("One face a body, and heads in turn", below).

**Heads and hair** (issue 505). Two walkers on one body should differ above the collar, so a cast also names the
same body under another head or hair colour: `R_Female_Adult_08_f016`, `R_Female_Adult_15_f011_brown`,
`R_Male_Adult_11_m017`, `R_Male_Adult_13_m008_grey` (a Rocketbox head is its face, its hair's cut and its cards;
`brown` and `grey` recolour it). A cast's names are built whether or not a story's NPC wears them
(`pipeline/fetch_rocketbox.py` `npc_cast` reads `game.crowd.cast`). A cap or a hat is not built: the far copies
could not show it, and it would be one more picture a head.

**One face a body, and heads in turn** (issues 321 and 322, 22 December 2026). At the kerb four of a group of five wore
one suit under one face. The cast is the same seventeen bodies (eight on a phone) in a smaller download, told apart by:
- *a face each.* Four of the eight women wore `f011` and four of the nine men `m017`; each body now has a head of its own.
- *a deal, not a draw.* A sex's cast is shuffled and gone through before anyone comes again (people.js `realOf`), so the
  people who walk together, numbered one after another, are never one body.
- *heads worn in turn* (people.js `rig.wear`). Every avatar of a sex has one skeleton, so a body can wear another cast
  member's head, already on the GPU: no download, picture, draw or triangle more. Only where the far copy, which has the
  body's own head, does not give it away: hair as long, deep and wide to a few centimetres and as wide at the neck, as
  dark, and a face near in tone (`pipeline/crowd_cast.py` `hair_shape`, `tones`; people.js `headsOf`). The body's skin is
  taken to the face it wears.
- *a person over that*: a shade of skin and of hair, the skull a few hundredths longer or broader, a height and a build.

Measured: a phone's cast 2.67 MB to 2.32 and 63,600 triangles to 62,400, a desktop's 5.69 to 5.42 MB and 136,200 to
136,400; the far copies of the cast 12,300 triangles to 11,000 (phone) and 27,100 to 25,200, the coarse ones 2,700 to 2,550
and 5,700 to 5,400. On a phone two women with a ponytail, two with a bob and three men with short hair make 18 people of
eight; the man in the hood keeps the head it was built over.

**An evening in October** (22 December 2026). About 20 degrees after sunset: the man in shorts and the woman in a T-shirt
gave way to a waistcoat over a shirt (`R_Business_Male_04_m002_black`) and a belted jacket, jeans and boots
(`R_Female_Adult_07_f016`). Short sleeves are left on a few.

**What a crowd does** (22 December 2026). One in seven reads a phone, standing or walking (people.js `READS`): the arm an
umbrella's hold raises, the head bowed, a lit screen, one draw near the lens; the far copy raises the same arm by the
share it already has. In the rain the hand takes the umbrella. Half, not three in ten, wait in another clip than the first.
What the lighter far copies saved goes to more people at the crossing: 690 for 640 on a phone, 1,700 for 1,600 at a
desktop's peak, for the triangles there were. Still owed: prams, the old and the very young, someone running late.

**Hands of the face** (22 December 2026). `match_skin` had never matched a swapped head's body (docs/LESSONS.md L80); it
moves all the bare skin the mask finds by one gain, in linear light, and every person in use is built again with it.

**What a crowd carries** (22 December 2026). In a photograph of the Scramble nearly everyone has a bag; of ours nobody
had. Tags `daypack` and `shoulderbag` (`blender/build_people.py`) sew one on in the body's own material, cut from the
flattest patch of the darker of the wearer's clothes: 190 to 290 triangles, no draw, no picture, dyed with the clothes, in
the far copy too. Paid for by the far copies' hair cards (`CARDS`). Two of a phone's eight carry one, six of a
desktop's seventeen; still far short of a photograph.

**The shares, checked** (issue 505). Central Sydney: the 2021 Census counts 211,632 people in the City of Sydney
(ABS QuickStats, LGA17200), by ancestry English 25.1%, Australian 16.8%, Chinese 16.8%, Irish 10.7%, Scottish
7.5% (up to two each), 44.6% born in Australia, 7.8% in China, 3.0% in Thailand, 2.7% in Indonesia; Mandarin is
spoken at home by 8.6%, Cantonese 2.8%, Thai 2.8%, Indonesian 2.1%. So about a fifth to a quarter of residents
are of east or south-east Asian background; the cast's three in eight (and the visitors a quay has) stays an
estimate on the high side of that, not a count. Shibuya: the Tokyo Metropolitan Government's survey of foreign
visitors' behaviour (2023) has 67.1% of them visiting Shibuya, the most of any district (Shinjuku and Okubo
57.4%); that is the share of visitors who come, not of the people on the crossing, for which no count was found:
every fourth walker a visitor stays an estimate.

**The same person in other clothes** (`web/game/people.js` `DRESS`). A cast of a dozen fills a crossing, so two of
one character meet, and side by side in the one red shirt, or three in the one taupe suit, they read as copies.
Each walker wears one of eight: a coloured cloth turned round the wheel and quietened (a dark one nearly to
charcoal: the first pass put a crossing in green and purple suits), a neutral one lighter or darker with a little
dye (navy, sand, brown, grey), as Tokyo dresses. The same far and near; the skin is left as scanned, and the head has its own material. No new pictures and no new programs
beyond one.

**A Tokyo street's colours** (issue 64). The owner, from the opening's still of the north-west kerb at dusk: some
clothes were too bright, and one look told the models were the same. The still had one man in a black-and-white
argyle sweater vest ten times or more, and women in aqua, mint, lime and sky blue. Three causes:

- *The cast.* Of the six men a desktop draws, two were the one body, Male_Adult_13's argyle vest, under two heads
  (`_13`, `_13_m008_grey`), and two more were Male_Adult_11's shirt under two heads; the women were three bodies
  twice. A turn of the hue does nothing to a black-and-white print, so a third of the men at a kerb were that vest.
  `game.crowd.cast` now names six bodies of each sex, no two alike (`R_Female_Adult_14_f016` the beige trench,
  `R_Business_Female_04_f013` the dark pinstripe suit, `R_Female_Adult_08_f016` grey T-shirt and jeans,
  `R_Female_Adult_11` the brown dress, `R_Female_Adult_15_f011_brown` the shirt, `R_Female_Adult_17_f011` the
  T-shirt; `R_Male_Adult_20_m008` brown jacket, `R_Male_Adult_11_m017` dark shirt and jeans,
  `R_Business_Male_06_m017` white shirt, `R_Male_Adult_06` jacket, `R_Male_Adult_05_m008` camel jacket and olive
  trousers, `R_Business_Male_03` black suit), every one built with its skin mask, with no new build. The argyle
  vest is out of the crowd. A phone's four and four are the first of each list.
- *The colours.* The change of clothes turned a cloth round the hue wheel and quietened it, so a green T-shirt
  became aqua or lime and a blue blouse a sky blue. Now every change, the first too, draws the turned hue to the
  nearest of four street hues (navy, brown to camel and beige, olive, a dark wine; their directions measured from
  sRGB navy 35,45,75, brown 120,80,50, olive 95,95,60, wine 95,35,45, made linear) and holds its colour to what
  that hue has at its lightness (chroma over luminance: dark navy 0.8 down to 0.12 for a light one, brown 0.75 to
  0.22, olive 0.35 to 0.12, wine 0.6 to 0.12), so a light colour is a greyish blue or a beige, never a pastel. Twelve
  changes instead of eight, three of them near grey or black (each keeping a third of the colour and a dye of navy or
  sand, so that different people in the grey change are not one grey top), and a walker's colours lighter or darker as a whole.
  Still one program, the same far and near, no new pictures or attributes (the colour kept rides in the length of
  the turn's vector).
- *Who wears what.* A walker's change of clothes was drawn at random, so the same man in the same clothes stood
  three times at one kerb. Now each cast member's walkers are dealt the twelve in turn from a start of its own,
  and the list goes dark and light by turns (near black, then a light grey or sand), so one person's walkers one
  after another are not two shades of one colour, and two in one change are as rare as a cast of twelve allows.

**Eight more in the cast** (issue 77). With twelve, a view of two hundred people at the Scramble still saw one body
twenty times, told apart only by its change of clothes. Eight bodies no one had worn were built for the crowd
(`python blender/build_people.py --npcs --no-clips --only ...`, each with its skin mask): `R_Business_Female_01_f011`
black suit and white blouse, `R_Female_Adult_02_f013` light knit and denim skirt, `R_Female_Adult_13_f016` grey vest
and jeans, `R_Female_Adult_05_f011` short jacket and jeans (its pink drawn to a dusty brown by the change of clothes),
`R_Male_Adult_02_m017` beige knit and brown trousers, `R_Male_Adult_18_m008` grey hoodie, `R_Male_Adult_04_m017` dark
jacket, `R_Male_Adult_12` denim jacket. Passed over: the robes and the headscarves (Female_Adult_06, 10 and 16,
Male_Adult_19 and 21), the track jacket in royal blue and white (Male_Adult_17), and the bodies the story's people
wear. A desktop or a tablet draws ten of each sex (`game.js` `HIGH_CAST` 20); a phone keeps its four and four. The far
copies of twenty are 0.70 MB (`crowd_cast.glb`, from 0.42).

The palette's sources (facts only, nothing copied): no count of what a Tokyo street wears was found. Web Japan,
"Goodbye Black, Hello Gray" (2007: black, grey, navy, brown and beige the basic colours), Highsnobiety's Tokyo
street style report (December 2019: black, brown and grey), Oggi's ranking of the colours working women in their
thirties wear in autumn (2022: beige second, black and navy third) and FASHIONSNAP on Japanese brands' colour ranges
(2024: the cheaper ones black and three or four colours) agree with photographs of the Scramble at a weekday
evening: black, charcoal, navy, grey and white most, beige, camel and brown next, some olive, few saturated colours
and almost no loud prints. Measured in one view with `tools/crowd_count.js` (COUNT=80 on `tools/game_shot.js`
and `tools/story_play.js`): the numbers are in issue 64.

**A mask for the skin** (issue 505). The change found skin by its colour, so a tan waistcoat or a beige coat was
taken for skin and stayed as scanned, and a dark hand could be read as cloth. `blender/build_people.py`
`skin_mask` now marks each cast member's bare skin in its body picture's alpha (204; cloth 255): the hue of that
character's own hands, on faces where a body can be bare, reached over the mesh from a hand, the neck or a leg.
The material stays opaque; only the crowd's shader reads the alpha (`OE_SKIN_MASK`), and a far copy's cell carries
it with its head and hair marked too (`pipeline/crowd_cast.py`), so hair keeps its built colour. A character built
before has no `mask` in `people.json` and is read by colour as it was.

**Holes in the mask** (November 2026). A walker in a dark dress had a navy patch on each knee (the owner: "is that a
pattern or a bug?"). The mask had left the knees' lit side as cloth, a hole in the skin of each leg in the picture:
its faces fell short of the count of texels with the hands' hue (a knee is redder than a hand), so the change of
clothes dyed them the dress's colour. Twenty-three of the fifty masks had holes like it, from a few texels to 6,900.
`skin_mask` now fills a hole the skin closes round where the picture is skin's colour by the plain test (warm: red
over green over blue), and carries the mask on into the islands' margins outside every face, where a filter and the
smaller mipmaps read it at a seam; no garment beside the skin is reached either way. `tools/people_lineup.js DRESS=k`
draws a cast member in the crowd's change of clothes k, which is where a hole shows (in its own clothes nothing is
dyed, so the knees looked right).

**Cloth taken for skin** (November 2026). The opposite fault: at Hachiko's wall the owner saw a woman in a pale
jacket with large salmon-pink patches on its sleeve and chest ("the clothes need fixing too"). She was
`R_Female_Adult_05_f011`, whose own shirt is a pink check: its pink squares have the hands' hue, so the walk from the
hands went on through the sleeves' faces, the mask marked bands of the check as skin, and the change of clothes left
them pink on a jacket dyed pale grey, lit as skin besides. Measured over the twenty in the crowd's cast
(`tools/skin_mask_audit.py`, which draws each body's picture beside its mask), more had garments marked: a beige
knit's sleeves and chest (`R_Male_Adult_02_m017`, a fifth of the body's picture), brown trousers and shoes
(`R_Male_Adult_05_m008`, a quarter), a brown hoodie's sleeves (`R_Male_Adult_20_m008`), and a few small pieces on two
more; among the rest of Shibuya's people, a gloved woman's whole beige coat (`R_Business_Female_03_f011_glove_liftcap`,
half her body's picture: in gloves the face is the reference) and tan trousers (`R_Male_Adult_14_m017_grey`). A
garment so marked never took the crowd's change of clothes, so its wearer's copies all wore it. Colour texel by texel cannot tell them from skin; each face's texels as a whole can. `skin_mask` now keeps, of
the faces the walk reached, those whose skin-like texels together are the hands' (`whole_skin`): a hue angle (CIELAB)
within 12 degrees, at least half the chroma, 0.38 to 1.35 of the lightness, and no more fine detail than skin (the
check's lines measure four to seven times the hands', the knit is 24 degrees yellower, the jacket and the shirt a
third as light and as coloured; a thigh in a skirt's shadow is darker and greyer than a hand, by half at most, and
as smooth). The walk still joins skin to a hand, the head or a leg through the body's own faces, so a bare forearm
beyond a wristband the test drops is kept. A sandal's straps and a boot's tan leather, marked before, are cloth now.

**A neckline is bare** (November 2026). A woman in a navy suit worn over bare skin had a beige V at her neckline with a
dark ring round it: only the V's middle was marked, as its rim's faces are weighted to the upper chest (Spine2), which
was not among the bones a body can be bare on, and the change of clothes dyed the rim the suit's colour. Spine2 is
among them now; a beige top there is told from skin by `whole_skin`.

**The far crowd torn where a limb meets the body** (November 2026). In the rain at the Scramble the owner saw clothes
"with lots of clipping or skin showing where it shouldn't": shards off a vest at the arm holding an umbrella up, tears
at shoulders, elbows and knees with the warm inside of the model showing through. These were the far copies
(`pipeline/crowd_cast.py`), which the shader poses by parts (people.js `crowdPose`: each leg from the hip and the knee,
each arm from the shoulder, the umbrella's arm raised and its forearm folded). Each corner took its heaviest bone's
part whole, and the triangles were cut apart where two parts met so the simplifier would keep the edge, so wherever
the artist had blended a garment across a joint (a hem weighted partly to a thigh, a sleeve's top to the chest), the
two sides went separate ways and the gap opened. From first principles the near walker's skinning does not tear: it
blends. So does the far copy now, at no cost when drawn: each corner carries its limb and its share of it (and of the
limb below the knee) from its skin weights (`_PARTW`), the shader turns it by that share of the limb's angle, and
nothing is cut apart; the shares go to the simplifier beside the picture's coordinates, so it keeps where a body bends.
A doll of the far crowd is posed as before. `tools/perch_cast.js QUERY=&crowdnear=0` draws every walker as its far copy.

### Hair: strands, not a shell (`web/game/people.js`, issue 74)

Every conversation is shot over Kagami's shoulder, so the back of Kagami's head is the asset the player sees most.
A Rocketbox head of hair is two things: hair cards (the `*_opacity` material: strips cut from a 1024 px picture of
strands) and, under them, hair painted on the head's own mesh; a long head of hair falls down the back as part of
the head. Both were drawn as any other surface, the cards cut at one alpha and everything lit as a matte skin: one
near-black shell, its hem cut in teeth, with no sheen from the street. They are drawn now as real-time hair is
drawn on cards, on the hero characters and every NPC alike (`strandHair`, `hairMaterial`), with no new picture: a
phone's memory is unchanged.

- **The strands.** Each vertex of the cards and of the head's hair carries the strand's way (from the crown down
  over the skull, laid along the hair's surface), how far it is off the skull, and its way round the head
  (`hairTR`, `hairSK`, worked out once a character from its rig: the pelvis, the head and the eyes). The way round
  the head, in clumps of about 4 mm at the skull, gives each clump its own shade and a finer grain over it; both
  fade where a pixel spans several clumps, so a head far off does not shimmer. On the head's mesh, a vertex is hair
  where its picture is dark or without the warmth of skin, above the brows or behind the ears; the face is left as
  it was.
- **The light.** Kajiya-Kay's strand highlight, in Scheuermann's two-lobe form, weighted as Marschner's fibre weights
  its paths: R, the cuticle's own reflection, white, some 6% at its peak and about 5 degrees wide, shifted toward the
  root; TRT, into the fibre and back off its far wall, twice as broad and toward the tip, in the colour the pigment lets
  through twice (`hairPass`: the albedo to the power 0.8, so black hair gives next to none and its only highlight is R,
  while grey and blonde hair carry a coloured second band). Both are moved and their strength set strand by strand by
  the clumps' shade, so the band breaks into strands near and is whole only where a pixel spans many. It is taken
  from every light three.js has (the moon or sun, the street lights' fill, a car's lamps; `RE_Direct` wrapped, so
  their shadows hold), from the screens' area lights (neon.js; `RE_Direct_RectArea` wrapped: a band in the screen's
  colour toward its middle), and from the street round the head: the sky, and the street lights' and screens' own
  light where the head is (world.js `streetLight`), coming from behind the lens as the lit fronts round a crossing
  light it, with a fainter band from the screens behind on the other side. A strand on the side of the head away from
  a light takes none of it (the head of hair's own normal: the underside of a bun stays dark lit from above), and a
  card near the scalp, under the others, half. The light through the thin strands and the outline (TT) is in the same
  twice-passed colour: a grey head glows at its edge against a lit front, a black one stays dark. A wrap of the diffuse
  lets light into the hair. The physical model's own highlight, a round GGX lobe on the head's normal, is kept off
  the hair (it was a plastic cap on every head lit by the sun or a screen) and kept for the skin of the head's mesh.
- **The tone.** The root is darker (0.55 at the scalp), the ends a little lighter.
- **The edge.** With MSAA (a desktop's composer) the cards use alpha to coverage: each strand cut at its own alpha
  (a third of the old cut to one and a quarter of it, by its clump's shade), so where the picture's strands thin out
  they end one by one at their own lengths, and the cut sharpened across a pixel (Golus) so that coverage is whole
  or none except at the cut: a GPU's dither pattern is never seen. Between strands a card lets the hair under it
  through, and a card takes the normal of the head's hair under it, so its straight top edge is not a ledge. The
  card's alpha is kept up in its smaller mips. The head's painted hair opens between its strands toward its
  outline, the same way. Without MSAA (a phone, the low tier) the cards are cut at the old alpha and the head stays
  whole: the same pixels, with the new light and tone. An afterimage (`exposure`) is cut as without MSAA.
- **Cost.** One more program for the head and one for the cards (they had their own already); two vertex
  attributes a hair vertex; a few dozen instructions in the hair's fragments. No texture.

**Why the light was weighed again** (the owner's report, November 2026). At the Hachiko plaza at 17:39 the crowd's
black hair and Kagami's read as a grey, silver wig, and walking on, the sheen came and went. The cards' and the
head's pictures are black (sRGB 20 to 28); the shader had laid over them a second lobe in a warm grey that black hair
was given too, three bands from the street (lit fronts behind the lens, the cast's key to its side, the screens
behind) whose broad lobes together covered the whole head, an outline that glowed in that same grey, and the
physical model's GGX highlight: some fifty times what the hair's own colour gave back, so the street's light where
the head stood decided whether a head was black or silver, and that light goes from a lamp's pool to the dark between
two lamps in a few steps (`streetLight` is a plan of the pools). Now black hair is black wherever it stands, with
one narrow white band that moves with the light and the lens, the street's share taken with a knee so it breathes
from one pool to the next, and the sky's stand-in for the lit fronts in their warm white, not the sky's blue.
`tools/hair_shot.js` and `tools/game_shot.js` take `PEOPLE=<file>` to draw an older `people.js` beside the new one;
`tools/views/hair-plaza.json` is Kagami at the Hachiko kerb from the front and over the shoulder at 17:39, 17:55,
night and day, with the crowd round her.

`tools/hair_shot.js` sets a character's head before a lit shop front over the shoulder of another, with and
without MSAA, and from the front (the lashes and brows are cards too), with the game's own people.

**What was surveyed** (November 2026). Hair cards in three.js are drawn opaque with an alpha test or alpha hash, and
alpha to coverage where MSAA is on (three.js forum threads on hair cards and `alphaToCoverage`; three.js's own
`ALPHA_TO_COVERAGE` path does `smoothstep(alphaTest, alphaTest + fwidth(a), a)`, MIT). Ben Golus, "Anti-aliased
Alpha Test: The Esoteric Alpha To Coverage" (2017): the sharpened coverage and keeping alpha in the mips; adopted,
written here from the article. Kajiya and Kay, "Rendering fur with three dimensional textures" (SIGGRAPH 1989) and
Thorsten Scheuermann, "Practical Real-Time Hair Rendering and Shading" (ATI, SIGGRAPH 2004 sketch): the strand
highlight and its two shifted lobes; adopted, written from the papers. Marschner et al., "Light Scattering from Human
Hair Fibers" (2003), and Karis's UE4 approximation of it, model the R, TT and TRT lobes physically: here R and TRT
are Scheuermann's two lobes and TT the rim's transmission, a fraction of the cost, and since the owner's report their
weights are the fibre's (R some 6% and white; TRT and TT in the colour the pigment lets through). Chiang, Bitterli,
Tappan and Burley, "A Practical and Controllable Hair and Fur Model for Production Path Tracing" (EGSR 2016), relate
the colour a head of hair shows to its fibres' absorption; adopted as a power of the albedo (`hairPass`), not their
polynomial. three.js's
`MeshPhysicalMaterial.anisotropy` (KHR_materials_anisotropy) stretches a GGX lobe along a tangent; it costs the
physical material's whole program on every person and has no second lobe or transmission, so it was not used. No
code was copied from any of them.

### People in the street's light (`web/game/people.js` `castPatch`, issue 123)

Issue 74's hair took its highlight from the game's lights, and the launch review still found Kagami's hair one black
shape in every over-the-shoulder shot, her cardigan flat, and the cast's skin and cloth flat. `tools/cast_probe.js`
gave the reason in numbers: at 17:14, the first frame's hour, the scene has no sun or moon to speak of, one point light
at 0.25 and the hemisphere; everything else that lights a person is the street's own light where they stand (world.js
`streetLight`: the lamps, the shop fronts, the screens) and that was laid on them evenly, as on paving, with no
direction. A strand highlight from a light that is not there is nothing, and an even light gives a fold or a cheek no
form. So a person is lit as a film lights one in a street at night, from the light that is there, with no new picture,
no new pass and no new program (the patch goes into the one every person's material already had):

- **A key.** The street's light comes from the lens's side, above and to one side, wrapped: 0.3 round cloth (a knit
  lets light round), and on skin further in the red than in the blue (0.8, 0.42, 0.28), so the terminator on a cheek
  is warm, as light scattered under skin leaves it. The far side keeps four tenths. From dusk, before the street's
  lamps are up, the lit fronts round a street are already most of a person's light and the game's lights say nothing
  of them but the sky's: the sky's light stands in for them, warmed, and fades out as the day brightens (above a mean
  sky of 0.25 to 0.6), so the day is as it was.
- **A rim.** The screens and the sky behind, on the outline that faces up and to the other side, in their own colour.
- **Cloth's sheen.** The fibres standing off a knit or a wool catch light at grazing angles all round: a fourth-power
  Fresnel-like term in the cloth's colour, half desaturated.
- **Skin's highlight** (not on a phone: `quality.js` `lean`). A broad lobe toward the key: a cheekbone, the bridge of a nose.
- **Hair.** The light round the head (the same sky and street) now gives three broad bands across the strands: from
  above and behind the lens, from the key's side and from the screens behind on the other. A broad source makes both
  of Scheuermann's lobes wider and the second (through the strand, in the pigment's dark warm brown, which black hair
  has too) as strong as the first. A little of that light is scattered among the strands, wrapped round the strand's
  own normal toward the lens. A card's colour is matched to the head's hair under it by channel, within a quarter of
  their tone's ratio (a card of brown strands over black hair read as a patch at the nape).
- **Skin from cloth.** By the character's mask where its body's picture has one (`OE_SKIN_MASK`), by the head's own
  material (everything on it that `strandHair` did not mark as hair), otherwise by colour.
- **Cost.** A phone: about thirty instructions more in a person's fragments, no texture, no uniform, no program more
  (`tools/mem_check.js` unchanged). Nothing moves in time.

`tools/hair_shot.js` is lit at the game's own levels for dusk (from the probe) with the street's light as the game
gives it; `NOLIGHT=1` leaves that out.

**A white under the street's light** (the owner's report, 24 November 2026: at the Center Gai gate at night, the man in
a white shirt glowing over the whole crowd). Measured: the shirt's picture (`R_Business_Male_06`, the crowd's cast) is
0.72 linear at its median, at cotton's own (Rocketbox's whites run 0.72 to 0.85: the rash guards and the pilots' shirts
at the top), so not the albedo. The light was: the key (up to 1.5 times the street's light the paving under them
takes), the rim, the sheen and the dusk's sky give a person more than the ground, which a dark coat or a face takes
well, and a near-white went over the tone curve's shoulder, 230 of 255 at night and 235 at dusk against 190 in the
noon sun, its folds gone. Two things now hold it, both in the cast alone, so the day is as it was:

- a near-white is taken down for this light as a film's wardrobe takes a white shirt to an off-white: above 0.4 a
  colour keeps two fifths of its lightness in the cast, its hue as it is (skin, hair and darker cloth are under it);
- the street's light on a person is held under a ceiling set where the picture is, as a sign's face is (world.js
  `faceCap`, the same `uFaceCap`): its luminance eased in from 0.35 of a face's ceiling and never past 0.6 of it,
  about where a white shirt lands in the noon sun. A person lit by the street is never brighter than in the sun. On
  the largest channel, as a sign's face is held, it took a face down by an eighth too (skin's red runs well over its
  lightness); on the luminance a face is under the knee.

Seen inside the hero level, where it began: the level's ground takes 0.45 of the city's street light (its own lamps
are baked into it) and a person all of it, so the people stood brighter than the ground they stood on. The stills are
`tools/views/white-cloth.json` (`figures` stands chosen characters in a view, `tools/scramble_shot.js`).

**What was surveyed** (November 2026; written here from the papers and talks, no code copied).
| What | Source | Licence of its code | Taken |
| --- | --- | --- | --- |
| Skin's warm terminator as a wrap per channel | Penner, "Pre-Integrated Skin Shading" (SIGGRAPH 2011 course); a LUT-free fit described on Simon's Tech Blog (2015) | none used | the three-term wrap; no curvature term |
| Light scattered among strands, a fake normal round the strand | Karis, "Physically Based Hair Shading in Unreal" (SIGGRAPH 2016 course) | slides only (Unreal's source is under Epic's EULA and was not read) | the wrap round the strand's normal, in the pigment's colour; not his three Gaussian lobes |
| Rim from the light that is there | Mitchell, Francke, Eng, "Illustrative Rendering in Team Fortress 2" (NPAR 2007) | paper only | a Fresnel rim on the outline facing up and away, coloured by the street and sky |
| Cloth's sheen | Estevez and Kulla, "Production Friendly Microfacet Sheen BRDF" (2017); three.js `MeshPhysicalMaterial.sheen` | three.js MIT (not used: the physical material's program on every person) | its shape at grazing angles as one term |
| Translucency without a thickness map | Barré-Brisebois and Bouchard (GDC 2011); three.js `SubsurfaceScatteringShader` | three.js MIT | not taken: ears and nostrils are too small in these shots to pay for it |
| Hair in a browser | Scthe `frostbitten-hair-webgpu` and `WebFX` (TressFX strands) | MIT | not taken: strands and WebGPU; a phone's memory is full (issue 105) |
| Shells | Babylon.js `FurMaterial` | Apache-2.0 | not taken: shells suit fur and cropped hair, not an avatar's cards |
| Two passes for cards (opaque core, blended fringe) | common practice | - | not taken yet: twice the hair's draws; the next step for the hem (below) |

**What is left** (issue 123's comment has the stills). The hem of a long head of hair is still the avatar's own
cut: cards over the head's painted hair, ending in a few broad points; a soft hem wants new cards built in
`blender/build_people.py` or the two passes above. Cloth has the avatars' own normal maps and no weave of its own.
The crowd takes the same light (it is one patch) but none of this was tuned on it.

### Hair, the second pass: the head's own hair (`web/game/people.js`, issue 123)

The first two passes (issue 74's strands, issue 123's light) did not reach the hair that matters most. An avatar's
long hair is part of its head's mesh, a shell down the back, and the cards only lie on it.

- **The head's hair was never marked as hair.** `strandHair` finds the skull from the rig to tell hair from skin, to
  run the strands from the crown and to darken the root. It took a joint's place through `mesh.bindMatrixInverse`,
  which an attached skinned mesh sets to its node's inverse whenever the scene is updated; a face's mesh hangs on a
  node a hundredth the size and turned. Once a model had been in a scene the skull was sixty units over the pelvis,
  every vertex was "a metre and a half off the skull", and no vertex of the head was marked: Kagami's back was the
  avatar's grey painted shell with plain shading. Now through the inverse of the bind matrix (`bindInv`).
  `tools/hair_probe.js` prints, for the one you play, how many of the head's vertices are marked as hair, and fails
  when none is (it is not one of `tools/check.sh`'s checks yet).
- **With the strands on, black hair was silver.** The lobes were tuned on the cards, which are wisps; on a whole
  surface under a dusk sky they lit all of it. The head's hair and the cards take them at half.
- **The hem is the avatar's own.** A fringe of loose ends hung from the hem (strips cut strand by strand in the
  shader) was built and taken out again the same day at the owner's word: it looked strange. Nothing is added to
  the hair's outline.

Surveyed (ideas only; no code or asset copied): Lengyel et al., "Real-time fur over arbitrary surfaces" (I3D 2001:
shells and fins); Scheuermann, "Practical Real-Time Hair Rendering and Shading" (SIGGRAPH 2004) and Kajiya and Kay
1989 (the shader's lobes since issue 74); Wyman and McGuire, "Hashed Alpha Testing" (I3D 2017); Marschner et al.
2003 (why black hair keeps only the uncoloured first lobe: the reason the lobes were halved); Babylon.js
`FurMaterial` (Apache-2.0, read for its cost, not adopted); three.js `MeshPhysicalMaterial.anisotropy` (MIT, r153,
not used: Kajiya-Kay is already in the hair's own patch); Poly Haven and ambientCG offer no hair strand textures.

Photographs of dark hair at night beside the stills (Wikimedia Commons):
"DSCF1184 A woman with a floral back tattoo ... at night.jpg", PattayaPatrol, CC BY-SA 4.0;
"Neon in the streets of Shibuya (9412153000).jpg", Maarten Heerlien, CC BY 2.0.

Stills: `tools/game_shot.js` with `tools/views/kagami-back-123.json` (her back in focus at dusk and at 19:30),
`docs/images/people/hair-123-back.jpg` (main beside this pass).

Not done: the hair is a painted shell with shaded strands, not a groom; nothing in it moves; cloth has no weave of
its own and skin no pores. Faces are issue 12.

### Hair, the third pass: no lace, and a fringe that lies deeper (`web/game/people.js`, issues 170 and 186 B)

- **The lobes at full again.** Issue 123 halved the strand lobes on the head and the cards against the old weights,
  where black hair caught a grey sheen fifty times its own. Under the fibre weights above ("Why the light was weighed
  again") black hair stays black at full strength, and at half Kagami's head read as one dark shell in the close
  shot (#186 B). The narrow white band is what tells strands from a shell.
- **A white lace round every card of grey or brown hair.** The texture's colour is dilated into its transparent
  fringe (it is the hair's own grey to alpha 0), so the lace was the shading: light through thin strands (TT) was
  weighted by each card's alpha, so every card's fringe glowed, including the ones lying over more hair. Light comes
  through a strand only where the street is behind it, so that term is now weighted by the head of hair's outline as
  well (`hThin * hRim`). Black hair's TT is near zero, which is why only light hair showed it.
- **Depth at the fringe.** Where a card's strands thin out, they lie under the hair over them: the fringe is a shade
  darker (to 0.72 at the cut) and takes less of the light round the head (to 0.55), as a depth map shades a card's
  fringe in an offline groom, where before it was made a little paler. This costs a smoothstep and needs no texture.

Surveyed for #170 (ideas only; no code or asset copied):
- alpha to coverage with the cut sharpened across a pixel (Ben Golus, "Anti-aliased Alpha Test: The Esoteric Alpha
  To Coverage", 2017): already in since issue 74, kept;
- hashed alpha (Wyman and McGuire, I3D 2017): stable only under temporal accumulation, which this pipeline has no
  pass for. On a phone without MSAA it shimmers, so not adopted;
- two passes, an opaque cut then the fringe blended and sorted back to front (Unreal's and Unity HDRP's hair cards,
  EA's Frostbite strand talks): it doubles the hair's draws and needs a sort per head; not for the phone tier, and
  the desktop's coverage already hides the fringe's steps;
- per-texel flow, depth, root and ID maps (Unreal's and Unity's hair card workflows; AMD TressFX, MIT, for strands):
  the avatars' cards are laid out as arcs with the strands running across them, so a flow cannot be taken from the
  UVs. It would need a bake from the picture's own structure tensor into a second texture per head, which a phone's
  memory budget cannot carry for a whole crowd. Left open on #170. The depth map's effect, a darker and less lit
  fringe, is taken from the alpha already there.

The phone tier gets the same shading at the same cost: the cut stays a plain alpha test there.

**The hair's end, and the camera's strap** (the owner's report, 23 November 2026: the ends of the hair look like a
tassel's fringe; the strap round the neck seems sunk into the jacket, broken in one place or the jacket's colour).

- Below the nape the cards lay along the head's painted hair where it goes in under the collar, and came out of the
  jacket in strips beside the lock. `people.js` `looseEnds` leaves those triangles out once a character: below 11 cm
  under the skull's middle behind the neck and 15 cm at the sides, past the painted hair's hem, or off it by more than
  1.8 cm below the ears. Below the nape a long head of hair is its painted lock, and the cards stay round the head.
  `tools/hair_probe.js` prints how many triangles went (46 + the nape's on Kagami).
- The strap was laid 3.5 mm over the *nearest* surface, which under a lapel's roll is the shirt: it went in under the
  lapel and the collar and stopped at the lapel's top in a hard cut, and where the nearest normal turned over at the
  lapel's edge the strap twisted in facets. `blender/build_people.py` `neck_camera` now lifts every point of the line
  and both of its edges to the outermost cloth seen from outside (a ray in toward the body's axis), and lays the strap
  flat across the way out from that axis, which turns smoothly.

Stills: `tools/hair_shot.js` (`PEOPLE=` the commit before beside this one), `R_Female_Adult_09_f011_grey_handbag`
at dusk, `R_Female_Adult_15_f011_brown` by day and at night, `H_Kagami_W` at dusk and night; `tools/game_shot.js`
with `tools/views/kagami-back-123.json` and `tools/views/hair-plaza.json` at 1440x900 and 390x844.

### The crossing's sound (`web/game/audio.js`, `game.look.sound`)

The constant beds are off in play: the crowd's murmur and the screens' music were too loud and
always there, so the game keeps them silent; `?noise=1` on the game's URL brings them back. The
station's announcements and the walk signals' calls still play.

All synthesised, no recordings: the crowd's murmur (noise through two voice bands pulsing at a
syllable's rate) as loud as there are people round you; the screens' music, muffled across the
street, while they play (9:00 to midnight); and now and then the station's two-note chime
and an announcement too far off to make out. All of it is heard from the camera, so a film hears
what it sees. The walk signals' bird calls are no longer part of it: they play at every
signalled crossing, from the signal heads (`web/game/walkcalls.js`, [GAME.md](GAME.md), "Walk
signals' calls"), and `sound.signal` is ignored.

### The far skyline (`web/farcity.js`)

The owner's ask (November 2026): the far Tokyo, Tokyo Tower and the Skytree, as pictures if need be, for the depth the
views from SHIBUYA SKY and the flight lack. The map's buildings end at its frame; past it the far land (`farland.js`) is
flat, its built-up land a glow: from 229 m the eye looked over it to Shinjuku, Roppongi and the bay and found nothing
standing.

What the games do (looked at, no code taken): a far landmark is an impostor, the model drawn once into a picture with its
own coverage and turned to the camera (Epic's octahedral impostors, Ryan Brucks 2018, for objects seen from every side; a
card turned about its own axis for one seen from a narrow range of directions, as these are from Shibuya, 4 to 11 km
off); a far city is its massing from data, low prisms whose facades are what a facade is at that distance (bands of
storeys, a share of lit windows), under the air's haze. A photograph as a backdrop was not used: it cannot follow the
hour, the weather or the season, and its own haze and light would sit under the scene's.

What was built:

- `pipeline/far_city.py`: every roof face of Project PLATEAU's LOD2 models of the 23 wards (MLIT, CC BY 4.0; the
  vector-tile mirror the map's own heights come from, indigo-lab, MIT) within 14 km of the frame's middle and outside the
  frame, at least 45 m tall 2 km out and 5.5 m more a kilometre beyond, simplified to a few corners, stood on the far
  land's ground: 4,300 faces, 123 kB (`farcity.bin`; with the near band below, 22,800 and 630 kB). The tiles are PLATEAU's 2020 models; the towers finished since
  (Azabudai Hills' Mori JP Tower, Japan's tallest, between the Scramble and Tokyo Tower; Toranomon Hills' Station and
  Residential towers; Tokyu Kabukicho Tower; Tokiwabashi Tower; Takanawa Gateway's Linkpillar) are added from
  OpenStreetMap's footprints and heights (ODbL) wherever no PLATEAU face as tall stands.
- The near band (December 2026, the walk's review): with only the towers past the frame, the walk's opening flight and
  the helicopter saw the map's own city end on a line about three kilometres off, and past it a lit plain with lone
  blocks on it. The land just past the frame is the same city of ten- to forty-metre blocks the map's streets run into,
  so within 1.5 km of the frame every block at least 12 m tall stands (`NEAR_H`, `BAND_KM` in `far_city.py`), and over
  the next 1.5 km the rule rises to the towers' own: 22,800 faces, 630 kB. A phone draws only the faces over 100 m, as
  before. Their light is not a tower's: a low block's storeys are under a pixel there, and lit as a tower's are (the
  building's whole share, spread over its pixels) the band was a flat grey-white sheet brighter than the lit city in
  front of it, backwards for dusk. So a block under 45 to 90 m is a dark mass whose lit groups come as dots, a share
  of them that falls from 45% at 2 km to 10% at 9 km, warmer and dimmer than a tower's (`farcity.js`, `fcLow`); taking
  the window light off left the band dark, and darker walls or no haze changed it little, so the light was the cause.
  And the plain under it (`farland.js`) glowed up to four times brighter toward the horizon, a lit orange floor the
  eye ended on; it is held to half as much again, so it sits under the band and the view ends in haze. Before and after
  from the opening's first point and the helicopter's, at blue hour and at night: `docs/images/far-band.jpg`.
- `web/farcity.js` draws them in sixteen sectors round the frame's middle (what is behind the camera is not drawn),
  under the far land's own air (`OE_FAR`, world.js edgeHaze). A face is glass in most towers, stone or tile in some,
  each its own tone; its storeys a band of glass over a spandrel, settled to their mean once a storey is under a pixel.
  After dark its offices light as the map's own do (buildings.js occupancy: most at dusk, a few by midnight), by the
  9 m run along a floor, at the map's own lit rooms' level, under cool white, a building in five warmer. Two things
  first drew every far tower as a pale grey block against a darker sky, and were corrected: a storey there is about a
  pixel, so whole floors lit at twice the map's level summed to a half-lit facade (now runs, and the map's level; a
  lit storey's line dims as it spreads under a pixel); and the edge haze's colour, lit for the plain under it, is
  taken darker over the towers by night (`nightHaze`), so a far tower stays a dark mass with its lights in it. A light on each tower's top over 60 m (one a tower, night.js
  `D.farTops`) flashes with the map's own, forty times a minute.
- `blender/build_far_towers.py`: Tokyo Tower (the lattice Open Earth 3D modelled, from its published outline: 333 m, a
  base 80 m a side, the decks at 150 m and 250 m, seven bands of International Orange and white) and TOKYO SKYTREE (634 m,
  a triangle 68 m a side turning round by 320 m, the Tembo Deck at 350 m and the Tembo Galleria at 450 m, the gain tower
  over 497 m, white tubes round the concrete core) modelled and drawn square on and orthographic: their colour and
  coverage by day under an even sky and a sun from the upper left, and the masks of what lights them after dark
  (`web/assets/far/`, 0.4 MB). The page stands each at its real place, turned about its axis to the camera, under the
  same air, and tints the masks by the date: Tokyo Tower's Landmark Light orange from October to early July and white in
  summer, the decks' windows warm; the Skytree's Iki (a pale indigo blue) one night and Miyabi (Edo purple) the next.
- What it costs. The geometry carries no normals (flat shading takes each face's from its slope) and its facade
  attributes as 16-bit whole numbers: 20 bytes a vertex. On the low tier (phones) only the faces over 100 m, the cards at
  a quarter of their size (a tower is a hundred pixels on a phone's screen at most) and packed to ASTC where the GPU
  takes it; and, since the far skyline is seen from SHIBUYA SKY and the flight and hardly at all from the street, it is
  built only once the camera is over 90 m and let go five seconds after it is back under 60 m. A phone's GPU peak
  (tools/mem_check.js) stays at the 268 MB it had without it; with it built at once it was 275, over the 270 budget.
  `?farcity=off` leaves the far skyline out, to compare.

**At night, as bright as a photograph has them (issue 281).** From the air at 21:00 the far towers stood as dark boxes over a
lit plain. They lit by a rule of their own, not the near buildings' (`buildings.js` occupancy): every far tower was an
office, emptied to a tenth of its floors by 21:00, and once a storey was under a pixel its light was cut to 0.3 of its
share so that a tower would not read as a pale block. Now a far tower takes the near rule (an office empties through the
evening, a tower of flats or a hotel fills, each building 0.3 to 1.7 times the share), keeps the whole of its light at a
distance, and lights its floors in groups a pixel or more high and its runs in groups a pixel or more wide (powers of
two, so a group keeps its floors as the camera nears), each group lit at the building's share: bands of lit and dark
floors, steady as the camera moves, rather than one even tone. Stills from 400 and 500 m at 18:30 and 21:00, before
and after: `docs/images/far-lights-281-desktop.jpg`, and `docs/images/far-lights-281-phone.jpg` with a finer grouping
(groups from 0.7 of a pixel) beside the one taken, for the owner to judge.
Again on 14 December 2026, after the far band (its low blocks lit as dots) and from the same views at 21:00, desktop above and phone below: `docs/images/far-lights-281-now.jpg`. Every far tower carries its lit floors and the warning lights their tops; none stands as an unlit box. Past the frame the far land's air takes about half of a tower's light at 5 km from 400 m up (`FAR_BASE` 0.32 and the air's own, world.js), as a clear night's 25 km of visibility does (Koschmieder: 0.46 through 5 km). A photograph to set beside them, from the same deck: Kakidai, *SHIBUYA SKY 4 (Skyscrapers of Shinjuku)*, CC BY-SA 4.0, and Wei-Te Wong, *Shibuya Sky (49286393003)*, CC BY-SA 2.0, 21 December 2019 at 17:11 (Wikimedia Commons; not in the repository: Commons refuses this machine's downloads). Open: the phone's groups of floors read as a mosaic of squares a pixel or more across at 390 px, coarser than a phone's own screen draws them.

**Bodies of mid-toned floors, not a checkerboard or a barcode (issue 281's review, December 2026).** Those squares were the cells: floors and runs along them grouped to a pixel and each cell lit or dark at random, so every far tower read as the same grey-blue mosaic, variation the eye cannot explain. Once a storey is under about two pixels (the cells come back from there in), a far face is now lit by floor and by nothing else: floors in groups of a pixel or more, each group at its own lit share drawn round the building's within 0.78 to 1.22 of it (neighbours within 1.6 to 1), one group in sixteen near empty, the same the whole way along the floor, in the building's own light (an office cool and emptying late, flats and hotels warm); and half the towers of 120 m and over have their top six metres lit a little brighter, a crown. A floor far off is a mix of lit and dark rooms, a mid-tone. Two tries before it: each band at the bare mean made every tower one dim slab; each group wholly lit or wholly dark made a black-and-white barcode, worst on a phone's nearest tower. The near band's low blocks take their rooms' share, falling with the distance. Before and after, the three views at 21:00 and 18:30, desktop and phone: `docs/images/far-bands-281.jpg`; the phone's nearest tower at twice its pixels, before, barcode and after: `docs/images/far-bands-281-near2x.png`. Held by `tools/far_bands.js` (target `look`): far towers on a bare page, inside each tower the light's change along a floor against its change from floor to floor (the checkerboard 0.94 to 1.06 of it, the floors 0.08; at most 0.35), and the share of floor-to-floor pairs over 2 to 1 (the barcode 19%, the floors 2 to 3%; at most 10%). Counterexamples `look.far_bands` and `look.far_stripes`. A phone draws what it drew: no records, no programs and no passes more.

**The far city's night against the near city's (the owner's sheet, December 2026).** At 21:00 the far towers read as cool,
mid-toned lit boxes a step lighter than the warm city in front of them. Taken apart from the helicopter and from SKY's
deck (`docs/images/far-night-parts.jpg`: A as drawn; B with the windows' light off; C with the far haze off as well): the
walls themselves are dark masses, as the near city's are; the tone is the windows' light, spread over a face whose floors
are under a pixel, and the far haze adds little. Its level is the near city's own: a lit window far off sends 0.38 of its
lamp, where buildings.js sends 0.44 and more for a run of rooms under a pixel. What was not the map's own was the colour:
the far city had a palette of its own, paler and cooler (its "white" 1, 0.95, 0.86; its "warm" 1, 0.8, 0.56). It now
takes the map's lamps and their shares (buildings.js lampC: coolC, whiteC, warmC; an office three in four cool, else white;
a home, a hotel and the low city's blocks cool in coolHomes, Japan's 0.55, white in a fifth, else warm), as FC_* in
farcity.js. tools/far_band.py (static `farband`) holds a lit face far off, an office's and a home's, to the near city's:
its light 0.75 to 1.1 of it, its hue (red over blue) within 5 %. Counterexample `static.far_lamps`. Before and after
beside the owner's sheet: `docs/images/far-night-grade.jpg`. What is left is the owner's: a skyline as dark as a
photograph's, with its windows as points, would draw a far lit window darker than the near city's own rule does.

## Frame time by tier

Measured with `tools/scramble_shot.js` (the median of a run of frames at each view). In this
repository's checks that is Mesa's llvmpipe, a software renderer, which is only good for
comparing one build with another; a real GPU was not available to measure.

Shibuya, from the middle of the scramble at 21:00, 1440×900, median frame (ms), November 2026:

| Tier | main before | this change |
|---|---|---|
| low | 750, 750 | 700, 733 |
| medium | | 1,750 |
| high | 1,467 | 2,217 |

The low tier is unchanged or a little faster (no area lights, no mirror, the crowd thinned by the
hour). On the high tier the software renderer pays for every area light in every lit fragment
and for the larger crowd; on a GPU those are cheap, but this was not measured on one. A device
that runs slowly can drop a tier in About.

## Stills

`tools/scramble_shot.js` takes stills from free cameras with the world running, at the hours
and weather a views file names (`tools/views/shibuya-scramble.json`: from Hachiko, from the
middle of the scramble and from the Starbucks window over it, by day, at dusk, at night and at
night in the rain).

## The sky's light after the weather changes

The light from the sky (`web/world.js` `setSun`) is made with the clouds as lit for the cover of that moment. The
weather set its cover afterwards (`web/game/weather.js` `light`), so a storm that cleared between two hours left the
day lit by its clouds, about an eighth darker in a street between towers (luma 54.6 against 62.2), until the sun
had moved on or a lost context made the sky again. `light` now has the sky's light made again, once, where the
cover is no longer the one it was made under (`skyStale`). Found from the game check's lost-context step, which
held or failed by the hour the run had reached: at night the two skies are alike.

## Bodies on the ground

Before 22 December 2026 nothing said that a person stood on the paving once the sun was down. The sun's shadow map ends with
the sun; the ambient occlusion (`web/game/ao.js`) is gathered from half a screen's depth, on the desktop's and the middle tier
only; the lamps cast no shadows. So at the hours the story is told, dusk into night, the crowd and the cars floated on evenly
lit ground, and on a phone they did at any hour.

`web/game/grounding.js` darkens the ground by what each body near the lens hides from it, worked out and not painted:

- **The sky.** An upright body of radius r and height h, at a distance d, hides asin(r/d)/π of the way round and
  h²/(h²+d²) of an even sky's light on level ground. That leaves about half at a person's feet, nine tenths half a metre off
  and all of it before two metres. The guide is the same shape laid along his spine.
- **A car.** Nearly all the sky under its floor, half at its sills, none a metre off.
- **The lamps** (after dark). A shadow away from the lamp that lights the spot most, and on the high tier a second from the
  next, as long as the lamp's height makes it, softer the further from the feet, and as strong as that lamp's share of the
  light there. The lamps are `night.js` `standing()`: where they are drawn, the mapped ones moved to their posts.
- In the sun its share falls by three fifths, since the shadow map draws the shadow there.
- An afterimage in the story's Stop hides nothing. He is not there, and that is one way to see it.

It is one draw of small quads that multiply what is under them: no texture, no pass, no colour of its own. The cap and the reach
are the tier's (220 bodies within 70 m on high, 140 within 55 m on medium, 70 within 38 m on low); with more bodies than the cap
the reach draws in, so that the nearest are the ones drawn. The quads lie on the ground's slope as the walk's floor has it, and
their depth is taken 5 cm nearer, since that floor and the drawn paving are a few centimetres apart.

The survey: screen-space occlusion needs the depth of the whole picture and cannot see under a car from a person's eyes; a shadow
map a lamp is a pass a lamp; a baked blob is right at one hour. Occlusion worked out from simple shapes is a well-known method
(Iñigo Quilez's articles on the occlusion of a sphere and a box give the closed forms). The cylinder's form and the lamps' part
here are our own working, and no code was copied.

Held by `tools/grounding_check.js`: two seconds on a page with no map, before the push when these files change, and in `mem`. It reads the
light left on a floor, on both kinds of depth buffer, on a slope and with the walk's floor 3.5 cm off the drawn one.

## The ground knows its lights

Hachiko Square at 21:00 was one flat sheet of red-brown, hardly a joint in it, no gleam, and the shop fronts lit neither the
road before them nor whoever stood there (stills of 21 December 2026). Each light held at nothing in turn from that view:
the bake, the lamps' map and the screens' area lights each gave the paving some light, and none of it a joint. By L54 the
list was made of what light does there in a photograph, and what in the code draws each:

| What a photograph has | What drew it | Now |
|---|---|---|
| pools under the lamps | the bake; `night.js` map | the same |
| the joints and the tactile bars picked out by low light | the sun alone: after dark every light on the ground was a colour multiplied by the paving's and added, with no direction | `web/sheen.js`, its relief (where the tier has normal maps: high and medium) |
| a sheen on dry paving towards each lamp and front | nothing, but the four or two area lights of the screens | `web/sheen.js`, every tier |
| streaks on wet ground | the mirror, high only; the area lights on medium; nothing on a phone | `web/sheen.js` adds the lamps', fronts' and signs', and on a phone the screens' |
| a shop front's light on the pavement and the people before it | the bake, on the level's own surfaces, at the strength its picture is drawn at | `night.js`, on every surface that takes the street's light (docs/NIGHT.md, "What a shop front gives its street") |
| contact | `web/game/grounding.js` | the same |
| haze and skyglow | `world.js` `AIR`, `edgeHaze` | the same |

**The survey** (22 December 2026): what draws many lights with a gleam in a browser.

| Work | What it does | Licence | Here |
|---|---|---|---|
| three.js [ClusteredLighting](https://threejs.org/docs/pages/ClusteredLighting.html) | point lights sorted into clusters of the view, a fragment reading its own cluster's | MIT | Not adopted: for `WebGPURenderer`, and the game renders with `WebGLRenderer`. The street needs a few lights that matter, not hundreds |
| Forward+ in WebGL ([an example](https://github.com/clach/Project6-WebGL-Clustered-Deferred-Forward-Plus)) | the same from a texture of lights | varies | Not adopted: a sampler the ground's shader has not got (sixteen), and a loop of unknown length on a phone |
| Representative point (Karis, "Real Shading in Unreal Engine 4", SIGGRAPH 2013) | an area light's highlight from one lobe | a paper | Adopted, as `neon.js` has it for the screens |
| Tatarchuk, "Artist-Directable Real-Time Rain Rendering in City Environments" (SIGGRAPH 2006 course) | a wet street's lights as stretched images | a paper | Not adopted as such: a GGX lobe seen low stretches by itself |

**What it does.** The ground's shader is given the twelve lights that matter most to the ground in view (ten on medium, eight
on low, five of them on a dry street), each with its place, size and colour: the lamps, the lit faces the level lists and, on a phone, the screens. Each puts
there its reflection by the surface's own roughness, which the rain lowers, so the same term is a sheen on a dry street and a
streak on a wet one; and the light already there is moved to the faces of the stone that look at it. A light counts by its
strength over its distance squared, if its image can fall in the frame (the lens's own width: a phone's tall one is 27 degrees), and only if the camera sees it; it comes and goes over half a
second. No texture, pass or program is added, and by day the loop is one test. Dry paving is drawn at its own
roughness and normal map, with nothing added: 2.5 times both was chosen first, on stills whose lights were a third of the way
in, and in full it doubled the ground's light at 21:00 (`tools/night_ground.sh` failed). After a cut the lights are in at once.

A reflection is never brighter than its light as it is drawn (`AS_DRAWN`): taken at the strength a front throws, a window's
gleam on dry paving seen low was a white burst many times the window. On a wet street it is an image: at a share of that strength (`WET`),
and broken by the stone's grain except in a puddle, which is smooth.

**What it costs a phone** (24 December 2026). By the light: on the low tier the gleam was 12 to 15 % of a frame at 21:00, and
each light a like share of it. Two things halve that. What every light has in common (the eye's ray, the mirrored ray, the
eye's half of the lobe) is worked out once, in the world's axes, and not again by each: the same picture for a quarter less, on
every tier. And a phone's dry street lights five of its eight places (`DRY`). Dry, every light's lobe is wide and reaches every
pixel, so it costs the most and shows the least: beside eight, walking, the picture is within 1 of 255 by the mean. Wet, all eight
stay: one light fewer is a streak gone from the plaza, and most pixels pass most lights over. The three come and go as any
other light does, over half a second, as the street begins to wet.

**The rain on a level's own paving.** The Scramble's paving was wetted as a wall is, two fifths of the gloss and no puddles, and
its zebra paint not at all: `weather.js` asked for the mark of paving over the landmarks' materials only. The mirror hid it on the
high tier; a phone's wet night was a dry one a little darker. One rule says it now for every material (`dressOf`).

Stills from Hachiko Square: `docs/images/night-light-phone.jpg` (dusk, 21:00 and 21:00 in rain, before and after) and
`docs/images/night-light-desk.jpg` (21:00 before and after; dusk and rain after). From an earlier build of the same day than the last.

Not done: a wall and a person take no gleam from it (the people's shaders are their own); the ground outside the level has the
lamps alone, since only the Scramble lists its lit faces.

**What moves.** The traffic signals' lit lamps and the cars' within 60 m of the lens are among the lights to choose from: a red
over a wet crossing, a tail lamp that brightens as it brakes. They take a place only where they are worth more than what has it.
Their strengths are estimates on the lamps' scale.

Held by `tools/sheen_check.js`, seconds on a page with no map: a gleam on the way to a lamp and not beside it, a wet one
brighter and less than half as wide, the joints lit unevenly, and nothing by day, from behind a wall, from the back of a front
or after the shops shut. A phone's wet street keeps all its lights (counterexample `mem.sheen_dry`).

## The blue hour's west

In the first minutes after sunset the west still holds a warm band under a deep blue, and the city's lights have just come up to
it. The page's sky was one blue all round: as the lamps come on it is mixed to two colours, a zenith's and a horizon's, by height
alone, and the haze goes over its foot in one tone, so which way the sun had gone was lost with the first of them. The arch
(`world.js` `uArchK`) is added after both, towards the sun: orange at the horizon, a pale cream, then the blue, its strength
falling with the sun and gone at 4.3 degrees down, twenty minutes after sunset: while it lasted to 12 degrees it washed the blue hour
to a greyish violet, and that is the hour the story is named for (`night_ground` holds the sky at sunset+20). It is in the sky's light too, so glass and the street take it. Its height is
set for a street: ten degrees up is where the roofs end, and a band as low as a sea horizon's was behind them. Its colours and
strength are by eye, on stills of the Scramble 6 and 15 minutes after sunset, not from a measured sky.
