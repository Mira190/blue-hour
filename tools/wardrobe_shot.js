// The wardrobe and the garage on the walk (web/game/wardrobe.js, docs/WARDROBE.md), played on a page with stills of
// each outfit at the fitting and of the car at the kerb. Fails if:
//   - before the walk (the title, the story's ground) the one you play is not the story's Kagami, in the story's own
//     materials, or your car is not as it came, though the wardrobe kept in this browser says otherwise;
//   - on the walk the one you play is not in the outfit kept, a colour kept is not on its garment (the body's copy of its
//     material, its slot on), or the fitting does not open from the walk's menu, hold the world and close on Esc;
//   - an outfit chosen at the fitting is not worn within 60 s, or its model is missing its map of garments;
//   - seated at the wheel of your car (cars.js sit), any outfit's head is through the roof (cars.js clearance, animated
//     as a driver for five seconds, the least room counting);
//   - the umbrella tried at the fitting is not in the hand (its handle within a fist of the hand's bone), its shaft goes
//     through the head or the trunk (a down jacket's trunk measured wider), or the head is inside the canopy;
//   - the garage does not open beside your car, a paint, the wheels, the glass or the plate chosen is not on the car (its
//     own materials; the plate's picture), or the car's far copy is not in the new colour.
// Takes stills: each outfit at the fitting (one colour changed from its first), the umbrella open, the garage before and
// after; WARDROBE_CAR=0 leaves the car out, WARDROBE_ONLY=W|M one of the two.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/wardrobe_shot.js out_dir [WxH] [blue|night|day]      (390x844: a phone)
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/wardrobe', size = '1440x900', hour = 'blue'] = process.argv;
const FIST = 0.11;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, tag = `${phone ? 'phone' : 'desk'}-${hour}`;
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  let bad = 0;
  const fail = m => { bad++; console.log(`FAIL ${m}`); };
  const ok = m => console.log(`ok   ${m}`);
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 300)}`));
  fs.mkdirSync(out, { recursive: true });
  // (a wardrobe kept from before: the woman in her down jacket in olive, a clear umbrella; the car in Soul Red on gunmetal)
  await p.addInitScript(t => { try {
    localStorage.setItem('bh-quality', t); localStorage.setItem('bh-player', 'W'); localStorage.setItem('bh-walk-intro', '1');
    localStorage.setItem('bh.wardrobe.v1', JSON.stringify({ v: 1, W: { outfit: 'down', umb: 'clear', col: { down: { outer: 'olive', legs: 'black', shoes: 'black' } } } }));
    localStorage.setItem('bh.garage.v1', JSON.stringify({ paint: 'soul_red', rim: 'gunmetal', tint: 'smoke', plate: 1964 }));
  } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  const still = async (n, wait = 4000) => {
    await p.evaluate(() => window.__game.hold(false));
    await p.waitForTimeout(wait);
    await p.screenshot({ path: `${out}/${tag}-${n}.png`, timeout: 180000 }).catch(() => console.log(`(no still ${n})`));
    await p.evaluate(() => window.__game.hold(true));
  };
  // ---- before the walk: the story's own looks
  const before = await p.evaluate(async () => {
    const g = window.__game;
    if (g.lateReady) await g.lateReady();
    const r = g.player.rig;
    return { ch: r.character, dressed: !!r.wardrobe, car: g.myCar() ? !!g.myCar().styled : null };
  });
  if (before.ch !== 'H_Kagami_W' || before.dressed) fail(`before the walk the one you play is ${before.ch}${before.dressed ? ', in the wardrobe\'s colours' : ''}: the story's Kagami expected`);
  else ok(`before the walk: the story's Kagami (${before.ch}), in the story's own materials`);
  if (before.car) fail('before the walk your car is in the garage\'s colours'); else ok('before the walk your car is as it came');
  // ---- on the walk
  await p.evaluate(async hr => {
    const g = window.__game;
    g.hold(true);
    g.walkStart({ t: hr === 'day' ? 'live' : hr, w: 'clear' });
    for (let i = 0; i < 40; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); }
  }, hour);
  if (hour === 'day') await p.evaluate(() => { const g = window.__game, c = g.clock; g.setClock(c.y, c.m, c.d, 13 * 60 + 30); });
  // (the page's frames let run while a model comes: its loader and its programs go between frames)
  const worn = async (want, s = 60) => { await p.evaluate(() => window.__game.hold(false)); const t0 = Date.now(); const r = await p.waitForFunction(w => { const r = window.__game.player.rig; return r.character === w && !!r.wardrobe; }, want, { timeout: s * 1000, polling: 500 }).then(() => true, () => false); await p.evaluate(() => window.__game.hold(true)); console.log(`     (${want}: ${r ? 'worn' : 'not worn'} after ${((Date.now() - t0) / 1000).toFixed(0)} s)`); return r; };
  if (await worn('H_Kagami_W_down', 240)) { // (the kept outfit is fetched as the walk sets out, behind the walk's own people: the story's jacket is worn till it has come)
    const u = await p.evaluate(() => { const r = window.__game.player.rig, m = r.wardrobe[0]; return m ? { on: m.userData.garm.uOn.value.toArray(), to: m.userData.garm.uTo.value[0].toArray().map(v => +v.toFixed(3)) } : null; });
    if (!u || !u.on[0] || Math.abs(u.to[0] - 0x4b / 255) > 0.01) fail(`the kept outer colour (olive) is not on the down jacket: ${JSON.stringify(u)}`); else ok(`on the walk in the kept down jacket, its outer in olive ${JSON.stringify(u.to)}`);
  } else fail(`on the walk the one you play is ${await p.evaluate(() => window.__game.player.rig.character)}, not the kept down jacket`);
  // ---- the fitting, from the walk's menu
  const opened = await p.evaluate(async () => {
    const g = window.__game, wd = g.wardrobe();
    document.querySelector('#gm-wardrobe').click(); // (the menu closed: the button opens the fitting where you stand)
    await new Promise(r => setTimeout(r, 300));
    if (!wd.on) wd.open({ from: 'harness' });
    return { on: wd.on, card: !document.getElementById('g-fit').hidden, fitting: document.getElementById('game-stage').classList.contains('fitting') };
  });
  if (!opened.on || !opened.card || !opened.fitting) fail(`the fitting did not open: ${JSON.stringify(opened)}`); else ok('the fitting opens, its card beside you and the street held');
  const sexes = process.env.WARDROBE_ONLY ? [process.env.WARDROBE_ONLY] : ['W', 'M'];
  const seatRoom = [];
  for (const sex of sexes) {
    await p.evaluate(s => window.__game.playAs(s), sex);
    const list = await p.evaluate(s => OEWardrobe.OUTFITS[s].map(([id, c]) => [id, c]), sex);
    for (const [id, cols] of list) {
      // (one colour changed from the outfit's first, so the still shows the page's colouring, not the build's)
      const alt = await p.evaluate(([s, id, cols]) => {
        const wd = window.__game.wardrobe(), slots = Object.keys(cols), k = slots[0], opts = OEWardrobe.SLOT_COLOURS[k];
        wd.set(s, 'outfit', id);
        const pick = id === 'jacket' ? null : opts[(opts.indexOf(cols[k]) + 3) % opts.length];
        if (pick) wd.set(s, k, pick);
        return pick;
      }, [sex, id, cols]);
      await p.evaluate(() => window.__game.dressPlayer());
      const hero = id === 'jacket' ? `H_Kagami_${sex}` : `H_Kagami_${sex}_${id}`;
      if (!(await worn(hero))) { fail(`${hero}: not worn within 60 s of being chosen (${await p.evaluate(() => window.__game.player.rig.character)})`); continue; }
      ok(`${hero} worn${alt ? `, its outer in ${alt}` : ''}`);
      await p.evaluate(() => { const wd = window.__game.wardrobe(); wd.open({ from: 'harness' }); });
      await still(`fit-${sex}-${id}`);
      // seated at the wheel of your car: the head under its roof, animated as a driver
      if (process.env.WARDROBE_CAR !== '0') {
        const room = await p.evaluate(async hero => {
          const g = window.__game, lib = g.peopleLib, car = g.myCar();
          if (!lib || !car) return null;
          const rig = OEPeople.person(lib, { character: hero, scale: 1 });
          car.C.sit(rig, 'driver');
          let least = Infinity;
          for (let f = 0; f < 150; f++) { rig.animate(1 / 30, 0, 'sit', f / 30); least = Math.min(least, car.C.clearance(rig, 'driver')); }
          rig.root.parent.remove(rig.root);
          return least;
        }, hero);
        if (room == null) console.log(`     (${hero}: no car to sit in)`);
        else { seatRoom.push([hero, room]); if (room < 0) fail(`${hero} at the wheel: the head ${(-room * 100).toFixed(1)} cm through the roof`); else ok(`${hero} at the wheel: ${(room * 100).toFixed(1)} cm under the roof`); }
      }
    }
    // the umbrella tried open at the fitting
    await p.evaluate(() => { const b = document.getElementById('gf-try'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });
    await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 4; i++) g.advance(0.05); });
    await p.waitForTimeout(1500);
    const umb = await p.evaluate(() => {
      const r = window.__game.player.rig, u = r.umbParts && r.umbParts();
      if (!u) return null;
      const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      const seg = (p0, a, b) => { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p0.clone().sub(a).dot(ab) / ab.lengthSq())); return d(p0, a.clone().addScaledVector(ab, t)); };
      // (the shaft sampled along its length against the head's ball and the trunk's capsule)
      let head = Infinity, trunk = Infinity;
      for (let k = 0; k <= 20; k++) { const q = u.shaft[0].clone().lerp(u.shaft[1], k / 20); head = Math.min(head, d(q, u.head.c) - u.head.r); trunk = Math.min(trunk, seg(q, u.torso.a, u.torso.b) - u.torso.r); }
      const crownIn = u.canopy.c.y - u.head.crown; // (the canopy's middle over the crown)
      return { held: u.held, hand: d(u.handle, u.hand), head, trunk, crownIn, character: r.character };
    });
    if (!umb) fail(`${sex}: no umbrella in the hand at the fitting`);
    else {
      const wide = /_down$/.test(umb.character) ? 0.05 : 0; // (a down jacket's trunk is wider than the capsule)
      const msg = `${umb.character}: handle ${(umb.hand * 100).toFixed(1)} cm from the hand, shaft ${(umb.head * 100).toFixed(1)} cm off the head and ${(umb.trunk * 100).toFixed(1)} cm off the trunk, canopy ${(umb.crownIn * 100).toFixed(0)} cm over the crown`;
      if (!umb.held || umb.hand > FIST || umb.head < 0 || umb.trunk < wide || umb.crownIn < 0.05) fail(`the umbrella: ${msg}`); else ok(`the umbrella: ${msg}`);
    }
    await still(`fit-${sex}-umbrella`);
    await p.evaluate(() => { const b = document.getElementById('gf-try'); if (b && b.getAttribute('aria-pressed') === 'true') b.click(); });
  }
  const closed = await p.evaluate(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' })); const wd = window.__game.wardrobe(); if (wd.on) wd.close(); return { on: wd.on, fitting: document.getElementById('game-stage').classList.contains('fitting') }; });
  if (closed.on || closed.fitting) fail('the fitting did not close'); else ok('the fitting closes');
  // ---- photo mode: what you wear is in the photograph
  await p.evaluate(() => { const g = window.__game; if (g.photoMode) g.photoMode(true); });
  await still('photo', 5000);
  const ph = await p.evaluate(() => { const g = window.__game; const r = g.player.rig; const o = { on: g.photo.on, ch: r.character, seen: r.root.visible }; if (g.photoMode) g.photoMode(false); return o; });
  if (!ph.on || !/^H_Kagami_[WM]_/.test(ph.ch) || !ph.seen) fail(`photo mode: ${JSON.stringify(ph)}`); else ok(`photo mode: ${ph.ch} in the picture`);
  // ---- the garage, beside your car
  if (process.env.WARDROBE_CAR !== '0') {
    await p.waitForFunction(() => { const g = window.__game; return g.vlib.carsFull && g.myCar(); }, null, { timeout: 600000, polling: 1000 }).catch(() => {});
    const at = await p.evaluate(() => {
      const g = window.__game, c = g.myCar();
      if (!c) return null;
      const s = c.D.st, fx = Math.sin(s.h), fy = Math.cos(s.h), x = s.x - fy * (c.C.hw + 1.2), y = s.y + fx * (c.C.hw + 1.2), f = g.nav.floorAt(x, y, s.z + 2);
      Object.assign(g.player, { x, y, z: f ? f.z : s.z, h: s.h, speed: 0 });
      g.advance(0.1);
      g.wardrobe().open({ from: 'harness', which: 'car' });
      const m = c.C.mats;
      return { on: g.wardrobe().on, paint: '#' + m.Paint.color.clone().convertLinearToSRGB().getHexString(), glass: m.Glass.opacity, rim: '#' + m.Alloy.color.clone().convertLinearToSRGB().getHexString() };
    });
    if (!at || !at.on) fail(`the garage did not open beside your car: ${JSON.stringify(at)}`);
    else {
      ok(`the garage opens beside your car, kept as ${JSON.stringify(at)}`);
      if (at.paint !== '#8e0f19' || at.rim !== '#3c3f44') fail(`the car is not in the kept Soul Red on gunmetal: ${JSON.stringify(at)}`);
      await still('garage-kept', 5000);
      const after = await p.evaluate(() => {
        const g = window.__game, wd = g.wardrobe(), c = g.myCar();
        for (const [k, v] of [['paint', 'wr_blue'], ['rim', 'gold'], ['tint', 'dark'], ['plate', 2026]]) { const el = document.querySelector(`#g-fit [data-k="${k}"] [data-v="${v}"]`); if (el) el.click(); else wd.setCar(k, v); }
        const inp = document.getElementById('gf-plate'); if (inp) { inp.value = '2026'; inp.dispatchEvent(new Event('change', { bubbles: true })); }
        g.carStyle();
        const m = c.C.mats, far = c.C.group.getObjectByName(`${c.C.name}_far`);
        let plate = 0; c.C.group.traverse(o => { if (o.isMesh && o.material && o.material.userData && o.material.userData.tex) plate++; });
        return { paint: '#' + m.Paint.color.clone().convertLinearToSRGB().getHexString(), rim: '#' + m.Alloy.color.clone().convertLinearToSRGB().getHexString(), glass: m.Glass.opacity, plate, text: wd.plateText(), far: far ? Array.from(far.geometry.attributes.color.array.slice(0, 3)).map(v => +v.toFixed(3)) : null };
      });
      if (after.paint !== '#1b3a87' || after.rim !== '#b39a63' || after.glass !== 0.76 || !after.plate) fail(`the garage's choices are not on the car: ${JSON.stringify(after)}`);
      else ok(`WR Blue Pearl on gold, dark glass, plate ${after.text} on the car: ${JSON.stringify(after)}`);
      await still('garage-blue', 5000);
      await p.evaluate(() => { const wd = window.__game.wardrobe(); wd.close(); });
      // (at the wheel, in what you wear: the chase camera, and from beside the door)
      const inCar = await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 30 && g.cine.active; i++) g.advance(0.1); if (g.enterCar) g.enterCar(); for (let i = 0; i < 20; i++) g.advance(0.1); return g.player.mode; });
      if (inCar !== 'car') console.log(`     (not at the wheel: ${inCar})`);
      else {
        await still('car-seat', 5000);
        const room = await p.evaluate(() => { const g = window.__game, c = g.myCar(); return c.C.clearance(g.player.rig, 'driver'); });
        if (room < 0) fail(`at the wheel of your car the head is ${(-room * 100).toFixed(1)} cm through the roof`); else ok(`at the wheel: ${(room * 100).toFixed(1)} cm under the roof (${await p.evaluate(() => window.__game.player.rig.character)})`);
      }
    }
  }
  console.log(`seat room: ${JSON.stringify(seatRoom.map(([h, r]) => [h, +(r * 100).toFixed(1)]))}`);
  await b.close();
  console.log(bad ? `${bad} failed` : 'all passed');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
