# The players

Written by `python3 tools/players.py` from the page's telemetry in PostHog (read only), over the 30 days to 2026-12-11T14:56Z, on the published hosts (blue-hour-three.vercel.app, mira190.github.io), visitors on a software renderer left out. Do not edit by
hand: run it again. Why it exists: docs/LEARNING.md, "Players as the outer signal". Counts are visitors (a random id
kept in the browser), not people: a cleared browser is a new visitor.

## Whose events

| Source | Events | Visitors |
|---|---:|---:|
| our machines (localhost) | 20018 | 1321 |
| Blue Hour (published) | 7786 | 104 |
| other hosts (the archived site, previews) | 754 | 26 |

## The funnel, by device

| | phone | desktop |
|---|---:|---:|
| opened the page | 61 (100 %) | 43 (100 %) |
| a view loaded | 42 (69 %) | 25 (58 %) |
| began the story | 19 (31 %) | 12 (28 %) |
| reached frame 1 | 19 (31 %) | 12 (28 %) |
| frame 2 | 6 (10 %) | 2 (5 %) |
| frame 3 | 5 (8 %) | 2 (5 %) |
| frame 4 | 3 (5 %) | 2 (5 %) |
| frame 5 | 2 (3 %) | 2 (5 %) |
| frame 6 | 2 (3 %) | 2 (5 %) |
| frame 7 | 2 (3 %) | 2 (5 %) |
| the last card | 2 (3 %) | 2 (5 %) |
| walked 3 m inside the story (story 'walked') | 3 (5 %) | 11 (26 %) |
| left the story for the walk (mode story to foot) | 0 (0 %) | 0 (0 %) |
| on foot from a menu (the title's Walk Shibuya, or back from the pause menu) | 35 (57 %) | 18 (42 %) |
| a load failed | 11 (18 %) | 11 (26 %) |
| a page died on screen (crash) | 7 (11 %) | 2 (5 %) |
| lost the WebGL context | 10 (16 %) | 0 (0 %) |
| a script error | 8 (13 %) | 6 (14 %) |

## Where a story stops (began, no last card): the last frame reached

| Device | Frame | Visitors | Their last action |
|---|---:|---:|---|
| desktop | 1 | 10 | walked |
| phone | 1 | 13 | begin |
| phone | 2 | 1 | frame |
| phone | 3 | 2 | begin |
| phone | 4 | 1 | frame |

## What fails them

| Device | Event | Stage or why | Events | Visitors |
|---|---|---|---:|---:|
| phone | load | closed | 16 | 9 |
| desktop | load | closed | 15 | 7 |
| desktop | error | THREE.WebGLProgram: did not link (FRAGMENT shader texture image units count exce | 10 | 4 |
| desktop | error | THREE.WebGLProgram: Shader Error 0 - VALIDATE_STATUS false / MeshStandardMateria | 8 | 1 |
| desktop | guide_stuck |  | 5 | 1 |
| phone | stale_page |  | 5 | 3 |
| desktop | load | error | 5 | 5 |
| phone | error | Fetch is aborted | 4 | 2 |
| phone | gl_lost | walk | 4 | 4 |
| desktop | error | Uncaught SyntaxError: Unexpected token ? | 4 | 1 |
| phone | load | error | 3 | 3 |
| phone | gl_lost | decoded | 3 | 3 |
| phone | error | TypeError: null is not an object (evaluating 'r.byteLength') | 3 | 2 |
| phone | crash | built | 3 | 3 |
| phone | crash |  | 3 | 3 |
| phone | error | Script error. | 2 | 1 |
| phone | gl_lost | held | 2 | 2 |
| phone | error | IMG | 2 | 1 |
| phone | crash | frame | 2 | 2 |
| phone | gl_lost | late trees | 2 | 2 |
| desktop | crash |  | 2 | 1 |
| desktop | crash | late helicopter | 2 | 1 |
| phone | error | WebGL error 0x501 after the first frame: shadow map on the GPU, 1024 px, pass of | 1 | 1 |
| desktop | error | WebGL refused, each frame: useProgram(WebGLProgram) 0x502 x3 at RenderPass.js:16 | 1 | 1 |
| phone | gl_lost | late in | 1 | 1 |
| phone | error | NetworkError: Load failed | 1 | 1 |
| phone | crash | late trees | 1 | 1 |
| phone | boot_fail | error | 1 | 1 |
| desktop | error | WebGL error 0x502 after a frame: shadow map on the GPU, 1024 px, pass off; extra | 1 | 1 |
| phone | crash | late helicopter | 1 | 1 |
| desktop | error | WebGL refused, each frame: useProgram(WebGLProgram) 0x502 x3 at RenderPass.js:16 | 1 | 1 |
| phone | crash | fetched | 1 | 1 |
| desktop | error | WebGL error 0x502 after the first frame: shadow map on the GPU, 1024 px, pass of | 1 | 1 |
| desktop | error | WebGL refused, each frame: useProgram(WebGLProgram) 0x502 x3 at RenderPass.js:16 | 1 | 1 |
| desktop | error | WebGL error 0x502 after a frame: shadow map on the GPU, 2048 px, pass on; extras | 1 | 1 |
| desktop | error | WebGL error 0x502 after the first frame: shadow map on the GPU, 1024 px, pass on | 1 | 1 |
| desktop | error | WebGL refused, each frame: useProgram(WebGLProgram) 0x502 x3 at RenderPass.js:16 | 1 | 1 |
| desktop | error | THREE.WebGLProgram: did not link (FRAGMENT shader texture image units count exce | 1 | 1 |
| desktop | stale_page |  | 1 | 1 |
| desktop | error | Uncaught SyntaxError: Unexpected token . | 1 | 1 |

## Frame 1 up close (builds since 30 November, which report its job step by step)

Each visitor who began the story, without an id: seconds from the load to the story begun, to the camera offered
(the office's call reaching its kerb), to the camera raised, to the frame held (the Stop). "Last beat" is where
the story was when they left it; "after" is how long they stayed in the story after their last step.

| Device | Load to begin | To camera offered | To raised | To held | Nudged | Frame reached | Last beat | After | Level wait | Quality steps | Errors | Walked after |
|---|---:|---:|---:|---:|---|---:|---|---:|---:|---:|---:|---|
| desktop | 155 | 45 | 24 | 1 | yes | 1 | frame 1: stop seek | 104 | 0 | 3 | 0 | yes |
| phone | 32 | 23 |  |  |  | 1 | frame 1: go job | 12 | 0 | 0 | 0 |  |
| phone | 114 | 23 |  |  |  | 1 | frame 1: go job | 2 | 98.8 | 0 | 0 |  |
| desktop | 36 | 34 |  |  | yes | 1 | frame 1: go job | 2238 | 0 | 2 | 0 | yes |

## Loads given up (builds since 11 December, which say where)

A load that ended before the view was ready (telemetry version 15): "closed" is the page gone while loading (a tab closed,
a reload, a page left, a hidden tab discarded), not a timeout and not a crash. The step is the plate's line as the visitor
saw it, digits as N; "next" is the same visitor's next load within ten minutes.

| Device | Why | Plate stage | Plate step | Bar (median %) | Seconds (median) | Opened by | Next | Loads | Visitors |
|---|---|---|---|---:|---:|---|---|---:|---:|
| (none yet on version 15) | | | | | | | | | |

## Loads of the game (the time to the loader gone)

| Device | Loads | Median | 90th percentile |
|---|---:|---:|---:|
| desktop | 106 | 12.9 s | 51.0 s |
| phone | 65 | 17.3 s | 31.7 s |
