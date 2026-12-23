// The people a player stands among, as a player sees them (issues 174, 321 and 322): stills of the Scramble's kerb crowd,
// dry, at dusk and at night, from the walker's own camera and then with the world held and the lens gone round the same
// people: a group at four metres, faces at two, hands and shoes. Looked at beside photographs of that crowd, it is where
// the list of what gives them away is made; nothing is judged here (tools/crowd_whole.js and tools/kerb_twins.js judge).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/people_near.js out_dir [WxH, 1440x900]     (a width under 500: a phone, touch, the low tier)
//   TIMES=dusk@16:50,night@19:30   DPR (a phone's 2)   TIER   QUERY   IN=metres short of the crowd's middle (1.2)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const fs = require('fs');
const [,, out = '/tmp/people-near', size = '1440x900'] = process.argv;
const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, tag = phone ? 'phone' : 'desktop';
const TIMES = (process.env.TIMES || 'dusk@16:50,night@19:30').split(',').map(s => { const [k, t] = s.split('@'), [a, b] = t.split(':').map(Number); return [k, a * 60 + b]; });
(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +process.env.DPR || (phone ? 2 : 1), hasTouch: phone, isMobile: phone });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 300)}`));
  fs.mkdirSync(out, { recursive: true });
  const T0 = Date.now(), at = () => `${((Date.now() - T0) / 1000).toFixed(0)} s`;
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1&overture=0${process.env.QUERY || ''}#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 600000 }); // wall-clock: the map's load
  await startPlay(p, { asIs: true });
  await p.evaluate(async () => {
    const g = window.__game;
    for (let i = 0; i < 200 && g.arriving && g.arriving(); i++) { g.settleArrival(); g.advance(0.1); }
    if (g.cine && g.cine.active) g.cine.skip();
    await new Promise(ok => { const t0 = Date.now(); const f = () => (!g.hero || g.hero().levels.every(q => q.state !== 'loading') || Date.now() - t0 > 300000 ? ok() : setTimeout(f, 500)); f(); });
  });
  await p.addStyleTag({ content: '#g-hud,.g-hud,#g-toast,#g-caption,.tour,#g-onboard,#g-tour,#g-area,#g-photo{visibility:hidden!important}' });
  console.log(`loaded, ${at()}`);
  // frames with the page's tasks let run between them, until nobody near waits for their character
  const settle = async n => { for (let k = 0; k < 240; k++) { const st = await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 2; i++) { g.player.speed = 0; g.frame(1 / 30); } const R = g.crowdDraw(), I = R.nearInfo(); let cold = 0; for (const r of R.active.values()) if (r.cold) cold++; return I.unloaded + I.capped + cold; }); if (!st && k >= n) return k; await p.waitForTimeout(120); } return 240; };
  const still = async name => { await p.screenshot({ path: `${out}/${tag}-${name}.png`, timeout: 180000 }); console.log(`${tag}-${name}, ${at()}`); };
  for (const [name, min] of TIMES) {
    const got = await p.evaluate(async ([min, IN]) => {
      const g = window.__game, pl = g.player, nav = g.nav, P = g.crowd.P;
      if (g.photoMode) g.photoMode(false);
      g.setClock(g.clock.y, 11, 21, min); g.clock.scale = 1; if (g.crowdAuto) g.crowdAuto(true);
      if (g.weather) g.weather.set('clear', { now: true });
      const put = (x, y, h) => { pl.x = x; pl.y = y; const f = nav.floorAt(x, y, nav.terrain(x, y) + 1); pl.z = f ? f.z : nav.terrain(x, y); pl.h = h; pl.vz = 0; pl.ground = true; pl.mode = 'foot'; pl.speed = 0;
        Object.assign(g.cam, { mode: 'chase', yaw: h, yawTo: null, pitchTo: null, distTo: 0, tilt: 0, snap: true, lastInput: -10 }); };
      put(377.0, -1013.2, Math.atan2(359.4 - 377.0, -983.0 + 1013.2));
      const waiting = () => { const w = []; for (let i = 0; i < g.crowd.active; i++) { const q = P[i]; if (q.pz && q.ph === 'wait' && Math.hypot(q.x - pl.x, q.y - pl.y) < 15) w.push(q); } return w; };
      let w = [], k = 0;
      for (; k < 240 && w.length < 14; k++) { pl.speed = 0; g.advance(0.5); w = waiting(); if (k % 4 === 3) await new Promise(r => setTimeout(r, 5)); }
      if (!w.length) return { n: 0 };
      const cx = w.reduce((a, q) => a + q.x, 0) / w.length, cy = w.reduce((a, q) => a + q.y, 0) / w.length, h = Math.atan2(cx - pl.x, cy - pl.y);
      put(cx - IN * Math.sin(h), cy - IN * Math.cos(h), h);
      return { n: w.length, t: k / 2 };
    }, [min, +(process.env.IN || 1.2)]);
    console.log(`${name}: ${JSON.stringify(got)}, ${at()}`);
    await settle(8);
    await still(`${name}-walk`);
    const who = await p.evaluate(() => {
      const g = window.__game, c = g.camera, P = g.crowd.P, R = g.crowdDraw(), near = [];
      for (let i = 0; i < Math.min(g.crowd.active, P.length); i++) { const q = P[i]; if (q.rx == null || !R.shows(i) || (q.av ?? q.v ?? 0) > 0.15) continue; near.push({ i, x: q.rx, y: q.ry, z: q.rz, h: q.h, d: Math.hypot(q.rx - c.position.x, q.ry + c.position.z), far: q.far, dress: q.dress }); }
      near.sort((a, b) => a.d - b.d); return near.filter(q => q.d > 2.5).slice(0, 8);
    });
    console.log(`  near: ${who.map(q => `${q.far}/${q.dress} ${q.d.toFixed(1)} m`).join(', ')}`);
    if (!who.length) continue;
    await p.evaluate(() => window.__game.photoMode(true));
    const look = async (q, up, dist, pitch, fov, side, label) => {
      await p.evaluate(([q, up, dist, pitch, fov, side]) => { const g = window.__game; g.photo.focus.set(q.x, q.z + up, -q.y); g.photo.anchor.copy(g.photo.focus); Object.assign(g.photo, { az: Math.PI - q.h + side, pitch, dist, fov, turn: false, fstop: 11 }); }, [q, up, dist, pitch, fov, side]);
      await settle(14); await still(`${name}-${label}`);
    };
    await look(who[0], 1.25, 4.2, 0.05, 45, 0.4, 'group');
    await look(who[2] || who[0], 1.4, 2.4, 0.03, 30, 0.5, 'faces');
    await look(who[4] || who[0], 1.4, 2.4, 0.03, 30, -0.5, 'faces2');
    await look(who[1] || who[0], 0.85, 2.2, 0.05, 34, 0.7, 'hands');
    await p.evaluate(() => window.__game.photoMode(false));
  }
  await b.close();
})().catch(e => { console.log(`FAIL ${e.stack || e}`); process.exit(1); });
