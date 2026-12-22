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
  for (const r of rs) { const ok = !r.no && !r.lost && r.past != null && r.deep < 0.05, m = `${r.name}: ${r.no || (r.lost ? 'its car was taken off the street' : r.past == null ? `held at the car 12 s, ${r.at} m from its middle` : `past it in ${r.past.toFixed(1)} s, ${Math.max(0, r.deep * 100).toFixed(0)} cm into a car at most`)}`; console.log(ok ? 'ok  ' : 'FAIL', 'foot_round:', m); if (!ok) bad.push(m); }
  bad.filter(m => /^pageerror/.test(m)).forEach(m => console.log('FAIL', m));
  await b.close();
  process.exit(bad.length ? 1 : 0);
})();
