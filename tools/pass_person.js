// A car of the traffic passes you standing in the road beside its way slowly (issue 276; web/game/actors.js passPerson, the
// traffic's call of it): the street's watch found cars and taxis going by the player at 40 to 54 km/h with 0.3 to 0.5 m
// between their side and the body. Staged on the walk: a straight two-way piece by you, its cars put far off, you stood in
// the carriageway beside the way of its lane, your body CLEAR m (0.4) off the side a car will pass by, and a car laid 70 m
// back in that lane at 12 m/s. Fails if it comes abeam of you faster than V (1.5 m/s, a walking pace and a little, as the
// watch counts), or if its box ever comes into your body.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/pass_person.js          (PORT; CLEAR=0.4; V=1.5)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const CLEAR = +(process.env.CLEAR || 0.4), V = +(process.env.V || 1.5);
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.roadNet', null, { timeout: 400000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const cases = [[0.4, 0.8], [0.8, V], [1.6, 4.5]]; // (body to side, and the fastest it may come abeam: under 0.55 m it stands, or creeps; under a metre a walk; at 1.6 m some 13 km/h)
  const rs = [];
  for (const [CLEAR, VMAX] of cases) {
  const r = await p.evaluate(([CLEAR]) => {
    const g = window.__game, A = g.cars, L = g.roadNet.L, me = g.player, J = g.junctions;
    for (let k = 0; k < 60; k++) g.advance(0.25); // (the traffic made round you)
    // (the nearest straight two-way piece of 130 m and more, one lane each way, nothing across it)
    let line = -1, bd = Infinity; const q = {}, q2 = {};
    L.forEach((l, i) => {
      if (l.ow || l.len < 130 || (J.midsOn(i) || []).length || J.lanesOf(l) !== 1) return;
      g.roadNet.at(i, 20, q); g.roadNet.at(i, l.len - 20, q2);
      const chord = Math.hypot(q2.x - q.x, q2.y - q.y); if (chord < (l.len - 40) * 0.98) return; // (straight)
      g.roadNet.at(i, l.len / 2, q); const d = Math.hypot(q.x - me.x, q.y - me.y); if (d < bd) { bd = d; line = i; }
    });
    if (line < 0) return { err: 'no straight two-way piece' };
    const l = L[line], farL = L.findIndex(m => m.len > 150 && !m.ow && m !== l && (g.roadNet.at(L.indexOf(m), 0, q), Math.hypot(q.x - me.x, q.y - me.y) > 600));
    const cars = A.live.filter(c => c.line >= 0 && !c.bus && !c.park);
    const car = cars[0];
    A.live.filter(c => c !== car && c.line >= 0).forEach((c, k) => { g.roadNet.at(c.line, c.s, q); if (c.line === line || Math.hypot(c.x - me.x, c.y - me.y) < 200) A.putOn(c, farL, 5 + (k % 25) * 5.5, k % 2 ? 1 : -1, 0, 0); });
    // (the car's way abeam of you, from where it will be: laid at your place first, to read its lane's line there)
    window.__ppT = [];
    const sYou = l.len - 30, s0 = sYou - 70;
    A.putOn(car, line, sYou, 1, 0, 0);
    const lx = car.x, ly = car.y, fx = Math.sin(car.h), fy = Math.cos(car.h), nx = fy, ny = -fx;
    // (you on the side of its way nearer the road's middle, your body's middle CLEAR + 0.25 m off its side)
    g.roadNet.at(line, sYou, q); const side = Math.sign((q.x - lx) * nx + (q.y - ly) * ny) || 1, off = car.hw + 0.25 + CLEAR;
    const px = lx + nx * side * off, py = ly + ny * side * off;
    const put = () => { me.x = px; me.y = py; me.z = car.z; me.speed = 0; };
    put();
    A.putOn(car, line, s0, 1, 0, 12);
    let vAbeam = null, into = 0, minClear = Infinity, whyAbeam = '';
    for (let t = 0; t < 30; t += 1 / 30) {
      g.advance(1 / 30); put();
      const ax = px - car.x, ay = py - car.y, a = ax * Math.sin(car.h) + ay * Math.cos(car.h), lat = Math.abs(-ax * Math.cos(car.h) + ay * Math.sin(car.h));
      const clear = lat - car.hw - 0.25;
      if (a > -3 && a < 25 && window.__ppT) window.__ppT.push(`${a.toFixed(1)}:${car.v.toFixed(1)}:${car.why || '-'}`);
      if (Math.abs(a) < car.half) { minClear = Math.min(minClear, clear); if (vAbeam == null || car.v > vAbeam) { vAbeam = car.v; whyAbeam = `${car.why || '-'} at ${a.toFixed(2)} m along, ${clear.toFixed(2)} m clear`; } if (clear < 0) into++; }
      if (a < -car.half - 2) break; // (gone by)
    }
    return { line, at: `${px.toFixed(1)},${py.toFixed(1)}`, vAbeam, whyAbeam, minClear: +minClear.toFixed(2), into, tr: window.__ppT.filter((_, k) => k % 6 === 0).join(' '), end: `line ${car.line} s ${(+car.s).toFixed(1)} (you at s ${sYou.toFixed(1)}) v ${car.v.toFixed(1)} why ${car.why} at ${car.x.toFixed(1)},${car.y.toFixed(1)}` };
  }, [CLEAR]);
  rs.push(Object.assign(r, { CLEAR, VMAX }));
  }
  let bad = 0;
  for (const r of rs) { const { CLEAR, VMAX } = r;
  if (r.err) { console.log(`FAIL ${r.err}`); await b.close(); process.exit(1); }
  if (r.vAbeam == null && CLEAR < 0.55 && / why person/.test(r.end)) { console.log(`ok   you standing in the road ${CLEAR} m off its way: the car stood for you (${r.end})`); continue; }
  if (r.vAbeam == null) { bad++; console.log(`FAIL the car never came abeam of you on piece ${r.line} at ${r.at} in 30 s: ${r.end}`); }
  else if (r.vAbeam > VMAX) { bad++; console.log(`FAIL a car passed you standing in the road ${CLEAR} m off its side at ${r.vAbeam.toFixed(1)} m/s (over ${VMAX}) (${(r.vAbeam * 3.6).toFixed(0)} km/h; why ${r.whyAbeam || '-'}), piece ${r.line} at ${r.at}`); }
  else console.log(`ok   a car passed you standing in the road ${CLEAR} m off its side at ${r.vAbeam.toFixed(1)} m/s at most (${r.minClear} m clear), piece ${r.line} at ${r.at}`);
  if (process.env.TRACE) console.log('   ' + r.tr);
  if (r.into) { bad++; console.log(`FAIL its box came into your body on ${r.into} step(s)`); }
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
