// A queue let away at the Scramble's green, staged (issue 224): on each of its arms in, N cars of the traffic's are put
// in a queue at the stop line, a car's length and 2.5 m apart, in each lane the arm has, every one bound straight on; the
// box, the ways out and 150 m round put clear, and the arm's green begun. Each car's front is followed over its stop
// line: the time from the green, the headway to the car before it in its lane, and what it stood or crept for on the way.
// A real stop line lets a queue away at about 2 s a car after a start-up of about 2 s (saturation headway, HCM 2016 ch. 19;
// Japan's Road Association's design flow, 2,000 cars an hour a lane, 1.8 s). Fails where a lane's median headway over its
// cars after the second is above MAX_H s, or the queue's last car is not over its line within the green. Judged where
// three cars or more stand on the arm's piece. Every other car within 160 m is kept away while the queue goes.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/scramble_discharge.js [cars a lane=8] [max headway s=4]      (SEED=n replays it)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const { seedPage, stillFrames } = require('./seed_page');
const [,, NQ = '8', MAXH = '4'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log('pageerror', String(e).slice(0, 300)); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await seedPage(p, +(process.env.SEED || 1));
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  await stillFrames(p);
  const r = await p.evaluate(async ([NQ, SEED]) => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L, cars = g.cars, pt = {};
    const S = JN.J.find(j => j.scramble && j.id === 801) || JN.J.find(j => j.scramble);
    const far = L.findIndex((q, i) => !q.by && !q.bw && q.len > 40 && (g.roadNet.at(i, 1, pt), Math.hypot(pt.x - S.x, pt.y - S.y) > 1200));
    const away = o => { o.berth = o.berthStood = null; o.dwell = 0; cars.putOn(o, far, 1 + Math.random() * 30, 1); };
    const out = [], mineAll = new Set();
    for (const A of S.arms) {
      if (!A.in) continue;
      const ex = JN.exits(A).filter(e => e.lanes && e.lanes.length);
      const lanes = [...new Set(ex.flatMap(e => e.lanes))].sort();
      const ahead = ln => ex.filter(e => e.lanes.includes(ln)).sort((u, v) => Math.abs(u.turn) - Math.abs(v.turn))[0];
      g.hopTo(S.x + 40, S.y + 40, g.player.z, 'the kerb'); g.advance(3);
      if (window.__reseed) window.__reseed(SEED * 101 + A.i);
      for (const o of cars.live) if (Math.hypot(o.x - S.x, o.y - S.y) < 250) away(o);
      g.advance(0.25);
      const pool = cars.live.filter(o => !o.bus && !o.park && !mineAll.has(o) && Math.hypot(o.x - S.x, o.y - S.y) > 250);
      const al = L[A.line], dir = A.end ? 1 : -1, q = [], C0 = JN.choose;
      for (const ln of lanes) {
        const e = ahead(ln);
        let d = 1;
        for (let k = 0; k < NQ && pool.length; k++) {
          const c = pool.shift(), s = dir > 0 ? al.len - A.back - d - c.half : A.back + d + c.half;
          if (s < c.half || s > al.len - c.half) break;
          cars.putOn(c, A.line, s, dir, ln, 0);
          c.ex = e; c.plan = e.steps.slice(1); c.nx = e.steps[0];
          q.push({ c, e, ln, k, line: null, go: null, why: {} });
          d += 2 * c.half + 2.5;
        }
      }
      const mine = new Set(q.map(x => x.c));
      for (const c of mine) mineAll.add(c);
      JN.choose = (arm, ...r) => mine.has(r[4]) && arm === A ? q.find(x => x.c === r[4]).e : C0(arm, ...r);
      // (the arm's green from its start: the walk over, the cars' phase begun)
      Object.assign(S, { ph: A.phase, st: 'g', t: 0, cut: null, mpExt: false, mpOn: false, gapT: 0 }); // (as junctions.js begins a green: its cut and run-on cleared, or the last green's cut ends this one)
      const G = (S.green && S.green[A.phase]) || 30;
      let t = 0;
      for (; t < G + 5 && q.some(x => x.line == null); t += 0.1) {
        g.advance(0.1);
        // (and kept clear: no other car comes in round it while the queue goes, so that what is timed is the rule's discharge
        // into a clear way out, not the traffic's. Cleared once, cars came back in and stood on the ways out, 13 s at 1973)
        for (const o of cars.live) if (!mine.has(o) && o.line >= 0 && o.line !== far && Math.hypot(o.x - S.x, o.y - S.y) < 160) away(o);
        if (S.st === 'g' && (S.gapT || 0) > 0 && Math.round(t * 10) % 5 === 0) (q.gapLog || (q.gapLog = [])).push(`t ${t.toFixed(1)} gapT ${S.gapT.toFixed(1)} qn ${S.arms.map(a => (a.qn || 0) + (a.full ? 'F' : '')).join(',')} mine ${q.filter(x => x.line == null).map(x => `${x.ln}:${x.c.v.toFixed(1)}/${x.c.why}${x.c.q ? 'q' : ''}${x.c.qArm ? 'A' : ''}${x.c.qFull ? 'F' : ''}/${x.c.toLine == null ? '-' : x.c.toLine.toFixed(0)}`).join(' ')}`);
        if (S.st !== 'g' && !q.endWhy) q.endWhy = `green ended at ${t.toFixed(1)} s: ph ${S.ph} cut ${S.cut} gEnd ${S.gEnd} gNow ${S.gNow} urged ${S.urged} mpCut ${S.mpCut} coQ ${JSON.stringify(S.coQ)} qn ${S.arms.map(a => (a.qn || 0) + (a.full ? 'F' : '')).join(',')}`;
        for (const x of q) {
          const c = x.c;
          if (x.go == null && c.v > 0.5) x.go = t;
          const toL = (dir > 0 ? al.len - A.back - c.s : c.s - A.back) - c.half;
          if (x.line == null && (c.line !== A.line || toL < 0)) x.line = t;
          if (x.line == null && Math.round(t * 10) % 5 === 0) { const o = c.why === 'room' ? c.roomBy : ['cross', 'turn', 'give'].includes(c.why) ? c.xBy : null, w = (c.v < 0.3 ? 'stood ' : 'crept ') + (c.why || '-') + (o && o.mv ? ` ${o.mv.a.i}>${o.mv.e.m.i}${mine.has(o) ? '' : '*'}` : o ? ` on ${o.line}${mine.has(o) ? '' : '*'}` : ''); x.why[w] = (x.why[w] || 0) + 0.5; }
        }
      }
      JN.choose = C0;
      for (const x of q) x.v = x.c.v;
      const beyond = [...new Set(q.map(x => x.e))].map(e => { const a2 = JN.armBy(e.m.line, 1 - e.m.end); return a2 ? `to arm ${e.m.i}: junction ${a2.j.id} arm ${a2.i}${a2.j.sig ? ` signals, ${a2.in ? 'in' : 'not in'}, light ${JN.light(a2)}` : ' no signals'}` : `to arm ${e.m.i}: none`; });
      out.push({ arm: A.i, line: A.line, G, lanes, beyond, endWhy: q.endWhy, gapLog: q.gapLog, pool: pool.length, live: cars.live.length, cars: q.map(x => ({ ln: x.ln, k: x.k, go: x.go, line: x.line, why: x.why, turn: +x.e.turn.toFixed(2), to: x.e.m.i, reach: +JN.reach(x.e).toFixed(1) })) });
      for (const x of q) away(x.c);
    }
    return { id: S.id, out };
  }, [+NQ, +(process.env.SEED || 1)]);
  const MAX_H = +MAXH;
  let judged = 0;
  for (const A of r.out) {
    console.log(`junction ${r.id} arm ${A.arm} (piece ${A.line}), its green ${A.G} s; lanes [${A.lanes}], ${A.cars.length} cars staged (${A.pool} left of ${A.live}):`);
    console.log('   beyond: ' + A.beyond.join('; ') + (A.endWhy ? '\n   ' + A.endWhy : '') + (A.gapLog ? '\n     ' + A.gapLog.join('\n     ') : ''));
    for (const ln of [...new Set(A.cars.map(x => x.ln))]) {
      const cs = A.cars.filter(x => x.ln === ln).sort((u, v) => u.k - v.k), hs = [];
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i], h = i && c.line != null && cs[i - 1].line != null ? c.line - cs[i - 1].line : null;
        if (h != null && i >= 2) hs.push(h);
        console.log(`   lane ${ln} car ${i + 1} (to arm ${c.to}, ${c.reach} m, turn ${c.turn}): go ${c.go == null ? '-' : c.go.toFixed(1)} line ${c.line == null ? '-' : c.line.toFixed(1)}${h != null ? ` (+${h.toFixed(1)})` : ''}  ${Object.entries(c.why).map(([k, v]) => `${k} ${v}`).join(', ')}`);
      }
      hs.sort((u, v) => u - v);
      const med = hs.length ? hs[hs.length >> 1] : null, last = cs[cs.length - 1];
      if (cs.length < 3) { console.log(`  -  arm ${A.arm} lane ${ln}: not judged, ${cs.length} cars on its piece; median headway after the second ${med == null ? '-' : med.toFixed(1)} s`); continue; }
      judged++;
      const ok = med != null && med <= MAX_H && last.line != null && last.line <= A.G;
      if (!ok) bad++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} arm ${A.arm} lane ${ln}: ${cs.length} cars, median headway after the second ${med == null ? '-' : med.toFixed(1)} s, the last over its line ${last.line == null ? 'not in the green' : `at ${last.line.toFixed(1)} s`}`);
    }
  }
  if (!judged) { bad++; console.log('FAIL no lane judged'); }
  console.log(bad ? `FAIL scramble_discharge (SEED=${process.env.SEED || 1})` : `ok   scramble_discharge: every arm's queue away at ${MAX_H} s a car or less`);
  await b.close();
  process.exit(bad ? 1 : 0);
})();
