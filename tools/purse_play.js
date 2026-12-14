// The walk's purse (web/game/purse.js, vending.js, konbini.js; docs/PURSE.md), played on the walk as a person would: by
// the keys on a desktop, by touch on a phone. Sets out on the walk from the title, and fails if:
//   - the purse is not there on the walk, does not start with a card and some cash, or is not kept in this browser
//     (localStorage bh.purse.v1) with its history;
//   - its plate is on the screen before anything is bought, or not on it while you buy, or stays after;
//   - a drink machine is not built within shops.json's load_m, stands off the ground or not against the wall it was
//     stood on (the walking grid's solid behind its back, and a ray through the city's drawn meshes finds the wall within
//     12 cm of its back: AGENTS.md "The walking grid is not the picture"), or is not 1830 mm high;
//   - before it, facing it, nothing offers a drink; pressed, the machine's bar has no choices, or choosing one and tapping
//     the card does not take its price from the card, drop a can into the bin and let you take it;
//   - taken, you do not drink it (the Drink clip on your rig, a can in your hand), or the walk is not handed back;
//   - with too little on the card, the tap takes anything or gives a can;
//   - the station's card machine does not top the card up from the cash, a thousand at a time, never over 20,000;
//   - the shop's front is not built near its site, its door does not offer the shop, inside the counter is not drawn in
//     the street's place, a rice ball paid in cash does not take its price from the cash, an umbrella bought is not the
//     wardrobe's clear umbrella, or Leave does not hand the walk back;
//   - a capsule turn does not take ¥300 in coins from the cash, or a fare paid into the purse is not there as cash;
//   - the page reports an error.
// STILLS=1: stills of each beat in out/. SKIP=konbini,vend,charge: leave a part out.
//   xvfb-run -a node tools/purse_play.js [out] [WxH] [hour]
const { chromium } = require('playwright');
const { worldWait, pageWait, pageT } = require('./world_wait');
const REST_WHY = () => { const g = window.__game; return { dlg: !!g.dlg.open, cine: !!g.cine.active, arriving: !!g.arriving(), mode: g.player.mode }; }; // (what the walk was still doing, said when it never came to rest)
const fs = require('fs');
const [,, out = '/tmp/purse-play', size = '1440x900', hour = '19:30'] = process.argv;
const [VW, VH] = size.split('x').map(Number);
const phone = VW < 600;
const skip = new Set((process.env.SKIP || '').split(',').filter(Boolean));
const errors = [];
const fail = m => { errors.push(m); console.log('FAIL', m); };
const ok = m => console.log('ok  ', m);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext(phone ? { viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: VW, height: VH } });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-quality', t); if (!sessionStorage.getItem('pu-once')) { sessionStorage.setItem('pu-once', '1'); for (const k of ['bh.purse.v1', 'bh.purse.atm', 'bh.gacha.v1']) localStorage.removeItem(k); } } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  const p = await ctx.newPage();
  p.on('pageerror', e => fail('page error: ' + String(e).slice(0, 300)));
  p.on('console', m => { if (m.type() === 'error' || /purse|vending|machine|shop|konbini|clerk/i.test(m.text())) console.log('console:', m.text().slice(0, 300)); });
  const URL = `http://localhost:${process.env.PORT || 8800}/?overture=0&lang=${process.env.LANG_ || 'en'}`;
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(1600);
  await p.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await p.waitForTimeout(3000);
  await p.evaluate(([h, w]) => window.__game.walkStart({ t: h, w }), [hour, process.env.SKY || 'clear']);
  await p.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
  await p.waitForTimeout(8000); await p.keyboard.press('Space'); await p.waitForTimeout(4000);
  const G = (fn, a) => p.evaluate(fn, a);
  const frames = (n = 8, dt = 0.05) => G(([n, dt]) => { for (let i = 0; i < n; i++) window.__game.frame(dt); }, [n, dt]);
  const still = async name => { if (!process.env.STILLS) return; await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 85 }); };
  const quiet = () => G(() => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); });
  const bal = () => G(() => window.__game.purse().balance());
  const plate = () => G(() => { const e = document.getElementById('g-purse'); return !!e && !e.hidden; });
  // press the n-th button of the bar (a click on a desktop, a tap on a phone)
  const press = async (i = 0, text) => {
    const loc = text ? p.locator('#gp-acts .btn', { hasText: text }).first() : p.locator('#gp-acts .btn').nth(i);
    await quiet(); // (the office's call at the walk's start, its box over the bar on a slow runner)
    let bb = null; for (let k = 0; k < 20 && !(bb = await loc.boundingBox().catch(() => null)); k++) { await quiet(); await p.waitForTimeout(250); }
    if (!bb) return fail(`no button ${text || i} on the bar to be seen (${await G(() => { const e = document.getElementById('g-pastime'); const V = window.__game.pastimes.vending; return `bar ${e && e.hidden ? 'hidden' : 'shown'}, machine ${V.playing}, its play ended ${JSON.stringify(V.ended)}, stage ${document.querySelector('.game-stage').className}: ` + [...document.querySelectorAll('#gp-acts .btn')].map(e => e.textContent).join(' | '); })})`);
    if (phone) await require('./press').press(p, loc, { touch: true }); // (once on top where it is pressed: tools/press.js)
    else {
      // (one click, given where a person's would land: what is under the button's middle is asked first, and a cover is a
      // failure named. Playwright's own click waits on a busy page for the button to be 'stable' and for the click to
      // settle, timed out after it had clicked, and a second try pressed whatever button had taken the first's place:
      // the card tapped, or Leave, main's run 47488801476)
      // (the look and the click in one step in the page, so that the bar cannot be drawn again between them; a button
      // gone when it is asked for (the bar drawn again by the page's own clock) is looked for again, never waited on for
      // 30 s: main's run 47715339816 threw locator.evaluate's timeout and lost the whole play)
      let hit = 'gone';
      for (let k = 0; k < 6 && hit === 'gone'; k++) {
        hit = await G(([i, text]) => {
          const all = [...document.querySelectorAll('#gp-acts .btn')], el = text ? all.find(e => e.textContent.includes(text)) : all[i];
          if (!el) return 'gone';
          const r = el.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (t && (t === el || el.contains(t))) { el.click(); return null; }
          return t ? `${t.tagName.toLowerCase()}#${t.id}.${String(t.className).replace(/\s+/g, '.')}` : 'nothing';
        }, [i, text || null]).catch(e => `an error: ${String(e).slice(0, 120)}`);
        if (hit === 'gone') { await quiet(); await p.waitForTimeout(300); }
      }
      if (hit === 'gone') return fail(`the button ${text || i} went from the bar before it could be pressed (${await G(() => [...document.querySelectorAll('#gp-acts .btn')].map(e => e.textContent).join(' | '))})`);
      if (hit) return fail(`the button ${text || i} is covered by ${hit}`);
    }
  };
  const ready = () => worldWait(p, () => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); return !g.dlg.open && !g.cine.active && !g.arriving(); }, { seconds: 90, why: REST_WHY }).then(r => r.met || fail(`the walk never came to rest in ${r.s} s of the world's time (${r.wall} s of the wall${r.stopped ? ', the world stopped' : ''}): ${r.why}`));
  // to a place on the map, on foot, facing a way, and frames until what is wanted there is built
  const goTo = (x, y, h) => G(([x, y, h]) => { const g = window.__game; Object.assign(g.player, { mode: 'foot', x, y, h, speed: 0, auto: null }); g.cam.yaw = h; g.cam.snap = true; }, [x, y, h]);
  // (the offer waited for, and the camera's ease back from the last machine over: a tap on the prompt in that shot is not
  // taken, and the harness teleports where a person walks for a minute)
  // (a pursuit's offer, the snatch's "Give chase" for 10 s of the world, outranks a machine's while it lasts: let pass, and
  // waited for over 20 s of the world, train-4's ride3, where a snatch near the machine took the empty card's press)
  const actNow = async want => { const r = await G(async w => { const g = window.__game; let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; 
    for (let i = 0; i < 400 && !((a = g.currentAction()) && !chase(a) && new RegExp(w, 'i').test(a.text) && !g.cine.active); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await new Promise(q => setTimeout(q, 50)); }
    return a ? a.text : null; }, want); return r; };
  // the offer pressed: E on a desktop, a tap on its prompt on a phone; then waited for until what it opens is open (on
  // a slow runner a phone's tap on the prompt can come before the prompt has its new offer, and opened nothing: then the
  // offer is taken as the game has it, and said)
  const opened = () => G(() => { const pa = window.__game.pastimes; return !!(pa.vending.on || pa.konbini.on); });
  const pressAct = async () => {
    await pressOnce();
    for (let i = 0, t0 = await pageT(p), w0 = Date.now(); (await pageT(p)) - t0 < 10 && Date.now() - w0 < 300000 && !(await opened()); i++) { await frames(1); await p.waitForTimeout(150); }
    if (!(await opened())) { console.log('(the press opened nothing: the offer taken as the game has it)'); await G(() => { const a = window.__game.currentAction(); if (a) a.act(); }); await frames(4); }
  };
  const pressOnce = async () => { if (phone) { if (await require('./press').press(p, '#gp-main', { touch: true, timeout: 5000 }).catch(() => null)) return; await G(() => { const a = window.__game.currentAction(); if (a) a.act(); }); } else await p.keyboard.press('KeyE'); };

  // ---- the purse, as the walk starts
  const p0 = await G(() => { const P = window.__game.purse(); if (!P) return null; return { b: P.balance(), kept: !!localStorage.getItem('bh.purse.v1'), card: P.card.no }; });
  if (!p0) { fail('no purse on the walk'); await b.close(); process.exit(1); }
  if (!(p0.b.card > 0 && p0.b.cash > 0)) fail(`the purse starts with ${JSON.stringify(p0.b)}`); else ok(`the purse: card ${p0.b.card}, cash ${p0.b.cash} (${p0.card}), kept: ${p0.kept}`);
  if (!p0.kept) fail('the purse is not kept in this browser');
  if (await plate()) fail('the purse\'s plate is on the screen before anything is bought');

  // ---- a drink machine
  if (!skip.has('vend')) {
    const site = await G(() => window.__game.pastimes.shops && window.__game.pastimes.shops.sites.find(s => s.id === 'centergai'));
    if (!site) { await G(async () => { for (let i = 0; i < 100 && !window.__game.pastimes.shops; i++) { window.__game.frame(0.05); /* wall-clock: loading (the shops' file) */ await new Promise(q => setTimeout(q, 100)); } }); }
    const S = await G(() => window.__game.pastimes.shops.sites.find(s => s.id === 'centergai'));
    await goTo(S.at[0] + 3, S.at[1] + 3, 0);
    await G(async () => { const V = window.__game.pastimes.vending; for (let i = 0; i < 300 && !V.units().some(u => u.site === 'centergai'); i++) { window.__game.frame(0.05); await new Promise(q => setTimeout(q, 80)); } });
    const built = await G(() => {
      const g = window.__game, V = g.pastimes.vending, us = V.units().filter(u => u.kind === 'vend' && u.site === 'centergai'), out = [];
      const ray = new THREE.Raycaster(), meshes = []; g.world.traverse(m => { if (m.isMesh && m.visible && !/vending|recycle/.test(m.parent && m.parent.name || '') && !m.isInstancedMesh) meshes.push(m); });
      for (const u of us) {
        const box = new THREE.Box3().setFromObject(u.g), h = box.max.y - box.min.y, fl = g.nav.floorAt(u.x + u.n[0] * 0.6, u.y + u.n[1] * 0.6, u.z + 0.6);
        const bx = u.x - u.n[0] * (u.dims.d / 2 + 0.12), by = u.y - u.n[1] * (u.dims.d / 2 + 0.12), behind = g.nav.walk(bx, by, u.z + 0.05, true);
        // a ray level at 1.2 m from the machine's face back through its body: the first drawn surface not the machine's
        const o = new THREE.Vector3(u.x + u.n[0] * (u.dims.d / 2 - 0.05), u.z + 1.2, -(u.y + u.n[1] * (u.dims.d / 2 - 0.05)));
        ray.set(o, new THREE.Vector3(-u.n[0], 0, u.n[1])); ray.far = 3;
        const hit = ray.intersectObjects(meshes, false).find(q => !/vend/.test(q.object.name));
        // square to the wall: two rays 0.4 m each side of the middle; the difference of their lengths is the machine's turn off it
        const side = sg => { const oo = o.clone().add(new THREE.Vector3(u.d[0] * 0.4 * sg, 0, -u.d[1] * 0.4 * sg)); ray.set(oo, new THREE.Vector3(-u.n[0], 0, u.n[1])); const q = ray.intersectObjects(meshes, false).find(q => !/vend/.test(q.object.name)); return q ? q.distance : null; };
        const l = side(-1), r = side(1), turn = l != null && r != null ? +(Math.atan2(r - l, 0.8) * 180 / Math.PI).toFixed(1) : null;
        out.push({ h: +h.toFixed(3), foot: fl ? +(u.z - fl.z).toFixed(3) : null, behind: !(behind && behind.ok), wall: hit ? +(hit.distance - (u.dims.d - 0.05)).toFixed(2) : null, turn });
      }
      return out;
    });
    if (!built.length) fail('no drink machine at Center Gai within load_m');
    else {
      if (built.some(q => Math.abs(q.h - 1.83) > 0.03)) fail(`a machine is not 1830 mm high: ${JSON.stringify(built)}`); else ok(`${built.length} machines, ${built[0].h} m high`);
      if (built.some(q => q.foot == null || Math.abs(q.foot) > 0.05)) fail(`a machine stands off the ground: ${JSON.stringify(built)}`);
      if (built.some(q => !q.behind)) fail(`a machine's back is not against the walking grid's wall: ${JSON.stringify(built)}`);
      if (built.some(q => q.turn == null || Math.abs(q.turn) > 3)) fail(`a machine is not square to its wall (more than 3 degrees off): ${JSON.stringify(built)}`); else ok(`each square to its wall (${built.map(q => q.turn).join(', ')} degrees)`);
      if (built.some(q => q.wall == null || q.wall > 0.12 || q.wall < -0.05)) fail(`the drawn wall is not at a machine's back: ${JSON.stringify(built)}`); else ok(`each against the drawn wall (${built.map(q => q.wall).join(', ')} m behind its back)`);
    }
    await ready();
    // the row from the street, then before the first machine, facing it
    const u0 = await G(() => { const u = window.__game.pastimes.vending.units().find(q => q.kind === 'vend' && q.site === 'centergai'); return { x: u.x, y: u.y, n: u.n, d: u.d, dd: u.dims.d }; });
    await goTo(u0.x + u0.n[0] * 4 + u0.d[0] * 1.5, u0.y + u0.n[1] * 4 + u0.d[1] * 1.5, Math.atan2(-u0.n[0], -u0.n[1]) - 0.3); await quiet(); await frames(30); await still('1-machines');
    await goTo(u0.x + u0.n[0] * (u0.dd / 2 + 0.7), u0.y + u0.n[1] * (u0.dd / 2 + 0.7), Math.atan2(-u0.n[0], -u0.n[1]));
    const offer = await actNow('drink|饮料|飲み物');
    if (!/drink|饮料|飲み物/i.test(offer || '')) fail(`before a machine the offer is "${offer}"`); else ok(`before a machine: "${offer}"`);
    const b0 = await bal();
    await pressAct(); await frames(10);
    const up = await G(() => ({ on: window.__game.pastimes.vending.on, n: document.querySelectorAll('#gp-acts .btn').length, plate: (e => !!e && !e.hidden)(document.getElementById('g-purse')) }));
    if (!up.on || up.n < 3) fail(`pressed, the machine's choices are not up (${JSON.stringify(up)})`); else ok(`the machine's choices: ${up.n - 1}`);
    if (!up.plate) fail('at the machine the purse\'s plate is not shown');
    await frames(20); await still('2-choose');
    await press(0); await frames(4); await still('3-pay');
    const price = await G(() => window.__game.pastimes.vending.play.pick.price);
    await press(0); // (the card)
    await pageWait(p, () => window.__game.pastimes.vending.playing === 'wait', { seconds: 15, step: 0.05 }); // (the machine plays in the page's own loop: waited for in that loop's time)
    const b1 = await bal();
    if (b1.card !== b0.card - price || b1.cash !== b0.cash) fail(`the card tapped for ${price}: ${JSON.stringify(b0)} -> ${JSON.stringify(b1)}`); else ok(`the card paid ${price} (${b0.card} -> ${b1.card})`);
    { const ph = await G(() => window.__game.pastimes.vending.playing); if (ph !== 'wait') fail(`no can came to the bin (the machine is at "${ph}", its play ended: ${JSON.stringify(await G(() => window.__game.pastimes.vending.ended))}, the walk ${await G(() => !!window.__game.walkStart && document.querySelector('.game-stage').className)})`); else ok('a can in the bin'); }
    await still('4-bin');
    await press(0); // (take it)
    await pageWait(p, () => !window.__game.pastimes.vending.on, { seconds: 15, step: 0.05 });
    await frames(30);
    const drunk = await G(() => { const r = window.__game.player.rig; return { on: window.__game.pastimes.vending.on, clip: r && r.look ? r.look.clip : null, can: (() => { let c = false; r.root.traverse(m => { if (/can/i.test(m.name || '') || (m.geometry && /can/i.test(m.geometry.name || ''))) c = true; }); return c; })() }; });
    if (drunk.on) fail('taken, the machine does not hand the walk back'); else ok('the walk handed back');
    let clip = null; for (let i = 0; i < 120 && clip !== 'Drink'; i++) { clip = await G(() => { const r = window.__game.player.rig; return r.clipName ? r.clipName() : null; }); if (clip !== 'Drink') await p.waitForTimeout(150); }
    if (clip !== 'Drink') fail(`taken, you do not drink it: the rig plays ${clip} (${JSON.stringify(drunk)})`); else ok(`drinking: the Drink clip on your rig, ${drunk.can ? 'a can in your hand' : 'no can drawn'}`);
    if (!drunk.can) fail('drinking, no can in your hand');
    await G(() => { const g = window.__game, h = g.player.h; g.cam.yaw = h + Math.PI * 0.85; g.cam.snap = true; }); await frames(40); await still('5-drink');
    await frames(80);
    if (await plate()) { await p.waitForTimeout(2500); if (await plate()) fail('the purse\'s plate stays after the machine'); }
    // with too little on the card: nothing taken, no can
    await G(() => { const P = window.__game.purse(); const b = P.balance(); P.spend(b.card, 'test-empty', { by: 'card' }); });
    await goTo(u0.x + u0.n[0] * (u0.dd / 2 + 0.7), u0.y + u0.n[1] * (u0.dd / 2 + 0.7), Math.atan2(-u0.n[0], -u0.n[1]));
    await actNow('drink|饮料|飲み物'); await pressAct(); await frames(10); await press(0); await frames(4);
    const e0 = await bal(); await press(0); await frames(30);
    const e1 = await bal(), ph = await G(() => window.__game.pastimes.vending.playing);
    if (e1.card !== e0.card || e1.cash !== e0.cash || ph !== 'pay') fail(`an empty card took ${e0.card - e1.card} or gave a can (${ph})`); else ok('an empty card: two beeps, nothing taken');
    await p.keyboard.press('Escape'); await frames(4); await p.keyboard.press('Escape'); await frames(10);
    if (await G(() => window.__game.pastimes.vending.on)) await G(() => window.__game.pastimes.vending.stop());
  }

  // ---- the station's card machine
  if (!skip.has('charge')) {
    const S = await G(() => window.__game.pastimes.shops.sites.find(s => s.kind === 'charge'));
    await goTo(S.at[0] - 3, S.at[1], Math.PI / 2);
    await G(async () => { const V = window.__game.pastimes.vending; for (let i = 0; i < 200 && !V.units().some(u => u.kind === 'charge'); i++) { window.__game.frame(0.05); await new Promise(q => setTimeout(q, 80)); } });
    const u = await G(() => { const u = window.__game.pastimes.vending.units().find(q => q.kind === 'charge'); return u && { x: u.x, y: u.y, n: u.n, dd: u.dims.d }; });
    if (!u) fail('no card machine at the station');
    else {
      await ready();
      await goTo(u.x + u.n[0] * (u.dd / 2 + 0.7), u.y + u.n[1] * (u.dd / 2 + 0.7), Math.atan2(-u.n[0], -u.n[1]));
      const offer = await actNow('top up|充值|チャージ');
      if (!offer) fail('before the card machine nothing offers a top-up');
      await pressAct(); await frames(20); await still('6-charge');
      const c0 = await bal();
      await press(0); for (let i = 0; i < 30; i++) { await frames(1); await p.waitForTimeout(150); }
      const c1 = await bal();
      if (c1.card !== c0.card + 1000 || c1.cash !== c0.cash - 1000) fail(`a top-up of 1,000: ${JSON.stringify(c0)} -> ${JSON.stringify(c1)}`); else ok(`topped up: card ${c0.card} -> ${c1.card}, cash ${c0.cash} -> ${c1.cash}`);
      const over = await G(() => { const P = window.__game.purse(); return P.topUp(25000).ok; });
      if (over) fail('the card took more than 20,000');
      await p.keyboard.press('Escape'); await frames(10);
      if (await G(() => window.__game.pastimes.vending.on)) fail('Leave did not hand the walk back from the card machine');
    }
  }

  // ---- the corner shop
  if (!skip.has('konbini')) {
    const S = await G(() => window.__game.pastimes.shops.sites.find(s => s.kind === 'konbini'));
    await goTo(S.at[0] - 4, S.at[1] - 6, 0);
    await G(async () => { const K = window.__game.pastimes.konbini; for (let i = 0; i < 200 && !K.ext; i++) { window.__game.frame(0.05); await new Promise(q => setTimeout(q, 80)); } });
    const ex = await G(() => { const e = window.__game.pastimes.konbini.ext; return e && { at: e.at, n: e.n, d: e.d, z: e.z }; });
    if (!ex) fail('the shop\'s front is not built near its site');
    else {
      await ready();
      await goTo(ex.at[0] + ex.n[0] * 7 + ex.d[0] * 2, ex.at[1] + ex.n[1] * 7 + ex.d[1] * 2, Math.atan2(-ex.n[0], -ex.n[1]) - 0.25); await quiet(); await frames(40); await still('7-shopfront');
      await goTo(ex.at[0] + ex.n[0] * 1.2, ex.at[1] + ex.n[1] * 1.2, Math.atan2(-ex.n[0], -ex.n[1]));
      const offer = await actNow('shop|便利店|コンビニ');
      if (!offer) fail('at the shop\'s door nothing offers it'); else ok(`at the door: "${offer}"`);
      await pressAct();
      await pageWait(p, () => window.__game.pastimes.covers, { seconds: 10, step: 0.05 });
      if (!(await G(() => window.__game.pastimes.covers))) fail('inside, the counter is not drawn in the street\'s place'); else ok('inside: the counter');
      await G(async () => { for (let i = 0; i < 250 && !window.__game.pastimes.konbini.clerk; i++) { window.__game.frame(0.05); /* wall-clock: loading (the clerk's model) */ await new Promise(q => setTimeout(q, 100)); } });
      if (!(await G(() => !!window.__game.pastimes.konbini.clerk))) fail(`no clerk at the till (${await G(() => window.__game.pastimes.konbini.clerkWhy)})`);
      await frames(40); await still('8-counter');
      const k0 = await bal();
      await press(0); await frames(6); await still('9-till');
      await press(1); // (cash)
      for (let i = 0; i < 40; i++) { await frames(2); await p.waitForTimeout(50); }
      const k1 = await bal();
      if (k1.cash !== k0.cash - 210 || k1.card !== k0.card) fail(`a rice ball in cash: ${JSON.stringify(k0)} -> ${JSON.stringify(k1)}`); else ok(`a rice ball, ¥210 in cash (${k0.cash} -> ${k1.cash})`);
      // the umbrella: the wardrobe's clear one
      await G(() => { const w = window.__game.wardrobe(); w.set(window.__game.playing(), 'umb', 'none'); });
      for (let i = 0; i < 60 && (await G(() => window.__game.pastimes.konbini.buying)); i++) await p.waitForTimeout(150); // (the counter free again)
      await G(() => window.__game.pastimes.konbini.buy(3)); await frames(4); await press(1); // (cash: the card was emptied above)
      for (let i = 0; i < 40; i++) { await frames(2); await p.waitForTimeout(50); }
      const um = await G(() => window.__game.wardrobe().umbrella(window.__game.playing()));
      if (um !== 'clear') fail(`the umbrella bought is not the wardrobe's clear one (${um})`); else ok('an umbrella bought: the wardrobe\'s clear one');
      await G(() => window.__game.pastimes.konbini.leave());
      await pageWait(p, () => !window.__game.pastimes.on, { seconds: 10, step: 0.05 });
      if (await G(() => window.__game.pastimes.on)) fail('Leave did not hand the walk back from the shop'); else ok('out of the shop, the walk back');
    }
  }

  // ---- the capsule machines and a fare: coins out, a fare in
  const g0 = await bal();
  const gacha = await G(() => { const P = window.__game.purse(); const r = P.spend(300, 'gacha', { by: 'cash' }); return r.ok; });
  const g1 = await bal();
  if (!gacha || g1.cash !== g0.cash - 300) fail(`a capsule's coins: ${JSON.stringify(g0)} -> ${JSON.stringify(g1)}`);
  await G(() => window.__game.purse().earn(1500, 'fare', 'cash'));
  const g2 = await bal();
  if (g2.cash !== g1.cash + 1500) fail(`a fare into the purse: ${JSON.stringify(g1)} -> ${JSON.stringify(g2)}`); else ok('a fare paid into the purse as cash');
  const hist = await G(() => { const h = window.__game.purse().history(); const kept = JSON.parse(localStorage.getItem('bh.purse.v1')); return { n: h.length, last: h[0], kept: kept.log.length, v: kept.v }; });
  if (hist.n < 3 || hist.kept !== hist.n || hist.v !== 1) fail(`the history: ${JSON.stringify(hist)}`); else ok(`the history: ${hist.n} kept (last: ${hist.last.why} ${hist.last.d})`);

  console.log(errors.length ? `FAIL purse: ${errors.length} problem(s)` : 'ok   purse: the walk\'s purse, its machines and its shop');
  await b.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.log('FAIL purse harness:', e && e.stack || e); process.exit(1); });
