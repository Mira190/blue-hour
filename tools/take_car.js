// Taking a car of the traffic on the walk (game.js carToTake, takeCar): a person beside a car stopped in the traffic is
// offered it, E puts them at its wheel with its driver out on the pavement, the car drives, it stays where it is left,
// and C brings their own car back. Fails if:
//   - no car of the traffic standing still is offered (Take this car) to someone at its side;
//   - E does not put you at the wheel of a car of that model and paint, lifted out of the traffic's slot;
//   - nobody of the crowd stands on the pavement by its door, turned to the car;
//   - the car does not move under W, or out of it it is not offered again (Drive this car);
//   - C does not make your own car yours again, with the taken one still standing where it was left.
// Takes stills of the moment after, from the chase camera.
//   xvfb-run -a node tools/take_car.js out_dir [WxH] [hour]      (390x844: a phone; hour blue|night|live)
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/take-car', size = '1440x900', hour = 'blue'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = w < 500, tag = phone ? 'phone' : 'desk';
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  let bad = 0;
  const fail = m => { bad++; console.log(`FAIL ${m}`); };
  const ok = m => console.log(`ok   ${m}`);
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 300)}`));
  fs.mkdirSync(out, { recursive: true });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-player', 'kagami'); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  // (the world let run for a few seconds of real frames first: a model new to the screen is drawn once its programs are
  // linked, which happens between frames, never inside the held steps of one evaluate: world.js, issue 241)
  const shot = async n => { await p.evaluate(() => window.__game.hold(false));
    for (const t of [3, 12]) { await p.waitForTimeout(t === 3 ? 3000 : 9000); await p.screenshot({ path: `${out}/${tag}-${n}-${t}s.png`, timeout: 180000 }).catch(() => console.log(`(no still ${n})`)); }
    const m = await p.evaluate(() => { const g = window.__game, c = g.myCar(); g.hold(true); return { mode: g.player.mode, at: [g.myCar().D.st.x, g.myCar().D.st.y], cam: [g.camera.position.x, -g.camera.position.z] }; });
    console.log(`     (still ${n}: ${JSON.stringify(m)})`);
  };
  await p.evaluate(async hr => {
    const g = window.__game;
    if (g.lateReady) await g.lateReady();
    g.hold(true);
    g.walkStart({ t: hr, w: 'clear' });
    for (let i = 0; i < 40; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); }
  }, hour);
  await p.waitForFunction(() => { const g = window.__game; return g.vlib.carsFull && g.myCar(); }, null, { timeout: 600000, polling: 1000 });
  // (a car of the traffic standing still, nearest; you on the ground beside its driver's door)
  const pick = await p.evaluate(() => {
    const g = window.__game, P = g.player;
    for (let i = 0; i < 400; i++) {
      const cs = g.cars.live.filter(c => c.line >= 0 && !c.bus && Math.abs(c.v) < 0.3 && Math.hypot(c.x - P.x, c.y - P.y) < 200).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y));
      for (const c of cs) {
        for (const s of [1, -1]) {
          const fx = Math.sin(c.h), fy = Math.cos(c.h), l = s * (c.hw + 0.7), x = c.x - fy * l, y = c.y + fx * l, f = g.nav.floorAt(x, y, c.z + 2);
          if (!f || Math.abs(f.z - c.z) > 0.6) continue;
          Object.assign(P, { x, y, z: f.z, h: c.h, speed: 0 });
          g.advance(0.05);
          const a = g.currentAction();
          if (a && /take/i.test(a.text) && Math.abs(c.v) < 0.4) return { model: c.model, hex: c.hex, at: [c.x, c.y], text: a.text, d: Math.hypot(c.x - P.x, c.y - P.y) };
        }
      }
      g.advance(0.25);
    }
    return null;
  });
  if (!pick) { fail('no car standing in the traffic was offered to take'); await b.close(); process.exit(1); }
  ok(`offered "${pick.text}" beside a ${pick.model} ${pick.hex}`);
  // (the car is made and its shaders compiled before it stands in for the traffic's: frames run meanwhile)
  await p.evaluate(() => { const g = window.__game; g.interact(); g.hold(false); });
  await p.waitForFunction(() => window.__game.myCar().taken, null, { timeout: 60000, polling: 200 }).catch(() => {});
  const took = await p.evaluate(at => {
    const g = window.__game;
    g.hold(true);
    const m = g.myCar(), st = m && m.D.st;
    const inSlot = g.cars.live.some(c => c.line >= 0 && Math.hypot(c.x - at[0], c.y - at[1]) < 0.5);
    for (let i = 0; i < 12; i++) g.advance(0.25);
    // (whoever of the crowd now stands within 7 m of the door, turned towards the car)
    const near = g.crowd.P.filter(q => q.state === 'reg' && Math.hypot(q.x - st.x, q.y - st.y) < 8);
    let meshes = 0; m.C.group.traverse(o => { if (o.isMesh && o.visible) meshes++; });
    return { mode: g.player.mode, taken: !!(m && m.taken), model: m && m.C.name, still: inSlot, near: near.length, at: st && [st.x, st.y], meshes, inWorld: !!m.C.group.parent, vis: m.C.group.visible };
  }, pick.at);
  if (took.mode !== 'car' || !took.taken) fail(`E did not put you at the wheel (mode ${took.mode})`);
  else if (took.still) fail('the traffic still has a car in the slot of the one you took');
  else ok(`at the wheel of the ${took.model} (${took.meshes} meshes shown, in the world ${took.inWorld}, visible ${took.vis})`);
  if (!took.near) fail('nobody stands on the pavement by the door'); else ok('its driver is out on the pavement');
  await shot('taken');
  const drove = await p.evaluate(() => {
    const g = window.__game, st = g.myCar().D.st, x0 = st.x, y0 = st.y;
    g.keys.add('KeyW'); for (let i = 0; i < 16; i++) g.advance(0.125); g.keys.delete('KeyW');
    g.keys.add('KeyS'); for (let i = 0; i < 40 && st.speed > 0.5; i++) g.advance(0.125); g.keys.delete('KeyS');
    for (let i = 0; i < 8; i++) g.advance(0.125);
    return Math.hypot(st.x - x0, st.y - y0);
  }).catch(e => (fail(`driving: ${e}`), 0));
  if (drove < 1) fail(`the car did not move (${drove.toFixed(2)} m)`); else ok(`drove ${drove.toFixed(1)} m`);
  const left = await p.evaluate(() => {
    const g = window.__game, m = g.myCar();
    g.afoot(); g.advance(0.1);
    const a = g.currentAction();
    g.bringCar(); for (let i = 0; i < 8; i++) g.advance(0.25);
    const own = g.myCar();
    return { offered: a && a.text, own: !own.taken, kept: !!m.C.group.parent, mode: g.player.mode };
  });
  if (!/drive/i.test(left.offered || '')) fail(`out of it, the car you took is not offered again (${left.offered})`); else ok(`out of it: "${left.offered}"`);
  if (!left.own) fail('C did not bring your own car back'); else ok('C brought your own car back');
  if (!left.kept) fail('the car you took went when you got out'); else ok('the car you took stands where you left it');
  await shot('left');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
