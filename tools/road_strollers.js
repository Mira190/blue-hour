// Walkers of the Scramble's crowd in the carriageway in the traffic's turns (a probe, issue 224's follow-up): with you
// stood as tools/junction_flow.js stands you, each second of a car's green at a scramble every walker of the crowd that
// stands or walks on its road is named with its phase (ph), where it is bound (q.T) and the kerb it waits for (q.g),
// so that a crowd crossing outside its walk is traced to what sent it there.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/road_strollers.js [minutes=6] [stand x,y=372,-1010]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, MIN = '6', stand = '372,-1010'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.crowd', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  const [X0, Y0] = stand.split(',').map(Number);
  const r = await p.evaluate(async ([X, Y, SECS]) => {
    const g = window.__game, JN = g.junctions, P = g.player;
    { const FN = g.footNet, L = g.cars.netL, at = {}, far = JN.scrambles || [];
      const HALF = { motorway: 7, trunk: 6, primary: 6, secondary: 5, tertiary: 4.5, residential: 3.5, unclassified: 3 };
      const clear = (px, py) => { const q = g.roadNet.nearest(px, py, 14); return !q || q.d > (HALF[L[q.line].c] || 3.5) + 1.5; };
      let k0 = null, bd = 110;
      for (const i of new Set(FN.near(X, Y, 0, 110))) { const l = FN.L[i]; for (let s = 0; s <= l.len; s += 2) { FN.at(i, s, at); const d = Math.hypot(at.x - X, at.y - Y); if (d < bd && clear(at.x, at.y) && !far.some(q => Math.hypot(q.x - at.x, q.y - at.y) < (q.reach || 30) + 14)) { bd = d; k0 = { x: at.x, y: at.y, z: at.z }; } } }
      g.hopTo(k0 ? k0.x : X, k0 ? k0.y : Y, k0 ? k0.z : P.z, 'the kerb'); g.advance(30); }
    const hist = new Map(), traced = [], seenIds = new Set();
    const road = g.crowd.crossings.road, S = (JN.scrambles || []).reduce((m, j) => (!m || Math.hypot(j.x - X, j.y - Y) < Math.hypot(m.x - X, m.y - Y) ? j : m), null), by = {}, rows = [];
    for (let t = 0; t < SECS; t += 1) {
      g.advance(1);
      // (each of the square's walkers near the box: its last 30 s, phase and place, for a stray's way there)
      { const Pp = g.crowd.P; for (let i = 0; i < Math.min(g.crowd.active, Pp.length); i++) { const q = Pp[i]; if (!q.pz || Math.hypot(q.x - S.x, q.y - S.y) > 60) continue; let h = hist.get(q); if (!h) hist.set(q, h = []); h.push(`${t}:${q.ph}@${q.x.toFixed(0)},${q.y.toFixed(0)}${road(q.x, q.y) ? '*' : ''}${q.g ? `>${Math.round(q.g.x)},${Math.round(q.g.y)}` : ''}${q.lead >= 0 ? 'm' : ''}`); if (h.length > 30) h.shift(); } }
      if (!S || !(S.ph < 2 && S.st === 'g' && S.t > 3)) continue;
      const Pp = g.crowd.P;
      for (let i = 0; i < Math.min(g.crowd.active, Pp.length); i++) {
        const q = Pp[i];
        if (!(q.line >= 0 || q.pz) || Math.hypot(q.x - S.x, q.y - S.y) > (S.reach || 30) + 12 || !road(q.x, q.y)) continue;
        const k = `${q.ph || q.state || '?'} from ${Math.round(q.x / 4) * 4},${Math.round(q.y / 4) * 4}${q.T ? ` to ${Math.round(q.T.x)},${Math.round(q.T.y)}` : ''}${q.g ? ` gate ${Math.round(q.g.x)},${Math.round(q.g.y)}` : ''}`;
        by[k] = (by[k] || 0) + 1;
        if ((q.ph === 'stroll' || q.ph === 'linger') && !seenIds.has(q) && traced.length < 6) { seenIds.add(q); traced.push((hist.get(q) || []).join(' ')); }
        if (rows.length < 30) rows.push({ t, ph: q.ph, state: q.state, at: [+q.x.toFixed(1), +q.y.toFixed(1)], v: +(q.v || 0).toFixed(1), T: q.T ? [+q.T.x.toFixed(1), +q.T.y.toFixed(1)] : null, gate: q.g ? [+q.g.x.toFixed(1), +q.g.y.toFixed(1)] : null, pz: q.pz ? (q.pz.id ?? q.pz.name ?? 'pz') : null, sph: S.ph });
      }
    }
    return { by, rows, traced };
  }, [X0, Y0, +MIN * 60]);
  for (const [k, v] of Object.entries(r.by).sort((u, w) => w[1] - u[1]).slice(0, 20)) console.log(`${String(v).padStart(4)} walker-seconds  ${k}`);
  for (const w of r.rows.slice(0, 12)) console.log('  ' + JSON.stringify(w));
  for (const h of r.traced) console.log('  stray, its last 30 s: ' + h);
  await b.close();
})();
