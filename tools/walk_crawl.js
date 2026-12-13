// A car caught in a scramble's box as its walk comes on crawls out on its own way (box_way's 801 3>2 on a runner, 1.6 m
// off its way with why "walk": issue 285's family). Staged: at the Scramble (801) the world runs until a car is part way
// across the box on a movement, and the walk is put on there and then, as its all-red runs out with the box not clear;
// the car is followed until it is out of the box, measured against its movement's way as box_way measures (its middle
// to the way's line, its own small offset taken off). One case per movement met, up to CASES; fails when one is over FAR
// m off its way, or none was staged.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/walk_crawl.js [junction=801] [cases=12]       (FAR=1.2, TRACE=1, MV=3>2 one movement)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, JID = '801', NCASES = '12'] = process.argv;
const FAR = +(process.env.FAR || 1.2);
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log('pageerror', String(e).slice(0, 300)); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  const r = await p.evaluate(async ([JID, NC, TRACE, MV, SURVEY]) => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L, P = g.player;
    const j = JN.J.find(x => String(x.id) === JID);
    if (!j || !j.scramble) return { err: `no scramble ${JID}` };
    const inBox = c => {
      const mv = c.mv; if (!mv || mv.j !== j) return false;
      if (JN.inner && JN.inner(c.line)) return true;
      for (const q of [mv.a, mv.e && mv.e.m]) if (q && q.line === c.line) { const d = q.end ? L[c.line].len - c.s : c.s; if (d < (q.back || 0) + 1) return true; }
      return c.line !== mv.a.line && !(mv.e && c.line === mv.e.m.line); // (on the box's own pieces)
    };
    const toWay = (W, x, y) => {
      let best = Infinity, past = false;
      for (let i = 0; i + 3 < W.length; i += 2) {
        const ax = W[i], ay = W[i + 1], bx = W[i + 2], by = W[i + 3], ux = bx - ax, uy = by - ay, uu = ux * ux + uy * uy || 1;
        const t0 = ((x - ax) * ux + (y - ay) * uy) / uu, t = Math.max(0, Math.min(1, t0)), d = Math.hypot(ax + ux * t - x, ay + uy * t - y);
        if (d < best) { best = d; past = (i === 0 && t0 < 0) || (i + 4 >= W.length && t0 > 1); }
      }
      return past ? Infinity : best;
    };
    const wayOf = c => { const e = c.mv.e; if (!e || !e.ways) return null; const li = e.lanes ? e.lanes.indexOf(c.ln || 0) : 0; if (li < 0) return null; const W = e.ways[li] || e.way; return W && W.length >= 4 ? W : null; };
    // (how far along its way: the share of the way's length behind its middle)
    const along = (W, x, y) => { let tot = 0, at = 0, best = Infinity; for (let i = 0; i + 3 < W.length; i += 2) { const ax = W[i], ay = W[i + 1], ux = W[i + 2] - ax, uy = W[i + 3] - ay, l = Math.hypot(ux, uy) || 1, t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (l * l))), d = Math.hypot(ax + ux * t - x, ay + uy * t - y); if (d < best) { best = d; at = tot + t * l; } tot += l; } return at / (tot || 1); };
    g.hopTo(j.x + 40, j.y + 40, P.z, 'the kerb'); g.advance(20);
    const out = [], done = new Set(), lose = new Set();
    // (SURVEY: no staging, the traffic as it runs for that many seconds; each car in the box, how far its count across (boxD)
    // is from where it is along its way)
    if (SURVEY) { const worst = []; for (let k = 0; k < SURVEY * 30; k++) { g.frame(1 / 30); for (const c of g.cars.live) { if (c.line < 0 || !inBox(c) || c.boxD == null) continue; const W = wayOf(c); if (!W) continue; const dw = toWay(W, c.x, c.y); if (dw === Infinity) continue; const at = along(W, c.x, c.y) * JN.wayLen(c.mv.a, c.mv.e), e = c.boxD - at; if (Math.abs(e) > 3) worst.push({ e: +e.toFixed(1), boxD: +c.boxD.toFixed(1), at: +at.toFixed(1), d: +Math.max(0, dw - Math.abs(c.off || 0)).toFixed(2), mv: `${c.mv.a.i}>${c.mv.e.m.i}`, mv0: c.mv0 ? `${c.mv0.j.id}:${c.mv0.a.i}>${c.mv0.e && c.mv0.e.m.i}` : '-', line: c.line, why: c.why, v: +c.v.toFixed(1), x: +c.x.toFixed(1), y: +c.y.toFixed(1), id: c.__sid || (c.__sid = Math.random().toString(36).slice(2, 6)) }); } if (k % 300 === 0) await new Promise(r => setTimeout(r, 0)); } return { survey: worst }; }
    for (let tries = 0; tries < 4800 && out.length < NC; tries++) {
      g.advance(0.25);
      if (j.ph === 3) continue; // (the walk on already: wait for a cars' turn)
      // (a car a third to two thirds across, on a movement not met yet, its way laid for its lane)
      const c = g.cars.live.find(c => c.line >= 0 && c.half <= 3.5 && inBox(c) && !done.has(`${c.mv.a.i}>${c.mv.e && c.mv.e.m.i}`) && (!MV || MV === `${c.mv.a.i}>${c.mv.e && c.mv.e.m.i}`) && (() => { const W = wayOf(c); if (!W) return false; const a = along(W, c.x, c.y); return a > 0.3 && a < 0.7 && toWay(W, c.x, c.y) < 0.5; })());
      if (!c) continue;
      const mv = `${c.mv.a.i}>${c.mv.e.m.i}`, lost = MV ? out.length % 2 === 1 : lose.has(mv); if (!MV) { if (lost) done.add(mv); else lose.add(mv); }
      // (the walk on now, as when its all-red ran out with the box not clear: junctions.js gives it 20 s, then goes)
      j.ph = 3; j.st = 'g'; j.t = 0; j.nxt = 0; j.walkNow = true;
      // (and each movement a second time with its count across lost there, as a car let go of its movement part way loses it:
      // box_way's runner record had 20 m counted of some 40 crossed, and the car put back at its way's start, 1.6 m off it)
      // (lost once it is on its exit's piece, still in the box: on its arm's piece the count is read again from where it stands)
      let lostAt = null;
      let worst = 0, at = null, n = 0, t = 0; const tr = [], prevD = new Map(), restarts = [];
      for (; t < 40 && c.line >= 0 && c.mv && inBox(c); t += 1 / 30) {
        Object.assign(P, { speed: 0 });
        if (lost && lostAt == null && c.mv && c.mv.e && c.line === c.mv.e.m.line) { lostAt = +(c.boxD || 0).toFixed(1); c.boxD = null; }
        g.frame(1 / 30);
        // (and every car in the box meanwhile: its distance across (c.boxD) never starting again part way)
        for (const o of g.cars.live) { const was = prevD.get(o), now = o.mv && o.mv.j === j && inBox(o) ? o.boxD : undefined; if (now !== undefined && was != null && (now == null || now < was - 1)) restarts.push(`${t.toFixed(1)}s a car ${o.mv.a.i}>${o.mv.e && o.mv.e.m.i} at ${o.x.toFixed(1)},${o.y.toFixed(1)} boxD ${was.toFixed(1)} to ${now == null ? 'none' : now.toFixed(1)} line ${o.line} v ${o.v.toFixed(1)} ${o.why}${o.rev ? ' reversing' : ''}`); prevD.set(o, now); }
        if (!(c.mv && inBox(c))) break;
        const W = wayOf(c); if (!W) continue;
        const dw = toWay(W, c.x, c.y); if (dw === Infinity) continue;
        const d = Math.max(0, dw - Math.abs(c.off || 0)); n++;
        if (d > worst) { worst = d; at = { t: +t.toFixed(1), x: +c.x.toFixed(1), y: +c.y.toFixed(1), why: c.why, v: +c.v.toFixed(1), lo: +(c.lo || 0).toFixed(2), off: +(c.off || 0).toFixed(2), line: c.line }; }
        if (TRACE && Math.round(t * 30) % 15 === 0) tr.push(`${t.toFixed(1)}s ${c.x.toFixed(1)},${c.y.toFixed(1)} v${c.v.toFixed(1)} ${c.why} d${d.toFixed(2)} lo${(c.lo || 0).toFixed(2)} off${(c.off || 0).toFixed(2)} line${c.line} ln${c.ln || 0} boxD${c.boxD == null ? '-' : c.boxD.toFixed(1)} at${(along(W, c.x, c.y) * JN.wayLen(c.mv.a, c.mv.e)).toFixed(1)}${c.rev ? ' rev' : ''}`);
      }
      out.push({ mv: lost ? `${mv}, its count across lost at ${lostAt} m` : mv, n, worst: +worst.toFixed(2), at, out: +t.toFixed(1), tr, restarts });
    }
    return { out };
  }, [JID, +NCASES, !!process.env.TRACE, process.env.MV || '', +(process.env.SURVEY || 0)]);
  if (r.err) { console.log('FAIL ' + r.err); process.exit(1); }
  if (r.survey) { const by = {}; for (const w of r.survey) if (!by[w.id] || Math.abs(w.e) > Math.abs(by[w.id].e)) by[w.id] = w; for (const w of Object.values(by)) console.log('  count off: ' + JSON.stringify(w)); console.log(`survey: ${Object.keys(by).length} cars with their count across the box over 3 m from where they are`); await b.close(); process.exit(0); }
  for (const o of r.out) {
    const ok = o.worst <= FAR;
    if (!ok) bad++;
    if (!ok || process.env.TRACE) for (const l of o.tr) console.log('       ' + l);
    for (const l of o.restarts) console.log('     restart: ' + l);
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${JID} ${o.mv}: caught in the box by the walk, out in ${o.out} s; ${o.worst} m off its way at most${o.at ? ' ' + JSON.stringify(o.at) : ''}`);
  }
  if (!r.out.length) { bad++; console.log(`FAIL no car caught in ${JID}'s box: nothing staged`); }
  console.log(bad ? 'FAIL' : `ok   every car caught in ${JID}'s box by the walk crawled out within ${FAR} m of its way`);
  await b.close();
  process.exit(bad ? 1 : 0);
})();
