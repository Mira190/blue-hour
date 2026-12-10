// Why a scramble's arms stand for room (issue 224): with the player at the Scramble, each second a car at one of junction
// J's lines waits for room on its way out ('room'), the way out is followed to what stands at its head: the car the room
// waits on (roomBy), then on along the cars that stand behind one another to the first that stands for something else,
// and that one's reason, its junction and arm, and the light it is shown there. Summed by the Scramble's exit and by
// what holds it, with each exit's length and the junction at its far end (its cycle and its phases), so that the
// junctions after the Scramble can be read against it.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/scramble_exits.js [minutes=8] [junction=801] [place=372,-1010]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, MIN = '8', JID = '801', AT = '372,-1010'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  await p.evaluate(() => { const g = window.__game; for (let t = 0; g.arriving() && t < 10; t += 0.25) g.advance(0.25); g.advance(2); });
  const [X, Y] = AT.split(',').map(Number);
  const r = await p.evaluate(async ([X, Y, SECS, JID]) => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L, P = g.player, C = g.cars;
    const J = JN.J.find(j => j.id === JID);
    // (stood on a footway out of every scramble's reach, as tools/junction_flow.js stands: at a scramble's kerb you press
    // for its walk, pilot.js, and its turns are cut short)
    { const FN = g.footNet, L2 = g.cars.netL, at = {}, far = JN.scrambles || [];
      const HALF = { motorway: 7, trunk: 6, primary: 6, secondary: 5, tertiary: 4.5, residential: 3.5, unclassified: 3 };
      const clear = (px, py) => { const q = g.roadNet.nearest(px, py, 14); return !q || q.d > (HALF[L2[q.line].c] || 3.5) + 1.5; };
      let k0 = null, bd = 110;
      for (const i of new Set(FN.near(X, Y, 0, 110))) { const l = FN.L[i]; for (let s = 0; s <= l.len; s += 2) { FN.at(i, s, at); const d = Math.hypot(at.x - X, at.y - Y); if (d < bd && clear(at.x, at.y) && !far.some(q => Math.hypot(q.x - at.x, q.y - at.y) < (q.reach || 30) + 14)) { bd = d; k0 = { x: at.x, y: at.y, z: at.z }; } } }
      g.hopTo(k0 ? k0.x : X, k0 ? k0.y : Y, k0 ? k0.z : P.z, 'the kerb'); g.advance(30); }
    const by = {}, exits = {}, far = {};
    const lightOf = a => { try { return JN.light(a); } catch (e) { return '?'; } };
    const DT = 1 / 30;
    for (let k = 0; k < SECS * 30; k++) {
      g.advance(DT);
      if (k % 15) continue; // (twice a second)
      for (const c of C.live) {
        const a = c.lineArm;
        if (!a || a.j.id !== JID || c.why !== 'room' || !(c.toLine - c.half < 3) || c.v > 0.6) continue;
        const e = c.lineEx, m = e && e.m, key = m ? `arm ${a.i}>${m.i} onto ${m.line} (${L[m.line].len.toFixed(0)} m)` : `arm ${a.i}>?`;
        exits[key] = (exits[key] || 0) + 0.5;
        // (along who stands behind whom on the way out, to the first that stands for something else)
        let o = c.roomBy, n = 0;
        while (o && n < 30 && (o.why === 'car' || o.why === 'held') && o.front && o.v < 0.6) { o = o.front; n++; }
        let what = 'none';
        if (o) {
          const oa = o.lineArm, lt = oa ? lightOf(oa) : '';
          what = `${o.v >= 0.6 ? 'moving' : o.why || '?'}${oa ? ` at j${oa.j.id}:${oa.i}${oa.j.sig ? ` light ${lt} ph${oa.j.ph}${oa.j.st} t${(+oa.j.t).toFixed(0)}` : ' (no signals)'}` : ''}${o.mv ? ` in box j${o.mv.j.id}` : ''}`;
          if (oa && oa.j.sig && !far[oa.j.id]) far[oa.j.id] = { green: oa.j.green && oa.j.green.map(v => +(+v).toFixed(1)), cycle: oa.j.cycle && +(+oa.j.cycle).toFixed(1), lead: oa.j.lead ? oa.j.lead.id : null, co: oa.j.co ? oa.j.co.id : null, scramble: !!oa.j.scramble, at: [+(oa.j.x || 0).toFixed(0), +(oa.j.y || 0).toFixed(0)] };
        }
        const k2 = `${key} <- ${what.replace(/ t\d+$/, '').replace(/ ph\d[gyr]+/, '')}`;
        by[k2] = (by[k2] || 0) + 0.5;
      }
      if (k % 600 === 0) await new Promise(r => setTimeout(r, 0));
    }
    const arms = J ? J.arms.map(a => ({ i: a.i, line: a.line, in: !!a.in, exit: !!a.exit, phase: a.phase, len: +L[a.line].len.toFixed(1), back: +(a.back || 0).toFixed(1) })) : null;
    return { exits, by, far, arms, green: J && J.green, cycle: J && J.cycle };
  }, [X, Y, +MIN * 60, +JID]);
  console.log(`junction ${JID}: green ${JSON.stringify(r.green)}, cycle ${r.cycle}`);
  if (r.arms) for (const a of r.arms) console.log(`  arm ${a.i}: line ${a.line} ${a.len} m (back ${a.back})${a.in ? ' in' : ''}${a.exit ? ' out' : ''} phase ${a.phase}`);
  console.log('car-seconds at its lines waiting for room, by way out:');
  for (const [k, v] of Object.entries(r.exits).sort((u, w) => w[1] - u[1])) console.log(`  ${v.toFixed(0).padStart(5)} s  ${k}`);
  console.log('and what stands at the head of the way out:');
  for (const [k, v] of Object.entries(r.by).sort((u, w) => w[1] - u[1]).slice(0, 25)) console.log(`  ${v.toFixed(0).padStart(5)} s  ${k}`);
  console.log('the junctions at the heads:');
  for (const [k, v] of Object.entries(r.far)) console.log(`  j${k}: ${JSON.stringify(v)}`);
  await b.close();
})();
