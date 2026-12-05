// 109's fork, watched (issue 286's start 4): who goes onto each piece of the road to the Scramble's west line, by the piece
// it came from, and the lights of the junctions on it, every second; the world run without drawing, you away from its kerbs.
//   xvfb-run -a node tools/fork_flow.js [minutes=8] [pieces=1649,1648] [junctions=803,800,801] [you x,y=300,-940]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, mins = '8', pieces = '1649,1648', js = '803,800,801', you = '300,-940'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  p.on('console', m => { if (m.text().startsWith('FF ')) console.log(m.text().slice(3)); });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  const r = await p.evaluate(async ([PS, JS, mins, YX, YY]) => {
    const g = window.__game, JN = g.junctions, P = g.player, last = new Map(), into = {}, J = JS.map(id => JN.J.find(j => j.id === id));
    const lit = j => `j${j.id} ${j.ph}${j.st}${Math.round(j.t)}`;
    const arms = J.map(j => j.arms.filter(a => a.in).map(a => `${a.i}:${a.line}/ph${a.phase}`).join(' '));
    for (let k = 0; k < mins * 60 * 30; k++) {
      Object.assign(P, { x: YX, y: YY, speed: 0 });
      g.frame(1 / 30);
      for (const c of g.cars.live) {
        const was = last.get(c); last.set(c, c.line);
        if (was == null || was === c.line || !PS.includes(c.line)) continue;
        const key = `${was}>${c.line}${c.bus ? ' bus' : ''}`; into[key] = (into[key] || 0) + 1;
      }
      if (k % 30 === 0) {
        const t = (k / 30).toFixed(0), heads = [];
        for (const j of J) for (const a of j.arms) if (a.in) {
          const c = g.cars.live.find(c => c.line >= 0 && c.lineArm === a && c.toLine - c.half < 3);
          if (c) heads.push(`${j.id}:${a.i} ${c.bus ? 'BUS ' : ''}${c.why}${c.gw ? '[' + c.gw + ']' : ''}${c.lineEx && c.lineEx.m.rwC ? ' rw:' + (c.lineEx.m.rwC === c ? 'me' : 'other') + ' ' + (g.clockT ? '' : '') : ''}${c.v < 0.3 ? '' : ' moving'}`);
        }
        const claims = [];
        for (const j of J) for (const a of j.arms) if (a.rwC && a.rwC.line >= 0 && g.clockT - 0 >= 0) claims.push(`claim on ${a.line} by ${a.rwC.lineArm ? a.rwC.lineArm.j.id + ':' + a.rwC.lineArm.i : '?'}`);
        const onP = PS.map(l => `${l}:${g.cars.live.filter(c => c.line === l).length}`).join(' ');
        console.log(`FF t ${t} ${J.map(lit).join(' ')} | on ${onP} | heads ${heads.join('; ')}${claims.length ? ' | ' + claims.join('; ') : ''}`);
      }
      if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
    }
    return { arms, into };
  }, [pieces.split(',').map(Number), js.split(',').map(Number), +mins, ...you.split(',').map(Number)]);
  console.log('arms:', JSON.stringify(r.arms));
  console.log('onto the pieces, by the piece before:', JSON.stringify(r.into));
  await b.close();
})();
