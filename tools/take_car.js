// Taking a car of the traffic on the walk (game.js carToTake, takeCar): a person beside a car stopped in the traffic is
// offered it, E puts them at its wheel with its driver out on the pavement, the car drives, it stays where it is left,
// and C brings their own car back. Fails if:
//   - no car of the traffic standing still is offered (Take this car) to someone at its side;
//   - E does not put you at the wheel of a car of that model and paint, lifted out of the traffic's slot;
//   - standing beside it, the whole car and its driver are not made ready before E (game.js prepCar), or E does not put
//     you at the wheel at once, in the same step, with no wait for the car to be made;
//   - its driver is not out of the seat on the road beside the door, calling after you in Japanese (a bubble over their
//     head, its subtitle in English under it), then back on the pavement turned to the car (taken.js);
//   - within sight of the koban, its officer has not noticed (koban.js note 'take'), or the mark is not forgotten once
//     you are out of the car (the people turned to it and the horns behind are counted, not asked for: a car at the
//     head of an empty lane has nobody behind it);
//   - the car does not move under W, or out of it it is not offered again (Drive this car);
//   - C does not make your own car yours again, with the taken one still standing where it was left.
// Takes stills of the moment after, from the chase camera.
//   xvfb-run -a node tools/take_car.js out_dir [WxH] [hour]      (390x844: a phone; hour blue|night|live)
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/take-car', size = '1440x900', hour = 'blue'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, tag = phone ? 'phone' : 'desk';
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
          if (a && a.car === c && Math.abs(c.v) < 0.4) return { model: c.model, hex: c.hex, at: [c.x, c.y], text: a.text, d: Math.hypot(c.x - P.x, c.y - P.y) };
        }
      }
      g.advance(0.25);
    }
    return null;
  });
  if (await p.evaluate(() => !!(window.__game.stopFx && window.__game.stopFx.airShown))) fail('on the walk, the story\'s air (its leaves and pigeons, stopfx.js) is shown'); else ok('no story\'s air on the walk');
  if (!pick) { fail('no car standing in the traffic was offered to take'); await b.close(); process.exit(1); }
  ok(`offered "${pick.text}" beside a ${pick.model} ${pick.hex}`);
  // (the car and its driver made and warmed as you came near: the page's frames run meanwhile, the world held, so that the
  // car you stand by is still there)
  const key = `${pick.model}|${pick.hex}|`;
  const t0 = Date.now();
  const ready = await p.waitForFunction(k => (window.__game.takePreps() || []).some(q => q.key.startsWith(k) && q.ready), key, { timeout: 120000, polling: 250 }).then(() => true, () => false);
  const prep = await p.evaluate(() => window.__game.takePreps());
  if (!ready) fail(`standing beside it, its car was not made ready (${JSON.stringify(prep)})`);
  else ok(`made ready beside it in ${((Date.now() - t0) / 1000).toFixed(1)} s, its driver at the wheel: ${JSON.stringify(prep)}`);
  const took = await p.evaluate(at => {
    const g = window.__game;
    g.hold(true);
    const a = g.currentAction();
    if (!a || !a.car) return { lost: a ? a.text : null };
    g.interact();
    const m = g.myCar(), st = m && m.D.st, now = { mode: g.player.mode, taken: !!(m && m.taken) }; // (at once: in the same step)
    const inSlot = g.cars.live.some(c => c.line >= 0 && Math.hypot(c.x - at[0], c.y - at[1]) < 0.5);
    let meshes = 0; m.C.group.traverse(o => { if (o.isMesh && o.visible) meshes++; });
    return { now, mode: g.player.mode, taken: !!(m && m.taken), model: m && m.C.name, still: inSlot, at: st && [st.x, st.y], meshes, inWorld: !!m.C.group.parent, vis: m.C.group.visible, koban: g.koban() && { ...g.koban().state }, kd: g.koban() ? Math.hypot(g.koban().at[0] - st.x, g.koban().at[1] - st.y) : null, street: { ...g.taken().state } };
  }, pick.at);
  if (took.lost !== undefined) fail(`by the time it was ready, the car was no longer offered ("${took.lost}")`);
  else if (!took.now.taken || took.now.mode !== 'car') fail(`E did not put you at the wheel at once (mode ${took.now.mode})`);
  else if (took.still) fail('the traffic still has a car in the slot of the one you took');
  else ok(`at the wheel of the ${took.model} at once (${took.meshes} meshes shown, in the world ${took.inWorld}, visible ${took.vis})`);
  if (took.street) console.log(`     (the street: ${took.street.heads} turned to it, ${took.street.honks} horns behind; the koban ${took.kd != null ? took.kd.toFixed(0) + ' m off' : 'none'})`);
  if (took.kd != null && took.kd < 90) { if (!(took.koban && took.koban.stage >= 1 && took.koban.took)) fail(`taken ${took.kd.toFixed(0)} m from the koban, its officer did not notice (${JSON.stringify(took.koban)})`); else ok('the koban\'s officer noticed'); }
  // its driver's door open as they get out (cars.js doorFor, taken.js; issue 288), a still of it, and shut once they are out
  const door0 = await p.evaluate(() => { const g = window.__game, C = g.myCar().C; g.advance(0.45); return { has: !!C.hasDoor, open: +C.door().toFixed(2), model: C.name }; });
  if (door0.has) { await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${tag}-door.png`, timeout: 180000 }).catch(() => console.log('(no still door)')); }
  // its driver: out of the seat, calling after you, then on the pavement turned to the car (taken.js)
  const drv = await p.evaluate(() => {
    const g = window.__game, T = g.taken(), out = [];
    for (let i = 0; i < 20; i++) { g.advance(0.1); const d = T.driver; if (i === 1 || i === 6 || i === 12) out.push(d ? { phase: T.state.phase, x: +d.x.toFixed(2), y: +d.y.toFixed(2) } : null); }
    const el = document.querySelector('.g-taken-say');
    return { out, said: T.state.said, bubble: el ? { ja: el.querySelector('span').textContent, sub: el.querySelector('small').textContent, op: el.style.opacity } : null, phase: T.state.phase };
  });
  if (!drv.said || !/[\u3040-\u30ff]/.test(drv.said)) fail(`its driver did not call after you in Japanese (${JSON.stringify(drv)})`);
  else if (!drv.bubble || drv.bubble.op !== '1' || !drv.bubble.sub) fail(`no bubble over the driver with its subtitle (${JSON.stringify(drv.bubble)})`);
  else ok(`its driver out of the seat (${drv.out.map(o => o && o.phase).join(' > ')}), calling "${drv.bubble.ja}" / "${drv.bubble.sub}"`);
  const door1 = await p.evaluate(() => +window.__game.myCar().C.door().toFixed(2));
  if (!door0.has) fail(`the ${door0.model} you took has no door of its own to open (cars.js: its model's door node, blender/build_vehicles.py)`);
  else if (door0.open < 0.9 || door1 > 0.05) fail(`its driver's door: ${door0.open} open as they got out (want 1), ${door1} two seconds on (want shut)`);
  else ok(`its driver's door open as they got out (${door0.open}), shut again two seconds on (${door1})`);
  await shot('taken');
  const later = await p.evaluate(() => { const g = window.__game, T = g.taken(), d = T.driver, m = g.myCar().D.st; for (let i = 0; i < 30; i++) g.advance(0.1); return d ? { phase: T.state.phase, fromCar: Math.hypot(T.driver.x - m.x, T.driver.y - m.y) } : null; });
  if (!later || later.fromCar < 1.4) fail(`its driver did not step back from the car (${JSON.stringify(later)})`); else ok(`its driver back on the pavement, ${later.fromCar.toFixed(1)} m from the car (${later.phase})`);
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
