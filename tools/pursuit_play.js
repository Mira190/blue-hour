// Pursuits on the walk (web/game/pursuit.js; docs/PURSUIT.md), each played to a win and to every way of losing it.
//   Tail a taxi: your car behind a taxi of the traffic, the phone rung and answered, the taxi followed at a tailing
//   distance to where it pulls in and whoever gets out seen (won); sat on its bumper (lost: made); reds run behind it
//   (lost: made, as game.js redLight passes them on); let go of (lost: gone).
//   Catch a snatcher: a phone snatched at a kerb ahead of you, the cyclist chased and cut off by car (won), stood in the
//   way of on foot (won, they stop for you and are caught at a standstill), rammed (lost), someone of the crowd hit (lost:
//   the car's bump with a person, as game.js carStep passes it on), let get away (lost: gone), not chased at all (let go).
// Fails if:
//   - no taxi of the traffic ahead of your car is offered by the phone, or answering does not open the call with its two
//     choices, or following does not take the taxi out of the traffic and drive it on with someone in its back seat;
//   - the corner shows no panel (尾行 / 追跡), no metres to the target, or the tail's five dots of suspicion;
//   - a pursuit ends any other way than the one played for, or never ends (a dead end: the pursued stood 45 s, at no red, and was
//     moved on, st.dead), or the pursued drove through anyone of the crowd (st.through) or stood in one;
//   - a win is not scored and kept in this browser (localStorage bh.pursuit.v1), or the snatch's thanks not paid into the
//     purse, or the tail's payoff not said;
//   - anything throws.
// Stills (STILLS=0: none): following the taxi, whoever gets out, the cyclist chased.
//   xvfb-run -a node tools/pursuit_play.js out_dir [WxH] [hour: blue|night|noon] [sky: clear|rain]
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/pursuit-play', size = '1440x900', hour = 'night', sky = 'clear'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, tag = `${phone ? 'phone' : 'desk'}-${hour}-${sky}`;
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  // (CPU=n: the page's machine n times slower, as a runner's is beside its other work: the pursuit is played in advance()'s
  // steps on a held page, so it plays the same however slow the machine is, issue 317)
  if (+process.env.CPU > 1) { const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU }); }
  let bad = 0;
  const fail = m => { bad++; console.log(`FAIL ${m}`); };
  const ok = m => console.log(`ok   ${m}`);
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 300)}`));
  p.on('console', m => { if (/pursuit|bike:/.test(m.text()) && m.type() !== 'log') console.log(`     (page: ${m.text().slice(0, 200)})`); });
  fs.mkdirSync(out, { recursive: true });
  await p.addInitScript(([t, hr, sky]) => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-player', 'kagami'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.removeItem('bh.pursuit.v1'); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: hr, w: sky, film: false })); } catch (e) { /* storage blocked */ } window.__happenOff = true; }, [process.env.TIER || (phone ? 'low' : 'high'), hour, sky]);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?lang=en`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return window.__game && s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
  const STILLS = process.env.STILLS !== '0';
  await require('./taxi_behind').install(p);
  const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), play = k => !ONLY.length || ONLY.includes(k); // (ONLY=tailshot,tail,bumper,reds,letgo,never,car,foot,rammed,nudge,hurt,gone,let)
  const shot = async (n, secs = 3000) => {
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
  await p.waitForFunction(() => { const g = window.__game; return g.vlib.carsFull && g.myCar() && g.pursuit() && g.bike(); }, null, { timeout: 600000, polling: 1000 });
  // (the page's own helpers, kept on window for each step below)
  // (shorter trips than the walk's, for the check's time: the rules are the same)
  await p.evaluate(s => { window.STEP = s; const T = window.__game.pursuit().TAIL; T.trip[0] = 200; T.trip[1] = 380; }, +(process.env.STEP || 0.2));
  await p.evaluate(() => {
    const g = window.__game;
    const P0 = { x: g.player.x, y: g.player.y, z: g.player.z, h: g.player.h };
    window.__pp = {
      // back on foot where the walk set you down, by the Scramble, the crowd round you
      home() { if (g.player.mode === 'car') { const st = g.myCar().D.st; Object.assign(st, { vx: 0, vy: 0, v: 0, speed: 0 }); g.exitCar(); } Object.assign(g.player, P0, { speed: 0 }); for (let i = 0; i < 12; i++) g.advance(0.25); return g.player.mode; },
      // your car set down behind a taxi of the traffic on the move, `back` m behind it in its lane, and you at its wheel
      // your car set down behind a taxi of the traffic, `back` m or as near as there is room, along its lane (tools/taxi_behind.js)
      // (not one tried before that had no way to ring for: the same taxi, the fastest, was found four times over, and with no
      // way of the trip's length it never rang: main's run 1580)
      behindTaxi(back) { const r = window.__taxiBehind(back, 300, window.__noway || []); window.__lastTaxi = r ? r.c : null; return r ? { c: [r.c.x, r.c.y], v: r.v, b: r.b } : null; },
      // your car kept `back` m behind the pursued along its own way, at its speed (a driver tailing it, by the book)
      follow(back, side = 0) {
        const S = g.pursuit(), j = S.job;
        if (!j) return false;
        const D = j.o.drv, s = D.st, m = g.myCar(), st = m.D.st, q = {};
        // (its way begun less than `back` m ago, at a tail's start or a new way round a jam: set down behind the way's start along
        // its heading, below, and driven on from there; held still there, the taxi turned the first corner out of sight)
        const at = Math.max(0, s.s - back);
        D.path.at(at, q);
        // (its way begun less than `back` m ago and your car far: set down behind the way's start along its heading, never at
        // the start itself, beside a cyclist stood at a red there: phone run of 11 December, a cut-off read as the ram it was)
        if (s.s - back < 0) { const hq = Math.atan2(q.hx, q.hy), k = back - s.s; q.x -= Math.sin(hq) * k; q.y -= Math.cos(hq) * k; const f = g.nav.floorAt(q.x, q.y, q.z + 2); if (f) q.z = f.z; }
        const h0 = Math.atan2(q.hx, q.hy), lx = Math.cos(h0), ly = -Math.sin(h0);
        // (where it rides across its way, as far off the line as it is now; a car beside it on the side away from its kerb)
        const here = {}; D.path.at(s.s, here); const hh = Math.atan2(here.hx, here.hy), off = (s.x - here.x) * Math.cos(hh) - (s.y - here.y) * Math.sin(hh);
        const sg = side ? (off > 0 ? -1 : 1) : 0, lat = off + sg * side;
        let x = q.x + lx * lat, y = q.y + ly * lat;
        // (drawn level, within 8 m: beside its own body, `side` m off across its heading, as a driver cutting it off holds
        // a car's width clear of it. Placed by its way's line, a bend or its new way after a snatch swung your car into the
        // bicycle: touched, a ram, the desktop runner's 1.8 m of main's run 1696)
        let h = h0;
        // (and where your car has room: clear of every wall it would be pushed out of and on the carriageway, the side away
        // from its kerb first, then the other, from `side` m off down to 2 m, a car's width and a hand clear of it, and clear of
        // the crowd, whom a car's step pushes it out of as it does a wall (beside a cyclist stood at the Scramble's line, in the
        // people crossing, your car was pushed 3.6 m onto it), and with room where it will be a second and a half on too: clear
        // where it was set, on a street narrowing ahead its own step met the wall, was shoved off it onto the bicycle and
        // rammed it, a desktop in the rain on the runners, walk-floor, 13 December). Set 3.2 m
        // off on a narrow street, your car was in the far kerb's wall, its own step pushed it out onto the bicycle, and a
        // touch is a ram: one cut-off in five on a desktop in the rain, main's runs 1933 and 1950)
        if (side && back < 8) {
          const fx = Math.sin(s.h), fy = Math.cos(s.h), C = m.C, rad = C.hw + 0.04, z = s.z; // (the cyclist's floor: room looked for, and your car set, on it)
          const room = (cx, cy) => { for (const o of [C.half - C.hw, 0, -(C.half - C.hw)]) { const px = cx + fx * o, py = cy + fy * o, q = g.nav.push(px, py, z, rad, 1.6); if (Math.hypot(q.x - px, q.y - py) > 0.01) return false; for (const p of g.crowd.P) if ((p.line >= 0 || p.pz) && Math.abs(p.z - z) < 1.5 && Math.hypot(p.x - px, p.y - py) < rad + 0.6) return false; for (const w of [-C.hw, C.hw]) if (g.nav.carriageway && g.nav.carriageway(px + fy * w, py - fx * w) === false) return false; } return true; };
          let put = null;
          for (const sgn of [sg, -sg]) { for (let lat = side; lat >= 2 - 1e-6 && !put; lat -= 0.4) { const cx = s.x - fx * back + fy * sgn * lat, cy = s.y - fy * back - fx * sgn * lat; if (room(cx, cy) && room(cx + fx * Math.max(2, Math.abs(s.v) * 1.5), cy + fy * Math.max(2, Math.abs(s.v) * 1.5))) put = [cx, cy]; } if (put) break; }
          if (put) { x = put[0]; y = put[1]; h = s.h; } else { back = Math.max(back, 6); x = s.x - fx * back; y = s.y - fy * back; h = s.h; } // (no room beside it: held 6 m behind it, as a driver waits for the street to open)
          // (on the floor under it nearest the cyclist's, and room looked for on that floor: set at the height of its way's point behind,
          // by a deck's ramp it was a level up, among walls that shoved it onto the bicycle, walk-floor's run, 13 December)
          q.z = (g.nav.floorAt(x, y, s.z + 1) || { z: s.z }).z;
        }
        Object.assign(st, { x, y, z: q.z, h, vx: Math.sin(h) * s.v, vy: Math.cos(h) * s.v, v: s.v, speed: s.v, r: 0, steer: 0 });
        m.C.place(x, y, q.z, h);
        Object.assign(g.player, { x, y, z: q.z, h });
        return true;
      },
      // a driver tailing it: 28 m back on the move, closing to 13 m behind it in a queue or at a light (9 m once it pulls in),
      // the gap eased a metre a step as a driver eases it, and never under 12 m in a straight line while it moves (10 m stood behind it, 8 m once it pulls in)
      tailing() {
        const j = g.pursuit().job; if (!j) return;
        const s = j.o.drv.st, m = g.myCar().D.st, want = Math.abs(s.v) < 4.2 ? (j.out ? 9 : 13) : 28;
        let back = window.__back == null ? 28 : window.__back;
        back += Math.max(-1, Math.min(1, want - back));
        window.__back = back; // (the gap kept, eased; what the floor adds below is this step's alone)
        // (never under the floor in a straight line: on a bend the way's metres are fewer across the corner. Added for this step
        // only, at most 20 m: kept, it grew to 96 m through the Scramble, where the way doubles back, and the taxi was lost
        // 60 m ahead on the street after it)
        { const floor = Math.abs(s.v) >= 4.2 ? 12 : (j.out ? 8 : 10), q = {}, b0 = back; for (let k = 0; k < 10; k++) { j.o.drv.path.at(Math.max(0, s.s - back), q); if (Math.hypot(s.x - q.x, s.y - q.y) >= floor || s.s - back <= 0 || back >= b0 + 20) break; back += 2; } }
        window.__pp.follow(back);
      },
      // a pursuit's record: its state and what the corner shows
      read() {
        const S = g.pursuit(), st = S.state, e = document.querySelector('#g-walk-where .chase');
        return { phase: st.phase, result: st.result, reason: st.reason, sus: +st.sus.toFixed(2), d: +(st.d || 0).toFixed(1), t: +(st.t || 0).toFixed(1), tier: st.tier, why: st.why, dead: st.dead, through: st.through || 0, score: st.score,
          panel: e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '', dots: e ? e.querySelectorAll('.ch-dots i.on').length : 0, events: st.events.slice(-6).map(q => q.k).join(' '),
          held: this.held(), at: (() => { const j = S.job, m = g.myCar(); if (!j || !m) return ''; const s = j.o.drv.st, c = m.D.st; return `you ${c.x.toFixed(0)},${c.y.toFixed(0)} it ${s.x.toFixed(0)},${s.y.toFixed(0)} s ${s.s.toFixed(0)} back ${window.__back == null ? '-' : window.__back.toFixed(0)}`; })(), leaps: st.events.filter(e => e.k === 'leap').length, thr: st.events.filter(e => e.k === 'through').slice(-3), tch: st.events.filter(e => e.k === 'touch').slice(-8), hit: st.hit || null, near: (() => { const j = S.job, m = g.myCar(); if (!j || !m) return window.__near || ''; const s = j.o.drv.st, c = g.player.mode === 'car' ? m.D.st : g.player, fx = Math.sin(s.h), fy = Math.cos(s.h), dx = c.x - s.x, dy = c.y - s.y; return (window.__near = `${g.player.mode} along ${(dx * fx + dy * fy).toFixed(1)} across ${(-dx * fy + dy * fx).toFixed(1)} dv ${((c.v || 0) - s.v).toFixed(1)} its v ${s.v.toFixed(1)}`); })(), blind: st.blind || '', lostT: +(st.lostT || 0).toFixed(1) };
      },
      // what the pursued stands for, while it stands (its driver's reason at a line, and what sets its gap): a pursuit that never
      // ends is read from where its car stood and why
      held() {
        const j = g.pursuit().job; if (!j || !j.o.drv) return '';
        const s = j.o.drv.st, b = s.block, a = s.lineAt;
        if (Math.abs(s.v) >= 0.5) return '';
        return `stood at ${s.x.toFixed(0)},${s.y.toFixed(0)}${s.junction ? ' for ' + s.junction : ''}${a && a.j ? ` at j${a.j.id}:${a.i}${a.j.sig ? ' ph' + a.j.ph + a.j.st : ''}` : ''}${s.intent ? ' (' + s.intent + ')' : ''}${b ? `; behind ${b.walker ? 'a walker' : b === g.myCar() ? 'your car' : 'a car'}${b.x != null ? ` at ${(+b.x).toFixed(0)},${(+b.y).toFixed(0)} v ${(+(b.v || 0)).toFixed(1)} ${b.why || ''}${b.mv ? ' in j' + b.mv.j.id : ''}` : ''}` : ''}${s.end != null ? `; ${(s.end - s.s).toFixed(0)} m to go` : ''}`;
      },
      // the pursued vehicle's body against the crowd's people, as drawn: nobody inside it while it moves
      inside() {
        const j = g.pursuit().job; if (!j) return 0;
        const s = j.o.drv.st, C = j.o.C; if (Math.abs(s.v) < 1) return 0;
        const fx = Math.sin(s.h), fy = Math.cos(s.h); let n = 0;
        for (const q of g.crowd.P) { if (q.line < 0 && !q.pz) continue; const dx = q.x - s.x, dy = q.y - s.y; if (Math.abs(dx * fx + dy * fy) < C.half - 0.1 && Math.abs(-dx * fy + dy * fx) < C.hw - 0.05 && Math.abs(q.z - s.z) < 2) n++; }
        return n;
      },
      clear() { g.pursuit().clear(); if (g.dlg.open) g.dlg.quit(); },
    };
  });
  const pp = (f, ...a) => p.evaluate(([f, a]) => window.__pp[f](...a), [f, a]);

  // ================================================================ tail a taxi
  // the phone rung with a taxi ahead, answered, followed: returns the start's record
  // (each case begins as a player would begin it: whatever was being said read to its end, the last pursuit cleared, your
  // car behind a taxi; and where the call is answered and no tail starts because the taxi it rang for has since left the
  // traffic (pursuit.js answer: "gone before"), another taxi, three times at most, each time's reason kept. On the runners
  // the case after a won tail failed so, "following did not start a tail", the won tail's reveal still on the screen)
  async function tailStart(label) {
    const tried = [];
    for (let k = 0; k < 3; k++) {
      const r = await tailOnce(label);
      if (!r.why) return r;
      tried.push(r.why + (r.st ? ' ' + JSON.stringify(r.st) : ''));
      if (r.why !== 'following did not start a tail' && r.why !== 'the phone did not ring with the taxi ahead' && !/^no taxi/.test(r.why)) break;
    }
    fail(`${label}: ${tried.join('; then ').slice(0, 500)}`);
    return null;
  }
  async function tailOnce(label) {
    await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 80 && g.dlg.open; i++) { if (g.dlg.hasChoices) g.dlg.choose(0); else g.dlg.next(); g.advance(0.1); } });
    await pp('clear');
    // (a taxi that can go nowhere is not rung for: then another taxi, a few times)
    let at = null;
    await pp('home'); // (from the walk's start, where the traffic is: a tail that ended out of the hero level left the next case 800 m from any taxi)
    let noway = 0;
    await p.evaluate(() => { window.__noway = []; });
    // (none at all, in 300 tries: the traffic let on for 20 s, as the walk's own does, and looked for again; a desktop runner's
    // let-go case found none behind which to set your car once, 11 December)
    for (let k = 0, none = 0; k < 6; k++) {
      at = await pp('behindTaxi', 30);
      if (!at) { if (++none > 2) break; await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 80; i++) g.advance(0.25); }); k--; continue; }
      if (await p.evaluate(() => window.__game.pursuit().offer())) break;
      at = null; noway++; await p.evaluate(() => window.__noway.push(window.__lastTaxi));
    }
    if (!at) return { why: `no taxi of the traffic ${noway ? `with a way of the trip's length (${noway} set behind, none with one)` : 'to set your car behind'}`, st: await p.evaluate(() => window.__taxiWhy) };
    const r = await p.evaluate(async () => {
      const g = window.__game, S = g.pursuit();
      if (!S.ringing) return { why: 'the phone did not ring with the taxi ahead' };
      for (let i = 0; i < 40 && !S.ready; i++) await new Promise(r => setTimeout(r, 250)); // (its taxi made and compiled while it rings, as a player takes a moment to answer)
      if (!S.ready) return { why: 'the taxi to follow was not made ready while the phone rang' };
      g.advance(0.1);
      const a = g.currentAction();
      if (!a || !/phone/i.test(a.text)) return { why: `E offers "${a ? a.text : 'nothing'}" with the phone ringing` };
      a.act();
      let lines = [];
      for (let i = 0; i < 40 && g.dlg.open && !g.dlg.hasChoices; i++) { if (g.dlg.line) lines.push(g.dlg.line.text); g.dlg.next(); g.advance(0.1); }
      if (!g.dlg.hasChoices) return { why: 'the call has no choices', lines };
      g.dlg.choose(0);
      g.advance(0.2);
      const j = S.job;
      if (!j) return { why: 'following did not start a tail', st: S.state.events.slice(-3).map(e => e.k) };
      return { lines, miss: S.state.miss, back: !!j.o.back, driver: !!j.o.driver, taken: true, name: j.name, dest: S.state.dest, trip: S.state.trip, tier: S.state.tier };
    });
    return r;
  }
  // played on, a step at a time, `fn` (your part) between steps, until it ends or `limit` s of the world have gone
  async function playOn(label, fn, limit = 400) {
    let worst = 0, n = 0;
    for (let k = 0; k < limit / 2; k++) {
      const r = await p.evaluate(([fn]) => {
        const g = window.__game, S = g.pursuit();
        const t0 = performance.now();
        for (let i = 0; i < 10; i++) { if (S.job) eval(fn); g.advance(window.STEP || 0.2); if (g.dlg.open && !S.job) break; }
        window.__ms = performance.now() - t0;
        return Object.assign(window.__pp.read(), { inside: window.__pp.inside(), job: !!S.job });
      }, [fn]);
      worst = Math.max(worst, r.inside); n++;
      if (n % (process.env.EVERY ? +process.env.EVERY : 15) === 0 || (r.blind && r.lostT > 2)) console.log(`     (${label}: ${r.t} s, ${r.phase}, ${r.d} m, suspicion ${r.sus}, ${r.events}, ${await p.evaluate(() => Math.round(window.__ms))} ms ten steps${r.held ? '; ' + r.held : ''}; ${r.at}${r.leaps ? '; ' + r.leaps + ' leaps' : ''}${r.blind ? `; unseen ${r.lostT} s: ${r.blind}` : ''})`);
      if (!r.job) return Object.assign(r, { worst });
    }
    const r = await pp('read');
    return Object.assign(r, { worst, never: true });
  }
  const judge = (label, r, want) => {
    if (r.never) { fail(`${label}: never ended in ${r.t} s (${JSON.stringify(r)})`); return false; }
    if (r.dead) fail(`${label}: a dead end, the pursued stood and was moved on ${r.dead} time(s)`);
    if (r.leaps) fail(`${label}: the pursued leapt ${r.leaps} time(s), further in a step than its speed takes it (${r.at})`);
    if (r.through || r.worst) fail(`${label}: the pursued went through someone of the crowd (${r.through} recorded, ${r.worst} seen inside its body): ${JSON.stringify(r.thr || [])}`);
    if (`${r.result}:${r.reason}` !== want) { fail(`${label}: ended ${r.result}:${r.reason}, not ${want} (${JSON.stringify(r)})`); return false; }
    return true;
  };

  {
    const s = play('tail') && await tailStart('tail, followed');
    if (s) {
      if (!s.back) fail(`tail: nobody in the taxi's back seat (${s.miss})`);
      ok(`tail: the phone rang, "${(s.lines[0] || '').slice(0, 70)}...", following the ${s.name} to ${s.dest}, ${s.trip} m by road, tier ${s.tier}`);
      const mid = await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 30; i++) { window.__pp.follow(28); g.advance(0.1); } return window.__pp.read(); });
      if (!/尾行/.test(mid.panel) || !/\d+ m/.test(mid.panel)) fail(`tail: the corner's panel says "${mid.panel}"`); else ok(`tail: the corner says "${mid.panel}"`);
      await shot('1-tail');
      // (the harness sets your car down along the taxi's way, through lights that have turned red since the taxi went: a
      // driver tailing by the book waits there instead and comes up again, which the harness does not play, so those reds
      // are counted and not passed on; the case of reds run behind it is played below)
      await p.evaluate(() => { const S = window.__game.pursuit(), j = S.jolt; window.__reds = 0; window.__jolt0 = j; S.jolt = (k, w) => (k === 'red' ? void window.__reds++ : j(k, w)); });
      const r = await playOn('tail', 'window.__pp.tailing()', 600); // (a jam on the way in the rain held a 550 m trip past 400 s, crawling all the while)
      const reds = await p.evaluate(() => { const S = window.__game.pursuit(); S.jolt = window.__jolt0; window.__back = null; return window.__reds; });
      console.log(`     (reds the harness set your car through, not counted: ${reds})`);
      if (judge('tail, followed at 28 m', r, 'won:seen')) {
        const after = await p.evaluate(async () => { const g = window.__game; for (let i = 0; i < 30 && !g.dlg.open; i++) { g.advance(0.1); await new Promise(r => setTimeout(r, 100)); } const l = g.dlg.line; if (g.dlg.open) g.dlg.quit(); /* (read, and put away: left open, its talk shot held the camera off the street, and the next case found no taxi in view) */ const k = JSON.parse(localStorage.getItem('bh.pursuit.v1') || '{}'); return { said: l ? l.text : '', who: l && l.npc ? l.npc.name : '', kept: k.tail }; });
        if (!after.said) fail('tail: won, but nobody told what you saw'); else ok(`tail won in ${r.t} s, ${r.score} points, peak suspicion kept low: "${after.said.slice(0, 90)}" (${after.who})`);
        if (!after.kept || after.kept.won !== 1 || !(after.kept.best > 0)) fail(`tail: the win not kept in this browser (${JSON.stringify(after.kept)})`);
        await shot('2-reveal', 1500);
      }
    }
  }
  {
    // (stills only: a taxi followed for a few seconds in the chase view, then let go)
    const s = play('tailshot') && ONLY.includes('tailshot') && await tailStart('tail, a still');
    if (s) { await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 40; i++) { window.__pp.follow(24); g.advance(0.1); } }); await shot('1-tail'); ok(`tail followed for a still (${s.name})`); await pp('clear'); }
  }
  {
    // (on its bumper as it moves: a taxi that stood the whole while, held in a queue through the Scramble's walk, never moved for
    // the case to be played, and it is played again behind another taxi, once)
    for (let k = 0; k < 2 && play('bumper'); k++) {
      const s = await tailStart('tail, on its bumper');
      if (!s) break;
      const r = await playOn('bumper', "{ window.__pp.follow(5.5); if (Math.abs(S.job.o.drv.st.v) > 1) window.__moved = 1; }", 120);
      const moved = await p.evaluate(() => { const m = !!window.__moved; window.__moved = 0; return m; });
      if (r.never && !moved && k === 0) { console.log(`     (on its bumper: its taxi stood all ${r.t} s (${r.held}); again behind another)`); await pp('clear'); continue; }
      if (judge('tail, sat on its bumper', r, 'lost:made')) ok(`tail on its bumper: made in ${r.t} s`);
      break;
    }
  }
  {
    const s = play('reds') && await tailStart('tail, reds run');
    if (s) { const r = await playOn('reds', "window.__pp.follow(30); window.__r = (window.__r || 0) + 1; if (window.__r % 15 === 0) S.jolt('red')", 200); if (judge('tail, reds run behind it', r, 'lost:made')) ok(`tail with reds run behind it: made in ${r.t} s`); }
  }
  {
    const s = play('letgo') && await tailStart('tail, let go');
    if (s) { const r = await playOn('gone', "{ const m = g.myCar(), st = m.D.st, s = S.job.o.drv.st; if (!window.__away) { const q = {}; S.job.o.drv.path.at(0, q); const h = s.h + Math.PI; window.__away = 1; for (let d = 160; d > 40; d -= 20) { const x = q.x - Math.sin(s.h) * d, y = q.y - Math.cos(s.h) * d, f = g.nav.floorAt(x, y, q.z + 3); if (f) { Object.assign(st, { x, y, z: f.z, h }); m.C.place(x, y, f.z, h); Object.assign(g.player, { x, y, z: f.z, h }); g.cam.yaw = h; break; } } } Object.assign(st, { vx: 0, vy: 0, v: 0, speed: 0 }); }", 200);
      await p.evaluate(() => { window.__away = 0; }); if (judge('tail, let go of', r, 'lost:gone')) ok(`tail let go of: gone in ${r.t} s`); }
  }

  {
    // (the check's own counterexample: a tail whose taxi is held where it stands, in your sight at a tailing distance, never
    // ends, and the check above says so; a pursuit stuck so on a runner went 403 s and failed as never ended, which this
    // keeps true of the check whatever else changes. Played only for 40 s of the world)
    const s = play('never') && await tailStart('tail, its taxi held (the check\'s counterexample)');
    await p.evaluate(() => { window.__heldAt = null; window.__behind = null; });
    if (s) {
      // (held as the game holds a caught or waiting car, its driver's own stop: put back each step instead, it slid through
      // the people walking past and its count ran on into the snatches. Your car kept 20 m behind it, a tailing distance
      // and clear of the 13 m a stood taxi notices: left where it was set down, up to 70 m back, a phone at night lost
      // sight of the taxi and the tail ended as lost, not as never ending. And held only once it is 22 m along its way: held
      // where it set off, 20 m behind it was behind its way's start, round the corner it came from, and the tail ended gone in 9 s)
      // (and only where its way 20 m back runs the way it faces, so that your car is behind it looking at it: held 23 m along
      // its way, just round a corner, your car was set round the bend facing the street before it, the taxi 17 m off at its
      // side, and a phone counted it out of sight in 9 s, a runner's 12 December)
      // (and the camera behind your car, as driving there brings it round: set down, never driven, your car turned and the
      // chase camera, which does not swing round behind a car standing still, still faced the street before, the taxi
      // 20 m ahead of your bonnet off the side of a phone's frame, gone in 21 s, a runner's 12 December)
      // (and held at once, wherever it stands, your car set behind it along its own heading, 20 m or the nearest of 17 and 14 m
      // with nothing solid between, on its floor: held only once 22 m along a way running straight behind it, in the play of
      // 14 December it stood 13 m along in a junction's queue for all 40 s, was never held, and passed only because the queue
      // kept it in sight; driven on instead, a runner's phone lost it in 9 s and the case failed (issue 317). Whether it
      // queued or drove was the traffic the cases before it left, not the machine: on a held page the case plays in
      // advance()'s steps, the same at CPU=6 as at CPU=1)
      const r = await playOn('never', "{ const D = S.job.o.drv, s = D.st, m = g.myCar(), st = m.D.st; if (!S.job.o.hold) { S.job.o.hold = true; window.__heldAt = { s: +s.s.toFixed(1), t: +S.state.t.toFixed(1) }; } if (window.__behind === null) { window.__behind = false; for (const b of [20, 17, 14]) { const x = s.x - Math.sin(s.h) * b, y = s.y - Math.cos(s.h) * b, f = g.nav.floorAt(x, y, s.z + 2); if (f && Math.abs(f.z - s.z) < 1.5 && !g.nav.col.pick(x, y, f.z + 1.25, s.x, s.y, s.z + 1.2)) { window.__behind = [x, y, f.z, b]; break; } } } const B = window.__behind; if (B) { Object.assign(st, { x: B[0], y: B[1], z: B[2], h: s.h, vx: 0, vy: 0, v: 0, speed: 0, r: 0, steer: 0 }); m.C.place(B[0], B[1], B[2], s.h); Object.assign(g.player, { x: B[0], y: B[1], z: B[2], h: s.h }); } else window.__pp.follow(20); g.cam.yaw = s.h; }", 40);
      if (r.never) { const h = await p.evaluate(() => window.__heldAt || null); const b = await p.evaluate(() => window.__behind); ok(`the check's counterexample: a tail whose taxi is held where it stands is caught as never ended (${r.t} s, ${r.phase}; held ${h ? `${h.s} m along its way at ${h.t} s` : 'never'}, your car ${b ? `${b[3]} m behind it` : 'following its way'})`); }
      else {
        // (and why, in the case's own terms: its taxi never held, no 20 m of its way running straight behind it in 40 s, is the
        // set-up that failed, not the check; held and then lost, the check itself counted a taxi in sight as out of it. The
        // case plays in advance()'s steps on a held page, the same on any machine: CPU=6 played it as CPU=1, issue 317)
        const h = await p.evaluate(() => window.__heldAt || null);
        fail(`the check's counterexample: a tail whose taxi ${h ? `was held ${h.s} m along its way at ${h.t} s` : 'was never held (no straight 20 m of its way behind it)'} ended ${r.result}:${r.reason} in ${r.t} s, not caught as never ended`);
      }
      await pp('clear');
    }
  }

  // ================================================================ catch a snatcher
  // you on foot near a kerb with people, and the snatch made to happen ahead of you
  async function snatchStart(label, chase = true) {
    await pp('clear');
    const r = await p.evaluate(async ([chase]) => {
      const g = window.__game, S = g.pursuit(), P = g.player;
      window.__pp.home();
      for (let i = 0; i < 90; i++) { // (a rider is one of the crowd's characters loaded: asked for, and come in its own time)
        if (S.start('snatch', { chase: false })) break;
        g.advance(0.25);
        await new Promise(r => setTimeout(r, 700));
      }
      if (!S.job) return { why: `no snatch could be made near you (${S.state.miss})` };
      { const o = S.job.o.drv.st; g.cam.yaw = Math.atan2(o.x - P.x, o.y - P.y); } // (turned to the cry, as anyone would)
      g.advance(0.1);
      const a = g.currentAction();
      if (!a || !/chase/i.test(a.text)) return { why: `E offers "${a ? a.text : 'nothing'}" after the snatch` };
      if (chase) { a.act(); for (let i = 0; i < 60 && S.job && S.job.o.drv.st.s < 25; i++) g.advance(0.2); } // (and away from the kerb: the cyclist 25 m along its way before you are after them)
      return { said: S.state.said, sub: S.state.sub, tier: S.state.tier, trip: S.state.trip, dest: S.state.dest };
    }, [chase]);
    if (r.why) { fail(`${label}: ${r.why}`); return null; }
    return r;
  }
  // (REPEAT=n plays the cut-off by car n times over, its first time judged in full and the rest by their end alone: a case
  // that fails one run in three made to fail here)
  let repWon = 0;
  for (let rep = 1; rep < (+process.env.REPEAT || 1) && play('car'); rep++) {
    const s = await snatchStart(`snatch, cut off by car (again, ${rep})`);
    if (!s) continue;
    await p.evaluate(() => { const g = window.__game; if (g.player.mode !== 'car') g.enterCar(); for (let i = 0; i < 30; i++) { window.__pp.follow(16); g.advance(0.1); } });
    const r = await playOn('snatch car', 'window.__pp.follow(S.job.o.drv.st.t2 = Math.max(-2, (S.job.o.drv.st.t2 || 16) - 0.4), 3.2)', 200);
    if (judge(`snatch, cut off by car (again, ${rep})`, r, 'won:caught')) { repWon++; ok(`snatch caught by car again (${rep}) in ${r.t} s`); }
    await pp('clear');
  }
  {
    const s = play('car') && await snatchStart('snatch, cut off by car');
    if (s) {
      ok(`snatch: "${s.said}" / "${s.sub}", the cyclist off towards ${s.dest} (${s.trip} m), tier ${s.tier}`);
      // the car brought up behind them, then drawn level and ahead at their pace
      const mid = await p.evaluate(() => { const g = window.__game; if (g.player.mode !== 'car') g.enterCar(); for (let i = 0; i < 30; i++) { window.__pp.follow(16); g.advance(0.1); } return window.__pp.read(); });
      if (!/追跡/.test(mid.panel)) fail(`snatch: the corner's panel says "${mid.panel}"`); else ok(`snatch: the corner says "${mid.panel}"`);
      await shot('3-chase');
      // (drawn up to level and 2 m ahead, and held there as a driver cutting it off holds: drawn on 0.4 m a step for good,
      // a catch missed at level ran your car 30 m ahead and the cyclist was lost behind it, a phone in main's run 1888)
      const r = await playOn('snatch car', 'window.__pp.follow(S.job.o.drv.st.t2 = Math.max(-2, (S.job.o.drv.st.t2 || 16) - 0.4), 3.2)', 200);
      if (judge('snatch, cut off by car', r, 'won:caught')) {
        const paid = await p.evaluate(async () => { const g = window.__game; for (let i = 0; i < 30; i++) { g.advance(0.1); await new Promise(r => setTimeout(r, 60)); } const k = JSON.parse(localStorage.getItem('bh.pursuit.v1') || '{}'); return { said: g.dlg.line ? g.dlg.line.text : '', kept: k.snatch, purse: g.purse && g.purse() ? g.purse().history(3) : null }; });
        if (!paid.said) fail('snatch: caught, but the owner said nothing');
        if (!paid.kept || paid.kept.won !== 1 + repWon) fail(`snatch: the win not kept (${JSON.stringify(paid.kept)})`);
        if (!paid.purse || !paid.purse.some(e => /thanks/.test(JSON.stringify(e)))) fail(`snatch: the thanks not in the purse (${JSON.stringify(paid.purse).slice(0, 200)})`);
        else ok(`snatch caught by car in ${r.t} s, ${r.score} points: "${paid.said.slice(0, 80)}"`);
        await shot('4-caught', 1500);
      }
    }
  }
  {
    // on foot: stood in its way, ahead in its lane; it stops for you, and you take hold of the carrier
    const s = play('foot') && await snatchStart('snatch, on foot');
    if (s) {
      const r = await playOn('snatch foot', `{ if (g.player.mode === 'car') g.exitCar(); const st = S.job.o.drv.st, P = g.player, q = {};
        if (window.__ahead && Math.abs(st.v) > 0.5 && Math.hypot(st.x - window.__ahead[0], st.y - window.__ahead[1]) > 30) window.__ahead = null; /* (it went another way: stood in its way again) */ if (!window.__ahead) { const h = {}; S.job.o.drv.path.at(st.s, h); const ox = st.x - h.x, oy = st.y - h.y; S.job.o.drv.path.at(Math.min(st.end - 2, st.s + 16), q); window.__ahead = [q.x + ox, q.y + oy, q.z]; Object.assign(P, { x: q.x + ox, y: q.y + oy, z: q.z, speed: 0 }); } /* (in its lane, where it rides: as far off the line as it is now) */
        if (Math.abs(st.v) < 0.5) { const dx = st.x - P.x, dy = st.y - P.y, l = Math.hypot(dx, dy); if (l > 1.3) { P.x += dx / l * Math.min(l - 1.3, 0.4); P.y += dy / l * Math.min(l - 1.3, 0.4); } }
        g.cam.yaw = Math.atan2(st.x - P.x, st.y - P.y); }`, 200);
      await p.evaluate(() => { window.__ahead = null; });
      if (judge('snatch, stood in its way on foot', r, 'won:caught')) ok(`snatch caught on foot in ${r.t} s`);
    }
  }
  {
    const s = play('rammed') && await snatchStart('snatch, rammed');
    if (s) {
      // (set 3 m behind it in its own lane each step, at its pace and 6 m/s more: the car's own step takes it into the bicycle)
      const r = await playOn('rammed', "{ if (g.player.mode !== 'car') g.enterCar(); window.__pp.follow(3); const st = g.myCar().D.st, b = S.job.o.drv.st, v = b.v + 6; Object.assign(st, { v, speed: v, vx: Math.sin(st.h) * v, vy: Math.cos(st.h) * v }); }", 60);
      await p.evaluate(() => { window.__ram = 0; });
      if (judge('snatch, rammed', r, 'lost:rammed')) ok(`snatch rammed: over in ${r.t} s`);
    }
  }
  {
    // a nudge is not a ram: the cyclist held where it stands and your car stood straight behind it, pressed
    // against it at no speed (as the people crossing at the Scramble's line pushed a stood car onto a stood bicycle, main's
    // runs 1933 and 1950); its own step pushes it off the bicycle, the touch closing at nothing, and the chase goes on
    // (the counterexample pursuit.nudge counts every touch, and this case fails on it)
    const s = play('nudge') && await snatchStart('snatch, a nudge');
    if (s) {
      const r = await p.evaluate(() => {
        const g = window.__game, S = g.pursuit();
        if (g.player.mode !== 'car') { const m0 = g.myCar(), P = g.player; if (m0) { Object.assign(m0.D.st, { x: P.x + 2, y: P.y, z: P.z, v: 0, speed: 0, vx: 0, vy: 0 }); m0.C.place(P.x + 2, P.y, P.z, m0.D.st.h); } g.enterCar(); } // (your car brought to you, and taken)
        if (g.player.mode !== 'car') return { on: !!S.job, result: 'not at the wheel', reason: g.player.mode, touches: 0, last: null };
        S.job.o.hold = true;
        for (let i = 0; i < 20; i++) g.advance(0.1); // (stood)
        const b = S.job.o.drv.st, fx = Math.sin(b.h), fy = Math.cos(b.h), m = g.myCar(), st = m.D.st, back = (m.C.half + 0.9) - 0.1, lat = 0; // (straight behind it, its bumper 10 cm into the bicycle: pushed back off it, never level with it, where a stop would be a catch. Set beside it and a little behind, your car was pushed level and it was caught, a runner's 13 December)
        let touches = 0;
        for (let i = 0; i < 20 && S.job; i++) {
          const x = b.x - fx * back + fy * lat, y = b.y - fy * back - fx * lat;
          Object.assign(st, { x, y, z: b.z, h: b.h, vx: 0, vy: 0, v: 0, speed: 0, r: 0, steer: 0 }); m.C.place(x, y, b.z, b.h); Object.assign(g.player, { x, y, z: b.z, h: b.h });
          g.advance(0.1);
          touches = S.state.events.filter(e => e.k === 'touch').length;
        }
        const out = { on: !!S.job, result: S.state.result, reason: S.state.reason, touches, last: S.state.events.filter(e => e.k === 'touch').slice(-1)[0] || null };
        S.clear();
        return out;
      });
      if (!r.touches) fail(`snatch, a nudge: your car pressed against the held cyclist never touched it (${JSON.stringify(r)})`);
      else if (!r.on) fail(`snatch, a nudge: your car stood pressed against the held cyclist at no speed ended it ${r.result}:${r.reason} (${JSON.stringify(r.last)})`);
      else ok(`snatch, a nudge: your car pressed against the held cyclist at no speed, ${r.touches} touches closing at ${r.last.close} m/s, the chase still on`);
    }
  }
  {
    const s = play('hurt') && await snatchStart('snatch, someone hit');
    if (s) { const r = await playOn('hurt', "{ if (g.player.mode !== 'car') g.enterCar(); window.__pp.follow(20); if (S.state.t > 3) S.jolt('bump', 'person'); }", 60); if (judge('snatch, someone of the crowd hit', r, 'lost:hurt')) ok(`snatch, a person hit: over in ${r.t} s`); }
  }
  {
    const s = play('gone') && await snatchStart('snatch, got away');
    if (s) { const r = await playOn('gone', "{ const P = g.player, b = S.job.o.drv.st; P.speed = 0; g.cam.yaw = Math.atan2(P.x - b.x, P.y - b.y); }", 260); /* (stood still looking the other way: they ride out of sight) */ if (judge('snatch, let get away', r, 'lost:gone')) ok(`snatch let get away: gone in ${r.t} s`); }
  }
  {
    const s = play('let') && await snatchStart('snatch, not chased', false);
    if (s) { const r = await playOn('let', '0', 60); if (judge('snatch, not chased', r, 'let:let')) ok(`snatch not chased: let go in ${r.t} s`); }
  }
  const kept = await p.evaluate(() => localStorage.getItem('bh.pursuit.v1'));
  console.log(`     (kept: ${kept})`);
  await b.close();
  console.log(bad ? `${bad} failures` : 'all pursuits played');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL ${e.stack || e}`); process.exit(1); });
