// The flat (web/game/home.js; docs/HOME.md), played on the walk as a person would. Sets out on the walk from the title,
// goes to the building's door on the street, and fails if:
//   - the flat is not fetched within its load_m of the building, or its floors are not in the walking grid;
//   - walking up to the entrance, its glass doors do not open before you reach them, or you cannot walk into the hall;
//   - at the lift nothing offers to go up, or pressed, you are not on the sixth floor's corridor, on its floor, with the
//     lift's doors open behind you;
//   - walking up to the flat's door it does not open, or you cannot walk into the genkan; coming in does not say one line;
//   - any of the flat's offers (the light, the lamp, the curtains, the kettle and the tea, the noodles and the washing up,
//     the shower, the futon laid and slept on, folded) is not offered where it is, or done does not leave what it should;
//     sleeping does not bring the clock to the next hour;
//   - the sofa does not offer to sit by the window, seated the lens is not inside the room looking out at the crossing, or
//     E does not stand you up;
//   - turned round in the room, the lens ever stands outside the flat's walls or over its ceiling;
//   - the page opened again does not have the flat as it was left (the lights, the curtains, the futon, the bowl);
//   - down the lift and out of the door, walked away, the model is not let go and its floors taken out of the grid.
// STILLS=1: stills from inside at the window, the corridor, the hall and the street looking up, into out/.
//   xvfb-run -a node tools/home_play.js [out] [WxH] [hour]
const { chromium } = require('playwright');
const { worldFor } = require('./world_wait');
const fs = require('fs');
const [,, out = '/tmp/home-play', size = '1440x900', hour = '19:10'] = process.argv;
const [VW, VH] = size.split('x').map(Number);
const phone = VW < 600;
const errors = [];
const fail = m => { errors.push(m); console.log('FAIL', m); };
const ok = m => console.log('ok  ', m);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext(phone ? { viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: VW, height: VH } });
  await ctx.addInitScript(() => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ } });
  // (every toast as it is shown, kept: a toast is gone again in a few seconds of the page's clock)
  await ctx.addInitScript(() => { window.__toasts = []; new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.textContent) window.__toasts.push(n.textContent); }).observe(document, { childList: true, subtree: true }); });
  let p = await ctx.newPage();
  const watch = pg => { pg.on('pageerror', e => fail('page error: ' + String(e).slice(0, 300))); pg.on('console', m => { if (m.type() === 'error' || /flat/i.test(m.text())) console.log('console:', m.text().slice(0, 300)); }); };
  watch(p);
  const URL = `http://localhost:${process.env.PORT || 8800}/?overture=0&lang=en`;
  async function setOut(pg) {
    await pg.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await pg.waitForFunction('window.__game', null, { timeout: 600000 });
    await pg.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
    await pg.waitForTimeout(2500); await pg.keyboard.press('Space'); await pg.waitForTimeout(1600);
    await pg.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await pg.waitForTimeout(3000);
    await pg.evaluate(h => window.__game.walkStart({ t: h, w: 'clear' }), hour);
    await pg.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
    await pg.waitForTimeout(8000); await pg.keyboard.press('Space'); await pg.waitForTimeout(4000);
  }
  await setOut(p);
  const G = (fn, a) => p.evaluate(fn, a);
  // (the walk's first call, a passer's word: put away, as a player would answer it, before each step)
  const prompt = () => G(() => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); const a = g.currentAction(); return a ? a.text : ''; });
  const frames = (n = 8, dt = 0.05) => G(([n, dt]) => { for (let i = 0; i < n; i++) window.__game.frame(dt); }, [n, dt]);
  // stand at a spot of the plan, facing it (z from its floor)
  const standAt = (name, back = 0) => G(([name, back]) => {
    const g = window.__game, H = g.home(), s = H.spot(name); // (the plan's, or the furniture's where it stands: home.js spotsNow)
    const [fx, fy] = s.face || [0, 1];
    Object.assign(g.player, { mode: 'foot', x: s.at[0] - fx * back, y: s.at[1] - fy * back, z: H.z6 + s.at[2], h: Math.atan2(fx, fy), speed: 0, vz: 0, auto: null });
    g.cam.yaw = g.player.h; g.cam.snap = true;
    if (g.dlg.open && g.dlg.quit) g.dlg.quit();
    for (let i = 0; i < 6; i++) g.frame(0.05);
    return { room: H.room, z: g.player.z };
  }, [name, back]);
  // walk forward (W held) for secs of the game's time, a frame of 1/20 s at a time
  // (the key held down as a person holds it: the page's own frames walk you, at whatever pace it draws)
  const ready = () => worldFor(p, () => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); return !g.dlg.open && !g.cine.active && !g.arriving(); }, null, { timeout: 90000, polling: 300 }).catch(() => {});
  // (yaw: a hand on the view, held towards where you walk, as a player steers)
  // (on a phone the stick, pushed up by touch, as tools/walk_play.js walks it; on a desktop the key)
  let cdp = null;
  const hold = async on => {
    if (!phone) return on ? p.keyboard.down('KeyW') : p.keyboard.up('KeyW');
    const j = await p.locator('#gt-joy').boundingBox();
    if (!j) return fail('no stick on the phone');
    if (!cdp) cdp = await ctx.newCDPSession(p);
    const cx = j.x + j.width / 2, cy = j.y + j.height / 2;
    if (!on) return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
    for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx, y: cy - i * 6, id: 1 }] }); await p.waitForTimeout(40); }
  };
  const walkOn = async (secs, yaw = null) => {
    await ready();
    if (phone && yaw !== null) { // (to a point 4 m on along yaw, as the game walks you up to a door: player.auto)
      return G(async ([secs, yaw]) => { const g = window.__game, me = g.player, tr = []; let done = false;
        me.auto = { x: me.x + Math.sin(yaw) * 4, y: me.y + Math.cos(yaw) * 4, t: 0, then: () => { done = true; } };
        for (let i = 0; i < secs * 20 && !done; i++) { if (me.auto) me.auto.t = Math.min(me.auto.t, 1); g.frame(0.05); if (i % 10 === 9) { tr.push([+me.x.toFixed(1), +me.y.toFixed(1)]); await new Promise(r => setTimeout(r, 0)); } }
        me.auto = null; for (let i = 0; i < 4; i++) g.frame(0.05);
        return { at: [me.x, me.y, me.z], room: g.home().room, trace: tr }; }, [secs, yaw]);
    }
    await hold(true); const trace = await G(async ([n, yaw]) => { const g = window.__game, tr = []; for (let i = 0; i < n; i++) { if (yaw !== null) { g.cam.yaw = yaw; g.cam.yawTo = null; g.cam.lastInput = g.t(); } g.frame(0.05); if (i % 10 === 9) { tr.push([+g.player.x.toFixed(1), +g.player.y.toFixed(1), +g.player.h.toFixed(2), +g.cam.yaw.toFixed(2)]); await new Promise(r => setTimeout(r, 0)); } } return tr; }, [secs * 20, yaw]); await hold(false); await frames(4); return G(() => { const g = window.__game; return { at: [g.player.x, g.player.y, g.player.z], room: g.home().room, mode: g.player.mode, dlg: g.dlg.open, holds: !!g.dlg.holds, cine: g.cine.active && g.cine.label, arriving: g.arriving() }; }).then(r => Object.assign(r, { trace })); };
  const idle = () => p.waitForFunction(() => !window.__game.home().busy, null, { timeout: 60000, polling: 250 }).then(() => frames(4));
  const press = async () => { await p.keyboard.press('KeyE'); await p.waitForTimeout(200); await frames(4); };
  const still = async name => { if (!process.env.STILLS) return; await frames(10); await p.waitForTimeout(600); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 85 }); };

  // ---- to the building, and the flat fetched
  const door = await G(async () => {
    const g = window.__game;
    for (let i = 0; i < 200 && !(g.home() && g.home().plan); i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
    const H = g.home(); if (!H || !H.plan) return null;
    const o = H.plan.door_out;
    g.spawn([o[0], o[1] - 4]);
    for (let i = 0; i < 400 && !H.loaded; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
    return { loaded: H.loaded, plan: !!H.plan, out: o, hall: H.plan.spots.lift_up.at };
  });
  if (!door || !door.loaded) { fail(`the flat was not fetched at its door (${JSON.stringify(door)})`); await b.close(); process.exit(1); }
  ok('the flat fetched near its building');
  const inGrid = await G(() => { const g = window.__game, H = g.home(), s = H.plan.spots.lift_up; return g.nav.roomAt(s.at[0], s.at[1], H.z6 + s.at[2], -0.6, 0.6); });
  if (!inGrid || inGrid.name !== 'hall') fail(`the hall's floor is not in the walking grid (${JSON.stringify(inGrid)})`); else ok('its floors in the walking grid');
  if (process.env.HOME_ONLY === 'probe') {
    console.log(JSON.stringify(await G(() => { const g = window.__game, H = g.home(), o = H.plan.door_out, s = H.plan.spots.lift_up, a = Math.atan2(s.at[0] - o[0], s.at[1] - o[1]), out = [];
      for (let d = -2; d <= 2; d += 0.25) { const x = o[0] + Math.sin(a) * d, y = o[1] + Math.cos(a) * d, z = H.z6 - 17.75, f = g.nav.floorAt(x, y, z), w = g.nav.walk(x, y, z, true); out.push([d, f && f.kind, f && +f.z.toFixed(2), w.ok || w.why, g.bounds() && g.bounds().inside ? g.bounds().inside(x, y) : '-']); }
      const d = H.plan.doors.find(q => q.id === 'front'), n = H.plan.spots.lift_down.face, out2 = [];
      for (let t = 1.4; t >= -1.2; t -= 0.2) { const x = d.at[0] + n[0] * t, y = d.at[1] + n[1] * t, z = H.z6 - 0.15, f = g.nav.floorAt(x, y, z), w = g.nav.walk(x, y, z, true); out2.push([+t.toFixed(1), f && f.kind, f && +f.z.toFixed(2), w.ok || w.why]); }
      return { hall: out, front: out2, bounds: !!g.bounds() }; })));
    await b.close(); process.exit(0);
  }
  // ---- in at the street door: face it from 2 m out and walk (once the walk's arrival has let go of the view)
  await ready();
  await G(() => { const g = window.__game, H = g.home(), o = H.plan.door_out, s = H.plan.spots.lift_up, a = Math.atan2(s.at[0] - o[0], s.at[1] - o[1]);
    Object.assign(g.player, { x: o[0] - Math.sin(a) * 2, y: o[1] - Math.cos(a) * 2, h: a, mode: 'foot', speed: 0 }); const f = g.nav.floorAt(g.player.x, g.player.y, g.nav.terrain(g.player.x, g.player.y) + 1); g.player.z = f.z; g.cam.yaw = a; g.cam.snap = true; for (let i = 0; i < 6; i++) g.frame(0.05); });
  await still('street-door');
  const hallIn = await walkOn(8, await G(() => { const g = window.__game, H = g.home(), o = H.plan.door_out, s = H.plan.spots.lift_up; return Math.atan2(s.at[0] - o[0], s.at[1] - o[1]); }));
  if (hallIn.room !== 'hall') fail(`walking at the street door did not take you into the hall (${JSON.stringify(hallIn)})`); else ok('walked in at the street door');
  // ---- up in the lift
  await standAt('lift_up', 0.3);
  const up = await prompt();
  const NUM = await G(() => window.__game.home().plan.number);
  if (!new RegExp(`Up to ${NUM}`).test(up)) fail(`at the lift, "${up}"`); else ok(`at the lift: "${up}"`);
  await press();
  await idle(); await p.waitForTimeout(1500);
  await frames(30);
  const six = await G(() => { const g = window.__game, H = g.home(); return { room: H.room, z: g.player.z, z6: H.z6, busy: !!H.busy }; });
  if (six.room !== 'corridor' || Math.abs(six.z - (six.z6 - 0.15)) > 0.1) fail(`up the lift, not on the sixth floor's corridor (${JSON.stringify(six)})`); else ok('up the lift on the sixth floor');
  await still('corridor');
  // ---- to the flat's door and in
  await G(() => { const g = window.__game, H = g.home(), d = H.plan.doors.find(q => q.id === 'front'), s = H.plan.spots.lift_down, n = s.face;
    // (from the corridor's middle, a step out from the door, facing it: n points from the door to the lift, so -n)
    Object.assign(g.player, { x: d.at[0] + n[0] * 0.95, y: d.at[1] + n[1] * 0.95, z: H.z6 - 0.15, h: Math.atan2(-n[0], -n[1]), mode: 'foot', speed: 0 }); g.cam.yaw = g.player.h; g.cam.snap = true; for (let i = 0; i < 4; i++) g.frame(0.05); });
  const dopen = await walkOn(6, await G(() => window.__game.player.h));
  const toast = await p.waitForFunction(n => { const t = (window.__toasts || []).filter(x => x.length < 200 && x.includes(n)).slice(-1)[0]; return t || false; }, NUM, { timeout: 8000, polling: 200 }).then(h => h.jsonValue()).catch(() => '');
  if (!['genkan', 'kitchen', 'room'].includes(dopen.room)) fail(`walking at the flat's door did not take you in (${JSON.stringify(dopen)})`); else ok(`in at the door (${dopen.room})`);
  if (!new RegExp(NUM).test(toast)) fail(`coming in said nothing ("${toast.slice(0, 200)}")`); else ok(`coming in: "${toast.slice(0, 120)}"`);
  // ---- the lens kept inside the flat's walls, turned all the way round at every spot of the flat and the building
  // (the room's middle alone was looked at, and the lens left the flat by the kitchen: the corridor is 1.5 m wide)
  const lens = await G(() => {
    const g = window.__game, H = g.home(), S = Object.fromEntries(['curtains', 'hob', 'kettle', 'sink', 'shower', 'futon', 'switch', 'lamp', 'mirror', 'lift_down', 'arrive6', 'lift_up'].map(n => [n, H.spot(n)])), bad = [];
    const at = [['room', S.curtains.at, -1.6, S.curtains.face], ...['hob', 'kettle', 'sink', 'shower', 'futon', 'switch', 'lamp', 'mirror', 'lift_down', 'arrive6', 'lift_up'].filter(n => S[n]).map(n => [n, S[n].at, 0, S[n].face || [0, 1]])];
    for (const [name, p, back, f] of at) {
      Object.assign(g.player, { x: p[0] + f[0] * back, y: p[1] + f[1] * back, z: H.z6 + p[2], mode: 'foot', speed: 0, auto: null });
      for (let a = 0; a < 16; a++) {
        g.cam.yaw = a / 16 * Math.PI * 2; g.cam.lastInput = g.t(); for (let i = 0; i < 12; i++) g.frame(0.05);
        const c = g.camera.position, x = c.x, y = -c.z, z = c.y, r = g.nav.roomAt(x, y, z - 1.2, -2.6, 0.3);
        const street = name === 'lift_up' && !r && g.nav.buildingId(x, y) < 0 && Math.abs(z - (H.z6 + p[2]) - 1.6) < 2; // (in the hall the lens may stand out on the pavement, through the street door behind you)
        if ((!r && !street) || (r && z > r.ceil - 0.05)) bad.push({ at: name, yaw: +(a / 16 * 360).toFixed(0), x: +x.toFixed(2), y: +y.toFixed(2), z: +(z - H.z6).toFixed(2), r: r && r.name, me: g.nav.roomAt(g.player.x, g.player.y, g.player.z, -0.6, 0.6)?.name });
      }
    }
    return bad;
  });
  if (lens.length) fail(`turned round at the flat's spots, the lens left the flat ${lens.length} times: ${JSON.stringify(lens.slice(0, 6))}`); else ok('the lens stays inside the walls at every spot');
  // ---- what can be done where
  const st = () => G(() => JSON.parse(JSON.stringify(window.__game.home().state)));
  const want = async (spot, re, what) => { await standAt(spot); const t = await prompt(); if (!re.test(t)) { fail(`${what}: at ${spot}, "${t}"`); return false; } await press(); return true; };
  let s0 = await st();
  if (await want('switch', /light (on|off)/, 'the light')) { const s1 = await st(); if (s1.lights.ceiling === s0.lights.ceiling) fail('the switch did not change the light'); else ok('the light switched'); }
  s0 = await st();
  if (await want('lamp', /lamp (on|off)/, 'the lamp')) { const s1 = await st(); if (s1.lights.lamp === s0.lights.lamp) fail('the lamp did not change'); else ok('the lamp switched'); }
  s0 = await st();
  if (await want('curtains', /curtains/, 'the curtains')) { await frames(60); const s1 = await st(); if (s1.curtains === s0.curtains) fail('the curtains did not change'); else ok('the curtains drawn or opened'); }
  if (await want('kettle', /kettle/, 'the kettle')) {
    await idle();
    const t = await prompt();
    if (!/tea to the table/.test(t)) fail(`after the kettle, "${t}"`); else { await press(); const s1 = await st(); if (s1.mug !== 'table') fail('the tea was not taken to the table'); else ok('tea made and taken to the table'); }
  }
  if (await want('hob', /noodles/, 'the noodles')) { await idle(); const s1 = await st(); if (s1.bowl !== 'table' || s1.needs.food > 0.01) fail(`the noodles left ${JSON.stringify(s1)}`); else ok('a bowl of noodles on the table'); }
  await still('room-supper');
  if (await want('sink', /Wash up/, 'the washing up')) { await idle(); const s1 = await st(); if (s1.bowl || s1.tea) fail('the washing up left the bowl'); else ok('washed up'); }
  if (await want('shower', /shower/, 'the shower')) { await idle(); const s1 = await st(); if (s1.needs.wash > 0.01) fail('the shower did not wash'); else ok('showered'); }
  s0 = await st();
  if (s0.futon !== 'laid') { if (await want('futon', /Lay out the futon/, 'the futon')) { const s1 = await st(); if (s1.futon !== 'laid') fail('the futon was not laid'); else ok('the futon laid'); } }
  const before = await G(() => window.__game.clock.min);
  if (await want('futon', /Sleep until/, 'sleep')) { await idle(); const after = await G(() => window.__game.clock.min); const hourNext = (Math.floor(before / 60) + 1) * 60 % 1440; if (Math.abs(after - hourNext) > 3) fail(`slept from ${before} to ${after}, not the next hour (${hourNext})`); else ok(`slept to the next hour (${Math.round(before)} -> ${Math.round(after)})`); }
  // ---- the sofa at the window
  await G(() => { const g = window.__game, s = g.perch.list.find(q => q.home); Object.assign(g.player, { x: s.at[0] + s.face[0] * 0.9, y: s.at[1] + s.face[1] * 0.9, z: s.z, mode: 'foot', speed: 0, h: Math.atan2(-s.face[0], -s.face[1]) }); for (let i = 0; i < 4; i++) g.frame(0.05); });
  const sit = await prompt();
  if (!/Sit by the window/.test(sit)) fail(`by the sofa, "${sit}"`);
  else {
    await press(); await frames(30);
    const seat = await G(() => { const g = window.__game, H = g.home(), c = g.camera, d = new THREE.Vector3(); c.getWorldDirection(d); const s = H.plan.sofa, lk = Math.atan2(s.look[0] - c.position.x, s.look[1] + c.position.z), yaw = Math.atan2(d.x, -d.z); const r = g.nav.roomAt(c.position.x, -c.position.z, c.position.y - 1.2, -2.6, 0.3); return { mode: g.player.mode, room: r && r.name, off: Math.abs(Math.atan2(Math.sin(yaw - lk), Math.cos(yaw - lk))) }; });
    if (seat.mode !== 'seat' || seat.room !== 'room' || seat.off > 0.6) fail(`on the sofa: ${JSON.stringify(seat)}`); else ok('seated by the window, the lens in the room on the crossing');
    await still('sofa');
    await press(); await frames(10);
    if (await G(() => window.__game.player.mode) !== 'foot') fail('E did not stand you up off the sofa'); else ok('stood up off the sofa');
  }
  await standAt('curtains', 1.2); await G(() => { const g = window.__game; g.cam.yaw = g.player.h; g.cam.pitch = 0.05; }); await still('window');
  // ---- remembered: the page again
  const kept = await st();
  await p.close(); p = await ctx.newPage(); watch(p); cdp = null;
  await setOut(p);
  const again = await G(async () => { const g = window.__game; for (let i = 0; i < 100 && !(g.home() && g.home().plan); i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); } return JSON.parse(JSON.stringify(g.home().state)); });
  const diff = ['curtains', 'futon', 'bowl', 'mug'].filter(k => kept[k] !== again[k]).concat(['ceiling', 'lamp'].filter(k => kept.lights[k] !== again.lights[k]));
  if (diff.length) fail(`opened again, the flat was not as left: ${diff.join(', ')}`); else ok('opened again, the flat as it was left');
  // ---- out, and away: let go
  const away = await G(async () => { const g = window.__game, H = g.home(), o = H.plan.door_out; g.spawn([o[0], o[1] - 3]); for (let i = 0; i < 300 && !H.loaded; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); } const was = H.loaded; g.spawn([o[0] + 60, o[1] - 160]); for (let i = 0; i < 20; i++) g.frame(0.05); return { was, now: H.loaded, grid: !!g.nav.roomAt(H.plan.spots.lift_up.at[0], H.plan.spots.lift_up.at[1], H.z6 + H.plan.spots.lift_up.at[2], -0.6, 0.6) }; });
  if (!away.was || away.now || away.grid) fail(`walked away, the flat was not let go (${JSON.stringify(away)})`); else ok('walked away, the flat let go');
  if (process.env.STILLS) {
    // the street looking up at the window, the lights on
    await G(async () => { const g = window.__game, H = g.home(), o = H.plan.door_out; g.spawn([o[0], o[1] - 3]); for (let i = 0; i < 300 && !H.loaded; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); } H.state.lights.ceiling = true; H.state.lights.lamp = true; H.state.curtains = 0; g.spawn([350, -1000]); const s = H.plan.sofa.at; g.player.h = Math.atan2(s[0] - 350, s[1] + 1000); g.cam.yaw = g.player.h; g.cam.pitch = -0.32; for (let i = 0; i < 30; i++) g.frame(0.05); });
    await still('street-up');
  }
  await b.close();
  console.log(errors.length ? `${errors.length} failure(s)` : 'home: all passed');
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
