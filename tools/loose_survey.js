// Where the street's loose things can stand (web/game/loose.js, docs/LOOSE.md "Where they stand"): the walk set out,
// the hero level's ground in, and a box of the map read cell by cell from the page's own walking grid, as loose.js
// reads it: the floor, a wall over it, the carriageway. Prints a map of characters (a digit: pavement, its floor in half
// metres over the box's lowest, 9 for 4.5 m or more; = carriageway; # wall or nothing to stand on) and, for each thing in
// web/data/<map>/loose.json, what is under it, so that a place in the list is checked against the walk's ground.
//   xvfb-run -a node tools/loose_survey.js [x0,y0,x1,y1] [step_m]
const { chromium } = require('playwright');
const [,, boxArg = '440,-1070,505,-1005', stepArg = '1'] = process.argv;
const [X0, Y0, X1, Y1] = boxArg.split(',').map(Number), STEP = +stepArg;
(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 960, height: 600 } })).newPage();
  p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 300)}`));
  await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'low'); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-walk-intro', '1'); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'blue', w: 'clear', film: false })); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
  // the hero level's ground: in when its carriageway answers by the Scramble
  for (let i = 0; i < 240; i++) { if (await p.evaluate(() => { const g = window.__game; g.advance(0.5); return !!(g.nav.carriageway && g.junctions.scrambles.some(j => g.nav.carriageway(j.x, j.y) !== null)); })) break; }
  const out = await p.evaluate(([X0, Y0, X1, Y1, STEP]) => {
    const g = window.__game, nav = g.nav, rows = [];
    const z0 = nav.terrain((X0 + X1) / 2, (Y0 + Y1) / 2);
    let lo = 1e9;
    const cell = (x, y) => { const f = nav.floorAt(x, y, nav.terrain(x, y) + 1.5); if (!f) return { c: '#' }; if (nav.solid(x, y, f.z + 0.6, 0.05)) return { c: '#', z: f.z }; const r = nav.carriageway ? nav.carriageway(x, y) : null; lo = Math.min(lo, f.z); return { c: r === true ? '=' : '.', z: f.z }; };
    const grid = [];
    for (let y = Y1; y >= Y0; y -= STEP) { const row = []; for (let x = X0; x <= X1; x += STEP) row.push(cell(x, y)); grid.push(row); }
    for (const row of grid) rows.push(row.map(q => (q.c === '.' && q.c === '.' ? String(Math.min(9, Math.max(0, Math.round((q.z - lo) * 2)))) : q.c)).join(''));
    return { rows, z0, lo };
  }, [X0, Y0, X1, Y1, STEP]);
  console.log(`x ${X0}..${X1} (left to right), y ${Y1}..${Y0} (top to bottom), ${STEP} m a cell; the lowest floor ${out.lo.toFixed(2)} m`);
  for (const r of out.rows) console.log(r);
  // the list's things: what is under each
  const things = await p.evaluate(() => fetch('data/shibuya/loose.json').then(r => (r.ok ? r.json() : null)).catch(() => null));
  if (things) {
    const report = await p.evaluate(list => {
      const nav = window.__game.nav, out = [];
      for (const it of list) {
        const [x, y] = it.at, f = nav.floorAt(x, y, nav.terrain(x, y) + 1.5), z = f ? f.z : null;
        const wall = z != null && nav.solid(x, y, z + 0.6, 0.15), road = nav.carriageway ? nav.carriageway(x, y) : null;
        let gap = 99; for (let a = 0; a < 6.283; a += 0.26) for (let r = 0.2; r < 3; r += 0.1) if (z != null && nav.solid(x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.6, 0.02)) { gap = Math.min(gap, r); break; }
        let post = null; if (z != null) window.__game.nav.posts.near(x, y, 0.45, q => { if (!q.soft && !q.loose && !post) post = q.kind; }, z); // (a lamp, a trunk, a planter's rail, a hero level's hoarding)
        out.push({ id: it.id || it.k, k: it.k, z: z == null ? null : +z.toFixed(2), wall, road, wallGap: +gap.toFixed(1), post, kind: f && f.kind });
      }
      return out;
    }, [...(things.spots || []).flatMap(s => s.items), ...((things.site && things.site.things) || [])]);
    let bad = 0;
    for (const r of report) { const no = r.z == null || r.wall || r.post; if (no) bad++; console.log(`${no ? 'BAD ' : 'ok  '} ${r.id} ${r.k} z ${r.z} wall ${r.wall} road ${r.road} nearest wall ${r.wallGap} m${r.post ? `, in a ${r.post}` : ''} (${r.kind})`); }
    console.log(bad ? `${bad} things stand where nothing can` : 'every thing stands on the walk\'s ground');
  }
  await b.close();
})();
