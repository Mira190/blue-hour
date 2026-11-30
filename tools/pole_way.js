// A post the traffic stands at in a junction (tools/road_traffic_watch.js "stood at a signal's pole"): the junction's ways
// across from each arm (junctions.js e.ways, which the posts are kept out of: driven) against the post, then the world
// run with you near, and each car that stands a second for that post: its place, its offset and its way ahead (c.ps).
//   xvfb-run -a node tools/pole_way.js [junction=1995] [post x,y=568.8,-745.2] [minutes=6] [you x,y=470,-722]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, jid = '1995', post = '568.8,-745.2', mins = '6', you = '470,-722'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  p.on('console', m => { if (m.text().startsWith('PW ')) console.log(m.text().slice(3)); });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  await p.evaluate(async ([jid, X, Y, mins, YX, YY]) => {
    const g = window.__game, JN = g.junctions, f2 = v => (+v).toFixed(2), j = JN.J.find(q => q.id === jid);
    const ps = []; g.posts.near(X, Y, 0.5, q => ps.push(q));
    console.log(`PW post at ${X},${Y}: ${ps.map(q => `${q.kind} r ${q.r} wall ${!!q.wall}`).join('; ') || 'none'}`);
    for (const a of j.arms) if (a.in) for (const e of JN.exits(a) || []) {
      let best = Infinity, at = null;
      for (const W of e.ways || []) for (let i = 0; i < W.length; i += 2) { const d = Math.hypot(W[i] - X, W[i + 1] - Y); if (d < best) { best = d; at = [W[i], W[i + 1]]; } }
      console.log(`PW way ${a.i}>${e.m.i} (line ${a.line} to ${e.m.line}, lanes [${e.lanes}]): nearest to the post ${f2(best)} m at ${at ? at.map(f2) : '-'}`);
    }
    const P = g.player, seen = new Set();
    for (let k = 0; k < mins * 60 * 30; k++) {
      Object.assign(P, { x: YX, y: YY, speed: 0 });
      g.frame(1 / 30);
      for (const c of g.cars.live) {
        if (c.line < 0 || c.why !== 'post' || c.v > 0.3 || Math.hypot(c.x - X, c.y - Y) > 8 || seen.has(c)) continue;
        seen.add(c);
        const pts = []; for (let i = 0; i < Math.min(c.np || 0, 6); i++) pts.push(`${f2(c.ps[2 * i])},${f2(c.ps[2 * i + 1])}`);
        let wd = Infinity; const e = c.mv && c.mv.e; if (e) for (const W of e.ways || []) for (let i = 0; i < W.length; i += 2) wd = Math.min(wd, Math.hypot(W[i] - c.x, W[i + 1] - c.y));
        console.log(`PW t ${(k / 30).toFixed(0)} car stood for the post at ${f2(c.x)},${f2(c.y)} h ${f2(c.h)} line ${c.line} s ${f2(c.s)} dir ${c.dir} ln ${c.ln} lo ${f2(c.lo)} off ${f2(c.off)} hw ${f2(c.hw)} mv ${c.mv ? c.mv.a.i + '>' + c.mv.e.m.i + ' via ' + (c.mv.via || []).join(',') : '-'} from its way's nearest point ${f2(wd)} m | its way: ${pts.join(' ')}`);
      }
      if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
    }
  }, [+jid, ...post.split(',').map(Number), +mins, ...you.split(',').map(Number)]);
  await b.close();
})();
