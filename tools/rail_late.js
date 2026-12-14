// A car comes up to an open level crossing as the room past it goes (actors.js, the rails kept clear; first-minute's gc runs
// on line 4251, December 2026): one 11 m out at 15 m/s was first held for the rails when a car turned in beyond them, could
// not stop, and stood 4.6 m past their middle. The rule: a car is held for room past the rails only while it can still stop
// at their line (v²/8, as at a zebra); nearer, it goes on through after the car ahead. Staged on line 4251 with a crossing
// laid at its middle (junctions.js addRail, as tools/autopilot_step.js railStep lays it), the line's other cars put far off:
//   - late: a car 11 m from the line at 15 m/s, a car stood just past the rails: not held for the rails (it cannot stop);
//   - early: the same car 45 m out: held, and stopped short of the rails.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/rail_late.js          (PORT; LINE=4251)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.roadNet && window.__game.junctions', null, { timeout: 400000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const r = await p.evaluate(LINE => {
    const g = window.__game, A = g.cars, J = g.junctions, L = g.roadNet.L, l = L[LINE];
    if (!J.addRail) return { err: 'no level crossings in this build' };
    const q = {}; g.roadNet.at(LINE, l.len / 2, q);
    const X = J.addRail({ x: q.x, y: q.y, z: q.z, w: 6, state: () => 'open' });
    if (!X) return { err: `no crossing laid on line ${LINE}` };
    const farL = L.findIndex(m => m.len > 150 && !m.ow && Math.hypot(m.pts[0] - q.x, m.pts[1] - q.y) > 600);
    for (let k = 0; k < 80; k++) g.advance(0.25); // (the traffic made round you)
    const play = out => {
      const cars = A.live.filter(c => c.line >= 0 && !c.bus && !c.park && !c.rev);
      if (cars.length < 2) return { err: `${cars.length} cars in the traffic` };
      A.live.filter(c => c.line === LINE || Math.hypot(c.x - q.x, c.y - q.y) < 80).forEach((c, k) => A.putOn(c, farL, 5 + (k % 25) * 5.5, k % 2 ? 1 : -1, 0, 0));
      const [beyond, car] = cars.slice(-2);
      const dir = 1, w = X.rail.w;
      const sB = X.mid + dir * (w / 2 + beyond.half + 0.8), keep = () => A.putOn(beyond, LINE, sB, dir, 0, 0); // (stood there, put back each step: a queue that does not move)
      keep();
      A.putOn(car, LINE, X.mid - dir * (w / 2 + out + car.half), dir, 0, 15);
      car.why = ''; const whys = []; let held = false, minV = 15, endD = 0;
      for (let t = 0; t < 8; t += 0.05) {
        g.advance(0.05); keep();
        if (car.why === 'rails') held = true;
        if (Math.round(t * 20) % 10 === 0) whys.push(`${t.toFixed(1)}:${car.why || '-'} v${car.v.toFixed(1)} d${((car.s - X.mid) * dir).toFixed(1)} line${car.line}`);
        minV = Math.min(minV, car.v);
        endD = (car.s - X.mid) * dir;
        if (car.v < 0.05 && t > 1) break;
      }
      return { whys: whys.join(' '), held, endFront: +(endD + car.half).toFixed(2), railNear: +(-w / 2).toFixed(2), v: +car.v.toFixed(1) };
    };
    const late = play(11); if (late.err) return late; const room = X.mid - X.rail.w / 2 - 3.5; if (room < 32) return { err: `line ${LINE}: only ${room.toFixed(0)} m before the crossing on its piece` }; const early = play(Math.min(45, room)); if (early.err) return early;
    return { late, early, w: X.rail.w, out: Math.min(45, room) };
  }, +(process.env.LINE || 4251));
  let bad = 0;
  if (r.err) { console.log(`FAIL ${r.err}`); await b.close(); process.exit(1); }
  if (r.late.held) { bad++; console.log(`FAIL a car 11 m from the crossing at 15 m/s, no room past it: held for the rails though it could not stop (its front ${r.late.endFront} m past the middle at the end)`); }
  else console.log(`ok   a car 11 m from the crossing at 15 m/s, no room past it: not held for the rails, which it could not stop short of`);
  if (!r.early.held || r.early.endFront > r.early.railNear) { bad++; console.log(`FAIL a car ${r.early ? '' : ''}${(r.out || 45).toFixed(0)} m out at 15 m/s, no room past the crossing: ${r.early.held ? `held but its front stood ${r.early.endFront} m from the middle, over the rails (from ${r.early.railNear})` : 'not held for the rails'}: ${r.early.whys}`); }
  else console.log(`ok   a car ${r.early ? '' : ''}${(r.out || 45).toFixed(0)} m out at 15 m/s, no room past the crossing: held, its front ${(-r.early.endFront).toFixed(1)} m short of the middle`);
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
