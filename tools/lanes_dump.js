// Every arm's ways out and the lanes each goes from (junctions.js exits), one line an arm: to diff two versions of the
// lane rules (a change to exits() reaches every junction; this lists where it did).
//   xvfb-run -a node tools/lanes_dump.js > lanes.txt      (PORT=8800)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.error('pageerror', String(e).slice(0, 300)));
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  const out = await p.evaluate(() => {
    const JN = window.__game.junctions, L = window.__game.roadNet.L, r = [];
    for (const j of JN.J) for (const a of j.arms) if (a.in) r.push(`j${j.id} (${Math.round(j.x)},${Math.round(j.y)}) arm ${a.i} line ${a.line} lanes ${JN.lanesOf(L[a.line])}: ` + (JN.exits(a) || []).map(e => `${e.m.line}[${e.lanes}]`).join(' '));
    return r;
  });
  console.log(out.join('\n'));
  await b.close();
})();
