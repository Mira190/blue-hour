// The railway's watch (tools/trains_step.js 'watch') played alone, as tools/game_check.js plays it in the free game's
// long run: the timetable, the trains drawn on their tracks and never inside a station's building, the platform's
// announcements. To iterate on the trains without the game target's half hour, and the run of its counterexample.
//   xvfb-run -a node tools/trains_play.js [city=shibuya]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const [,, city = 'shibuya'] = process.argv;
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars', null, { timeout: 400000 });
  await startPlay(p, { asIs: true });
  const r = await require('./trains_step')(p, 'watch');
  if (r.none) { console.log(`(no railway in ${city})`); await b.close(); process.exit(0); }
  let bad = 0;
  for (const [ok, what] of r.checks) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; }
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
