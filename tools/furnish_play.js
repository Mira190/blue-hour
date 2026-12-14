// Furnishing the flat (web/game/furnish.js, furnikit.js; docs/FURNISH.md), played as a person would: by the pointer on a
// desktop and by touch on a phone, against what is drawn. Sets out on the walk, goes up to room 801, and fails if:
//   - the room as it was furnished when you moved in has a piece through a wall, in the closet, in the doorway, the
//     window's opening or the switch's reach, or two pieces in each other: read from the drawn meshes, every vertex of
//     every piece (not the module's own footprints), against the room's walls and each other;
//   - "Arrange the room" is not offered in the room (I, or its button on a phone), or taken, the arranging view is not on;
//   - the low table, picked up and dragged across the floor by the pointer, does not go where it was dragged;
//   - dragged at the wall, onto the sofa or into the doorway, a piece is ever left where it may not be: let go, it is
//     either where it may be or back where it was, and the drawn check passes;
//   - turned a quarter by its button, then put down, it is not turned or not where it may be;
//   - a table lamp bought from the catalogue is not paid for from the purse, or not placed where it may be;
//   - the sofa recoloured from its swatches is not that colour;
//   - a piece put away is still in the room, or taken out of the closet again is not back in it;
//   - an undo does not give back the room as it was;
//   - done, the pieces are not solid to the walk (a step into the table is refused), or a lamp switched off from beside
//     it still lights the room;
//   - three capsule miniatures in the collection (bh.gacha.v1) do not stand on the open shelf;
//   - the page opened again does not have the room as it was left.
// STILLS=1: the arranging view and the furnished room from the door and the window, at the hour given and at night.
//   xvfb-run -a node tools/furnish_play.js [out] [WxH] [hour]
const { chromium } = require('playwright');
const { worldFor } = require('./world_wait');
const fs = require('fs');
const [,, out = '/tmp/furnish-play', size = '1440x900', hour = '17:20'] = process.argv;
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
  let p = await ctx.newPage();
  const watch = pg => { pg.on('pageerror', e => fail('page error: ' + String(e).slice(0, 300))); pg.on('console', m => { if (m.type() === 'error' || /flat|furnish/i.test(m.text())) console.log('console:', m.text().slice(0, 300)); }); };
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
  // up to the flat (the way in is tools/home_play.js's to play): the model fetched at its door, then stood in the room
  async function inRoom(pg) {
    const r = await pg.evaluate(async () => {
      const g = window.__game;
      for (let i = 0; i < 200 && !(g.home() && g.home().plan); i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
      const H = g.home(); if (!H || !H.plan) return null;
      const o = H.plan.door_out; g.spawn([o[0], o[1] - 4]);
      for (let i = 0; i < 400 && !H.loaded; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
      if (!H.loaded) return { loaded: false };
      if (g.dlg.open && g.dlg.quit) g.dlg.quit();
      const s = H.plan.spots.curtains;
      Object.assign(g.player, { mode: 'foot', x: s.at[0] - s.face[0] * 1.3, y: s.at[1] - s.face[1] * 1.3, z: H.z6, h: Math.atan2(s.face[0], s.face[1]), speed: 0, vz: 0, auto: null });
      g.cam.yaw = g.player.h; g.cam.snap = true;
      for (let i = 0; i < 10; i++) g.frame(0.05);
      return { loaded: true, room: H.room, furnish: !!H.furnish, why: H.furnish ? null : { kit: typeof OEFurniKit, fn: typeof OEFurnish, room: !!H.plan.room, at: [g.player.x, g.player.y, g.player.z, H.z6] } };
    });
    return r;
  }
  await setOut(p);
  const G = (fn, a) => p.evaluate(fn, a);
  const frames = (n = 6) => G(n => { for (let i = 0; i < n; i++) window.__game.frame(0.05); }, n);
  const still = async name => { if (!process.env.STILLS) return; await frames(8); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 85 }); };
  // (a clean room, and three capsule miniatures in the collection, as the street's machines keep it: they stand on the shelf)
  await G(() => { try { localStorage.removeItem('bh.home.furnish'); const g = JSON.parse(localStorage.getItem('bh.gacha.v1') || '{}'); g.have = Object.assign(g.have || {}, { dog: 1, taxi: 1, cat: 1 }); localStorage.setItem('bh.gacha.v1', JSON.stringify(g)); } catch (e) { /* storage blocked */ } });
  const R0 = await inRoom(p);
  if (!R0 || !R0.loaded) { fail(`the flat was not loaded (${JSON.stringify(R0)})`); await b.close(); process.exit(1); }
  if (R0.room !== 'room' || !R0.furnish) fail(`not in the room, or no furniture (${JSON.stringify(R0)})`); else ok('in room 801, furnished');

  // ---- the drawn check: every placed piece's vertices, in the room's metres
  const drawn = () => G(() => {
    const g = window.__game, F = g.home().furnish, R = F.room, v = new THREE.Vector3(), bad = [], boxes = [];
    const z6 = g.home().z6;
    for (const it of F.state.items.filter(i => !i.stored)) {
      const L = F.live.get(it.id); if (!L) { bad.push(`${it.id} ${it.kind} placed but not drawn`); continue; }
      L.group.updateMatrixWorld(true);
      let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], out = 0, ax = 0, az = 0;
      // (its own frame: the drawn footprint as a rectangle along its axes, and how high it reaches)
      const ex = [Math.cos(it.r), Math.sin(it.r)], ez = [Math.sin(it.r), -Math.cos(it.r)];
      let x0 = 1e9, x1 = -1e9, q0 = 1e9, q1 = -1e9;
      L.group.traverse(m => {
        if (!m.isMesh || !m.visible) return;
        let vis = true; for (let o = m; o; o = o.parent) if (!o.visible) vis = false; if (!vis) return;
        const P = m.geometry.attributes.position;
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld);
          const [a, b] = F.toRoom(v.x, -v.z), h = v.y - z6;
          if (a < -0.012 || b < -0.012 || a > R.w + 0.012 || b > R.d + 0.012 || h > R.h) out++;
          const da = a - it.a, db = b - it.b, x = da * ex[0] + db * ex[1], q = da * ez[0] + db * ez[1];
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); q0 = Math.min(q0, q); q1 = Math.max(q1, q); lo[2] = Math.min(lo[2], h); hi[2] = Math.max(hi[2], h);
        }
      });
      if (out) bad.push(`${it.kind} (${it.id}): ${out} vertices through the room's walls, floor or ceiling`);
      const cx = (x0 + x1) / 2, cq = (q0 + q1) / 2;
      boxes.push({ id: it.id, kind: it.kind, on: it.on, flat: !!OEFurniKit.KINDS[it.kind].flat, c: [it.a + ex[0] * cx + ez[0] * cq, it.b + ex[1] * cx + ez[1] * cq], ex, ez, hw: (x1 - x0) / 2, hd: (q1 - q0) / 2, z: [lo[2], hi[2]] });
    }
    const sep = (A, B) => { for (const ax of [A.ex, A.ez, B.ex, B.ez]) { const pr = f => Math.abs(f.ex[0] * ax[0] + f.ex[1] * ax[1]) * f.hw + Math.abs(f.ez[0] * ax[0] + f.ez[1] * ax[1]) * f.hd; if (Math.abs((A.c[0] - B.c[0]) * ax[0] + (A.c[1] - B.c[1]) * ax[1]) >= pr(A) + pr(B) - 0.006) return true; } return false; };
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const A = boxes[i], B = boxes[j];
      if (A.flat || B.flat || A.on === B.id || B.on === A.id) continue;
      if (A.z[1] < B.z[0] + 0.005 || B.z[1] < A.z[0] + 0.005) continue;
      if (!sep(A, B)) bad.push(`${A.kind} (${A.id}) and ${B.kind} (${B.id}) drawn inside each other`);
    }
    // (the closet as built: no piece's drawn footprint in it)
    for (const A of boxes) for (const f of R.fixed) { const r = f.r, Bx = { c: [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], ex: [1, 0], ez: [0, 1], hw: (r[2] - r[0]) / 2, hd: (r[3] - r[1]) / 2 }; if (!A.flat && (!f.z || A.z[1] > f.z[0]) && !sep(A, Bx)) bad.push(`${A.kind} (${A.id}) drawn in the ${f.id}`); }
    const logic = F.state.items.filter(i => !i.stored).map(i => [i.id, F.why(i)]).filter(x => x[1]);
    return { bad, logic, n: boxes.length };
  });
  const checkDrawn = async label => { const d = await drawn(); if (d.bad.length || d.logic.length) fail(`${label}: ${d.bad.concat(d.logic.map(x => x.join(' '))).slice(0, 6).join('; ')}`); else ok(`${label}: ${d.n} pieces, none through a wall or in another, as drawn`); return d; };
  await checkDrawn('the room as you moved in');
  const ks = await G(() => window.__game.home().furnish.keepsakes);
  if (ks < 3) fail(`the shelf holds ${ks} keepsakes, not the three capsule miniatures collected`); else ok(`the shelf holds ${ks} keepsakes (three capsule miniatures)`);

  // ---- "Arrange the room": offered, and taken as a player takes it
  // (once the walk's arrival and its first call have let go, as a player waits for them: the button is put away under
  // them, and asked before, on a slow runner it was not yet shown, flat on 390x844 at f24a75c7)
  await worldFor(p, () => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); return !g.dlg.open && !g.cine.active && !g.arriving(); }, null, { timeout: 90000, polling: 300 }).catch(() => {});
  // (the prompt's buttons are drawn by the page's own frames, game.js frame, not by the world's step the harness takes,
  // __game.frame: read in the same breath as the steps, the button was as the last drawn frame had left it, under the
  // arrival, and on a slow runner no frame of the page's had come between: shown false, flat on 390x844, mutants-t4 and
  // walk-hold, December 2026. So the page is given its frames until the button is up, in the world's seconds)
  await G(() => { const g = window.__game; for (let i = 0; i < 4; i++) g.frame(0.05); });
  await worldFor(p, () => { const el = document.querySelector('#gp-alt'), r = el && el.getBoundingClientRect(); return !!(el && !el.hidden && getComputedStyle(el).display !== 'none' && r.width > 0 && /Arrange/.test(el.textContent)); }, null, { timeout: 20000, polling: 200 }).catch(() => {});
  const alt = await G(() => { const g = window.__game, a = g.home().alt(); const el = document.querySelector('#gp-alt'), pr = document.getElementById('g-prompt'), r = el && el.getBoundingClientRect(); return { a: a && a.text, shown: el && !el.hidden && getComputedStyle(el).display !== 'none' && r.width > 0 && el.textContent, why: { prompt: pr ? (pr.hidden ? 'hidden' : getComputedStyle(pr).display) : 'none', alt: el ? (el.hidden ? 'hidden' : getComputedStyle(el).display + ' ' + Math.round(r.width) + 'px ' + el.className) : 'none', stage: (document.querySelector('.game-stage') || {}).className, dlg: !!g.dlg.open, cine: !!g.cine.active, arriving: !!g.arriving(), mode: g.player.mode } }; }); // (seen, not only unhidden: the walk hides a second button that is not its own)
  if (!alt.a || !alt.shown || !/Arrange/.test(alt.shown)) fail(`"Arrange the room" not offered in the room (${JSON.stringify(alt)})`); else ok(`offered: ${alt.shown.trim()}`);
  if (phone) await p.tap('#gp-alt'); else await p.keyboard.press('KeyI');
  await p.waitForTimeout(300); await frames(10);
  const opened = await G(() => { const F = window.__game.home().furnish; const el = document.getElementById('g-furnish'); return { on: F.on, ui: el && !el.hidden }; });
  if (!opened.on || !opened.ui) { fail(`arranging did not open (${JSON.stringify(opened)})`); await b.close(); process.exit(1); }
  ok('arranging the room');
  await still(`arrange-${phone ? 'phone' : 'desk'}`);

  // where a point of the room (a, b, h) is on the screen
  const screenOf = (a, b_, h = 0) => G(([a, b, h]) => { const g = window.__game, F = g.home().furnish, [x, y] = F.toWorld(a, b), v = new THREE.Vector3(x, g.home().z6 + h, -y).project(g.camera), r = document.querySelector('.game-stage, #g-stage, canvas').getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height, v.z]; }, [a, b_, h]);
  // where a point is on the screen, the view turned first (as a player turns it) until it is clear of the top line and the bar
  const aim = async (a, b_, h = 0) => {
    for (let k = 0; k < 4; k++) {
      const q = await screenOf(a, b_, h);
      const bars = await G(() => { const t = document.querySelector('.fu-top').getBoundingClientRect(), b = document.querySelector('.fu-bar').getBoundingClientRect(); return [t.bottom, b.top]; });
      if (q[2] < 1 && q[0] > 12 && q[0] < VW - 12 && q[1] > bars[0] + 8 && q[1] < bars[1] - 8) return q;
      await G(() => { const F = window.__game.home().furnish; if (F.held) F.settle(false); });
      await press('Turn the view'); await frames(30);
    }
    return screenOf(a, b_, h);
  };
  const item = kind => G(k => { const it = window.__game.home().furnish.state.items.find(i => i.kind === k && !i.stored); return it ? JSON.parse(JSON.stringify(it)) : null; }, kind);
  let cdp = null;
  async function drag(from, to, steps = 12) { // a press, a drag, a release: the mouse, or one finger
    if (!phone) { await p.mouse.move(from[0], from[1]); await p.mouse.down(); for (let i = 1; i <= steps; i++) { await p.mouse.move(from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps); await frames(1); } await p.mouse.up(); await frames(4); return; }
    if (!cdp) cdp = await ctx.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from[0], y: from[1], id: 1 }] });
    for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from[0] + (to[0] - from[0]) * i / steps, y: from[1] + (to[1] - from[1]) * i / steps, id: 1 }] }); await frames(1); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(4);
  }
  const press = async label => { const btn = p.locator('#fu-acts button', { hasText: label }).first(); await btn.click(); await frames(4); };
  const held = () => G(() => { const F = window.__game.home().furnish; return { held: F.held ? F.held.kind : null, why: F.why }; });

  // ---- the low table, picked up and moved by the pointer
  const t0 = await item('lowtable');
  // (a free place for it 40 to 70 cm away, found as the module would judge it: where a person would think to move it)
  const tTo = await G(() => { const F = window.__game.home().furnish, it = F.state.items.find(i => i.kind === 'lowtable' && !i.stored), a0 = it.a, b0 = it.b; let best = null;
    for (let d = 0.4; d <= 0.7 && !best; d += 0.1) for (let k = 0; k < 16 && !best; k++) { const an = k / 16 * Math.PI * 2; it.a = Math.round((a0 + Math.cos(an) * d) / 0.05) * 0.05; it.b = Math.round((b0 + Math.sin(an) * d) / 0.05) * 0.05; if (!F.why(it)) best = [it.a, it.b]; }
    it.a = a0; it.b = b0; return best || [a0 + 0.5, b0]; });
  const sFrom = await aim(t0.a, t0.b, 0.37), sTo = await screenOf(tTo[0], tTo[1], 0.37);
  await drag(sFrom, sTo);
  const t1 = await item('lowtable');
  const moved = Math.hypot(t1.a - t0.a, t1.b - t0.b), off = Math.hypot(t1.a - tTo[0], t1.b - tTo[1]);
  if (moved < 0.2 || off > 0.2) fail(`the table dragged from (${t0.a.toFixed(2)}, ${t0.b.toFixed(2)}) towards (${tTo.map(v => v.toFixed(2))}) is at (${t1.a.toFixed(2)}, ${t1.b.toFixed(2)})`); else ok(`the low table dragged ${moved.toFixed(2)} m, to within ${(off * 100).toFixed(0)} cm of where it was taken`);
  await checkDrawn('after the drag');

  // ---- at the wall, onto the sofa, into the doorway: never left where it may not be
  const R = await G(() => window.__game.home().furnish.room);
  const sofa = await item('sofa');
  for (const [label, to] of [['through the window wall', [1.2, -0.6]], ['through the far wall', [R.w + 0.5, 1.2]], ['onto the sofa', [sofa.a, sofa.b]], ['into the doorway', [(R.clear[0].r[0] + R.clear[0].r[2]) / 2, R.d - 0.25]]]) {
    const a = await item('lowtable'), sf = await aim(a.a, a.b, 0.37), st_ = await screenOf(to[0], to[1], 0.37);
    if (st_[2] > 1 || st_[0] < 0 || st_[1] < 0 || st_[0] > VW || st_[1] > VH) { // (off the screen from here: dragged as far as the screen's edge towards it)
      st_[0] = Math.max(4, Math.min(VW - 4, st_[0])); st_[1] = Math.max(4, Math.min(VH - 4, st_[1]));
    }
    await drag(sf, st_);
    const z = await item('lowtable'), say = (await G(() => document.getElementById('fu-say').textContent)).trim();
    // (let go where it may not be, it goes back where it was and says why; anywhere else it is where it may be: the drawn check)
    if (Math.hypot(z.a - a.a, z.b - a.b) < 0.01) { if (!/went back|could not/i.test(say)) fail(`${label}: back where it was, and nothing said why ("${say}")`); else ok(`${label}: refused ("${say.slice(0, 70)}")`); }
    else ok(`${label}: it stopped where it may be (${z.a.toFixed(2)}, ${z.b.toFixed(2)})`);
    await checkDrawn(`after ${label}`);
  }
  // ---- turned a quarter by its button, then put down
  {
    const a = await item('lowtable'), sf = await aim(a.a, a.b, 0.37);
    await require('./press').pressAt(p, sf[0], sf[1], 'canvas, #fu-hit', { touch: phone }); // (on the 3D scene, or the furnishing's hit layer over it, which takes the scene's presses: once nothing else lies over it there)
    await frames(4);
    if ((await held()).held !== 'lowtable') fail(`a tap on the table did not pick it up (${JSON.stringify(await held())})`);
    await press('Turn left'); await press('Put down');
    const z = await item('lowtable'), d = Math.abs(Math.atan2(Math.sin(z.r - a.r - Math.PI / 2), Math.cos(z.r - a.r - Math.PI / 2)));
    if (d > 0.01 && Math.abs(z.r - a.r) > 0.01) fail(`turned a quarter, the table is at ${z.r.toFixed(2)} from ${a.r.toFixed(2)}`); else ok(Math.abs(z.r - a.r) < 0.01 ? 'turned where a quarter turn did not fit: back as it was' : 'the table turned a quarter and put down');
    await checkDrawn('after the turn');
  }
  // ---- a table lamp from the catalogue, paid from the purse
  {
    await G(() => { const P = window.__game.purse(); if (P) P.earn(20000, 'test', 'cash'); });
    const before = await G(() => window.__game.purse().balance().total);
    await press('Catalogue');
    const cat = await G(() => !document.getElementById('fu-cat').hidden);
    if (!cat) fail('the catalogue did not open');
    await p.locator('#fu-list li[data-kind="tablelamp"] button', { hasText: 'Buy' }).first().click(); await frames(6);
    const after = await G(() => window.__game.purse().balance().total), lamp = await item('tablelamp'), h = await held();
    if (!lamp) fail('the table lamp bought is not in the room');
    else if (before - after !== 1200) fail(`the table lamp cost ${before - after}, not ¥1,200`);
    else ok(`a table lamp bought for ¥${before - after}, ${lamp.on ? 'stood on ' + lamp.on : 'on the floor'}, in hand: ${h.held}`);
    await press('Put down');
    await checkDrawn('with the table lamp');
  }
  // ---- the sofa recoloured
  {
    const s = await item('sofa'), sf = await aim(s.a, s.b, 0.45);
    await require('./press').pressAt(p, sf[0], sf[1], 'canvas, #fu-hit', { touch: phone });
    await frames(4);
    const h = await held();
    if (h.held !== 'sofa') fail(`a tap on the sofa took ${h.held}`);
    else {
      await p.locator('#fu-sw button[aria-label="Indigo"]').click(); await frames(4);
      const s2 = await item('sofa');
      if (s2.col !== 'indigo') fail(`recoloured, the sofa is ${s2.col}`); else ok('the sofa recovered in indigo');
      await press('Put down');
    }
  }
  // ---- a piece put away, and taken out again; an undo
  {
    const c = await item('chair'), sf = await aim(c.a, c.b, 0.45);
    await require('./press').pressAt(p, sf[0], sf[1], 'canvas, #fu-hit', { touch: phone });
    await frames(4);
    if ((await held()).held !== 'chair') fail(`a tap on the chair took ${(await held()).held}`);
    await press('Put away');
    const away = await G(() => { const F = window.__game.home().furnish, it = F.state.items.find(i => i.kind === 'chair'); return { stored: it.stored, drawn: F.live.has(it.id) }; });
    if (!away.stored || away.drawn) fail(`the chair put away is still in the room (${JSON.stringify(away)})`); else ok('the chair put away in the closet');
    await press('Catalogue');
    await p.locator('#fu-list li[data-kind="chair"] button', { hasText: 'From the closet' }).first().click(); await frames(6);
    await press('Put down');
    const back = await item('chair');
    if (!back) fail('the chair taken out of the closet is not in the room'); else ok(`the chair out of the closet at (${back.a.toFixed(2)}, ${back.b.toFixed(2)})`);
    const before = await G(() => JSON.stringify(window.__game.home().furnish.state.items));
    const s = await item('desk'), sf2 = await aim(s.a, s.b, 0.73);
    await require('./press').pressAt(p, sf2[0], sf2[1], 'canvas, #fu-hit', { touch: phone });
    await frames(4); await press('Put away');
    await press('Undo');
    const now = await G(() => JSON.stringify(window.__game.home().furnish.state.items));
    if (now !== before) fail('undone, the room is not as it was'); else ok('an undo gave the desk back');
    await checkDrawn('after storing, taking out and undoing');
  }
  // ---- done: the pieces solid to the walk, the lamp's switch beside it
  await press('Done');
  const solid = await G(() => {
    const g = window.__game, H = g.home(), F = H.furnish, it = F.state.items.find(i => i.kind === 'lowtable' && !i.stored), [x, y] = F.toWorld(it.a, it.b);
    for (let i = 0; i < 4; i++) g.frame(0.05);
    const w = g.nav.walk(x, y, H.z6, true);
    const L = H.spot('lamp');
    return { on: F.on, walk: w.ok, why: w.why, lamp: !!L, lit: L && L.lit };
  });
  if (solid.on) fail('done, still arranging');
  if (solid.walk) fail('the table is not solid to the walk: a step into it was taken'); else ok(`the table solid to the walk (${solid.why})`);
  {
    const L = await G(() => { const g = window.__game, H = g.home(), F = H.furnish, R = F.room, it = F.state.items.find(i => i.kind === 'lamp' && !i.stored), da = R.w / 2 - it.a, db = R.d / 2 - it.b, k = 0.55 / Math.hypot(da, db), [x, y] = F.toWorld(it.a + da * k, it.b + db * k); /* (a step from the lamp towards the room's middle) */ Object.assign(g.player, { x, y, z: H.z6, mode: 'foot', speed: 0, h: Math.atan2(-da, -db) }); for (let i = 0; i < 6; i++) g.frame(0.05); const a = g.currentAction(); return { text: a && a.text, c0: H.furnish.spots.lamps().filter(l => l.lit).length }; });
    if (!L.text || !/lamp/i.test(L.text)) fail(`beside the lamp, offered: ${L.text}`);
    else {
      if (phone) await p.tap('#gp-main'); else await p.keyboard.press('KeyE'); // (on a phone the prompt itself, tapped)
      await frames(20);
      const lit = await G(() => window.__game.home().furnish.spots.lamps().filter(l => l.lit).length);
      if (lit === L.c0) fail(`beside the lamp, "${L.text}" pressed: ${lit} lamps lit before and after`); else ok(`beside the lamp: "${L.text}", ${L.c0} lamps lit before, ${lit} after`);
    }
  }
  if (process.env.STILLS) {
    for (const [name, t] of [['dusk', '16:40'], ['night', '22:30']]) {
      await G(t => { const g = window.__game, [h, m] = t.split(':').map(Number), c = g.clock; g.setClock(c.y, c.m, c.d, h * 60 + m); for (let i = 0; i < 10; i++) g.frame(0.05); }, t);
      // (the room from the door's side and from the window's: the arranging view, turned half round)
      await G(() => window.__game.home().furnish.open()); await frames(12);
      await still(`room-${name}-a-${phone ? 'phone' : 'desk'}`);
      await G(() => { const F = window.__game.home().furnish; F.view.want += Math.PI; F.view.yaw = F.view.want; }); await frames(12);
      await still(`room-${name}-b-${phone ? 'phone' : 'desk'}`);
      await G(() => window.__game.home().furnish.close()); await frames(4);
    }
  }
  // ---- the page again: the room as it was left
  const kept = await G(() => JSON.stringify(window.__game.home().furnish.state.items.map(i => [i.id, i.kind, i.style, i.col, +i.a.toFixed(3), +i.b.toFixed(3), +i.r.toFixed(3), i.on, i.stored])));
  await p.close();
  p = await ctx.newPage(); watch(p);
  await setOut(p);
  const R1 = await inRoom(p);
  const again = await p.evaluate(() => { const F = window.__game.home().furnish; return F && JSON.stringify(F.state.items.map(i => [i.id, i.kind, i.style, i.col, +i.a.toFixed(3), +i.b.toFixed(3), +i.r.toFixed(3), i.on, i.stored])); });
  if (!R1 || !R1.loaded || again !== kept) fail(`opened again, the room is not as it was left (${(again || '').slice(0, 200)} vs ${kept.slice(0, 200)})`); else ok('opened again, the room as it was left');
  await b.close();
  console.log(errors.length ? `FAIL furnish: ${errors.length} problems` : 'ok   furnish: placed, moved, refused, bought, recoloured, put away, undone and kept');
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.log('FAIL', e.stack || e); process.exit(1); });
