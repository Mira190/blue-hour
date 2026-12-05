// The queues of a street watched from the traffic's own state (the one-way street north of Hachiko, issue 276's notes):
// the arms and ways out of the junctions named, then every car in the box standing past STAND s, with what it waits
// on (why, its lane and the lane its way needs, lnWait, zipTo, the car or the room it waits for), the world run
// without drawing with the player out of the way.
//   xvfb-run -a node tools/street_jam.js [minutes=6] [box=322,-1180,352,-1020] [junctions=812,813,802]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, mins = '6', box = '322,-1180,352,-1020', js = '812,813,802'] = process.argv;
const HEAD = process.env.HEAD ? process.env.HEAD.split(':').map(Number) : null; // (HEAD=802:2)
const STAND = +(process.env.STAND || 8), AWAY = (process.env.AWAY || '600,-600').split(',').map(Number);
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  p.on('console', m => { if (m.text().startsWith('JAM ')) console.log(m.text().slice(4)); });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000, polling: 500 });
  await p.evaluate(() => window.__game.lateReady && window.__game.lateReady());
  await startPlay(p);
  await p.waitForTimeout(2000);
  const r = await p.evaluate(async ([B, J, mins, STAND, AWAY, HEAD]) => {
    const g = window.__game, P = g.player, JN = g.junctions, net = g.roadNet, out = [];
    const f1 = v => (v == null ? '-' : typeof v === 'number' ? v.toFixed(1) : v);
    for (const id of J) {
      const j = JN.J.find(x => x.id === id); if (!j) { out.push(`j${id}: none`); continue; }
      out.push(`j${id} at ${j.x.toFixed(0)},${j.y.toFixed(0)} sig ${!!j.sig}${j.scramble ? ' scramble' : ''}${j.lead ? ' lead j' + j.lead.id : ''}`);
      for (const a of j.arms) {
        if (!a.in) { out.push(`  arm ${a.i}: line ${a.line} end ${a.end} out only`); continue; }
        const ex = JN.exits(a) || [];
        out.push(`  arm ${a.i}: line ${a.line} end ${a.end} lanes ${JN.lanesOf(net.L[a.line])} ow ${net.L[a.line].ow || 0} sign ${a.sign} ways out: ` + ex.map(e => `to line ${e.m.line} turn ${e.turn.toFixed(2)} lanes [${e.lanes}] reach ${JN.reach(e).toFixed(0)}`).join('; '));
      }
    }
    const inB = c => c.line >= 0 && c.x > B[0] && c.x < B[2] && c.y > B[1] && c.y < B[3];
    const st = new Map(); const ids = new Map(); let nid = 0; const idOf = c => { if (!ids.has(c)) ids.set(c, nid++); return ids.get(c); };
    const desc = c => `#${idOf(c)}${c.bus ? ' bus' : ''} ${c.x.toFixed(0)},${c.y.toFixed(0)} line ${c.line} ln ${c.ln || 0} lo ${f1(c.lo)} v ${f1(c.v)} why ${c.why} arm ${c.lineArm ? 'j' + c.lineArm.j.id + ':' + c.lineArm.i : '-'} toLine ${f1(c.toLine != null ? c.toLine - c.half : null)} ex ${c.lineEx ? c.lineEx.m.line + '[' + c.lineEx.lanes + ']' : '-'} lnWait ${f1(c.lnWait)} zip ${f1(c.zipTo)} roomT ${f1(c.roomT)} front ${c.front ? '#' + idOf(c.front) : '-'} roomBy ${c.roomBy ? '#' + idOf(c.roomBy) : '-'} xBy ${c.xBy ? '#' + idOf(c.xBy) : '-'} mv ${c.mv ? 'j' + c.mv.j.id : '-'}`;
    const longest = [];
    for (let k = 0; k < mins * 60 * 30; k++) {
      Object.assign(P, { x: AWAY[0], y: AWAY[1], speed: 0 });
      g.frame(1 / 30);
      if (k % 15) continue;
      const t = k / 30;
      if (HEAD && k % 30 === 0) { // (the car at that arm's line, each second: what holds it, and the junction it waits on)
        const [hj, hi] = HEAD; const a = JN.J.find(x => x.id === hj).arms[hi];
        const c = g.cars.live.find(c => c.line >= 0 && c.lineArm === a && c.toLine - c.half < 3);
        const J1 = c && c.ex2 && c.ex2.a ? c.ex2.a.j : null;
        console.log(`JAM HEAD t ${t.toFixed(0)} ` + (c ? desc(c) + ` ex2 ${c.ex2 && c.ex2.a ? 'j' + c.ex2.a.j.id + ':' + c.ex2.a.i + '>' + (c.ex2.e ? c.ex2.e.m.line : '-') + ' lt2 ' + JN.light(c.ex2.a, c.ex2.e) : '-'}` + (J1 ? ` | j${J1.id} ph ${J1.ph} st ${J1.st} t ${f1(J1.t)} busy ${J1.busy} arm1 phase ${c.ex2.a.phase} qn [${J1.arms.map(a => (a.qn || 0) + (a.qnX ? "+" + a.qnX : ""))}] urged ${J1.urged != null}` + ` || j${c.lineArm.j.id} ph ${c.lineArm.j.ph} st ${c.lineArm.j.st} t ${f1(c.lineArm.j.t)} arm ${c.lineArm.i} phase ${c.lineArm.phase} lt ${JN.light(c.lineArm, c.lineEx)} nxt ${c.lineArm.j.nxt} gEnd ${f1(c.lineArm.j.gEnd)} lead ${c.ex2.a.j.lead ? c.ex2.a.j.lead.id : '-'} leadPh ${c.ex2.a.j.leadPh}` : '') : 'none'));
      }
      for (const c of g.cars.live) {
        if (!inB(c)) { st.delete(c); continue; }
        let s = st.get(c);
        if (c.v < 0.3) { if (!s) st.set(c, s = { t0: t, n: 0, first: desc(c) }); s.last = desc(c); s.n = t - s.t0; if (s.n >= STAND && !s.said) { s.said = 1; console.log(`JAM t ${t.toFixed(0)} stood ${STAND}s: ${s.first}`); } }
        else if (s) { if (s.n >= STAND) longest.push(`t ${s.t0.toFixed(0)}+${s.n.toFixed(0)} s: ${s.first}\n      at end: ${s.last}`); st.delete(c); }
      }
      if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
    }
    for (const [c, s] of st) if (s.n >= STAND) longest.push(`t ${s.t0.toFixed(0)}+${s.n.toFixed(0)} s (still): ${s.first}\n      now: ${s.last}`);
    const S = g.cars.stats();
    return out.concat(['stands:'], longest, [`laneChanges ${S.laneChanges} outOfRing ${S.outOfRing}`]);
  }, [box.split(',').map(Number), js.split(',').map(Number), +mins, STAND, AWAY, HEAD]);
  for (const l of r) console.log(l);
  await b.close();
})();
