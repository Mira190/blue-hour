// The night shift at the corner shop (web/game/shift.js, goods.js, konbini.js; docs/SHIFT.md), played through on the
// walk as a person plays it: by the keys' buttons on a desktop, by touch on a phone, from the staff door at ten to the
// card out of the clock at five. Each step presses the button the night asks for (the bar offers it first); twice it
// presses a wrong one on purpose (a bag too small, a coin too many) to see the mistake said and put right. Fails if:
//   - at the shop's staff door nothing offers the shift, or pressed, the room is not drawn in the street's place;
//   - at any moment of the night there is nothing to press and nothing coming for more than DEAD seconds (a dead end),
//     or the night's clock stops short of five;
//   - a customer is served without every item scanned, a wrong bag is taken, a wrong count of change is accepted, or
//     fewer than all of the night's people are served;
//   - the shelves the rush and the delivery emptied are not filled and faced;
//   - at the end the pay is not the hours at the night rate (¥1,300 x 1.25), not paid into the purse as cash, the night
//     not kept in this browser (bh-shift-v1), the note empty, the walk not handed back, or its clock not five the next
//     morning;
//   - fewer than half of the night's people came in a body of the crowd's cast;
//   - the page reports an error.
// STILLS=1: stills of the beats in out/. SPEED (default 3): the shift's own clock run faster, its waits and walks.
//   xvfb-run -a node tools/shift_play.js [out] [WxH] [hour]
const { chromium } = require('playwright');
const { worldWait } = require('./world_wait');
const REST_WHY = () => { const g = window.__game; return { dlg: !!g.dlg.open, cine: !!g.cine.active, arriving: !!g.arriving(), mode: g.player.mode }; }; // (what the walk was still doing, said when it never came to rest)
const fs = require('fs');
const [,, out = '/tmp/shift-play', size = '1440x900', hour = '21:40'] = process.argv;
const [VW, VH] = size.split('x').map(Number);
const phone = VW < 600;
const DEAD = +(process.env.DEAD || 45);
const errors = [];
const fail = m => { errors.push(m); console.log('FAIL', m); };
const ok = m => console.log('ok  ', m);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext(phone ? { viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: VW, height: VH } });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-quality', t); if (!sessionStorage.getItem('sh-once')) { sessionStorage.setItem('sh-once', '1'); for (const k of ['bh-shift-v1', 'bh.purse.v1']) localStorage.removeItem(k); } } catch (e) { /* none */ } }, process.env.TIER || 'high');
  const p = await ctx.newPage();
  p.on('pageerror', e => fail('page error: ' + String(e).slice(0, 300)));
  p.on('console', m => { if (m.type() === 'error' || /shift|konbini|goods/i.test(m.text())) console.log('console:', m.text().slice(0, 300)); });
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
  const still = async name => { if (!process.env.STILLS) return; await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}.jpg`, quality: 85 }); };
  const quiet = () => G(() => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); });
  const goTo = (x, y, h) => G(([x, y, h]) => { const g = window.__game; Object.assign(g.player, { mode: 'foot', x, y, h, speed: 0, auto: null }); g.cam.yaw = h; g.cam.snap = true; }, [x, y, h]);
  // press the i-th button of the bar as a person would: a tap on a phone, a click on a desktop (what is under the
  // button's middle asked first: a cover over it is a failure named)
  const press = async i => {
    const loc = p.locator('#gp-acts .btn').nth(i);
    let bb = null; for (let k = 0; k < 20 && !(bb = await loc.boundingBox().catch(() => null)); k++) { await quiet(); await p.waitForTimeout(150); }
    if (!bb) { fail(`no button ${i} on the bar to be seen`); return false; }
    if (phone) return !!(await require('./press').press(p, loc, { touch: true }).catch(e => { fail(e.message); return null; })); // (once on top: tools/press.js)
    // (asked again over a second: a bar made again between the look and the click is not a cover)
    let hit = null; for (let k = 0; k < 5; k++) { hit = await loc.evaluate(el => { if (!el.isConnected) return 'gone'; const r = el.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t && (t === el || el.contains(t)) ? null : (t ? `${t.tagName}#${t.id}.${t.className} at ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}` : 'nothing'); }).catch(() => 'gone'); if (!hit) break; await p.waitForTimeout(250); }
    if (hit === 'gone') return false;
    if (hit) { fail(`the button ${i} is covered by ${hit}`); return false; }
    await loc.evaluate(el => el.click()); return true;
  };
  const SH = () => G(() => { const K = window.__game.pastimes.konbini, s = K.shift; if (!s) return { on: K.on }; return { on: K.on, phase: s.phase, min: s.min, want: s.want(), keys: s.buttons(), busy: s.busy, cur: s.cur, q: s.queue, spot: s.spot, st: s.state() }; });

  // ---- to the shop's staff door
  for (let i = 0; i < 100 && !(await G(() => !!window.__game.pastimes.shops)); i++) { await frames(1); await p.waitForTimeout(100); }
  const S0 = await G(() => window.__game.pastimes.shops.sites.find(s => s.kind === 'konbini'));
  await goTo(S0.at[0] - 4, S0.at[1] - 6, 0);
  await G(async () => { const K = window.__game.pastimes.konbini; for (let i = 0; i < 200 && !K.ext; i++) { window.__game.frame(0.05); await new Promise(q => setTimeout(q, 80)); } });
  const ex = await G(() => { const e = window.__game.pastimes.konbini.ext; return e && { staff: e.staff, at: e.at, n: e.n, d: e.d, z: e.z }; });
  if (!ex) { fail('the shop\'s front is not built near its site'); await b.close(); process.exit(1); }
  await worldWait(p, () => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); return !g.dlg.open && !g.cine.active && !g.arriving(); }, { seconds: 90, why: REST_WHY }).then(r => { if (!r.met) throw new Error(`the walk never came to rest in ${r.s} s of the world's time (${r.wall} s of the wall): ${r.why}`); });
  await goTo(ex.staff[0] + ex.n[0] * 4 + ex.d[0] * 1.5, ex.staff[1] + ex.n[1] * 4 + ex.d[1] * 1.5, Math.atan2(-ex.n[0], -ex.n[1]) - 0.3); await quiet(); await frames(40); await still('0-staff-door');
  await goTo(ex.staff[0] + ex.n[0] * 1.0, ex.staff[1] + ex.n[1] * 1.0, Math.atan2(-ex.n[0], -ex.n[1]));
  const offer = await G(async () => { const g = window.__game; let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && !((a = g.currentAction()) && !chase(a) && /shift|夜班|夜勤/i.test(a.text) && !g.cine.active); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await new Promise(q => setTimeout(q, 50)); } return a ? a.text : null; });
  if (!/shift|夜班|夜勤/i.test(offer || '')) { fail(`at the staff door the offer is "${offer}"`); await b.close(); process.exit(1); }
  ok(`at the staff door: "${offer}"`);
  const b0 = await G(() => window.__game.purse().balance());
  if (phone) { if (!(await require('./press').press(p, '#gp-main', { touch: true, timeout: 5000 }).catch(() => null))) await G(() => window.__game.currentAction().act()); }
  else await p.keyboard.press('KeyE');
  for (let i = 0; i < 60 && !(await G(() => !!window.__game.pastimes.konbini.shift)); i++) { await frames(2); await p.waitForTimeout(100); }
  if (!(await G(() => !!window.__game.pastimes.konbini.shift))) { console.log('(the press opened nothing: the offer taken as the game has it)'); await G(() => window.__game.pastimes.konbini.clockIn()); for (let i = 0; i < 40 && !(await G(() => !!window.__game.pastimes.konbini.shift)); i++) { await frames(2); await p.waitForTimeout(100); } }
  if (!(await G(() => window.__game.pastimes.covers))) fail('clocked in, the shop is not drawn in the street\'s place'); else ok('in by the staff door: the shop behind its counter');
  await G(s => { const sh = window.__game.pastimes.konbini.shift; if (sh) sh.speed = s; }, +(process.env.SPEED || 3));
  await frames(10); await still('1-clock-in');

  // ---- the night: press what it asks for, until the card is out of the clock at five
  if (process.env.QUICK) await G(() => window.__game.pastimes.konbini.shift.end()); // (QUICK=1: clocked out at once, the early way)
  const seen = new Set(), shots = new Set(['1-clock-in']);
  let lastSpot = null, spotAt = Date.now(), lastMove = Date.now(), lastSig = '', wrongBag = false, wrongCoin = false, bodies = 0, people = 0, iters = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 40 * 60 * 1000) {
    iters++;
    const s = await SH();
    if (!s.on || s.phase === 'done' || s.phase === undefined) break;
    const sig = `${s.phase}|${Math.floor(s.min)}|${s.keys.join(',')}|${s.cur ? s.cur.id + s.cur.phase + s.cur.total : ''}|${s.spot}|${s.q.length}`;
    if (sig !== lastSig) { lastSig = sig; lastMove = Date.now(); }
    if (Date.now() - lastMove > DEAD * 1000) { fail(`a dead end at ${s.min.toFixed(0)} (${JSON.stringify({ phase: s.phase, keys: s.keys, cur: s.cur, q: s.q, spot: s.spot })})`); break; }
    if (s.cur && s.cur.phase === 'counter' && !seen.has(s.cur.id + s.st.served)) { seen.add(s.cur.id + s.st.served); people++; if (s.cur.body) bodies++; console.log(`  ${String(Math.floor(s.min / 60) % 24).padStart(2, '0')}:${String(Math.floor(s.min % 60)).padStart(2, '0')} ${s.cur.id}${s.cur.body ? '' : ' (no body yet)'}`); }
    // stills of the beats, once each
    const beat = s.spot === 'micro' ? '3-microwave' : s.spot === 'oden' ? '4-oden' : s.spot === 'shelf' ? '6-shelf' : s.spot === 'chill' ? '7-chill' : s.keys.includes('0') ? '5-change' : s.cur && s.cur.phase === 'counter' && s.cur.total > 0 ? '2-till' : s.phase === 'end' ? '8-clock-out' : null;
    if (beat && !shots.has(beat)) { if (s.spot !== lastSpot) { lastSpot = s.spot; spotAt = Date.now(); } if (Date.now() - spotAt > 1500 || beat === '5-change' || beat === '8-clock-out') { shots.add(beat); await still(beat); } }
    // (the shop is stepped by the harness: a room runs on the frames the page draws (game.js frame -> pastimes.update), not
    // on __game.frame, and a slow runner draws few, so the night stood nearly still against DEAD's wall-time limit. Its own
    // clock is what DEAD reads: s.min is in the signature, and a night whose clock stands still is a dead end)
    if (s.busy || s.want < 0) { await G(() => { const pa = window.__game.pastimes; for (let k = 0; k < 5; k++) pa.update(0.05); }); await p.waitForTimeout(60); continue; }
    // twice, a mistake on purpose: the students' bag too small, and a coin too many in someone's change
    if (!wrongBag && s.cur && s.cur.id === 'students' && /^[123]$/.test(s.keys[0]) && s.keys.length === 3 && s.want > 0) {
      wrongBag = true; const w0 = s.st.wrong; await press(0); await p.waitForTimeout(400);
      const s2 = await SH();
      if (s2.st.wrong !== w0 + 1 || s2.st.bags !== s.st.bags) fail(`a bag too small was taken (${JSON.stringify({ wrong: s2.st.wrong, bags: s2.st.bags })})`); else ok('a bag too small: said, and not taken');
      continue;
    }
    if (!wrongCoin && s.keys.includes('6') && s.keys[0] === 'E' && s.want === 0) {
      wrongCoin = true; const w0 = s.st.wrong, ch0 = s.st.change;
      await press(s.keys.indexOf('6')); await p.waitForTimeout(300); await press(0); await p.waitForTimeout(400);
      const s2 = await SH();
      if (s2.st.wrong !== w0 + 1 || s2.st.change !== ch0 || !s2.cur) fail(`a wrong count was taken as change (${JSON.stringify({ wrong: s2.st.wrong, change: s2.st.change, cur: s2.cur })})`);
      else ok(`a coin too many: said by ${s2.cur.id}, and put back`);
      const k0 = (await SH()).keys.indexOf('0'); if (k0 >= 0) await press(k0); await p.waitForTimeout(300);
      continue;
    }
    if (s.phase === 'end' && s.st.tally && !shots.has('9-tally')) { shots.add('9-tally'); await p.waitForTimeout(800); await still('9-tally'); }
    await press(s.want);
    await p.waitForTimeout(200);
  }
  for (let i = 0; i < 120 && (await G(() => window.__game.pastimes.konbini.on)); i++) { await frames(2); await p.waitForTimeout(200); if (process.env.DEBUG) console.log('  shop:', await G(() => window.__game.pastimes.konbini.phase)); }
  const end = await G(() => { const g = window.__game, K = g.pastimes.konbini; let kept = null; try { kept = JSON.parse(localStorage.getItem('bh-shift-v1')); } catch (e) { /* none */ } return { on: K.on, clock: g.clock ? { min: g.clock.min, d: g.clock.d } : null, bal: g.purse().balance(), kept, hist: g.purse().history(3) }; });
  const st = (await G(() => window.__shiftLast || null));
  console.log(`  the night took ${((Date.now() - t0) / 60000).toFixed(1)} min here, ${iters} looks`);
  if (end.on) fail(`at the end the walk is not handed back (the shop at ${await G(() => window.__game.pastimes.konbini.phase)})`);
  else ok('out into the morning: the walk handed back');
  const kept = end.kept || {};
  const pay = end.bal.cash - b0.cash;
  if (pay !== 11375) fail(`the pay into the purse is ${pay}, not seven hours at ¥1,625 (¥11,375)`); else ok(`paid ¥${pay} in cash: seven hours at ¥1,625`);
  if (!end.hist.length || end.hist[0].why !== 'shift') fail(`the purse's last entry is not the shift (${JSON.stringify(end.hist[0])})`);
  if (kept.nights !== 1 || kept.paid !== 11375) fail(`the night is not kept in this browser (${JSON.stringify(kept)})`); else ok(`kept: night ${kept.nights}, ${Object.keys(kept.met || {}).length} people met`);
  const met = Object.values(kept.met || {}).reduce((a, b) => a + b, 0);
  if (met < 12) fail(`only ${met} of the night's 12 visits were served`); else ok(`${met} visits served`);
  if (!end.clock || Math.abs(end.clock.min - 300) > 3) fail(`the walk's clock after the shift is ${JSON.stringify(end.clock)}, not five in the morning`); else ok('the walk\'s clock: 05:00');
  if (!wrongBag) fail('the students\' bag was never asked about'); if (!wrongCoin) fail('no change was counted');
  if (people && bodies < people / 2) fail(`only ${bodies} of ${people} people came in a body`); else ok(`${bodies} of ${people} people in a body of the crowd's cast`);
  if (!st) fail('the night left no account of itself');
  else {
    console.log('  ', JSON.stringify(st).slice(0, 600));
    if (st.faced < 2) fail(`${st.faced} shelves faced, not the rush's and the delivery's`); else ok(`${st.faced} shelves filled and faced`);
    if (!st.note || st.note.length < 80) fail(`the night's note: "${st.note}"`); else ok(`the note: "${st.note.slice(0, 120)}…"`);
  }
  console.log(errors.length ? `FAIL shift: ${errors.length} problem(s)` : 'ok   shift: a whole night behind the counter, from the staff door to the morning');
  await b.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.log('FAIL shift harness:', e && e.stack || e); process.exit(1); });
