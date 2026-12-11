// The junctions named, as the page builds them: each arm's piece, its length, its stop line's setback, in and out, its
// phase and lanes, the junction at the far end of its piece, and the movements out of each arm with the lanes they go
// from. For reading a junction's neighbours (issue 224: the Scramble's short ways out).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/junction_info.js 801,811,814
const { chromium } = require('playwright');
const { pinClock } = require('./pin_clock');
const [,, IDS = '801'] = process.argv;
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.junctions && window.__game.roadNet', null, { timeout: 600000, polling: 500 });
  const out = await p.evaluate(ids => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L;
    return ids.map(id => {
      const j = JN.J.find(q => q.id === id);
      if (!j) return `j${id}: none`;
      const lines = [`j${id} at ${(j.x ?? 0).toFixed(0)},${(j.y ?? 0).toFixed(0)}${j.sig ? ' signals' : ''}${j.scramble ? ' scramble' : ''}${j.lead ? ` led by j${j.lead.id}` : ''}${j.co ? ` on j${j.co.id}'s cycle` : ''}${j.green ? ` green ${JSON.stringify(j.green)} cycle ${(+j.cycle || 0).toFixed(0)}` : ''}`];
      for (const a of j.arms) {
        const fa = JN.armBy(a.line, 1 - a.end), l = L[a.line];
        lines.push(`  arm ${a.i}: piece ${a.line} ${l.len.toFixed(1)} m ${l.c || ''} lanes ${JN.lanesOf(l)}${l.oneway ? ' oneway' : ''} back ${(a.back || 0).toFixed(1)}${a.in ? ' in' : ''}${a.exit ? ' out' : ''} phase ${a.phase}${a.sign ? ' sign ' + a.sign : ''}; far end j${fa ? fa.j.id + ':' + fa.i + (fa.j.sig ? ' signals' : '') + ' back ' + (fa.back || 0).toFixed(1) : '-'}`);
        if (a.in) for (const e of JN.exits(a) || []) lines.push(`     > arm ${e.m.i} lanes ${JSON.stringify(e.lanes || [])}${e.turn != null ? ' turn ' + e.turn : ''} reach ${JN.reach ? '' : ''}`);
      }
      return lines.join('\n');
    }).join('\n');
  }, IDS.split(',').map(Number));
  console.log(out);
  await b.close();
})();
