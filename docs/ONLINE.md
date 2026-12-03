# Others on the walk

The layer that lets one player feel that others have been here: notes left in the city, and the walkers of other
evenings crossing the Scramble faintly among its crowd. It is built and runs locally; **no server, hosting, database or
third-party account exists for it, and no key is in the page.** Standing one up waits for the owner's word. This page is
its design, its interface and the contract a server will keep, and what that server would need.

Code: `web/game/online.js` (the interface, its local backend and the client of the remote one, not connected),
`web/game/traces.js` (what is drawn and the cards), `web/game/traces.css`, the place's seed
`web/data/shibuya/online.json`, the contract `contracts/online.json`. Checks: `tools/online_check.js` (static, no
browser), `tools/online_play.js` (the page, desktop and phone, with stills), the beat in `tools/walk_play.js`.

## The tone, from first principles

Blue Hour is the loneliness of a crowd at the hour the lights come on: thousands cross at once and nobody meets. An
online layer that put names, chat and live players into that would break it. What fits is what a city keeps of the
people who passed through it: a paper tied to a rail, a sticker on a post, a line in chalk that the rain will take; and
the sense, in a crowd, that someone like you walked here another evening. So:

- **Asynchronous, never live.** Nobody is seen where they are now. A walker is a path recorded on another evening and
  replayed; a note is read after its writer has gone.
- **Nobody is anyone.** No names, no avatars of one's own, no profiles, no counts of followers. A note carries what
  was said, where, the walk's own hour and sky it was left at, and the day; nothing of who.
- **What may be said is given first.** Twelve phrases the game wrote, read by each reader in their own language (so a
  note left in Japanese is read in Chinese as the same words). A line of one's own exists behind a flag, filtered.
- **Small replies.** A reader leaves a stamp, not a reply: Thank you (謝), Me too (同), A light for you (灯). No
  thread, no conversation; the quiet of the place is kept.
- **Off until it is real.** The walk's menu has Others, Hidden by default. With only the local backend, what is shown is
  the place's seed and what this browser left itself; showing that to a player as if it were others would be a lie, so
  it is a choice in Options, not the default, until a backend holds other people.
- **Never in the story.** Nothing of it is drawn, kept, fetched or asked inside an episode: it lives only out on the walk.

## What the player sees

### Notes, as things that belong to the street

| Form | Where | Drawn as |
|---|---|---|
| Paper | tied to the top rail of a guard rail, as an omikuji is tied at a shrine; several at one rail sit side by side | a narrow folded strip knotted round the rail, two ends hanging, a warm white washi (one draw a note) |
| Sticker | on a post, at eye height, the side facing the crossing | a round sticker wrapped to the post's own radius, one of four printed motifs (a moon, an umbrella, a sparrow, a seal with 灯) |
| Chalk | on the paving at your feet, facing the way you faced | the phrase and the line written in a hand, its strokes broken by the stone's grain (taken out of the stroke, never laid over it) |

A paper and a sticker are only ever on one of the place's **anchors**: the rails and posts measured from the hero
level's drawn meshes by `tools/online_seed.js` (the top rail's height over the ground, a pole's radius at sticker height,
the side whose ground is a footway). They are not found at run time: a phone lets go of a mesh's vertices once it is on
the GPU, and the walking grid is not the picture (AGENTS.md). Chalk lies on the floor the walk stands on.

Near a note (2.4 m, on foot) a line at the foot of the frame offers it: *A paper is tied here · Read* (U, or a tap).
Read, a card in the walk's own type shows the form, the hour and sky it was left at and how many days ago, the phrase in
the serif, a line of one's own in a hand, the three stamps with their counts, and Report.

### Leaving one

While Others is shown, the walk's corner has **Leave a note** (J). The card offers the forms that are at hand (a rail
or a post within reach; chalk always), the twelve phrases, and, only where `flags.freeText` is on, a line of one's own
(48 characters). Leave it, and it appears where you stand; the street says *Left at 18:42. Someone may find it.*

### Walkers of other evenings

A figure of the crowd's own people, drawn as glass: a cool tint, faint (a third of opaque at most), brighter at the
edges where the body turns from the eye, a depth pass of its own first so that the glass shows its nearest face and
never an arm through a body. It walks a recorded path across the Scramble, fades in over three seconds as it comes
and out as it goes, and is fainter still within a few metres of you, as a reflection in a shop window is. At most three
at once on a desktop's high tier, two on its middle, one on a phone; none when Others is hidden. Its look is drawn at
random from six of the crowd's characters: nothing of the walker's own.

While Others is shown, your own path over the Scramble is kept the same way (below), and may pass you another evening.

## Privacy

| Kept | Not kept |
|---|---|
| a note's place (cm), form, anchor, phrase, line, language, the walk's clock minute and sky, the day (UTC days since 1 January 2026) | who left it, an account, an address, a device, the real time of day |
| a walk: a path, a second apart, rounded to half a metre, inside the place's area only, its first and last 25 m cut away, time from zero, the walk's hour to the quarter | where it began or ended, the clock time, anything of the walker's look, any path outside the Scramble's 92 m |
| this browser's own notes, reactions and reports (localStorage `bh-online-v1`) | |

