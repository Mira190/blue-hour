// Observability: how many people visit, and whether the site keeps its service levels (docs/OBSERVABILITY.md).
// A classic script with no dependencies, loaded first by every page (index.html, reef/index.html), so it
// watches the pages from outside instead of being threaded through them:
//   - a view (the globe, a city's model, a city's game, a reef site) starts with the page or a change of
//     hash; it is ready when its loader fades (#loader / #g-loader take the class "out", the reef's #load
//     "done") and has failed when the loader shows its error ("err");
//   - the time a view is on screen and ready is counted in "time" events (sent when the tab is put away,
//     the view changes, the page closes, and every five minutes), so play time adds up even when a phone
//     kills the tab without a pagehide;
//   - a view's load is told in stages by the pages' own performance marks ("oe:fetched", "oe:decoded",
//     "oe:built", "oe:frame", and the title screen's "oe:ready"; see markOf): the times from the view's start to
//     its data fetched, decoded, its scene built (before its shaders compile), its first frame drawn and the
//     loader gone ride on the one "load" event, so the stages
//     cost no events of their own; the title screen, which has no loader, reports its "load" at "oe:ready";
//   - frame times are taken from requestAnimationFrame while the view is ready and visible: the median
//     frame rate and the share of frames slower than 50 ms (a dropped-frame stutter a person notices);
//     with them the frame's tail (the 95th and 99th percentile frame, the longest, the hitches over 100 ms),
//     and what the frame cost and why: the main thread's work per frame, the GPU's time per frame where the
//     browser has a timer query, the draw calls, triangles and full-screen passes of a frame sampled now and
//     then, and the pixels drawn, so each "time" event says whether the device was held back by its GPU or by
//     the page's script ("bound"); frames the browser calls long name the script that held them ("jank");
//   - the device, coarsely: the GPU's family and model as the browser names it (no driver version or device
//     id), the cores and memory the browser reports, the system and the browser;
//   - script errors, unhandled rejections and lost WebGL contexts are counted, a few per page at most;
//   - where in the view the visitor is and what they are doing is read once a second from the views' own
//     handles (window.__city, window.__game, window.__reef: the tour stop, the neighbourhood or nearest
//     landmark, on foot or in a car, the quest), summed into "dwell" events by spot and mode, and carried on
//     every event, so the last event of a page load says where the visitor left; "tour", "mode" and "quest"
//     events mark the steps, and "exit" says how the page ended;
//   - engaged time (input in the last minute, or a tour or camera move playing) is told apart from a tab left
//     open, and a page that died while on screen (a tab crash, an out-of-memory kill) is reported by the
//     next page load ("crash").
// Nothing is stored but a random visitor id in localStorage (no cookies, no fingerprinting, no IP kept by
// this code); nothing is sent at all until CONFIG names an endpoint, nor when the browser asks not to be
// tracked (Do Not Track or Global Privacy Control), nor from automated browsers (the checks in tools/), nor once the
// visitor has switched it off on the Credits screen (credits.js; OETelemetry.consent): the switch is kept in
// localStorage ("oe3d-telemetry" = "off"), and turning it off removes the visitor id and the visit count and drops what
// was waiting to be sent.
// Events go in batches with navigator.sendBeacon (fetch keepalive as the fallback), in one of two formats:
//   "posthog": PostHog's /batch/ capture API (a project's public key is meant to sit in page code);
//   "jsonl":   { events: [...] } to a collector of your own (tools/telemetry_server.py, which writes
//              JSON lines that tools/slo_report.py reads).
// ?telemetry=debug logs each batch to the console and never sends it to the project's endpoint; on localhost
// ?telemetry=<url> sends jsonl to that url, even from an automated browser (tools/telemetry_check.js).
'use strict';
window.OETelemetry = (function () {
  const CONFIG = {
    endpoint: 'https://eu.i.posthog.com/batch/',   // PostHog EU Cloud; or a collector of your own (format 'jsonl')
    format: 'posthog',     // 'posthog' or 'jsonl'
    key: 'phc_v8YPULU9RMwSuJD4K3WYDM8KaGck9Z2XeAFdKeVRD95B',   // the project's public capture key (it only writes events)
  };
  const VERSION = 15;  // 15: how the page was opened (nav: navigate, reload, back_forward) on "load", and on a load given up the
                       //     plate's own step (step: its line, bar: its %, plate: its stage), which msg cut off behind the title's words
                       // 14: sync_top names the program or shader the longest wait was for (its SHADER_NAME and its fragment's size)
                       // 13: what a long frame asked of WebGL on "jank" (gl_ms, sync_ms, sync_n, sync_top, links, first_use, new_progs, tex_mb, tex_ms,
                       //     tex_top, buf_mb, buf_ms, mips, gc_mb, led_n) and when it fell (at_s, seconds after the view was ready)
                       // 12: frame 1's job step by step on "story" (call, raise with framed, nudge, held)
                       // 11: the street watched ("clip", "yield", "guide_stuck": the watch below)
                       // 10: (kept for the frame stall's WebGL ledger on "jank", taken back out of main while its follow-up is found)
                       // 9: a lost context's page as it was (frame_ago, progs, progs_10s, progs_new, tex_n, geo_n on "gl_lost")
                       // 8: which interaction was the slowest (inp_on, inp_type, inp_wait, inp_run, inp_paint, inp_spot) and the
                       //    loader's warm-up on "load" (warm_prog_ms, warm_tex_ms, warm_buf_ms)
                       // 7: the story's wrong answers ("wrong": q, what), hints asked for ("hint": n), the first walk ("walked")
                       // 6: the story's progress ("story" events: begin, frame, print, seen_through, spent, end) and its
                       //    frame and beat as the spot; the time zone (tz) with the language
                       // 5: shader errors ("error" kind "shader"), "gl_lost" says how far the load had come, a dead page's
                       //    "crash" says how much it had downloaded (prev_mb), and no events from a local checkout unless asked
                       // 4: the device (gpu, cores, mem, os, browser), the frame's tail and cost (f95, f99, cpu_ms, gpu_ms,
                       //    draws, tris_k, passes, px_k, bound), "jank" and "quality" events, the load's weight (kb, req),
                       //    frame rate by spot on "dwell", and a first "time" half a minute into a view
                       // 3: load stages (fetch_ms, decode_ms, build_ms, frame_ms) and the title screen's load
  const q = new URLSearchParams(location.search);
  const arg = q.get('telemetry');
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const debug = arg === 'debug';
  let endpoint = CONFIG.endpoint, format = CONFIG.format;
  if (arg && /^https?:\/\//.test(arg) && local) { endpoint = arg; format = 'jsonl'; }
  const asked = (arg && arg !== 'off') && (debug || endpoint !== CONFIG.endpoint);
  const optOut = navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  // (a checkout served on this machine sends nothing unless asked: the checks' software renderer once reported its
  // slow loads and its "crashes" as a visitor's, on the real devices' dashboard)
  // the visitor's own switch (the Credits screen): off is kept, and nothing this code keeps to tell visits apart stays
  const CONSENT = 'oe3d-telemetry';
  let refused = false, stopped = false, again = false;
  try { refused = localStorage.getItem(CONSENT) === 'off'; } catch (e) { /* storage blocked */ }
  const forget = () => {
    for (const k of ['bh-vid', 'bh-visits']) try { localStorage.removeItem(k); } catch (e) { /* storage blocked */ }
    try { sessionStorage.removeItem('bh-phs'); } catch (e) { /* storage blocked */ }
  };
  if (refused) forget();
  const on = arg !== 'off' && !optOut && !refused && (debug || (!!endpoint && (asked || (!navigator.webdriver && !local))));
  let halt = () => {};   // (what a running page stops when it is switched off: set below, once there is something to stop)
  // state: "on" (measuring), "off" (the visitor's switch), "browser" (Do Not Track or Global Privacy Control: no switch
  // can turn it on), "next" (switched back on in a page that loaded with it off: from the next time the page is opened),
  // "idle" (this copy of the page sends nothing anyway: a local checkout or an automated browser)
  const consent = {
    state: () => (optOut ? 'browser' : refused ? 'off' : again ? 'next' : on && !stopped ? 'on' : 'idle'),
    set(v) {
      if (optOut) return consent.state();
      if (!v) {
        refused = true; again = false;
        try { localStorage.setItem(CONSENT, 'off'); } catch (e) { /* storage blocked: off for this page */ }
        halt(); forget();
      } else {
        try { localStorage.removeItem(CONSENT); } catch (e) { /* storage blocked */ }
        again = refused && (stopped || !on) && arg !== 'off' && (debug || (!!endpoint && (asked || (!navigator.webdriver && !local))));
        refused = false;
      }
      return consent.state();
    },
  };
  // ---------------------------------------------------------------- the street watched: bodies, vehicles, the guide
  // (version 11) Three things the checks hold and a player's own page reports, read from the game's own handles
  // (window.__game: the crowd, the traffic, the walk's solids, the guide) a few times a second, never on a frame:
  //   clip         a walker inside another walker, a walker or the player inside the player, or a walker's middle inside
  //                a building's solid or a post (a lamp, a trunk, a bollard): a body's radius or more into it;
  //   yield        a vehicle of the traffic within a body's width of a person (a walker or the player): whether it stood,
  //                was slowing or kept moving, and how far into the person its body was (0 for a near miss);
  //   guide_stuck  the guide not getting on while he should lead (under STUCK_M in STUCK_S seconds), or turning more than
  //                a whole turn while he stays within SPIN_M (turning on the spot).
  // Defined before the switch below, so that a local checkout, whose page sends nothing, still has it: the checks call
  // the same `watch.step` every step of a world they play (tools/street_watch.js), and the page calls it from a timer.
  const watch = (function () {
    const R = 32;             // round the player (m): what they can see and what the sample has time for
    const BODY = 0.25;        // a walker's radius in plan; the player's (game.js PLAYER_R) is 0.35
    const ME = 0.35;
    const CLIP_D = 0.3;       // two walkers' middles nearer than this: one is a body's radius inside the other
    const NEAR_M = 0.5;       // a vehicle's box this near a person's middle (beyond the body) is a near miss
    const STOP_V = 0.3, SLOW_DV = 0.4;   // m/s: stood; and slowing by this much a second or more
    const STUCK_S = 6, STUCK_M = 0.5, SPIN_M = 3, SPIN_RAD = 2 * Math.PI;
    const LEADS = { lead: 1, fetch: 1, go: 1, leave: 1, greet: 1 };
    let carV = new WeakMap(), lastBodies = -1e9, track = [], dogFor = null;
    const ang = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
    const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
    const kindOf = c => (c.bus ? 'bus' : c.taxi ? 'taxi' : 'car');
    // how far a point is inside a vehicle's box (its half length and half width, facing h: x = sin h, y = cos h), less
    // the margin: > 0 inside, as tools/traffic_walkers.js reads it
    const intoBox = (c, x, y, m) => { const fx = Math.sin(c.h), fy = Math.cos(c.h), dx = x - c.x, dy = y - c.y, ea = c.half + m - Math.abs(dx * fx + dy * fy), eb = c.hw + m - Math.abs(-dx * fy + dy * fx); return ea > 0 && eb > 0 ? Math.min(ea, eb) : 0; };
    // the people near the player: [x, y, z, who, walker]
    function people(g, out) {
      const P = g.player, C = g.crowd, D = g.crowdDraw && g.crowdDraw();
      if (P && P.mode === 'foot') out.push([P.x, P.y, P.z || 0, 'player', null]);
      if (!C || !C.P) return out;
      for (let i = 0, n = Math.min(C.active, C.P.length); i < n; i++) {
        const q = C.P[i];
        if (!(q.line >= 0 || q.pz) || q.state === 'sit' || q.seat || (D && D.shows && !D.shows(i))) continue;
        const x = q.rx ?? q.x, y = q.ry ?? q.y;
        if (Math.abs(x - P.x) > R || Math.abs(y - P.y) > R) continue;
        out.push([x, y, q.rz ?? q.z ?? 0, i, q]);
      }
      return out;
    }
    function bodies(g, t, found) {
      const ps = people(g, []), nav = g.nav, posts = g.posts;
      for (let a = 0; a < ps.length; a++) {
        const A = ps[a];
        for (let b = a + 1; b < ps.length; b++) {
          const B = ps[b];
          if (Math.abs(A[0] - B[0]) > 1 || Math.abs(A[1] - B[1]) > 1 || Math.abs(A[2] - B[2]) > 1.2) continue;
          // (a walking group's hand in hand pair stands closer than strangers: mates are not counted under 0.3 m apart)
          if (A[4] && B[4] && A[4].mates && A[4].mates.includes && A[4].mates.includes(B[4])) continue;
          const lim = A[3] === 'player' || B[3] === 'player' ? ME : CLIP_D, d = Math.hypot(A[0] - B[0], A[1] - B[1]);
          if (d < lim) found.push({ kind: 'clip', what: A[3] === 'player' || B[3] === 'player' ? 'player' : 'walker', d: r2(d), x: r1(A[0]), y: r1(A[1]), z: r1(A[2]) });
        }
        if (!A[4]) continue;
        // (the walk's solids between knee and head, within 0.05 m of the middle: a body's radius and more inside a wall or a post; nav.walk
        // answers for a body's whole circle, which a walker brushing a wall fills)
        if (nav && nav.col && nav.col.overlap(A[0], A[1], 0.05, A[2] + 0.5, A[2] + 1.6)) found.push({ kind: 'clip', what: 'solid', d: 0, x: r1(A[0]), y: r1(A[1]), z: r1(A[2]) });
        if (posts && posts.near) posts.near(A[0], A[1], 1, q => { if (q.r > 0.04 && !q.wall && Math.hypot(q.x - A[0], q.y - A[1]) < q.r + BODY - 0.15 && (q.z == null || A[2] + 1 > q.z)) found.push({ kind: 'clip', what: q.kind || 'post', d: r2(Math.hypot(q.x - A[0], q.y - A[1]) - q.r), x: r1(A[0]), y: r1(A[1]), z: r1(A[2]) }); });
      }
      return ps;
    }
    function vehicles(g, t, ps, found) {
      const cars = g.cars && g.cars.live, P = g.player;
      if (!cars) return;
      for (const c of cars) {
        if (!(c.line >= 0) || Math.abs(c.x - P.x) > R || Math.abs(c.y - P.y) > R) continue;
        const v = Math.abs(c.v || 0), was = carV.get(c);
        carV.set(c, { v, t });
        const dv = was && t > was.t ? (was.v - v) / (t - was.t) : 0;
        let worst = null;
        for (const p of ps) {
          if (Math.abs(p[0] - c.x) > c.half + 2 || Math.abs(p[1] - c.y) > c.half + 2 || Math.abs(p[2] - (c.z || 0)) > 2) continue;
          const near = intoBox(c, p[0], p[1], BODY + NEAR_M);
          if (!near) continue;
          const into = intoBox(c, p[0], p[1], BODY);
          if (!worst || into > worst.into || (into === worst.into && near > worst.near)) worst = { p, into, near };
        }
        if (!worst) continue;
        found.push({ kind: 'yield', vehicle: kindOf(c), who: worst.p[3] === 'player' ? 'player' : 'walker', how: v < STOP_V ? 'stopped' : dv > SLOW_DV ? 'slowing' : 'moving',
          v: r1(v), into: r2(worst.into), gap: r2(Math.max(0, NEAR_M - worst.near)), x: r1(worst.p[0]), y: r1(worst.p[1]), why: c.why || undefined });
      }
    }
    // the guide: a track of where he was and which way he faced, four times a second
    function guide(g, t, found) {
      const d = g.guideMade && g.guideMade(), S = g.story && g.story.state;
      if (!d || !d.ready || d.state === 'away' || d.state === 'sit') { track.length = 0; return; }
      if (dogFor !== d) { dogFor = d; track.length = 0; }
      const P = g.player, last = track[track.length - 1];
      if (last && t - last.t < 0.2) return;
      track.push({ t, x: d.x, y: d.y, h: d.h || 0, px: P.x, py: P.y, st: d.state });
      while (track.length > 2 && t - track[0].t > Math.max(STUCK_S, 8)) track.shift();
      const way = S && S.fi != null ? `frame ${S.fi + 1}${S.beat ? ` ${S.beat}` : ''}` : d.state;
      // turning: the yaw summed while he stays within SPIN_M of where it began: a whole turn one way is a spin, and turns back
      // and forth adding to twice that with less than a turn of it one way is a twitch (his facing flicking between two aims)
      let turn = 0, net = 0;
      for (let i = track.length - 1; i > 0; i--) {
        const a = track[i], b = track[i - 1];
        if (Math.hypot(a.x - track[track.length - 1].x, a.y - track[track.length - 1].y) > SPIN_M) break;
        const dh = ang(a.h - b.h);
        turn += Math.abs(dh); net += dh;
        const how = Math.abs(net) > SPIN_RAD ? 'spin' : turn > 2 * SPIN_RAD ? 'twitch' : null;
        if (how) { found.push({ kind: 'guide_stuck', how, turn_deg: Math.round(turn * 180 / Math.PI), net_deg: Math.round(net * 180 / Math.PI), s: r1(t - b.t), state: d.state, way, far: r1(Math.hypot(P.x - d.x, P.y - d.y)), x: r1(d.x), y: r1(d.y) }); track.length = 0; return; }
      }
      // not getting on: STUCK_S of track all of it leading, he moved under STUCK_M, and either he leads by himself (go,
      // leave, fetch from afar) or the player he leads walked on meanwhile and is further along the way than he is (companion.js
      // behind: one well ahead of a player stands for them by design, and a player on a line of their own walks on beside it)
      const first = track.findIndex(p => t - p.t <= STUCK_S);
      const a = track[first > 0 ? first - 1 : 0];
      if (t - a.t < STUCK_S - 0.3 || !track.every(p => LEADS[p.st])) return;
      const moved = Math.hypot(d.x - a.x, d.y - a.y), them = Math.hypot(P.x - a.px, P.y - a.py), far = Math.hypot(P.x - d.x, P.y - d.y);
      const should = d.state === 'go' || d.state === 'leave' || (d.state === 'fetch' && far > 2.5) || (d.state === 'lead' && them > 2 && d.behind) || d.state === 'greet' && far > 2.5;
      if (moved < STUCK_M && should && d.to) { found.push({ kind: 'guide_stuck', how: 'still', moved: r2(moved), s: r1(t - a.t), state: d.state, way, jam: !!d.jammed, x: r1(d.x), y: r1(d.y), to: d.to ? [r1(d.to[0]), r1(d.to[1])] : undefined }); track.length = 0; }
    }
    return {
      // every call: the guide; every second: the bodies and the vehicles. t: seconds (the page's clock, or a check's world)
      // (all: the bodies and the vehicles on this call too, as a check that plays every step reads them)
      step(g, t, all = false) {
        const found = [];
        if (!g || !g.player) return found;
        try {
          guide(g, t, found);
          if (all || t - lastBodies >= 1 || t < lastBodies) { lastBodies = t; const ps = bodies(g, t, found); vehicles(g, t, ps, found); }
        } catch (e) { /* a game between states: the next call */ }
        return found;
      },
      reset() { carV = new WeakMap(); lastBodies = -1e9; track = []; dogFor = null; },
    };
  })();
  const noop = { on: false, consent, track() {}, flush() {}, view() {}, set() {}, gpu() {}, here() { return null; }, watch };
  if (!on) return noop;

  const now = () => performance.now();
  const rid = () => { const a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); };
  let vid = null;
  try { vid = localStorage.getItem('bh-vid'); if (!vid) { vid = rid(); localStorage.setItem('bh-vid', vid); } } catch (e) { vid = null; }
  const fresh = !vid;
  if (!vid) vid = rid();                 // storage blocked: a visitor id for this page only
  const sid = rid();                     // one page load
  // how many page loads this browser has made, and the days since the last: return visits without a profile
  let visit = { n: 1, days: null };
  try {
    const o = JSON.parse(localStorage.getItem('bh-visits') || 'null'), t = Date.now();
    if (o && o.n > 0) visit = { n: o.n + 1, days: Math.round((t - o.t) / 864e5 * 10) / 10 };
    localStorage.setItem('bh-visits', JSON.stringify({ n: visit.n, t }));
  } catch (e) { /* storage blocked */ }

  // the device, coarse: what the quality tiers and the SLO targets are split by
  const touch = matchMedia('(pointer: coarse)').matches;
  const short = Math.min(screen.width, screen.height);
  const device = touch ? (short < 600 ? 'phone' : 'tablet') : 'desktop';
  const ref = (() => { try { const r = document.referrer && new URL(document.referrer); return r && r.host !== location.host ? r.host : ''; } catch (e) { return ''; } })();
  // the quality tier and WebGL 2, asked once (the probe makes a context) when quality.js has loaded
  let gpu = null;
  const tierOf = () => {
    if (gpu) return gpu;
    const Q = window.OEQuality;
    if (!Q) return {};
    try {
      const t = Q.tier(), c = Q.probe();
      gpu = { tier: t.name, tier_chosen: t.chosen, gl2: !!c.gl2, software: !!c.software, gpu: gpuName(c.renderer) || undefined, gpu_class: gpuClass(c.renderer),
        cores: c.cores || undefined, mem: c.memory || undefined, max_tex: c.maxTex || undefined, pcompile: c.gl2 ? !!c.parallel : undefined };
    } catch (e) { gpu = {}; }
    return gpu;
  };
  // the GPU as the browser names it, cut down to its family and model: "ANGLE (Intel, Intel(R) Iris(R) Xe
  // Graphics (0x000046A6) Direct3D11 vs_5_0 ps_5_0, D3D11)" becomes "intel iris xe graphics". No driver
  // version, device id or API level is kept: the name is for grouping devices, not telling them apart.
  function gpuName(r) {
    let s = String(r || '');
    const m = /^ANGLE \((.*)\)$/.exec(s);
    if (m) { const parts = m[1].split(','); s = parts.length > 1 ? parts[1] : parts[0]; }
    return s.replace(/ANGLE Metal Renderer:/i, '').replace(/\((R|TM|C)\)/gi, '').replace(/\(0x[0-9a-f]+\)/gi, '')
      .replace(/\b(Direct3D|OpenGL|Vulkan|D3D)\S*.*$/i, '').replace(/\/PCIe.*$/i, '').replace(/,? or similar/i, '')
      .replace(/\bvs_\S+|\bps_\S+/g, '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 48);
  }
  function gpuClass(r) {
    const s = String(r || '').toLowerCase();
    if (!s) return undefined;
    if (/swiftshader|llvmpipe|softpipe|software|basic render/.test(s)) return 'software';
    for (const [k, re] of [['apple', /apple/], ['nvidia', /nvidia|geforce|quadro|rtx|gtx/], ['amd', /amd|radeon|ati /], ['intel', /intel|iris|uhd|hd graphics/],
      ['adreno', /adreno|qualcomm/], ['mali', /mali|immortalis/], ['powervr', /powervr|imagination/], ['xclipse', /xclipse|samsung/]]) if (re.test(s)) return k;
    return 'other';
  }
  const ua = navigator.userAgent || '';
  const os = /Android/.test(ua) ? 'android' : (/iPhone|iPad|iPod/.test(ua) || (/Mac OS X/.test(ua) && navigator.maxTouchPoints > 1)) ? 'ios' : /Mac OS X/.test(ua) ? 'mac'
    : /Windows/.test(ua) ? 'windows' : /CrOS/.test(ua) ? 'chromeos' : /Linux/.test(ua) ? 'linux' : 'other';
  const bm = /(Edg|OPR|Firefox|Chrome|Version)\/(\d+)/.exec(ua);
  const browser = bm ? { Edg: 'edge', OPR: 'opera', Firefox: 'firefox', Chrome: 'chrome', Version: /Safari\//.test(ua) ? 'safari' : 'other' }[bm[1]] : 'other';
  const conn = navigator.connection || {};
  const base = () => Object.assign({ v: VERSION, sid, device, webgpu: !!navigator.gpu, lang: navigator.language || '', tz: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })(), ref,
    app: (window.OE_VERSION && (window.OE_VERSION.release || window.OE_VERSION.version)) || '', w: innerWidth, h: innerHeight, dpr: Math.round(devicePixelRatio * 100) / 100,
    os, browser, browser_v: bm ? Number(bm[2]) : undefined, net: conn.effectiveType || undefined, save_data: conn.saveData || undefined }, tierOf());

  // PostHog's own session for its Web Analytics: a UUIDv7 kept in sessionStorage for the tab, renewed after
  // 30 minutes without an event (PostHog's own rule), so its sessions, bounce rate and session length add up
  let phs = null;
  const uuid7 = () => {
    const b = new Uint8Array(16); crypto.getRandomValues(b);
    let t = Date.now(); for (let i = 5; i >= 0; i--) { b[i] = t % 256; t = Math.floor(t / 256); }
    b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  };
  function phSession() {
    const t = Date.now();
    if (!phs) { try { phs = JSON.parse(sessionStorage.getItem('bh-phs') || 'null'); } catch (e) { phs = null; } }
    if (!phs || !phs.id || t - phs.t > 30 * 60e3) phs = { id: uuid7(), t };
    phs.t = t;
    try { sessionStorage.setItem('bh-phs', JSON.stringify(phs)); } catch (e) { /* storage blocked */ }
    return phs.id;
  }
  const referrer = (() => { try { return document.referrer && new URL(document.referrer).host !== location.host ? document.referrer : ''; } catch (e) { return ''; } })();

  // ---------------------------------------------------------------- the queue
  let queue = [];
  function track(event, props) {
    if (stopped) return;
    queue.push({ event, ts: new Date().toISOString(), url: location.origin + location.pathname + location.hash, props: Object.assign(base(), cur ? { view: cur.kind, city: cur.city } : {}, snap(), props || {}) });
    if (queue.length >= 20) flush();
  }
  function flush() {
    if (stopped) { queue = []; return; }
    if (!queue.length) return;
    const events = queue; queue = [];
    if (debug) console.info('[telemetry]', events);
    // (the project's own endpoint hears only from a published page that a person opened: never from a checkout served on
    // this machine, an automated browser or a debug page, whatever the address asks. ?telemetry=debug went on to send,
    // and the checks' pages, their deliberately lost contexts among them, were 70 % of the players' data: docs/LEARNING.md,
    // "Players as the outer signal"; tools/telemetry_local_unit.js holds it)
    if (endpoint === CONFIG.endpoint && (local || debug || navigator.webdriver)) return;
    let body;
    if (format === 'posthog') {
      // every "view" also goes as PostHog's standard $pageview, which its Web Analytics reads (visitors, pages,
      // referrers, countries, devices); the site's own events stay as they are for the dashboard and SLOs
      const session = phSession(), batch = [];
      for (const e of events) {
        const common = { distinct_id: vid, $process_person_profile: false, $session_id: session, $current_url: e.url,
          $host: location.host, $pathname: location.pathname, $referring_domain: ref || '$direct' };
        batch.push({ event: e.event, timestamp: e.ts, properties: Object.assign({}, common, e.props) });
        if (e.event === 'view') {
          batch.push({ event: '$pageview', timestamp: e.ts, properties: Object.assign({}, common, {
            $referrer: referrer || '$direct', $title: document.title, $screen_width: screen.width, $screen_height: screen.height,
            $viewport_width: innerWidth, $viewport_height: innerHeight, $device_type: device === 'desktop' ? 'Desktop' : device === 'phone' ? 'Mobile' : 'Tablet',
            $lib: 'oe3d-telemetry', view: e.props.view, city: e.props.city, first: e.props.first, app: e.props.app }) });
        }
      }
      body = JSON.stringify({ api_key: CONFIG.key, batch });
    } else {
      body = JSON.stringify({ vid, events });
    }
    // text/plain keeps the request simple (no CORS preflight), which sendBeacon needs
    const blob = new Blob([body], { type: 'text/plain' });
    let sent = false;
    try { sent = navigator.sendBeacon && navigator.sendBeacon(endpoint, blob); } catch (e) { sent = false; }
    if (!sent) { try { fetch(endpoint, { method: 'POST', body: blob, keepalive: body.length < 60000, mode: 'no-cors', credentials: 'omit' }).catch(() => {}); } catch (e) { /* offline */ } }
  }

  // ---------------------------------------------------------------- views
  const reef = /\/reef\/?/.test(location.pathname);
  function where() {
    if (reef) return { kind: 'reef', city: q.get('city') || q.get('site') || 'whitsundays' };
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('@')[0];
    // (Blue Hour is one story on one map: its page with no address is the story's game, not the globe it once had, and
    // was counted as the globe, so nothing of the game's own was read from it: no spot, no mode, no frame rate by place)
    if (!h || h === 'globe') return document.getElementById('game-stage') ? { kind: 'game', city: document.documentElement.dataset.map || 'shibuya' } : { kind: 'globe', city: '' };
    if (/^play-/.test(h)) return { kind: 'game', city: h.slice(5) };
    return { kind: 'city', city: h };
  }
  const LOADERS = { city: 'loader', game: 'g-loader', reef: 'load' };
  let cur = null;           // { kind, city, t0, ready, failed, active, since, frames }
  let sinceFlush = 0;       // ms of active time in this view not yet sent
  let engFlush = 0;         // seconds of it the visitor was engaged (input in the last minute, or a tour playing)
  // the slowest interaction (ms) and the most memory (MB) since the last "time"; the long frames the browser
  // reported (their count, the time they blocked input, and the worst with the script that held it)
  const fresh0 = () => ({ inp: 0, inpAt: null, heap: 0, block: 0, loaf: 0, worst: null });
  let slice = fresh0();
  let extra = {};           // what the view says of its own state (OETelemetry.set): the governor's scale, what it shed

  function activeNow() { return cur && cur.ready && !document.hidden; }
  function bank() {         // move the running stretch of active time into the view's tally
    if (cur && cur.since != null) { const d = now() - cur.since; cur.active += d; sinceFlush += d; cur.since = activeNow() ? now() : null; }
    else if (cur) cur.since = activeNow() ? now() : null;
  }
  function sendTime(final) {
    bank();
    if (!cur || (sinceFlush < 500 && !final)) return;
    const f = cur.frames, n = f.n;
    const props = { s: Math.round(sinceFlush / 100) / 10, total_s: Math.round(cur.active / 1000) };
    if (n >= 10) {
      // the median frame from the histogram (2 ms bins up to 200 ms)
      let k = 0, med = 0; for (let i = 0; i < f.bins.length; i++) { k += f.bins[i]; if (k >= n / 2) { med = (i + 0.5) * 2; break; } }
      props.fps = Math.round(1000 / Math.max(med, 1));
      props.slow = Math.round(f.slow / n * 1000) / 1000;
      props.frames = n;
      // the tail: the frame 95% and 99% are no slower than (the upper edge of its 2 ms bin), the longest, and
      // the hitches a person feels (over 100 ms); the fastest rate the device kept for a twentieth of its frames
      const at = p => { let c = 0; for (let i = 0; i < f.bins.length; i++) { c += f.bins[i]; if (c >= n * p) return (i + 1) * 2; } return 200; };
      props.f95 = at(0.95); props.f99 = at(0.99); props.fmax = Math.round(f.max); props.hitch = f.hitch;
      props.hz = rateOf(at);
      // what the frame cost: the main thread's work and the GPU's time (medians and the 95th percentile, ms),
      // a sampled frame's draw calls, triangles and full-screen passes, and the pixels of the canvas
      const r1 = x => Math.round(x * 10) / 10;
      const c50 = qt(f.cpu, 0.5), g50 = qt(f.gpu, 0.5);
      if (c50 != null) { props.cpu_ms = r1(c50); props.cpu95 = r1(qt(f.cpu, 0.95)); }
      if (g50 != null) { props.gpu_ms = r1(g50); props.gpu95 = r1(qt(f.gpu, 0.95)); }
      const dr = qt(f.draws, 0.5);
      if (dr != null) { props.draws = Math.round(dr); props.tris_k = Math.round(qt(f.tris, 0.5) / 1000); props.passes = Math.round(qt(f.passes, 0.5)); }
      if (f.px) props.px_k = Math.round(f.px / 1000);
      // what held the frame rate: nothing ("ok": within a tenth of the display's rate), the GPU or the script.
      // Without a GPU timer, a slow frame the script does not account for is put down to the GPU ("gpu?"): in Safari
      // that is the frame's WebGL calls, made by the script and spent after it (issue 184).
      props.bound = props.fps >= props.hz * 0.9 ? 'ok' : g50 != null ? (g50 >= (c50 || 0) ? 'gpu' : 'cpu') : c50 != null ? (c50 > med * 0.6 ? 'cpu' : 'gpu?') : undefined;
    }
    props.eng_s = Math.round(engFlush / 100) / 10;
    if (slice.inp) props.inp = slice.inp;
    if (slice.inp && slice.inpAt) Object.assign(props, slice.inpAt); // (which it was: inp_on, inp_type, inp_wait, inp_run, inp_paint, inp_spot)
    if (slice.heap) props.heap_mb = slice.heap;
    if (slice.loaf) { props.loaf = slice.loaf; props.block_ms = Math.round(slice.block); }
    if (final) props.final = true;
    // the sound's audio thread: how far behind the wall clock it fell, and how often by 25 ms or more (audio.js health)
    try { const h = window.OEAudio && OEAudio.health && OEAudio.health(); if (h) Object.assign(props, h); } catch (e) { /* no sound */ }
    const worst = slice.worst;
    sinceFlush = 0; engFlush = 0; slice = fresh0(); cur.frames = frames();
    if (props.s > 0 || final) track('time', Object.assign(props, extra));
    if (worst && (props.s > 0 || final)) track('jank', worst);
    // the time by spot and mode since the last one
    for (const [k, d] of cur.dwell) if (d.s >= 1) track('dwell', Object.assign({ spot: d.spot, mode: d.mode, s: Math.round(d.s * 10) / 10, eng_s: Math.round(d.eng * 10) / 10 },
      d.fn >= 10 ? { fps: Math.round(1000 * d.fn / d.fms), slow: Math.round(d.fslow / d.fn * 1000) / 1000 } : {}));
    cur.dwell.clear(); cur.dk = null;
  }
  // The display's rate, from the frames: the fastest twentieth of them. Not under 60 unless the frames keep a 30 Hz beat:
  // Safari on an M3 drew 26 to 29 frames a second, its frames 26 to 57 ms apart, and with its fastest near 30 ms this
  // took its 60 Hz display for a 30 Hz one and called the frame rate fine ("hz 30, bound ok": issue 184). A display or a
  // browser that truly gives 30 (Low Power Mode) gives it evenly: nine frames in ten 31 to 36 ms apart.
  // at(p): the frame time p of the frames are no slower than (the upper edge of its 2 ms bin)
  function rateOf(at) {
    const hz = 1000 / (at(0.05) - 1), near = [30, 60, 72, 75, 90, 120, 144, 165, 240].reduce((a, b) => (Math.abs(b - hz) < Math.abs(a - hz) ? b : a));
    return near > 30 || (at(0.05) >= 32 && at(0.95) <= 36) ? near : 60;
  }
  // a reservoir of samples (240 kept, each as likely as any other), for a median and a 95th percentile
  const pool = () => ({ a: new Float32Array(240), n: 0 });
  const put = (r, v) => { if (r.n < r.a.length) r.a[r.n] = v; else { const j = Math.random() * (r.n + 1) | 0; if (j < r.a.length) r.a[j] = v; } r.n++; };
  const qt = (r, p) => { const m = Math.min(r.n, r.a.length); if (m < 1) return null; const s = Array.from(r.a.subarray(0, m)).sort((x, y) => x - y); return s[Math.min(m - 1, Math.floor(p * m))]; };
  const frames = () => ({ n: 0, slow: 0, hitch: 0, max: 0, bins: new Uint32Array(100), cpu: pool(), gpu: pool(), draws: pool(), tris: pool(), passes: pool(), px: 0 });
  // the view's own state, for the "time" events: OETelemetry.set({ scale: 0.85, shed: 2 }). A change is also an
  // event of its own ("quality"), so a governor's steps can be read in order; at most 30 a view.
  function set(o) {
    if (!cur || !o) return;
    let changed = false;
    for (const k in o) if (extra[k] !== o[k]) { extra[k] = o[k]; changed = true; }
    if (changed && cur.ready && (cur.qn = (cur.qn || 0) + 1) <= 30) track('quality', Object.assign({ at_s: Math.round(cur.active / 1000) }, extra));
  }

  function leave(why) {
    if (!cur) return;
    if (!cur.ready && !cur.failed) {
      const el = document.getElementById(LOADERS[cur.kind]);   // what the loader was saying when the visitor gave up
      track('load', Object.assign({ ok: false, why, ms: Math.round(now() - cur.t0), msg: el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120) : undefined }, plateNow(), stages(cur)));
    }
    sendTime(true);
    prev = { from: `${cur.kind}${cur.city ? `:${cur.city}` : ''}`, from_s: Math.round(cur.active / 1000) };
    cur = null; extra = {}; glDrop();
  }
  let prev = {};
  function view(restored) {
    const w = where();
    if (cur && cur.kind === w.kind && cur.city === w.city) return;
    leave('left');
    // the first view is timed from the navigation itself (the page's own download is part of its wait)
    cur = { kind: w.kind, city: w.city, t0: views ? now() : 0, ready: w.kind === 'globe', failed: false, active: 0, since: null, frames: frames(),
      restored: restored === true, here: null, dwell: new Map(), tourMax: 0, tourDone: false, stamps: null };
    // (gl_reload: the page was loaded again by glcare.js after its WebGL context was lost, in the last minute)
    let glr = 0; if (!views) try { glr = Date.now() - (Number(sessionStorage.getItem('bh-gl-reload')) || 0) < 60000 ? 1 : 0; } catch (e) { /* storage blocked */ }
    track('view', Object.assign({ first: !views++, new_visitor: fresh, visit_n: visit.n, days_since: visit.days, gl_reload: glr || undefined }, prev));
    prev = {};
    while (crashes.length) crashes.shift()();
    if (cur.ready) bank();
    globeReady();
    watchLoader();
    flush();
  }
  let views = 0;

  // the stages of a view's load, from the pages' performance marks: "oe:<stage>", with { detail: { view, city } }
  // where one page has several views (world.js serves the model and the game). The last mark of each stage
  // since the view started counts; a mark naming another view (one left while it loaded) does not.
  // (and from version 8 the loader's warm-up after "built", game.js: its programs compiled, its pictures and its vertex buffers sent)
  // (and the build's parts, each when it began: the first real Windows load spent 28 s between decoded and built, and nothing said on what)
  const STAGES = { fetched: 'fetch_ms', decoded: 'decode_ms', farland: 'land_ms', 'at-surface': 'surface_ms', 'at-footways': 'footways_ms', 'at-junctions': 'junctions_ms', 'at-trains': 'trains_ms', 'at-people': 'people_ms', 'at-story': 'story_ms', built: 'build_ms', 'warm-programs': 'warm_prog_ms', 'warm-textures': 'warm_tex_ms', 'warm-buffers': 'warm_buf_ms', frame: 'frame_ms' };
  function markOf(stage, v) {
    let at = null;
    try {
      for (const m of performance.getEntriesByName(`oe:${stage}`, 'mark')) {
        const d = m.detail;
        if (m.startTime >= v.t0 && (!d || !d.view || (d.view === v.kind && (d.city == null || d.city === v.city)))) at = m.startTime;
      }
    } catch (e) { /* no User Timing */ }
    return at;
  }
  // (how this page was opened: a "load" of a reload is a visitor trying again, not a new one, docs/PLAYERS.md "load closed")
  const navType = (() => { try { const e = performance.getEntriesByType('navigation')[0]; return e ? e.type : undefined; } catch (e) { return undefined; } })();
  // (the plate's step as the visitor saw it: its line, its bar and its stage, index.html #g-load-msg, #g-load-bar, #g-load-stage)
  const plateNow = () => {
    const m = document.getElementById('g-load-msg'), b = document.getElementById('g-load-bar'), st = document.getElementById('g-load-stage');
    if (!m) return {};
    return { step: (m.textContent || '').trim().slice(0, 100) || undefined, bar: b ? Math.round(parseFloat(b.style.width) || 0) : undefined, plate: st ? (st.textContent || '').trim().slice(0, 40) || undefined : undefined };
  };
  // (how long the page had been out of sight by then: a load in a tab put away is not a slow device, turn.js)
  let awayMs = 0, awayAt = document.hidden ? 0 : null;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (awayAt == null) awayAt = now(); } else if (awayAt != null) { awayMs += now() - awayAt; awayAt = null; } });
  function stages(v) {
    const o = { nav: navType, away_ms: Math.round(awayMs + (awayAt == null ? 0 : now() - awayAt)) || undefined };
    for (const k in STAGES) { const t = markOf(k, v); if (t != null) o[STAGES[k]] = Math.round(t - v.t0); }
    { const b = window.OEBank && OEBank.stats(); if (b && b.listed) Object.assign(o, { bank_n: b.listed, bank_hit: b.hit, bank_miss: b.miss, bank_ms: b.done_ms || undefined }); } // (the programs linked ahead, bank.js: did this device ask for the same ones)
    return o;
  }
  // what the load brought over the network: kilobytes transferred, requests, and the share served from the cache
  try { performance.setResourceTimingBufferSize(3000); } catch (e) { /* the default 250 then */ }
  function weight(v) {
    let b = 0, n = 0, hit = 0;
    try { for (const r of performance.getEntriesByType('resource')) if (r.startTime >= v.t0) { n++; b += r.transferSize || 0; if (!r.transferSize && r.decodedBodySize) hit++; } } catch (e) { /* no Resource Timing */ }
    return n ? { kb: Math.round(b / 1024), req: n, cached: Math.round(hit / n * 100) / 100 } : {};
  }
  // the title screen has no loader: it is ready at its "oe:ready" mark (title.js), reported once per globe view
  function globeReady() {
    const v = cur;
    if (!v || v.kind !== 'globe' || v.loaded || v.restored) return;
    const t = markOf('ready', v);
    if (t == null) return;
    v.loaded = true;
    track('load', Object.assign({ ok: true, ms: Math.round(t - v.t0) }, stages(v)));
    flush();
  }
  // the last step of a load the page named ("oe:built", or "oe:step" with detail.step: what the game fetches once it
  // can be played): kept in the note that says the page is alive, so a page that died says where (crash: prev_stage)
  let stage = '';
  try {
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) if (!e.name.indexOf('oe:')) { stage = e.detail && e.detail.step ? String(e.detail.step).slice(0, 40) : e.name.slice(3); if (!document.hidden && !going) alive(); }
      globeReady();
    }).observe({ type: 'mark' });
  } catch (e) { /* checked each second instead */ }

  // the loader of the view: ready when it fades, failed when it says so
  let mo = null;
  function watchLoader() {
    if (mo) { mo.disconnect(); mo = null; }
    const id = LOADERS[cur.kind];
    if (!id) return;
    const v = cur;
    const check = () => {
      const el = document.getElementById(id);
      if (!el || v !== cur) return false;
      if (!v.ready && (el.classList.contains('out') || el.classList.contains('done'))) {
        v.ready = true; v.readyAt = now(); bank();
        if (!v.restored) { track('load', Object.assign({ ok: true, ms: Math.round(now() - v.t0) }, stages(v), weight(v))); flush(); }
        return true;
      }
      if (!v.failed && el.classList.contains('err')) {
        v.failed = true;
        track('load', Object.assign({ ok: false, why: 'error', ms: Math.round(now() - v.t0), msg: (el.textContent || '').trim().slice(0, 160) }, stages(v))); flush();
        return true;
      }
      return false;
    };
    mo = new MutationObserver(() => { if (check() && mo) { mo.disconnect(); mo = null; } });
    // the router replaces a pane's markup when a view comes back (a fresh copy), so watch the whole document
    const start = () => { if (!check() && mo) mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true }); };
    if (document.body) start(); else addEventListener('DOMContentLoaded', start, { once: true });
  }

  // ---------------------------------------------------------------- frames
  // This script loads first and asks for its frame first, so in every frame its callback runs before the
  // view's own: the time from here to a task posted from here (which the browser runs once the frame's
  // callbacks, style and layout are done) is the main thread's work for the frame, and whatever the view
  // draws falls between one of these callbacks and the next.
  let last = 0, fno = 0, cpuAt = 0, lastAt = 0;
  // (the programs the game made, when and by what material: a phone's lost context says what was new before it, issue 118)
  const made = []; let madeN = 0;
  function madeTick() {
    const r = window.__game && window.__game.renderer, P = r && r.info && r.info.programs;
    if (!P || P.length === madeN) { if (P) madeN = P.length; return; }
    if (P.length > madeN) for (let i = madeN; i < P.length; i++) { made.push({ t: now(), name: String(P[i] && (P[i].name || P[i].type) || '?').replace(/^Mesh|Material$/g, '').slice(0, 24) }); if (made.length > 16) made.shift(); }
    madeN = P.length;
  }
  const ch = new MessageChannel();
  ch.port1.onmessage = () => { if (cpuAt && activeNow()) put(cur.frames.cpu, now() - cpuAt); cpuAt = 0; };
  function tick(t) {
    const live = activeNow();
    if (last && live) {
      const d = t - last;
      if (d < 1000) {
        const f = cur.frames; f.n++; if (d > 50) f.slow++; if (d > 100) f.hitch++; if (d > f.max) f.max = d; f.bins[Math.min(99, d / 2 | 0)]++;
        const k = cur.dk; if (k) { k.fn++; k.fms += d; if (d > 50) k.fslow++; }
      }
    }
    fno++; lastAt = now();
    ledRoll();
    try { glTick(live); } catch (e) { glDrop(); }
    if (fno % 15 === 0) { try { madeTick(); } catch (e) { /* no game */ } }
    if (live && fno % 4 === 0) { cpuAt = now(); ch.port2.postMessage(0); }
    last = document.hidden ? 0 : t;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // ---------------------------------------------------------------- what a long frame asked of WebGL (version 10)
  // A long frame's script names only the function the browser called (game.js frame), and the first players' worst frames,
  // 1 to 5.5 s on an RTX 3050, an M3 Max and an RTX 5080 (29 November 2026), were nearly all script in it: the WebGL calls
  // that wait on the GPU process are script to the browser. So the calls that can wait or that send the GPU much are counted
  // and timed from frame to frame (this script's callback is each frame's first): the calls that wait for an answer (a
  // program's status, log and uniforms, getError, readPixels, a sync's wait), programs linked, first used (its link
  // status read: three.js's first use) and first drawn with (useProgram), the pictures and buffers sent (MB and ms, the largest picture's size), mipmaps made,
  // and the heap let go (a collection). The frames of the last few seconds are kept, and a long frame's "jank" carries the
  // sums over its span. Draw and uniform calls are not wrapped: a call to a wrapped one costs two clock reads.
  const LED = () => ({ t: 0, fresh: 0, gl: 0, sync: 0, syncN: 0, syncTop: '', syncTopMs: 0, links: 0, first: 0, tex: 0, texMs: 0, texTop: '', texTopB: 0, buf: 0, bufMs: 0, mips: 0, heap: 0 });
  let led = LED(); const ledRing = [];
  const heapNow = () => { try { return performance.memory ? performance.memory.usedJSHeapSize : 0; } catch (e) { return 0; } };
  function ledRoll() {
    const h = heapNow();
    if (led.t) { if (h && led.heap && h < led.heap) led.drop = (led.heap - h) / 1048576; ledRing.push(led); if (ledRing.length > 600) ledRing.shift(); }
    led = LED(); led.t = now(); led.heap = h;
  }
  function ledFor(t0, ms) { // the frames that began within the long frame's span (and the one it began in)
    const o = LED(); let n = 0;
    for (let i = ledRing.length - 1; i >= 0; i--) {
      const l = ledRing[i], nx = i + 1 < ledRing.length ? ledRing[i + 1].t : led.t;
      if (nx <= t0) break;
      if (l.t > t0 + ms) continue;
      n++; o.fresh += l.fresh; o.gl += l.gl; o.sync += l.sync; o.syncN += l.syncN; o.links += l.links; o.first += l.first; o.tex += l.tex; o.texMs += l.texMs; o.buf += l.buf; o.bufMs += l.bufMs; o.mips += l.mips; o.heap += l.drop || 0;
      if (l.syncTopMs > o.syncTopMs) { o.syncTopMs = l.syncTopMs; o.syncTop = l.syncTop; }
      if (l.texTopB > o.texTopB) { o.texTopB = l.texTopB; o.texTop = l.texTop; }
    }
    if (!n) return {};
    const r = x => Math.round(x);
    return { gl_ms: r(o.gl), sync_ms: r(o.sync), sync_n: o.syncN, sync_top: o.syncTop ? `${o.syncTop} ${r(o.syncTopMs)}` : undefined, links: o.links, first_use: o.first, new_progs: o.fresh,
      tex_mb: Math.round(o.tex / 104857.6) / 10, tex_ms: r(o.texMs), tex_top: o.texTop || undefined, buf_mb: Math.round(o.buf / 104857.6) / 10, buf_ms: r(o.bufMs), mips: o.mips, gc_mb: o.heap ? r(o.heap) : undefined, led_n: n };
  }
  try {
    const P = WebGL2RenderingContext.prototype;
    // (whose program or shader a wait was for: three.js puts "#define SHADER_NAME <its material's type or name>" in each shader's
    // source; the fragment shader's name and size are kept for its program, so that a long wait names the shader to make lighter)
    const named = new WeakMap(), src0 = P.shaderSource, att0 = P.attachShader;
    P.shaderSource = function (sh, src) { try { const m = /#define SHADER_NAME (\S+)/.exec(src); named.set(sh, `${m ? m[1] : '?'} ${Math.round(String(src).length / 1024)}k`); } catch (e) { /* not ours to name */ } return src0.apply(this, arguments); };
    const kb = t => parseInt(t.split(' ').pop(), 10) || 0;
    P.attachShader = function (pr, sh) { try { const t = named.get(sh), prev = named.get(pr); if (t && (!prev || kb(t) > kb(prev))) named.set(pr, t); } catch (e) { /* not ours to name */ } return att0.apply(this, arguments); };
    const whose = o => { const t = o && typeof o === 'object' ? named.get(o) : null; return t ? ` (${t})` : ''; };
    const timed = (name, after) => { const f = P[name]; if (typeof f !== 'function') return; P[name] = function () { const t = performance.now(), r = f.apply(this, arguments), d = performance.now() - t; led.gl += d; after(d, arguments); return r; }; };
    // (and a state read: getParameter and isEnabled wait for the GPU process as the rest do. Left out of this list, the
    // shader gate's scissor read around each part it drew beforehand never showed here, 2.2 s in 15 on SKY's roof as the
    // helicopter came in on a phone, found only by a profile (world.js predraw, docs/LESSONS.md L46); named by what is read)
    const PNAME = { 0x0C10: 'SCISSOR_BOX', 0x0C11: 'SCISSOR_TEST', 0x0BA2: 'VIEWPORT', 0x8CA6: 'FRAMEBUFFER_BINDING', 0x8CAA: 'READ_FRAMEBUFFER_BINDING', 0x85B5: 'VERTEX_ARRAY_BINDING', 0x8B8D: 'CURRENT_PROGRAM', 0x0BE2: 'BLEND', 0x0B71: 'DEPTH_TEST', 0x0B44: 'CULL_FACE', 0x0D33: 'MAX_TEXTURE_SIZE', 0x8872: 'MAX_TEXTURE_IMAGE_UNITS', 0x1F01: 'RENDERER' };
    for (const n of ['getProgramParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getShaderParameter', 'getUniformLocation', 'getActiveUniform', 'getAttribLocation', 'getError', 'readPixels', 'getBufferSubData', 'clientWaitSync', 'finish', 'checkFramebufferStatus',
      'getParameter', 'isEnabled', 'getFramebufferAttachmentParameter', 'getRenderbufferParameter', 'getTexParameter'])
      timed(n, (d, a) => { led.sync += d; led.syncN++; if (d > led.syncTopMs) { led.syncTopMs = d; led.syncTop = `${n}${(n === 'getParameter' || n === 'isEnabled') && typeof a[0] === 'number' ? ` ${PNAME[a[0]] || '0x' + a[0].toString(16)}` : whose(a[0])}`; } if (n === 'getProgramParameter' && a[1] === 0x8B82) led.first++; });
    timed('linkProgram', () => { led.links++; });
    // (programs drawn with for the first time: a real GPU's driver finishes each in that draw, world.js gate)
    const used = new WeakSet(), up = P.useProgram; P.useProgram = function (pr) { if (pr && !used.has(pr)) { used.add(pr); led.fresh++; } return up.call(this, pr); };
    const bytes = a => { const s = a[a.length - 1]; return s && s.byteLength !== undefined ? s.byteLength : s && s.width ? s.width * s.height * 4 : 0; };
    for (const n of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D', 'compressedTexSubImage2D'])
      timed(n, (d, a) => { const b = bytes(a); led.tex += b; led.texMs += d; if (b > led.texTopB) { const s = a[a.length - 1]; led.texTopB = b; led.texTop = s && s.width ? `${s.width}x${s.height}` : /Sub/.test(n) ? `${a[4]}x${a[5]}` : `${a[3]}x${a[4]}`; } });
    timed('generateMipmap', () => { led.mips++; });
    for (const n of ['bufferData', 'bufferSubData']) timed(n, (d, a) => { const s = a[1]; led.buf += s && s.byteLength !== undefined ? s.byteLength : typeof s === 'number' ? s : 0; led.bufMs += d; });
  } catch (e) { /* no WebGL 2 here */ }

  // ---------------------------------------------------------------- what the GPU is asked for
  // The views' WebGL 2 contexts are noted as they are made (this script loads before any of them), so the
  // frame can be measured from outside without a line in the renderers:
  //   - the GPU's time for a frame, with a timer query (EXT_disjoint_timer_query_webgl2, where the browser has
  //     it: Chromium on desktop) begun in one of this script's callbacks and ended in the next, one frame in
  //     thirty; a query the view itself has open is left alone;
  //   - the draw calls, triangles and full-screen passes (a three-vertex draw with no index is one) of one
  //     frame in a hundred and twenty, counted by wrapping the context's draw calls for that frame only;
  //   - the canvas's pixels.
  // The reef and alpine sites draw with WebGPU, which this script cannot time from outside: the page reports its own
  // through OETelemetry.gpu({ ms, draws, tris, passes, px }) (reef/main.js: the GPU's time from timestamp queries
  // over a run of frames where the adapter has them, and a frame's draws and triangles from the renderer's info).
  const CANVAS = { globe: 'globe-gl', city: 'gl', game: 'game-gl' };
  const ctxs = new WeakMap();
  try {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type) {
      const c = get.apply(this, arguments);
      if (c && type === 'webgl2') { try { ctxs.set(this, c); } catch (e) { /* not a context we can key */ } }
      return c;
    };
  } catch (e) { /* no canvas prototype: no GPU figures */ }
  const DRAWS = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements'];
  let tq = null, cnt = null;     // an open timer query { gl, ext, q, run }; a frame being counted { gl, draws, tris, passes }
  function glDrop() {
    if (cnt) { for (const k of DRAWS) delete cnt.gl[k]; if (cnt.md) delete cnt.md.multiDrawElementsWEBGL; cnt = null; }
    if (tq) { try { if (tq.run) tq.gl.endQuery(tq.ext.TIME_ELAPSED_EXT); tq.gl.deleteQuery(tq.q); } catch (e) { /* the context has gone */ } tq = null; }
  }
  function glTick(live) {
    // close what the last frame opened
    if (cnt) {
      for (const k of DRAWS) delete cnt.gl[k];
      if (cnt.md) delete cnt.md.multiDrawElementsWEBGL;
      if (live && cnt.draws) { const f = cur.frames; put(f.draws, cnt.draws); put(f.tris, cnt.tris); put(f.passes, cnt.passes); }
      cnt = null;
    }
    if (tq) {
      const { gl, ext } = tq;
      if (gl.isContextLost()) { tq = null; }
      else if (tq.run) { gl.endQuery(ext.TIME_ELAPSED_EXT); tq.run = false; }
      else if (gl.getQueryParameter(tq.q, gl.QUERY_RESULT_AVAILABLE)) {
        const ns = gl.getQueryParameter(tq.q, gl.QUERY_RESULT), bad = gl.getParameter(ext.GPU_DISJOINT_EXT);
        gl.deleteQuery(tq.q); tq = null;
        if (live && !bad && ns > 0) put(cur.frames.gpu, ns / 1e6);
      }
    }
    if (!live || cur.frames.n < 10) return;
    const el = document.getElementById(CANVAS[cur.kind] || ''), gl = el && ctxs.get(el);
    if (!gl || gl.isContextLost()) return;
    cur.frames.px = el.width * el.height;
    if (fno % 120 === 45 || (!cur.frames.draws.n && !tq)) {     // and once early in each piece of time
      const c = cnt = { gl, draws: 0, tris: 0, passes: 0 };
      const tri = (mode, n, inst) => (mode === 4 ? n / 3 : mode === 5 || mode === 6 ? Math.max(0, n - 2) : 0) * inst;
      gl.drawArrays = function (m, a, n) { c.draws++; c.tris += tri(m, n, 1); if (n === 3) c.passes++; return WebGL2RenderingContext.prototype.drawArrays.call(this, m, a, n); };
      gl.drawElements = function (m, n, t, o) { c.draws++; c.tris += tri(m, n, 1); return WebGL2RenderingContext.prototype.drawElements.call(this, m, n, t, o); };
      gl.drawRangeElements = function (m, s0, e0, n, t, o) { c.draws++; c.tris += tri(m, n, 1); return WebGL2RenderingContext.prototype.drawRangeElements.call(this, m, s0, e0, n, t, o); };
      gl.drawArraysInstanced = function (m, a, n, i) { c.draws++; c.tris += tri(m, n, i); return WebGL2RenderingContext.prototype.drawArraysInstanced.call(this, m, a, n, i); };
      gl.drawElementsInstanced = function (m, n, t, o, i) { c.draws++; c.tris += tri(m, n, i); return WebGL2RenderingContext.prototype.drawElementsInstanced.call(this, m, n, t, o, i); };
      // (many squares of one material in one call, batch.js: one draw, the triangles of all of them)
      const md = gl.getExtension('WEBGL_multi_draw');
      if (md && md.multiDrawElementsWEBGL) { c.md = md; const f = Object.getPrototypeOf(md).multiDrawElementsWEBGL; md.multiDrawElementsWEBGL = function (m, cs, co, t, os, oo, n) { c.draws++; for (let i = 0; i < n; i++) c.tris += tri(m, cs[co + i], 1); return f.call(this, m, cs, co, t, os, oo, n); }; }
    } else if (!tq && fno % 30 === 0) {
      const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      if (!ext || gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return;
      gl.getParameter(ext.GPU_DISJOINT_EXT);      // reading it clears it
      const q = gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      tq = { gl, ext, q, run: true };
    }
  }
  // a view's own account of its GPU frame (the WebGPU pages): ms per frame, draws, triangles, passes, canvas pixels
  function gpuFrame(o) {
    if (!o || !activeNow() || cur.frames.n < 10) return;
    const f = cur.frames;
    if (o.ms > 0 && o.ms < 1000) put(f.gpu, o.ms);
    if (o.draws > 0) { put(f.draws, o.draws); put(f.tris, o.tris || 0); put(f.passes, o.passes || 0); }
    if (o.px > 0) f.px = o.px;
  }
  // the frames the browser calls long (over 50 ms from its start to its paint; the Long Animation Frames API,
  // Chromium): how many, how long they blocked input, and the worst with the script that took most of it
  try {
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) {
        if (!activeNow()) continue;
        slice.loaf++; slice.block += e.blockingDuration || 0;
        if (e.duration < 150 || (slice.worst && e.duration <= slice.worst.ms)) continue;
        let top = null;
        for (const x of e.scripts || []) if (!top || x.duration > top.duration) top = x;
        slice.worst = { ms: Math.round(e.duration), block_ms: Math.round(e.blockingDuration || 0),
          script: top ? `${String(top.sourceURL || '').replace(location.origin, '').replace(/[?#].*$/, '').slice(-60)}:${top.sourceFunctionName || top.invokerType || ''}`.slice(0, 100) : '',
          script_ms: top ? Math.round(top.duration) : 0, style_ms: e.styleAndLayoutStart ? Math.round(e.startTime + e.duration - e.styleAndLayoutStart) : 0,
          at_s: cur.readyAt ? Math.round((e.startTime - cur.readyAt) / 1000) : undefined };
        try { Object.assign(slice.worst, ledFor(e.startTime, e.duration)); } catch (x) { /* the frames' ledger is not here */ }
      }
    }).observe({ type: 'long-animation-frame' });
  } catch (e) { /* no Long Animation Frames here (Safari, Firefox) */ }

  // ---------------------------------------------------------------- where the visitor is, and what they are doing
  // Read from the views' own handles once a second while the view is ready and on screen; each view's code
  // stays as it is. A spot is a place a person would name: the tour stop, else the neighbourhood (game.json
  // "areas"), else the nearest landmark, travel point, wharf or trig within 300 m (the model viewer: the
  // nearest named place to what the camera looks at, within 400 m).
  const $id = id => document.getElementById(id);
  const clip = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  function nearest(list, x, y, r) { let best = null, bd = r; for (const p of list) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = p[2]; } } return best; }
  let named = null, namedFor = null;
  function names(g) {      // the game's named points, [x, y, name], built once per game
    if (namedFor === g) return named;
    namedFor = g; named = [];
    const G = g.G || {};
    for (const l of g.landmarks || []) if (l.at) named.push([l.at[0], l.at[1], l.name]);
    for (const t of G.travel || []) if (t.at) named.push([t.at[0], t.at[1], t.name]);
    for (const w of G.wharves || []) { const a = w.landing || w.terminal; if (a) named.push([a[0], a[1], w.name]); }
    for (const v of g.VP || []) named.push([v.x, v.y, v.name]);
    named = named.filter(p => p[2] && isFinite(p[0]) && isFinite(p[1]));
    return named;
  }
  function look(kind) {
    try {
      if (kind === 'city') {
        const c = window.__city;
        if (!c || !c.tour) return null;
        const t = c.tour, stops = document.querySelectorAll('#cap-bars span').length, n = t.i + 1;
        if (t.playing && n > 0) return { spot: `tour ${n}: ${clip(($id('cap-title') || {}).textContent)}`, mode: 'tour', stop: n, stops, done: false, watching: true };
        let spot = 'free look';
        if (c.controls && c.placeInfo) {
          const g = c.controls.target, p = nearest(c.placeInfo.filter(q => q.c).map(q => [q.c[0], q.c[1], q.name]), g.x, -g.z, 400);
          if (p) spot = clip(p);
        }
        const tab = document.querySelector('.panel [role="tab"][aria-selected="true"]');
        return { spot, mode: c.orbit && c.orbit.on ? 'orbit' : 'free', panel: tab ? tab.dataset.tab : undefined, stop: n, stops, done: !!t.done, watching: !!(c.orbit && c.orbit.on && t.done) };
      }
      if (kind === 'game') {
        const g = window.__game;
        if (!g || !g.player) return null;
        const ttl = $id('g-title');
        if (ttl && !ttl.hidden) return { spot: 'title screen', mode: 'menu' };
        // the story (game.js story.js): where in the case, as the spot; and what to count as its steps
        const S = g.story && g.story.state;
        if (S && S.phase && S.phase !== 'idle' && S.phase !== 'dressed') {
          return { spot: S.phase === 'done' ? 'the last card' : clip(`frame ${S.fi + 1}: ${S.phase}${S.beat ? ` ${S.beat}` : ''}`), mode: 'story', watching: ['still', 'guide', 'flight', 'prologue', 'call'].includes(S.beat), // (watched with no hand on anything: the Stop falling, the dog's film, a flight, a call; a line or a question that waits on a key, or a Stop walked in, counts as engaged only with input, as everywhere: an open box once counted a player half an hour away as playing)
            story: { fi: S.fi, phase: S.phase, prints: (S.prints || []).length, spent: (S.prints || []).filter(q => q.plain).length, failed: S.failed || 0, pairs: (S.pairs || []).length, ep: S.ep && S.ep.id, wrong: S.wrong || 0, wq: S.wrongAt || null, hint: S.hint || 0, walked: !!S.walked,
              // (version 12: frame 1's job, before the world stops, step by step: the office's call said, the camera raised, the
              // corner held in its frame, the button's words given; story.js jobRaise, jobTick)
              beat: S.beat, job: S.phase === 'go' && S.beat === 'job' ? { ready: !!S.jobReady, raised: S.raised || 0, framed: (S.jobT || 0) > 0, nudged: !!S.jobNudged } : null } };
        }
        const p = g.player, a = g.places && g.places.area && g.places.area();
        const spot = (a && a.name) || nearest(names(g), p.x, p.y, 300) || 'streets';
        const out = { spot: clip(spot), mode: g.photo && g.photo.on ? 'photo' : p.mode, watching: !!((g.cine && g.cine.active) || (g.onboard && g.onboard.active && g.onboard.active())) };
        const l = g.tracked && g.tracked();
        if (l && g.ls) { const st = g.ls(l); out.quest = `${l.id} ${st.qi + 1}.${st.si + 1}`; }
        try { out.stamps = g.qs().stamps.length; } catch (e) { /* no quests here */ }
        return out;
      }
      if (kind === 'reef') {
        const r = window.__reef, g = window.__game, pl = r && r.ctx && r.ctx.player;
        if (!pl || !pl.S) return null;
        const S = pl.S, x = S.pos.x, y = -S.pos.z;
        const spot = nearest((r.ctx.pois || []).map(q => [q.x, q.y, q.name || q.id]), x, y, 150) || (S.water ? 'open water' : 'shore');
        return { spot: clip(spot), mode: g && g.aboard ? 'boat' : S.state, depth: Math.round(S.depthBody || 0), watching: !!(g && g.arrival && g.arrival.on) };
      }
    } catch (e) { /* a view between states: try again next second */ }
    return null;
  }
  // the context every event carries: so the last event of a page load says where the visitor was when they left
  function snap() {
    const h = cur && cur.here;
    if (!h) return {};
    const o = { spot: h.spot, mode: h.mode };
    if (h.stops) o.tour = h.done || cur.tourDone ? 'done' : h.mode === 'tour' ? `${h.stop}/${h.stops}` : cur.tourMax ? `left ${cur.tourMax}/${h.stops}` : 'none';
    if (h.quest) o.quest = h.quest;
    return o;
  }
  let lastInput = -1e9, lastSample = 0;
  for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(t, () => { lastInput = now(); }, { capture: true, passive: true });
  function sample() {
    const t = now(), dt = Math.min(2, (t - lastSample) / 1000);
    lastSample = t;
    globeReady();
    if (!activeNow()) return;
    const h = look(cur.kind), was = cur.here;
    if (!h) return;
    cur.here = h;
    const eng = h.watching || t - lastInput < 60000;
    if (eng) engFlush += dt * 1000;
    const k = `${h.spot}\u0001${h.mode}`;
    let d = cur.dwell.get(k);
    if (!d) cur.dwell.set(k, d = { spot: h.spot, mode: h.mode, s: 0, eng: 0, fn: 0, fms: 0, fslow: 0 });
    d.s += dt; if (eng) d.eng += dt;
    cur.dk = d;      // the frames until the next sample count towards this spot and mode
    // a first "time" half a minute in, so a visit too short for the five-minute one still says how it ran
    if (!cur.early && cur.active + (cur.since != null ? t - cur.since : 0) > 30000) { cur.early = true; sendTime(false); flush(); cur.dk = null; }
    // the steps: a tour stop reached, the tour ended or taken over; on foot to a car or a helicopter; a quest step done
    if (h.stops) {
      if (h.mode === 'tour' && (!was || was.stop !== h.stop || was.mode !== 'tour')) { cur.tourMax = Math.max(cur.tourMax, h.stop); track('tour', { action: 'stop', stop: h.stop, stops: h.stops }); }
      if (h.done && !cur.tourDone) { cur.tourDone = true; track('tour', { action: 'end', stops: h.stops }); }
      else if (was && was.mode === 'tour' && h.mode !== 'tour' && !h.done) track('tour', { action: 'leave', stop: was.stop, stops: h.stops });
    }
    if (was && !h.stops && was.mode !== h.mode && h.mode !== 'menu' && was.mode !== 'menu') track('mode', { from: was.mode, to: h.mode });
    if (was && was.mode === 'menu' && h.mode !== 'menu') track('mode', { from: 'menu', to: h.mode, start: true });
    if (h.stamps != null) {
      if (cur.stamps != null && h.stamps > cur.stamps) track('quest', { action: 'done', stamps: h.stamps });
      else if (was && was.quest && h.quest && was.quest !== h.quest && h.stamps === cur.stamps) track('quest', { action: 'step', from: was.quest });
      cur.stamps = h.stamps;
    }
    // the story's steps: the case begun, each frame reached, each print taken (and whether it was spent), seen through,
    // and the last card; with how far it had come, so a funnel of the episode can be read off them
    if (h.story) {
      const a = h.story, b = was && was.story, at = { ep: a.ep, frame: a.fi + 1, prints: a.prints };
      if (!b) track('story', Object.assign({ action: a.prints || a.fi ? 'resume' : 'begin' }, at));
      else {
        if (a.fi !== b.fi) track('story', Object.assign({ action: 'frame' }, at));
        if (a.prints > b.prints) track('story', Object.assign({ action: a.spent > b.spent ? 'spent' : 'print' }, at));
        if (a.failed > b.failed) { track('story', Object.assign({ action: 'seen_through' }, at)); flush(); }
        // (every wrong answer, with its question and which half was wrong: the summation's are never a card; each hint asked
        // for, by its number; and the first time the player walks, so a Stop left by one who never moved is told apart)
        if (a.wrong > b.wrong && a.wq) track('story', Object.assign({ action: 'wrong', q: a.wq.q + 1, what: a.wq.what }, at));
        if (a.hint > b.hint) track('story', Object.assign({ action: 'hint', n: a.hint }, at));
        if (a.walked && !b.walked) track('story', Object.assign({ action: 'walked' }, at));
        // (frame 1's job step by step, version 12: the call said, each raise of the camera and whether her corner was in its
        // frame then, the words given for the button when it was not taken, and the corner held: the moment the world stops)
        const ja = a.job, jb = b.job;
        if (ja && jb) {
          if (ja.ready && !jb.ready) track('story', Object.assign({ action: 'call' }, at));
          if (ja.raised > jb.raised) track('story', Object.assign({ action: 'raise', n: ja.raised, framed: ja.framed }, at));
          if (ja.nudged && !jb.nudged) track('story', Object.assign({ action: 'nudge' }, at));
        }
        if (jb && !ja && a.phase === 'stop' && a.fi === b.fi) track('story', Object.assign({ action: 'held', raised: jb.raised }, at));
        if (a.phase === 'done' && b.phase !== 'done') { track('story', Object.assign({ action: 'end', spent: a.spent, failed: a.failed, pairs: a.pairs }, at)); flush(); } // (the last card: sent at once)
      }
    }
    if (performance.memory) slice.heap = Math.max(slice.heap, Math.round(performance.memory.usedJSHeapSize / 1048576));
  }
  setInterval(sample, 1000);
  // the street watched (version 11): the watch above, four times a second while the game is seen and ready. Each kind is
  // sent at most once in SEND_S and WATCH_MAX times a page: how many of each were found since the last, and the worst
  const SEND_S = 30, WATCH_MAX = 12, watched = { clip: null, yield: null, guide_stuck: null }, wsent = { clip: 0, yield: 0, guide_stuck: 0 }, wlast = { clip: -1e9, yield: -1e9, guide_stuck: -1e9 };
  const worse = (k, a, b) => (k === 'yield' ? (a.how === 'moving') - (b.how === 'moving') || a.into - b.into : k === 'clip' ? b.d - a.d : 0) > 0;
  function wsend(k, t) {
    const w = watched[k];
    if (!w || wsent[k] >= WATCH_MAX || t - wlast[k] < SEND_S) return;
    wsent[k]++; wlast[k] = t; watched[k] = null;
    track(k, Object.assign({}, w.worst, { n: w.n }, w.by));
  }
  setInterval(() => {
    const g = window.__game;
    if (!g || !activeNow() || cur.kind !== 'game' || (cur.here && cur.here.mode === 'menu')) return;
    const t = now() / 1000;
    for (const f of watch.step(g, t)) {
      const k = f.kind, sub = k === 'clip' ? f.what : k === 'yield' ? `${f.how}${f.into > 0 ? '_into' : ''}` : f.how;
      delete f.kind;
      const w = watched[k] || (watched[k] = { n: 0, by: {}, worst: f });
      w.n++; w.by[`n_${sub}`] = (w.by[`n_${sub}`] || 0) + 1;
      if (worse(k, f, w.worst)) w.worst = f;
    }
    for (const k in watched) wsend(k, t);
  }, 250);
  // how long the page takes to answer a tap or a key (the Event Timing API behind INP): the slowest in each piece
  try {
    // (and which it was, version 8: what was pressed, by its id or else its tag and first class; the event; the time it waited
    // for the page to take it, the time its handlers ran and the time from them to the frame painted after; and the spot then)
    const named = el => { try { if (!el || !el.tagName) return ''; const b = el.closest && el.closest('button, a, input, label, [id]'); const t = b || el; return t.id ? `#${t.id}` : `${t.tagName.toLowerCase()}${t.classList && t.classList[0] ? `.${t.classList[0]}` : ''}`; } catch (e) { return ''; } };
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) {
        if (!e.interactionId || e.duration <= slice.inp) continue;
        slice.inp = Math.round(e.duration);
        let spot = ''; try { const w = cur && cur.ready ? look(cur.kind) : null; spot = w && w.spot ? w.spot : ''; } catch (x) { /* no spot */ }
        slice.inpAt = { inp_on: named(e.target), inp_type: e.name, inp_wait: Math.round(e.processingStart - e.startTime), inp_run: Math.round(e.processingEnd - e.processingStart),
          inp_paint: Math.round(e.startTime + e.duration - e.processingEnd), inp_spot: spot };
      }
    })
      .observe({ type: 'event', buffered: true, durationThreshold: 40 });
  } catch (e) { /* Safari before 18: no Event Timing */ }

  // ---------------------------------------------------------------- a page that died on screen
  // The note that says the page is alive, and the deaths counted from the notes left behind, are the page's own
  // (web/lifeline.js, issue 128: they make a killed phone's next load lighter, measured or not). Here the note is given
  // what the measurements know (the view's readiness and step, its spot and mode, how much it had downloaded), and each
  // dead page the load found is reported as a "crash", once the first view is open so that it carries the tier.
  const crashes = [];
  // a phone whose WebGL context is lost is counted as having died there at once (quality.js lost, from glcare.js; noteLost
  // below for a view glcare does not watch): iOS often takes the whole page a moment later, and Safari gives a page two
  // deaths before it stops loading it, so the next load must already be a level lighter. The note says so (lost), and the
  // next load, which finds the page dead, does not count it twice.
  let lostNoted = false;
  // (mb: what the view has downloaded, decoded, in MB: the browsers that give no heap (Safari, iOS) still say how much a
  // page held when it died, the memory signal for a phone killed mid-load)
  const held = () => { let b = 0; try { const t0 = cur ? cur.t0 : 0; for (const r of performance.getEntriesByType('resource')) if (r.startTime >= t0) b += r.decodedBodySize || 0; } catch (e) { /* no Resource Timing */ } return Math.round(b / 1048576); };
  const L = window.OELifeline || null;
  const alive = () => { if (L) L.alive(); };
  if (L) {
    L.extra(() => Object.assign({ ready: !!(cur && cur.ready), stage: stage || undefined, mb: held() }, lostNoted ? { lost: true } : {}, cur ? { view: cur.kind, city: cur.city } : {}, snap()));
    for (const o of L.found) if (o.age < 3 * 864e5) crashes.push(() => track('crash', { prev_view: o.view, prev_city: o.city, prev_spot: o.spot, prev_mode: o.mode, prev_ready: o.ready, prev_stage: o.stage || undefined, prev_lv: o.lv, prev_mb: o.mb, prev_up_s: o.up, ago_s: Math.round(o.age / 1000) }));
  }

  // ---------------------------------------------------------------- errors and the GPU
  let errors = 0;
  const err = (kind, msg, src) => { if (errors++ < 5) track('error', { kind, msg: String(msg || '').slice(0, 200), src: String(src || '').replace(location.origin, '').slice(0, 160) }); };
  addEventListener('error', e => {
    if (e.target && e.target !== window && e.target.tagName) { err('resource', e.target.tagName, e.target.src || e.target.href); return; }
    err('script', e.message, e.filename ? `${e.filename}:${e.lineno}` : '');
  }, true);
  addEventListener('unhandledrejection', e => err('promise', e.reason && (e.reason.message || e.reason), e.reason && e.reason.stack && e.reason.stack.split('\n')[1]));
  // a view that stops gives its context up on purpose (renderer.dispose), so a loss within a few seconds of
  // a change of view, or once the page is going, is not counted
  let going = false, changed = 0;
  // (how far the view had come: a context lost while loading is a GPU out of memory mid-build, one in play a driver's reset)
  addEventListener('webglcontextlost', () => { if (going || now() - changed < 4000) return; track('gl_lost', Object.assign({ ready: !!(cur && cur.ready), stage: stage || undefined, up_s: Math.round(now() / 1000), mb: held() }, lostWhy())); noteLost(); flush(); }, true);
  // what a lost context's page was doing: how long since its last frame began (Safari loses a context whose GPU process
  // has not answered a call in time, and the page is held the while: 5 s before both iPhone losses of 22 and 24 November),
  // the programs made in the 10 s before and by what, and the textures and geometries the renderer holds
  function lostWhy() {
    const o = { frame_ago: lastAt ? Math.round(now() - lastAt) : undefined };
    try {
      madeTick();
      const r = window.__game && window.__game.renderer, t = now(), m = made.filter(x => t - x.t < 10000);
      if (r && r.info) { o.progs = madeN; o.tex_n = r.info.memory.textures; o.geo_n = r.info.memory.geometries; }
      if (m.length) { o.progs_10s = m.length; o.progs_new = m.map(x => x.name).join(',').slice(0, 120); }
    } catch (e) { /* no game */ }
    return o;
  }
  function noteLost() {
    try {
      const Q = window.OEQuality;
      if (lostNoted || !cur || !cur.city || (cur.kind !== 'game' && cur.kind !== 'city') || !Q || !Q.lost) return;
      if (Q.lost(cur.city, !!cur.ready)) { lostNoted = true; alive(); } // (quality.js lost: once a page, and not while put away)
    } catch (e) { /* storage blocked */ }
  }
  // a shader that fails to compile or link: three.js says so on the console and draws the material black or not at
  // all, with no exception for "error" to catch; the first line and the material's name are kept
  try {
    const ce = console.error;
    console.error = function (m) {
      try {
        if (typeof m === 'string' && /^THREE\.WebGL(Program|Shader|Renderer)/.test(m)) {
          const name = /Material Name: *([^\n]*)/.exec(m), type = /Material Type: *([^\n]*)/.exec(m);
          err('shader', m.split('\n')[0] + (type ? ` | ${type[1]}` : '') + (name && name[1] ? ` "${name[1]}"` : ''), 'console');
        }
      } catch (e) { /* never in the page's way */ }
      return ce.apply(this, arguments);
    };
  } catch (e) { /* a console that cannot be patched */ }

  // ---------------------------------------------------------------- the page's life
  addEventListener('hashchange', () => { changed = now(); view(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { sendTime(false); flush(); } else bank(); // (the alive note goes and comes back by itself: lifeline.js)
  });
  // how the page ended: where the visitor was, how long the page was open, how long since they last touched it
  addEventListener('pagehide', () => {
    if (cur && !going) track('exit', { page_s: Math.round(now() / 1000), view_s: Math.round((cur.active + (cur.since != null ? now() - cur.since : 0)) / 1000), views,
      idle_s: lastInput > 0 ? Math.round((now() - lastInput) / 1000) : null, ready: cur.ready, tour_max: cur.tourMax || undefined, hidden: document.hidden });
    going = true; leave('closed'); flush();
  });
  // back from the back-forward cache: the page lives again, so its view starts over (ready already, no load)
  addEventListener('pageshow', e => { if (e.persisted) { going = false; view(true); } });
  setInterval(() => { if (activeNow()) { sendTime(false); flush(); } }, 300000);

  // how the page itself arrived: time to first byte and first paint, once per page
  addEventListener('load', () => setTimeout(() => {
    const nav = performance.getEntriesByType('navigation')[0], fcp = performance.getEntriesByName('first-contentful-paint')[0];
    track('page', { ttfb: nav ? Math.round(nav.responseStart) : undefined, fcp: fcp ? Math.round(fcp.startTime) : undefined, dom: nav ? Math.round(nav.domContentLoadedEventEnd) : undefined });
  }, 0), { once: true });

  // the first view once the page's scripts are in (so its events carry the quality tier)
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', view, { once: true }); else view();
  alive();
  // (switched off: nothing waits and nothing more is taken. The page's note to itself that it is alive stays: it is not
  // sent, and it is how a phone whose page died loads a level lighter the next time, quality.js)
  halt = () => { queue = []; stopped = true; api.on = false; if (L) L.extra(null); }; // (the page's own note goes on, with only what it keeps itself: lifeline.js)
  const api = { on: true, consent, track, flush, view, set, gpu: gpuFrame, gpuName, frames: () => (cur ? cur.frames.n : 0), here: () => (cur ? cur.here : null), sample, rateOf };   // frames, here, sample: for tools/telemetry_check.js; rateOf: tools/governor_unit.js
  return api;
})();
