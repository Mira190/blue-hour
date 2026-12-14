// The Scramble's green as a set piece, played in the story's first frame (greenset.js; docs/STORY.md "The Scramble's
// green as a set piece"): the episode from the title to the office's call at the kerb, then the Scramble's walk asked for as
// standing at its kerb asks for it (junctions.js urgeWalk, as pilot.js calls it for you there): the cross traffic's turn
// ended by the controller after its least, and the amber, the all red held till the box is clear, and the walk played as
// they come (a walk forced at once had people still out on the
// stripes in the held breath's still, which play never shows: the coordinator's review). Stills of the held
// breath, the green, the ride and the chase view given back, and every frame's camera recorded. Fails unless:
//   - the held breath comes as the change to the walk begins, the goal line stepped back (under 0.7 of its light, and over 0.4: legible);
//   - the green comes, and with you standing at the kerb the ride follows: a long lens (under 32 degrees on its narrower side);
//   - the ride gives the chase view back without a cut: no frame's step more than CUT of the camera's whole way back;
//   - the goal line is back (over 0.9) once the ride is over;
//   - and a second walk in the same frame is not staged again.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/green_play.js out_dir [WxH]          (390x844: a phone, by touch)  TIER=low
const { chromium } = require('playwright');
const fs = require('fs');
const { skip, whole } = require('./draw_skip');
const [,, out = '/tmp/green-play', size = '1440x900'] = process.argv;
const CUT = 0.3; // (a cut covers the whole of the camera's way back in one frame: no frame more than this share of it)
(async () => {
  const [w, h] = size.split("x").map(Number), phone = Math.min(w, h) < 500;
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const errors = [], fail = m => { errors.push(m); console.log('FAIL', m); };
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 200)}`));
  fs.mkdirSync(out, { recursive: true });
  // (one frame in DRAW drawn, the others run without their draws, tools/draw_skip.js: drawn whole, a frame of the
  // street in software takes seconds, and a cycle of the Scramble played for its walk took more than an hour of the wall)
  await skip(p, +(process.env.DRAW || 20));
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&preface=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  await p.evaluate(() => document.getElementById('gt-play').click());
  await p.waitForFunction(() => !['idle', 'dressed'].includes(window.__game.story.state.phase), null, { timeout: 900000, polling: 500 });
  // (the order in the hand put away, as a player does; then the office's call, hands-free at the kerb)
  for (let i = 0; i < 40 && await p.evaluate(() => window.__game.story.state.beat === 'order'); i++) { await p.waitForTimeout(1500); if (phone) await p.touchscreen.tap(w / 2, h * 0.83); else await p.keyboard.press('KeyE'); }
  await p.waitForFunction(() => window.__game.story.state.beat === 'job', null, { timeout: 600000, polling: 500 });
  const snap = name => whole(p, () => p.screenshot({ path: `${out}/${name}.png` })).catch(() => console.log(`(no still ${name})`));
  // every frame: the set piece's state and the camera, from the game's own frames
  await p.evaluate(() => {
    const g = window.__game; window.__gp = [];
    window.__goalLit = () => { const c = getComputedStyle(document.getElementById('g-story-goal')), m = /opacity\(([\d.]+)\)/.exec(c.filter); return +c.opacity * (m ? +m[1] : 1); };
    const lit = window.__goalLit;
    const rec = () => { const c = g.camera; window.__gp.push({ s: g.greenSet.state, x: c.position.x, y: c.position.y, z: c.position.z, fov: c.fov, goal: lit() }); if (window.__gp.length > 20000) window.__gp.shift(); requestAnimationFrame(rec); };
    requestAnimationFrame(rec);
  });
  const S = () => p.evaluate(() => ({ s: window.__game.greenSet.state, log: window.__game.greenSet.log.map(e => e.what + (e.why ? `: ${e.why}` : '')) }));
  // (the walk asked for as you ask for it standing at the Scramble's kerb, pilot.js: the button pressed, each look; nothing
  // else is touched, and the crowd at the kerbs is the one play gathered. Its clock sought, a traffic turn's green did not
  // end: its end is the queues' wait on the game's clock, not its own)
  const seek = () => p.evaluate(() => { const g = window.__game, j = g.scramble(); if (!j) return null; g.junctions.urgeWalk(j.arms[0]); return `${j.ph}${j.st}${j.nxt}`; });
  // (why the set piece is not staged, as greenset.js tick asks: the story's frame, you on foot, nothing held, how near)
  const why = () => p.evaluate(() => { const g = window.__game, s = g.story && g.story.state, P = g.player, j = g.scramble(); return `phase ${s && s.phase}, frame ${s && s.fr ? s.fr.id : 'none'}, beat ${s && s.beat}, ${P.mode}, ${Math.round(Math.hypot(P.x - j.x, P.y - j.y))} m from its middle, set piece ${g.greenSet.state}, its log ${g.greenSet.log.map(e => e.what).join('/') || 'empty'}`; });
  const seekWalk = async (until, ms) => { const t0 = Date.now(); for (let i = 0; i < 20000 && Date.now() - t0 < ms; i++) { if (await until()) return true; const at = await seek(); if (at == null) return false; if (i % 60 === 59) console.log(`  (seeking: the Scramble ${at}; ${await why()})`); await p.waitForTimeout(300); } return false; };
  if ((await seek()) == null) { fail('no Scramble found'); await b.close(); process.exit(1); }
  const until = async (f, ms, what) => { const t0 = Date.now(); for (;;) { const q = await S(); if (f(q)) return q; if (Date.now() - t0 > ms) { fail(`waited ${ms / 1000} s for ${what}: ${JSON.stringify(q)}`); return null; } await p.waitForTimeout(150); } };
  await seekWalk(async () => (await S()).s === 'breath', 900000);
  let q = await until(q => q.s === 'breath', 60000, 'the held breath');
  if (q) { await p.waitForTimeout(phone ? 3000 : 2500); await snap('1-breath'); const o = await p.evaluate(() => window.__goalLit()); console.log(`the held breath: the goal at ${o.toFixed(2)}`); if (o < 0.4) fail(`in the held breath the goal line is at ${o.toFixed(2)}: too faint to read`); if (!(o < 0.7)) fail(`in the held breath the goal line stands at ${o.toFixed(2)}, not stepped back`); }
  q = await until(q => q.log.some(l => l === 'green'), 900000, 'the green');
  if (q) { await snap('2-green'); console.log(`the green: ${q.log.join(' · ')}`); }
  q = await until(q => q.s === 'ride' || q.log.some(l => l.startsWith('no ride')), 120000, 'the ride');
  if (q && q.s === 'ride') {
    // (its middle: the front row's first steps in the lens's view, the wave arriving, not a crowd standing for it)
    await p.waitForFunction(() => window.__game.greenSet.rideT > 1.75 || window.__game.greenSet.state !== 'ride', null, { timeout: 900000, polling: 100 }); // (the ride's middle: begun on the green, 1.75 s after it)
    const M = await p.evaluate(() => { const g = window.__game, c = g.camera, C = g.crowd, v = new THREE.Vector3(); let seen = 0, moving = 0; c.updateMatrixWorld();
      for (let i = 0, m = Math.min(C.active, C.P.length); i < m; i++) { const q = C.P[i]; if (!q || q.line < 0 && !q.pz) continue; v.set(q.x, (q.z || 0) + 1.2, -q.y); if (v.distanceTo(c.position) > 30) continue; v.project(c); if (v.z > 1 || Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.95) continue; seen++; if (Math.hypot(q.vx || 0, q.vy || 0) > 0.4) moving++; }
      return { seen, moving, t: g.greenSet.rideT }; });
    console.log(`the ride's middle (${M.t.toFixed(2)} s after the green): ${M.moving} of the ${M.seen} in its view walking`);
    if (M.seen >= 4 && M.moving / M.seen < 0.25) fail(`at the ride's middle ${M.moving} of the ${M.seen} in its view are walking: the wave has not reached it`);
    const f = await p.evaluate(() => { const c = window.__game.camera; return [c.fov, 2 * Math.atan(Math.tan(c.fov * Math.PI / 360) * c.aspect) * 180 / Math.PI]; }); console.log(`the ride: a lens of ${f[0].toFixed(1)} degrees high, ${f[1].toFixed(1)} across`);
    // (its still later in the ride, the wave across the stripes: at its middle only the front row had stepped off, and the
    // still read as the green's own frame again, the coordinator's review of the sheet)
    await p.waitForFunction(() => window.__game.greenSet.rideT > 2.8 || window.__game.greenSet.state !== 'ride', null, { timeout: 900000, polling: 100 });
    const rideAt = await p.evaluate(() => window.__game.greenSet.state === 'ride' ? window.__game.greenSet.rideT : -1);
    if (rideAt < 0) fail('the ride was over before its still'); else console.log(`the ride's still: ${rideAt.toFixed(2)} s after the green`);
    await snap('3-ride');
    if (!(Math.min(f[0], f[1]) < 32)) fail(`the ride's lens is ${f[0].toFixed(1)} by ${f[1].toFixed(1)} degrees, not a long one`);
  } else if (q) fail(`no ride, standing at the kerb: ${q.log.join(' · ')}`);
  q = await until(q => q.s !== 'ride', 600000, 'the chase view given back');
  await p.waitForFunction(() => { const a = window.__gp; let n = 0; for (let i = a.length - 1; i >= 0 && a[i].s !== 'ride'; i--) n++; return n >= 40; }, null, { timeout: 600000, polling: 500 }); await snap('4-back'); // (40 frames on: the blend over)
  // the frames after the ride: the camera's largest step from one frame to the next
  const R = await p.evaluate(() => { const a = window.__gp; let i = a.length - 1; while (i > 0 && a[i].s !== 'ride') i--; const after = a.slice(i + 1); let jump = 0, at = -1; for (let k = 0; k < after.length; k++) { const b = k ? after[k - 1] : a[i]; const d = Math.hypot(after[k].x - b.x, after[k].y - b.y, after[k].z - b.z); if (d > jump) { jump = d; at = k; } } const e = after[after.length - 1] || a[i], way = Math.hypot(e.x - a[i].x, e.y - a[i].y, e.z - a[i].z); return { n: after.length, jump, at, way, goal: after.length ? after[after.length - 1].goal : -1, rides: a.filter(e => e.s === 'ride').length }; });
  console.log(`given back: ${R.n} frames after the ride's ${R.rides}, the largest step ${R.jump.toFixed(2)} m (frame ${R.at}) of a way back of ${R.way.toFixed(1)} m; the goal at ${R.goal.toFixed(2)}`);
  if (R.jump > CUT * R.way && R.jump > 1) fail(`the chase view came back by a cut: the camera stepped ${R.jump.toFixed(2)} m of ${R.way.toFixed(1)} in one frame`);
  if (!(R.goal > 0.9)) fail(`after the ride the goal line stands at ${R.goal.toFixed(2)}`);
  // once a frame: the next walk is the street's
  const before = (await S()).log.filter(l => l === 'breath').length;
  await p.waitForFunction(() => { const j = window.__game.scramble(); return !(j.ph === 3 && j.st === 'g'); }, null, { timeout: 900000, polling: 500 }); // (this walk over)
  await seekWalk(() => p.evaluate(() => { const j = window.__game.scramble(); return j.ph === 3 && j.st === 'g'; }), 900000); await p.waitForTimeout(1500);
  const again = (await S()).log.filter(l => l === 'breath').length;
  if (again !== before) fail('a second walk in the same frame was staged again'); else console.log('once a frame: the next walk not staged');
  console.log(`${errors.length ? 'FAIL' : 'ok'}: ${errors.length} failures`);
  await b.close();
  process.exit(errors.length ? 1 : 0);
})();
