// One movement's cars traced step by step across their box (issue 285, a probe): each car of junction J's movement a>m
// near the player's stand, every step from its arm's last metres to its exit's first: its piece, place along it, the
// distance from its stop line it has come (c.boxD), its place across the lane (c.lo), the way's place there (JN.wayOff)
// and how far its middle is from the way.
//   xvfb-run -a node tools/mv_trace.js [junction=1995] [a>m=3>1] [stand x,y=470,-722] [seconds=120]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, JID = '1995', MV = '3>1', stand = '470,-722', SECS = '120'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  p.on('console', m => { if (m.text().startsWith('MT ')) console.log(m.text().slice(3)); });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  await p.evaluate(async ([JID, A, M, SX, SY, SECS]) => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L, P = g.player, f = v => (v == null ? null : +(+v).toFixed(2));
    g.hopTo(SX, SY, P.z, 'the kerb'); g.advance(10);
    const j = JN.J.find(q => q.id === JID), a = j.arms[A], e = (a.exits || []).find(q => q.m.i === M);
    console.log(`MT arm ${A}: line ${a.line} end ${a.end} back ${f(a.back)} ow ${L[a.line].ow} | exit ${M}: line ${e.m.line} end ${e.m.end} back ${f(e.m.back)} ow ${L[e.m.line].ow} cw ${L[e.m.line].cw} | steps ${JSON.stringify(e.steps)} lanes ${e.lanes} wayLen ${f(JN.wayLen(a, e))} way pts ${e.way ? e.way.length / 2 : 0}`);
    let n = 0;
    for (let k = 0; k < SECS * 30 && n < 3; k++) {
      g.frame(1 / 30);
      for (const c of g.cars.live) {
        if (!(c.line >= 0) || !c.mv || c.mv.j !== j || c.mv.a !== a || c.mv.e.m.i !== M) continue;
        const W = c.mv.e.ways[Math.max(0, c.mv.e.lanes.indexOf(c.ln || 0))];
        let best = 9e9; for (let i = 0; i + 3 < W.length; i += 2) { const ux = W[i + 2] - W[i], uy = W[i + 3] - W[i + 1], uu = ux * ux + uy * uy || 1, t = Math.max(0, Math.min(1, ((c.x - W[i]) * ux + (c.y - W[i + 1]) * uy) / uu)); best = Math.min(best, Math.hypot(W[i] + ux * t - c.x, W[i + 1] + uy * t - c.y)); }
        const fr = c.boxD == null ? null : Math.min(1, Math.max(0, c.boxD / JN.wayLen(a, e)));
        console.log(`MT t ${f(k / 30)} car ${g.cars.live.indexOf(c)} line ${c.line} s ${f(c.s)} dir ${c.dir} v ${f(c.v)} boxD ${f(c.boxD)} f ${f(fr)} lo ${f(c.lo)} wayLo ${fr == null ? '-' : f(JN.wayOff(a, e, c.ln || 0, fr) - 1.7)} ln ${c.ln || 0} off ${f(c.off)} fromWay ${f(best)} at ${f(c.x)},${f(c.y)} inner ${!!JN.inner(c.line)} why ${c.why} post ${(() => { let d = 9; g.posts.near(c.x, c.y, 4, q => { if (!q.wall) d = Math.min(d, Math.hypot(q.x - c.x, q.y - c.y) - q.r); }); return f(d); })()}`);
        if (c.line === e.m.line && (e.m.end ? L[c.line].len - c.s : c.s) > e.m.back + 3) n++;
      }
      if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
    }
  }, [+JID, ...MV.split('>').map(Number), ...stand.split(',').map(Number), +SECS]);
  await b.close();
})();
