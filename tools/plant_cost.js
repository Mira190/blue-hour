// What game.js plant (your soles on the floor) costs a frame, on a page set as a phone (390x844, the low tier): the
// player's own rig and the walk's floor, the same work timed a few hundred times in the page. "whole": the rig's matrices
// all brought up to date and the floor asked under every sole point (as it was at 58efdf48); "chain": only the bones
// the soles hang from, and the floor under each foot's lowest point (as at eccadfba).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/plant_cost.js [WxH]
'use strict';
const { chromium } = require('playwright');
const [,, size = '390x844'] = process.argv;
const [W, H] = size.split('x').map(Number), phone = W < 600;
const PORT = process.env.PORT || 8800;
(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: phone, isMobile: phone });
  await ctx.addInitScript(tier => { try { localStorage.setItem('bh-quality', tier); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-walk-intro', '1'); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'blue', w: 'clear', film: false })); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  const p = await ctx.newPage();
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
  const r = await p.evaluate(() => {
    const g = window.__game, T = window.THREE, rig = g.player.rig, nav = g.nav, z = g.player.z;
    g.spawn([363.97, -985.42]); for (let i = 0; i < 30; i++) g.frame(0.05);
    if (!rig.soleAt || !rig.soleAt.length) return { err: 'no soles on the rig (plant has not run)' };
    const V = new T.Vector3(), Q = new T.Vector3();
    const skin = p => { const sk = p.o.skeleton; V.set(0, 0, 0); for (const [j, w] of p.on) V.addScaledVector(Q.copy(p.q).applyMatrix4(sk.boneInverses[j]).applyMatrix4(sk.bones[j].matrixWorld), w); return V; };
    const whole = () => { rig.root.updateMatrixWorld(true); let lift = 0; for (const p of rig.soleAt) { const v = skin(p); if (v.y - rig.root.position.y > 0.12) continue; const f = nav.floorAt(v.x, -v.z, z + 0.05), h = f && Math.abs(f.z - z) < 0.12 ? f.z : z; lift = Math.max(lift, h - v.y); } return lift; };
    const bones = rig.soleBones || [...new Set(rig.soleAt.flatMap(p => p.on.map(([j]) => p.o.skeleton.bones[j])))];
    const chain = () => { rig.root.updateMatrix(); for (const bn of bones) bn.updateWorldMatrix(true, false); let lo = {}; for (const p of rig.soleAt) { const v = skin(p); if (v.y - rig.root.position.y > 0.12) continue; if (!lo[p.side] || v.y < lo[p.side].y) lo[p.side] = v.clone(); } let lift = 0; for (const v of Object.values(lo)) { const f = nav.floorAt(v.x, -v.z, z + 0.05), h = f && Math.abs(f.z - z) < 0.12 ? f.z : z; lift = Math.max(lift, h - v.y); } return lift; };
    const time = fn => { for (let i = 0; i < 50; i++) fn(); const t0 = performance.now(); for (let i = 0; i < 500; i++) fn(); return (performance.now() - t0) / 500; };
    // (and the soles found the first time: plant scans the skin of every mesh of the rig once)
    const keep = rig.soleAt; let verts = 0; rig.root.traverse(o => { if (o.isSkinnedMesh) verts += o.geometry.attributes.position.count; });
    const t1 = performance.now(); rig.soleAt = undefined; rig.soleBones = undefined; g.plantOnce(rig); const scan = performance.now() - t1; rig.soleAt = rig.soleAt || keep;
    return { points: rig.soleAt.length, bones: bones.length, whole: +time(whole).toFixed(3), chain: +time(chain).toFixed(3), scan_ms: +scan.toFixed(1), verts };
  });
  console.log(JSON.stringify(r));
  await b.close();
})().catch(e => { console.log(String(e).slice(0, 300)); process.exit(1); });
