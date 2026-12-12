// Each signalled junction's turns: its arms in, the turn each is given, whether it is run on a scramble's cycle (j.co) or
// was staged by its conflicts (stages()), and the movements of different arms given one turn whose ways cross
// (junctions.js conflict). A probe for the box rule's follow-up: 803 put its three arms in one turn.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/junction_phases.js [junctions=all signalled within R of x,y] [x,y=372,-1010] [R=500]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, IDS = '', AT = '372,-1010', RR = '500'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  const r = await p.evaluate(([IDS, AT, R]) => {
    const g = window.__game, JN = g.junctions, [X, Y] = AT.split(',').map(Number), out = [];
    const js = IDS ? IDS.split(',').map(id => JN.J.find(j => String(j.id) === id)).filter(Boolean) : JN.J.filter(j => j.sig && Math.hypot(j.x - X, j.y - Y) < R);
    for (const j of js) {
      const ins = j.arms.filter(a => a.in), cross = [];
      for (const a of ins) for (const b of ins) if (a.i < b.i && (a.phase === b.phase || ((a.thru || b.thru) && a.phase < 2 && b.phase < 2)))
        for (const e of JN.exits(a)) for (const f of JN.exits(b)) if (JN.conflict(j, a.i, e.m.i, b.i, f.m.i)) cross.push(`${a.i}>${e.m.i} x ${b.i}>${f.m.i}`);
      out.push({ id: j.id, scr: !!j.scramble, co: j.co ? j.co.id : null, staged: !!j.staged, arms: ins.map(a => `${a.i}:ph${a.phase}${a.thru ? ' thru' : ''} r${a.rank}`).join(' '), cross });
    }
    return out;
  }, [IDS, AT, +RR]);
  for (const o of r) console.log(`j${o.id}${o.scr ? ' scramble' : ''}${o.co ? ` on j${o.co}'s cycle` : ''}${o.staged ? ' staged' : ''}: ${o.arms}; crossing in one turn: ${o.cross.length}${o.cross.length ? ' (' + o.cross.slice(0, 6).join(', ') + (o.cross.length > 6 ? ', ...' : '') + ')' : ''}`);
  await b.close();
})();
