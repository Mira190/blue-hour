// Where the street's regulars stand (web/game/locals.js CAST rows), read against the walk's own ground in the page: for
// each row's place, whether it is on a pavement (walkable, not a carriageway), how much open ground is round it (the
// radius to the nearest step, wall, stair or road, in eight directions), and whether a roof is over it (a ray up). With
// SEARCH=1 it also offers the best place within 12 m of each: open for 2.5 m and, for a rain row, under a roof.
//   xvfb-run -a node tools/locals_spots.js            (fails on a place in a road, under 1.2 m open, or a dry row's
//                                                       place under a roof that the rain row is not)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 800, height: 600 } })).newPage();
  await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'low'); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-walk-intro', '1'); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'blue', w: 'clear', film: false })); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
  await p.waitForFunction(() => { const g = window.__game, S = g.junctions.scrambles; if (g.nav.carriageway && S.some(j => g.nav.carriageway(j.x, j.y) !== null)) return true; g.advance(0.5); return false; }, null, { timeout: 1200000, polling: 1000 });
  const R = await p.evaluate(search => {
    const g = window.__game, nav = g.nav;
    const floor = (x, y) => { const t = nav.terrain(x, y), f = nav.floorAt(x, y, t + 1.5); return f ? f.z : t; };
    const okAt = (x, y, z) => { const w = nav.walk(x, y, z + 0.6, true); return w.ok && Math.abs(w.z - z) < 0.3 && nav.carriageway(x, y) === false; };
    const open = (x, y) => { const z = floor(x, y); if (!okAt(x, y, z)) return 0; let r = 4; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; for (let d = 0.3; d <= 4; d += 0.3) if (!okAt(x + Math.sin(a) * d, y + Math.cos(a) * d, z)) { r = Math.min(r, d - 0.3); break; } } return r; };
    const roof = (x, y) => { const z = floor(x, y); return !!nav.col.pick(x, y, z + 1.7, x, y, z + 12); };
    const out = [];
    for (const c of OELocals.CAST) for (const q of c.rows) if (q.at && !q.off) {
      const [x, y] = q.at, o = { who: c.id, t: q.t, if: q.if || '', at: q.at, z: +floor(x, y).toFixed(2), road: nav.carriageway(x, y), open: +open(x, y).toFixed(1), roof: roof(x, y) };
      if (search) {
        const all = [], R = +(search) || 12;
        for (let dx = -R; dx <= R; dx += 1) for (let dy = -R; dy <= R; dy += 1) {
          const X = x + dx, Y = y + dy, op = open(X, Y); if (op < 2.4) continue;
          const rf = roof(X, Y); if (q.if === 'rain' && !rf) continue;
          all.push({ s: op - Math.hypot(dx, dy) * 0.15, at: [X, Y], open: op, roof: rf });
        }
        all.sort((a, b) => b.s - a.s);
        const pick = []; for (const c of all) if (pick.length < 4 && pick.every(q => Math.hypot(q.at[0] - c.at[0], q.at[1] - c.at[1]) > 3)) pick.push(c);
        o.best = pick[0] || null; o.alt = pick.slice(1).map(c => `(${c.at}) ${c.open}${c.roof ? 'r' : ''}`).join(' ');
      }
      out.push(o);
    }
    return out;
  }, process.env.SEARCH || '');
  let bad = 0;
  for (const o of R) {
    const why = o.road !== false ? 'in a road' : o.open < 1.2 ? `only ${o.open} m open` : o.if === 'rain' && !o.roof ? 'a rain row not under a roof' : '';
    if (why) bad++;
    console.log(`${why ? 'FAIL' : 'ok  '} ${o.who} ${o.t} ${o.if} (${o.at}) z ${o.z} open ${o.open} m${o.roof ? ', roofed' : ''}${why ? `: ${why}` : ''}${o.best ? `  best: (${o.best.at}) open ${o.best.open}${o.best.roof ? ' roofed' : ''}; also ${o.alt}` : ''}`);
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL ${e.stack || e}`); process.exit(1); });
