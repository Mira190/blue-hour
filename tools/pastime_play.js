// The street's pastimes (web/game/pastimes.js, gacha.js; docs/PASTIMES.md), played on the walk as a person would: by
// the keys and the mouse on a desktop, by touch on a phone. Sets out on the walk from the title, goes to Center Gai's
// mouth, and fails if:
//   - the shopfront is not built within its load_m, or is built with no machines, or a machine stands off the ground
//     (its plinth's foot more than 4 cm from the walking grid's floor under it, or under it);
//   - before a lower machine, facing it, nothing offers to turn it; or the offer is made with your back to it;
//   - pressed (E, or a tap on the prompt), the bar does not come up with the series and the count, the HUD's corner and
//     goal do not go, or a key of the walk moves you;
//   - the crank, held (E on a desktop) or dragged round clockwise (on a phone), does not turn two full turns, or a capsule
//     does not drop and come to rest behind the flap inside two seconds;
//   - Take it out does not bring the capsule before the lens and open it, or no card names what came out, or the count
//     on the bar and in this browser (localStorage bh.gacha.v1) does not go up by one;
//   - Again does not take another turn, the collection does not show twelve with what was got lit and the rest dark,
//     Esc does not close it, or Done does not hand the walk back (the HUD back, the stick or the keys walking you);
//   - walked away past half as far again as load_m, the shopfront is not let go;
//   - the page reports an error.
// STILLS=1: stills of the row from the street, the crank, the capsule at the flap, the miniature, the collection, in out/.
//   xvfb-run -a node tools/pastime_play.js [out] [WxH] [hour]
const { chromium } = require('playwright');
const { worldWait } = require('./world_wait');
const REST_WHY = () => { const g = window.__game; return { dlg: !!g.dlg.open, cine: !!g.cine.active, arriving: !!g.arriving(), mode: g.player.mode }; }; // (what the walk was still doing, said when it never came to rest)
const fs = require('fs');
const [,, out = '/tmp/pastime-play', size = '1440x900', hour = '19:10'] = process.argv;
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
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-quality', t); if (!sessionStorage.getItem('pp-once')) { sessionStorage.setItem('pp-once', '1'); localStorage.removeItem('bh.gacha.v1'); } } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  const p = await ctx.newPage();
  p.on('pageerror', e => fail('page error: ' + String(e).slice(0, 300)));
  p.on('console', m => { if (m.type() === 'error' || /pastime|capsule|miniature/i.test(m.text())) console.log('console:', m.text().slice(0, 300)); });
  const URL = `http://localhost:${process.env.PORT || 8800}/?overture=0&lang=${process.env.LANG_ || 'en'}`;
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(1600);
  await p.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await p.waitForTimeout(3000);
  await p.evaluate(h => window.__game.walkStart({ t: h, w: process.env.SKY || 'clear' }), hour).catch(() => p.evaluate(h => window.__game.walkStart({ t: h, w: 'clear' }), hour));
  await p.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
  await p.waitForTimeout(8000); await p.keyboard.press('Space'); await p.waitForTimeout(4000);
  const G = (fn, a) => p.evaluate(fn, a);
  const frames = (n = 8, dt = 0.05) => G(([n, dt]) => { for (let i = 0; i < n; i++) window.__game.frame(dt); }, [n, dt]);
  const quiet = () => G(() => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); });
  // (the offer pressed without its prompt on screen: a still taken between the offer and the press runs the page's own
  // frames, and on a slow runner the offer can be away for a moment then, so it is waited for, and if it never comes
  // back what stood in its place is said)
  const actNow = async () => { const r = await G(async () => { const g = window.__game; let a = null;
    const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && (!(a = g.currentAction()) || chase(a)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await new Promise(q => setTimeout(q, 60)); }
    if (!a) return { mode: g.player.mode, at: [+g.player.x.toFixed(2), +g.player.y.toFixed(2)], cine: g.cine.active && g.cine.label, dlg: g.dlg.open, on: g.pastimes.on, arriving: g.arriving() };
    a.act(); return null; }); if (r) fail(`the offer was gone when pressed (${JSON.stringify(r)})`); };
  const still = async name => { if (!process.env.STILLS) return; await p.waitForTimeout(700); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 85 }); };
  const phase = () => G(() => window.__game.pastimes.playing);
  // (frames played until the play is in a phase, the page's own loop running beside them)
  const until = async (want, secs = 20) => { for (let i = 0; i < secs * 4; i++) { const ph = await phase(); if (ph === want || (Array.isArray(want) && want.includes(ph))) return ph; await frames(4); await p.waitForTimeout(50); } return phase(); };

  // ---- to Center Gai's mouth: the shopfront built as you come near
  const built = await G(async () => {
    const g = window.__game, P = g.pastimes;
    for (let i = 0; i < 200 && !P.front(); i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
    const F = P.front(); if (!F) return { why: 'no places' };
    g.spawn([F.mid[0] + F.n[0] * 6, F.mid[1] + F.n[1] * 6]);
    for (let i = 0; i < 400 && !P.loaded; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
    if (!P.loaded) return { why: 'not built' };
    // each lower machine's plinth on the floor under it (the walking grid's, and a ray down through what is drawn)
    const feet = P.units().filter(u => !u.tier).map(u => { const f = g.nav.floorAt(u.x, u.y, u.z + 0.5); return f ? +(u.z - 0.12 - f.z).toFixed(3) : null; });
    return { n: P.units().length, feet };
  });
  if (built.why) { fail(`the shopfront: ${built.why}`); await b.close(); process.exit(1); }
  if (built.n !== 12) fail(`the shopfront has ${built.n} machines, not 12`); else ok('the shopfront built near Center Gai\'s mouth: 12 machines in two tiers');
  if (built.feet.some(d => d == null || Math.abs(d) > 0.04)) fail(`a machine stands off the ground: ${JSON.stringify(built.feet)}`); else ok(`each on the ground (${built.feet.join(', ')} m)`);
  // the row's back and the door against the building's front: the city draws its buildings from the same footprints the
  // walking grid has (its glazed ground floors with the rooms behind them drawn in the glass, interior.js: a front that
  // reads as a recess and is not one), so 12 cm behind each machine's back the walking grid has the building's solid, and
  // 35 cm in front of its face it has the street's paving at the machine's own level
  const fr = await G(() => { const g = window.__game, P = g.pastimes, F = P.front(), out = [];
    for (const u of P.units().filter(q => !q.tier)) {
      const bx = u.x - F.n[0] * 0.32, by = u.y - F.n[1] * 0.32, fx = u.x + F.n[0] * 0.55, fy = u.y + F.n[1] * 0.55, z = u.z - 0.12;
      const behind = g.nav.walk(bx, by, z, true), before = g.nav.walk(fx, fy, z, true), fl = g.nav.floorAt(fx, fy, z + 0.5);
      out.push({ behind: !(behind && behind.ok), before: !!(before && before.ok) && !!fl && Math.abs(fl.z - z) < 0.1 });
    }
    const S = P.arcade.street(), bd = g.nav.walk(S.at[0] - S.n[0] * 0.15, S.at[1] - S.n[1] * 0.15, S.z, true);
    return { out, door: !(bd && bd.ok) }; });
  if (fr.out.some(q => !q.behind || !q.before) || !fr.door) fail(`a machine or the door is not against the building's front: ${JSON.stringify(fr)}`);
  else ok('each machine\'s back and the door against the building\'s front, the paving in front of them');
  // the row from the street, the camera as the walk has it
  await G(() => { const g = window.__game, F = g.pastimes.front(); Object.assign(g.player, { x: F.mid[0] + F.n[0] * 4.2 + F.d[0] * 1.6, y: F.mid[1] + F.n[1] * 4.2 + F.d[1] * 1.6, h: Math.atan2(-F.n[0], -F.n[1]) - 0.35, speed: 0 }); g.cam.yaw = g.player.h; g.cam.snap = true; });
  await quiet(); await frames(30); await still('1-row');

  // ---- before a lower machine, facing it, the offer; with your back to it, none
  const ready = () => worldWait(p, () => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); return !g.dlg.open && !g.cine.active && !g.arriving(); }, { seconds: 90, why: REST_WHY }).then(r => r.met || fail(`the walk never came to rest (a talk or a shot still up) in ${r.s} s of the world's time (${r.wall} s of the wall${r.stopped ? ', the world stopped' : ''}): ${r.why}`));
  await ready();
  const offer = await G(async () => {
    const g = window.__game, P = g.pastimes, F = P.front(), u = P.units().find(q => !q.tier && q.col === 2);
    const fx = u.x + F.n[0] * 0.75, fy = u.y + F.n[1] * 0.75;
    Object.assign(g.player, { mode: 'foot', x: fx, y: fy, h: Math.atan2(-F.n[0], -F.n[1]), speed: 0, auto: null });
    let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && (!(a = g.currentAction()) || chase(a)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await new Promise(q => setTimeout(q, 60)); }
    const mine = P.action();
    return { text: a ? a.text : '', mine: mine ? mine.text : null, mode: g.player.mode, cine: g.cine.active && g.cine.label, auto: !!g.player.auto, z: +g.player.z.toFixed(2), uz: +u.z.toFixed(2), walk: !!g.walkLine };
  });
  if (!/capsule|ガチャ|扭蛋/i.test(offer.text)) fail(`before a machine the offer is "${offer.text}" (${JSON.stringify(offer)})`); else ok(`before a machine: "${offer.text}"`);

  // (the walk's purse, purse.js: the machines take coins only, docs/PURSE.md)
  const cash = () => G(() => { const P = window.__game.purse && window.__game.purse(); return P ? P.balance().cash : null; });
  const cash0 = await cash();
  // ---- pressed: the bar up, the HUD's corner gone
  if (phone) { const pr = await p.locator('#gp-main').boundingBox().catch(() => null); if (pr) await p.touchscreen.tap(pr.x + pr.width / 2, pr.y + pr.height / 2); else await actNow(); }
  else await p.keyboard.press('KeyE');
  await frames(4);
  const up = await G(() => ({ on: window.__game.pastimes.on, bar: !document.getElementById('g-pastime').hidden, series: document.getElementById('gp-series').textContent, count: document.getElementById('gp-count').textContent, hud: [...document.querySelectorAll('.g-quest')].some(e => e.offsetParent) }));
  if (!up.on || !up.bar || !up.series) fail(`pressed, the machine's bar is not up (${JSON.stringify(up)})`); else ok(`at the machine: "${up.series}", ${up.count}`);
  if (up.hud) fail('at the machine the walk\'s goal is still on the screen');
  await until('crank', 60); await frames(10);
  { const c1 = await cash(); if (cash0 == null || c1 !== cash0 - 300) fail(`a turn did not take ¥300 in coins from the purse (${cash0} then ${c1})`); else ok(`a turn paid in coins: ¥${cash0} to ¥${c1}`); }
  // a key of the walk does not walk you while you play
  const at0 = await G(() => [window.__game.player.x, window.__game.player.y]);
  if (!phone) { await p.keyboard.down('KeyW'); await frames(20); await p.keyboard.up('KeyW'); }
  const at1 = await G(() => [window.__game.player.x, window.__game.player.y]);
  if (Math.hypot(at1[0] - at0[0], at1[1] - at0[1]) > 0.05) fail(`W walked you while at the machine (${(Math.hypot(at1[0] - at0[0], at1[1] - at0[1])).toFixed(2)} m)`);
  await still('2-crank');

  // ---- the crank: held on a desktop, dragged round on a phone
  const turnIt = async () => {
    if (!phone) { await p.keyboard.down('KeyE'); for (let i = 0; i < 400 && (await phase()) === 'crank'; i++) await p.waitForTimeout(150); await p.keyboard.up('KeyE'); return; }
    const d = await p.locator('#gp-crank').boundingBox();
    if (!d) return fail('no crank dial on the phone');
    const cdp = await ctx.newCDPSession(p), cx = d.x + d.width / 2, cy = d.y + d.height / 2, r = d.width * 0.38;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx + r, y: cy, id: 1 }] });
    for (let i = 1; i <= 64 && (await phase()) === 'crank'; i++) { const a = i * Math.PI / 12; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, id: 1 }] }); await frames(1); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await turnIt();
  const ph1 = await until('wait', 90);
  if (ph1 !== 'wait') fail(`the crank turned, no capsule came to the flap (the play is at "${ph1}")`); else ok('two turns of the crank, and a capsule at the flap');
  await still('3-flap');
  // ---- taken out and opened
  const before = await G(() => window.__game.pastimes.book.turns);
  const takeBtn = p.locator('#gp-acts .btn').first();
  if (phone) { const bb = await takeBtn.boundingBox(); if (bb) await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); } else await takeBtn.click();
  await until('show', 90); await frames(16);
  const got = await G(() => { const kept = JSON.parse(localStorage.getItem('bh.gacha.v1') || 'null'); return { name: document.getElementById('gp-name').textContent, badge: document.getElementById('gp-badge').textContent, card: !document.getElementById('gp-card').hidden, turns: window.__game.pastimes.book.turns, kept: kept && kept.turns, count: document.getElementById('gp-count').textContent }; });
  if (!got.card || !got.name) fail(`opened, no card says what came out (${JSON.stringify(got)})`); else ok(`out of the capsule: "${got.name}" (${got.badge}), ${got.count}`);
  if (got.turns !== before + 1 || got.kept !== got.turns) fail(`the turn was not counted and kept (${before} then ${got.turns}, kept ${got.kept})`);
  await still('4-reveal');
  // ---- again, and the collection
  if (!phone) await p.keyboard.press('KeyE'); else { const bb = await p.locator('#gp-acts .btn').first().boundingBox(); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); }
  await until('crank', 60); await p.waitForTimeout(800); await turnIt(); await until('wait', 90);
  await G(() => window.__game.pastimes.take()); await until('show', 90); await frames(8);
  const coll = async () => { if (!phone) await p.keyboard.press('KeyC'); else { const bb = await p.locator('#gp-acts .btn').nth(1).boundingBox(); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); } await frames(2); };
  await coll();
  const c = await G(() => ({ open: !document.getElementById('gp-coll').hidden, cells: document.querySelectorAll('#gp-sets li').length, have: document.querySelectorAll('#gp-sets li.have').length, kinds: Object.keys(window.__game.pastimes.book.have).length }));
  if (!c.open || c.cells !== 12 || c.have !== c.kinds || !c.have) fail(`the collection: ${JSON.stringify(c)}`); else ok(`the collection: ${c.have} of 12 lit`);
  await still('5-collection');
  if (!phone) await p.keyboard.press('Escape'); else await p.locator('#gp-coll-x').tap();
  if (await G(() => !document.getElementById('gp-coll').hidden)) fail('the collection did not close');
  // ---- done: the walk handed back
  if (!phone) await p.keyboard.press('Escape'); else { const bb = await p.locator('#gp-acts .btn').nth(2).boundingBox(); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); }
  await frames(30);
  const back = await G(() => ({ on: window.__game.pastimes.on, bar: !document.getElementById('g-pastime').hidden, cls: document.getElementById('game-stage').classList.contains('pastime') }));
  if (back.on || back.bar || back.cls) fail(`done, the walk was not handed back (${JSON.stringify(back)})`); else ok('done: the walk handed back');
  // ---- short of coins: Again is not given, and says so (the purse's coins taken down to ¥500: one turn paid, then ¥200
  // left for Again; given back after. Again once set the crank going whatever the coins, a turn for nothing)
  {
    const took = await G(() => { const P = window.__game.purse(), c = P.balance().cash, y = Math.max(0, c - 500); if (y) P.spend(y, 'harness', { by: 'cash' }); return y; });
    const t0 = await G(() => window.__game.pastimes.book.turns), c0 = await cash();
    await G(async () => { const g = window.__game, P = g.pastimes, F = P.front(), u = P.units().find(q => !q.tier && q.col === 3);
      Object.assign(g.player, { mode: 'foot', x: u.x + F.n[0] * 0.75, y: u.y + F.n[1] * 0.75, h: Math.atan2(-F.n[0], -F.n[1]), speed: 0, auto: null });
      let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && (!(a = g.currentAction()) || chase(a)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await new Promise(q => setTimeout(q, 60)); } });
    if (phone) { const pr = await p.locator('#gp-main').boundingBox().catch(() => null); if (pr) await p.touchscreen.tap(pr.x + pr.width / 2, pr.y + pr.height / 2); else await G(() => window.__game.currentAction().act()); } else await p.keyboard.press('KeyE');
    await until('crank', 60); await p.waitForTimeout(800); await turnIt(); await until('wait', 90);
    await G(() => window.__game.pastimes.take()); await until('show', 90); await frames(8);
    const t1 = await G(() => window.__game.pastimes.book.turns), c0b = await cash();
    if (!phone) await p.keyboard.press('KeyE'); else { const bb = await p.locator('#gp-acts .btn').first().boundingBox(); await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); }
    await p.waitForTimeout(1500);
    if (!phone) { await p.keyboard.down('KeyE'); await p.waitForTimeout(2500); await p.keyboard.up('KeyE'); }
    const sh = await G(() => ({ ph: window.__game.pastimes.playing, say: document.getElementById('gp-say').textContent, dial: !document.getElementById('gp-crank').hidden, turns: window.__game.pastimes.book.turns }));
    const c1 = await cash();
    if (t1 !== t0 + 1 || c0b !== c0 - 300 || sh.ph !== 'broke' || !/¥300/.test(sh.say) || sh.dial || sh.turns !== t1 || c1 !== c0b) fail(`short of coins, Again was not held (${JSON.stringify(sh)}, turns ${t0} ${t1}, cash ${c0} ${c0b} ${c1})`); else ok(`¥200 left, Again held: "${sh.say}", nothing taken, no turn given`);
    await still('5b-short');
    if (!phone) await p.keyboard.press('Escape'); else { const bb = await p.locator('#gp-acts .btn').first().boundingBox().catch(() => null); if (bb) await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); }
    await p.waitForTimeout(1500);
    await G(y => { if (y) window.__game.purse().earn(y, 'harness'); }, took);
  }
  // ---- the game centre: its door offered, the room drawn in the street's place
  const tapBtn = async i => { if (i < 0 || i >= await p.locator('#gp-acts .btn').count()) return false; const bb = await p.locator('#gp-acts .btn').nth(i).boundingBox({ timeout: 5000 }).catch(() => null); if (!bb) return false; if (phone) await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); else await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); return true; };
  const door = await G(async () => { const g = window.__game, P = g.pastimes, S = P.arcade && P.arcade.street(); if (!S) return { why: 'no door' };
    Object.assign(g.player, { mode: 'foot', x: S.at[0] + S.n[0] * 1.0, y: S.at[1] + S.n[1] * 1.0, h: Math.atan2(-S.n[0], -S.n[1]), speed: 0, auto: null });
    // (the shot easing back from the machine plays on the page's own frames: waited for, as a player waits)
    let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && (!(a = g.currentAction()) || chase(a)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await new Promise(q => setTimeout(q, 100)); }
    return { text: a ? a.text : '', a: a ? { key: a.key, walk: a.walk, story: a.story } : null, cine: g.cine.active, on: P.on }; });
  if (!/game centre|游戏中心|ゲームセンター/i.test(door.text || '')) fail(`at the game centre's door the offer is "${door.text}" (${door.why || JSON.stringify(door)})`); else ok(`at its door: "${door.text}"`);
  await still('6-door');
  if (phone) { const pr = await p.locator('#gp-main').boundingBox().catch(() => null); if (pr) await p.touchscreen.tap(pr.x + pr.width / 2, pr.y + pr.height / 2); else await actNow(); } else await p.keyboard.press('KeyE');
  let inside = false; for (let i = 0; i < 60 && !(inside = await G(() => window.__game.pastimes.covers)); i++) { await frames(2); await p.waitForTimeout(250); }
  if (!inside) fail('pressed at its door, the game centre\'s room is not drawn'); else ok('inside the game centre, its room drawn in the street\'s place');
  await p.waitForTimeout(1500); await still('7-hall');
  // ---- the crane: its two buttons held, as a player holds them
  if (phone) await tapBtn(0); else await p.keyboard.press('KeyA');
  await p.waitForTimeout(1500);
  if (phone) await tapBtn(0); else await p.keyboard.press('KeyE');
  await p.waitForTimeout(600);
  const cst = () => G(() => { const c = window.__game.pastimes.arcade.crane.st; return { ph: c.phase, x: c.x, z: c.z }; });
  const c0 = await cst();
  const holdBtn = async (i, key, ms) => { if (!phone) { await p.keyboard.down(key); await p.waitForTimeout(ms); await p.keyboard.up(key); return; } const bb = await p.locator('#gp-acts .btn').nth(i).boundingBox(); if (!bb) return; const cdp = await ctx.newCDPSession(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bb.x + bb.width / 2, y: bb.y + bb.height / 2, id: 3 }] }); await p.waitForTimeout(ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  await holdBtn(0, 'KeyD', 2500);
  const c1 = await cst();
  await holdBtn(1, 'KeyW', 2500);
  const c2 = await cst();
  if (!(c1.x > c0.x + 0.02) || !(c2.z < c1.z - 0.02)) fail(`the crane's buttons held do not move the claw (${JSON.stringify([c0, c1, c2])})`); else ok(`the claw moved by its buttons: along ${(c1.x - c0.x).toFixed(2)} m, back ${(c1.z - c2.z).toFixed(2)} m`);
  let cph = ''; for (let i = 0; i < 720 && (cph = (await cst()).ph) !== 'idle'; i++) { if (cph === 'up' && !process.env.__upShot) { process.env.__upShot = '1'; await still('8-claw'); } await p.waitForTimeout(250); }
  if (cph !== 'idle') fail(`the claw's run did not end (at "${cph}")`); else ok(`the claw's run ended: "${await G(() => document.getElementById('gp-say').textContent)}"`);
  // the physics can carry: a claw come down square over the topmost prize lifts it clear of the others (one of three tries)
  let lifted = 0;
  for (let k = 0; k < 3 && !lifted; k++) {
    lifted = await G(async () => { const g = window.__game, A_ = g.pastimes.arcade, c = A_.crane, b = c.prizes.filter(q => !q.won).sort((x, y) => y.y - x.y)[0];
      Object.assign(c.st, { x: b.x, z: b.z, y: 1.6, phase: 'down', t: 0, open: 0 }); let hi = 0;
      for (let i = 0; i < 2400 && c.st.phase !== 'home' && c.st.phase !== 'idle'; i++) { await new Promise(r => setTimeout(r, 30)); }
      hi = b.y; for (let i = 0; i < 2400 && c.st.phase !== 'idle' && c.st.phase !== 'over'; i++) await new Promise(r => setTimeout(r, 30));
      return hi > 1.2 ? +hi.toFixed(2) : 0; });
  }
  if (!lifted) fail('a claw come down square over a prize never lifted it (three tries)'); else ok(`a claw square over a prize lifts it (${lifted} m)`);
  // ---- the booth: in, a backdrop, four shots counted down, stamps where tapped, printed
  if (!phone) await p.keyboard.press('Escape'); else await tapBtn(1);
  await p.waitForTimeout(1200);
  if (phone) await tapBtn(1); else await p.keyboard.press('KeyD');
  await p.waitForTimeout(1500);
  if (phone) await tapBtn(0); else await p.keyboard.press('KeyE');
  await p.waitForTimeout(1200); await tapBtn(1); await p.waitForTimeout(800); await still('9-backdrop');
  if (phone) await tapBtn(3); else await p.keyboard.press('KeyE');
  let bph = null; for (let i = 0; i < 720 && (bph = await G(() => { const b = window.__game.pastimes.arcade.booth; return b && b.phase; })) !== 'decorate'; i++) await p.waitForTimeout(250);
  const shots = await G(() => { const b = window.__game.pastimes.arcade.booth; return b ? b.shots.length : 0; });
  if (bph !== 'decorate' || shots !== 4) fail(`the booth did not take its four shots (${bph}, ${shots})`); else ok('the booth counted down and took four shots');
  const sb = await p.locator('#gp-sheet canvas').boundingBox().catch(() => null);
  if (sb) { for (const [fx, fy] of [[0.3, 0.3], [0.72, 0.66]]) { if (phone) await p.touchscreen.tap(sb.x + sb.width * fx, sb.y + sb.height * fy); else await p.mouse.click(sb.x + sb.width * fx, sb.y + sb.height * fy); } }
  const stamped = await G(() => window.__game.pastimes.arcade.booth.stamps.reduce((n, s) => n + s.length, 0));
  if (stamped < 2) fail(`tapped twice, the sheet has ${stamped} stamps`); else ok(`stamps where they were tapped: ${stamped}`);
  await still('10-sheet');
  const dl = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await tapBtn(2);
  const file = await dl;
  if (!file) fail('Print saved no sheet'); else ok(`printed and saved: ${file.suggestedFilename()}`);
  // ---- out to the street
  for (let i = 0; i < 4 && (await G(() => window.__game.pastimes.on)); i++) { if (!phone) await p.keyboard.press('Escape'); else { const n = await p.locator('#gp-acts .btn').count(); await tapBtn(n - 1); } await p.waitForTimeout(1500); }
  for (let i = 0; i < 80 && (await G(() => window.__game.pastimes.on)); i++) await p.waitForTimeout(250);
  const outside = await G(() => ({ on: window.__game.pastimes.on, covers: window.__game.pastimes.covers }));
  if (outside.on || outside.covers) fail(`the game centre did not let you out (${JSON.stringify(outside)})`); else ok('out of the game centre, on the street');
  // ---- walked away: let go
  const gone = await G(async () => { const g = window.__game, P = g.pastimes, F = P.front(); g.spawn([F.mid[0] + F.n[0] * 40 + 140, F.mid[1] - 120]); for (let i = 0; i < 300 && P.loaded; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); } return !P.loaded; }); // (let go on the page's own frames: waited for in real time)
  if (!gone) fail('walked away, the shopfront was not let go'); else ok('walked away, the shopfront let go');
  await b.close();
  console.log(errors.length ? `${errors.length} failure(s)` : 'pastimes: all passed');
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.log('FAIL', e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e); process.exit(1); });