The anonymising happens in the page (`online.js` `anonWalk`) before any backend sees it; a server does it again. A note
has no author field in the contract (`contracts/online.json`, `Note.never`). The remote client sends no cookies
(`credentials: 'omit'`), no referrer, and a bearer token the browser makes itself from random numbers and changes each
month: it ties requests together for rate limits and nothing else. The server keeps a salted hash of the client's
network prefix (/24 or /48) for 24 hours for the same purpose, and never the address.

## Moderation, from the first day

- **Phrases by default.** With `flags.freeText` off (as shipped), nothing a player types leaves the browser.
- **A line of one's own, filtered twice.** In the page (`textProblem`): at most 48 characters; no links, addresses,
  handles, phone or other long numbers (six digits or more), markup or control characters, no contact app names with a
  colon. On the server: the same, a word list per language, and a classifier; a doubtful line is held (422 `held`) for a
  person and shown only once kept.
- **Report.** On every note but your own: four reasons (unkind, names or reaches a person, spam, something else). A
  report hides the note for the reporter at once; three reports from distinct tokens hide it for everyone, pending a
  person.
- **Rate limits** (the same in the local backend and the contract): 3 notes in 10 minutes and 8 a day; one of yours to
  a spot (4 m) a day; one reaction a note; 30 reactions in 10 minutes; 4 walks an hour.
- **Expiry.** A note goes after 30 days, a walk after 14: the city forgets, as chalk does in rain.
- **A kill switch.** The server answers 410 (`gone`) or an empty list for a place, and the page goes on without others.
- **Nothing that identifies a person** is ever shown, and the three stamps are the only reply.

## The interface (API version 1)

`OEOnline.create({ place, seed, backend: 'local' | 'remote', endpoint, flags, storage, now })`, every call a Promise
that never throws: a failure resolves `{ ok: false, error }`.

| Call | Answers |
|---|---|
| `status()` | `{ backend, connected, queued, error }` |
| `phrases()` | the phrase ids (their words `dyn.online.phrase.<id>` in `web/i18n/{en,zh,ja}.json`) |
| `postNote({ at, kind, anchor, phrase, text?, lang, hour, sky })` | `{ ok, note }`, or `rate`, `here`, `invalid`, `text_off`, `text` |
| `notesNear(x, y, r, { limit })` | `{ ok, notes }` nearest first, reported and expired left out; failed: the last list for that place, `stale` |
| `react(id, kind)` | `{ ok, counts }`, or `again`, `rate`, `none`, `invalid` |
| `report(id, reason)` | `{ ok }` |
| `ghostsNear(x, y, r, { limit })` | `{ ok, walks }` |
| `uploadWalk(points, { hour, sky })` | `{ ok, walk }`, or `short`, `off`, `rate` |
| `flush()` | sends what waited in the outbox |

**Two backends.** The local one (used now) keeps this browser's notes, reactions, reports and walks under one key of
localStorage, beside the place's seed. The remote one is the HTTP client of the contract, with no endpoint configured
anywhere: every call answers `not_connected` at once, and writes wait in an outbox (`bh-online-outbox`, the last 20).
With an endpoint, each request times out after 6 s and is tried three times on a network error or a 5xx, backing off
0.6 s then 1.8 s; a 429 is a limit, said to the player and not kept; a 410 means the version is retired. Reads that fail
answer from a cache, marked stale.

**Versioned.** `OEOnline.VERSION` is 1; every request carries `x-bh-api: 1` and every body `v: 1`. A new version adds
fields (old clients ignore what they do not know) or a new path (`/v2/...`); the server answers 410 to a version it has
retired. New forms, stamps or phrases are new values in the lists of `contracts/online.json`, and the page draws only
what it knows.

## The HTTP contract

`contracts/online.json` has it whole: paths, query and bodies, the JSON schemas (`NoteDraft`, `Note`, `Counts`,
`WalkDraft`, `Walk`), the error codes, the limits, the auth placeholder and the moderation hooks.

| Op | Method and path | Body | Answer |
|---|---|---|---|
| notesNear | `GET /v1/places/{place}/notes?x&y&r&limit` | | 200 `{ notes }` |
| postNote | `POST /v1/places/{place}/notes` | `NoteDraft` | 201 `{ note }`; 422, 409 `here`, 429 |
| react | `POST /v1/notes/{id}/reactions` | `{ kind }` | 200 `{ counts }`; 409 `again`, 429 |
| report | `POST /v1/notes/{id}/reports` | `{ reason }` | 202 |
| ghostsNear | `GET /v1/places/{place}/walks?x&y&r&limit` | | 200 `{ walks }` |
| uploadWalk | `POST /v1/places/{place}/walks` | `WalkDraft` | 202 |

The place's area is small (92 m), so a server can answer the whole of it for any point and let an edge cache hold the
answer for a minute: a crowd of readers costs one read a minute.

