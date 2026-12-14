// The walking grid against what each tier draws (AGENTS.md "The walking grid is not the picture"; docs/STRAY.md "What she
// found on the way"): over a grid of points round Hachiko's square (a landmark of planters, a bed and its wall, laid on
// the Scramble's hero level), the floor the walk stands a walker on (nav.floorAt, from the ground: a step at most over
// it) and the top of what that tier draws there (a ray straight down through the drawn meshes: never a person, a sprite
// or a line, and on a phone with its arrays kept, tools/keep_arrays.js), where a walker's body has room (nav.room).
// A point fails where the two part by more than TOL, but for a landmark's top a walker steps onto from within FOOT of it
// (nav.js tileFloor: the body meets the top's edge before the feet are over it): there a drawn top at the floor's height
// must lie within FOOT and a cell. The worst points are named with the mesh under them; tools/check.sh runs it on a
// desktop's tier and a phone's (finds).
//   xvfb-run -a node tools/tier_ground.js [OUT] [390x844]     (TIER=low|high; AT=x,y the middle; R=m the half side;
//                                                              STEP=m; TOL=m, 0.02 by default)
// HERO=off: the moment before the hero levels are shown, the city's own ground drawn where they will be (held back once
// come, as tools/feet_check.js holds them): the walk's floor must be on that too. OLD=1 with it: the counter-example, the
// walk on the level's floor before it is drawn (?unshown=level), which must fail (4 to 13 cm at Dogenzaka and Miyamasu).
// GRID=1: the counter-example of the city's tiles, the walk on the grid they are simplified from (?drawnground=off), which
// must fail where they are simplified (with HERO=off at Dogenzaka, AT=301.5,-1006.4: 2 to 4 cm). The walk reads them as drawn,
// nav.js drawnAt, within the millimetre.
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const { keepArrays } = require('./keep_arrays');
const out = process.argv[2] || '/tmp/tier_ground';
const SZ = (process.argv[3] || '').split('x');
const VW = +(SZ[1] ? SZ[0] : process.env.VW || 1440), VH = +(SZ[1] ? SZ[1] : process.env.VH || 900), phone = VW < 600;
const TIER = process.env.TIER || (phone ? 'low' : 'high');
const AT = (process.env.AT || '374.86,-1048.46').split(',').map(Number);
const R = +(process.env.R || 14), STEP = +(process.env.STEP || 1), TOL = +(process.env.TOL || 0.02);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext(phone ? { viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: VW, height: VH } });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, TIER);
  await keepArrays(ctx);
  if (process.env.DIAG) await ctx.addInitScript(d => { window.__diag = d; }, process.env.DIAG.split(';').map(q => q.split(',').map(Number)));
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  // OLD=1: the page as it was, a level's floor stood on before it is drawn (?unshown=level): with HERO=off it must fail
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&lang=en${process.env.OLD ? '&unshown=level' : ''}${process.env.GRID ? '&drawnground=off' : ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(1600);
  await p.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await p.waitForTimeout(3000);
  await p.evaluate(() => window.__game.walkStart({ t: 'blue', w: 'clear' }));
  await p.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
  await p.waitForTimeout(6000);
  // HERO=off: the moment before a hero level is shown (a phone's first seconds, any page before it is near one): the
  // levels held back as tools/feet_check.js holds them, the city's own ground drawn where they would be
  const OFF = process.env.HERO === 'off';
  const r = await p.evaluate(async ([AT, R, STEP, TOL, OFF]) => {
    const g = window.__game, THREE = window.THREE, N = g.nav, REACH = 0.9 + 0.25; // (nav.js FOOT and a fine cell)
    g.spawn(AT, undefined, [AT[0], AT[1] + 5]);
    // (stood there until the Scramble's hero level is drawn and nothing of any level is still coming)
    let H = g.hero && g.hero(), st = null;
    // (wall-clock: the hero levels loading: a load)
    for (let i = 0, w0 = Date.now(); Date.now() - w0 < 400000; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 25)); st = H && H.state ? H.state() : null; if (i > 120 && (!st || (st.every(L => L.state !== 'loading' && L.fine !== 'loading') && st.some(L => L.id === 'scramble' && L.state === 'ready')))) break; }
    // (held back once they have come: a level still loading when held came in under it)
    if (OFF && H) { H.levels.forEach(L => { if (L.root) L.root.visible = false; L.h.shown = false; for (const n of L.h.hide || []) { const o = g.Wd.world.getObjectByName(n); if (o) o.visible = true; } L.state = 'held'; }); H.update = () => {}; for (let i = 0; i < 20; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 25)); } st = H.state(); }
    const hero = st ? st.map(L => `${L.id}:${L.state}${L.fine !== 'idle' ? '/' + L.fine : ''}`).join(' ') : 'none';
    const isCarried = q => { for (let o = q.parent; o && o !== g.world; o = o.parent) if (o.isBone) return true; return false; };
    const meshes = [];
    let gone = 0;
    g.world.updateMatrixWorld(true);
    g.world.traverse(q => {
      if (!q.isMesh || q.isSkinnedMesh || q.isInstancedMesh || isCarried(q) || !q.geometry || !q.geometry.attributes.position || q.userData.find) return; // (not a find's own model: tools/finds_play.js holds those)
      for (let o = q; o; o = o.parent) if (!o.visible) return;
      const m = [].concat(q.material)[0]; if (m && m.transparent && !m.depthWrite) return;
      if (q.geometry.attributes.position.array) meshes.push(q); else gone++;
    });
    const rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0);
    const all = []; g.world.traverse(q => { if (q.isMesh && !q.isSkinnedMesh && q.geometry && q.geometry.attributes.position && q.geometry.attributes.position.array) { for (let o = q; o; o = o.parent) if (!o.visible) return; all.push(q); } });
    const name = o => { const s = []; for (let q = o; q && q !== g.world && s.length < 3; q = q.parent) if (q.name) s.push(q.name); return s.join('<') || o.type; };
    const label = h => `${name(h.object)}:${([].concat(h.object.material)[0] || {}).name || ''}`;
    // (a drawn top at height z within rMax of (x, y): how far, or null)
    const topNear = (x, y, z, rMax) => {
      for (let rr = 0.05; rr <= rMax + 1e-6; rr += 0.05) for (let k = 0; k < 24; k++) {
        const ax = x + rr * Math.cos(k * Math.PI / 12), ay = y + rr * Math.sin(k * Math.PI / 12);
        rc.set(new THREE.Vector3(ax, z + 0.03, -ay), dn); rc.far = 0.06;
        if (rc.intersectObjects(meshes, false).length) return +rr.toFixed(2);
      }
      return null;
    };
    const pts = [];
    for (let dx = -R; dx <= R + 1e-6; dx += STEP) for (let dy = -R; dy <= R + 1e-6; dy += STEP) {
      const x = AT[0] + dx, y = AT[1] + dy, f = N.floorAt(x, y, N.terrain(x, y));
      if (!f || !N.room(x, y, f.z, N.R)) continue; // (no room for a walker's body on that floor: nobody stands there)
      rc.set(new THREE.Vector3(x, f.z + 0.6, -y), dn); rc.far = 1.4;
      const h = rc.intersectObjects(meshes, false)[0];
      if (!h) { pts.push({ x: +x.toFixed(2), y: +y.toFixed(2), nav: +f.z.toFixed(3), kind: f.kind, d: null }); continue; }
      const d = +(f.z - h.point.y).toFixed(3), q = { x: +x.toFixed(2), y: +y.toFixed(2), nav: +f.z.toFixed(3), kind: f.kind, d, what: label(h) };
      // (a landmark's top stepped onto from beside it: a drawn top at that height within FOOT and a cell)
      if (Math.abs(d) > TOL && f.kind === 'landmark' && d > 0) q.step = topNear(x, y, f.z, REACH);
      // (a lip under the knee, walked through by design, nav.js KNEE: a thing drawn over the floor less than a knee high and
      // under half a metre across, a rock in a bed. A surface drawn over the floor all round it is not one, and fails)
      if (d < -TOL && -d < 0.4) {
        let lower = 0;
        for (let k = 0; k < 8; k++) { rc.set(new THREE.Vector3(x + 0.6 * Math.cos(k * Math.PI / 4), h.point.y + 0.3, -(y + 0.6 * Math.sin(k * Math.PI / 4))), dn); rc.far = 1.5; const e = rc.intersectObjects(meshes, false)[0]; if (!e || e.point.y < h.point.y - 0.05) lower++; }
        if (lower >= 6) q.lip = true;
      }
      pts.push(q);
    }
    // (DIAG=x,y;x,y: every surface a ray meets from 2 m over the walk's floor there to 1 m under it, and what is near at its height)
    const diag = (window.__diag || []).map(([x, y]) => { const f = N.floorAt(x, y, N.terrain(x, y)); rc.set(new THREE.Vector3(x, f.z + 2, -y), dn); rc.far = 3; return { x, y, nav: f.z, kind: f.kind, hits: rc.intersectObjects(all, false).map(h => `${label(h)}${meshes.includes(h.object) ? '' : '(not read)'}@${h.point.y.toFixed(3)}`), near: topNear(x, y, f.z, 1.5), terrain: N.terrain(x, y), bare: N.bare(x, y), lift: N.lift(x, y), pave: N.paveAt(x, y) }; });
    const drawnKB = (() => { let b = 0; for (const [k] of (g.nav.drawnTiles ? g.nav.drawnTiles() : [])) b += k; return Math.round(b / 1024); })();
    return { hero, gone, meshes: meshes.length, pts, diag, drawnKB };
  }, [AT, R, STEP, TOL, OFF]);
  const read = r.pts.filter(q => q.d !== null), off = read.filter(q => Math.abs(q.d) > TOL);
  const stepped = off.filter(q => q.step != null), lips = off.filter(q => q.lip), bad = off.filter(q => q.step == null && !q.lip);
  fs.writeFileSync(`${out}/tier-ground-${VW}x${VH}-${TIER}${OFF ? '-off' : ''}.json`, JSON.stringify(r, null, 1));
  const by = {};
  for (const q of bad) { const k = `${q.kind} over ${q.what} by ${Math.round(q.d * 100)} cm`; (by[k] = by[k] || []).push(`${q.x},${q.y}`); }
  for (const [k, l] of Object.entries(by).sort((a, b) => b[1].length - a[1].length).slice(0, 8)) console.log(`FAIL ${l.length} points: the walk's floor ${k} (${l.slice(0, 3).join('; ')})`);
  for (const q of r.diag || []) console.log('diag', JSON.stringify(q));
  if (errs.length) console.log('pageerror', errs.slice(0, 3).join('; '));
  if (!read.length) console.log(`FAIL nothing drawn read under any point (${r.gone} meshes let go of)`);
  const worst = stepped.reduce((m, q) => Math.max(m, q.step), 0);
  console.log(`${bad.length || !read.length || errs.length ? 'FAIL' : 'ok  '} the ${TIER} tier at ${VW}x${VH}: ${read.length} points a walker stands on round ${AT.join(', ')}, the walk's floor on what is drawn within ${TOL * 100} cm at ${read.length - off.length}, ${stepped.length} on a landmark's top stepped onto from beside it (its edge at most ${worst} m off), ${lips.length} by a lip under the knee walked through (a rock in a bed), ${bad.length} off what is drawn (hero levels ${r.hero})`);
  await b.close();
  process.exit(bad.length || !read.length || errs.length ? 1 : 0);
})();
