// What walkers are doing where they go into each other or into a post, at one place: the player stood there (on the
// footway, or held in the carriageway, as tools/street_watch.js stands them), the world run a frame at a time, and every
// walker within R m of AT whose middle comes within 0.3 m of another's or a body's radius into a post (a trunk, a lamp, a
// pole) written down with its state: line, s, side, lat, speed, held time, ghost, detour. Issue 277.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/crowd_clip_probe.js [seconds=60]     (AT=x,y where to look (391,-946); STAND=x,y where the player
//                                                                stands (384.1,-971.6); R=m (8))
'use strict';
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const SECS = +(process.argv[2] || 60);
const AT = (process.env.AT || '391,-946').split(',').map(Number), STAND = (process.env.STAND || '384.1,-971.6').split(',').map(Number), R = +(process.env.R || 8);

(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000, polling: 500 });
  await p.evaluate(() => window.__game.lateReady && window.__game.lateReady());
  await startPlay(p);
  await p.waitForTimeout(2000);
  const r = await p.evaluate(([AT, STAND, R, SECS]) => {
    const g = window.__game, P = g.player, C = g.crowd, nav = g.nav, z = nav.terrain(STAND[0], STAND[1]);
    Object.assign(P, { x: STAND[0], y: STAND[1], z, speed: 0, vz: 0, ground: true });
    const posts = []; if (g.posts && g.posts.near) g.posts.near(AT[0], AT[1], R + 2, q => posts.push(q)); // (streets.js posts: near calls back)
    const st = q => ({ line: q.line, s: +(+q.s || 0).toFixed(2), dir: q.dir, side: +(+q.side || 0).toFixed(2), lat: +(+q.lat || 0).toFixed(2), v: +(+q.v || 0).toFixed(2), state: q.state, mgT: +(+q.mgT || 0).toFixed(1), ghost: +(+q.ghost || 0).toFixed(1), det: +(+q.detourT || 0).toFixed(1), pause: +(+q.pause || 0).toFixed(1), x: +q.x.toFixed(2), y: +q.y.toFixed(2), inPic: q.inPic, goal: q.reg && q.reg.goal ? [+q.reg.goal.x.toFixed(2), +q.reg.goal.y.toFixed(2)] : null, there: q.reg ? !!q.reg.there : null, yield: +(+q.yield || 0).toFixed(1) });
    const pairs = new Map(), inPost = new Map(), out = [];
    for (let k = 0; k < SECS * 30; k++) {
      g.frame(1 / 30);
      Object.assign(P, { x: STAND[0], y: STAND[1], speed: 0 });
      const A = [];
      for (let i = 0; i < C.active; i++) { const q = C.P[i]; if ((q.line >= 0 || q.pz) && q.state !== 'sit' && !q.seat && Math.hypot(q.x - AT[0], q.y - AT[1]) < R) A.push([i, q]); }
      for (let a = 0; a < A.length; a++) for (let c = a + 1; c < A.length; c++) {
        const [i, q] = A[a], [j, o] = A[c];
        if (q.mates && q.mates.includes && q.mates.includes(o)) continue;
        if (Math.hypot(q.x - o.x, q.y - o.y) < 0.3) { const key = i + '-' + j, n = (pairs.get(key) || 0) + 1; pairs.set(key, n); if (n === 1 || n % 90 === 0) out.push({ t: +(k / 30).toFixed(1), pair: key, n, d: +Math.hypot(q.x - o.x, q.y - o.y).toFixed(2), a: st(q), b: st(o) }); }
      }
      for (const [i, q] of A) for (const ps of posts) {
        const d = Math.hypot(q.x - ps.x, q.y - ps.y) - (ps.r || 0.15);
        if (d < 0.15) { const key = i + '@' + ps.kind, n = (inPost.get(key) || 0) + 1; inPost.set(key, n); if (n === 1 || n % 90 === 0) out.push({ t: +(k / 30).toFixed(1), post: ps.kind, at: [+ps.x.toFixed(2), +ps.y.toFixed(2), +(ps.r || 0).toFixed(2)], n, d: +d.toFixed(2), w: st(q) }); }
      }
    }
    return { posts: posts.map(q => [q.kind, +q.x.toFixed(2), +q.y.toFixed(2), +(q.r || 0).toFixed(2)]), pairs: [...pairs].sort((a, b) => b[1] - a[1]).slice(0, 8), inPost: [...inPost].sort((a, b) => b[1] - a[1]).slice(0, 8), out: out.slice(0, 60) };
  }, [AT, STAND, R, SECS]);
  console.log('posts near:', JSON.stringify(r.posts));
  console.log('pairs (steps within 0.3 m):', JSON.stringify(r.pairs));
  console.log('in a post (steps):', JSON.stringify(r.inPost));
  for (const o of r.out) console.log(JSON.stringify(o));
  await b.close();
})().catch(e => { console.log(String(e).slice(0, 300)); process.exit(1); });
