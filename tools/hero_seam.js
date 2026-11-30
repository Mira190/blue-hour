// Where two hero levels' paving meet, or one level's paving meets the game's own ground: the drawn top (a ray straight down
// through what is drawn, never a person) against what the walk stands on there (nav.floorAt), every 2 cm along lines across
// the seam, with each level's own height (h.height) and whether it says it is drawn there (h.cover). For a float or a sink
// found by tools/guide_way.js at a level's edge (guide5 on main's run 841: the guide 6.3 cm over the ground drawn at
// 522.41,-1074.21, where Miyamasu's planks meet SKY's forecourt).
//   python3 -m http.server 8800 --directory web &
//   node tools/hero_seam.js <x> <y> [half width m] [step m]   (prints the points where they differ by more than 0.03 m)
const { chromium } = require('playwright');
const [,, X = '522.4', Y = '-1074.2', HALF = '1.2', STEP = '0.02'] = process.argv;
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'high'); } catch (e) { /* storage blocked */ } });
  await p.addInitScript(() => { try { localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  // (the walk begun, you put at the point, and the levels round it let come: a level is fetched as you near it)
  await p.evaluate(async ([x, y]) => {
    const g = window.__game; if (g.lateReady) await g.lateReady();
    g.walkStart({ t: 'blue', w: 'clear' }); if (g.dlg && g.dlg.open) g.dlg.quit();
    const f = g.nav.floorAt(x, y, 30); g.player.x = x; g.player.y = y; g.player.z = f ? f.z : Math.max(0, g.nav.terrain(x, y));
  }, [+X, +Y]);
  for (let k = 0; k < 120; k++) {
    const s = await p.evaluate(([x, y]) => { const g = window.__game; g.advance(0.1); const near = (g.G.hero || []).filter(h => h.lift && h.at && Math.hypot(x - h.at[0], y - h.at[1]) < h.r); return near.map(h => `${h.id} ${h.shown ? 'shown' : '-'} ${h.height ? 'floor' : '-'}`).join(', ') + (near.length && near.every(h => h.shown && h.height) ? ' READY' : ''); }, [+X, +Y]);
    if (/READY$/.test(s)) break;
    if (k % 10 === 9) console.log('waiting for the levels:', s);
    await p.waitForTimeout(2000);
  }
  await p.waitForTimeout(3000);
  const out = await p.evaluate(([x, y, half, step]) => {
    const g = window.__game, THREE = window.THREE, nav = g.nav, rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0);
    const meshes = []; g.world.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || q.isInstancedMesh || !q.geometry || !q.geometry.attributes.position) return; for (let o = q; o; o = o.parent) if (!o.visible) return; meshes.push(q); });
    const H = g.hero && g.hero(); if (H && H.group) H.group.traverse(q => { if (q.isMesh && !q.isSkinnedMesh && !meshes.includes(q)) meshes.push(q); });
    const levels = (g.G.hero || []).filter(h => h.lift && h.at && Math.hypot(x - h.at[0], y - h.at[1]) < h.r && h.height);
    const lines = [`levels here: ${levels.map(h => `${h.id} (lift ${h.lift}, ${h.shown ? 'shown' : 'not shown'})`).join(', ')}`];
    let worst = 0, n = 0;
    for (const [ux, uy] of [[1, 0], [0, 1], [0.7071, 0.7071], [0.7071, -0.7071]]) for (let o = -half; o <= half + 1e-9; o += step * 10) for (let t = -half; t <= half + 1e-9; t += step) {
      const px = x + ux * t - uy * o, py = y + uy * t + ux * o, f = nav.floorAt(px, py, 16.6) || {};
      if (f.z == null) continue;
      rc.set(new THREE.Vector3(px, f.z + 0.6, -py), dn); rc.far = 1.5;
      const hit = rc.intersectObjects(meshes, false).find(h => h.object.visible);
      if (!hit) continue;
      const d = f.z - hit.point.y; n++;
      if (Math.abs(d) > Math.abs(worst)) worst = d;
      if (Math.abs(d) > 0.03 && lines.length < 60) lines.push(`${px.toFixed(3)},${py.toFixed(3)}: walk ${f.z.toFixed(3)} (${f.kind}) drawn ${hit.point.y.toFixed(3)} (${hit.object.name || (hit.object.parent && hit.object.parent.name) || '?'}) off ${d.toFixed(3)}; ${levels.map(h => `${h.id} ${h.height(px, py) == null ? '-' : h.height(px, py).toFixed(3)}${h.cover(px, py) ? ' cover' : ''}`).join(', ')}; terrain ${nav.terrain(px, py).toFixed(3)}`);
    }
    lines.push(`${n} points, the walk off the drawn top by ${worst.toFixed(3)} m at most`);
    return lines.join('\n');
  }, [+X, +Y, +HALF, +STEP]);
  console.log(out);
  await b.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
