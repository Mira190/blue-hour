// The calico played (docs/STRAY.md "Checks"): for each place she keeps, the walk set to its hour and stood a few
// metres off; she must be made there, sitting on what is drawn (a ray down through the drawn meshes at her paws and her
// haunches, never the walking grid alone: AGENTS.md "The walking grid is not the picture", tools/drawn_seat.js), not in a
// wall or under a machine, and a still is taken of her. Then, at her day's place: the hand held out (she comes to you
// and sits), the world held five seconds with her head turned to you (it must not wind: AGENTS.md "A pose laid over an
// animation"), a pouch of cat food (the purse paid, her store given one), fed (she crouches to the dish, the eat clip),
// and led to a thing of the notebook not yet found, followed on foot until she sits by it.
//   xvfb-run -a node tools/stray_play.js [OUT]           (VW=390 VH=844 for a phone; ONLY=hachiko,nonbei; SURVEY=1 lists
//   the walkable ground under the Ginza viaduct for its place)
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const { keepArrays } = require('./keep_arrays');
const out = process.argv[2] || '/tmp/stray';
const SZ = (process.argv[3] || '').split('x'); // (a size given as tools/check.sh gives it: 390x844)
const VW = +(SZ[1] ? SZ[0] : process.env.VW || 1440), VH = +(SZ[1] ? SZ[1] : process.env.VH || 900), phone = VW < 600;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const errors = [];
const fail = m => { errors.push(m); console.log('FAIL', m); };
const ok = m => console.log('ok  ', m);
const HOUR = { hachiko: 10 * 60, viaduct: 15 * 60, vending: 19 * 60, nonbei: 22 * 60 + 30 };
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext(phone ? { viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: VW, height: VH } });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-quality', t); if (!sessionStorage.getItem('st-once')) { sessionStorage.setItem('st-once', '1'); localStorage.removeItem('bh.stray.v1'); localStorage.removeItem('bh-notebook'); } } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  if (phone) await keepArrays(ctx); // (what a phone draws read under her paws: it lets go of its arrays once sent, tools/keep_arrays.js)
  const p = await ctx.newPage();
  p.on('pageerror', e => fail('page error: ' + String(e).slice(0, 300)));
  p.on('console', m => { if (m.type() === 'error' || /guide's model/.test(m.text())) console.log('console:', m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&lang=${process.env.LANG_ || 'en'}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(1600);
  await p.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await p.waitForTimeout(3000);
  await p.evaluate(() => window.__game.walkStart({ t: 'blue', w: 'clear' }));
  await p.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
  await p.waitForTimeout(8000); await p.keyboard.press('Space'); await p.waitForTimeout(3000);
  const G = (fn, a) => p.evaluate(fn, a);
  const hush = () => G(async () => { const g = window.__game; for (let i = 0; i < 20 && (g.dlg.open || g.cine.active); i++) { if (g.dlg.quit) g.dlg.quit(); if (g.cine.active) g.cine.skip(); g.frame(0.05); await new Promise(r => setTimeout(r, 20)); } });
  const frames = (n, dt = 0.05) => G(async ([n, dt]) => { const g = window.__game; for (let i = 0; i < n; i++) { g.frame(dt); g.stray.update(dt); if (g.finds) g.finds.update(dt); if (i % 8 === 7) await new Promise(r => setTimeout(r, 15)); } }, [n, dt]);
  // (a still of her: photo mode's lens on her from her front quarter, low, as a photographer crouches to a cat; the world held)
  const catShot = async name => {
    await hush(); // (a talk of the walk's people up: photo mode waits for it)
    const opened = await G(() => { window.__catEye = null; const g = window.__game, c = g.stray.cat, ph = g.photo; if (!c) return false; g.photoMode(true); if (!ph.on) return false;
      ph.focus.set(c.x, c.z + 0.16, -c.y); ph.anchor.copy(ph.focus);
      // (the eye 1.5 m off her front quarter, 0.45 m up: as photo.js framePhoto turns an eye and a look into its orbit)
      // (the first of her front quarters, her sides and her back from which nothing solid stands between: a viaduct's pier)
      // (asked of the drawn meshes, hers left out: a viaduct's piers are drawn and not in the walking grid)
      const own = new Set(); c.root.traverse(q => own.add(q)); const ms = []; g.world.traverse(q => { if (q.isMesh && !q.isSkinnedMesh && !own.has(q) && q.geometry && q.geometry.attributes.position && q.geometry.attributes.position.array) { for (let k = q; k; k = k.parent) if (!k.visible) return; ms.push(q); } });
      const rc = new THREE.Raycaster(), f0 = new THREE.Vector3(c.x, c.z + 0.16, -c.y);
      const eyeAt = (a, r, h) => new THREE.Vector3(c.x + Math.cos(a) * r, c.z + h, -(c.y + Math.sin(a) * r));
      const clear = e => { const dir = e.clone().sub(f0), L = dir.length(); dir.normalize(); rc.set(f0, dir); rc.far = L + 0.6; if (rc.intersectObjects(ms, false).length) return false; rc.set(e.clone().addScaledVector(dir, 0.6), dir.clone().negate()); rc.far = L + 0.6; return !rc.intersectObjects(ms, false).length; }; // (both ways: a face drawn one side only is met from its front alone)
      let eye = null;
      for (const [r, h] of [[1.5, 0.45], [2.2, 0.9], [3, 1.6]]) { for (const k of [0.6, -0.6, 1.2, -1.2, 0, 2.0, -2.0, Math.PI]) { const e = eyeAt(c.h + k, r, h); if (clear(e)) { eye = e; break; } } if (eye) break; }
      window.__catEye = eye ? [eye.x, -eye.z, eye.y] : null;
      if (!eye) eye = eyeAt(c.h + 0.6, 1.5, 0.45);
      const q = window.OECine.polar(ph.focus, eye);
      Object.assign(ph, { az: q.az, pitch: Math.atan2(q.h, Math.max(0.1, q.dist)), dist: eye.distanceTo(ph.focus), fov: 40 }); for (let i = 0; i < 3; i++) g.frame(0); return true; });
    if (!opened) { fail(`${name}: photo mode did not open for her still`); return; }
    // (photo mode's lens is placed by the page's own drawn frames, game.js photoCamera, not by __game.frame: a phone's software
    // renderer draws one a few seconds, so the lens is waited for, as close to the eye as photo mode will let it come)
    await p.waitForFunction(() => { const e = window.__catEye, c = window.__game.camera.position; return !e || Math.hypot(e[0] - c.x, e[1] + c.z) < 0.3; }, null, { timeout: 30000, polling: 250 }).catch(() => {});
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}/${name}-${VW}x${VH}.jpg`, type: 'jpeg', quality: 82, timeout: 120000 });
    // (photo mode's lens where it was put: under a viaduct it was lifted onto the deck 8 m up, nav.js eyeGround)
    { const e = await G(() => window.__catEye), c = await G(() => { const q = window.__game.camera.position; return [q.x, -q.z, q.y]; });
      if (e && Math.hypot(e[0] - c[0], e[1] - c[1], e[2] - c[2]) > 0.6) fail(`${name}: photo mode's lens is at ${c.map(v => v.toFixed(2))}, not where it was put (${e.map(v => v.toFixed(2))})`); }
    await G(() => { const g = window.__game; if (g.photo.on) g.photoMode(false); if (g.cine.active) g.cine.skip(); for (let i = 0; i < 10; i++) g.frame(0.05); }); // (the crane back to the chase camera skipped, as a player's next press does)
  };
  if (process.env.MONTH) await G(m => { window.__month = m; }, +process.env.MONTH);
  if (!(await G(() => !!window.__game.stray))) { fail('no stray on the walk (window.__game.stray)'); await b.close(); process.exit(1); }

  if (process.env.SURVEY) { // (the ground under the Ginza line's viaduct a cat may sit on: walkable, the deck over it, off the carriageway)
    const s = await G(async () => {
      const g = window.__game, T = g.trains, tr = T.live.length ? null : null, out = [];
      const course = window.__game.G.trains.tracks.find(q => q.id === 'ginza-1');
      const P = course.course || course.p;
      g.spawn([620, -1012]); for (let i = 0; i < 80; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 20)); }
      for (let k = 0; k < P.length / 3 - 1; k += 2) {
        const x = P[k * 3] / 10, y = P[k * 3 + 1] / 10, z = P[k * 3 + 2] / 10, x2 = P[k * 3 + 3] / 10, y2 = P[k * 3 + 4] / 10, L = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / L, ny = (x2 - x) / L;
        for (const o of [-6, -4, -2, 2, 4, 6]) {
          const qx = x + nx * o, qy = y + ny * o, t = g.nav.terrain(qx, qy), f = g.nav.floorAt(qx, qy, t + 1), w = g.nav.walk(qx, qy, (f ? f.z : t) + 0.3, true);
          const q = g.roadNet.nearest(qx, qy, 25, f ? f.z : t, 3), road = !!q && q.d < (window.OEStreets && OEStreets.widthOf ? OEStreets.widthOf(g.roadNet.L[q.line]) : 8) / 2 + 1.5; // (on a carriageway, or within a step and a half of its kerb)
          if (w.ok && f && z - f.z > 6) out.push({ at: [+qx.toFixed(1), +qy.toFixed(1)], z: +f.z.toFixed(2), kind: f.kind, deck: +(z - f.z).toFixed(1), road, kerb: q ? +q.d.toFixed(1) : null });
        }
      }
      return out;
    });
    console.log(JSON.stringify(s.filter(q => !q.road), null, 0));
    await b.close(); return;
  }

  // ---- each place she keeps, at its hour
  const haunts = await G(() => window.__game.stray.HAUNTS.map(h => h.id));
  for (const id of haunts) {
    if (ONLY && !ONLY.includes(id)) continue;
    await hush();
    const H = await G(async ([id, min]) => {
      const g = window.__game, S = g.stray;
      g.setClock(g.clock.y, +(window.__month || 10), 9, min);
      for (let i = 0; i < 4; i++) g.frame(0.05);
      let h = S.haunt();
      if (h.id !== id) return { why: `at ${min} min the hour's place is ${h.id}` };
      if (h.x == null) { g.spawn([286, -941]); for (let i = 0; i < 60; i++) { g.frame(0.05); S.update(0.05); await new Promise(r => setTimeout(r, 20)); } h = S.haunt(); } // (the machines' wall asked once the ground is in)
      if (h.x == null) return { why: 'her place by the machines was not found (the wall)' };
      g.spawn([h.x + 2.4 * Math.sin(h.h), h.y + 2.4 * Math.cos(h.h)], undefined, [h.x, h.y]);
      for (let i = 0, w0 = Date.now(); i < 2400 && Date.now() - w0 < 900000; i++) { g.frame(0.05); S.update(0.05); if (g.finds) g.finds.update(0.05); await new Promise(r => setTimeout(r, 25)); if (S.where() && i > 60) break; }
      return { h, at: S.where(), st: S.state() };
    }, [id, HOUR[id]]);
    if (H.why) { fail(`${id}: ${H.why}`); continue; }
    if (!H.at) { fail(`${id}: she is not made at her place (${JSON.stringify(H.st)})`); continue; }
    const off = Math.hypot(H.at[0] - H.h.x, H.at[1] - H.h.y);
    if (off > 1.2) fail(`${id}: she is ${off.toFixed(2)} m from her place`);
    // ---- on what is drawn: rays down through the drawn meshes (hers left out) at her paws, her haunches and her chest
    const seat = await G(() => {
      const g = window.__game, c = g.stray.cat, THREE = window.THREE, rc = new THREE.Raycaster(), own = new Set();
      c.root.traverse(o => own.add(o));
      const meshes = [], gone = [];
      g.world.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || own.has(q) || !q.geometry || !q.geometry.attributes.position) return; for (let o = q; o; o = o.parent) if (!o.visible) return; const m = [].concat(q.material)[0]; if (m && m.transparent && !m.depthWrite) return; if (q.geometry.attributes.position.array) meshes.push(q); else if (q.geometry.boundingBox) gone.push(1); });
      const h = c.h, fx = Math.cos(h), fy = Math.sin(h), sx = -fy, sy = fx, z = c.z, r = [];
      for (const [a, s_] of [[0.1, 0.035], [0.1, -0.035], [-0.05, 0.05], [-0.05, -0.05], [0, 0]]) {
        const x = c.x + fx * a + sx * s_, y = c.y + fy * a + sy * s_;
        rc.set(new THREE.Vector3(x, z + 0.6, -y), new THREE.Vector3(0, -1, 0)); rc.far = 1.2;
        const hit = rc.intersectObjects(meshes, false)[0];
        r.push(hit ? +(z - hit.point.y).toFixed(3) : null);
      }
      // (nothing drawn through her body: level rays across her at 12 cm from either side)
      let through = 0;
      for (const a of [-0.1, 0, 0.1]) { const x = c.x + fx * a, y = c.y + fy * a; rc.set(new THREE.Vector3(x - sx * 0.25, z + 0.12, -(y - sy * 0.25)), new THREE.Vector3(sx, 0, -sy)); rc.far = 0.5; const hit = rc.intersectObjects(meshes, false)[0]; if (hit && Math.abs(hit.distance - 0.25) < 0.05) through++; }
      return { gaps: r, through, blind: gone.length };
    });
    const gaps = seat.gaps.filter(v => v !== null);
    // (the same on either tier: a phone's arrays are kept, tools/keep_arrays.js. Read through what a phone had let go of, she
    // stood 4 cm over the hero level's setts at Hachiko, under the landmark's own paving which the phone draws: no tier draws
    // its ground apart from the walk's, tools/tier_ground.js)
    const tol = 0.04;
    if (!gaps.length && seat.blind) console.log(`(${id}: what is drawn under her cannot be read here: this device let go of its vertices)`);
    else if (!gaps.length) fail(`${id}: nothing drawn under her (${JSON.stringify(seat)})`);
    else if (gaps.some(v => Math.abs(v) > tol)) fail(`${id}: she is not on what is drawn under her: ${JSON.stringify(seat.gaps)} m over it`);
    else if (seat.through) fail(`${id}: something drawn passes through her (${seat.through} rays)`);
    else ok(`${id}: made at her place at ${Math.floor(HOUR[id] / 60)}:${String(HOUR[id] % 60).padStart(2, '0')}, ${H.st.clip}, on the drawn ground (${gaps.map(v => (v * 100).toFixed(1)).join(', ')} cm)`);
    // ---- a still: the chase camera turned to her from a step back
    await frames(10); await hush();
    await catShot(id);
  }

  // ---- met, held, fed, followed: at her day's place
  if (!ONLY || ONLY.includes('hachiko')) {
    await hush();
    await G(async () => { const g = window.__game, S = g.stray; g.setClock(g.clock.y, 10, 9, 10 * 60); const h = S.haunt(); g.spawn([h.x + 1.2 * Math.sin(h.h), h.y + 1.2 * Math.cos(h.h)], undefined, [h.x, h.y]); for (let i = 0; i < 80; i++) { g.frame(0.05); S.update(0.05); await new Promise(r => setTimeout(r, 15)); } });
    const act = () => G(() => { const a = window.__game.currentAction(); return a ? a.text : ''; });
    let a = await act();
    if (!/hold out a hand/i.test(a)) fail(`beside her, nothing offers a hand (${a}; ${JSON.stringify(await G(() => window.__game.stray.state()))})`);
    else {
      await G(() => window.__game.interact());
      await frames(80);
      const m = await G(() => { const g = window.__game, c = g.stray.cat; return { d: Math.hypot(c.x - g.player.x, c.y - g.player.y), st: c.state, clip: c.clip }; });
      if (m.d > 1.0) fail(`a hand held out: she did not come (${JSON.stringify(m)})`); else ok(`a hand held out: she comes ${m.d.toFixed(2)} m from you and ${m.clip === 'sit' ? 'sits' : m.clip}`);
      // (five seconds of the world held, her head turned to you: it must keep its turn, not wind round)
      const wind = await G(async () => {
        const g = window.__game, c = g.stray.cat; let head = null; c.root.traverse(o => { if (o.isBone && o.name === 'head') head = o; });
        if (!head) return { why: 'no head bone' };
        const q0 = new THREE.Quaternion(), qs = [];
        for (let i = 0; i < 50; i++) { c.tick(0); head.getWorldQuaternion(q0); qs.push(q0.clone()); }
        let worst = 0; for (const q of qs) worst = Math.max(worst, q.angleTo(qs[0]));
        return { worst: +(worst * 180 / Math.PI).toFixed(3) };
      });
      if (wind.why || wind.worst > 0.5) fail(`with the world held her head moves ${JSON.stringify(wind)}° (a turn laid over the clip each frame)`); else ok(`the world held: her head keeps its turn (${wind.worst}° over 50 frames)`);
      await catShot('met');
    }
    // a pouch of cat food from the corner shop, paid from the purse (konbini.js sells it; tools/purse_play.js plays the counter)
    const buy = await G(() => { const g = window.__game, P = g.purse(), c0 = P.balance().cash, r = P.spend(160, 'konbini:cat_food', { by: 'cash' }); if (r.ok) g.stray.treat(); return { ok: r.ok, paid: c0 - P.balance().cash, treats: g.stray.state().treats }; });
    if (!buy.ok || buy.paid !== 160 || buy.treats !== 1) fail(`a pouch of cat food: ${JSON.stringify(buy)}`);
    a = await act();
    if (!/cat food/i.test(a)) fail(`with a pouch in hand, nothing offers it to her (${a}; ${JSON.stringify(await G(() => { const g = window.__game, c = g.stray.cat; return { d: Math.hypot(c.x - g.player.x, c.y - g.player.y), st: g.stray.state(), cine: g.cine.active && g.cine.label, mode: g.player.mode }; }))})`);
    else {
      await G(() => window.__game.interact());
      let eat = null;
      for (let i = 0; i < 30 && !(eat && eat.clip === 'eat'); i++) { await frames(10); eat = await G(() => { const c = window.__game.stray.cat; return { clip: c.clip, st: c.state }; }); }
      if (!eat || eat.clip !== 'eat') fail(`fed, she does not eat (${JSON.stringify(eat)})`); else { ok('fed: she crouches over the dish and eats'); await catShot('eat'); }
      // (the pouch eaten, she leads: read from the moment she has eaten, every half second. A find a few metres off is
      // reached and sat by inside the 13 s this once waited, and she was taken to lead nowhere: issue 213)
      let led = null;
      for (let i = 0; i < 26; i++) { await frames(10); led = await G(() => Object.assign({}, window.__game.stray.state(), { found: Object.keys(window.__game.finds.found()) })); if (led.led || led.ledLast) break; }
      const there = led && !led.led && led.ledLast ? await G(id => { const g = window.__game, c = g.stray.cat, f = g.finds.list().find(q => q.id === id); return c && f ? Math.hypot(c.x - f.stand[0], c.y - f.stand[1]) : null; }, led.ledLast) : null;
      if (there != null && there < 3.2) ok(`fed, she led you to the notebook's ${led.ledLast} a few metres off, and sits ${there.toFixed(1)} m from where it is seen`);
      else if (!led || !led.led) fail(`fed for the first time, she leads you nowhere (${JSON.stringify(led)})`);
      else {
        // (followed on foot: the player walked after her, a step a frame towards her, until she sits by the thing)
        const r = await G(async () => {
          const g = window.__game, S = g.stray, c = S.cat, f = g.finds.list().find(q => q.id === S.state().led);
          for (let i = 0; i < 1600; i++) {
            const d = Math.hypot(c.x - g.player.x, c.y - g.player.y);
            if (d > 1.6) { const a = Math.atan2(c.y - g.player.y, c.x - g.player.x), st = Math.min(0.065, d - 1.4); const nx = g.player.x + Math.cos(a) * st, ny = g.player.y + Math.sin(a) * st, w = g.nav.walk(nx, ny, g.player.z + 0.3, true); if (w.ok) { g.player.x = nx; g.player.y = ny; g.player.z = w.z; } }
            g.frame(0.05); S.update(0.05); if (i % 10 === 9) await new Promise(r => setTimeout(r, 10));
            if (!S.state().led) break;
          }
          return { done: !S.state().led, d: Math.hypot(c.x - f.stand[0], c.y - f.stand[1]), id: f.id, st: c.state };
        });
        if (!r.done) fail(`led to ${r.id}: she never got there (${JSON.stringify(r)})`); else ok(`fed, she led you to the notebook's ${r.id}, and sits ${r.d.toFixed(1)} m from where it is seen`);
        await catShot('led');
      }
    }
  }
  await b.close();
  console.log(errors.length ? `${errors.length} failure(s)` : 'stray: all well');
  process.exit(errors.length ? 1 : 0);
})();
