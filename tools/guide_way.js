// The story's guide led along each frame's way with a player following him, and the marks checked against him. Every
// quarter second of the walk it measures:
//   - his feet against what is drawn under them: a ray down onto the scene's solid surfaces (paving, steps, a deck),
//     not the walking grid; more than FLOAT_M above it or SINK_M into it is a fault (he stood on his ring in the air
//     over the stair well of the Shibuchika entrance by Hachiko, where the paving is not drawn);
//   - his room either side, across the way he goes (route.js ways.room: a wall, a drop, a well, a carriageway, a post):
//     where the way is wider than WIDE_M and he runs nearer than EDGE_M to one side for more than RUN_M, a fault (a
//     guide leads down the middle of a footway, not along its hoarding);
//   - and the same for the way planned (ways.walk, the line he follows), every metre;
//   (neither within MOUTH_M of where the way goes out onto a crossing or comes off one: there it steps over the kerb's line
//   on its way, and the kerb is beside it for a pace or two however it is laid, issue 63)
//   - the mark (story.js markTick), with the signs out as for a player who is lost, the view turned four ways: what it
//     points at must be on the way and reachable from the player in a straight line (the way's next turn, never the
//     goal across a block), and its metres the way's, not the crow's.
// Stills behind the player at the start of each way and when he is halfway. Exits 1 on any fault.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/guide_way.js out_dir [WxH]       (LEADS=f4,f6: only those)
const { chromium } = require('playwright');
const { skip } = require('./draw_skip');
const { logger: browserLog, watch: watchPage } = require('./browser_watch'); // (what the browser says of its GPU, in the log: issue 49)
const fs = require('fs');
const [,, out = '/tmp/guide-way', size = '1440x900'] = process.argv;
// (RUN_M for the way planned; DOG_RUN_M for him, who steps round the people waiting at a kerb and the player he passes)
// (JOINT: what is drawn under him is the top within 2.5 cm of his point nearest his height, as a paw rests and as the walk reads a level's
// paving across a joint, game.js h.height: one ray fell into the 2 cm joint between two levels, guide5 on main's run 841)
const FLOAT_M = 0.06, SINK_M = 0.08, JOINT = 0.025, WIDE_M = 3.2, EDGE_M = 0.8, RUN_M = 1.5, DOG_RUN_M = 2.5, MOUTH_M = 2.5;
// each frame's lead: from where the player stands when it is given to whom or where the story sends them
// (f4 is the frame as the story gives it: from where the page leaves you at its start; the others from the data)
// LEADS=a,b: only the legs whose names begin so; LEADS_NOT=a,b: none of those (tools/check.sh plays the guide in parts,
// a runner each, the last part every leg the others do not name, so that a leg added is never left out)
const picked = n => (!process.env.LEADS || process.env.LEADS.split(',').some(k => n.startsWith(k))) && !(process.env.LEADS_NOT || '').split(',').some(k => k && n.startsWith(k));
const LEADS = [
  { name: 'f2-kerb-to-shun', from: [362.3, -988.6], to: [342.1, -978.4] },
  { name: 'f3-centergai-to-hachiko', from: [342.1, -978.4], to: [374.79, -1046.45] },
  // (the same way begun inside a knot of the crowd waiting at the kerb for the walk, as the runners met it: he stood at
  // Center-gai's mouth for 240 s turning on the spot, guide4 on train-5, December 2026. muster: game.js musterScramble)
  { name: 'f3-centergai-knot', from: [342.1, -978.4], to: [374.79, -1046.45], muster: true },
  { name: 'f6-lift-to-tanaka', from: [521.87, -1074.06], to: [378.79, -1030.7] },
  { name: 'f7-hachiko-to-kerb', from: [377.0, -1013.2], to: [359.4, -983.0] },
  // (last: it ends at Yuna, and the story starts her talk and calls him to heel)
  { name: 'f4-hachiko-to-lift', live: 3, hold: [379.7, -1014.0] }, // (a crowd's hold made at the Scramble's south-west kerb: below)
].filter(l => picked(l.name));
(async () => {
  const [w, h] = size.split('x').map(Number);
  const args = process.env.GPU === 'metal' ? ['--ignore-gpu-blocklist', '--use-angle=metal', '--enable-gpu']
    : ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args, logger: browserLog() });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: Math.min(w, h) < 500, isMobile: Math.min(w, h) < 500 });
  watchPage(p);
  const errors = [];
  p.on('pageerror', e => { errors.push(String(e)); console.log('pageerror:', String(e).slice(0, 300), (e.stack || '').split('\n').slice(1, 12).join(' | ').slice(0, 1600)); }); // (and where: a phone's lead threw from the page with no place named)
  fs.mkdirSync(out, { recursive: true });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  const lost = await require('./gl_lost').watch(p); // (a lost WebGL context said in the failure after it)
  // the street's watch (web/telemetry.js watch, as a player's page reports "guide_stuck"): his way read ten times a second of
  // the world's clock, and every time he stood while he should lead, or turned more than a whole turn on the spot, is a fault
  // of the leg it fell in (issue: the first players' telemetry had no word of it)
  await p.addInitScript(() => {
    window.__stuck = [];
    // (and the most he turned within any two seconds while staying within 3 m, all of it and its net, for the log: what a
    // spin or a twitch would be made of, short of one)
    const tr = []; window.__turn = { all: 0, net: 0, at: null };
    const wrap = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
    setInterval(() => {
      const g = window.__game, W = window.OETelemetry && window.OETelemetry.watch; if (!g || !W || !g.t) return;
      for (const f of W.step(g, g.t())) if (f.kind === 'guide_stuck') window.__stuck.push(f);
      const d = g.guideMade && g.guideMade(), t = performance.now() / 1000;
      if (!d || !d.ready || d.state === 'sit' || d.state === 'away') { tr.length = 0; return; }
      tr.push([t, d.x, d.y, d.h || 0]); while (tr.length && t - tr[0][0] > 2) tr.shift();
      let all = 0, net = 0; const e = tr[tr.length - 1];
      for (let i = tr.length - 1; i > 0 && Math.hypot(tr[i][1] - e[1], tr[i][2] - e[2]) < 3; i--) { const dh = wrap(tr[i][3] - tr[i - 1][3]); all += Math.abs(dh); net += dh; }
      if (all > window.__turn.all) window.__turn = { all, net, at: [+d.x.toFixed(1), +d.y.toFixed(1)], state: d.state };
    }, 100);
  });
  const stuckOf = () => p.evaluate(() => { const stuck = window.__stuck.splice(0), w = window.__turn; window.__turn = { all: 0, net: 0, at: null }; return { stuck, turned: w && w.at ? { deg: Math.round(w.all * 57.3), net: Math.round(w.net * 57.3), at: w.at, state: w.state } : null }; }).catch(() => ({ stuck: [], turned: null }));
  // DRAW=n: one frame in n drawn, the others run the game without their draw calls (as tools/story_play.js: on a software
  // renderer the game's clock runs at its frames' pace, and a lead of 200 m took ten minutes); stills are drawn whole
  const DRAW = +(process.env.DRAW ?? (process.env.GPU === 'metal' ? 0 : 20));
  await skip(p, DRAW); // (tools/draw_skip.js: the draws, the clears and the renders of the frames not drawn)
  // (a still is for looking at, not a check: on a software renderer a whole frame drawn mid-lead took over Playwright's
  // 30 s, and the timeout ended the run; it is given longer, and one that still fails is reported, not fatal)
  const shoot = async path => {
    try {
      if (DRAW > 1) await p.evaluate(() => new Promise(r => { window.__draw.all = true; const t = setTimeout(r, 60000); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); }));
      await p.screenshot({ path, timeout: 180000 });
    } catch (e) { console.log('still missed:', path, String(e).split('\n')[0]); }
    finally { if (DRAW > 1) await p.evaluate(() => { window.__draw.all = false; }).catch(() => {}); }
  };
  // (as a case left at frame 4 and opened again: the dog is met, and the frame's goal is the lift)
  await p.addInitScript(() => { try { localStorage.setItem('bh-story-late', JSON.stringify({ fi: 3, left: 4, prints: [0, 1, 2].map(i => ({ src: null, stamp: `frame ${i + 1}`, cap: '' })) })); } catch (e) { /* storage blocked */ } });
  // GAPS=m: every half-metre sample of his feet more than m off what is drawn, printed with the floor he stood on
  // (NEAR=x,y,r: and every sample within r m of (x, y), whatever its gap)
  if (process.env.GAPS) { await p.addInitScript(([m, near]) => { window.__gaps = m; window.__near = near; }, [+process.env.GAPS, process.env.NEAR ? process.env.NEAR.split(',').map(Number) : null]); p.on('console', m => { if (/^gap /.test(m.text())) console.log(m.text()); }); }
  // (on a phone's page the geometry the GPU has is let go of on the CPU's side, and the feet's rays at the drawn ground met
  // a mesh with no arrays: keepgeo keeps them, the picture as a phone draws it)
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0${Math.min(w, h) < 500 ? '&keepgeo=1' : ''}${process.env.QUERY || ""}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  await p.evaluate(() => document.getElementById('gt-play').click());
  const t0 = Date.now();
  let live = null;
  while (Date.now() - t0 < 1200000) {
    const s = await p.evaluate(() => { const st = window.__game.story.state, d = document.getElementById('gd'), pl = window.__game.player; return { dog: !!(st.dog && st.dog.ready), target: st.target, via: st.via, beat: st.beat, fi: st.fi, dlg: d && !d.hidden, at: [pl.x, pl.y, pl.z], ready: window.__game.ways.ready && (!window.__game.hero || !window.__game.hero() || window.__game.hero().levels.every(L => L.state === 'ready' || L.state === 'idle')) }; });
    // (a case opened again at frame 4 has not met him in this sitting: he is made and met as the story's hint makes him)
    if (!s.dog && s.target && s.ready && s.beat === 'meet') await p.evaluate(() => { const g = window.__game, st = g.story.state; if (st.dog) return; const d = g.makeGuide(st.ep.guide); if (d) { d.place(g.player.x + 1.2, g.player.y + 1.2, 0); d.met(); st.dog = d; } });
    if (s.dog && s.target && s.ready && s.beat === 'meet') { live = s; break; }
    if (process.env.DEBUG && Math.round((Date.now() - t0) / 500) % 40 === 0) console.log('waiting', JSON.stringify(s), await p.evaluate(() => { const st = window.__game.story.state; return JSON.stringify({ phase: st.phase, made: !!st.dog, dogReady: st.dog && st.dog.ready, dogState: st.dog && st.dog.state, ways: window.__game.ways.ready, mg: typeof window.__game.makeGuide, ch: [...document.querySelectorAll('#gd-choices button')].map(x => x.textContent) }); }));
    if (s.dlg) await p.evaluate(() => document.getElementById('gd').click());
    await p.waitForTimeout(500);
  }
  if (!live) { console.log('FAIL: frame 4 never gave its lead'); await b.close(); process.exit(1); }
  console.log('frame 4:', JSON.stringify({ fi: live.fi, at: live.at.map(v => +v.toFixed(2)), target: live.target.map(v => +v.toFixed(2)), via: live.via }));
  await p.waitForTimeout(3000);
  await shoot(`${out}/f4-start-as-given.png`);
  let fails = 0;
  // A walked line never climbs onto a raised top (route.js segOK RISE), and may step down off one: judged on the raised tops
  // the walking surface has round Hachiko Square as it is now. The planters' tops by the f4 way were the case that showed the
  // rule (a way along them, 0.13 m from their edges), and stopped being ground a walker can stand on; with no lead going near a
  // raised top, the rule's counterexample passed every lead (December 2026). So the rule is asked directly, of the tops there are
  {
    const rise = await p.evaluate(() => {
      const g = window.__game, n = g.nav, seg = g.ways && g.ways.debug && g.ways.debug.segOK, pz = g.player.z, tops = [];
      if (!seg) return { none: 'no route network to ask' };
      for (let x = 320; x <= 440 && tops.length < 40; x += 0.5) for (let y = -1100; y <= -960 && tops.length < 40; y += 0.5) {
        const lo = n.walk(x, y, pz + 0.2), hi = n.walk(x, y, pz + 1.1);
        if (!(lo.ok && hi.ok) || hi.z - lo.z < 0.45 || hi.z - lo.z > 1.2) continue;
        // (ground beside it, a metre and a half off in one of four directions, at the low floor's height)
        for (const [dx, dy] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) {
          const b = n.walk(x + dx, y + dy, lo.z + 0.3);
          if (b.ok && Math.abs(b.z - lo.z) < 0.15 && n.walk(x + dx, y + dy, hi.z + 0.3).z < hi.z - 0.4) { tops.push({ top: [x, y, hi.z], foot: [x + dx, y + dy, b.z] }); break; }
        }
      }
      if (!tops.length) return { none: 'no raised top a walker stands on within the square' };
      const up = tops.filter(t => seg(t.foot[0], t.foot[1], t.foot[2], t.top[0], t.top[1], t.top[2], 0.25));
      const down = tops.filter(t => !seg(t.top[0], t.top[1], t.top[2], t.foot[0], t.foot[1], t.foot[2], 0.25));
      return { n: tops.length, up: up.length, down: down.length, eg: (up[0] || tops[0]) };
    });
    const ok = !rise.none && !rise.up;
    if (!ok) fails++;
    console.log(ok ? 'ok  ' : 'FAIL', rise.none ? `a walked line's rise: ${rise.none}` : `a walked line climbs onto none of the ${rise.n} raised tops round Hachiko Square (${rise.up} climbed; ${rise.n - rise.down} of them stepped down off)`, JSON.stringify(rise.eg || {}));
  }
  // Frame 4 first with a player who does not follow him: they run their own way to the lift (the way on foot from where
  // they stand) from the west side of Hachiko Square's north planter, where the owner's iPhone found him walking on the
  // spot against its rail (issue 207). He never stands at an obstacle with a step asked for and not gone, never waits
  // while the player is further along the way than he is, and never holds them at his flank (tools/guide_own.js;
  // tools/guide_follow.js sweeps every side of both planters)
  // The second from Hachiko itself, where frame 3 leaves a player who plays on: their way runs 10 m south of his past the
  // station's east side, and on main he stood waiting at (504, -1075) with them 10 to 22 m further on (issue 207)
  for (const R of [
    { name: 'f4-own-line', speed: 6, from: [377.8, -1035.5], until: 90, short: 6 }, // (stopped 6 m short of Yuna: her talk begins within 3, and the leads after this one want her silent)
    { name: 'f4-own-line-hachiko', speed: 6, from: [374.79, -1046.45], until: 90, short: 6 },
    // (and the two ways the rule goes on one line: a player who starts 8 m on past him, and one who stops for 8 s and drops back)
    { name: 'f4-own-overtake', speed: 6, from: [374.79, -1046.45], start: 8, until: 90, short: 6 },
    { name: 'f4-own-drop-back', speed: 2.4, from: [374.79, -1046.45], pause: [10, 18], until: 120, short: 6 },
  ]) {
    if (!picked(R.name)) continue;
    const t0 = Date.now();
    await stuckOf();
    const r = await p.evaluate(require('./guide_own'), { R, live, STUCK_S: 2.5, STUCK_M: 0.3, TRACE: !!process.env.TRACE }).catch(e => ({ error: String(e).slice(0, 300), faults: [] }));
    const ok0 = !r.error && !r.faults.length && (r.state === 'sit' || r.left < 3.5) && Math.hypot(r.player[0] - live.target[0], r.player[1] - live.target[1]) < 9; // (and both got there: the player was not held anywhere on the way)
    const { stuck, turned } = await stuckOf();
    if (stuck.length) r.guide_stuck = stuck;
    if (turned) r.turned = turned; // (the most he turned in two seconds on the spot)
    const ok = ok0 && !stuck.length;
    if (!ok) fails++;
    console.log(ok ? 'ok  ' : 'FAIL', R.name, JSON.stringify(r), `(${Math.round((Date.now() - t0) / 1000)} s of the wall)`);
    await shoot(`${out}/${R.name}-end.png`);
  }
  for (const L of LEADS) {
    const lead = L.live ? { name: L.name, from: live.at, to: live.target, live: true, hold: process.env.HOLD === '0' ? null : L.hold || null } : L, t0 = Date.now();
    if (L.live) await p.evaluate(({ at, target }) => { const g = window.__game, st = g.story.state, pl = g.player; pl.x = at[0]; pl.y = at[1]; pl.z = at[2]; st.target = target; const d = st.dog, f = d.free(pl.x + 1.2, pl.y + 1.2, 2) || [pl.x, pl.y]; d.place(f[0], f[1], 0); d.met(); }, live);
    // (no hero level half come: a level loading is not drawn yet, and the ground under him would read as the game's own; a
    // second level, frame 5's place, comes as the way nears it)
    // (and for a way the story does not give, the player put at its start first, so that the levels waited for are the
    // ones round where it begins: waited for where the last way ended, the levels at the SKY lift's foot came as the dog set
    // off from it, and his first metres read the game's own ground under them, 7.5 cm, issue 182. Nothing loading for
    // four seconds running: a level is asked for a frame or two after the player comes near it)
    await p.evaluate(L => new Promise(ok => {
      const g = window.__game, t0 = Date.now();
      if (!L.live && L.from) { const pl = g.player, nav = g.nav; g.story.state.beat = 'check'; pl.x = L.from[0]; pl.y = L.from[1]; const fl = nav.floorAt(pl.x, pl.y, (L.from[2] ?? nav.terrain(pl.x, pl.y)) + 1); pl.z = fl ? fl.z : pl.z; }
      let calm = 0; const f = () => { calm = !g.hero || g.hero().levels.every(q => q.state !== 'loading') ? calm + 1 : 0; return calm >= 4 || Date.now() - t0 > 900000 ? ok() : setTimeout(f, 1000); }; f();
    }), L.live ? {} : L);
    let r = null;
    await stuckOf(); // (his way from here: the setting up of the leg is not his)
    const run = p.evaluate(({ L, FLOAT_M, SINK_M, JOINT, WIDE_M, EDGE_M, RUN_M, DOG_RUN_M, MOUTH_M }) => new Promise(async done => {
      // (the story held off its own beat while a way it is not on is led: passing Yuna on the way to Tanaka began her talk,
      // and the story moved on under the check; the live lead has it back)
      { const st0 = window.__game.story.state; if (!L.live) { st0.beat = 'check'; } else st0.beat = 'meet'; }
      const g = window.__game, st = g.story.state, dog = st.dog, pl = g.player, nav = g.nav, ways = g.ways, THREE = window.THREE;
      if (!L.live) {
        pl.x = L.from[0]; pl.y = L.from[1]; const f = nav.floorAt(pl.x, pl.y, (L.from[2] ?? nav.terrain(pl.x, pl.y)) + 1); pl.z = f ? f.z : pl.z;
        const sp = nav.floorAt(L.to[0], L.to[1], (L.to[2] ?? nav.terrain(L.to[0], L.to[1])) + 1);
        st.target = [L.to[0], L.to[1], (sp ? sp.z : 0) + 1.2, sp ? sp.z : 0]; // (as story.js spot() makes it)
        // (a place to walk to, as story.js aimAt gives one: the live lead's kind was left on it, someone to talk to, and the
        // mark read "Talk" with the metres to whoever the last lead ended at, issue 63)
        st.kind = 'go'; document.getElementById('g-story-mark').dataset.kind = 'go';
        const free = dog.free(pl.x + 1.5 * Math.sin(pl.h || 0), pl.y + 1.5 * Math.cos(pl.h || 0), 2) || [pl.x, pl.y];
        dog.place(free[0], free[1], 0); dog.met();
        if (L.muster && g.musterScramble) L.mustered = g.musterScramble(); // (the kerb's crowd packed round him before he sets off)
      }
      const to = st.target, HOLD = L.hold || null; let heldAt = null;
      // the way as the dog plans it from where he is, measured every metre (each stretch's own level)
      const way = ways.walk({ x: dog.x, y: dog.y, z: dog.z }, { x: to[0], y: to[1], z: to[3] });
      const wayBad = [], mouths = [], nearMouth = (x, y) => mouths.some(q => Math.hypot(q[0] - x, q[1] - y) < MOUTH_M);
      if (way) {
        const P = way.pts; let run = 0, len = 0;
        // (where it is out on a crossing, first: the kerbs it steps over going on and coming off)
        for (let i = 1; i < P.length; i++) { if (P[i][3]) continue; const [ax, ay, az] = P[i - 1], [bx, by, bz] = P[i], d = Math.hypot(bx - ax, by - ay), m = Math.max(1, Math.round(d * 2)), nx = -(by - ay) / (d || 1), ny = (bx - ax) / (d || 1); for (let k = 0; k <= m; k++) { const x = ax + (bx - ax) * k / m, y = ay + (by - ay) * k / m; if (ways.crossing(x, y, az + (bz - az) * k / m, nx, ny)) mouths.push([x, y]); } }
        for (let i = 1; i < P.length; i++) {
          if (P[i][3]) continue;
          const [ax, ay, az] = P[i - 1], [bx, by, bz] = P[i], d = Math.hypot(bx - ax, by - ay), m = Math.max(1, Math.round(d));
          const nx = -(by - ay) / (d || 1), ny = (bx - ax) / (d || 1);
          for (let k = 0; k < m; k++) {
            const t = k / m, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t; len += d / m;
            if (len < 4 || way.len - len < 4 || nearMouth(x, y)) { run = 0; continue; } // (its ends are where the player and the goal are)
            const [l, rr] = ways.room(x, y, z, nx, ny);
            if (l + rr > WIDE_M && Math.min(l, rr) < EDGE_M) { run += d / m; if (run > RUN_M && wayBad.length < 12) wayBad.push([+x.toFixed(1), +y.toFixed(1), +l.toFixed(2), +rr.toFixed(2)]); } else run = 0;
          }
        }
      }
      // The signs, as they come back when the player is lost (story.js LOST_S): the view turned four ways from where the
      // lead begins, and each time the mark is read. What it points at (story.state.wayAim, or the goal itself where the
      // way runs straight to it) must be on the way (within 1.5 m of ways.walk's line), reachable from the player in a
      // straight line, and its metres the way's (within a tenth and 5 m), never the crow's across a block
      async function signs() {
        // (the way as the mark works it out: from where the player stands)
        const own = ways.walk({ x: pl.x, y: pl.y, z: pl.z }, { x: to[0], y: to[1], z: to[3] }), faults = [], P = own ? own.pts : null;
        if (!P) return ['no way'];
        st.lost = true; st.guided = false;
        // (the mark's own way is worked out by the page from where the player stands when it first asks, which is a step
        // from here once the dog and the crowd have made room; where two ways are as short as each other (round Center
        // Gai's mouth by QFRONT's forecourt, or along its kerb: issue 196) a step chooses between them. So the aim is held
        // to the way from here as it was, or to the way from where the player stands when the mark is read)
        let P2 = null;
        const offWay = (x, y) => Math.min(onWay(x, y), P2 ? onWayOf(P2, x, y) : Infinity);
        const onWayOf = (Q, x, y) => { let b = Infinity; for (let i = 1; i < Q.length; i++) { const [ax, ay] = Q[i - 1], [bx, by] = Q[i], ux = bx - ax, uy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1e-9))); b = Math.min(b, Math.hypot(ax + ux * k - x, ay + uy * k - y)); } return b; };
        const onWay = (x, y) => { let b = Infinity; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], ux = bx - ax, uy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1e-9))); b = Math.min(b, Math.hypot(ax + ux * k - x, ay + uy * k - y)); } return b; };
        const straight = (x, y) => { const d = Math.hypot(x - pl.x, y - pl.y), m = Math.ceil(d / 0.5); let z = pl.z; for (let i = 1; i < m; i++) { const w = nav.walk(pl.x + (x - pl.x) * i / m, pl.y + (y - pl.y) * i / m, z + 0.3, true); if (!w.ok) return false; z = w.z; } return true; };
        const plen = own.len;
        for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
          if (g.cam) g.cam.yaw = (pl.h || 0) + yaw;
          st.lost = true; await new Promise(r => setTimeout(r, 1200)); // (the lens comes round, and the story's tick marks it)
          // (and the game has drawn at least one whole frame since: on a software renderer one frame can take longer than the
          // wait, and the mark read was still the last lead's, issue 63)
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          const mk = document.getElementById('g-story-mark'), txt = mk.querySelector('b').textContent, a = st.wayAim || st.target;
          const m = /([0-9]+) m/.exec(txt), metres = m ? +m[1] : null;
          const f = [];
          if (!mk.classList.contains('on')) f.push('no mark');
          { const now = ways.walk({ x: pl.x, y: pl.y, z: pl.z }, { x: to[0], y: to[1], z: to[3] }); P2 = now ? now.pts : null; }
          if (st.wayAim && offWay(a[0], a[1]) > 2) f.push(`aim ${offWay(a[0], a[1]).toFixed(1)} m off the way (aim ${a[0].toFixed(1)}, ${a[1].toFixed(1)} from ${pl.x.toFixed(1)}, ${pl.y.toFixed(1)}; the way ${P.slice(0, 6).map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' / ')})`);
          if (!straight(a[0], a[1])) f.push('aim not reachable straight');
          if (metres != null && Math.abs(metres - plen) > Math.max(5, plen * 0.1)) f.push(`says ${metres} m, the way is ${plen.toFixed(0)} m`);
          if (f.length) faults.push(`${(yaw * 180 / Math.PI).toFixed(0)}: ${f.join(', ')} [${txt}]`);
        }
        st.lost = false; st.idle = 0; st.best = Infinity; if (g.cam) g.cam.yaw = pl.h || 0;
        return faults;
      }
      // what is drawn under his feet: the solid surfaces of the scene, by a ray down from his knee
      const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
      const solidMesh = m => {
        if (!m.isMesh || !m.visible) return false;
        for (let q = m; q; q = q.parent) { if (q === dog.root || q.visible === false) return false; }
        const mt = Array.isArray(m.material) ? m.material[0] : m.material;
        return !(mt && (mt.transparent && mt.opacity < 0.95 || mt.depthWrite === false || mt.visible === false));
      };
      // (each mesh's box in the scene once, and a ray tried only on those over him: the whole world's meshes, every quarter
      // second, held the page for seconds a time)
      // (and listed again when a hero level comes or goes on the way: a level fetched as the dog nears it, SKY's hall and its
      // forecourt on the way from Hachiko, was not in a list made at the start, and what he stood on read as the game's ground)
      let meshes = [], heroSeen = '';
      const listMeshes = () => { meshes = []; (g.world || g.scene).traverse(m => { if (m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && m.geometry && m.geometry.attributes.position) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); m.updateMatrixWorld(); meshes.push({ m, b: m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld) }); } }); };
      const heroKey = () => (g.hero && g.hero() ? g.hero().state().map(q => q.id + q.state + q.shown).join() : '');
      listMeshes(); heroSeen = heroKey();
      let lastHit = '';
      // (a mesh of many triangles with no hierarchy of its own, the far land's 127,000, was tried triangle by triangle by
      // every ray: two thirds of the rays' time and a sixth of a leg's on 9 December 2026. Each is given one here, beside
      // it: built indirect, so the page's own index is left as it was, and asked along the same ray within the same reach)
      const bvhs = new Map(), inv = new THREE.Matrix4(), lray = new THREE.Ray();
      const hits = m => {
        const geo = m.geometry, n = geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
        if (m.isBatchedMesh || geo.boundsTree || n < 2000 || !THREE.MeshBVH || m.raycast !== THREE.Mesh.prototype.raycast) return ray.intersectObject(m, false);
        let bvh = bvhs.get(geo); if (!bvh) { bvh = new THREE.MeshBVH(geo, { indirect: true }); bvhs.set(geo, bvh); }
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        inv.copy(m.matrixWorld).invert(); lray.copy(ray.ray).applyMatrix4(inv);
        return bvh.raycast(lray, m.material).map(h => { h.point.applyMatrix4(m.matrixWorld); h.distance = h.point.distanceTo(ray.ray.origin); h.object = m; return h; }).filter(h => h.distance >= ray.near && h.distance <= ray.far);
      };
      const surface = (x, y, z) => {
        { const k = heroKey(); if (k !== heroSeen) { heroSeen = k; listMeshes(); } }
        o.set(x, z + 0.9, -y); ray.set(o, down); ray.far = 4;
        const over = meshes.filter(q => x + JOINT >= q.b.min.x && x - JOINT <= q.b.max.x && -y + JOINT >= q.b.min.z && -y - JOINT <= q.b.max.z && q.b.min.y <= z + 0.9 && q.b.max.y >= z - 3.1).map(q => q.m);
        // (and the hero levels' own meshes as they are now, whatever came or went since the list: they are small)
        const H = g.hero && g.hero(), hm = [];
        if (H && H.group) H.group.traverse(m => { if (m.isMesh && !over.includes(m)) hm.push(m); });
        // (the top drawn within a joint's width of the point, JOINT, nearest his height: what a paw rests on, as the walk reads a level's
        // paving (game.js h.height, issue 190). One ray at the point fell into the 2 cm joint where Miyamasu's asphalt meets
        // SKY's forecourt, onto the game's ground 6 cm under them, and the guide read as on the air: guide5 on main's run 841)
        const all = over.concat(hm);
        let best = null;
        for (const [ox, oy] of [[0, 0]].concat([...Array(8)].map((_, k) => [JOINT * Math.cos(k * Math.PI / 4), JOINT * Math.sin(k * Math.PI / 4)]))) { // (at it, and eight ways round)
          o.set(x + ox, z + 0.9, -(y + oy)); ray.set(o, down);
          for (const h of all.flatMap(hits)) if (solidMesh(h.object) && (!best || Math.abs(h.point.y - z) < Math.abs(best.point.y - z))) best = h; // (every top down the ray: a plank's end under a wall's foot is under the foot's top)
        }
        lastHit = best ? best.object.name || best.object.parent && best.object.parent.name || '?' : ''; // (which mesh: on a float, what the ray met, issue 257)
        return best ? best.point.y : null; // (the scene's y is the map's height: game.js W)
      };
      const arrows = await signs();
      dog.lead([to[0], to[1]], 2.2);
      const bad = [], side = [], still = []; let stuck = null, surfMs = 0, surfN = 0, frames = 0, wall0 = performance.now(), t = 0, run = 0, lastX = dog.x, lastY = dog.y, trail = [[dog.x, dog.y]], maxGap = 0, minGap = 0, was = performance.now();
      // a game frame at a time (the page's own: on a software renderer a frame is slow, and the dog moves a frame's step)
      const step = now => {
        const dt = Math.min(0.05, Math.max(0, (now - was) / 1000)); was = now; t += dt;
        // the player keeps to the dog's own trail, 2.5 m behind him, at a walker's pace
        if (Math.hypot(dog.x - trail[trail.length - 1][0], dog.y - trail[trail.length - 1][1]) > 0.4) trail.push([dog.x, dog.y]);
        let left = 0, k = trail.length - 1; for (; k > 0; k--) { left += Math.hypot(trail[k][0] - trail[k - 1][0], trail[k][1] - trail[k - 1][1]); if (left > 2.5) break; }
        const aim = trail[Math.max(0, k)], dx = aim[0] - pl.x, dy = aim[1] - pl.y, d = Math.hypot(dx, dy);
        pl.pressT = 0; // (a follower presses on after him all the way: held 2.5 m behind a guide who waits, it is held, as at a kerb)
        if (d > 0.3 && pl.mode === 'foot') { const s = Math.min(2.4 * dt, d) / d, m = nav.slide(pl.x, pl.y, pl.z, dx * s, dy * s), wk = nav.walk(m.x, m.y, pl.z + 0.3, true); if (wk.ok) { pl.x = m.x; pl.y = m.y; pl.z = wk.z; } pl.h = Math.atan2(dx, dy); pl.speed = 2.4; if (g.cam) g.cam.yaw = pl.h; } else pl.speed = 0;
        // every half metre he goes: his feet against what is drawn, and his room either side
        const mv = Math.hypot(dog.x - lastX, dog.y - lastY);
        if (mv > 0.5 && pl.mode === 'foot') {
          const ts0 = performance.now(), sz = surface(dog.x, dog.y, dog.z); surfMs += performance.now() - ts0; surfN++; const gap = sz == null ? null : dog.z - sz;
          if (gap != null) { maxGap = Math.max(maxGap, gap); minGap = Math.min(minGap, gap); }
          if (window.__gaps != null && gap != null && (Math.abs(gap) > window.__gaps || (window.__near && Math.hypot(dog.x - window.__near[0], dog.y - window.__near[1]) < window.__near[2]))) { const f = nav.floorAt(dog.x, dog.y, dog.z + 0.5) || {}; console.log(`gap ${gap.toFixed(3)} at ${dog.x.toFixed(2)},${dog.y.toFixed(2)} dog z ${dog.z.toFixed(3)} drawn ${sz.toFixed(3)} floor ${f.kind} ${f.z != null ? f.z.toFixed(3) : ''} terrain ${nav.terrain(dog.x, dog.y).toFixed(3)} lifts ${JSON.stringify((g.G.hero || []).filter(h => h.lift && h.at && Math.hypot(dog.x - h.at[0], dog.y - h.at[1]) < h.r).map(h => [h.id, h.lift, !!h.shown, h.cover ? h.cover(dog.x, dog.y) : 'no cover', h.floor && h.height ? h.height(dog.x, dog.y) : null]))}`); }
          if (gap == null || gap > FLOAT_M || gap < -SINK_M) bad.push([+dog.x.toFixed(2), +dog.y.toFixed(2), +dog.z.toFixed(2), gap == null ? 'nothing drawn' : +gap.toFixed(3), (nav.floorAt(dog.x, dog.y, dog.z + 0.5) || {}).kind, g.hero ? g.hero().state().filter(h => h.state !== 'idle').map(h => `${h.id} ${h.state}${h.shown ? ' shown' : ''}`).join(', ') : '', lastHit, g.hero ? g.hero().levels.filter(L => L.root).map(L => `${L.h.id} ${L.root.visible ? 'visible' : 'hidden'}`).join(', ') : '']);
          const nx = -(dog.y - lastY) / mv, ny = (dog.x - lastX) / mv, [l, rr] = ways.room(dog.x, dog.y, dog.z, nx, ny);
          if (ways.crossing(dog.x, dog.y, dog.z, nx, ny)) mouths.push([dog.x, dog.y]);
          if (nearMouth(dog.x, dog.y)) run = 0;
          else if (l + rr > WIDE_M && Math.min(l, rr) < EDGE_M) { run += mv; if (run > DOG_RUN_M && side.length < 12) side.push([+dog.x.toFixed(1), +dog.y.toFixed(1), +l.toFixed(2), +rr.toFixed(2)]); } else run = 0;
          lastX = dog.x; lastY = dog.y;
        } else if (mv > 0.5) { lastX = dog.x; lastY = dog.y; }
        // (a crowd's hold at the Scramble's south-west kerb, made every run: the runners' crowd held him there now and then,
        // and the way planned again from there was the 227 m one, a U-turn by a wall and a run along it, "edge", twice,
        // on the runners only, December 2026. HOLD=0: as the crowd happens to fall)
        // (and after it his first 4 m never take him further from where he leads you than 1 m: a way planned again from where he
        // stands goes on from there, never back past him. Not how far he turns: held while he sidestepped round the crowd he
        // faced 19 degrees with the lift's way due south, and his turn onto it, 111 degrees and more, was right; a limit on the
        // turn failed one run in three on the runners, December 2026. heldOff, the turn, is still said)
        if (heldAt && heldAt.went < 4) { const d0 = Math.hypot(dog.x - heldAt.lx, dog.y - heldAt.ly); heldAt.went += d0; heldAt.lx = dog.x; heldAt.ly = dog.y; const off = Math.abs(((dog.h - heldAt.h0) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * 180 / Math.PI; if (off > heldAt.off) heldAt.off = +off.toFixed(0);  if (heldAt.went >= 4 && heldAt.gain == null) heldAt.gain = +(heldAt.d0 - Math.hypot(to[0] - dog.x, to[1] - dog.y)).toFixed(1); }
        if (L.live && HOLD && !heldAt && Math.hypot(dog.x - HOLD[0], dog.y - HOLD[1]) < 5 && dog.heldUp) { heldAt = [+dog.x.toFixed(2), +dog.y.toFixed(2), +(dog.h * 180 / Math.PI).toFixed(0)]; Object.assign(heldAt, { h0: dog.h, lx: dog.x, ly: dog.y, went: 0, off: 0, gain: null }); heldAt.d0 = Math.hypot(to[0] - dog.x, to[1] - dog.y); dog.heldUp(); const W = dog.way || []; heldAt.push(W.slice(0, 6).map(q => q.map(v => +v.toFixed(1))), +W.reduce((L, q, i) => L + (i ? Math.hypot(q[0] - W[i - 1][0], q[1] - W[i - 1][1]) : Math.hypot(q[0] - dog.x, q[1] - dog.y)), 0).toFixed(1)); }
        frames++;
        // (where the two stand and why he waits, said every five seconds he has gone nowhere: a lead that ends at 240 s says where, not why)
        if (!stuck || Math.hypot(dog.x - stuck.x, dog.y - stuck.y) > 1) stuck = { x: dog.x, y: dog.y, t };
        else if (t - stuck.t > 5) { stuck.t = t; if (still.length < 6) still.push({ t: +t.toFixed(1), dog: [+dog.x.toFixed(2), +dog.y.toFixed(2)], player: [+pl.x.toFixed(2), +pl.y.toFixed(2)], state: dog.state, behind: dog.behind, jammed: dog.jammed, waits: dog.waits, near: ((g.crowd && g.crowd.P) || []).filter(q => (q.line >= 0 || q.pz) && Math.hypot(q.x - dog.x, q.y - dog.y) < 1.5).length }); }
        if (dog.state === 'sit' || t > 240) return done({ mustered: L.mustered, heldAt, heldOff: heldAt ? heldAt.off : null, heldGain: heldAt ? heldAt.gain : null, surf_ms: Math.round(surfMs), surfN, frames, wall_s: Math.round((performance.now() - wall0) / 1000), t: +t.toFixed(1), state: dog.state, at: [+dog.x.toFixed(2), +dog.y.toFixed(2), +dog.z.toFixed(2)], player: [+pl.x.toFixed(2), +pl.y.toFixed(2), +pl.z.toFixed(2)], gapToPlayer: +Math.hypot(dog.x - pl.x, dog.y - pl.y).toFixed(2), speed: +(dog.speed || 0).toFixed(2), hasWay: !!dog.way, wayAt: dog.wayAt, // (where the player stood: a guide that leads waits, turned to them, for a player held back; the runner's f3 stood 240 s at its start, unrecorded, train-5)
           left: +Math.hypot(dog.x - to[0], dog.y - to[1]).toFixed(2), wayLen: way ? +way.len.toFixed(1) : null, maxGap: +maxGap.toFixed(3), minGap: +minGap.toFixed(3), float: bad.slice(0, 8), nfloat: bad.length, edge: side, wayEdge: wayBad, arrows, still });
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }), { L: lead, FLOAT_M, SINK_M, JOINT, WIDE_M, EDGE_M, RUN_M, DOG_RUN_M, MOUTH_M }).then(v => { r = v; }, e => { r = { error: String(e).slice(0, 300) }; });
    // stills behind the player as he leads: soon after he sets off, and further on
    const w0 = Date.now(); let shot = 0;
    while (!r) {
      await p.waitForTimeout(1000);
      const s = (Date.now() - w0) / 1000;
      if ((shot === 0 && s > 15) || (shot === 1 && s > 45)) await shoot(`${out}/${lead.name}-${++shot}.png`);
    }
    await run;
    const { stuck, turned } = await stuckOf();
    if (stuck.length) r.guide_stuck = stuck;
    if (turned) r.turned = turned;
    const ok = !r.error && !r.nfloat && !r.edge.length && !r.wayEdge.length && !r.arrows.length && r.state === 'sit' && !stuck.length && !(r.heldGain != null && r.heldGain < -1); // (heldGain: after the crowd's hold, the f4 lead, his first 4 m never take him away from where he leads)
    if (!ok) fails++;
    if (r.heldOff != null) require('./measure').measure(`${lead.name}.heldOff`, r.heldOff, 110, 'max');
    console.log(ok ? 'ok  ' : 'FAIL', (ok ? '' : lost.tag()) + lead.name, JSON.stringify(r), `(${Math.round((Date.now() - t0) / 1000)} s of the wall)`);
    await shoot(`${out}/${lead.name}-end.png`);
  }
  console.log(`page errors: ${errors.length}`);
  await b.close();
  process.exit(fails || errors.length ? 1 : 0);
})();