## The seed

`web/data/shibuya/online.json`: the area (the hero level round the Scramble), the anchors (measured:
`xvfb-run -a node tools/online_seed.js`), twelve notes written by hand (four with a line of their own in English, Chinese
and Japanese; their anchors re-chosen by place when the anchors are measured again) and the walks the local backend
replays (`--walks`: recorded from the crowd's own walkers crossing the Scramble, so they keep to its footways and
crossings). It is fetched only when Others is first shown.

## What a real backend would need

Nothing here is set up; each line waits for the owner.

- **Accounts.** One hosting account for an HTTP function and a small database, and a domain or path for it. No player
  accounts: the anonymous token is enough for limits. A moderation inbox (an email or a dashboard) for held and
  reported notes.
- **Cost.** The data is tiny: a note under 0.5 KB, a walk under 4 KB. At a thousand players a day leaving a note each
  and walking twice, about 0.5 MB of notes and 8 MB of walks a day, kept 30 and 14 days: well under a gigabyte. Reads,
  edge-cached per place, a few thousand a day. Every option below has a free tier that covers that; a paid plan in the
  region of 5 US dollars a month covers ten to a hundred times more. The cost that matters is a person's time reading
  the moderation queue.
- **Moderation.** A word list per language (English, Chinese, Japanese) and a classifier for free lines, a person to
  read held and reported notes (a few minutes a day at that scale), and a published rule of what may be said. Free
  lines stay off until that person exists.
- **Law.** A short privacy notice in the three languages (Japan's APPI, the EU's GDPR, China's PIPL if offered there):
  what is kept (above), for how long, and that nothing identifies a person. Because no personal data is collected, the
  notice is short; it still has to exist before the flag is turned.

## Research: what could stand behind it later

Surveyed for a browser game with an asynchronous, anonymous, small layer. Nothing is adopted yet; nothing is in the
page but our own code.

| What | Kind | Licence | Fit |
|---|---|---|---|
| Plain HTTPS + JSON (fetch) | transport | web standard | **Chosen for v1.** Notes and walks are asynchronous: no socket is needed, and HTTP caches at the edge |
| WebSocket | transport | web standard | for presence that is live, if ever wanted; not for v1 (live positions are refused by design) |
| WebRTC data channels | peer to peer | web standard | refused: peers see each other's network addresses |
| Trystero | serverless WebRTC signalling over public relays | MIT | same objection; relays are third parties |
| Yjs, y-websocket | CRDT sync | MIT | more than needed: notes do not merge or edit |
| PartyKit | rooms on an edge runtime | MIT (the library) | a live-room model; usable later for a shared moment |
| Colyseus | authoritative game server | MIT | real-time rooms; not the shape of this layer |
| Nakama | game backend (storage, auth, leaderboards) | Apache-2.0 | complete but heavy; its storage engine fits notes |
| PocketBase | one binary: SQLite, REST, rules | MIT | **the simplest self-hosted fit**: a collection a resource, rules for limits, one small machine |
| Supabase | Postgres, REST, row-level security | Apache-2.0 (self-host) | a strong fit with a managed free tier; row-level security keeps the author field out |
| Cloudflare Workers + D1 / KV, Durable Objects | serverless functions, SQLite, KV | service (the workerd runtime is Apache-2.0) | **the simplest managed fit**: an edge function per path, D1 for notes, cache per place |
| Deno Deploy + Deno KV | serverless functions and KV | service (Deno is MIT) | as above |
| Upstash Redis + @upstash/ratelimit | serverless KV, rate limiting | service; the library MIT | the limits, if the store lacks them |
| Valkey | KV | BSD-3-Clause | self-hosted limits and counts |
| Detoxify | toxicity classifier | Apache-2.0 | English first; a multilingual model needed for Chinese and Japanese |
| Perspective API | toxicity scoring | service | supports Japanese and Chinese; a third party sees the line |
| List of Dirty, Naughty, Obscene and Otherwise Bad Words | word lists, many languages | CC-BY-4.0 | a starting word list for the three languages, on the server only |

Recommended when the owner says so: a managed edge function with SQLite (Cloudflare Workers with D1) or, self-hosted,
PocketBase on one small machine; the contract is the same for either.

## Checks

- `node tools/online_check.js` (in `tools/check.sh`'s static checks): the contract's lists and limits are the code's; the
  local backend's every answer and limit; a line of one's own refused for what it must not hold; a walk anonymised (ends
  cut, clock time gone, half a metre, the area only); the remote client with no endpoint, a server down (three tries,
  back-off, the outbox) and a 429; the seed (every note on an anchor of its form, every walk in the area, every phrase in
  three languages).
- `tools/online_play.js out [WxH]`: the page, out on the walk: Others off by default with nothing drawn; shown, the seed's
  notes drawn on their anchors and a walker of another evening among the crowd; a note read, stamped and reported; one
  left; hidden again, nothing left over; and the story begun with nothing of it. Stills of each.
- `tools/walk_play.js`: the walk's menu offers Others, off.
