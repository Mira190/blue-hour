// Stills of your feet on the ground (game.js plant and walkStep: the soles on the floor, docs/LESSONS.md "a foot in the
// ground"), on the walk as a player stands and walks: at each spot, standing still and mid-stride (walked on a second at a
// walk, then photo mode, which holds the world), a camera low beside the feet. The clip probe's measure of each sole printed beside
// each still: how far its lowest skin is under the floor under it (+ under, - over).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/feet_shot.js out_dir [WxH]
// SPOTS: name:x,y:h;... (default frame 1's Stop on the paving and frame 3's approach at the kerb by the Scramble)
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const [,, OUT = '/tmp/feet', size = '1440x900'] = process.argv;
const [W, H] = size.split('x').map(Number), phone = W < 600, tag = phone ? 'phone' : 'desk';
const PORT = process.env.PORT || 8800;
const SPOTS = (process.env.SPOTS || 'stop1:363.97,-985.42:1.6;paving3:378.05,-1031.67:1.6;kerb:0,0:1.6').split(';').map(s => { const [n, xy, h] = s.split(':'); return { n, at: xy.split(',').map(Number), h: +h }; });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  await ctx.addInitScript(tier => {
    try {
      localStorage.setItem('bh-quality', tier); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-walk-intro', '1');
      sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'blue', w: 'clear', film: false }));
    } catch (e) { /* storage blocked */ }
  }, process.env.TIER || (phone ? 'low' : 'high'));
  const p = await ctx.newPage();
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log(`pageerror: ${String(e).slice(0, 300)}`); });
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
  await p.waitForFunction(() => { const g = window.__game, S = g.junctions.scrambles; if (g.nav.carriageway && S.some(j => g.nav.carriageway(j.x, j.y) !== null)) return true; g.advance(0.5); return false; }, null, { timeout: 1200000, polling: 1000 }).catch(() => {});
  // each sole's lowest skin against the floor under it, as tools/clip_probe.js measures (cm, + under the floor)
  const soles = () => p.evaluate(() => {
    const g = window.__game, rig = g.player.rig, out = {}, v = new window.THREE.Vector3(), q = new window.THREE.Vector3();
    rig.root.updateMatrixWorld(true);
    for (const pt of rig.soleAt || []) {
      const sk = pt.o.skeleton, side = /L_?(Foot|Toe0)$/.test(sk.bones[pt.on.reduce((m, x) => (x[1] > m[1] ? x : m))[0]].name) ? 'L' : 'R';
      v.set(0, 0, 0); for (const [j, w] of pt.on) v.addScaledVector(q.copy(pt.q).applyMatrix4(sk.boneInverses[j]).applyMatrix4(sk.bones[j].matrixWorld), w);
      const z = g.player.z, f = g.nav.floorAt(v.x, -v.z, z + 0.05), h = f && Math.abs(f.z - z) < 0.12 ? f.z : z;
      out[side] = Math.max(out[side] ?? -Infinity, h - v.y);
    }
    return Object.fromEntries(Object.entries(out).map(([k, d]) => [k, +(d * 100).toFixed(1)]));
  });
  const shoot = async (name, S) => {
    await p.evaluate(S => {
      const g = window.__game, P = g.photo, pl = g.player;
      g.photoMode(true);
      P.focus.set(pl.x, pl.z + 0.18, -pl.y); P.anchor.copy(P.focus);
      Object.assign(P, { az: pl.h + S.h, pitch: 0.08, dist: 1.4 }); P.fstop = 16;
      g.player.rig.root.visible = true;
    }, S);
    await p.evaluate(() => new Promise(r => { if (window.__draw) window.__draw.all = true; requestAnimationFrame(() => requestAnimationFrame(r)); }));
    await p.screenshot({ path: path.join(OUT, `${tag}-${name}.png`), timeout: 300000 });
    await p.evaluate(() => { const g = window.__game; g.photoMode(false); if (window.__draw) window.__draw.all = false; });
  };
  for (const S of SPOTS) {
    // (a kerb: found where the floor falls 8 to 20 cm within a stride, near the Scramble; stood at its edge, facing the drop)
    if (S.n === 'kerb') {
      const k = await p.evaluate(() => {
        const g = window.__game, F = (x, y) => { const f = g.nav.floorAt(x, y, 20); return f ? f.z : null; };
        for (let r = 2; r < 40; r += 0.5) for (let a = 0; a < 6.28; a += 0.3) {
          const x = 369 + Math.sin(a) * r, y = -1001 + Math.cos(a) * r, z0 = F(x, y); if (z0 == null || !g.nav.walk(x, y, z0, true).ok) continue;
          for (let d = 0; d < 6.28; d += 0.785) { const z1 = F(x + Math.sin(d) * 0.3, y + Math.cos(d) * 0.3); if (z1 != null && z0 - z1 > 0.08 && z0 - z1 < 0.2) return { at: [x + Math.sin(d) * 0.12, y + Math.cos(d) * 0.12], face: d, drop: +(z0 - z1).toFixed(2) }; }
        }
        return null;
      });
      if (!k) { console.log('kerb: none found'); bad++; continue; }
      S.at = k.at; S.face = k.face; console.log(`kerb at ${k.at.map(v => v.toFixed(1))}, a drop of ${k.drop} m`);
    }
    await p.evaluate(S => { const g = window.__game; g.spawn(S.at); g.player.h = S.face ?? 0.4; if (g.cam) g.cam.yaw = g.player.h; for (let i = 0; i < 40; i++) g.frame(0.05); }, S);
    console.log(`${S.n} standing: soles ${JSON.stringify(await soles())} (cm under the floor; - over it)`);
    await shoot(`${S.n}-standing`, S);
    // mid-stride: walked a second and a quarter, then the world held where the stride is
    await p.evaluate(async () => { const g = window.__game; g.stick(0, 0.45); for (let i = 0; i < 25; i++) { g.frame(0.05); await new Promise(r => requestAnimationFrame(r)); } g.photoMode(true); g.stick(0, 0); });
    console.log(`${S.n} mid-stride: soles ${JSON.stringify(await soles())}`);
    await shoot(`${S.n}-stride`, S);
  }
  await b.close();
  console.log(bad ? `${bad} fault(s)` : 'done');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(String(e).slice(0, 400)); process.exit(1); });
