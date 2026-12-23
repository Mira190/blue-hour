// A friend's place beside its leader at the Scramble's kerb is one that can be stood on: never in the road (the roads check).
// A group waits for the walk shoulder to shoulder; a friend's place is found beside its leader along the kerb, either side,
// else a step behind (actors.js mateSpot). Where none of those is free, a place a pace from the leader was taken at the
// friend's own bearing, whatever lay there: on main's runners a friend walked to one 0.4 m into the carriageway and stood
// there for the walk, a car standing for it, 1 play in 6 of tools/junction_flow.js. Here every leader waiting at the
// Scramble's kerbs after a minute and a half of play is asked for each of four friends' places as at a kerb crowded to
// the last place beside it (so that the place left is the one taken when none beside it is free), and each must be off
// the crowd's road and out of the drawn carriageway.
//   python3 -m http.server 8800 --directory web &
//   GAME_TIME=17:57 xvfb-run -a node tools/mate_spot.js [junction=801]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, JID = '801'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log('pageerror', String(e).slice(0, 300)); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.crowd && window.__game.crowd.plazas && window.__game.crowd.plazas.length', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const r = await p.evaluate(async JID => {
    const g = window.__game, C = g.crowd, JS = (g.junctions && g.junctions.J) || [], j = JS.find(x => String(x.id) === String(JID));
    // (the Scramble's crowd by its junction, else the crowd nearest the Scramble's middle, as game.js crossing() finds it)
    let pz = j ? C.plazas.find(z => z.j === j || (z.j && String(z.j.id) === String(JID))) : null;
    if (!pz) for (const z of C.plazas) if (!pz || Math.hypot(z.x - 368, z.y + 1002) < Math.hypot(pz.x - 368, pz.y + 1002)) pz = z;
    if (!pz || Math.hypot(pz.x - 368, pz.y + 1002) > 40) return { err: `no scramble ${JID} with a crowd (junctions ${JS.length}, ${j ? 'found' : 'not found'}; crowds at ${C.plazas.map(z => `${Math.round(z.x)},${Math.round(z.y)}`).join(' ')})` };
    if (!C.mateSpot || !C.standOk) return { err: 'the crowd gives no mateSpot to ask' };
    const cw = g.nav && g.nav.carriageway, P = C.P;
    for (let k = 0; k < 900; k++) g.advance(0.1); // (a minute and a half: the kerbs filled for a walk or two)
    const leaders = [];
    for (let i = 0; i < Math.min(C.active, P.length); i++) { const q = P[i]; if (q.pz === pz && q.ph === 'wait' && !(q.lead >= 0) && q.g && q.T) leaders.push(q); }
    const out = { leaders: leaders.length, asked: 0, road: [], cw: [] };
    for (const L of leaders) for (let k = 1; k <= 4; k++) {
      const s = C.mateSpot(L, { gk: k, id: L.id * 10 + k }, true);
      out.asked++;
      const at = `${s.x.toFixed(2)},${s.y.toFixed(2)} (leader at ${L.T.x.toFixed(2)},${L.T.y.toFixed(2)}, friend ${k})`;
      if (pz.road && pz.road(s.x, s.y)) out.road.push(at);
      else if (cw && cw(s.x, s.y)) out.cw.push(at);
    }
    return out;
  }, JID);
  await b.close();
  if (r.err) { console.log(`FAIL mate_spot: set-up: ${r.err}`); process.exit(1); }
  if (r.leaders < 20) { console.log(`FAIL mate_spot: set-up: only ${r.leaders} leaders waiting at the Scramble's kerbs after 90 s (20 at least)`); process.exit(1); }
  if (r.road.length || r.cw.length || bad) {
    if (r.road.length) console.log(`FAIL mate_spot: ${r.road.length} of ${r.asked} friends' places by a crowded kerb in the crowd's road: ${r.road.slice(0, 4).join('; ')}`);
    if (r.cw.length) console.log(`FAIL mate_spot: ${r.cw.length} of ${r.asked} friends' places by a crowded kerb in the drawn carriageway: ${r.cw.slice(0, 4).join('; ')}`);
    process.exit(1);
  }
  console.log(`ok   mate_spot: ${r.asked} friends' places by ${r.leaders} leaders at the Scramble's crowded kerbs, none in its road or carriageway`);
})().catch(e => { console.log('FAIL mate_spot:', String(e).slice(0, 300)); process.exit(1); });
