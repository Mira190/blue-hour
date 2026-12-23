// Fares on the walk (web/game/fares.js; docs/STORY.md "The walk", *Fares*), played through: a taxi of the traffic taken,
// someone at the kerb raising a hand for it, picked up, driven to the place they ask for, set down, paid. Fails if:
//   - no taxi standing in the traffic is offered to take, or taken it is not yours as a taxi (myCar().taxi);
//   - at its wheel its roof light is not lit for hire, or the corner has no meter saying 空車 (for hire);
//   - nobody of the crowd ahead comes to the kerb to hail it (fares.hailNow), or they stand on the road, not the pavement;
//   - pulled in beside them and stopped, they do not get into the back seat, or say where to in Japanese with the words
//     under it in English, or the place is not one the map names a drive away;
//   - the gold line is not drawn by road to where they are going, the meter does not say 賃走 with ¥500 on it, or its
//     roof light stays lit for hire with someone in the back;
//   - a bump does not cost the ride its comfort and get a word from the back;
//   - driven there (the autopilot at the wheel, as a player's own drive), the fare has not grown with the distance as the
//     Tokyo tariff counts it (fares.fare), or stopped at the kerb there they are not set down, paid and on the pavement;
//   - tonight's tally in this browser (localStorage bh-fares) has not counted the fare, or the walk's menu does not show it;
//   - the koban: a red light run with a fare aboard within its sight is not said from the back (fares.jolt 'red').
// Takes stills: the hail, the pick-up, the meter running, the set-down.
//   xvfb-run -a node tools/fare_play.js out_dir [WxH] [hour]      (390x844: a phone; hour blue|night|live)
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/fare-play', size = '1440x900', hour = 'night'] = process.argv;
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
  // (the walk set out as the title's way in sets it out, at the hour asked, with no film: as tools/koban_play.js does)
  await p.addInitScript(([t, hr]) => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-player', 'kagami'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.removeItem('bh-fares'); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: hr, w: 'clear', film: false })); } catch (e) { /* storage blocked */ } window.__happenOff = true; /* (no happening of the street's (happen.js) begins under the fare, as in walk_play) */ }, [process.env.TIER || (phone ? 'low' : 'high'), hour]);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?lang=en`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return window.__game && s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
  // (the world let run for a few seconds of real frames before a still: a model new to the screen is drawn once its programs
  // are linked, between frames: world.js, issue 241)
  const STILLS = process.env.STILLS !== '0';
  const shot = async (n, secs = 4000) => {
    if (!STILLS) return;
    await p.evaluate(() => window.__game.hold(false));
    await p.waitForTimeout(secs);
    await p.screenshot({ path: `${out}/${tag}-${n}.png`, timeout: 180000 }).catch(() => console.log(`(no still ${n})`));
    await p.evaluate(() => window.__game.hold(true));
  };
  await p.evaluate(async () => {
    const g = window.__game;
    if (g.lateReady) await g.lateReady();
    g.hold(true);
    for (let i = 0; i < 40; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); }
  });
  await p.waitForFunction(() => { const g = window.__game; return g.vlib.carsFull && g.myCar() && g.fares(); }, null, { timeout: 600000, polling: 1000 });
  // ---- a taxi of the traffic standing still, you beside its door
  const pick = await p.evaluate(() => {
    const g = window.__game, P = g.player;
    for (let i = 0; i < 600; i++) {
      const cs = g.cars.live.filter(c => c.line >= 0 && c.taxi && !c.bus && Math.abs(c.v) < 0.3 && Math.hypot(c.x - P.x, c.y - P.y) < 400).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y));
      for (const c of cs) for (const s of [1, -1]) {
        const fx = Math.sin(c.h), fy = Math.cos(c.h), l = s * (c.hw + 0.7), x = c.x - fy * l, y = c.y + fx * l, f = g.nav.floorAt(x, y, c.z + 2);
        if (!f || Math.abs(f.z - c.z) > 0.6) continue; if (g.cars.live.some(o => o !== c && o.line >= 0 && Math.abs(o.v) < 0.5 && Math.hypot(o.x - x, o.y - y) < (o.half || 2.3) + 2.2)) continue; // (another car standing as near: E takes the nearest, game.js carToTake, and took a car that was not the taxi, walk4 on main, run 1061)
        Object.assign(P, { x, y, z: f.z, h: c.h, speed: 0 });
        g.advance(0.05);
        const a = g.currentAction();
        if (a && a.car === c) return { key: `${c.model}|${c.hex}|1`, at: [c.x, c.y] }; // (the taxi itself offered, not a nearer car in the next lane)
      }
      g.advance(0.25);
    }
    return null;
  });
  if (!pick) { fail('no taxi standing in the traffic was offered to take'); await b.close(); process.exit(1); }
  const ready = await p.waitForFunction(k => (window.__game.takePreps() || []).some(q => q.key === k && q.ready), pick.key, { timeout: 180000, polling: 500 }).then(() => true, () => false);
  if (!ready) fail(`beside a taxi standing in the traffic, it was not made ready (${JSON.stringify(await p.evaluate(() => window.__game.takePreps()))})`);
  const took = await p.evaluate(() => { const g = window.__game, a = g.currentAction(); if (!a || !a.car || !a.car.taxi) return { why: a ? `${a.text}${a.car ? ' (not a taxi)' : ''}` : 'no prompt' }; a.act(); g.advance(0.5); const m = g.myCar(); return { mode: g.player.mode, taxi: !!(m && m.taxi) }; });
  if (took.mode !== 'car' || !took.taxi) { fail(`E beside a taxi of the traffic: not at the wheel of a taxi (${JSON.stringify(took)})`); await b.close(); process.exit(1); }
  ok('a taxi of the traffic taken: at its wheel');
  // ---- for hire: the roof light, the corner's meter
  const vac = await p.evaluate(() => { const g = window.__game; g.advance(1.5); const m = g.myCar(), e = document.querySelector('#g-walk-where .fare'); return { sign: m.C.mats.Sign ? m.C.mats.Sign.emissiveIntensity : null, phase: g.fares().state.phase, meter: e && !e.hidden ? e.textContent : null }; });
  if (!(vac.sign > 0)) fail(`at the wheel of a taxi, its roof light is not lit for hire (${vac.sign})`);
  if (!vac.meter || !/空車/.test(vac.meter)) fail(`at the wheel of a taxi, the corner has no meter for hire ("${vac.meter}")`);
  else ok(`for hire: roof light ${vac.sign.toFixed(2)}, the corner says "${vac.meter}"`);
  // ---- someone at the kerb ahead raises a hand (the car moved along its lane until someone can)
  const hail = await p.evaluate(async () => {
    const g = window.__game, F = g.fares(), st = g.myCar().D.st;
    for (let i = 0; i < 40; i++) {
      if (F.hailNow()) break;
      // (nobody walking ahead on this street, as on a phone's thinner crowd: anyone at a kerb within reach, and the taxi set
      // 40 m behind them in that lane, coming up to them as a driver would)
      if (i >= 4 && F.hailNow('near')) { const h = F.hailer, pose = h.pose, m = g.myCar(), fx = Math.sin(pose.h), fy = Math.cos(pose.h); Object.assign(st, { x: pose.x - fx * 40, y: pose.y - fy * 40, z: pose.z, h: pose.h, vx: 0, vy: 0, v: 0, speed: 0, r: 0 }); m.C.place(st.x, st.y, st.z, st.h); g.player.x = st.x; g.player.y = st.y; break; }
      g.pilotTo && g.pilotTo({ id: 'probe', name: 'probe', at: g.destinations(st.x, st.y).map(d => d.at)[0] || [st.x + 300, st.y] }, { quiet: true });
      g.advance(2);
      g.pilotOff && g.pilotOff();
    }
    if (!F.hailer) return { none: true, why: F.state.why, car: [st.x, st.y, st.h], walkers: g.crowd.P.filter(q => q.line >= 0).length };
    Object.assign(st, { vx: 0, vy: 0, v: 0, speed: 0 }); // (braked at the raised hand: let roll while the hailer warmed, the taxi went past them, walk4 on rail-sound)
    // (the walker chosen walked out of reach of the kerb in the warm-up, every run, not now and then: the stand put 45 m from
    // them, over WALK_TO, as a walker 20 to 50 m on finds it. fares.js asks the kerb again ('drift'); without that the hailer
    // was swapped in where they had walked to, behind the taxi, and nobody hailed it: walk2 and walk4, four times on main
    // after a first fix, 6 to 9 December 2026)
    // (and the drift taken through the harness's own 'near' hail every run, the taxi set behind them: asked again from
    // there with 'near', anyone within reach hailed, behind the taxi as often as ahead, and gave it up as passed (ride4's
    // fare on main, 12 December 2026, when the first hail had been a 'near' one). The hail ahead found above stands as found)
    const ahead = !!F.hailer;
    // (a 'near' hail, the taxi set 40 m behind them in their lane, and warmed at the page's own pace: faster, the crowd
    // walked out of reach of the kerb. drift: the hailer made to walk out of reach first)
    let seen = null; // (the replacement as it was asked for, kept: one given up as passed is gone before the loop ends)
    const nearHail = async drift => {
      if (F.hailNow('near')) { const h = F.hailer, pose = h.pose, m = g.myCar(), fx = Math.sin(pose.h), fy = Math.cos(pose.h); Object.assign(st, { x: pose.x - fx * 40, y: pose.y - fy * 40, z: pose.z, h: pose.h, vx: 0, vy: 0, v: 0, speed: 0, r: 0 }); m.C.place(st.x, st.y, st.z, st.h); g.player.x = st.x; g.player.y = st.y; } else F.hailNow();
      const h0 = F.hailer; let drifted = false;
      if (drift && h0 && h0.state === 'warm' && h0.stand) { h0.stand[0] = h0.x + 45; h0.stand[1] = h0.y; drifted = true; } // (the hail's own stand: the getter's copy shares it)
      for (let i = 0, w0 = Date.now(); F.hailer && F.hailer.state !== 'wait' && (i < 160 || (F.hailer.state === 'warm' && Date.now() - w0 < 30000)); i++) { const warm = F.hailer.state === 'warm'; g.advance(warm ? 0.05 : 0.25); if (drift && F.hailer && F.hailer.again && !seen) seen = { force: F.hailer.force, again: F.hailer.again, stand: F.hailer.stand.slice(), car: [st.x, st.y, st.h] }; await new Promise(r => setTimeout(r, warm ? 50 : 30)); }
      return drifted;
    };
    const drifted = await nearHail(true), rehails = F.state.rehails || 0;
    // (asked again along the taxi's way, nobody may be there to hail it: then nobody does, as on any street, and the
    // fare is played from a new 'near' hail. The replacement, when there is one, is what the steps below judge)
    let againNone = false;
    // (and a 'near' hail from where the drift left the taxi can find nobody at a kerb within reach, on a thin street at
    // night: on main's runner at 497, -1004, 14 people tried and none (December 2026). Then the taxi drives on, as the
    // first hail's search does, two seconds of the game's time at a time, until someone is: the case is made, not waited for)
    if (drifted && rehails && !F.hailer) {
      againNone = F.state.why;
      for (let i = 0; i < 30; i++) {
        await nearHail(false); if (F.hailer) break;
        g.pilotTo && g.pilotTo({ id: 'probe', name: 'probe', at: g.destinations(st.x, st.y).map(d => d.at)[0] || [st.x + 300, st.y] }, { quiet: true });
        g.advance(2);
        g.pilotOff && g.pilotOff();
      }
    }
    const hh = F.hailer;
    if (!hh) return { none: true, why: F.state.why, dropped: F.state.drop, car: [st.x, st.y, st.h] };
    const sa = seen && (seen.stand[0] - seen.car[0]) * Math.sin(seen.car[2]) + (seen.stand[1] - seen.car[1]) * Math.cos(seen.car[2]);
    return hh && { ...hh, ahead, drifted, againNone, seen, standAlong: sa, rehails, drop: F.state.drop, on: g.nav.carriageway ? g.nav.carriageway(hh.x, hh.y) : null, d: Math.hypot(hh.x - st.x, hh.y - st.y) };
  });
  if (!hail || hail.none) { fail(`at the wheel of a taxi for hire, nobody of the crowd ahead comes to the kerb to hail it (${JSON.stringify(hail)})`); await b.close(); process.exit(1); }
  if (hail.drifted && hail.seen && hail.seen.force === 'near') fail(`the kerb asked again after a drift was searched as the harness's 'near' does, anyone within reach, not along the taxi's way from where it stands`);
  if (hail.drifted && hail.seen && !(hail.standAlong > 0)) fail(`the kerb asked again after a drift is behind the taxi, ${(-hail.standAlong).toFixed(1)} m: not one it can pull in at`);
  if (hail.drifted && !hail.rehails) fail(`a hailer who walked out of reach of the kerb in the warm-up was not replaced: the kerb was not asked again (${JSON.stringify({ state: hail.state, drop: hail.drop })})`);
  if (hail.state !== 'wait') fail(`someone hailing never reached the kerb (${hail.state})`);
  if (hail.on === true) fail('someone hailing stands on the carriageway, not the pavement');
  ok(`someone hailing ${hail.d.toFixed(0)} m ahead, at the kerb (${hail.who}${hail.rehails ? `, the kerb asked again ${hail.rehails} time(s): the first walker gone in the warm-up` : ''})`);
  // ---- pulled in beside them (the car set at the kerb there), stopped: in the back, and where to
  await p.evaluate(() => {
    const g = window.__game, F = g.fares(), m = g.myCar(), st = m.D.st, pose = F.hailer.pose;
    g.pilotOff && g.pilotOff();
    Object.assign(st, { x: pose.x, y: pose.y, z: pose.z, h: pose.h, vx: 0, vy: 0, v: 0, speed: 0, r: 0, steer: 0 });
    m.C.place(pose.x, pose.y, pose.z, pose.h);
    g.player.x = pose.x; g.player.y = pose.y;
    g.advance(0.2);
  });
  await shot('1-hail');
  const board = await p.evaluate(async () => {
    const g = window.__game, F = g.fares();
    for (let i = 0; i < 80 && !(F.passenger && F.passenger.phase === 'seat'); i++) { g.advance(0.1); await new Promise(r => setTimeout(r, 20)); }
    g.advance(0.3);
    const e = document.querySelector('.g-fare-say'), m = document.querySelector('#g-walk-where .fare');
    return { pass: F.passenger, said: F.state.said, sub: F.state.sub, bubble: e ? e.style.opacity : null, meter: m && !m.hidden ? m.textContent : '', sign: g.myCar().C.mats.Sign.emissiveIntensity, guide: g.guide() };
  });
  if (!board.pass || board.pass.phase !== 'seat' || !board.pass.seated) { fail(`stopped beside someone hailing, they did not get into the back (${JSON.stringify(board.pass)})`); await b.close(); process.exit(1); }
  ok(`in the back (${board.pass.who}), to ${board.pass.dest && board.pass.dest.name}, ${board.pass.dest && (board.pass.dest.len / 1000).toFixed(2)} km by road`);
  if (!/[぀-ヿ一-龯]/.test(board.said || '')) fail(`where to was not said in Japanese ("${board.said}")`);
  else if (!board.sub || /[぀-ヿ]/.test(board.sub)) fail(`no words in English under the Japanese ("${board.sub}")`);
  else ok(`said: "${board.said}" / "${board.sub}"`);
  if (!board.pass.dest || board.pass.dest.len < 250) fail('the place asked for is not a drive away');
  if (!/賃走/.test(board.meter) || !/¥500/.test(board.meter)) fail(`the meter does not say 賃走 ¥500 ("${board.meter}")`); else ok(`the meter: "${board.meter}"`);
  if (board.sign > 0) fail('with someone in the back, the roof light is still lit for hire');
  await shot('2-picked-up', 3000);
  const route = await p.evaluate(() => { const g = window.__game.guide(); return { key: g.key, pts: g.pts }; });
  const npts = route.pts ? route.pts.length : 0;
  if (!npts || !/\|fare\|/.test(route.key)) fail(`no gold line by road to where they are going (${route.key}, ${npts} points)`); else ok(`the gold line: ${npts} points by road to the place`);
  // ---- the meter, by the tariff
  const tariff = await p.evaluate(() => { const F = window.__game.fares(); return [F.fare(0, 0, false), F.fare(1096, 0, false), F.fare(1097, 0, false), F.fare(1351, 0, false), F.fare(1352, 0, false), F.fare(1000, 95, false), F.fare(1000, 0, true), F.pay(700, 0.9).tip, F.pay(700, 0.6).tip, F.pay(700, 0.2).tip]; });
  const want = [500, 500, 600, 600, 700, 600, 600, 300, 300, 0];
  if (JSON.stringify(tariff) !== JSON.stringify(want)) fail(`the tariff: ${JSON.stringify(tariff)}, not ${JSON.stringify(want)}`); else ok('the tariff counts as a Tokyo meter does (500 yen to 1.096 km, 100 a 255 m, the crawl, the night, the change kept)');
  // ---- driven on its way (the autopilot at the wheel, a careful driver: the ride stays comfortable, the meter runs by
  // the metres and the crawl), then pulled in at the kerb there (the gold line's end), stopped
  const drove0 = await p.evaluate(async () => {
    const g = window.__game, F = g.fares(), d = F.passenger.dest, m = g.myCar(), st = m.D.st;
    g.pilotTo({ id: 'fare', name: d.name, at: d.end }, { quiet: true });
    const r0 = F.state.ride; let t = 0, x0 = st.x, y0 = st.y, run = 0;
    // (and 80 m short of the place: the bump and the red light below are played with them still aboard)
    for (; t < 90 && F.passenger && F.state.left > 80; t += 0.5) { g.advance(0.5); run += Math.hypot(st.x - x0, st.y - y0); x0 = st.x; y0 = st.y; if (t % 10 === 0) await new Promise(r => setTimeout(r, 20)); if (!g.pilot() && F.passenger && F.state.left > 26) g.pilotTo({ id: 'fare', name: d.name, at: d.end }, { quiet: true }); }
    const mid = { fare: F.state.fare, want: F.fare(F.state.run, F.state.slow, F.state.night), counted: F.state.run, slow: F.state.slow, run, ride: F.state.ride, harsh: F.state.jolts.filter(j => j === 'harsh').length };
    g.pilotOff();
    return mid;
  });
  if (Math.abs(drove0.counted - drove0.run) > Math.max(15, drove0.run * 0.1) || drove0.fare !== drove0.want) fail(`driven ${drove0.run.toFixed(0)} m, the meter counted ${drove0.counted.toFixed(0)} m and ${drove0.slow.toFixed(0)} s crawling and shows ¥${drove0.fare}, the tariff ¥${drove0.want}`);
  else ok(`on its way: ${drove0.run.toFixed(0)} m driven and ${drove0.slow.toFixed(0)} s crawling, the meter at ¥${drove0.fare} as the tariff has it, the ride ${drove0.ride.toFixed(2)} (${drove0.harsh} harsh)`);
  // (a careful driver brakes hard now and then for someone stepping out: a few of those cost a smooth ride its change, but
  // never make it a rough one, which only a bump, a red light or a drive taken hard does)
  if (drove0.ride < 0.55) fail(`a careful drive (the autopilot's) left the ride rough at ${drove0.ride.toFixed(2)} (${drove0.harsh} harsh moments)`);
  // ---- a bump: the ride's comfort and a word from the back
  const bump = await p.evaluate(() => { const g = window.__game, F = g.fares(), r0 = F.state.ride; F.jolt('bump', 'wall'); g.advance(0.2); return { r0, r1: F.state.ride, said: F.state.said }; });
  if (!(bump.r1 < bump.r0)) fail(`a bump did not cost the ride (${bump.r0} -> ${bump.r1})`); else ok(`a bump: the ride ${bump.r0.toFixed(2)} -> ${bump.r1.toFixed(2)}, "${bump.said}"`);
  // ---- the koban: a red light run within its sight, said from the back
  const red = await p.evaluate(() => { const g = window.__game, F = g.fares(); F.jolt('red', true); g.advance(0.1); return F.state.said; });
  if (!/交番/.test(red)) fail(`a red light run under the koban's eye, with a fare aboard: nothing said of it ("${red}")`); else ok(`under the koban's eye: "${red}"`);
  // ---- pulled in at the kerb there (the gold line's end), stopped: set down and paid, the bump and the red light costing
  // the change
  const drove = await p.evaluate(async () => {
    const g = window.__game, F = g.fares(), m = g.myCar(), st = m.D.st, t = 90;
    if (F.passenger) {
      const P = g.guide().pts, n = P ? P.length : 0;
      if (n > 6) { const e = P[n - 1], q = P[n - 6], h = Math.atan2(e[0] - q[0], e[1] - q[1]); Object.assign(st, { x: e[0] - Math.sin(h) * 4, y: e[1] - Math.cos(h) * 4, z: e[2] - 0.1, h, vx: 0, vy: 0, v: 0, speed: 0, r: 0 }); m.C.place(st.x, st.y, st.z, st.h); g.player.x = st.x; g.player.y = st.y; }
    }
    for (let i = 0; i < 40 && F.passenger; i++) g.advance(0.1);
    for (let i = 0; i < 10; i++) g.advance(0.1);
    return { t, left: F.state.left, phase: F.state.phase, paid: F.state.paid, tip: F.state.tip, mood: F.state.mood, said: F.state.said, pass: F.passenger, outs: F.outs, tally: F.tally(), store: localStorage.getItem('bh-fares') };
  });
  if (drove.pass) fail(`driven ${drove.t} s, not set down (${drove.left && drove.left.toFixed(0)} m left, ${drove.phase})`);
  else {
    ok(`set down after ${drove.t} s: paid ¥${drove.paid}, change kept ¥${drove.tip} (${drove.mood}), "${drove.said}"`);
    if (drove.paid < 500) fail(`paid ${drove.paid}`);
    if (drove.mood !== 'rough' || drove.tip !== 0) fail(`after a bump and a red light the passenger still left the change (${drove.mood}, ¥${drove.tip})`);
    if (!drove.outs.length) fail('set down, nobody on the pavement walking away');
    if (!drove.tally || drove.tally.n !== 1 || drove.tally.yen !== drove.paid) fail(`tonight's tally did not count it (${JSON.stringify(drove.tally)})`);
    if (!drove.store || !/"n":1/.test(drove.store)) fail(`the night's fares not kept in this browser (${drove.store})`);
    else ok(`tonight: ${drove.tally.n} fare, ¥${drove.tally.yen}, kept in this browser`);
  }
  await shot('3-set-down', 2500);
  const menu = await p.evaluate(() => { const e = document.getElementById('gm-fares'); return e ? { hidden: e.hidden, text: e.textContent } : null; });
  if (!menu || menu.hidden || !/Tonight's fares/.test(menu.text)) fail(`the walk's menu does not show tonight's fares (${JSON.stringify(menu)})`); else ok('the walk\'s menu shows tonight\'s fares');
  await b.close();
  console.log(bad ? `${bad} failure(s)` : 'fares: all passed');
  process.exit(bad ? 1 : 0);
})();
