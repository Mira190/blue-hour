# Observability: visitors, play time and service levels

> **Scope, November 2026.** The project is now one story on one map: Blue Hour, at the Shibuya Scramble
> ([STORY.md](STORY.md)). This page was written while the project built many maps, a globe and a model viewer.
> Where it names another city, the title screen, the viewer or the reef sites, it describes work kept at the tag
> `archive/world-2026-11`; the shared code it explains is the code Shibuya runs.

**Blue Hour's own dashboard** is built by `tools/posthog_bluehour.py` (*Blue Hour: players, the case and service
levels*): who plays (country, language, time zone, device, system, GPU), how far into the case they get and where they
leave it, the time spent in each beat, and the service levels, for this project's pages only. The PostHog project and its
key are shared with Open Earth 3D, which this project was split from; its dashboard (`tools/posthog_dashboard.py`) mixes
both, and so does `tools/slo_report.py --posthog --every-site`. Without that flag the report is Blue Hour's alone.

The site is static (GitHub Pages), so it has no server logs. The country is PostHog's own, from the request's address at
its end (`$geoip_country_code`); this code sends none. Since version 6 the story's page (no address after `#`) is counted
as the game, `game:shibuya`: before, it was counted as the globe the project once had, and none of the game's own
fields (spot, mode, frame rate by place) were read from it.

The site is static (GitHub Pages), so it has no server logs. Every page loads `web/telemetry.js` first. The
script watches the page from outside and sends a few small events in batches. The game and renderer
code does not change for it: what the visitor is doing inside a view is read from the handles each view
already exposes (`window.__city`, `window.__game`, `window.__reef`).

## What is measured

