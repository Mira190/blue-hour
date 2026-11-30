// A bus's body over the people waiting at a kerb (issue 276's notes: main's street watch saw a bus at junction 803's
// kerb, 266,-999, with walkers inside its box, stopped and moving): the player held on the kerb, the world run without
// drawing, and each step a bus's box (drawn in by 0.05 m) holds a person's body (0.25 m round the middle) logged once a
// second a pair, with the bus's movement (line, s, why, its way across) and the walker's (state, phase, where it waits).
//   xvfb-run -a node tools/bus_kerb.js [minutes=8] [kerb x,y=265.8,-1005.6] [radius=30]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, mins = '8', at = '265.8,-1005.6', rad = '30'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  p.on('console', m => { if (m.text().startsWith('BK ')) console.log(m.text().slice(3)); });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000, polling: 500 });
  await p.evaluate(() => window.__game.lateReady && window.__game.lateReady());
  await startPlay(p);
  await p.waitForTimeout(2000);
  const r = await p.evaluate(async ([X, Y, mins, R]) => {
    const g = window.__game, P = g.player, cr = g.crowd, f1 = v => (+v || 0).toFixed(1), f2 = v => (+v || 0).toFixed(2);
    P.x = X; P.y = Y; P.z = g.nav.terrain(X, Y); P.speed = 0;
    const into = (c, x, y, r) => { const fx = Math.sin(c.h), fy = Math.cos(c.h), dx = x - c.x, dy = y - c.y; const a = c.half - 0.05 + r - Math.abs(dx * fx + dy * fy), w = c.hw - 0.05 + r - Math.abs(-dx * fy + dy * fx); return a > 0 && w > 0 ? Math.min(a, w) : 0; };
    const last = new Map(), count = { stopped: 0, moving: 0 }, buses = new Set(), pass = new Map(), passes = [];
    const gapOf = (c, x, y) => { const fx = Math.sin(c.h), fy = Math.cos(c.h), dx = x - c.x, dy = y - c.y; const a = Math.max(0, Math.abs(dx * fx + dy * fy) - c.half), w = Math.max(0, Math.abs(-dx * fy + dy * fx) - c.hw); return Math.hypot(a, w) - 0.25; };
    for (let k = 0; k < mins * 60 * 30; k++) {
      Object.assign(P, { x: X, y: Y, speed: 0 });
      g.frame(1 / 30);
      for (const c of g.cars.live) {
        if (!c.bus || !(c.line >= 0) || Math.hypot(c.x - X, c.y - Y) > R) continue;
        buses.add(c);
        const ps = [[P.x, P.y, 'player', null]];
        for (let i = 0; i < cr.active; i++) { const q = cr.P[i]; if (q.line >= 0 && Math.abs(q.x - c.x) < c.half + 1 && Math.abs(q.y - c.y) < c.half + 1) ps.push([q.x, q.y, i, q]); }
        { let pr = pass.get(c); if (!pr) pass.set(c, pr = { t0: k / 30, min: 9, at: null, lines: new Set(), stopT: 0 }); pr.lines.add(c.line); pr.seen = k; if (Math.abs(c.v) < 0.1) pr.stopT += 1 / 30;
          for (const [x, y, who, q] of ps) { const gp = gapOf(c, x, y); if (gp < pr.min) { pr.min = gp; pr.at = `${f1(x)},${f1(y)} ${who === 'player' ? 'player' : (q.state + '/' + (q.ph || '-'))} bus ${f1(c.x)},${f1(c.y)} v ${f1(c.v)} why ${c.why}${c.mv ? ' in j' + c.mv.j.id + ' turn ' + f2(c.mv.e.turn) : ''}`; } } }
        for (const [x, y, who, q] of ps) {
          const d = into(c, x, y, 0.25);
          if (!d) continue;
          const how = Math.abs(c.v) < 0.1 ? 'stopped' : 'moving'; count[how]++;
          const key = c.line + ':' + who, t = k / 30;
          if (last.has(key) && t - last.get(key) < 1) continue;
          last.set(key, t);
          const mv = c.mv ? `j${c.mv.j.id} ${c.mv.a.i}>${c.mv.e.m.i} turn ${f2(c.mv.e.turn)}` : '-';
          console.log(`BK t ${f1(t)} ${how} into ${f2(d)} bus at ${f1(c.x)},${f1(c.y)} h ${f2(c.h)} line ${c.line} s ${f1(c.s)} v ${f1(c.v)} why ${c.why} mv ${mv} arm ${c.lineArm ? 'j' + c.lineArm.j.id + ':' + c.lineArm.i : '-'} toLine ${f1(c.toLine - c.half)} lo ${f2(c.lo)} off ${f2(c.off)} | ${who === 'player' ? 'player' : 'walker ' + who + ' ' + q.state + '/' + (q.ph || '-') + (q.g ? ' g' : '') + (q.T ? ` T ${f1(q.T.x)},${f1(q.T.y)}` : '')} at ${f1(x)},${f1(y)}`);
        }
      }
      for (const [c, pr] of pass) if (k - pr.seen > 30) { passes.push(`bus pass from ${f1(pr.t0)} s, ${f1(pr.stopT)} s stopped, by lines ${[...pr.lines].join(' ')}: nearest body ${f2(pr.min)} m clear, ${pr.at}`); pass.delete(c); }
      if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
    }
    for (const l of passes) console.log('BK ' + l);
    return `buses within ${R} m: ${buses.size}; steps with a body in a bus: ${JSON.stringify(count)}`;
  }, [...at.split(',').map(Number), +mins, +rad]);
  console.log(r);
  await b.close();
})();
