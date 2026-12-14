// The ways of a junction's movements across its box, pair by pair (issue 224, a probe): for each two movements of its arms
// in, how near their ways come (junctions.js wayOff, the paths its cars drive), where along each, and whether the
// junction counts them as crossing (conflict). Two side by side from one green that never cross are let through together.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/box_ways.js [junction=801] [arm (all)]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, JID = '801', ARM = ''] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  const r = await p.evaluate(([JID, ARM, PTS]) => {
    const JN = window.__game.junctions, j = JN.J.find(q => q.id === JID), out = [];
    out.push('stop lines: ' + j.arms.map(a => `arm ${a.i} ${a.back.toFixed(2)} m`).join(', '));
    const mvs = [];
    for (const a of j.arms) if (a.in && (ARM === '' || a.i === +ARM)) for (const e of JN.exits(a)) (e.lanes || [0]).forEach((ln, i) => mvs.push({ a, e, ln, w: e.ways && e.ways[i] }));
    for (let x = 0; x < mvs.length; x++) for (let y = x + 1; y < mvs.length; y++) {
      const A = mvs[x], B = mvs[y];
      if (A.a !== B.a || !A.w || !B.w) continue; // (side by side from one arm: the pairs one green lets go together)
      let d = Infinity, ia = 0, ib = 0;
      for (let i = 0; i < A.w.length; i += 2) for (let k = 0; k < B.w.length; k += 2) { const q = Math.hypot(A.w[i] - B.w[k], A.w[i + 1] - B.w[k + 1]); if (q < d) { d = q; ia = i / (A.w.length - 2); ib = k / (B.w.length - 2); } }
      const m1 = A.e.m.i + 16 * A.ln, m2 = B.e.m.i + 16 * B.ln;
      if (PTS && d < 2) { const pts = (W, m) => Array.from({ length: Math.floor(W.length / 8) }, (_, i) => `${(W[8 * i] - j.x).toFixed(1)},${(W[8 * i + 1] - j.y).toFixed(1)}`).join(' '); out.push('   ' + pts(A.w) + '\n   ' + pts(B.w) + `\n   steps ${A.e.steps.map(q => q[0]).join('>')} / ${B.e.steps.map(q => q[0]).join('>')}; off at 0, .25, .5, .75, 1: ${[0, .25, .5, .75, 1].map(f => JN.wayOff(A.a, A.e, A.ln, f).toFixed(1) + '/' + JN.wayOff(B.a, B.e, B.ln, f).toFixed(1)).join(' ')}`); }
      out.push(`arm ${A.a.i}: lane ${A.ln} to arm ${A.e.m.i} (turn ${A.e.turn.toFixed(2)}) and lane ${B.ln} to arm ${B.e.m.i} (turn ${B.e.turn.toFixed(2)}): nearest ${d.toFixed(2)} m at ${ia.toFixed(2)} / ${ib.toFixed(2)} of each; conflict ${JN.conflict ? JN.conflict(j, A.a.i, m1, B.a.i, m2) : '?'}; start ${Math.hypot(A.w[0] - B.w[0], A.w[1] - B.w[1]).toFixed(2)} m apart`);
    }
    return out;
  }, [+JID, ARM, !!process.env.PTS]);
  for (const l of r) console.log(l);
  await b.close();
})();
