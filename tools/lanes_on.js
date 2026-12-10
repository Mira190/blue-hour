// Every lane of every arm on a short piece has a way on (issue 306, run by the roads check): a two-lane arm whose cars come
// up in a lane no way out of the junction goes from stands them at its line for good ('lane') where its piece is too short
// to move across on (junctions.js ZIP_RUN, 40 m): junction 800's arm 2, 26 m from 109's fork, whose turning cars came in
// lane 0, passed none of them in 8 minutes. junctions.js exits keeps the way on both lanes there, to zip. On a longer piece
// the cars move across on the way up, as a road that narrows is driven. Exits 1 and names the arms where a lane of a piece
// shorter than ZIP_RUN, as the junction counts its lanes (a second lane that ends before the line is none), has no way on.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/lanes_on.js [map=shibuya]
const { chromium } = require('playwright');
const { pinClock } = require('./pin_clock');
const [,, city = 'shibuya'] = process.argv;
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log('pageerror', String(e).slice(0, 300)); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, city);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.junctions && window.__game.roadNet', null, { timeout: 600000, polling: 500 });
  const r = await p.evaluate(() => {
    const JN = window.__game.junctions, L = window.__game.roadNet.L, out = [], ZIP_RUN = 40; // (junctions.js ZIP_RUN)
    let arms = 0, two = 0;
    for (const j of JN.J) {
      if (JN.prepare) JN.prepare(j);
      for (const a of j.arms) {
        if (!a.in) continue;
        const ex = JN.exits(a) || [];
        if (!ex.length) continue;
        arms++;
        // (the piece's lanes: exits counts an arm one lane where its second has no way on. Not a second lane that ends before
        // the line, junctions.js prepare: where its car waiting there would stand in another arm's way, its cars move across
        // in time, and the arm is one lane up to its line)
        const ends = j.ready && a.lanes === 1 && ex.every(e => (e.lanes || [0]).length === 1 && e.lanes[0] === 0);
        const n = JN.lanesOf(L[a.line]) > 1 && !ends ? 2 : 1;
        if (n > 1) two++;
        for (let ln = 0; ln < n; ln++) if (!ex.some(e => (e.lanes || [0]).includes(ln)) && L[a.line].len < ZIP_RUN) out.push(`j${j.id} (${Math.round(j.x)},${Math.round(j.y)}) arm ${a.i} on piece ${a.line}: lane ${ln} has no way on; ways ${ex.map(e => `>${e.m.i} ${JSON.stringify(e.lanes)}`).join(', ')}`);
      }
    }
    return { out, arms, two };
  });
  for (const x of r.out.slice(0, 30)) console.log('  ' + x);
  console.log(`${r.arms} arms with a way on, ${r.two} with two lanes; ${r.out.length} lanes with no way on`);
  const fail = bad || r.out.length > 0;
  console.log(fail ? 'FAIL' : 'ok');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