| Event | When | Main fields |
|---|---|---|
| `view` | the page opens, or the hash changes to the globe, a city's model (`#<id>`), its game (`#play-<id>`), or a reef site (`reef/?city=<id>`) | `view`, `city`, `first`, `new_visitor`, `visit_n` (page loads in this browser), `days_since` (since the last), `from` / `from_s` (the view before, and its seconds), `gl_reload` (the page was loaded again by `glcare.js` in the last minute, after its WebGL context was lost) |
| `load` (also `kb`, `req`, `cached`: kilobytes transferred, requests, and the share from the cache) | the view's loader fades (`ok: true`), shows its error (`why: "error"`), or the visitor leaves first (`why: "left"` / `"closed"`, with what the loader said); the title screen, which has no loader, when the first frame of its opening or menu is drawn | `ok`, `ms` (from the hash change; the page's first view counts from the navigation itself), and the stages (below): `fetch_ms`, `decode_ms`, `build_ms`, `frame_ms`; from version 8 the game's warm-up between built and the first frame: `warm_prog_ms`, `warm_tex_ms`, `warm_buf_ms`; and the title's programs linked ahead (`web/bank.js`): `bank_n` listed, `bank_hit` taken, `bank_miss` asked for and not in the list, `bank_ms` when the last was linked; when each part of the build began: `land_ms` (the far land in), `surface_ms`, `footways_ms`, `junctions_ms`, `trains_ms`, `people_ms`, `story_ms`; and `away_ms`, how long the page had been out of sight by then |
| `time` | half a minute into a view, when the tab is put away, the view changes, the page closes, and every 5 minutes | `s` (seconds on screen and ready since the last one), `eng_s` (of those, engaged), `fps` (median), `slow` (share of frames over 50 ms), `frames`, `inp` (the slowest tap or key, ms, if over 40) and from version 8 which it was: `inp_on` (what was pressed: its id, or its tag and first class), `inp_type` (the event), `inp_wait`, `inp_run` and `inp_paint` (its time split into the wait for the page to take it, its handlers, and from them to the frame painted after) and `inp_spot` (the spot then), `heap_mb` (Chromium), and the frame's tail and cost ([below](#what-a-frame-costs)); with the sound on, `snd` (the Stop's tape, the reverb and the rate: `deck hybrid 48000`), `snd_late` (how far, in ms, the audio thread fell behind the wall clock: a browser reports no missed block, but the context's clock moves only as blocks are made), `snd_stall` (readings, ten a second, 25 ms or more behind) and `snd_at` (where the worst was: `opening above`, `frame 1: stop still`); `snd_xrun` and `snd_gap` (the output's clock, `getOutputTimestamp`, stepping 2 ms or more behind the wall's and staying: underruns, each a click, and their ms in all; WebKit's `currentTime` counts frames made, not frames heard, so a crackle shows here and not in `snd_late`) and `snd_xat` (the three places with most); `snd_dev` (the device: `ios c4 s393x3`, its kind, cores and screen's short side and pixel ratio), `snd_shed` (the most levels the sound gave up in the slice: [SOUND.md](SOUND.md), "Giving up sound before a click"), `snd_shed_s` (seconds at levels 1/2/3) and `snd_drop` (street voices not made); the probe's readings (`snd_lag`, `snd_lag_max`, `snd_lag_at`, `snd_lost`, `snd_olate`, `snd_main`, `snd_wk`, `snd_under`, `snd_under_ms`, `snd_states`, `snd_lat`, `snd_polls`, `snd_live`: each time the context's clock fell 6, 25 and 100 ms behind the wall's and came back, the worst and where, read on every frame, a timer and a worker's tick; [SOUND.md](SOUND.md), "What WebKit does, and what a page can see of it"; `?snd=1` shows them on the page); `snd_music`, `snd_el` and `snd_quiet` (a phone's music on media elements: how many play, their stalls and the worst, and that no context is made yet); `snd_off` (seconds the context was not running while sound was wanted and the page seen) and `snd_mute` (the Sound switch off). The last second before the page is hidden is left out of all of them (`web/game/audio.js` `health`; [SOUND.md](SOUND.md), "Every sound on the audio thread") |
| `dwell` | with each `time` | `spot`, `mode`, `s`, `eng_s`: the same seconds split by where the visitor was and how they moved, with the frame rate there (`fps`, `slow`) |
| `jank` | with each `time` that had a frame of 150 ms or more | the worst long frame of the piece: `ms`, `block_ms`, `script` (the file and function that took most of it), `script_ms`, `style_ms` (Long Animation Frames; Chromium); from version 13 `at_s` (seconds after the view was ready) and what the frames in its span asked of WebGL ([below](#what-a-long-frame-asked-of-webgl)): `gl_ms`, `sync_ms`, `sync_n`, `sync_top`, `links`, `first_use`, `new_progs`, `tex_mb`, `tex_ms`, `tex_top`, `buf_mb`, `buf_ms`, `mips`, `gc_mb`, `led_n` |
| `quality` | the view changes its own quality (`OETelemetry.set`, 30 a view at most) | what the view said: a governor's `scale`, what it has shed; on a phone `lv`, the level of its set (`quality.js` `level`) and `astc`; `at_s` (seconds into the view). The same fields ride on the `time` events |
| `tour` | the model's tour reaches a stop, ends, or is taken over | `action` (`stop` / `end` / `leave`), `stop`, `stops` |
| `mode` | the game leaves its title screen (`start: true`), or the player changes how they move (on foot, car, ride, heli, ferry, rail, photo; at a reef: walk, swim, snorkel, scuba, boat) | `from`, `to` |
| `story` | the story's case begun or taken up again (`begin` / `resume`), each frame reached (`frame`), each print taken (`print`, or `spent` when taken from the wrong place), the player seen through (`seen_through`), every wrong answer (`wrong`, version 7: the summation's are never a card, so `seen_through` does not count them), a hint asked for (`hint`), the first time the player walks (`walked`: a Stop left by one who never moved), the last card (`end`); and frame 1's job before the world stops, step by step (version 12): the office's call said (`call`), each raise of the camera (`raise`), the camera's words given when it was offered and not taken (`nudge`), the corner held, the moment the world stops (`held`) | `action`, `ep`, `frame`, `prints`; on `wrong` also `q` (the question of the talk, from 1) and `what` (`said`: the name or the statement, `print`: the right words on a print that does not prove them); on `hint` `n` (1 to 3); on `end` also `spent`, `failed`, `pairs`; on `raise` `n` (the how-manyth) and `framed` (her corner in its frame lines at that second), on `held` `raised` (how many raises it took). Read in order they are the episode's funnel: how many begin, reach each frame and finish. While the story is on, the spot is the frame and its beat (`frame 3: stop shoot`) and the mode is `story` |
| `quest` | the game's tracked quest moves a step, or a quest is done | `action` (`step` / `done`), `from`, `stamps` |
| `exit` | the page closes (`pagehide`) | `page_s`, `view_s`, `views`, `idle_s` (since the last input), `ready`, `tour_max`, `hidden` |
| `crash` | a page load finds that an earlier one of this browser died while on screen | `prev_view`, `prev_city`, `prev_spot`, `prev_mode`, `prev_ready`, `prev_stage` (the last step of the load the page named; `held` once a phone had played a minute at its level), `prev_lv` (the level of a phone's set the dead page ran at, `quality.js` `level`), `prev_mb` (what the view had downloaded, decoded, in MB: the memory signal on Safari and iOS, which give no heap; version 5), `prev_up_s`, `ago_s` |
| `level_wait` | the game's way into the story (the opening's skip, the crane down from the title, a story taken up again) finds the hero level the player stands in ready, or waits for it behind its veil (`game.js` `holdForLevel`, issue 69) | `s` (seconds waited, 0 when it was ready), `ready` (whether it came within the bound), `tier`, `level`, `state`, and the level's warm-up so far in ms from its being asked for: `fetch_ms`, `shrink_ms`, `pack_ms`, `warm_ms` (its pictures sent and programs compiled), `upload_ms` (its vertex buffers) |
| `page` | once per page load | `ttfb`, `fcp`, `dom` (ms) |
| `error` | a script error, an unhandled rejection or a resource that failed (5 per page at most); a shader that failed to compile or link (three.js says so only on the console: `kind: "shader"`, the first line, the material's type and name; version 5); a WebGL error the game's own check found after a frame (`kind: "gl"`, `web/game/game.js` `glCheck`); from the game, a call WebGL refused (`kind: gl`: the error, then the call, its arguments and the lines that made it once the next frames, or the next load, have been traced: docs/PERFORMANCE.md, "A choice that settles") | `kind`, `msg`, `src` |
| `gl_lost` | a WebGL context is lost, except in the seconds after a view stops and gives its context up | `ready`, `stage` (the last step of the load), `up_s`, `mb` (as `crash`): lost while loading is a GPU out of memory mid-build, lost in play a driver's reset (version 5). On a phone a loss while the page is seen also counts as a death of that level at once (`quality.js` `lost`, from `telemetry.js` `noteLost` and `glcare.js`; `tools/lost_check.js`, `tools/glcare_phone.js`): iOS often takes the page a moment later, and the next load is a level lighter without waiting for the second death Safari allows; the dead page found afterwards is not counted again. The game then reloads (its walls live on the GPU alone), and not before the page is seen again (docs/PERFORMANCE.md, "Measure, then grant") |
| `boot_fail` | the start failed before the first frame and the loader said so (the guard at the top of `index.html`, issue 116) | `why` (`net`: a script did not arrive, or a fetch failed; `error`: an error after which the loader stood still, or the boot's own rejection; `stall`: nothing of the load moved for a minute with no error, no bar, step, file or GPU work (docs/PERFORMANCE.md "The loader tells the truth"); `old`: a browser without import maps), `msg`, `build` |
| `net_retry` | a fetch of the page's own was tried again (no answer in 20 s, a failure, a 5xx; a pack whose download stalled or broke off) | `why`, `n` (the try), `src` |
| `stale_page` | the page was of another commit than the site (a host that kept `index.html`), and loaded itself anew | `page`, `site` (commits) |
| `story_save` | the case could not be kept whole in this browser (storage full) | `how` (`lean`: without its pictures; `none`), `frame` |
| `clip` | the street watched (version 11; `telemetry.js` `watch`, read once a second from `window.__game` while the game is seen, never on a frame): a body inside another, or in a solid. Sent at most once in 30 s and 12 times a page, with how many of each kind were found since the last | `what` of the worst (`walker`: two walkers' middles under 0.3 m apart, a walking group's pair apart; `player`: a walker's middle under 0.35 m from the player's; `solid`: a walker's middle within 0.05 m of the walk's solids between knee and head, a building's wall or a hero level's fine cell (a rail, a pole); a post's kind, `signal`, `lamp`, `tree`, `round`...: a walker 0.15 m or more into a post), `d` (m apart, or from the post's skin), `x`, `y`, `z` (the map's metres), `n` and `n_<what>` (how many found of each since the last) |
| `yield` | the same watch: a vehicle of the traffic within half a metre of a person's body (a walker within 32 m of the player, or the player on foot) | of the worst (a moving vehicle's body in a person first): `vehicle` (`bus`, `taxi`, `car`), `who` (`walker` / `player`), `how` (`stopped` under 0.3 m/s, `slowing` by 0.4 m/s each second or more, `moving`), `v` (m/s), `into` (m of its body in the person's 0.25 m: 0 is a near miss; a driver stops 0.55 m short of one it waits on, issue 276), `why` (what the driver was doing: `light`, `person`...), `x`, `y`; `n` and `n_<how>[_into]`. Since issue 276 a driver passes a person in the road within 1 m at a walking pace and waits under 0.55 m (docs/ROADS.md, "Passing a person"), so `moving` within half a metre of the player and any `_into` of a stopped car are faults |
| `guide_stuck` | the same watch, four times a second (the checks: `tools/watch_unit.js` on made-up worlds, `tools/street_watch.js` at the Scramble, `tools/guide_way.js` along every way the story leads him): the story's guide stands while he should lead (under 0.5 m in 6 s while he goes or leaves by himself, comes back from more than 2.5 m away, or leads a player who walked on 2 m or more and is further along the way than he is), or turns more than a whole turn while he stays within 3 m | `how` (`still`; `spin`, a whole turn one way; `twitch`, turns back and forth adding to two turns: his facing flicking between two aims), `state` (his: `lead`, `fetch`, `go`...), `way` (the frame and beat: `frame 4 meet`), `moved` (m), or `turn_deg` and `net_deg` (all the turning, and its net one way) and `far` (m to the player), `s`, `jam` (he said he was jammed), `x`, `y`, `to` (where he was going); `n`, `n_still`, `n_spin` |

A checkout served on this machine (`localhost`) sends nothing unless asked (`?telemetry=debug` or `?telemetry=<url>`):
the checks' software renderer, driven without the automation flag, once put its slow loads and "crashes" on the
real devices' dashboard (version 5).

Every event carries a random visitor id (`bh-vid` in localStorage), a page-load id (`sid`), the device
class (phone / tablet / desktop from the pointer and screen size), the quality tier (`web/quality.js`),
WebGL 2 and software-renderer flags, WebGPU support, the viewport, the language, the time zone (`tz`, from version 6), the referring site and
the deployed version. From version 4 also the device, coarsely: `gpu` (the GPU's family and model as the
browser names it, such as `apple m1 pro` or `intel iris xe graphics`, with the driver version, device id
and API level cut away), `gpu_class` (apple, intel, amd, nvidia, adreno, mali, powervr, software, other),
`cores` and `mem` (what the browser reports, itself rounded), `max_tex`, `os`, `browser` and its major
version, and `net` (the connection's class, where the browser says); and `pcompile`, whether WebGL 2 there compiles
shaders in parallel (`KHR_parallel_shader_compile`: the loader's compile, docs/PERFORMANCE.md, issue 27). These group devices; they are not
kept to tell one visitor from another, and no canvas, font or audio fingerprint is taken.

Every event also carries where the visitor is in the view, once the view is ready: `spot`, `mode`, and in
the model viewer `tour` (`3/8` while stop 3 of 8 plays, `left 3/8` once the visitor took the view over
there, `done` after the end card) and in the game `quest`. So the last event of a page load says where the
visitor left, even when a phone kills the tab without an `exit`.

**Play time** is the sum of `time.s` in the game and reef views. The time is sent in pieces, so a phone
that kills a tab without a `pagehide` loses at most the last piece.

### Load stages

`load.ms` alone does not say where a slow load spends its time, so each `load` (since telemetry version 3)
also carries the time from the same start to each stage the page reached:

| Field | Mark | Model and game (`web/world.js`, `web/city.js`, `web/game/game.js`) | Reef sites (`web/reef/`) | Title screen (`web/title.js`, `web/earth.js`) |
|---|---|---|---|---|
| `fetch_ms` | `oe:fetched` | every data file downloaded | the terrain downloaded | the Earth's textures downloaded |
| `decode_ms` | `oe:decoded` | the packs decoded and the JSON parsed | the terrain and imagery decoded | the textures decoded and sent to the GPU |
| `build_ms` | `oe:built` | the scene built, before its shaders compile | the scene and its modules built | — |
| `warm_prog_ms`, `warm_tex_ms`, `warm_buf_ms` | `oe:warm-programs`, `oe:warm-textures`, `oe:warm-buffers` | the game's loader: the programs of what is shown compiled, its pictures sent, its vertex buffers sent (version 8; `game.js` `wpart`) | — | — |
| `frame_ms` | `oe:frame` | the first frame drawn | the first frame drawn | the first frame (the stars, while the Earth loads) |
| `ms` | (the loader) | the loader goes | the loader goes | `oe:ready`: the first frame of the opening or the menu |

The pages set the marks with `performance.mark('oe:<stage>', { detail: { view, city } })`, so they work
without the telemetry and show in a browser's performance panel; `web/telemetry.js` reads the last mark of
each stage since the view started (a mark naming another view, one left while it loaded, does not count).
The stages add fields to the one `load` event and no events of their own. A failed or abandoned load
carries the stages it reached, which says where it stuck.

The first measurements (software WebGL on the check machine) put almost all of a model's or game's load
between `decode_ms` and `frame_ms` (fetched and decoded in under a second, the first frame at 18 to 26 s): building
the scene and compiling its shaders, not the download. Real devices will tell the same or not in the
**Load stages** insights of the PostHog dashboard.

## Where visitors stay and where they leave

The sampler reads the view once a second while it is ready and on screen:

| View | `spot` | `mode` |
|---|---|---|
| Model (`__city`) | `tour <n>: <stop title>` while the tour plays; else the named place nearest the point the camera looks at (within 400 m), or `free look` | `tour`, `free`, `orbit` (plus `panel`, the open tab) |
| Game (`__game`) | `title screen`; else the neighbourhood (`game.json` `areas`), else the nearest landmark, travel point, wharf or trig within 300 m, else `streets` | the player's mode: `foot`, `car`, `ride`, `heli`, `ferry`, `rail`, or `photo`; `menu` on the title |
| Reef (`__reef`) | the nearest point of interest within 150 m, else `open water` or `shore` | `walk`, `swim`, `snorkel`, `scuba`, `boat` (plus `depth`) |

**Engaged** time is time with a tap, click, key or wheel in the last minute, or with a tour, arrival or
camera move playing. A tab left open on a game counts in `s` but not in `eng_s`.

**A page that died on screen.** While the page is visible it keeps a small note in localStorage
(`bh-alive-<sid>`, refreshed every 5 s) and removes it when the tab is put away or the page closes. A
note older than 30 s that is still there when the site next opens means the page ended without closing:
the browser or its GPU process crashed, or the system killed it for memory. The next page load sends a
`crash` with where it was. A tab killed in the background is normal and is not counted.

The note and the death it counts are the page's own, not the measurements' (`web/lifeline.js`, issue 128): the next
load counts the death against its map and the phone's level (`bh-died-<map>`) and loads a level lighter
(`quality.js` `level`) with Do Not Track, Global Privacy Control, the Credits switch off, `?telemetry=off` or an
automated browser as well; nothing of it leaves the device. Where the measurements run, `telemetry.js` adds what it
knows to the note (the spot, the mode, `mb`) and reports each dead page found as the `crash`.

The report and the dashboard answer:

- **Where do visitors stay?** Minutes by city, spot and mode, with the share engaged.
- **Where do they leave?** The last event of each page load, grouped by view, city and spot or tour stop;
  and how the page ended (closed, closed after 2 minutes idle, or put away and never back).
- **Do they watch the tour and go?** Per city: model views, tours started, the share of stops seen, end
  cards reached, and after the end card whether the visitor opened the game, stayed to look, or left
  within a minute (`LEFT_SOON_S`).
- **Do they play?** Games loaded, title screens left, the first car, helicopter and ride, quest steps and
  quests done; and the flows between views (globe → model → game).
- **Do they come back?** Returning visitors (`visit_n` > 1).

### What a long frame asked of WebGL

A long frame's `script` names only the function the browser called. The first players' worst frames (29 November 2026,
live main 35752bab) were 1 to 5.5 s on an RTX 3050, an M3 Max, an M3 and an RTX 5080, on the title and in frame 1, and
nearly all of it was script in `game.js` `frame`. To the browser, a WebGL call that waits on the GPU process counts as
script. From version 13, `telemetry.js` wraps the calls that can wait or that send the GPU a lot, and keeps a ledger of
them for each frame. A `jank` event carries the ledger summed over its frames:

| Field | What |
|---|---|
| `gl_ms` | the wrapped calls' time in all |
| `sync_ms`, `sync_n`, `sync_top` | the calls that wait for an answer (a program's status, log and uniforms, `getError`, `readPixels`, a sync's wait, a framebuffer's status): their time, their count, and the one that took longest, with its ms; from version 14 also whose it was, the program's or shader's `SHADER_NAME` (three.js's material type or name) and its fragment shader's size, as `getProgramInfoLog (f008_body 101k) 946` |
| `links`, `first_use`, `new_progs` | programs linked, programs whose first use three.js read (their link status asked) and programs drawn with for the first time (`useProgram`): a real GPU's driver finishes a program in its first draw (docs/PERFORMANCE.md, "The first players' stalls") |
| `tex_mb`, `tex_ms`, `tex_top` | pictures sent (MB, ms, the largest picture's size) |
| `buf_mb`, `buf_ms`, `mips` | buffers sent, and mipmaps made |
| `gc_mb` | the heap the frames let go (a collection: Chromium) |

Draw and uniform calls are not wrapped. A wrapped call costs two clock reads, and `useProgram` costs a set lookup.
`tools/jank_report.py` lists the long frames with their ledgers, by GPU and by spot.

## The players' funnel, from here

`python3 tools/players.py` reads these events back (read only, HogQL) into docs/PLAYERS.md: the story's funnel frame by
frame and the walk's ways in, desktop and phone apart, where a story stops, and what fails players, over the last 30
days, on the published hosts only. Most of the project's events came from our own machines (localhost, a software
renderer) and are left out; docs/LEARNING.md, "Players as the outer signal".

## Service levels

`tools/slo_report.py` computes these values. A level with fewer than 20 samples is shown but not judged.

### What a frame costs

A frame rate says that a device is slow, not why. From version 4 each `time` event also carries:

| Field | What | How |
|---|---|---|
| `f95`, `f99`, `fmax`, `hitch` | the frame 95% and 99% of frames are no slower than, the longest (ms), and the frames over 100 ms | the same `requestAnimationFrame` histogram as `fps` |
| `hz` | the display's rate as the device showed it | the fastest rate a twentieth of the frames kept, snapped to a common rate |
| `cpu_ms`, `cpu95` | the main thread's work per frame: script, style and layout | this script's frame callback runs before the view's (it loads first), and a task it posts runs when the frame's work is done; one frame in four |
| `gpu_ms`, `gpu95` | the GPU's time per frame | a timer query (`EXT_disjoint_timer_query_webgl2`) from one of this script's callbacks to the next, one frame in thirty; Chromium on desktop has it, Safari and Firefox do not |
| `draws`, `tris_k`, `passes` | draw calls, thousands of triangles and full-screen passes in a frame | the context's draw calls are wrapped for one frame in 120 and counted; a three-vertex draw without an index is a pass |
| `px_k` | thousands of pixels in the canvas | its drawing buffer |
| `bound` | what held the frame rate | `ok` within a tenth of `hz`; else `gpu` or `cpu`, whichever time is the larger; `gpu?` when the frame is slow, the script does not account for it and there is no timer |
| `loaf`, `block_ms` | long frames, and the time they kept input waiting | Long Animation Frames (Chromium) |

All of it is measured from outside: the script notes each WebGL 2 context as a view makes it, so the
renderers carry no telemetry code. The reef and alpine sites draw with WebGPU, which cannot be timed from outside:
their page reports its own frame with `OETelemetry.gpu({ ms, draws, tris, px })` (`reef/main.js`: the GPU's time from
three.js's timestamp queries summed over sixteen frames, where the adapter has `timestamp-query`, so Chromium on a
desktop; a frame's draws and triangles from the renderer's `info`; the canvas's pixels), so `bound` there is `gpu` or
`cpu` rather than `gpu?`. Their events also carry `site` (`marine` or `alpine`) and, as every page now loads
`version.js`, the release in `app`. A view may add its own state with `OETelemetry.set({ ... })` (the
resolution scale a governor settled on, what it shed): the fields ride on `time`, and each change is a
`quality` event.

What the measuring itself costs a view: one posted task every fourth frame, one query every
thirtieth, and five wrapped functions for one frame in 120.

| SLO | Target | Definition |
|---|---|---|
| Load success | ≥ 99% | city, game and reef views that become ready ÷ (ready + loader errors + visitors who waited 20 s or more and left) |
| Load time, desktop | p75 ≤ 10 s | `load.ms` of ready views on desktop |
| Load time, phone and tablet | p75 ≤ 20 s | the same on touch devices |
| Smoothness | ≥ 90% | share of play time in pieces whose median frame rate is 30 fps or better |
| Slow frames | ≤ 5% | frames over 50 ms ÷ all frames, in the 3D views |
| Error-free page loads | ≥ 99% | page loads with no script error or unhandled rejection |
| WebGL kept | ≥ 99.5% | page loads with no lost WebGL context |
| No crash on screen | ≥ 99.5% | 1 − `crash` reports ÷ page loads |
| Interaction latency | p75 ≤ 200 ms | per page load, the slowest tap or key (Event Timing; none over 40 ms counts as 0); the INP "good" line |

The report names each page load's slowest interaction from version 8 (`inp_on`, `inp_type` and its split into wait, handlers and paint): a long `inp_paint` with short handlers is a frame that was slow to draw after the press (a program linked in it, an upload), not the handler's own work.

The report also lists unique visitors (in total and by day), new visitors, views by kind and city, play
time (in total, the median and p90 per player, and by city), devices, tiers, referrers, the main load
failures and the main errors, the load stages (p75 of each by view and device), the levels by release
(`app`), and the frame's cost by GPU and by city and tier, what held the frame rate, the slowest spots and
the scripts behind the worst long frames. It reads the collector's log, or with `--posthog` the last `--days` (7) of events from PostHog
(`POSTHOG_PERSONAL_API_KEY`, a key with query read access). It exits 1 when a judged level misses its
target, so it can run on a schedule.

## Privacy

- The script sets no cookies and does no fingerprinting. Its only stored value is the random visitor
  id. The JSONL collector does not log IP addresses.
- The script sends nothing when Do Not Track or Global Privacy Control is on, when `?telemetry=off` is
  in the URL, or when the browser is automated (the checks in `tools/`).
- The page says what it measures and why, in a paragraph on its Credits screen (`web/credits.js`, reached
  from the title's menu, the pause menu and the story's last card), with a switch beside it
  (`OETelemetry.consent`). Off is kept in localStorage (`oe3d-telemetry` = `off`): it stops the script at
  once, drops what was waiting to be sent, and removes the visitor id, the visit count and PostHog's
  session from the browser; a page opened later starts none of it and makes no id. On again takes
  effect from the next time the page is opened, under a new id. Where the browser itself asks not to be
  tracked the switch is shown off and cannot be turned on. `tools/credits_shot.js` checks all of it on
  a desktop's page and a phone's.
- `CONFIG` in `web/telemetry.js` sends the events to the project's PostHog EU Cloud project. The `phc_`
  key there is PostHog's public capture key: it can write events but cannot read them. To stop sending
  events, empty `CONFIG.endpoint`.

### Other requests to third parties

Besides the events above, the pages make one kind of request to another party's server, and only when
the visitor asks for it: **live weather** (the game menu's Weather row, **Live**, or `?weather=now`;
docs/WEATHER.md). The browser then asks `api.open-meteo.com` for the current conditions at the city's
own coordinates, rounded to 0.01°, at most once every 15 minutes while Live stays picked. The request
carries no cookie, no referrer and nothing about the visitor or where they are; as with any request,
Open-Meteo's server sees the visitor's IP address (its terms say its logs may hold coordinates and are
deleted after 90 days). Nothing from the answer is sent on in telemetry. Without the pick, no request
is made.

## Where the events go

`CONFIG` at the top of `web/telemetry.js` chooses the destination:

- **PostHog** (`format: 'posthog'`, `endpoint: 'https://eu.i.posthog.com/batch/'`, `key: 'phc_…'`): the
  hosted option, and the one in use (EU Cloud). The free tier covers 1M events a month, and the project key is public by design.
  Events go through the `/batch/` capture API with `$process_person_profile: false`, so they stay
  anonymous. PostHog's insights show unique users, sums of `s` and percentiles of `ms` and `fps`.
  Each `view` also goes as PostHog's standard `$pageview` (with `$session_id`, a UUIDv7 kept per tab and
  renewed after 30 idle minutes, `$referrer`, screen and device fields), so PostHog's built-in Web Analytics
  shows visitors, pages, referrers, countries and devices. The dashboard and SLO queries read only the
  site's own events (`OURS` in `tools/posthog_dashboard.py`), so the `$pageview` copies do not count twice.
- **Self-hosted** (`format: 'jsonl'`, `endpoint: 'https://<your host>/e'`): run
  `python3 tools/telemetry_server.py --port 8890 --out telemetry.jsonl` behind HTTPS. It uses only the
  standard library, writes one JSON line per event and keeps no IP. Then run
  `python3 tools/slo_report.py telemetry.jsonl --days 7` (`--json` gives the same numbers as JSON).

Beacons use `navigator.sendBeacon` with a `text/plain` body, so no CORS preflight is needed. When
sendBeacon is unavailable or refuses the batch, the script falls back to `fetch` with `keepalive`.

## The PostHog dashboard

`tools/posthog_dashboard.py` builds the dashboard *Open Earth 3D: visitors and service levels* in the
project and keeps it up to date. It finds the dashboard and each insight by name, so you can run it again
after changing a query. Run it with `POSTHOG_PERSONAL_API_KEY` set to a personal key that has insight and
dashboard write access; `--check` runs each query and changes nothing. The dashboard has:

- **SLO scorecard** (the last 7 days): each of the nine levels with its value, number of samples and
  MET / MISS. A level is judged once it has 20 samples.
- **Visitors and play time** (the last 30 days): visitors, new visitors, page loads, views, players,
  play hours, and play minutes per player (median and p90).
- **Where visitors stay**, **Where page loads end**, **Tour funnel by city** and **The game's first
  minutes by city** (the last 30 days): the tables of the section above.
- Trends:
  - unique visitors per day;
  - play time per day, and by city;
  - views by city, and by kind;
  - load time p75 by device;
  - load success;
  - median fps by tier;
  - devices;
  - referrers;
  - errors by message;
  - lost WebGL contexts;
  - pages that died on screen, by view;
  - returning visitors;
  - engaged play, by view;
  - the frame's cost (issue 351): by GPU, by city and tier and by release (fps, the 95th percentile
    frame, slow frames, main-thread and GPU ms, draws, triangles, passes, pixels); what holds the frame
    rate; the slowest spots; long frames by script; load weight by city; and the median fps by GPU class,
    GPU ms by city and main-thread ms by city.

- **Release comparison** (issue 298): every event carries the deployed version (`app`, `web/version.json`),
  so a regression points to the release that brought it. GitHub Pages names a release `0.1.<run>` (its
  workflow's run number); Vercel has no run number, so its builds show `v0.1 · <commit>` and report `0.1+<commit>`
  (`release` in `version.json`, written by `tools/vercel_build.sh`, which `vercel.json` runs; issue 458). Builds before 14 November 2026 all reported `0.1.vercel`:
  - *Release comparison, last 30 days*: a table by version, newest first: page loads, load p75 on desktop
    and on phones and tablets, p75 of each load stage, pages that died, page loads with a script error or a
    lost WebGL context (%), median fps and slow frames (%);
  - *Load time p75 by release (s)*, *Frame rate (median fps) by release*, *Script errors per 100 page loads
    by release* and *Pages that died per 100 page loads by release*: the same as trends, a line a version;
  - *Load stages p75 by view and device, last 7 days* (a table) and *Load stages p75 (s)* (a trend of the
    five stages).

Every insight filters out events with `view = test`, which the setup checks send.

To recreate all of it in a new project: `POSTHOG_PERSONAL_API_KEY=phx_… python3 tools/posthog_dashboard.py`
(a personal key with insight and dashboard write access and project read access; `POSTHOG_HOST` for
another region). The script finds the dashboard and the insights by name and updates them in place. In the project in use (EU Cloud, project 337415) the dashboard is
*Open Earth 3D: visitors and service levels*.

## Testing

- `?telemetry=debug` logs each batch to the console.
- On localhost, `?telemetry=<url>` sends JSONL to that collector, even from an automated browser.
- `tools/telemetry_server.py` is the collector to point it at, and `tools/slo_report.py` builds the report from its log.
  The end-to-end check that drove the globe, the viewer and a reef site (`tools/telemetry_check.js`) went with them.
- `tools/telemetry_story_check.js` is the story page's: it loads with `?telemetry=debug`, takes the title's way into play,
  waits for the first `time`, and fails without the load's stages and warm-up (`warm_*_ms`) or an interaction unnamed.
- `tools/load_probe.js` measures what the service levels read, on this machine: the load's stages, a CPU profile of each,
  and the tap into play as Event Timing times it (`RUNS=2`, `PORT=8801` for another tree, `?gate=0` without the gate).

## Prior art

- [PostHog](https://posthog.com/docs/api/capture) capture API (the hosted destination; MIT-licensed
  open source).
- [GoatCounter](https://www.goatcounter.com/) and [Plausible](https://plausible.io/) (cookieless page
  counting) shaped the privacy defaults. They count pages, not values such as load time or frame rate,
  so they cannot carry the SLOs.
- The SLO style follows Google's *Site Reliability Workbook*: a ratio of good events to all events,
  with a target and a window.
- The load stages use the W3C [User Timing](https://www.w3.org/TR/user-timing/) marks (Level 3 for
  `detail`), as the web-vitals library and Lighthouse's user timings read them; the release table follows
  Sentry's release health, which compares crash-free sessions and timings by release.
- The behaviour events follow the *design events* of game analytics (GameAnalytics, Unity Analytics):
  progression steps and where in the world time goes, with a heat map's idea reduced to named spots so
  no position leaves the browser.
- The dead-page report follows Sentry's and Firebase Crashlytics' release health, where a session that
  never ends cleanly counts as crashed or abnormal; a browser cannot report its own crash, so the next
  page load does.
- Interaction latency uses the [Event Timing API](https://www.w3.org/TR/event-timing/) that INP is built
  on (Chromium and Firefox; Safari 18.2 and later).
- The frame-time measure follows the Web Vitals idea of measuring what the visitor sees. A frame over
  50 ms is the long-frame threshold of the Long Animation Frames API.
