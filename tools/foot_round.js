// On foot, pressed straight at a car that stands: you go round it. Three cases on Meiji-dori's carriageway, by the way the
// walk's own line leads to the river's head: a car stood nose to you alone, one with another stood close on the side of its
// nearer corner (the way round is by the farther), and one you come at from its side. The key ahead is held and nothing else;
// 12 s to be past it, and never more than 5 cm into either. A driver stopped for you waits while you stand there: walked
// straight at, the two stood nose to knee until the walk gave up, tools/secrets_play.js on a desktop, 22 December 2026.
//   GAME_TIME=17:57 node -r ./tools/still_page.js tools/foot_round.js      (or xvfb-run -a node tools/foot_round.js)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1100, height: 650 } })).newPage(), bad = [];
  p.on('pageerror', e => { bad.push(`pageerror ${String(e).slice(0, 300)}`); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars', null, { timeout: 400000 });
  await p.evaluate(() => window.__game.hold(true, true));
  await startPlay(p, {});
  const rs = await p.evaluate(() => {
    const g = window.__game, A = g.cars, me = g.player, out = [], AT = [561.9, -1082.7], used = [];
    for (let t = 0; g.arriving() && t < 10; t += 0.25) g.advance(0.25);
    const q = g.roadNet.nearest(AT[0], AT[1], 10);
    if (!q) return [{ name: 'set-up', no: 'no road there' }];
    for (const [name, beside, across] of [['nose to you', false, false], ['another by its nearer corner', true, false], ['from its side', false, true]]) {
      const h = Math.atan2(q.hx ?? -0.37, q.hy ?? 0.93), F = [Math.sin(h), Math.cos(h)], R = [F[1], -F[0]];
      const stand = (ax, ay) => { const c = A.C.find(o => o.line >= 0 && !o.bus && !used.includes(o) && Math.hypot(o.x - AT[0], o.y - AT[1]) > 150); used.push(c); A.putOn(c, q.line, q.s, 1); c.park = { t: 1e6 }; c.x = ax; c.y = ay; c.h = h; c.v = 0; return { c, x: ax, y: ay }; };
      me.x = AT[0]; me.y = AT[1]; g.advance(0.3);
      for (const c of A.C) if (c.line >= 0 && Math.hypot(c.x - AT[0], c.y - AT[1]) < 60) A.unjam(c, true);
      const cs = [stand(...AT)], c = cs[0].c; if (beside) cs.push(stand(AT[0] + R[0] * (2 * c.hw + 0.4) + F[0] * 1.5, AT[1] + R[1] * (2 * c.hw + 0.4) + F[1] * 1.5));
      const D = across ? R : F, off = across ? c.hw + 2 : c.half + 2; // (you set off 2 m short of it, a hand's width to its right)
      const S = across ? F : R;
      Object.assign(me, { x: AT[0] + D[0] * off + S[0] * 0.3, y: AT[1] + D[1] * off + S[1] * 0.3, mode: 'foot', speed: 0, auto: null, walking: false }); me.z = g.nav.terrain(me.x, me.y);
      const to = Math.atan2(-D[0], -D[1]); me.h = to; let t = 0, past = null, deep = 0;
      for (; t < 12 && past == null; t += 1 / 30) {
        for (const k of cs) { k.c.park.blockT = 0; k.c.x = k.x; k.c.y = k.y; k.c.h = h; k.c.v = 0; }
        g.cam.yaw = to; g.cam.yawTo = null; g.cam.lastInput = g.t(); if (g.dlg.open && g.dlg.quit) g.dlg.quit();
        g.advance(1 / 30, ['KeyW']);
        for (const k of cs) { const dx = me.x - k.x, dy = me.y - k.y, u = Math.abs(dx * F[0] + dy * F[1]), w = Math.abs(dx * R[0] + dy * R[1]); deep = Math.max(deep, Math.min(k.c.half + 0.35 - u, k.c.hw + 0.35 - w)); }
        if ((me.x - AT[0]) * D[0] + (me.y - AT[1]) * D[1] < -(across ? c.hw : c.half)) past = t;
      }
      out.push({ name, past, deep: +deep.toFixed(3), at: [+(me.x - AT[0]).toFixed(1), +(me.y - AT[1]).toFixed(1)], lost: cs.some(k => k.c.line < 0) });
      for (const k of cs) { k.c.park = null; A.unjam(k.c, true); }
    }
    return out;
  });
  // In the Stop the world's clock stands still and you walk on. The way a wall let you slide along it is kept for a quarter of a second,
  // and by the world's clock that quarter never ended: any press within 17 degrees of the one that met the wall went off along that wall,
  // out on the open street too, and by the area's edge it held you in a corner for good (air on 27 December 2026).
  const st = await p.evaluate(() => {
    const g = window.__game, me = g.player;
    g.hold(true); // (the clock moves by advance() alone; frame() walks you with it held, as the Stop does)
    let at = null; const can = [];
    // (out along each bearing to the first wall, and there the ways that meet it slantwise)
    for (let k = 0; k < 36; k++) {
      const a = k * Math.PI / 18; let x = 561.9, y = -1082.7, z = g.nav.terrain(x, y), hit = false;
      for (let i = 0; i < 200 && !hit; i++) { const q = g.nav.slide(x, y, z, Math.sin(a) * 0.3, Math.cos(a) * 0.3), w = g.nav.walk(q.x, q.y, z, true); if (!w.ok) break; hit = q.hit; if (!hit) { x = q.x; y = q.y; z = w.z; } }
      if (hit) for (const d of [0.5, -0.5, 0.9, -0.9]) can.push({ x, y, z, h: a + d });
    }
    const press = (x, y, z, n) => { Object.assign(me, { x, y, z, h: at.h, mode: 'foot', speed: 0, auto: null, walking: true, round: null }); g.keys.add('KeyW');
      for (let i = 0; i < n; i++) { g.cam.yaw = at.h; g.cam.yawTo = null; g.cam.lastInput = g.t(); if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(1 / 30); } g.keys.delete('KeyW'); };
    // (at a walk: a run stops 26 cm short of a wall, further than the 15 cm the slide is felt for)
    // (the first of them where the press does meet the wall, and is turned along it)
    let met = false, tried = 0;
    for (const c of can) { at = c; me.along = null; tried++; press(at.x, at.y, at.z, 20); if ((met = !!me.along)) break; }
    if (!met) return { no: `no wall to slide along here (${tried} tried, on foot ${me.mode}, on the ground ${me.ground})` };
    // (half a second off the wall with no key, then the same way pressed in the open)
    for (let i = 0; i < 15; i++) g.frame(1 / 30);
    let open = null;
    for (let k = 0; k < 40 && !open; k++) { const x = 561.9 + (k % 8) * 1.5 - 5, y = -1082.7 + Math.floor(k / 8) * 1.5 - 4, z = g.nav.terrain(x, y); let free = true;
      for (let d = 0; d < 5 && free; d += 0.4) for (const a of [-1.2, 0, 1.2]) free = free && g.nav.walk(x + Math.sin(at.h + a) * d, y + Math.cos(at.h + a) * d, z, true).ok; if (free) open = [x, y, z]; }
    if (!open) return { no: 'no open ground here' };
    for (const c of g.cars.C) if (c.line >= 0 && Math.hypot(c.x - open[0], c.y - open[1]) < 60) g.cars.unjam(c, true);
    press(...open, 60);
    const dx = me.x - open[0], dy = me.y - open[1], e = Math.atan2(dx, dy) - at.h;
    return { met, far: Math.hypot(dx, dy), off: Math.abs(Math.atan2(Math.sin(e), Math.cos(e))) * 180 / Math.PI };
  });
  { const ok = !st.no && st.met && st.far > 1.5 && st.off < 6, m = `in the Stop, off a wall and on in the open: ${st.no || (!st.met ? 'the wall was not met' : `${st.far.toFixed(1)} m, ${st.off.toFixed(0)} degrees off the way pressed`)}`; console.log(ok ? 'ok  ' : 'FAIL', 'foot_round:', m); if (!ok) bad.push(m); }
  for (const r of rs) { const ok = !r.no && !r.lost && r.past != null && r.deep < 0.05, m = `${r.name}: ${r.no || (r.lost ? 'its car was taken off the street' : r.past == null ? `held at the car 12 s, ${r.at} m from its middle` : `past it in ${r.past.toFixed(1)} s, ${Math.max(0, r.deep * 100).toFixed(0)} cm into a car at most`)}`; console.log(ok ? 'ok  ' : 'FAIL', 'foot_round:', m); if (!ok) bad.push(m); }
  bad.filter(m => /^pageerror/.test(m)).forEach(m => console.log('FAIL', m));
  await b.close();
  process.exit(bad.length ? 1 : 0);
})();
